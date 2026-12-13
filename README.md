# Vernissage ~ _a virtual museum_

**Vernissage** is a 3D virtual museum and exhibition curation platform built on top of The Metropolitan Museum of Art (Met) Open Access (CC0) collection. Curate themed exhibitions from real museum artworks, transform your own photos into oil-painting-style pieces directly in the browser, and explore exhibitions inside an interactive 3D gallery room.

## Live Demo

- **Frontend (Vercel):** `https://vernissage.vercel.app` _(to be updated after deploy)_
- **Backend API (Render):** `https://vernissage-api.onrender.com/api` _(to be updated after deploy)_
- **Health Check:** `https://vernissage-api.onrender.com/api/health`

## Features

- **Interactive 3D Gallery Room:** A 16m × 10m gallery with 12 wall slots powered by Three.js and React Three Fiber, featuring smooth camera focus transitions, guided tours, 3 room themes (`white`, `dark`, `warm`), keyboard navigation, and automatic list-view fallback on mobile or non-WebGL devices.
- **Drag-and-Drop Exhibition Editor:** Arrange up to 12 artworks across four walls with `@dnd-kit/core`, write curatorial wall texts, save drafts, publish exhibitions (minimum 3 artworks), and preview in 3D.
- **PhotoStudio (Browser-Based Style Transfer):** Convert uploaded photos into painted artworks entirely client-side using Canvas and a Web Worker (Reinhard Lab color transfer, Kuwahara oil-painting filter, and subtle canvas grain) with live preview sliders.
- **Met Museum Integration & Closed Image Proxy:** Cached access to The Met Collection API (`/v1.1/search`, `/v1/objects`, `/v1/departments`) and a closed image proxy serving CORS-safe textures for WebGL and Canvas.
- **Social & Moderation:** Exhibition likes, comments CRUD, per-artwork visitor reactions (`moving`, `surprising`, `thoughtful`) including guest support, and an admin panel for featuring exhibitions and managing roles.

## Tech Stack

| Layer | Technology |
| --- | --- |
| **Language** | JavaScript (ES Modules) |
| **Frontend** | Vite 6, React 19, Tailwind CSS v4 (`@tailwindcss/vite`), React Router v7, Axios |
| **3D & Interaction** | `three`, `@react-three/fiber`, `@react-three/drei`, `@dnd-kit/core`, Canvas + Web Worker |
| **Backend** | Node.js 22+ LTS, Express 5, Multer, Zod |
| **Database** | MongoDB Atlas + Mongoose |
| **Auth & Security** | `bcryptjs`, `jsonwebtoken` (JWT), `helmet`, `cors`, `express-rate-limit` |
| **Testing & Tooling** | Vitest, Supertest, ESLint v9, Prettier |
| **Deployment** | Vercel (Frontend), Render (Backend), MongoDB Atlas (Database) |

## Project Structure

```text
vernissage/
├── .gitignore
├── .prettierrc
├── .prettierignore
├── eslint.config.mjs
├── client/                       # Vite + React + Tailwind frontend
│   ├── .env.example
│   ├── vercel.json               # SPA rewrite rules
│   └── src/
│       ├── api/                  # Axios instance and endpoint modules
│       ├── components/           # layout, ui, collection, editor, exhibitions, gallery3d
│       ├── config/               # roomLayout.js, styleSuggestions.js
│       ├── context/              # AuthContext.jsx
│       ├── hooks/                # useAuth, useFetch, useDebounce
│       ├── pages/                # Route-level page components
│       └── utils/                # paintify (Web Worker) and format helpers
└── server/                       # Node.js + Express + Mongoose backend
    ├── .env.example
    └── src/
        ├── app.js                # Express app, middleware, and route mounting
        ├── server.js             # DB connection and server startup
        ├── config/               # env.js, db.js
        ├── controllers/          # Request handlers
        ├── middleware/           # auth, requireRole, validate, errorHandler
        ├── models/               # User, Artwork, UserArtwork, Exhibition, Like, Comment, Reaction
        ├── routes/               # auth, collection, exhibitions, comments, userArtworks, admin
        ├── scripts/              # seedDemo.js
        ├── services/             # metService.js, cache.js
        ├── tests/                # Vitest + Supertest integration tests
        ├── utils/                # ApiError.js, color.js
        └── validators/           # Zod validation schemas
```

## Getting Started

### Prerequisites

- **Node.js 22 LTS** or higher
- **MongoDB Atlas** connection URI (`MONGODB_URI`)

### 1. Clone the repository

```bash
git clone <repo-url>
cd Vernissage
```

### 2. Backend setup (`server/`)

```bash
cd server
npm install
cp .env.example .env
```

Configure `server/.env`:

| Variable | Example / Notes |
| --- | --- |
| `MONGODB_URI` | `mongodb+srv://<user>:<password>@cluster.mongodb.net/vernissage` |
| `JWT_SECRET` | Random secret, at least 32 characters (required; the server won't start without it). Generate: `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"` |
| `JWT_EXPIRES_IN` | `7d` |
| `CLIENT_ORIGIN` | `http://localhost:5173` _(no trailing slash)_. Several addresses, separated by commas: `http://localhost:5173,http://192.168.1.36:5173`. Add every address the site is opened from (a phone on the same Wi-Fi, Vercel preview addresses); otherwise the browser blocks the API and the 3D room's textures (CORS). |
| `PORT` | `5000` |

Start the development server:

```bash
npm run dev
```

Verify with `GET http://localhost:5000/api/health` — it should return `{ "status": "ok" }`.

### 3. Frontend setup (`client/`)

In a separate terminal:

```bash
cd client
npm install
cp .env.example .env
```

Configure `client/.env`:

```env
VITE_API_URL=http://localhost:5000/api
```

Start the Vite dev server:

```bash
npm run dev
```

### 4. Seed demo data

Populate MongoDB with sample published exhibitions and an admin user. First set `SEED_ADMIN_PASSWORD` and `SEED_CURATOR_PASSWORD` in `server/.env` to passwords of your own (there are no defaults; the script stops without them):

```bash
cd server
node src/scripts/seedDemo.js
```

## Scripts

Run inside `server/` or `client/`:

```bash
npm run lint          # Run ESLint
npm run format        # Format files with Prettier
npm run format:check  # Check formatting without modifying files
```

Run backend tests (inside `server/`):

```bash
npm test              # Vitest + Supertest
```

## Contributing & Git Workflow

- Never push directly to `main`; create a branch per task (`feature/<short-name>` or `fix/<short-name>`).
- Open a Pull Request and get at least one review before merging.
- Use short, imperative commit messages in English (e.g., `Add exhibition CRUD routes`).
- Never commit `.env` files; update `.env.example` whenever a new environment variable is introduced.
- Run `npm run lint` and `npm run format` before committing.

## Attribution

Artwork metadata and images are sourced from [The Metropolitan Museum of Art Collection API](https://metmuseum.github.io/) under the CC0 Public Domain license.
