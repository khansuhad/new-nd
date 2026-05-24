# NestJS + Drizzle + PostgreSQL Starter

Minimal production-ready backend for VPS deployment testing.

## Quick start

**Guides:**

- **[SETUP.md](./SETUP.md)** — local development (Windows/Mac)
- **[VPS_DEPLOYMENT.md](./VPS_DEPLOYMENT.md)** — full VPS setup (Docker, nginx, HTTPS, backups)

### Local development (Windows / Mac)

1. Install [Node.js](https://nodejs.org) and start **Docker Desktop**
2. `npm install`
3. Copy `.env.example` → `.env` (use `localhost` in `DATABASE_URL`)
4. `npm run db:up` — start Postgres
5. `npm run dev` — start API

Or: `npm run dev:local` (steps 4 + 5 together)

- http://localhost:3001/health

### Docker (app + database)

```bash
docker compose up -d --build
```

## Common localhost issue

If the app crashes with **`ECONNREFUSED`** or **`password authentication failed`**, see [SETUP.md](./SETUP.md). This project uses Docker Postgres on port **5434** (`postgres:postgres`).

## Scripts

| Script | Description |
|--------|-------------|
| `npm run db:up` | Start Postgres only |
| `npm run dev` | Nest watch (DB must be up) |
| `npm run dev:local` | `db:up` + `dev` |
| `npm run compose:up` | Docker: app + db |
| `npm run build` | Compile TypeScript |
| `npm run start` | Run `dist/main.js` |

See [SETUP.md](./SETUP.md) for full script list and VPS steps.
