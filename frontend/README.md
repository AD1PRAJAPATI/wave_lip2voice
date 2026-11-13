# Wave frontend

The UI for Wave: sign up/log in, set up a voice, record silent speech, pick the phrase it matched, and hear it spoken back in your voice. Talks to the FastAPI backend in the repo root.

## Run it

You need Node 20+ and [pnpm](https://pnpm.io).

**Step 1.** Install dependencies.
```
cd frontend
pnpm install
```

**Step 2.** Point it at the backend. Copy `.env.example` to `.env` and adjust if the backend isn't at the default address:
```
cp .env.example .env
```
```
VITE_API_BASE_URL=http://localhost:8080
```

**Step 3.** Start the backend (see the root `README.md`), then start the dev server:
```
pnpm dev
```
Open the printed `http://localhost:5173` URL.

## Camera and microphone

Recording your silent speech and your voice sample both use the browser's `getUserMedia`/`MediaRecorder` APIs, which only work in a [secure context](https://developer.mozilla.org/en-US/docs/Web/Security/Secure_Contexts) — `http://localhost` is fine, but an `http://` address on another machine on your network will not prompt for camera/mic access.

## Project structure

See `AGENTS.md`.
