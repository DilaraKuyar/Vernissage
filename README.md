# Vernissage ~ _a virtual museum_

**Vernissage** is a 3D virtual museum and exhibition curation platform built on The Metropolitan Museum of Art (Met) Open Access (CC0) collection. Curate themed exhibitions from real museum artworks, turn your own photos into oil-painting-style pieces right in the browser, and walk through exhibitions in an interactive 3D gallery room.

## Live

- **Site:** https://vernissage-exhibit.vercel.app
- **API:** https://vernissage-api.onrender.com (health check: https://vernissage-api.onrender.com/api/health)

> **First visit may be slow.** The API runs on Render's free plan, which puts it to sleep after 15 minutes without traffic. The first request after that can take **about 50 seconds** while the server wakes up; the site shows a "Waking up the server" notice meanwhile. After that it responds normally.

## Features

- **Interactive 3D gallery room:** a 16 m × 10 m room with 12 wall slots (Three.js + React Three Fiber), smooth camera focus, guided tours, three room themes (`white`, `dark`, `warm`), keyboard navigation, and a list view on mobile or without WebGL. The room is loaded as a separate chunk only when it is opened.
- **Drag-and-drop exhibition editor:** arrange up to 12 artworks across four walls with `@dnd-kit/core`, write wall texts, save drafts, publish (at least 3 artworks) and preview in 3D.
- **PhotoStudio:** turns uploaded photos into painted artworks entirely in the browser (Canvas + Web Worker: Reinhard Lab color transfer, Kuwahara oil-painting filter, canvas grain) with live preview sliders.
- **Met Museum integration:** cached access to The Met Collection API and an image proxy that serves CORS-safe textures for WebGL and Canvas.
- **Social & moderation:** likes, comments, per-artwork visitor reactions (`moving`, `surprising`, `thoughtful`, guests included), and an admin panel for featuring exhibitions and managing roles.

## Tech stack

| Layer | Technology |
| --- | --- |
| **Language** | JavaScript (ES Modules) |
| **Frontend** | Vite 6, React 19, Tailwind CSS v4 (`@tailwindcss/vite`), React Router v7, Axios |
| **3D & interaction** | `three`, `@react-three/fiber`, `@react-three/drei`, `@dnd-kit/core`, Canvas + Web Worker |
| **Backend** | Node.js, Express 5, Multer, Zod |
| **Database** | MongoDB Atlas + Mongoose |
| **Auth & security** | `bcryptjs`, `jsonwebtoken` (JWT), `helmet`, `cors`, `express-rate-limit` |
| **Testing & tooling** | Vitest, Supertest, ESLint v9, Prettier |
| **Deployment** | Vercel (frontend), Render (API), MongoDB Atlas (database) |

## Project structure

```text
vernissage/
├── eslint.config.mjs, .prettierrc, .prettierignore
├── docs/                         # Postman collection
├── client/                       # Vite + React + Tailwind frontend
│   ├── .env.example
│   ├── vercel.json               # SPA rewrite rules
│   └── src/
│       ├── api/                  # Axios instance (http.js) and endpoint modules
│       ├── components/           # layout, ui, collection, editor, exhibitions, gallery3d
│       ├── config/               # room layout, themes, collection settings
│       ├── context/              # AuthContext.jsx
│       ├── hooks/                # data and UI hooks
│       ├── pages/                # route-level pages
│       └── utils/                # paintify (Web Worker) and format helpers
└── server/                       # Node.js + Express + Mongoose API
    ├── .env.example
    └── src/
        ├── app.js                # Express app, middleware, routes
        ├── server.js             # DB connection and startup
        ├── config/               # env.js, db.js
        ├── controllers/  middleware/  models/  routes/  validators/
        ├── scripts/              # seedDemo.js, seedShowcase.js, updateShowcase*.js
        ├── services/             # metService.js, cache.js
        ├── tests/                # Vitest + Supertest tests
        └── utils/
```

## Run locally

### Prerequisites

- **Node.js 22 LTS** or newer
- A **MongoDB Atlas** cluster (or any MongoDB) and its connection URI

### 1. Clone

```bash
git clone <repo-url>
cd Vernissage
```

### 2. API (`server/`)

```bash
cd server
npm install
cp .env.example .env
```

Fill in `server/.env` (see [Environment variables](#environment-variables)). Locally we use **`PORT=5001`**: on macOS, port 5000 is taken by AirPlay Receiver. Then start the API:

```bash
npm run dev
```

Check it with `http://localhost:5001/api/health`, which answers `{ "status": "ok" }`.

### 3. Frontend (`client/`)

In a second terminal:

```bash
cd client
npm install
cp .env.example .env
```

In `client/.env`, `VITE_API_URL` must point to the API from step 2, including `/api` (for example `http://localhost:5001/api`). Then:

```bash
npm run dev
```

Open the address Vite prints (by default `http://localhost:5173`). It must be listed in the API's `CLIENT_ORIGIN`.

### 4. Demo data (optional)

Set `SEED_ADMIN_PASSWORD` and `SEED_CURATOR_PASSWORD` in `server/.env` to passwords of your own (there are no defaults; the script stops without them), then:

```bash
cd server
node src/scripts/seedDemo.js
```

It creates an admin and a curator account and five published demo exhibitions in the database that `MONGODB_URI` points to.

For a fuller showcase (15 fictional curators, about 30 exhibitions, follows, likes, comments, reactions and notifications) use `seedShowcase.js`. It also needs `SEED_USER_PASSWORD`. It **empties every collection except the Met artwork cache**, after writing a backup to `server/backups/` (ignored by git). That includes real accounts, so once people have signed up use the update scripts below instead. It asks for the target explicitly:

```bash
cd server
node src/scripts/seedShowcase.js --target=test                              # MONGODB_URI_TEST
node src/scripts/seedShowcase.js --target=production --confirm-production   # MONGODB_URI
```

When artworks in `showcaseData.js` change after the showcase is live, `updateShowcaseArtworks.js` updates only the affected exhibitions in place instead of seeding again: it swaps the artworks, deletes reactions on artworks that are no longer hung, recomputes `likesCount` and leaves users, follows, likes and other comments as they are. It also writes a backup first, and `--dry-run` shows the plan:

```bash
node src/scripts/updateShowcaseArtworks.js --target=test --dry-run
node src/scripts/updateShowcaseArtworks.js --target=production --confirm-production
```

`updateShowcaseUsers.js` does the same for people: it gives the demo curator and the 15 community accounts the names, emails and profile pictures from `showcaseData.js`. Passwords and all other accounts stay as they are. The pictures are square details of public-domain Met artworks, cropped with `sharp` (a dev dependency) from the `avatar` entry of each person:

```bash
node src/scripts/updateShowcaseUsers.js --target=test --dry-run
node src/scripts/updateShowcaseUsers.js --target=production --confirm-production
```

## Environment variables

Copy each `.env.example` to `.env` and fill in your own values. Never commit `.env` files; when you add a variable, add it to `.env.example` too.

### `server/.env`

| Variable | Required | What it does |
| --- | --- | --- |
| `MONGODB_URI` | yes | Connection string of the app's MongoDB database. |
| `JWT_SECRET` | yes | Signs login tokens. A random string of at least 32 characters; the server refuses to start with a missing, short or example value. `.env.example` shows how to generate one. |
| `JWT_EXPIRES_IN` | no | How long a login token is valid (default 7 days). |
| `CLIENT_ORIGIN` | yes | Address(es) of the frontend allowed by CORS, without a trailing slash; separate several with commas (e.g. a phone on the same Wi-Fi, Vercel preview addresses). Requests and 3D textures from other addresses are blocked. |
| `PORT` | no | Port the API listens on. Use 5001 locally; Render sets its own. |
| `MONGODB_URI_TEST` | for tests | A **separate** database for `npm test`. The tests empty it on every run, so never point it at the real database. Without it the API tests are skipped. |
| `SEED_ADMIN_EMAIL` | no | Email of the demo admin created by the seed script. |
| `SEED_ADMIN_PASSWORD` | for seeding | Password of the demo admin. |
| `SEED_CURATOR_PASSWORD` | for seeding | Password of the demo curator. |
| `SEED_USER_PASSWORD` | for the showcase seed | Password of the community accounts created by `seedShowcase.js`. |
| `SEED_CURATOR_EMAIL` | no | Email of the showcase demo curator (default `curator@example.com`). |

### `client/.env`

| Variable | Required | What it does |
| --- | --- | --- |
| `VITE_API_URL` | yes | Base URL of the API, ending in `/api`. On Vercel it points to the Render API. |

## Tests and checks

API tests (inside `server/`, needs `MONGODB_URI_TEST`):

```bash
npm test
```

In `server/` or `client/`:

```bash
npm run lint          # ESLint
npm run format:check  # Prettier, without changing files
npm run format        # Prettier, fixes formatting
```

Frontend production build (inside `client/`):

```bash
npm run build
```

## Contributing & Git workflow

- Never push directly to `main`; create a branch per task (`feature/<short-name>`, `fix/<short-name>`).
- Open a pull request and get at least one review before merging.
- Use short, imperative commit messages in English (e.g. `Add exhibition CRUD routes`).
- Run `npm run lint` and `npm run format` before committing.

## Team

<!-- Team members are added here. -->

## Attribution

Artwork metadata and images come from [The Metropolitan Museum of Art Collection API](https://metmuseum.github.io/) under the CC0 Public Domain license.
