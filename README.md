# Liberating Solution — LinkedIn Post Scheduler Microservice (Frontend)

Modular React + Vite operator console for **SocialOps · LinkedIn Publisher**, designed as an internal publishing microservice for [Liberating Solution](https://www.liberatingsolution.com/).

## Architecture Overview

```text
+-----------------------+        REST + Bearer JWT         +------------------------+
|  LPS-Frontend (Vite)  |  ------------------------------> |  LPS-Backend (Express) |
|  - LoginPage          |  <------------------------------ |  - /api/auth/login     |
|  - SchedulerPage      |     JSON Queue & Worker Logs     |  - /api/linkedin/*     |
+-----------------------+                                  |  - /api/posts/*        |
           |                                               +-----------+------------+
           | (Automatic fallback when backend offline)                 |
           v                                                           v
+-----------------------+                                  +------------------------+
| Local Worker Sandbox  |                                  | DB + Background Worker |
| - Queue & Logs        |                                  | - Encrypted Token Vault|
| - 503 Backoff Demo    |                                  | - Idempotent Retries   |
+-----------------------+                                  +-----------+------------+
                                                                       |
                                                                       v
                                                           +------------------------+
                                                           | LinkedIn Share / UGC   |
                                                           +------------------------+
```

## Modular Folder Structure

```text
src/
├── config/
│   └── brand.js                  # Liberating Solution palette, API URL, status & retry config
├── services/
│   ├── apiClient.js              # Thin fetch wrapper + backend health probe
│   ├── authService.js            # Operator login & LinkedIn OAuth credentials/connection
│   └── postService.js            # Scheduling CRUD, idempotency keys & sandbox worker tick
├── hooks/
│   ├── useAuth.js                # Session, LinkedIn connection & backend status hook
│   └── useScheduler.js           # Queue polling, post scheduling, retry & worker logs hook
├── components/
│   ├── Navbar.jsx                # Branded header with service health chip & user session
│   ├── StatusBadge.jsx           # Status pill (scheduled | processing | published | failed)
│   ├── LinkedInConnectCard.jsx   # LinkedIn OAuth 2.0 credential form & token vault indicator
│   ├── PostComposer.jsx          # Post editor, schedule picker, preview & idempotency key
│   ├── ScheduledPostsList.jsx    # Dispatch queue with attempt counts, errors & retry actions
│   └── WorkerLogsCard.jsx        # Live worker audit & exponential backoff console
├── pages/
│   ├── LoginPage.jsx             # Split-panel operator login + LinkedIn OAuth entry
│   └── SchedulerPage.jsx         # Main scheduling & queue monitoring workspace
├── styles/
│   └── app.css                   # Liberating Solution themed UI styles
├── App.jsx
└── main.jsx
```

## Setup & Run

```bash
npm install
npm run dev
```

Optional environment variable in `.env`:

```env
VITE_API_BASE_URL=http://localhost:5000/api
```

> **Note:** When `LPS-Backend` is not yet running, the frontend automatically activates **Local Worker Sandbox** mode so reviewers can test Login, LinkedIn OAuth connection, scheduling, `scheduled -> processing -> published` state transitions, and simulated `503` exponential backoff retries without duplicate posts.

## Expected Backend REST Contract (`LPS-Backend`)

- `GET /api/health` — Microservice health check (`200 OK`)
- `POST /api/auth/login` — Operator sign in (`{ email, password }` -> `{ user, token }`)
- `GET /api/auth/linkedin/start` — Returns LinkedIn OAuth authorization URL
- `POST /api/linkedin/connect` — Persists encrypted OAuth credentials/tokens
- `POST /api/linkedin/disconnect` — Revokes/disconnects stored LinkedIn connection
- `GET /api/posts` — Returns `{ posts, logs }`
- `POST /api/posts` — Enqueues post (`{ content, scheduledAt, idempotencyKey }`)
- `POST /api/posts/:id/retry` — Re-queues failed job preserving `idempotencyKey`
- `DELETE /api/posts/:id` — Removes scheduled job
