# Crowd Management System

A responsive single-page dashboard for venue crowd operations. You sign in, and from there you can watch live occupancy, footfall and dwell time, read the demographics for the day, and audit every entry and exit with its dwell time.

Built for the Kloudspot Frontend Software Engineer technical assessment.

- **Live demo:** https://vedant48.github.io/crowd-management-dashboard/
- **Stack:** React 19, TypeScript, Vite, Recharts, socket.io-client

Sign in with the staging account: `test@test.com` / `1234567890`.

## Screens

### Login

![Login screen](docs/screenshots/login.png)

Email and password, with a show/hide toggle on the password. A failed sign-in shows the reason inline above the button instead of a toast that disappears. The token is kept in `localStorage` and the protected routes bounce back to this screen without one.

### Overview

![Overview dashboard](docs/screenshots/overview.png)

Three summary cards - live occupancy, today's footfall, average dwell time - each with a sparkline and a comparison against the same day before. Under them, the occupancy timeline for the day, then the demographics row: a donut with the male/female split and a line chart of both counts across the day. Occupancy over a day sits in a narrow band well above zero, so the vertical axis starts at a rounded value just under the day's low point and says so under the chart; the tooltip reports the exact bucket value.

![Demographics row](docs/screenshots/overview-demographics.png)

### Crowd Entries

![Crowd entries table](docs/screenshots/entries.png)

Every visit for the selected day, paginated ten at a time: name, sex, zone, entry and exit times, dwell time and the zone's severity. The segmented control switches between **Completed**, the default, and **In venue now**. The API pages the whole day and the newest visits are the ones still in the building, so the completed view pages from the far end of the day, and a visitor who has not left yet is marked "Still inside" rather than shown a blank.

### Alerts

![Alerts panel](docs/screenshots/alerts.png)

The bell in the header opens the realtime feed. Each alert is one entry or exit with its zone and severity, newest first.

## Running it locally

```bash
npm install
npm run dev      # http://localhost:5173
npm run build    # type-check, then bundle into dist/
```

The build is a static bundle, so any static host works. This repo deploys to GitHub Pages through `.github/workflows/deploy.yml` on every push to `main`.

## How it talks to the API

Everything comes from `https://hiring-dev.internal.kloudspot.com`. The base URL lives in one place, `src/lib/api.ts`.

| Endpoint | Used for |
| --- | --- |
| `POST /api/auth/login` | Sign in, returns the JWT |
| `GET /api/sites` | Site list and their zones |
| `POST /api/analytics/occupancy` | Hourly occupancy for the chart |
| `POST /api/analytics/demographics` | Hourly male/female counts |
| `POST /api/analytics/footfall` | Entry count for the day |
| `POST /api/analytics/dwell` | Average dwell in minutes |
| `POST /api/analytics/entry-exit` | Paginated visit records |

All times go up as epoch milliseconds in UTC, and the API hands back a `local` string per bucket in the site's own timezone, which is what the charts label with.

Requests go through a small queue with a timeout and one retry on a gateway error. The analytics endpoints aggregate raw NDJSON per request, so a wide window can take a long time; a failure shows a message with a retry rather than a screen that spins forever.

## Authentication

The login returns a JWT. It is stored in `localStorage`, attached as a bearer token on every request, and passed to the socket in the handshake `auth` object. A 401 from any call clears the session and sends you back to the login screen. Tokens are never logged.

## Realtime

The socket connects to the same host as the API. The brief describes two messages - an alert when a visitor enters or exits a zone, and a live occupancy count - but the Swagger only documents the HTTP surface and does not name the events.

So `src/lib/socket.ts` subscribes to the likely event names **and** to every event through a catch-all, then routes each payload by its shape: anything carrying an `entry`/`exit` action becomes an alert, anything carrying an occupancy count updates the live figure. If Kloudspot renames an event, the feed keeps working.

## Notes on the staging data

Two things about the staging environment are worth knowing before you open the demo.

**The dataset does not cover today.** The analytics endpoints read whatever the simulator has written, and the simulator is not running right now. For the staging sites the recorded activity sits in a fixed window in the past, so a dashboard that insists on "today" shows zeros and an empty table. This app opens on the most recent day that actually has activity and says so in a line above the cards; the date control moves anywhere you like, and picking a date yourself stops the automatic jump.

**The staging accounts cannot start the simulator.** `GET /api/sim/start` returns `403 You are not authorised to run simulation` for both `test@test.com` and `dummy@example.com`. So live socket events only appear while Kloudspot has the generator running.

Because of that second point, the alerts panel has a **Demo events** toggle. It is off by default. When you turn it on it plays a small stream of sample alerts generated in the browser, every card from it is labelled `Sample`, and the panel shows a note saying so. It exists so the feed and the severity styling can be seen working without the simulator, and it never pretends to be live data.

## Known gaps

- **The entry-exit records do carry a `gender` field**, even though the Swagger schema for `POST /api/analytics/entry-exit` leaves it out, so the Sex column is filled from the response rather than guessed.
- **Severity is per record, not per alert.** Entry records carry a `severity`, which is what the alerts use. The live alert payloads from the socket are matched onto the same shape.
- **Live occupancy during a session** comes from the socket when it delivers an occupancy event, and otherwise shows the last hourly bucket for the day.

## Project layout

```
src/
  lib/          API client, socket layer, formatting, data hooks
  components/   App shell, alerts panel, stat cards, icons, date control
  pages/        Login, Overview, Crowd Entries
  AuthContext   session state
  SiteContext   site list and the selected site
  RealtimeContext  socket connection, alert feed, demo stream
```
