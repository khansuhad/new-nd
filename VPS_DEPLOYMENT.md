# VPS deployment guide — NestJS + Drizzle + PostgreSQL

Complete step-by-step guide to deploy this starter on a Linux VPS (Ubuntu 22.04/24.04). Written for beginners and production use.

**Related docs:** [SETUP.md](./SETUP.md) (local Windows/Mac development) · [README.md](./README.md) (quick start)

---

## Table of contents

1. [What you are deploying](#1-what-you-are-deploying)
2. [VPS requirements](#2-vps-requirements)
3. [Architecture on the server](#3-architecture-on-the-server)
4. [Create and access the VPS](#4-create-and-access-the-vps)
5. [Initial server hardening](#5-initial-server-hardening)
6. [Install Docker](#6-install-docker)
7. [Upload the project](#7-upload-the-project)
8. [Production configuration](#8-production-configuration)
9. [Deploy with Docker Compose](#9-deploy-with-docker-compose)
10. [Verify the deployment](#10-verify-the-deployment)
11. [Nginx reverse proxy + HTTPS](#11-nginx-reverse-proxy--https)
12. [Firewall (UFW)](#12-firewall-ufw)
13. [Updates and rollbacks](#13-updates-and-rollbacks)
14. [Backups](#14-backups)
15. [Monitoring and logs](#15-monitoring-and-logs)
16. [Troubleshooting](#16-troubleshooting)
17. [Security checklist](#17-security-checklist)

---

## 1. What you are deploying

This repository is a minimal API backend:

| Component | Role |
|-----------|------|
| **NestJS** | HTTP API (routes: `/`, `/health`, `/users`) |
| **Drizzle ORM** | Database access + migrations |
| **PostgreSQL 16** | Data store (`users` table) |
| **Docker** | Runs app + database as containers |

On startup the app:

1. Connects to PostgreSQL
2. Runs SQL migrations from the `drizzle/` folder
3. Listens for HTTP requests (port **3000** inside the container)

You do **not** need Node.js installed on the VPS host — only **Docker**.

---

## 2. VPS requirements

### Minimum specs

| Resource | Minimum | Recommended |
|----------|---------|-------------|
| CPU | 1 vCPU | 2 vCPU |
| RAM | 1 GB | 2 GB |
| Disk | 10 GB SSD | 20 GB SSD |
| OS | Ubuntu 22.04 LTS | Ubuntu 24.04 LTS |

### Network / DNS

- A **public IPv4** address (from your provider)
- Optional but recommended: a **domain** pointing to that IP (e.g. `api.yourdomain.com` → `A` record → VPS IP)

### Ports

| Port | Purpose | Public? |
|------|---------|---------|
| **22** | SSH (server admin) | Yes (restrict by IP if possible) |
| **80** | HTTP (nginx, certbot) | Yes |
| **443** | HTTPS (nginx) | Yes |
| **3001** | API (direct test only) | No — use nginx instead |
| **5434** | Postgres (local dev only) | **Never** on production VPS |

---

## 3. Architecture on the server

### Recommended production layout

```text
Internet
    │
    ▼
┌─────────────────────────────────────┐
│  VPS (Ubuntu)                        │
│                                      │
│  nginx :443 (HTTPS)                  │
│      │ proxy_pass                    │
│      ▼                               │
│  127.0.0.1:3001  ◄── app container   │
│                         │            │
│                         │ Docker     │
│                         │ network    │
│                         ▼            │
│                    db container      │
│                    (Postgres)        │
│                    NOT on public IP  │
└─────────────────────────────────────┘
```

- **nginx** terminates SSL and forwards to the app.
- **PostgreSQL** stays on the internal Docker network (`db` hostname). It is **not** exposed to the internet.
- The API container is bound to **127.0.0.1:3001** so only nginx (on the same machine) can reach it.

This project includes `docker-compose.prod.yml` for that layout.

---

## 4. Create and access the VPS

### 4.1 Create a server

Use any provider (DigitalOcean, Hetzner, Linode, Vultr, AWS Lightsail, etc.):

1. Create a droplet/instance
2. Choose **Ubuntu 22.04** or **24.04**
3. Add your **SSH public key** (recommended) or note the root password
4. Note the **public IP** (example: `203.0.113.50`)

### 4.2 Connect with SSH

From your computer (PowerShell, Mac, or Linux):

```bash
ssh root@203.0.113.50
```

Or with a non-root user:

```bash
ssh deploy@203.0.113.50
```

Replace `203.0.113.50` with your VPS IP.

### 4.3 Optional: create a deploy user

If you logged in as `root`, create a dedicated user:

```bash
adduser deploy
usermod -aG sudo deploy
rsync --archive --chown=deploy:deploy ~/.ssh /home/deploy
```

Log out and connect as `deploy`:

```bash
ssh deploy@203.0.113.50
```

All following commands assume you are logged into the VPS.

---

## 5. Initial server hardening

### 5.1 Update packages

```bash
sudo apt update && sudo apt upgrade -y
```

### 5.2 Set timezone (optional)

```bash
sudo timedatectl set-timezone Asia/Dhaka
timedatectl
```

### 5.3 Set hostname (optional)

```bash
sudo hostnamectl set-hostname api-prod
```

---

## 6. Install Docker

### 6.1 Install Docker Engine + Compose plugin

```bash
sudo apt install -y ca-certificates curl gnupg
curl -fsSL https://get.docker.com | sudo sh
```

### 6.2 Allow your user to run Docker (no sudo every time)

```bash
sudo usermod -aG docker $USER
```

**Important:** Log out of SSH and log back in for the group change to apply.

### 6.3 Verify installation

```bash
docker --version
docker compose version
docker run hello-world
```

You should see a success message from the hello-world container.

### 6.4 Enable Docker on boot

```bash
sudo systemctl enable docker
sudo systemctl start docker
```

---

## 7. Upload the project

Choose **one** method.

### Option A — Git (recommended)

On the VPS:

```bash
cd ~
git clone https://github.com/YOUR_USER/YOUR_REPO.git nestjs-starter
cd nestjs-starter
```

Use your real repository URL. If the repo is private, set up a deploy key or HTTPS token.

### Option B — SCP from your PC

From your **local** machine (not on the VPS):

```bash
scp -r "E:\Paid-Projects\KENTASOFT\HISAB247\New folder 1" deploy@203.0.113.50:~/nestjs-starter
```

On Windows PowerShell you can also use WinSCP or FileZilla.

### Option C — ZIP upload

1. Zip the project on your PC (exclude `node_modules` and `dist`)
2. Upload `nestjs-starter.zip` to the VPS
3. On the VPS:

```bash
cd ~
unzip nestjs-starter.zip -d nestjs-starter
cd nestjs-starter
```

### Files that must exist on the VPS

```text
nestjs-starter/
  Dockerfile
  docker-compose.yml
  docker-compose.prod.yml
  package.json
  package-lock.json
  drizzle/                 ← SQL migrations (required)
  src/
  nest-cli.json
  tsconfig.json
  tsconfig.build.json
```

Do **not** upload `node_modules/` — Docker builds dependencies inside the image.

---

## 8. Production configuration

### 8.1 Why change default passwords?

The default `docker-compose.yml` uses:

- Postgres user: `postgres`
- Postgres password: `postgres`

That is fine for **local development only**. On a public VPS you **must** use strong secrets.

### 8.2 Create production environment file

On the VPS, in the project folder:

```bash
cd ~/nestjs-starter
cp .env.production.example .env.production
nano .env.production
```

Example (replace the password with a long random string):

```env
POSTGRES_USER=postgres
POSTGRES_PASSWORD=K8x#mP2vL9nQ4wR7yT1zA5bC0dE6fG3h
POSTGRES_DB=app
DATABASE_URL=postgres://postgres:K8x#mP2vL9nQ4wR7yT1zA5bC0dE6fG3h@db:5432/app
PORT=3000
```

Generate a password:

```bash
openssl rand -base64 32
```

**Never commit** `.env.production` to Git. Add it to `.gitignore` if needed.

### 8.3 How secrets are loaded

`docker-compose.yml` already reads `POSTGRES_PASSWORD`, `DATABASE_URL`, and related values from `.env.production` when you pass `--env-file .env.production`. No extra edits are required on the VPS.

### 8.4 Production compose override

`docker-compose.prod.yml` in this repo:

- Removes public Postgres port mapping
- Binds the API to `127.0.0.1:3001` (for nginx only)

You will run:

```bash
npm run compose:prod
```

Or without npm:

```bash
docker compose --env-file .env.production \
  -f docker-compose.yml \
  -f docker-compose.prod.yml \
  up -d --build
```

---

## 9. Deploy with Docker Compose

### 9.1 First deployment

On the VPS, inside the project directory:

```bash
cd ~/nestjs-starter

docker compose --env-file .env.production \
  -f docker-compose.yml \
  -f docker-compose.prod.yml \
  up -d --build
```

What this does:

1. **Build** the NestJS app image (multi-stage `Dockerfile`)
2. **Start** PostgreSQL and wait until healthy
3. **Start** the app container
4. App runs migrations, then listens on port 3000 inside the container
5. Host maps **127.0.0.1:3001** → container **3000**

First build may take 2–5 minutes.

### 9.2 Check container status

```bash
docker compose ps
```

Expected:

| NAME | STATUS |
|------|--------|
| `...-db-1` | Up (healthy) |
| `...-app-1` | Up |

### 9.3 View application logs

```bash
docker compose logs -f app
```

Success looks like:

```text
Database migrations applied.
Server listening on http://localhost:3000
```

Press `Ctrl+C` to stop following logs.

### 9.4 Useful Docker commands

```bash
# Restart only the app after code changes
docker compose --env-file .env.production \
  -f docker-compose.yml -f docker-compose.prod.yml \
  up -d --build app

# Stop everything
docker compose -f docker-compose.yml -f docker-compose.prod.yml down

# Stop and delete database volume (DESTROYS DATA)
docker compose -f docker-compose.yml -f docker-compose.prod.yml down -v
```

---

## 10. Verify the deployment

### 10.1 Test on the VPS (SSH)

```bash
curl -s http://127.0.0.1:3001/health | jq
```

Without `jq`:

```bash
curl http://127.0.0.1:3001/health
```

Expected JSON:

```json
{"status":"ok","database":"connected"}
```

Other endpoints:

```bash
curl http://127.0.0.1:3001/
curl http://127.0.0.1:3001/users
```

### 10.2 Test from your PC (before nginx)

Only if you temporarily expose the port for testing (not recommended long-term):

```bash
curl http://203.0.113.50:3001/health
```

For production, use nginx + domain (next section) instead of opening port 3001 publicly.

---

## 11. Nginx reverse proxy + HTTPS

### 11.1 Point your domain to the VPS

In your DNS provider (Cloudflare, Namecheap, etc.):

| Type | Name | Value |
|------|------|-------|
| A | `api` | `203.0.113.50` |

Wait a few minutes for DNS propagation. Test:

```bash
ping api.yourdomain.com
```

### 11.2 Install nginx and Certbot

On the VPS:

```bash
sudo apt install -y nginx certbot python3-certbot-nginx
```

### 11.3 Create nginx site config

```bash
sudo nano /etc/nginx/sites-available/nestjs-starter
```

Paste (replace `api.yourdomain.com`):

```nginx
server {
    listen 80;
    server_name api.yourdomain.com;

    location / {
        proxy_pass http://127.0.0.1:3001;
        proxy_http_version 1.1;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
    }
}
```

Enable the site:

```bash
sudo ln -s /etc/nginx/sites-available/nestjs-starter /etc/nginx/sites-enabled/
sudo nginx -t
sudo systemctl reload nginx
```

### 11.4 Obtain SSL certificate (HTTPS)

```bash
sudo certbot --nginx -d api.yourdomain.com
```

Follow the prompts (email, agree to terms). Certbot configures HTTPS automatically.

### 11.5 Test HTTPS

From your PC:

```text
https://api.yourdomain.com/health
```

Expected: `{"status":"ok","database":"connected"}`

### 11.6 Auto-renew certificates

Certbot installs a cron job. Test renewal:

```bash
sudo certbot renew --dry-run
```

---

## 12. Firewall (UFW)

Enable a simple firewall on Ubuntu:

```bash
sudo ufw allow OpenSSH
sudo ufw allow 'Nginx Full'
sudo ufw enable
sudo ufw status
```

Do **not** open port 5434 (Postgres) or 3001 publicly if nginx handles HTTPS on 443.

---

## 13. Updates and rollbacks

### 13.1 Deploy new code

On the VPS:

```bash
cd ~/nestjs-starter
git pull   # if using Git

docker compose --env-file .env.production \
  -f docker-compose.yml \
  -f docker-compose.prod.yml \
  up -d --build
```

Docker rebuilds the app image and restarts the app container. Migrations run again on startup (Drizzle applies only pending migrations).

### 13.2 Rollback

If you use Git:

```bash
git checkout <previous-commit-hash>
docker compose --env-file .env.production \
  -f docker-compose.yml \
  -f docker-compose.prod.yml \
  up -d --build
```

### 13.3 Zero-downtime (optional, advanced)

For larger apps you might use blue/green or rolling updates. This starter is small — a short restart during `up -d --build` is usually acceptable.

---

## 14. Backups

### 14.1 Backup PostgreSQL data

Postgres data lives in Docker volume `postgres_data`.

**One-off SQL dump:**

```bash
docker compose exec db pg_dump -U postgres app > backup-$(date +%F).sql
```

**Restore** (example — test on a staging server first):

```bash
cat backup-2026-05-25.sql | docker compose exec -T db psql -U postgres app
```

### 14.2 Backup volume (full data directory)

```bash
docker run --rm \
  -v nestjs-starter_postgres_data:/data \
  -v $(pwd):/backup \
  alpine tar czf /backup/postgres-volume-$(date +%F).tar.gz /data
```

Volume name may differ — list volumes with:

```bash
docker volume ls
```

### 14.3 Backup schedule (cron)

```bash
crontab -e
```

Example: daily dump at 2 AM:

```cron
0 2 * * * cd /home/deploy/nestjs-starter && docker compose exec -T db pg_dump -U postgres app > /home/deploy/backups/db-$(date +\%F).sql
```

Create the backups folder:

```bash
mkdir -p ~/backups
```

---

## 15. Monitoring and logs

### 15.1 Container logs

```bash
docker compose logs -f app
docker compose logs -f db
```

### 15.2 Disk and memory

```bash
df -h
free -h
docker stats
```

### 15.3 Restart policy

`restart: unless-stopped` in `docker-compose.yml` means containers start again after a VPS reboot (once Docker is running).

Verify after reboot:

```bash
sudo reboot
# wait, SSH back in
docker compose ps
curl http://127.0.0.1:3001/health
```

---

## 16. Troubleshooting

### App container keeps restarting

```bash
docker compose logs app --tail 100
```

Common causes:

- Wrong `DATABASE_URL` (password mismatch with `POSTGRES_PASSWORD`)
- Database not healthy yet — check `docker compose ps`

### `Database migrations applied` never appears

- DB not reachable — `docker compose logs db`
- Run: `docker compose exec db psql -U postgres -d app -c '\dt'`

### `ECONNREFUSED` from your PC on port 3001

- Production binds to **127.0.0.1** only — use nginx URL or test with `curl` **on the VPS**
- Or you used `docker-compose.yml` without `docker-compose.prod.yml` and firewall blocks the port

### nginx 502 Bad Gateway

- App not running: `docker compose ps`
- Wrong proxy port: nginx must use `http://127.0.0.1:3001` (not 3000 on the host)

### Certbot fails

- DNS `A` record not pointing to this server yet
- Port 80 blocked — `sudo ufw allow 'Nginx Full'`

### Out of disk during build

```bash
docker system prune -a
df -h
```

### Reset everything (destructive)

```bash
docker compose -f docker-compose.yml -f docker-compose.prod.yml down -v
docker compose --env-file .env.production \
  -f docker-compose.yml -f docker-compose.prod.yml \
  up -d --build
```

---

## 17. Security checklist

Before going live:

- [ ] Changed `POSTGRES_PASSWORD` from default `postgres`
- [ ] `.env.production` is not in Git
- [ ] Postgres **not** exposed on `0.0.0.0:5434` (use `docker-compose.prod.yml`)
- [ ] API behind **nginx + HTTPS**
- [ ] UFW allows only SSH + HTTP/HTTPS
- [ ] SSH key login enabled; password login disabled (optional hardening)
- [ ] Regular database backups configured
- [ ] Domain DNS points to correct VPS IP

---

## Quick reference — copy/paste deploy

```bash
# On a fresh Ubuntu VPS (after Docker is installed)
cd ~
git clone <YOUR_REPO_URL> nestjs-starter
cd nestjs-starter
cp .env.production.example .env.production
nano .env.production   # set strong POSTGRES_PASSWORD and DATABASE_URL

docker compose --env-file .env.production \
  -f docker-compose.yml \
  -f docker-compose.prod.yml \
  up -d --build

curl http://127.0.0.1:3001/health
```

Then configure nginx + certbot for `https://api.yourdomain.com`.

---

## Local vs VPS — port summary

| Environment | API URL | Database |
|-------------|---------|----------|
| **Local dev** | http://localhost:3001 | `localhost:5434` (Docker, `npm run db:up`) |
| **VPS (internal)** | http://127.0.0.1:3001 | `db:5432` (Docker network only) |
| **VPS (public)** | https://api.yourdomain.com | Never exposed publicly |

---

**Need local setup instead?** See [SETUP.md](./SETUP.md).
