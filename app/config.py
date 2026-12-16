import os

MODEL_PATH = os.environ.get("MODEL_PATH", "weights/pytorch_model.pt")
MODEL_VERSION = os.environ.get("MODEL_VERSION", os.path.basename(MODEL_PATH))
DATA_DIR = os.environ.get("DATA_DIR", "data")
VOICECRAFT_URL = os.environ.get("VOICECRAFT_URL", "http://localhost:8081").rstrip("/")
DEMO_VOICE_PATH = os.environ.get("DEMO_VOICE_PATH", "assets/demo_voice.wav")
TOP_K = int(os.environ.get("TOP_K", "5"))
CORS_ORIGINS = [origin.strip() for origin in os.environ.get("CORS_ORIGINS", "*").split(",")]

# Database. On AWS this is the RDS Postgres address, for example
# postgresql+psycopg://wave:password@wave-db.xxxx.us-east-2.rds.amazonaws.com:5432/wave
# Without it, a local SQLite file is used, which is handy for trying things on a laptop.
DATABASE_URL = os.environ.get("DATABASE_URL") or f"sqlite:///{os.path.join(DATA_DIR, 'wave.db')}"

# File storage. With S3_BUCKET set, videos, voice samples and spoken audio go to that private bucket.
# Without it, they are saved under DATA_DIR on this machine.
S3_BUCKET = os.environ.get("S3_BUCKET", "")
AWS_REGION = os.environ.get("AWS_REGION", "us-east-2")

# Login with Amazon Cognito. Both values are on the user pool's page in the AWS console.
COGNITO_REGION = os.environ.get("COGNITO_REGION", AWS_REGION)
COGNITO_USER_POOL_ID = os.environ.get("COGNITO_USER_POOL_ID", "")
COGNITO_APP_CLIENT_ID = os.environ.get("COGNITO_APP_CLIENT_ID", "")
