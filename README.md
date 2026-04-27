# Ah-Heck

Score tracking for the card game Ah Heck based on the rules established by Mavis (Tigger) Clayton.

## Project shape

This repo now includes a mobile-first starter app with:

- `Backend/`: `Node.js` + `Express` + `Prisma` + `SQLite`
- `Frontend/`: `Vue 3` + `Vite` + `Pinia`
- `docker-compose.yml`: Raspberry Pi friendly multi-container deployment

## Current MVP features

- Home page with rules summary, active game resume, and export button
- New game setup with:
  - starting card count
  - round step-down size
  - optional forehead round
  - add saved players
  - create a new player inline
  - drag-to-reorder seating
- Active game page with:
  - round-by-round score entry
  - editable saved rounds
  - undo last round
  - delete game
  - responsive mobile-first layout
  - desktop/tablet scoreboard table
- Game history page with delete actions
- Player history page
- Game summary / winner page
- JSON export endpoint for backups

## Rules model currently implemented

- Score each round as `tricksWon + 10` when `bid === tricksWon`
- Store only `bid` and `tricksWon`
- Build rounds by stepping down by the chosen amount until the next step would drop below `1`
- Jump directly from the last regular round to the original starting card count for the final round
- Insert a `1-card` forehead round immediately before the final round when enabled

## Local development

You will need Node.js installed locally.

### Backend

1. Copy `Backend/.env.example` to `Backend/.env`
2. From `Backend/`, run `npm install`
3. Run `npm run prisma:generate`
4. Run `npm run db:push`
5. Run `npm run dev`

### Frontend

1. Copy `Frontend/.env.example` to `Frontend/.env` if you want to override the API base URL
2. From `Frontend/`, run `npm install`
3. Run `npm run dev`

The Vite dev server proxies `/api` requests to `http://localhost:3000`.

## Docker on the Raspberry Pi

From the repo root:

1. Install Docker and Docker Compose on the Pi
2. Run `docker compose up --build -d`
3. Open the app on your network at `http://<pi-ip>/`

SQLite data is stored in the Docker volume `ahheck_data`.

## Friendly local alias without router access

Yes - the best option for your travel setup is usually `mDNS`, which lets the Pi advertise itself on the local network.

### Recommended approach

Set the Raspberry Pi hostname to something memorable like `ahheck`, then access the site at:

- `http://ahheck.local`

### Notes

- Apple devices usually support `.local` names out of the box
- Many Linux devices do too
- Windows support can vary depending on Bonjour / mDNS availability
- If a device does not resolve `.local`, it can still fall back to the Pi's IP address

On Raspberry Pi OS, this usually works through `avahi-daemon`, which is commonly available by default.

## API endpoints

- `GET /api/health`
- `GET /api/players`
- `POST /api/players`
- `GET /api/players/:id/history`
- `GET /api/games`
- `GET /api/games/active`
- `POST /api/games`
- `GET /api/games/:id`
- `DELETE /api/games/:id`
- `PUT /api/games/:id/rounds/:roundIndex`
- `POST /api/games/:id/undo-last-round`
- `GET /api/games/export`

## Good next additions

- dealer rotation / lead player helper
- optional PWA support for better phone installability
- import flow to restore exported history
- per-player lifetime stats dashboard
- simple authentication if you ever expose it beyond the local network
