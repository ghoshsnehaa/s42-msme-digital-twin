# SOAIDEATHON S42
## Consent-Based MSME Cash-Flow Digital Twin for Invoice Risk and Working-Capital Resilience

---

## Project Structure

```
S42/
├── client/     # React + Vite + Tailwind CSS + shadcn/ui frontend
└── server/     # Node.js + Express + Prisma + PostgreSQL backend
```

## Quick Start

### 1. Configure the server environment
```bash
cd server
cp .env.example .env
# Edit .env and set your DATABASE_URL
```

### 2. Run database migrations (requires PostgreSQL)
```bash
cd server
npx prisma migrate dev --name init
```

### 3. Start the backend
```bash
cd server
npm run dev
# → API server starts on http://localhost:5000
# → Health check: GET http://localhost:5000/api/v1/health
```

### 4. Start the frontend
```bash
cd client
npm run dev
# → Vite dev server starts on http://localhost:5173
```

## Tech Stack

| Layer | Technology |
|---|---|
| Frontend | React 18, Vite, Tailwind CSS v4, shadcn/ui |
| Routing | React Router DOM v6 |
| HTTP Client | Axios |
| Backend | Node.js 18+, Express 4 |
| ORM | Prisma 5 |
| Database | PostgreSQL |
| Validation | Zod |
| Security | Helmet, CORS |
| Logging | Winston, Morgan |

## Architecture

```
client/src/
  components/ui/   shadcn/ui component library
  services/        Axios API wrappers
  hooks/           Custom React hooks
  store/           Global state (Zustand, future)
  pages/           Route-level page components

server/src/
  routes/          Express routers (URL definitions only)
  controllers/     HTTP handlers (thin — no business logic)
  services/        Business logic + Prisma queries
  engines/         Pure deterministic financial calculations
  ai/              AI/LLM explanation layer (future)
  middleware/      Zod validation, error handlers
  config/          Env validation, Prisma singleton
  utils/           Logger and shared utilities
```

## API

All endpoints are prefixed `/api/v1/`

| Method | Endpoint | Status |
|---|---|---|
| GET | `/health` | ✅ Live |
| POST | `/auth/register` | 🔜 Planned |
| POST | `/auth/login` | 🔜 Planned |
| GET/POST | `/businesses` | 🔜 Planned |
| GET/POST | `/invoices` | 🔜 Planned |
| GET/POST | `/cashflow/:id/snapshot` | 🔜 Planned |
| POST/DELETE | `/consents` | 🔜 Planned |
