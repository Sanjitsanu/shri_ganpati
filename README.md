# SHRI GANPATI CAKE PALACE (श्री गणपति केक पैलेश)

Production-ready React + Vite + Vercel Serverless web application for **Shri Ganpati Cake Palace**, Sangam Mod / Sangat Mod, Rajoli, Bihar, India.

---

## Business Details Preserved

- **Business Name (Hindi):** श्री गणपति केक पैलेश
- **Business Name (English):** SHRI GANPATI CAKE PALACE
- **Proprietor:** शुभम कुमार
- **Location:** संगत मोड़, रजौली, बिहार, भारत (Sangat Mod, Rajoli, Bihar, India)
- **Primary WhatsApp Number:** `+919631641077`
- **Secondary Contact Number:** `+918862840983`
- **Instagram:** [@ganpati_cake](https://www.instagram.com/ganpati_cake/)

---

## Architecture Overview

- **Frontend:** React 19 + TypeScript + Vite (`dist/`) + Tailwind CSS v4 (Light & Dark Mode)
- **Backend API (Vercel Serverless Functions):** Node.js 22.x (`api/**/*.ts`)
  - `/api/admin/auth/status`, `/api/admin/auth/setup`, `/api/admin/auth/login`, `/api/admin/auth/logout`
  - `/api/admin/me`, `/api/admin/activity`, `/api/admin/orders`, `/api/admin/orders/[id]`, `/api/admin/private-space`
  - `/api/private-space`, `/api/orders`, and `/api/[...path]` (JSON `404` catch-all)
- **Serverless Session & Rate-Limit Store:** **Upstash Redis (`@upstash/redis`)**
  - Zero in-memory fallback for sessions, revocations, or failed login limits.
  - Enforces 15-minute inactivity expiration, immediate logout token revocation, and 5-attempt failed-login lockout across cold starts and serverless instances.
- **Storefront Product Catalog & Photos:** Browser **IndexedDB** (photos) + **LocalStorage** (product metadata, theme, cart, shop settings) — **No Firebase**.
  - **Important Note:** Products and uploaded images stored in browser `IndexedDB` and `LocalStorage` live on that specific device and browser only. Use the **Admin Dashboard → Backup & Restore (`.ZIP` / `.JSON`)** tool to transfer your catalog and images between browsers or devices.

---

## Required Environment Variables (Vercel Production)

Configure these in **Vercel Dashboard → Project Settings → Environment Variables** (never commit `.env` to Git):

| Variable | Required | Description |
| --- | --- | --- |
| `ADMIN_1_USERNAME` | Yes | Authorized Admin 1 username |
| `ADMIN_1_PASSWORD` | Yes | Authorized Admin 1 password (min 8 chars) |
| `ADMIN_2_USERNAME` | Yes | Authorized Admin 2 username |
| `ADMIN_2_PASSWORD` | Yes | Authorized Admin 2 password (min 8 chars) |
| `ADMIN_3_USERNAME` | Yes | Authorized Admin 3 username |
| `ADMIN_3_PASSWORD` | Yes | Authorized Admin 3 password (min 8 chars) |
| `ADMIN_4_USERNAME` | Yes | Authorized Admin 4 username |
| `ADMIN_4_PASSWORD` | Yes | Authorized Admin 4 password (min 8 chars) |
| `UPSTASH_REDIS_REST_URL` | Yes | Upstash Redis REST endpoint URL (or `KV_REST_API_URL`) |
| `UPSTASH_REDIS_REST_TOKEN` | Yes | Upstash Redis REST token (or `KV_REST_API_TOKEN`) |
| `SESSION_SECRET` | Recommended | Random 32+ character string for HMAC session signatures |

---

## Upstash Redis Setup (Required for Admin Auth on Vercel)

1. Sign in to [Upstash Console](https://console.upstash.com/) (or install **Upstash Redis** from Vercel Marketplace → Integrations).
2. Create a new Redis database (free tier supported; choose a low-latency region near India such as Mumbai `ap-south-1`).
3. Copy **REST URL** (`UPSTASH_REDIS_REST_URL`) and **REST Token** (`UPSTASH_REDIS_REST_TOKEN`).
4. Paste both into Vercel Environment Variables (select **Production** and **Preview** if testing previews).
5. **Fail-Closed Behavior:** If Redis variables are missing, the admin login page shows a deployment configuration error and refuses authentication rather than using unsafe in-memory state.

---

## Deploy to Vercel via GitHub

1. Verify `.gitignore` keeps `.env`, `.env.local`, `.data/`, `dist/`, and `node_modules/` out of Git.
2. Push this repository to GitHub:
   ```bash
   git init
   git add .
   git commit -m "Prepare Shri Ganpati Cake Palace for Vercel production"
   git branch -M main
   git remote add origin https://github.com/<your-username>/<your-repo>.git
   git push -u origin main
   ```
3. Open [Vercel](https://vercel.com/new) → **Import Git Repository**.
4. Confirm Project Settings:
   - **Framework Preset:** Vite
   - **Build Command:** `npm run build`
   - **Output Directory:** `dist`
   - **Node.js Version:** `22.x`
5. Add all **Environment Variables** listed above (all 4 admin credentials, Upstash Redis URL + Token, and optional `SESSION_SECRET`).
6. Click **Deploy**.

---

## Post-Deployment Verification Checklist (Live Vercel URL)

Replace `https://YOUR-DOMAIN.vercel.app` with your live URL and test each item:

1. **Public Storefront & Direct Refresh:**
   - Open `https://YOUR-DOMAIN.vercel.app/` and confirm all 6 categories, Private Space photos, Light/Dark mode toggle, Search, Cart, Call Now buttons, Instagram link, and WhatsApp `+919631641077` work.
   - Verify no Admin button/link appears anywhere on the public site.
2. **Private Admin Login (`/owner-access`):**
   - Navigate directly to `https://YOUR-DOMAIN.vercel.app/owner-access` and refresh the page (`F5`).
   - Confirm each of the 4 admin accounts (`ADMIN_1` through `ADMIN_4`) logs in individually and reaches `/owner-dashboard`.
   - Confirm wrong credentials return `401 Invalid Username or Password`.
   - Confirm 5 failed login attempts trigger `429` rate limiting across refreshes/instances.
3. **Protected Route & API Isolation:**
   - Open `https://YOUR-DOMAIN.vercel.app/owner-dashboard` in a logged-out incognito window → confirm redirect/blocked access.
   - Request `GET https://YOUR-DOMAIN.vercel.app/api/admin/me` without a Bearer token → confirm JSON `401` (not HTML).
   - Click **Logout** inside the dashboard → confirm the revoked token immediately returns `401`.
4. **Admin Product Catalog & Backup:**
   - Add a product photo in `/owner-dashboard`, refresh the page to confirm `IndexedDB` persistence, and test exporting/restoring a `.ZIP` backup.
