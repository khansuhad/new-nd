# Setup & deployment guide

This document explains how the project was built, how to run it on **localhost**, and how to deploy on a **VPS**.

---

## What was wrong on localhost?

The app **always connects to PostgreSQL on startup** to run Drizzle migrations. If Postgres is not running, you see:

```text
ECONNREFUSED 127.0.0.1:5432
Migration attempt 1/15 failed...
```

That is not a NestJS bug. Common causes:

| Problem | Fix |
|--------|-----|
| PostgreSQL not started | Run `npm run db:up` (needs Docker Desktop running) |
| Docker Desktop not running | Open Docker Desktop, wait until it says "Running", then `npm run db:up` |
| Wrong `DATABASE_URL` | Use `localhost` for local dev, `db` only inside Docker Compose |
| `.env` ignored (fixed) | Project now loads `.env` via `dotenv` in `src/env.ts` |

---

## How this project was built

### 1. Tech choices

- **NestJS 11** — HTTP API on port 3000
- **Drizzle ORM** — schema + typed queries
- **drizzle-kit** — generate SQL migrations into `drizzle/`
- **PostgreSQL 16** — via Docker image `postgres:16-alpine`
- **Docker multi-stage** — build TypeScript in one stage, run slim production image in another

### 2. Folder structure

```text
src/
  main.ts           → load .env, run migrations, start Nest
  app.module.ts     → root module
  app.controller.ts → GET /, /health, /users
  env.ts            → dotenv + DATABASE_URL + PORT helpers
  db/
    schema.ts       → users table definition
    drizzle.ts      → pg Pool + Drizzle client
    migrate.ts      → apply drizzle/ migrations on startup
    seed.ts         → optional sample data
drizzle/            → SQL migration files (committed to git)
Dockerfile          → build + production stages
docker-compose.yml  → app + postgres services
```

### 3. Database schema (`users`)

| Column | Type |
|--------|------|
| id | serial, primary key |
| name | text, not null |
| email | text, unique, not null |
| created_at | timestamptz, default `now()` |

### 4. Startup flow

1. Load `.env` (`src/env.ts`)
2. Connect to Postgres and run migrations from `drizzle/` folder
3. Start NestJS and listen on `PORT` (default **3000**)

### 5. Docker Compose networking

- Service **`db`**: Postgres, hostname `db` inside the Docker network
- Service **`app`**: NestJS, `DATABASE_URL=...@db:5432/app`
- On your machine (local dev): use **`localhost:5434`**, not `db` (5432/5433 may be other HISAB247 DBs)

---

## Prerequisites

Install before running:

1. **Node.js 20+** — [https://nodejs.org](https://nodejs.org)
2. **Docker Desktop** (Windows/Mac) or **Docker Engine** (Linux) — [https://www.docker.com/products/docker-desktop](https://www.docker.com/products/docker-desktop)

Verify:

```bash
node -v
npm -v
docker -v
docker compose version
```

Docker must show containers when you run `docker ps` (Docker Desktop must be **Running**).

---

## Run on localhost (recommended)

### Step 1 — Install dependencies

```bash
cd "path/to/project"
npm install
```

### Step 2 — Environment file

Copy the example env (you may already have `.env`):

```bash
copy .env.example .env
```

On Mac/Linux:

```bash
cp .env.example .env
```

Your `.env` for **local development** should look like:

```env
DATABASE_URL=postgres://postgres:postgres@localhost:5434/app
PORT=3000
```

> Use **`localhost`**, not `db`. The hostname `db` only works inside Docker Compose.

### Step 3 — Start PostgreSQL

**Start Docker Desktop first**, then:

```bash
npm run db:up
```

This runs only the Postgres container (`docker compose up -d db`).

Wait ~5–10 seconds, then check:

```bash
docker compose ps
```

`db` should be **healthy** or **running**.

### Step 4 — Start the API

```bash
npm run dev
```

Or one command (starts DB + app):

```bash
npm run dev:local
```

### Step 5 — Test in browser or terminal

- http://localhost:3000
- http://localhost:3000/health
- http://localhost:3000/users

```bash
curl http://localhost:3000/health
```

Optional seed data:

```bash
npm run db:seed
```

Then open http://localhost:3000/users again.

---

## Run everything with Docker (localhost)

Use this when you want **both** API and Postgres in containers (closest to VPS setup).

1. Start **Docker Desktop**
2. From project folder:

```bash
npm run compose:up
```

Same as:

```bash
docker compose up -d --build
```

3. Test:

- http://localhost:3000
- http://localhost:3000/health

Stop:

```bash
npm run compose:down
```

---

## Run without Docker (native PostgreSQL)

If you cannot use Docker:

1. Install PostgreSQL 16 locally
2. Create database and user:

```sql
CREATE DATABASE app;
-- user postgres / password postgres (or your own)
```

3. Set `.env`:

```env
DATABASE_URL=postgres://YOUR_USER:YOUR_PASSWORD@localhost:5432/app
PORT=3000
```

4. Run:

```bash
npm run build
npm run start
```

Or for development:

```bash
npm run dev
```

---

## NPM scripts reference

| Script | What it does |
|--------|----------------|
| `npm run db:up` | Start **only** Postgres container |
| `npm run db:down` | Stop all compose services |
| `npm run dev` | Nest watch mode (DB must already be running) |
| `npm run dev:local` | `db:up` then `dev` |
| `npm run build` | Compile to `dist/` |
| `npm run start` | Run production build |
| `npm run compose:up` | Build & start app + db in Docker |
| `npm run compose:down` | Stop Docker stack |
| `npm run db:generate` | New migration after schema change |
| `npm run db:push` | Push schema to DB without migration files (dev) |
| `npm run db:seed` | Insert sample users |

---

## VPS deployment

**Full VPS guide:** see **[VPS_DEPLOYMENT.md](./VPS_DEPLOYMENT.md)** (step-by-step, nginx, SSL, backups, security).

Quick summary (Ubuntu example):

### 1. Server requirements

- Ubuntu 22.04+ (or similar Linux)
- 1 GB+ RAM
- Ports **22** (SSH), **3000** (API) or **80/443** behind nginx

### 2. Install Docker on VPS

```bash
sudo apt update
sudo apt install -y ca-certificates curl
curl -fsSL https://get.docker.com | sudo sh
sudo usermod -aG docker $USER
```

Log out and back in, then verify:

```bash
docker compose version
```

### 3. Upload project

**Option A — Git**

```bash
git clone <your-repo-url> app
cd app
```

**Option B — Copy files**

Upload the project folder (include `drizzle/`, `Dockerfile`, `docker-compose.yml`, `package.json`, `src/`, etc.). Do **not** upload `node_modules/`.

### 4. Production env on VPS

Create `.env` on the server (optional; compose already sets `DATABASE_URL` for the app service):

```env
DATABASE_URL=postgres://postgres:postgres@db:5432/app
PORT=3000
```

For production, change the Postgres password in `docker-compose.yml` and use a strong password in `DATABASE_URL`.

### 5. Start the stack

```bash
docker compose up -d --build
```

Check logs:

```bash
docker compose logs -f app
```

You should see:

```text
Database migrations applied.
Server listening on http://localhost:3000
```

### 6. Open firewall (if using UFW)

```bash
sudo ufw allow 3000/tcp
sudo ufw enable
```

Test from your PC (replace `YOUR_VPS_IP`):

```text
http://YOUR_VPS_IP:3000/health
```

### 7. Reverse proxy (recommended for production)

Use **nginx** + **Let's Encrypt** so the API is on HTTPS port 443 instead of exposing 3000 publicly.

Example nginx site:

```nginx
server {
    listen 80;
    server_name api.yourdomain.com;

    location / {
        proxy_pass http://127.0.0.1:3000;
        proxy_http_version 1.1;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
    }
}
```

Then:

```bash
sudo apt install -y nginx certbot python3-certbot-nginx
sudo certbot --nginx -d api.yourdomain.com
```

### 8. Updates on VPS

```bash
cd app
git pull
docker compose up -d --build
```

---

## Troubleshooting

### `ECONNREFUSED` on port 5434

- Postgres is not running → `npm run db:up` or start Docker Desktop
- Check: `docker compose ps`

### `password authentication failed` (28P01)

- You connected to the **wrong** Postgres (ports **5432** = `hisab247:hisab247`, **5433** = `app:app`)
- Use this project's URL: `postgres://postgres:postgres@localhost:5434/app`
- Run `npm run db:up` then `npm run dev`

### `EADDRINUSE` on port 3000

- Another app (often `hisab247-backend`) is already on port 3000
- This starter defaults to **port 3001** in `.env` — use http://localhost:3001
- Or stop the other process and set `PORT=3000` in `.env`

### `ECONNREFUSED` on the API port

- App not started yet or crashed during migrations
- Run `npm run dev` again after DB is up

### Docker: `pipe/dockerDesktopLinuxEngine` not found

- **Docker Desktop is not running** — open it and wait until ready

### `database "app" does not exist`

- Recreate DB container:

```bash
docker compose down -v
docker compose up -d db
```

(`-v` removes volume — only if you can lose data)

### Migrations fail after schema change

```bash
npm run db:generate
git add drizzle/
npm run dev
```

### `.env` uses `@db` but you run `npm run dev` on Windows

- Change to `@localhost` for local dev (see `.env.example`)

---

## Quick checklist

**Local dev**

- [ ] Docker Desktop running
- [ ] `npm install`
- [ ] `.env` with `localhost` in `DATABASE_URL`
- [ ] `npm run db:up`
- [ ] `npm run dev`
- [ ] Open http://localhost:3000/health

**VPS**

- [ ] Docker installed
- [ ] Project uploaded
- [ ] `docker compose up -d --build`
- [ ] Firewall / nginx configured
- [ ] http://YOUR_IP:3000/health returns `{"status":"ok","database":"connected"}`
