# Wave frontend

The UI for Wave: sign up/log in (with Amazon Cognito), set up a voice, record silent speech, pick the phrase it matched, and hear it spoken back in your voice. Talks to the FastAPI backend in the repo root.

## Run it

You need Node 20+ and [pnpm](https://pnpm.io).

**Step 1.** Install dependencies.
```
cd frontend
pnpm install
```

**Step 2.** Point it at the backend and at Cognito. Copy `.env.example` to `.env` and fill it in:
```
cp .env.example .env
```
```
VITE_API_BASE_URL=http://localhost:8080
VITE_COGNITO_USER_POOL_ID=us-east-2_xxxxxxxxx
VITE_COGNITO_APP_CLIENT_ID=xxxxxxxxxxxxxxxxxxxxxxxxxx
```
The two Cognito values are on the user pool's page in the AWS console. They must match the backend's `COGNITO_USER_POOL_ID` and `COGNITO_APP_CLIENT_ID`. Sign up and sign in go straight to Cognito.

**Step 3.** Start the backend (see the root `README.md`), then start the dev server:
```
pnpm dev
```
Open the printed `http://localhost:5173` URL.

## Camera and microphone

Recording your silent speech and your voice sample both use the browser's `getUserMedia`/`MediaRecorder` APIs, which only work in a [secure context](https://developer.mozilla.org/en-US/docs/Web/Security/Secure_Contexts) — `http://localhost` is fine, but an `http://` address on another machine on your network will not prompt for camera/mic access.

## Project structure

See `AGENTS.md`.
