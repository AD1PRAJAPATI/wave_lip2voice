# wave-frontend

React + Vite + Tailwind CSS v4 UI for the Wave app, talking to the FastAPI backend in the repo root (`../app`).

## Development Server

Not already running — start it yourself with `pnpm dev` (see `README.md`).

## Project Structure

- `src/main.tsx` - React entrypoint; imports `src/index.css` and mounts `src/App.tsx` into the `#root` element
- `src/App.tsx` - top-level state (`AppState`) and screen router
- `src/screens/` - one component per app screen (Login, Camera, VoiceSetup, etc.)
- `src/components/ui.tsx` - shared UI primitives (`Btn`, `ScreenShell`, `TopBar`, `BottomNav`, ...)
- `src/lib/api.ts` - every call to the backend lives here
- `src/lib/auth.ts` - sign up, sign in and sign out with Amazon Cognito
- `src/lib/useMediaRecorder.ts` - shared camera/mic recording hook
- `src/index.css` - global CSS entrypoint and Tailwind CSS v4 theme tokens
- `vite.config.ts` - Vite config with the React and Tailwind CSS v4 plugins plus the `@` alias for `src`

## Dependencies

- Runtime: React 19 and React DOM 19, `aws-amplify` (Cognito login only)
- Styling: Tailwind CSS v4 via `@tailwindcss/vite`
- Build tooling: Vite, TypeScript, `@vitejs/plugin-react`

## Styling

This project uses Tailwind CSS v4 through the `@tailwindcss/vite` plugin. `src/index.css` imports Tailwind with `@import 'tailwindcss';` and defines the color tokens used throughout (`--color-coral`, `--color-surface`, etc.), including a dark theme variant. Use Tailwind utility classes directly in JSX; put global CSS or theme customization in `src/index.css`.
