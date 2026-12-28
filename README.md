# Perfectdoc — Perfect Document & Travel Center Website & Admin Panel

Production-ready full-stack web application for **Perfect Document & Travel Center (Perfectdoc)** located in Dhakol (Zirakpur), Tehsil SAS Nagar, Mohali (140603), Punjab.

- **Public Website:** `https://perfectdoc.in`
- **Admin Panel:** `https://admin.perfectdoc.in`
- **Document Email:** `doc@perfectdoc.in`
- **Travel Email:** `travel@perfectdoc.in`
- **Support / Inquiry Alert Email:** `support@perfectdoc.in`
- **Phone:** `6009860400` / `6009870300`

---

## 1. Key Features

### Public Website (`public_website/`)
- **Home (`/`):** Hero section, business overview, API-driven Division A (Document Services) and Division B (Travel Services) categories, featured services, gallery preview, Home FAQ accordion, and inquiry CTAs.
- **About Us (`/about`):** Business introduction, purpose, structured 4-step service approach, Document & Travel overview, contact details, and gallery preview.
- **Document Services (`/document-services`):** Dynamic categories and individual document services from MySQL via API, category filter pills, service detail modal, and pre-filled inquiry deep links.
- **Travel Services (`/travel-services`):** Dynamic categories and individual travel services from MySQL via API, category filter pills, service detail modal, visual destination cards, and pre-filled inquiry deep links.
- **Gallery (`/gallery`):** Dynamic gallery images (Cloudinary + SSRF-validated external URLs), category filtering, responsive masonry grid, accessible keyboard-navigable Lightbox, Load More pagination, empty state, and fallback image handling.
- **Contact Us (`/contact`):** Dedicated Document & Travel communication cards, full inquiry form with client/server validation, Google reCAPTCHA v3 protection, Contact Page FAQs, and Zirakpur center location panel.
- **SEO & Technical Standards:** Punjab regional SEO (Zirakpur, Mohali, SAS Nagar, Chandigarh Tricity, Punjab), canonical URLs, Open Graph & Twitter cards, JSON-LD structured data (`LocalBusiness`, `WebSite`, `BreadcrumbList`, `Service`, `FAQPage`), `sitemap.xml`, `robots.txt`, and custom error pages (`400`, `401`, `403`, `404`, `405`, `408`, `429`, `500`, `502`, `503`, `504`).

### Admin Panel (`admin_panel/`)
- **Firebase Authentication:** Email + Password login only, Remember Me persistence, Forgot Password reset flow, session expiration handling, single authorized admin enforcement verified server-side via Firebase Admin SDK.
- **Dashboard:** Live database counts (inquiries, services, categories, gallery), recent inquiries, division breakdown, and administrative activity log.
- **Services & Categories Management:** Create, edit, delete, reorder, search, filter, and activate/deactivate categories and individual services across Document and Travel divisions.
- **Inquiry Management:** Search by name, mobile, email, or reference ID; filter by division, category, status, and date range; inspect full inquiry details and email delivery logs; call/email customer; update status (`New`, `In Progress`, `Resolved`, `Closed`).
- **Gallery Management:** Manage gallery categories; add images via **Option 1: Direct Cloudinary Upload** (1 MB max, JPEG/PNG/WebP verified on frontend and server-side with Pillow) or **Option 2: External Image URL** (HTTP/HTTPS only with strict SSRF protection, stored without re-uploading to Cloudinary); edit, reorder, toggle visibility, and delete (removes Cloudinary assets only for Cloudinary-backed entries).
- **Independent FAQ Management:** Separate admin modules for **Home Page FAQs** (`page_type=home`) and **Contact Page FAQs** (`page_type=contact`) with search, ordering, active/inactive status, and live preview modal.
- **Social Media Management:** Manage Facebook, Instagram, YouTube, WhatsApp, LinkedIn, X, Telegram, and Other links with live footer preview.
- **Account Management:** Single-admin profile display name, separate Cloudinary profile picture upload/removal (`perfectdoc/admin`), Firebase password update with re-authentication, and password reset email trigger.

---

## 2. Technology Stack

- **Frontend:** HTML5, CSS3, Vanilla JavaScript (ES Modules in Admin), Tailwind CSS utility classes (no jQuery)
- **Backend API:** Python 3.12, Flask 3.0, Gunicorn, Flask-SQLAlchemy, Flask-Migrate (Alembic), Flask-Limiter, Flask-CORS
- **Database:** MySQL 8.0
- **Authentication:** Firebase Authentication (Web SDK v10 + Firebase Admin SDK)
- **Email Alerts:** Resend API (`no-reply@perfectdoc.in` → `support@perfectdoc.in`)
- **Media Storage:** Cloudinary
- **Spam Protection:** Google reCAPTCHA v3
- **Containers & Reverse Proxy:** Docker, Docker Compose, Nginx 1.27 Alpine

---

## 3. Directory Structure

```text
perfectdoc/
├── public_website/          # Public Nginx container & static HTML/CSS/JS pages
│   ├── Dockerfile
│   ├── nginx/default.conf
│   ├── assets/              # Official logo, favicons, static editorial images
│   ├── css/styles.css
│   ├── js/
│   ├── errors/              # 400..504 error pages
│   ├── sitemap.xml
│   └── robots.txt
├── admin_panel/             # Admin Nginx container (noindex, nofollow)
│   ├── Dockerfile
│   ├── nginx/default.conf
│   ├── assets/
│   ├── css/admin.css
│   ├── js/
│   ├── errors/
│   └── robots.txt
├── backend/                 # Flask REST API (/api/v1/...)
│   ├── Dockerfile
│   ├── entrypoint.sh
│   ├── wsgi.py
│   ├── requirements.txt
│   ├── app/
│   │   ├── __init__.py
│   │   ├── config.py
│   │   ├── extensions.py
│   │   ├── models.py
│   │   ├── seed.py
│   │   ├── routes/
│   │   └── utils/
│   ├── migrations/
│   └── tests/
├── assets/                  # Original brand source assets
├── secrets/                 # Local folder for Firebase Admin SDK JSON (gitignored)
├── docker-compose.yml
├── .env.example
├── .gitignore
├── README.md
├── deployment_guide.md
└── sitemap.xml
```

---

## 4. Environment Variables Setup

1. Copy `.env.example` to `.env`:
   ```bash
   cp .env.example .env
   ```
2. Place your Firebase Admin SDK service account JSON file at `./secrets/firebase-adminsdk.json` (mounted read-only to `/run/secrets/firebase-adminsdk.json` inside `backend`).
3. Populate all credentials in `.env`:

| Variable | Description |
| --- | --- |
| `FLASK_ENV` / `APP_DEBUG` | `production` and `false` in production |
| `SECRET_KEY` | Long random Flask secret key |
| `PUBLIC_SITE_URL` | `https://perfectdoc.in` |
| `ADMIN_PANEL_URL` | `https://admin.perfectdoc.in` |
| `BACKEND_API_URL` | `https://perfectdoc.in/api/v1` |
| `ALLOWED_HOSTS` / `CORS_ORIGINS` | Comma-separated allowed hostnames and exact origins (never `*`) |
| `MYSQL_HOST`, `MYSQL_PORT`, `MYSQL_DATABASE`, `MYSQL_USER`, `MYSQL_PASSWORD`, `MYSQL_ROOT_PASSWORD` | MySQL 8 connection & root password |
| `FIREBASE_ADMIN_CREDENTIALS_PATH` | Path to Firebase Admin SDK JSON inside container (`/run/secrets/firebase-adminsdk.json`) |
| `FIREBASE_PROJECT_ID`, `FIREBASE_WEB_API_KEY`, `FIREBASE_AUTH_DOMAIN`, `FIREBASE_STORAGE_BUCKET`, `FIREBASE_MESSAGING_SENDER_ID`, `FIREBASE_APP_ID` | Public Firebase Web SDK config values |
| `ADMIN_AUTHORIZED_EMAIL` / `ADMIN_AUTHORIZED_UID` | Single authorized administrator email and/or Firebase UID |
| `RESEND_API_KEY` | Resend API key |
| `RESEND_SENDER_EMAIL` | `no-reply@perfectdoc.in` |
| `INQUIRY_ALERT_RECIPIENT` | `support@perfectdoc.in` |
| `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET` | Cloudinary credentials |
| `RECAPTCHA_SITE_KEY`, `RECAPTCHA_SECRET_KEY` | Google reCAPTCHA v3 keys |
| `RECAPTCHA_EXPECTED_ACTION`, `RECAPTCHA_MIN_SCORE` | Expected action (`inquiry_submit`) and score threshold (`0.5`) |

---

## 5. Third-Party Integrations Setup

- **Firebase Authentication:** Enable **Email/Password** provider in Firebase Console, disable public sign-ups on your client flow (already disabled in the admin UI), manually create the single administrator user, and set `ADMIN_AUTHORIZED_EMAIL` (and/or `ADMIN_AUTHORIZED_UID`) plus the service account JSON.
- **Resend:** Verify the `perfectdoc.in` sending domain in Resend (SPF/DKIM/DMARC) so `no-reply@perfectdoc.in` can deliver inquiry notifications to `support@perfectdoc.in`.
- **Cloudinary:** Create a Cloudinary account and supply cloud name, API key, and API secret. Gallery uploads go to `perfectdoc/gallery`; admin avatars go to `perfectdoc/admin`.
- **Google reCAPTCHA v3:** Register `perfectdoc.in` (and `localhost` if testing locally) as a reCAPTCHA v3 site and set both `RECAPTCHA_SITE_KEY` and `RECAPTCHA_SECRET_KEY`.

---

## 6. Running Locally & With Docker

### Docker Compose
```bash
docker compose build
docker compose up -d
```
The backend container entrypoint automatically runs `flask --app wsgi:app db upgrade` and `python -m app.seed` idempotently.

### Backend Local Development & Tests
```bash
cd backend
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
pytest -v
```

---

## 7. API Endpoints Overview (`/api/v1`)

### Public Endpoints
- `GET /api/v1/health` — Database and service health check
- `GET /api/v1/public/config` — Public business info and reCAPTCHA site key
- `GET /api/v1/public/firebase-config` — Public Firebase Web SDK configuration
- `GET /api/v1/public/categories` — Active service categories (filterable by `division`)
- `GET /api/v1/public/services` — Active services (filterable by `division`, `category_id`, `category_slug`, `featured`, `search`)
- `GET /api/v1/public/gallery/categories` — Active gallery categories
- `GET /api/v1/public/gallery` — Active gallery images (paginated, filterable)
- `GET /api/v1/public/faqs?page_type=home|contact` — Active FAQs by page
- `GET /api/v1/public/social-links` — Active footer social media links
- `POST /api/v1/public/inquiries` — Submit inquiry (rate-limited, reCAPTCHA v3 verified, triggers Resend email)

### Protected Admin Endpoints (Require `Authorization: Bearer <Firebase_ID_Token>`)
- `GET /api/v1/admin/dashboard`
- `GET|POST /api/v1/admin/categories`, `PUT|PATCH|DELETE /api/v1/admin/categories/<id>`
- `GET|POST /api/v1/admin/services`, `PUT|PATCH|DELETE /api/v1/admin/services/<id>`
- `GET /api/v1/admin/inquiries`, `GET /api/v1/admin/inquiries/<id>`, `PATCH /api/v1/admin/inquiries/<id>/status`
- `GET|POST /api/v1/admin/gallery/categories`, `PUT|PATCH|DELETE /api/v1/admin/gallery/categories/<id>`
- `GET|POST /api/v1/admin/gallery/images`, `PUT|PATCH|DELETE /api/v1/admin/gallery/images/<id>`
- `GET|POST /api/v1/admin/faqs`, `PUT|PATCH|DELETE /api/v1/admin/faqs/<id>`
- `GET|POST /api/v1/admin/social-links`, `PUT|PATCH|DELETE /api/v1/admin/social-links/<id>`
- `GET|PATCH /api/v1/admin/account`, `POST|DELETE /api/v1/admin/account/avatar`

---

## 8. Troubleshooting

- **Admin login says "not authorized":** Verify `ADMIN_AUTHORIZED_EMAIL` matches the Firebase user's email exactly and `./secrets/firebase-adminsdk.json` is mounted and valid.
- **Inquiry returns verification failed:** Confirm `RECAPTCHA_SITE_KEY` and `RECAPTCHA_SECRET_KEY` are both set for reCAPTCHA v3 and the domain matches Google reCAPTCHA Console settings.
- **Emails show `skipped` or `failed` in inquiry logs:** Verify `RESEND_API_KEY` and domain DNS verification for `perfectdoc.in` in Resend. Saved inquiries are never lost if email delivery fails.
