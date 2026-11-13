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

## The frontend

The UI lives in `frontend/` — see `frontend/README.md` to run it. It's a separate dev server (`pnpm dev`) that talks to this backend over HTTP; it isn't part of `docker compose`.

## Logging in

Every call below except `/health` and `/auth/*` itself needs a logged-in user. Sign up or log in first, then send the token you get back as `Authorization: Bearer <token>` on every other request.

**POST /auth/signup** and **POST /auth/login**
Both take `{ "username": "...", "password": "..." }` (password 6+ characters) and return:
```json
{ "token": "9f2c...", "user_id": "a41b...", "username": "margaret_h" }
```
Signup fails with 409 if the username is taken; login fails with 401 on a wrong password.

**POST /auth/logout** — send the `Authorization` header, get back an empty 204.

**GET /auth/me** — send the `Authorization` header, get back `{ "user_id": "...", "username": "..." }`. Useful to check a saved token is still valid.

## The calls the app uses

| Wave screen | Call | What you get back |
|---|---|---|
| Voice Setup | `GET /voices` | the current user's previously saved voices |
| Voice Setup | `POST /voices` | a `voice_id` |
| Camera, Review, Translating | `POST /translations` | a `translation_id` and 5 phrases |
| Spoken in your voice | `POST /translations/{translation_id}/speak` | an audio file (.wav), and saves a history entry |
| History | `GET /history` | every phrase this user has actually heard spoken, most recent first |
| History | `GET /history/{history_id}/speech` | the audio file for one history entry, so it can be replayed |
| Feedback | `POST /feedback` | saves an (optional) accuracy rating, star rating, and comment |

All of these require the `Authorization` header described above.

**GET /voices**
```json
[{ "id": "9f2c...", "name": "Recorded voice 1", "method": "record", "created_at": 1732000000.0 }]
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

**POST /translations/{translation_id}/speak**
Send this as JSON. You get an audio file back. Use `"demo"` as the `voice_id` for the demo voice.
```json
{ "text": "I would like some water, please.", "voice_id": "9f2c..." }
```

**GET /history**
```json
[{ "id": "c3af...", "translation_id": "a41b...", "phrase": "I would like some water, please.", "voice_id": "9f2c...", "created_at": 1732000000.0 }]
```

**GET /history/{history_id}/speech** — the `id` from a `/history` entry. Returns the same audio that was spoken at the time, as a `.wav` file.

**POST /feedback**
Everything is optional; send only what the user filled in.
```json
{ "translation_id": "a41b...", "accuracy": "Exactly right", "rating": 5, "comment": "Worked great" }
```

## What is in each folder

| Folder | What it is |
|---|---|
| `app/` | The server. `main.py` has the calls above, `auth.py` has login/signup. |
| `frontend/` | The UI. See `frontend/README.md`. |
| `lipreading/` | The lipreading model. Start with `pipeline.py`. |
| `voicecraft_service/` | The voice cloning service. It runs as its own container. |
| `espnet/` | Third-party building blocks for the model. Leave as is. |
| `docs/` | Backend and database design (PDF). |
| `weights/` | Where `pytorch_model.pt` goes. |
| `assets/` | Where the demo voice recording goes. |

## Settings

These are optional. The defaults work with `docker compose`.

| Name | Default | Meaning |
|---|---|---|
| `MODEL_PATH` | `weights/pytorch_model.pt` | Lipreading model file |
| `DATA_DIR` | `data` | Where uploads, and the `wave.db` user/voice database, are saved |
| `VOICECRAFT_URL` | `http://localhost:8081` | Address of the voice cloning service |
| `DEMO_VOICE_PATH` | `assets/demo_voice.wav` | Recording used for the demo voice |
| `TOP_K` | `5` | How many phrases to return |
| `CORS_ORIGINS` | `*` | Comma-separated list of origins allowed to call this API (e.g. the frontend's dev server address) |
