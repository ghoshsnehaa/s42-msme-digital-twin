# SOAIDEATHON S42 — Project Foundation

> **Goal**: Scaffold the production-quality monorepo for the *Consent-Based MSME Cash-Flow Digital Twin* application — frontend, backend, database schema, and all tooling configuration — without implementing any business logic yet.

---

## Proposed Folder Structure

```
S42/
├── client/                      # React + Vite frontend
│   ├── public/
│   ├── src/
│   │   ├── assets/
│   │   ├── components/
│   │   │   └── ui/              # shadcn/ui generated components
│   │   ├── hooks/
│   │   ├── lib/
│   │   │   └── utils.js         # shadcn cn() helper
│   │   ├── pages/
│   │   ├── services/            # API client (axios wrappers)
│   │   ├── store/               # Global state (future: Zustand/Context)
│   │   ├── App.jsx
│   │   └── main.jsx
│   ├── index.html
│   ├── vite.config.js
│   ├── tailwind.config.js
│   ├── postcss.config.js
│   ├── components.json          # shadcn/ui config
│   └── package.json
│
├── server/                      # Node.js + Express backend
│   ├── prisma/
│   │   ├── schema.prisma        # DB schema (PostgreSQL)
│   │   └── migrations/
│   ├── src/
│   │   ├── config/
│   │   │   ├── env.js           # Validated env vars (dotenv + Zod)
│   │   │   └── database.js      # Prisma client singleton
│   │   ├── controllers/         # HTTP request handlers (thin layer)
│   │   ├── routes/              # Express routers (v1 prefix)
│   │   │   └── index.js
│   │   ├── services/            # Business logic / DB calls
│   │   ├── engines/             # Deterministic financial calculation engines
│   │   ├── ai/                  # AI/LLM explanation layer (future)
│   │   ├── middleware/
│   │   │   ├── errorHandler.js
│   │   │   ├── notFound.js
│   │   │   └── validate.js      # Zod request validation middleware
│   │   ├── utils/
│   │   │   └── logger.js        # Winston/console logger
│   │   └── app.js               # Express app factory
│   ├── index.js                 # Entry point (server bootstrap)
│   ├── .env.example
│   └── package.json
│
├── .gitignore
└── README.md
```

---

## Proposed Changes

### Frontend (`client/`)

#### [NEW] `client/package.json`
Vite + React project. Key dependencies:
- `react`, `react-dom`
- `vite`, `@vitejs/plugin-react`
- `tailwindcss`, `postcss`, `autoprefixer`
- `@radix-ui/*` primitives (via shadcn/ui)
- `class-variance-authority`, `clsx`, `tailwind-merge` (shadcn helpers)
- `lucide-react` (icons)
- `axios` (API calls)
- `react-router-dom` (routing)

#### [NEW] `client/vite.config.js`
Proxy `/api` requests to `http://localhost:5000` for dev.

#### [NEW] `client/tailwind.config.js` + `postcss.config.js`
Standard Tailwind v3 config with shadcn/ui CSS variable theme.

#### [NEW] `client/components.json`
shadcn/ui CLI configuration (style: default, rsc: false, tsx: false).

#### [NEW] `client/src/lib/utils.js`
`cn()` utility (clsx + tailwind-merge).

#### [NEW] `client/src/App.jsx`
Minimal app with React Router — placeholder routes for Dashboard, Invoices, Cash Flow.

---

### Backend (`server/`)

#### [NEW] `server/package.json`
Key runtime dependencies:
- `express`
- `@prisma/client`
- `zod`
- `helmet`
- `cors`
- `dotenv`
- `morgan` (HTTP logging)
- `winston` (structured logging)

Dev dependencies:
- `prisma` (CLI)
- `nodemon`

#### [NEW] `server/prisma/schema.prisma`
PostgreSQL data source. Initial models:
- `User` — MSME business owner identity
- `Business` — MSME entity (name, GSTIN, sector)
- `Consent` — data-sharing consent records
- `Invoice` — invoice metadata (amount, due date, status)
- `CashFlowSnapshot` — periodic cash-flow state capture

#### [NEW] `server/src/config/env.js`
Zod schema validating all required env vars at startup:
`DATABASE_URL`, `PORT`, `NODE_ENV`, `CLIENT_ORIGIN`, `JWT_SECRET`

#### [NEW] `server/src/app.js`
Express app with: `helmet()`, `cors()`, `express.json()`, `morgan`, `/api/v1` router, error handlers.

#### [NEW] `server/src/routes/index.js`
Top-level v1 router mounting sub-routers:
- `/health` — liveness probe
- `/auth` — placeholder
- `/businesses` — placeholder
- `/invoices` — placeholder
- `/cashflow` — placeholder

#### [NEW] `server/src/middleware/`
- `validate.js` — Zod-based request body/params/query validator factory
- `errorHandler.js` — centralised async error handler
- `notFound.js` — 404 handler

#### [NEW] `server/.env.example`
Template for all required environment variables.

---

## Open Questions

> [!IMPORTANT]
> **PostgreSQL connection**: Do you have a local PostgreSQL instance running, or should I configure the schema for a cloud service (e.g., Supabase, Neon)? The `.env.example` will use a generic `DATABASE_URL` — you'll need to fill it in before running `prisma migrate dev`.

> [!NOTE]
> **shadcn/ui components**: For the foundation I'll initialise the shadcn config and install the `Button` and `Card` primitives as a smoke-test. All further components will be added on demand.

> [!NOTE]
> **Authentication**: The `User` model and `/auth` route are scaffolded but no auth logic is implemented yet. JWT_SECRET is in env vars so the slot is ready.

---

## Verification Plan

### Automated
1. `cd server && npm install` — must exit 0
2. `cd client && npm install` — must exit 0
3. `node server/index.js` — server must start and log `Listening on port 5000`
4. `GET http://localhost:5000/api/v1/health` — must return `{ status: "ok" }`
5. `cd client && npm run dev` — Vite dev server must start on port 5173

### Manual
- Open `http://localhost:5173` and confirm the placeholder UI renders without console errors.
- Confirm `prisma validate` passes against the schema file.
