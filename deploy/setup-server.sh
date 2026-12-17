#!/usr/bin/env bash
# Sets up Wave on the AWS GPU server, or updates it to the latest code. Safe to run again.
#
# First time, pass the values from the wave-base and wave-server stacks:
#   sudo S3_BUCKET=... COGNITO_USER_POOL_ID=... COGNITO_APP_CLIENT_ID=... \
#        DATABASE_HOST=... DATABASE_SECRET=... bash setup-server.sh
# Later updates: sudo bash /opt/wave/deploy/setup-server.sh
#
# It runs in the background and shows its progress. Closing the window does not stop it;
# to watch it again: sudo tail -f /var/log/wave-setup.log
set -euo pipefail

APP_DIR=/opt/wave
CONFIG=/etc/wave/deploy.env
LOG=/var/log/wave-setup.log
REPO=https://github.com/AD1PRAJAPATI/wave_lip2voice.git
BRANCH=main
WEIGHTS_DRIVE_FOLDER=https://drive.google.com/drive/folders/190usVyhLzTAm0VBv9Qj28a5amFqFrPuh

if [ "$(id -u)" -ne 0 ]; then
  echo "Please run this with sudo." >&2
  exit 1
fi

# ---------- Settings: saved on the first run, reused afterwards ----------
mkdir -p /etc/wave
touch "$CONFIG"
chmod 600 "$CONFIG"
for name in S3_BUCKET COGNITO_USER_POOL_ID COGNITO_APP_CLIENT_ID DATABASE_HOST DATABASE_SECRET AWS_REGION SITE_ADDRESS; do
  if [ -n "${!name:-}" ]; then
    sed -i "/^$name=/d" "$CONFIG"
    echo "$name=${!name}" >> "$CONFIG"
  fi
done
set -a
# shellcheck disable=SC1090
. "$CONFIG"
set +a
AWS_REGION=${AWS_REGION:-us-east-2}
missing=""
for name in S3_BUCKET COGNITO_USER_POOL_ID COGNITO_APP_CLIENT_ID DATABASE_HOST DATABASE_SECRET; do
  [ -n "${!name:-}" ] || missing="$missing $name"
done
if [ -n "$missing" ]; then
  echo "Missing settings:$missing. Pass them the first time you run this script." >&2
  exit 1
fi

# ---------- Keep going in the background, so a dropped connection doesn't stop it ----------
if [ -z "${WAVE_SETUP_BACKGROUND:-}" ]; then
  script_path=$(readlink -f "$0")
  : > "$LOG"
  WAVE_SETUP_BACKGROUND=1 setsid nohup bash "$script_path" > "$LOG" 2>&1 < /dev/null &
  echo "Setup is running in the background. Showing progress (Ctrl+C only stops the display)."
  sleep 1
  exec tail -n +1 -f "$LOG"
fi

step() { echo; echo "==> $*"; }
trap 'echo; echo "SETUP FAILED (line $LINENO). Send the lines above to get help."' ERR

# ---------- Tools ----------
step "Checking tools"
export DEBIAN_FRONTEND=noninteractive
apt-get update -qq
apt-get install -y -qq git jq curl python3-pip > /dev/null
if ! command -v docker > /dev/null; then
  curl -fsSL https://get.docker.com | sh
fi
if ! docker compose version > /dev/null 2>&1; then
  apt-get install -y -qq docker-compose-plugin > /dev/null 2>&1 || apt-get install -y -qq docker-compose-v2 > /dev/null
fi
if ! grep -qi nvidia <<< "$(docker info 2> /dev/null)"; then
  curl -fsSL https://nvidia.github.io/libnvidia-container/gpgkey \
    | gpg --dearmor --yes -o /usr/share/keyrings/nvidia-container-toolkit-keyring.gpg
  curl -fsSL https://nvidia.github.io/libnvidia-container/stable/deb/nvidia-container-toolkit.list \
    | sed 's#deb https://#deb [signed-by=/usr/share/keyrings/nvidia-container-toolkit-keyring.gpg] https://#g' \
    > /etc/apt/sources.list.d/nvidia-container-toolkit.list
  apt-get update -qq
  apt-get install -y -qq nvidia-container-toolkit > /dev/null
  nvidia-ctk runtime configure --runtime=docker
  systemctl restart docker
fi
if ! command -v aws > /dev/null; then
  snap install aws-cli --classic
fi
systemctl enable --now docker > /dev/null
nvidia-smi --query-gpu=name,memory.total --format=csv,noheader

# ---------- Code ----------
step "Getting the latest code"
if [ -d "$APP_DIR/.git" ]; then
  git -C "$APP_DIR" fetch --quiet origin "$BRANCH"
  git -C "$APP_DIR" checkout --quiet -B "$BRANCH" "origin/$BRANCH"
else
  git clone --quiet --branch "$BRANCH" "$REPO" "$APP_DIR"
fi
cd "$APP_DIR"
git log --oneline -1

# ---------- Model weights ----------
step "Checking the lipreading model"
mkdir -p weights assets
if [ ! -s weights/pytorch_model.pt ]; then
  if aws s3 cp --quiet --region "$AWS_REGION" "s3://$S3_BUCKET/weights/pytorch_model.pt" weights/pytorch_model.pt; then
    echo "Copied from S3."
  else
    echo "Not in S3 yet, downloading from Google Drive (about 1 GB)."
    pip3 install --quiet gdown
    rm -rf /tmp/wave-weights
    gdown --quiet --folder "$WEIGHTS_DRIVE_FOLDER" -O /tmp/wave-weights
    found=$(find /tmp/wave-weights -name pytorch_model.pt | head -1)
    if [ -z "$found" ]; then
      echo "Could not download pytorch_model.pt. Upload it to s3://$S3_BUCKET/weights/pytorch_model.pt and run this again." >&2
      exit 1
    fi
    mv "$found" weights/pytorch_model.pt
    demo=$(find /tmp/wave-weights -name demo_voice.wav | head -1)
    [ -n "$demo" ] && mv "$demo" assets/demo_voice.wav
    rm -rf /tmp/wave-weights
    aws s3 cp --quiet --region "$AWS_REGION" weights/pytorch_model.pt "s3://$S3_BUCKET/weights/pytorch_model.pt"
    echo "Saved a copy in S3 for next time."
  fi
fi
if [ ! -s assets/demo_voice.wav ]; then
  aws s3 cp --quiet --region "$AWS_REGION" "s3://$S3_BUCKET/assets/demo_voice.wav" assets/demo_voice.wav 2> /dev/null \
    || echo "No demo voice yet (optional). Upload one to s3://$S3_BUCKET/assets/demo_voice.wav to enable it."
fi
ls -lh weights/pytorch_model.pt

# ---------- Settings for the app ----------
step "Writing settings"
token=$(curl -fsS -X PUT http://169.254.169.254/latest/api/token -H "X-aws-ec2-metadata-token-ttl-seconds: 60")
public_ip=$(curl -fsS -H "X-aws-ec2-metadata-token: $token" http://169.254.169.254/latest/meta-data/public-ipv4)
SITE_ADDRESS=${SITE_ADDRESS:-${public_ip//./-}.sslip.io}
db_password=$(aws secretsmanager get-secret-value --region "$AWS_REGION" --secret-id "$DATABASE_SECRET" \
  --query SecretString --output text | jq -r .password)
umask 077
cat > .env << EOF
DATABASE_URL=postgresql+psycopg://wave:${db_password}@${DATABASE_HOST}:5432/wave
S3_BUCKET=${S3_BUCKET}
AWS_REGION=${AWS_REGION}
COGNITO_USER_POOL_ID=${COGNITO_USER_POOL_ID}
COGNITO_APP_CLIENT_ID=${COGNITO_APP_CLIENT_ID}
CORS_ORIGINS=https://${SITE_ADDRESS}
SITE_ADDRESS=${SITE_ADDRESS}
EOF
umask 022
echo "Site address: https://${SITE_ADDRESS}"

# ---------- Frontend ----------
step "Building the frontend"
cat > frontend/.env << EOF
VITE_API_BASE_URL=/api
VITE_COGNITO_USER_POOL_ID=${COGNITO_USER_POOL_ID}
VITE_COGNITO_APP_CLIENT_ID=${COGNITO_APP_CLIENT_ID}
EOF
docker run --rm -v "$APP_DIR/frontend:/app" -w /app node:22 \
  sh -c "corepack enable && pnpm install --frozen-lockfile --silent && pnpm build"

# ---------- Start ----------
step "Building and starting the services (the first time takes 20 to 40 minutes)"
docker compose -f docker-compose.yml -f deploy/docker-compose.prod.yml up -d --build --remove-orphans

step "Waiting for the models to load"
for _ in $(seq 1 60); do
  if curl -fsS http://localhost:8080/health > /dev/null 2>&1; then
    break
  fi
  sleep 10
done
docker compose -f docker-compose.yml -f deploy/docker-compose.prod.yml ps
if curl -fsS http://localhost:8080/health > /dev/null 2>&1; then
  echo
  echo "DONE. Wave is running at https://${SITE_ADDRESS}"
  echo "Voice cloning may need another minute to finish loading."
else
  echo
  echo "The API did not come up. Recent logs:"
  docker compose -f docker-compose.yml -f deploy/docker-compose.prod.yml logs --tail 40 api
  exit 1
fi
