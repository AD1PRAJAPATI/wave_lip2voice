# Wave Backend

The server behind the Wave app. It does two things:

1. **Lipreading:** you send a short silent video of a face, it sends back the 5 most likely phrases the person mouthed.
2. **Voice cloning:** you send a phrase, it says it out loud in the user's own voice.

## How to run it

You need a computer with an NVIDIA GPU, plus Docker and the NVIDIA container toolkit installed.

**Step 1.** Download this repo.
```
git clone https://github.com/AD1PRAJAPATI/wave_lip2voice.git
cd wave_lip2voice
```

**Step 2.** Download the model file `pytorch_model.pt` (about 1 GB) from this Drive folder:
https://drive.google.com/drive/folders/190usVyhLzTAm0VBv9Qj28a5amFqFrPuh?usp=sharing

Put it inside the `weights` folder, so the path is `weights/pytorch_model.pt`.

**Step 3.** (Optional) For the demo voice, put a clear 10 second voice recording at `assets/demo_voice.wav`. Skip this if the Drive folder has no such file.

**Step 4.** Start everything.
```
docker compose up --build
```
The first time takes a long time because it downloads the voice cloning models. Later starts are fast.

**Step 5.** Check it works. Open http://localhost:8080/health in your browser. You should see `{"status":"ok"}`.

**Step 6.** Try the calls. Open http://localhost:8080/docs. You can test every call there with buttons, no code needed.

Note: the voice cloning part needs about a minute to load after starting. If speaking fails right away, wait a minute and try again.

## Running it on AWS

`deploy/` has everything for the AWS setup in `docs/Wave_Backend_Design.pdf`:

- `deploy/aws/wave-base.yaml` creates the private S3 bucket and the Cognito user pool.
- `deploy/aws/wave-server.yaml` creates the GPU server (g6.2xlarge, NVIDIA L4) and the RDS Postgres database. It needs the bucket name from the first one.
- `deploy/setup-server.sh` runs on the GPU server. It installs what's missing, gets the code and the model, writes the settings, builds the frontend and starts everything behind HTTPS. Run it again to update the server to the latest `main`.

Create the two stacks with `aws cloudformation deploy` (add `--capabilities CAPABILITY_IAM`), then open the server in the EC2 console, choose **Connect > Session Manager**, and run:
```
curl -fsSL https://raw.githubusercontent.com/AD1PRAJAPATI/wave_lip2voice/main/deploy/setup-server.sh -o setup-server.sh
sudo S3_BUCKET=... COGNITO_USER_POOL_ID=... COGNITO_APP_CLIENT_ID=... DATABASE_HOST=... DATABASE_SECRET=... bash setup-server.sh
```
The values come from the outputs of the two stacks. The app is then at `https://<server-ip-with-dashes>.sslip.io` (set `SITE_ADDRESS` to use your own domain instead). The GPU server costs money while it runs, so stop it in the EC2 console when nobody is using it; everything starts again by itself when you start it.

## The frontend

The UI lives in `frontend/` — see `frontend/README.md` to run it. It's a separate dev server (`pnpm dev`) that talks to this backend over HTTP; it isn't part of `docker compose`.

## Logging in

Sign up and sign in happen in Amazon Cognito. The app talks to Cognito directly, so passwords never reach this server. Every call below except `/health` needs the Cognito **access token** of the signed-in user, sent as `Authorization: Bearer <token>`. The server checks it against the user pool and adds the user to the `users` table the first time they call it.

The user pool needs a "pre sign-up" trigger that confirms new users automatically, because people sign up with only a username and password (no email to confirm).

**GET /me** returns `{ "user_id": "...", "username": "..." }`. Useful to check a saved session is still valid.

## The calls the app uses

| Wave screen | Call | What you get back |
|---|---|---|
| Voice Setup | `GET /voices` | the current user's saved voices |
| Voice Setup | `POST /voices` | a `voice_id` |
| Camera, Review, Translating | `POST /translations` | a `translation_id` and 5 phrases (all saved) |
| Confirm phrase | `POST /translations/{translation_id}/choose` | saves the picked phrase and the edited text |
| Spoken in your voice | `POST /translations/{translation_id}/speak` | an audio file (.wav), also saved |
| Feedback | `POST /translations/{translation_id}/feedback` | saves accuracy, star rating and comment |
| History | `GET /history` | every phrase this user has heard spoken, most recent first |
| History | `GET /translations/{translation_id}/audio` | the audio for one history entry, to replay it |

All of these require the `Authorization` header described above. Users only ever see their own voices and translations.

**GET /voices**
```json
[{ "id": "9f2c...", "name": "Recorded voice 1", "type": "recorded", "method": "record", "created_at": 1732000000.0 }]
```

**POST /voices**
Send an audio file in the field `sample` (about 10 seconds of clear speech), plus optional form fields `name` and `method` (`"record"` or `"upload"`).
```json
{ "voice_id": "9f2c..." }
```

**POST /translations**
Send the recorded video in the field `video`.
```json
{
  "translation_id": "a41b...",
  "phrases": [
    { "rank": 1, "text": "I would like some water, please.", "confidence": 0.62 },
    { "rank": 2, "text": "Can you get the nurse for me?", "confidence": 0.21 }
  ],
  "time_taken_ms": 1840
}
```
`confidence` compares the 5 phrases with each other and adds up to 1. It is not an absolute probability.

**POST /translations/{translation_id}/choose**
`chosen_phrase` is the suggestion the user tapped, exactly as returned. `final_text` is what they want said, after any edits.
```json
{ "chosen_phrase": "I would like some water, please.", "final_text": "I would like some cold water, please." }
```

**POST /translations/{translation_id}/speak**
Says the `final_text` saved by `/choose`. You get an audio file back. Use `"demo"` as the `voice_id` for the demo voice. An optional `text` field speaks (and saves) different text instead.
```json
{ "voice_id": "9f2c..." }
```

**POST /translations/{translation_id}/feedback**
Everything is optional; send only what the user filled in. `accuracy` is `"exact"`, `"edited"` or `"wrong"`, and `voice_rating` is 1 to 5.
```json
{ "accuracy": "exact", "voice_rating": 5, "comment": "Worked great" }
```

**GET /history**
```json
[{ "id": "a41b...", "translation_id": "a41b...", "phrase": "I would like some water, please.", "voice_id": "9f2c...", "created_at": 1732000000.0 }]
```

## The database

Four tables, as in `docs/Wave_Backend_Design.pdf`. They are created automatically when the server starts.

| Table | What it holds |
|---|---|
| `users` | `user_id` (the Cognito user id), `username`, `created_at` |
| `voices` | `voice_id`, `user_id`, `type` (demo / recorded / uploaded), `name`, `file_path`, `created_at`. The demo voice gets a row per user the first time they use it, so ratings can be split by voice type. |
| `translations` | `translation_id`, `user_id`, `voice_id`, `video_path`, `chosen_phrase`, `final_text`, `audio_path`, `model_version`, `time_taken_ms`, `accuracy`, `voice_rating`, `comment`, `created_at` |
| `suggestions` | `suggestion_id`, `translation_id`, `rank` (1 to 5), `text`, `confidence` |

File paths are storage keys such as `videos/<translation_id>.mp4`, `voices/<voice_id>.wav` and `speech/<translation_id>.wav`, inside the S3 bucket (or under `data/` without one).

## Tests

```
pip install -r requirements.txt -r requirements-dev.txt
pytest tests
```
The tests replace the models, Cognito and VoiceCraft with stand-ins, so they need no GPU. Set `TEST_DATABASE_URL` to run them against Postgres, and `TEST_S3=1` to run them against a fake S3.

## What is in each folder

| Folder | What it is |
|---|---|
| `app/` | The server. `main.py` has the calls above, `auth.py` checks Cognito logins, `db.py` has the tables, `storage.py` saves files to S3. |
| `frontend/` | The UI. See `frontend/README.md`. |
| `lipreading/` | The lipreading model. Start with `pipeline.py`. |
| `voicecraft_service/` | The voice cloning service. It runs as its own container. |
| `espnet/` | Third-party building blocks for the model. Leave as is. |
| `docs/` | Backend and database design (PDF). |
| `tests/` | API tests. |
| `weights/` | Where `pytorch_model.pt` goes. |
| `assets/` | Where the demo voice recording goes. |

## Settings

Put these in a `.env` file next to `docker-compose.yml` (copy `.env.example`). Without the database and S3 settings, everything is kept on this machine, which is fine for trying things out.

| Name | Default | Meaning |
|---|---|---|
| `DATABASE_URL` | SQLite file `data/wave.db` | Postgres address, e.g. `postgresql+psycopg://wave:password@host:5432/wave` |
| `S3_BUCKET` | (none: files go in `data/`) | Private S3 bucket for videos, voice samples and spoken audio |
| `AWS_REGION` | `us-east-2` | Region of the bucket |
| `COGNITO_USER_POOL_ID` | (required) | Cognito user pool, e.g. `us-east-2_AbCdEf123` |
| `COGNITO_APP_CLIENT_ID` | (required) | The user pool's app client (no client secret) |
| `COGNITO_REGION` | same as `AWS_REGION` | Region of the user pool |
| `MODEL_PATH` | `weights/pytorch_model.pt` | Lipreading model file |
| `MODEL_VERSION` | the model file's name | Saved with each translation |
| `DATA_DIR` | `data` | Local folder used when there is no database or bucket set |
| `VOICECRAFT_URL` | `http://localhost:8081` | Address of the voice cloning service |
| `DEMO_VOICE_PATH` | `assets/demo_voice.wav` | Recording used for the demo voice |
| `TOP_K` | `5` | How many phrases to return |
| `CORS_ORIGINS` | `*` | Comma-separated list of origins allowed to call this API (e.g. the frontend's address) |

On AWS, the server gets S3 access from the EC2 instance's IAM role, so no AWS keys go in `.env`.
