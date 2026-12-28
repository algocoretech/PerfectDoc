# Perfectdoc — Production Deployment Guide

This guide describes the steps the project owner must follow to deploy **Perfect Document & Travel Center (Perfectdoc)** on the production VPS. No production server commands have been executed during development.

---

## 1. Production Architecture

Four isolated Docker containers run on the private `perfectdoc_internal` bridge network:

1. `perfectdoc-mysql` (`mysql:8.0`) — Internal only; persistent volume `perfectdoc_mysql_data`.
2. `perfectdoc-backend` (`backend/Dockerfile`) — Flask + Gunicorn on container port `8000`, bound on localhost `127.0.0.1:8100:8000`.
3. `perfectdoc-public-website` (`public_website/Dockerfile`) — Nginx serving `perfectdoc.in` and proxying `/api/` to `backend:8000` over `perfectdoc_internal`.
4. `perfectdoc-admin-panel` (`admin_panel/Dockerfile`) — Nginx serving `admin.perfectdoc.in` on container port `80`, bound on localhost `127.0.0.1:5600:80`, and proxying `/api/` to `backend:8000`.

### Strict Port Allocation Reference
| Service | Host Binding | Container Port | Notes |
| --- | --- | --- | --- |
| `backend` | `127.0.0.1:8100` | `8000` | Allocated Flask Backend port |
| `admin_panel` | `127.0.0.1:5600` | `80` | Allocated Admin Panel port |
| `public_website` | Internal (`perfectdoc_internal`) | `80` | Routed via host Nginx reverse proxy or approved host port allocation |
| `mysql` | Internal (`perfectdoc_internal`) | `3306` | Never published to host |

> **Important:** Reserved ports (`22, 25, 53, 80, 888, 587, 39623, 20241, 8000, 8001, 5500, 5503, 3306, 33060`) and existing UPAY SERVICES infrastructure are strictly untouched.
> Because `public_website` does not publish an extra host port by default, your host Nginx reverse proxy can either:
> - Proxy directly to the `perfectdoc-public-website` container IP on `perfectdoc_internal` (or attach host Nginx / a reverse proxy on that Docker network), **or**
> - Request/allocate an approved host port if you prefer `127.0.0.1:<approved_port>:80`.

---

## 2. Pre-Deployment Configuration

### A. Create `.env`
Copy `.env.example` to `.env` in the project root (`/path/to/perfectdoc/.env`) and populate all production values:
- Generate a strong `SECRET_KEY` (e.g. `openssl rand -hex 32`).
- Set strong `MYSQL_PASSWORD` and `MYSQL_ROOT_PASSWORD`.
- Set `CORS_ORIGINS=https://perfectdoc.in,https://www.perfectdoc.in,https://admin.perfectdoc.in`.
- Set `ADMIN_AUTHORIZED_EMAIL` and `ADMIN_AUTHORIZED_UID` to your single Firebase administrator account.
- Fill `FIREBASE_*`, `RESEND_API_KEY`, `CLOUDINARY_*`, and `RECAPTCHA_*`.

### B. Place Firebase Admin SDK Private Key
1. Download the service account JSON from **Firebase Console → Project Settings → Service Accounts → Generate new private key**.
2. Save it to `./secrets/firebase-adminsdk.json` with restricted permissions:
   ```bash
   chmod 700 secrets
   chmod 600 secrets/firebase-adminsdk.json
   ```
3. Ensure `FIREBASE_ADMIN_CREDENTIALS_PATH=/run/secrets/firebase-adminsdk.json` in `.env`.

### C. External Service Setup
- **Firebase Authentication:** Enable **Email/Password** sign-in; create the single admin user manually; do NOT enable anonymous/public registration.
- **Resend:** Verify domain `perfectdoc.in` DNS records; confirm `RESEND_SENDER_EMAIL=no-reply@perfectdoc.in` and `INQUIRY_ALERT_RECIPIENT=support@perfectdoc.in`.
- **Cloudinary:** Enter cloud name, API key, and API secret.
- **Google reCAPTCHA v3:** Add `perfectdoc.in` and `www.perfectdoc.in` to your reCAPTCHA v3 domains list.

---

## 3. Build, Startup, Migrations & Health Verification

```bash
# Build images
docker compose build --no-cache

# Start all services in detached mode
docker compose up -d

# Inspect container status and healthchecks
docker compose ps
docker compose logs -f backend
```

Verify healthchecks locally on the VPS:
```bash
curl -fsS http://127.0.0.1:8100/api/v1/health
curl -I http://127.0.0.1:5600/healthz
```

Run manual migrations or re-seed if needed:
```bash
docker compose exec backend flask --app wsgi:app db upgrade
docker compose exec backend python -m app.seed
```

---

## 4. Host Nginx & Cloudflare Tunnel Routing

Configure host Nginx server blocks (SSL terminated via Cloudflare Tunnel or Let's Encrypt):

- **`perfectdoc.in` & `www.perfectdoc.in`:**
  - Proxy `/` to `perfectdoc-public-website` (container port `80` on `perfectdoc_internal`, or an approved local host port)
  - Proxy `/api/` either via `public_website` or directly to `http://127.0.0.1:8100/api/`
  - Pass standard headers: `Host`, `X-Real-IP`, `X-Forwarded-For`, `X-Forwarded-Proto`
  - Set `client_max_body_size 2m;`

- **`admin.perfectdoc.in`:**
  - Proxy `/` to `http://127.0.0.1:5600`
  - Proxy `/api/` via `admin_panel` or directly to `http://127.0.0.1:8100/api/`
  - Ensure `X-Robots-Tag "noindex, nofollow, noarchive"` is preserved
  - Recommend restricting `admin.perfectdoc.in` with Cloudflare Access / Zero Trust if desired

- **Cloudflare Tunnel:**
  - Map `perfectdoc.in` / `www.perfectdoc.in` → host Nginx (or public website endpoint)
  - Map `admin.perfectdoc.in` → host Nginx (`https://admin.perfectdoc.in` → `http://127.0.0.1:5600`)
  - Enable Always Use HTTPS, Full (Strict) SSL mode if origin certs are present, and Brotli/caching for static assets (bypass cache on `/api/*`).

---

## 5. Backup, Restore & Redeployment

### MySQL Backup
```bash
docker compose exec -T mysql mysqldump -u root -p"$MYSQL_ROOT_PASSWORD" perfectdoc_db > backup_$(date +%F).sql
```

### MySQL Restore
```bash
docker compose exec -T mysql mysql -u root -p"$MYSQL_ROOT_PASSWORD" perfectdoc_db < backup_YYYY-MM-DD.sql
```

### Redeployment / Updates
```bash
git pull origin main
docker compose build
docker compose up -d
docker compose ps
```

---

## 6. Production Security Checklist
- [ ] `.env` and `secrets/firebase-adminsdk.json` have `600` permissions and are NOT committed to Git
- [ ] `APP_DEBUG=false` and `FLASK_ENV=production`
- [ ] `CORS_ORIGINS` contains only exact `https://perfectdoc.in`, `https://www.perfectdoc.in`, `https://admin.perfectdoc.in`
- [ ] `ADMIN_AUTHORIZED_EMAIL` and `ADMIN_AUTHORIZED_UID` are set to the single owner account
- [ ] `127.0.0.1` binds on ports `8100` and `5600` (not `0.0.0.0`)
- [ ] `admin.perfectdoc.in` returns `X-Robots-Tag: noindex, nofollow, noarchive` and `Disallow: /` in `robots.txt`
- [ ] `https://perfectdoc.in/sitemap.xml` and `https://perfectdoc.in/robots.txt` return HTTP `200`
- [ ] Resend DNS (SPF/DKIM) verified for `no-reply@perfectdoc.in`
- [ ] Google reCAPTCHA v3 keys verified on `https://perfectdoc.in/contact`
