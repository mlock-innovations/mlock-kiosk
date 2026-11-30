# mlock-kiosk

The touchscreen at a locker station. A React 19 + TypeScript + Vite single-page app with screens for idle (attract), home, booking, unlock, extend and help. In production it runs on a Raspberry Pi in a full-screen Chromium window.

**Which branch:** work from `main`.

Part of a five-repo system. **Full setup guide: see the `mlock-backend` README.** Start the backend first. This app needs no third-party accounts of its own; only the backend.

## Run it on your computer

Needs Node 24.
```bash
npm ci
cp .env.example .env.local     # then fill it in (see below)
npm run dev                    # http://localhost:5173
```

## Settings (`.env.local`, git-ignored)

| Name | What it is |
|---|---|
| `VITE_CLOUD_API_URL` | The backend address. Locally `http://localhost:3100`. The code's fallback is `http://localhost:3000`, which is wrong for the current backend, so always set it |
| `VITE_EDGE_AGENT_URL` | The hardware agent running on the same Raspberry Pi (default `http://localhost:8080`). On your computer it will not exist and the app falls back to the cloud API after 2 seconds |
| `VITE_STATION_ID` | The id of the station this screen belongs to. Take it from your local database. The fallback is a test station id |

These are built into the app at build time. Never put a secret here.

The backend has helper scripts for local testing: `scripts/DEV-ONLY-register-kiosk.ts` (register a kiosk device and print its login once) and `scripts/DEV-ONLY-find-retrievable.ts` (list bookings the kiosk could retrieve). See the backend README.

## Scripts

`npm run dev`, `npm run build` (type check, then Vite build), `npm run lint`, `npm run preview`. There are no automated tests yet.

## Folder map

`src/screens/` the six screens, `src/api/client.ts` all backend calls (`/api/v1/kiosk/...`), `src/hooks/` idle timer and online status, `src/config.ts` settings and timing, `scripts/` Raspberry Pi launch files.

## On the Raspberry Pi

`scripts/mlock-kiosk.service` (a systemd unit) runs `scripts/start-kiosk.sh`, which opens Chromium in kiosk mode on `http://localhost:3003`. That means the built app (`dist/`) is served by a web server (Nginx) on the Pi on port 3003, and a separate hardware agent (`mlock-edge-agent.service`) runs next to it. The service expects the code at `/home/pi/mlock-kiosk`.

## Git rules

No direct commits to `staging` or `main`; open a pull request. Never commit `.env*` files.

## Known gaps

- The comments in `src/config.ts` still talk about an "API gateway" and "Azure". That is the old setup. Point `VITE_CLOUD_API_URL` at `mlock-backend`.
- The Raspberry Pi **edge agent** source is in the separate `mlock-edge-agent` repo (last updated May 2026, not checked here).
- `src/api/client.ts` sends no device login itself. The station installer in the `mlock-station-proxy` repo asks for a station credential (`Kiosk <id>.<secret>`, the backend's kiosk device login, created in the admin panel) and keeps it in `/etc/mlock-proxy/credential.conf`. The proxy most likely adds it to API calls. Not confirmed: read `conf/snippets/api-proxy.conf` in that repo.
- `.gitignore` does not list `.env` files yet. Add `.env*` (but keep `.env.example`) so a secret cannot be committed by accident.
- The repo has no CI. Run `npm run lint` and `npm run build` before opening a PR.
