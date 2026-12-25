# StockWise

**Intelligent Inventory Loss Prevention & Surplus Redistribution Platform**  
*Smarter Inventory. Less Waste. Better Decisions.*

StockWise is a full-stack MERN (MongoDB, Express.js, React, Node.js) web application built for small and medium-sized retail shops, partner businesses, and food recovery organizations. It helps retailers track product batches with First Expiry, First Out (FEFO) inventory control, record Point of Sale (POS) bills in Indian Rupees (`₹`), forecast demand using an explainable rule-based expiry-risk engine, and redistribute eligible near-expiry surplus stock before it goes to waste.

---

## Table of Contents

- [A. Project Overview](#a-project-overview)
- [B. Key Features](#b-key-features)
- [C. Technology Stack](#c-technology-stack)
- [D. Application Architecture](#d-application-architecture)
- [E. Project Folder Structure](#e-project-folder-structure)
- [F. Prerequisites](#f-prerequisites)
- [G. Installation and Setup – Step by Step](#g-installation-and-setup--step-by-step)
- [H. How to Test the Application – Recruiter Walkthrough](#h-how-to-test-the-application--recruiter-walkthrough)
- [I. API Documentation](#i-api-documentation)
- [J. Testing Commands](#j-testing-commands)
- [K. Common Errors and Troubleshooting](#k-common-errors-and-troubleshooting)
- [L. Application Screenshots](#l-application-screenshots)
- [M. Security and Configuration Notes](#m-security-and-configuration-notes)
- [N. AI Development Experience – Code0](#n-ai-development-experience-code0)
- [O. Future Improvements](#o-future-improvements)
- [P. Author and Project Information](#p-author-and-project-information)

---

## A. Project Overview

### The Problem
Small and medium-sized retail stores frequently suffer avoidable financial losses from:
- **Product Expiration & Wastage:** Stock sitting unnoticed on shelves until its expiry date passes.
- **Blind Replenishment:** Lack of batch-level visibility leading to simultaneous overstocking of slow-moving items and stockouts of fast-moving items.
- **Inefficient Redistribution:** No structured way to sell discounted near-expiry stock to partner businesses or donate safe surplus food to recovery organizations.

### How StockWise Solves It
1. **Batch-Level FEFO Inventory:** Every product can have multiple batches with separate purchase prices, selling prices, manufacturing dates, and expiry dates. Sales and POS billing automatically deduct from the earliest-expiring eligible batch first.
2. **Explainable Expiry-Risk Engine:** Calculates historical sales velocity, remaining shelf life, allocated expected demand (without double-counting across batches), potential surplus, and estimated cost exposure (`HIGH`, `MEDIUM`, `LOW`, and `EXPIRED`), along with actionable recommendations.
3. **Surplus Marketplace & Transfers:** Allows business managers to list eligible, non-expired surplus stock for discounted **Sale** or **Donation**, with atomic stock reservation and dual-party handover confirmation.
4. **POS Billing & Multilingual UI:** Includes a counter-ready POS billing interface with printable/PDF `₹` invoices and full English, Hindi (`हिन्दी`), and Marathi (`मराठी`) UI support.

### Intended Users & Roles

| Role | Access & Responsibilities |
| :--- | :--- |
| `BUSINESS_MANAGER` | Manages products and batches, records sales & POS bills, views expiry-risk analysis, creates surplus listings, and approves/rejects incoming transfer requests. |
| `RECEIVING_BUSINESS` | Browses eligible `SALE` surplus listings, submits transfer requests, tracks outgoing requests, and confirms received handovers. |
| `RECOVERY_ORGANIZATION` | Browses eligible `DONATION` listings (food-safety verified), requests donations, confirms collection, and views recovery analytics. |
| `ADMIN` | Uses a dedicated `/admin/login` console to monitor platform-wide overview metrics, users, businesses, global inventory/products, read-only sales & billing, stock transfers (with audited cancellation intervention), and multilingual announcements. |

---

## B. Key Features

### Fully Implemented Features
- **Authentication & Role-Based Access Control (RBAC):** Direct account registration with show/hide password toggles (`Eye`/`EyeOff`), JWT authentication stored in HTTP-only cookies, `bcryptjs` password hashing, rate-limited auth endpoints, role-guarded frontend routes, and business-level data isolation. Public registration is restricted to `BUSINESS_MANAGER`, `RECEIVING_BUSINESS`, and `RECOVERY_ORGANIZATION`; `ADMIN` accounts are seeded via CLI and sign in through `/admin/login`.
- **Product & Batch Management:** Auto-generated unique `SW-XXXXXX` product codes on the backend, searchable product name autocomplete, predefined + manager-creatable categories, multi-batch tracking, batch status controls (`ACTIVE`, `DEPLETED`, `EXPIRED`, `QUARANTINED`, `RECALLED`), and product archiving (automatically closing active marketplace listings).
- **Sales & POS Billing System:** FEFO stock deduction on both standard sales and multi-item POS counter billing (`CASH`, `UPI`, `CARD`, `OTHER`), idempotency keys to prevent duplicate deductions on retry, automatic `INV-XXXXXX` invoice generation, `₹` (INR `en-IN`) formatting, printable receipt layout, and offscreen-canvas PDF invoice download.
- **Rule-Based Expiry-Risk & Demand Engine:** Deterministic, explainable forecasts using configurable lookback windows (`RISK_LOOKBACK_DAYS`, default `14`), batch-ordered demand allocation, financial exposure (`potentialSurplus * purchasePrice`), and action recommendations (never recommending expired or unsafe goods for sale/donation).
- **Surplus Marketplace & Transfer Workflow:** Listing creation with expiry and food-safety eligibility checks, marketplace search/filters, request submission, atomic stock reservation on approval, stock release on rejection/cancellation, dual confirmation handover, and `StockMovement` audit trails.
- **Real-Time Polling Notifications:** Persistent backend notifications for low stock, out-of-stock, nearing-expiry, expired batches, POS billing, and transfer events, with header bell badge, toast alerts, and visibility-aware polling.
- **Analytics & Reports:** Live Recharts dashboards for inventory health, risk distribution, sales trends, top at-risk products, recovered value, and CSV export (with formula-injection sanitization).
- **Multilingual Support:** Switchable **English**, **Hindi (`हिन्दी`)**, and **Marathi (`मराठी`)** UI via `i18next`, persisted per authenticated user.
- **Admin Console:** Dedicated `/admin` dashboard with live Recharts metrics, user/business directory & profile inspection, global inventory/product monitoring, read-only INR sales & invoice monitoring, transfer intervention, and multilingual platform announcements.

### Partially Implemented / Scoped Notes
- **Feedback Moderation UI:** Backend moderation endpoints (`GET /api/public/feedback/admin`, `PATCH /api/public/feedback/:id/moderate`) are restricted to `ROLES.ADMIN` and verified in automated tests, while the Admin Panel currently focuses on core platform monitoring rather than a dedicated feedback moderation tab.
- **Landing Page & Admin Console i18n:** The authenticated retailer workspace is translated across English, Hindi, and Marathi; `LandingPage.jsx` and `AdminLayout` / `pages/admin/*` currently display English UI copy.

---

## C. Technology Stack

| Layer | Technology | Purpose |
| :--- | :--- | :--- |
| Frontend | React (`^18.3.1`) | Component-based UI |
| Build Tool | Vite (`^7.3.8`) | Development server, `/api` proxy, production bundling |
| Styling | Tailwind CSS (`^3.4.17`) | Responsive mobile-first styling (`320px`–`1920px`) |
| Routing | React Router DOM (`^7.1.1`) | Client-side routing and RBAC guards |
| HTTP Client | Axios (`^1.7.9`) | API requests with `withCredentials: true` |
| Charts | Recharts (`^2.15.0`) | Responsive analytics visualizations |
| Icons | Lucide React (`^0.469.0`) | Consistent UI iconography |
| Internationalization | i18next (`^27.2.16`) & react-i18next (`^18.0.4`) | English, Hindi, and Marathi translations |
| Backend | Node.js & Express.js (`^4.21.2`) | ES module REST API server |
| Database | MongoDB Atlas & Mongoose (`^8.9.5`) | Cloud NoSQL persistence and schema modeling |
| Authentication | `jsonwebtoken` (`^9.0.2`) & `bcryptjs` (`^2.4.3`) | Signed JWT cookies and password hashing |
| Validation | `express-validator` (`^7.2.1`) | Request body and parameter validation |
| Testing | Node.js `node:test`, `supertest` (`^7.3.2`), `mongodb-memory-server` (`^12.1.0`) | Isolated API & database integration tests |

---

## D. Application Architecture

- **Frontend (`frontend/`):** React SPA served by Vite on port `5173`. Uses `AuthContext` for session state, `NotificationContext` for visibility-aware notification polling, `ProtectedRoute` for role enforcement, and `React.lazy` route splitting for heavy analytics, POS, and admin views.
- **Backend (`backend/`):** Express REST API served on port `5000` under `/api`. Enforces authentication (`authMiddleware.js`), role permissions, request validation (`validateMiddleware.js`), sliding-window rate limiting (`rateLimitMiddleware.js`), and centralized error responses (`errorMiddleware.js`).
- **Database & Consistency:** Connects to MongoDB Atlas database `StockWise` via Mongoose (`db.js`, including Atlas SRV DNS fallback to `8.8.8.8` / `8.8.4.4`). Multi-document mutations in POS billing, sales, transfers, and admin interventions use `runWithOptionalTransaction` (full MongoDB transactions on replica sets/Atlas, with atomic conditional updates on standalone test servers).

```mermaid
flowchart LR
    User["Browser (React + Vite :5173)"] -->|"Axios (JSON + HTTP-Only JWT Cookie)"| Proxy["Vite /api Proxy or VITE_API_BASE_URL"]
    Proxy --> Express["Express API (:5000/api)"]
    Express --> Auth["JWT & RBAC Middleware + Rate Limiter"]
    Auth --> Services["Domain Services (FEFO, POS, Risk Engine, Marketplace, Transfers, Admin)"]
    Services -->|"Mongoose ODM + Transactions"| Atlas[("MongoDB Atlas (db: StockWise)")]
```

---

## E. Project Folder Structure

```text
STOCKWISE/
├── package.json                  # Monorepo helper scripts (dev:backend, dev:frontend, install:all)
├── render.yaml                   # Render deployment blueprint for backend
├── README.md
├── backend/
│   ├── server.js                 # Entry point: DB connect, code/category migrations, HTTP listen
│   ├── package.json              # Backend scripts & dependencies
│   ├── .env.example              # Backend environment template
│   ├── src/
│   │   ├── app.js                # Express app setup (CORS, JSON, cookies, routes, error handler)
│   │   ├── config/               # env.js, db.js, riskConfig.js
│   │   ├── constants/            # roles.js, inventory.js, marketplace.js
│   │   ├── controllers/          # HTTP request/response handlers per module
│   │   ├── middleware/           # authMiddleware, optionalAuthMiddleware, rateLimit, validate, logger, error
│   │   ├── models/               # Mongoose schemas (User, Product, Batch, Sale, PosInvoice, SurplusListing, TransferRequest, StockMovement, Notification, Category, Counter, Feedback, ProjectLike, AuditLog, SystemSetting)
│   │   ├── routes/               # Express routers mounted under /api
│   │   ├── scripts/              # seedAdmin.js (CLI admin account creator/updater)
│   │   ├── services/             # Business logic (FEFO sales, POS, risk engine, transfers, admin, etc.)
│   │   ├── utils/                # ApiError, asyncHandler, transaction.js, currencyMigration.js
│   │   └── validators/           # express-validator rule chains
│   └── tests/                    # 10 integration test suites (auth, inventory, risk, marketplace, analytics, e2e, pos, notifications, public, admin)
└── frontend/
    ├── index.html
    ├── package.json              # Frontend scripts & dependencies
    ├── vite.config.js            # Vite config with /api -> http://localhost:5000 proxy
    ├── tailwind.config.js        # StockWise design tokens
    ├── vercel.json               # Vercel SPA rewrite configuration
    ├── .env.example              # Frontend environment template
    ├── public/                   # Favicon, app icons, manifest.webmanifest
    └── src/
        ├── assets/               # Brand logos and hero imagery
        ├── components/           # Reusable UI, auth, brand, landing, and POS components
        ├── context/              # AuthContext.jsx, NotificationContext.jsx
        ├── hooks/                # useAuth.js, useScrollReveal.js
        ├── i18n/                 # en.json, hi.json, mr.json translations
        ├── layouts/              # MainLayout.jsx (retailer/partner), AdminLayout.jsx (admin)
        ├── pages/                # Feature pages + pages/admin/* console pages
        ├── routes/               # AppRoutes.jsx (lazy routes + ProtectedRoute RBAC)
        ├── services/             # Axios apiClient.js and domain API clients
        ├── styles/               # Global Tailwind styles
        └── utils/                # currency.js (INR), csvExport.js, invoicePdf.js, invoicePrint.js, navigation.js, roles.js
```

---

## F. Prerequisites

Before setting up StockWise locally, ensure you have:
- **Node.js** `v18+` (LTS `v20` or `v22` recommended; tested on Node.js with ES modules and `node:test`)
- **npm** `v9+`
- **Git**
- **MongoDB Atlas account** (free M0 cluster works) or another MongoDB instance
- **Code editor** (e.g., VS Code) and a modern web browser

Verify Node.js and npm in your terminal:

```powershell
node -v
npm -v
```

---

## G. Installation and Setup – Step by Step

### Step 1: Clone the repository

```powershell
git clone <YOUR_PUBLIC_REPOSITORY_URL>
cd STOCKWISE
```

### Step 2: Install backend dependencies

```powershell
npm --prefix backend install
```

### Step 3: Install frontend dependencies

```powershell
npm --prefix frontend install
```

*(Alternatively, run `npm run install:all` from the repository root.)*

### Step 4: Configure environment variables

Create `backend/.env` (from `backend/.env.example`) and optionally `frontend/.env` (from `frontend/.env.example`). **Never commit `.env` files or real credentials.**

| Variable | Location | Purpose | Required | Default |
| :--- | :--- | :--- | :--- | :--- |
| `MONGODB_URI` | `backend/.env` | MongoDB Atlas connection string | **Yes** | None |
| `JWT_SECRET` | `backend/.env` | Secret key for signing JWT auth cookies | **Yes** | None |
| `PORT` | `backend/.env` | Express server port | No | `5000` |
| `NODE_ENV` | `backend/.env` | Environment mode (`development` / `production`) | No | `development` |
| `CLIENT_URL` | `backend/.env` | Comma-separated allowed CORS origins | No | `http://localhost:5173` |
| `MONGODB_DB_NAME` | `backend/.env` | Target MongoDB database name | No | `StockWise` |
| `JWT_EXPIRES_IN` | `backend/.env` | JWT expiration duration | No | `7d` |
| `JWT_COOKIE_NAME` | `backend/.env` | HTTP-only auth cookie name | No | `stockwise_token` |
| `RISK_LOOKBACK_DAYS` | `backend/.env` | Default sales velocity lookback window | No | `14` |
| `ADMIN_EMAIL` | `backend/.env` | Email used by `seed:admin` script | For Admin seed | None |
| `ADMIN_PASSWORD` | `backend/.env` | Password (min 8 chars) used by `seed:admin` | For Admin seed | None |
| `ADMIN_NAME` | `backend/.env` | Display name used by `seed:admin` | No | `StockWise Administrator` |
| `SMTP_HOST` | `backend/.env` | SMTP server host for landing-page feedback emails | For Feedback Email | `smtp.gmail.com` |
| `SMTP_PORT` | `backend/.env` | SMTP port (`587` TLS or `465` SSL) | For Feedback Email | `587` |
| `SMTP_SECURE` | `backend/.env` | Use SSL (`true` for 465, `false` for 587) | No | `false` |
| `SMTP_USER` | `backend/.env` | SMTP username (e.g. Gmail address) | For Feedback Email | None |
| `SMTP_PASS` | `backend/.env` | SMTP password / Google App Password | For Feedback Email | None |
| `EMAIL_FROM` | `backend/.env` | Sender email address shown in feedback emails | No | `SMTP_USER` |
| `FEEDBACK_RECEIVER_EMAIL` | `backend/.env` | Recipient email for landing-page feedback | No | `srushtishivanwar24@gmail.com` |
| `VITE_API_BASE_URL` | `frontend/.env` | Backend API base URL for Axios | No | `/api` (Vite proxy) |

**`backend/.env` template:**
```env
PORT=5000
NODE_ENV=development
CLIENT_URL=http://localhost:5173
MONGODB_URI=mongodb+srv://<username>:<password>@<cluster-url>/StockWise?retryWrites=true&w=majority
MONGODB_DB_NAME=StockWise
JWT_SECRET=replace_with_a_long_random_secret_string
JWT_EXPIRES_IN=7d
RISK_LOOKBACK_DAYS=14

# Used only when running: npm --prefix backend run seed:admin
ADMIN_EMAIL=admin@example.com
ADMIN_PASSWORD=ReplaceWithStrongPassword@2026
ADMIN_NAME=StockWise Administrator
```

**`frontend/.env` template:**
```env
# Optional in local dev (Vite proxies /api -> http://localhost:5000 when unset)
VITE_API_BASE_URL=http://localhost:5000/api
```

### Step 5: Configure MongoDB Atlas

1. Sign in to [MongoDB Atlas](https://www.mongodb.com/atlas) and create a free cluster.
2. Under **Database Access**, create a database user with read/write permissions.
3. Under **Network Access**, add your current IP address (or `0.0.0.0/0` temporarily for evaluation).
4. Click **Connect -> Drivers**, copy the `mongodb+srv://` connection string, replace `<username>` and `<password>`, and set the database name to `StockWise` in `backend/.env` (`MONGODB_URI`).
5. When the backend starts, verify the console prints `[DB] MongoDB connected: ... (db: StockWise)` and `GET http://localhost:5000/api/health` returns `200 OK`.

### Step 6: Initialize the Admin Account (Optional)

There is no hardcoded default admin account. To create your initial `ADMIN` account using `ADMIN_EMAIL` and `ADMIN_PASSWORD` from `backend/.env`, run:

```powershell
npm --prefix backend run seed:admin
```

Expected output:
```text
[DB] MongoDB connected: <cluster-host> (db: StockWise)
[SEED_ADMIN] Created initial ADMIN account: <your-admin-email>
```

Standard user accounts (`BUSINESS_MANAGER`, `RECEIVING_BUSINESS`, `RECOVERY_ORGANIZATION`) and sample products/batches are created through the web UI (`/register` and `/inventory/new`).

### Step 7: Start the backend (Terminal 1)

```powershell
npm --prefix backend run dev
```

Expected startup logs:
```text
[DB] MongoDB connected: <cluster-host> (db: StockWise)
[SERVER] StockWise API running in development mode on http://localhost:5000/api
```

### Step 8: Start the frontend (Terminal 2)

```powershell
npm --prefix frontend run dev
```

Vite starts on `http://localhost:5173`.

### Step 9: Open the application

Open `http://localhost:5173` in your browser. Verify `http://localhost:5000/api/health` responds with `{"success":true,...}` and that registration/login works against your MongoDB Atlas instance.

---

## H. How to Test the Application – Developer Walkthrough

1. **Test 1 — Application Startup:** Start both terminals (`backend` and `frontend`), open `http://localhost:5173`, and confirm the StockWise landing page loads without console errors.
2. **Test 2 — Registration & Login:** Click **Get Started** (`/register`), enter your details (you can toggle password visibility with the eye icon), click **Create Account**, and confirm redirection to the dashboard. Then test **Sign Out** and **Login** (`/login`).
3. **Test 3 — Role-Based Access:** Register a `RECEIVING_BUSINESS` account in a second browser/incognito window. Confirm `RECEIVING_BUSINESS` cannot access `/inventory` or `/pos` (`UnauthorizedPage` / `403`), and `BUSINESS_MANAGER` cannot access `/admin` (`403`).
4. **Test 4 — Product Management:** As `BUSINESS_MANAGER`, open **My Stock** (`/inventory`) -> **Add New Item** (`/inventory/new`). Observe the auto-generated `SW-XXXXXX` code, select a category, save, edit the product, and test duplicate name rejection (`409`).
5. **Test 5 — Batch & Inventory Management:** Open a product (`/inventory/:id`), add two batches with different expiry dates (e.g., 5 days from now and 25 days from now), and verify total available stock updates.
6. **Test 6 — FEFO & Expiry-Risk Analysis:** Record a sale on `/sales` or `/pos` and confirm stock deducts from the earliest-expiring batch first. Open **Risk Analysis** (`/risk-analysis`) to inspect `HIGH`/`MEDIUM`/`LOW` classifications, shelf-life days, and potential surplus.
7. **Test 7 — Demand Forecasting & Recommendations:** After recording sales across multiple days (or after a single sale for baseline velocity), check `/risk-analysis` and `/recommendations`. Note that new products with fewer than `3` days or `2` sales records are explicitly flagged with lower forecast confidence.
8. **Test 8 — Surplus Marketplace:** As `BUSINESS_MANAGER`, open `/marketplace/new` and create a `SALE` listing from an active non-expired batch. Log in as `RECEIVING_BUSINESS`, open `/marketplace`, and confirm the listing appears with seller and expiry details.
9. **Test 9 — Transfer Workflow:** As `RECEIVING_BUSINESS`, request stock from the listing. Switch to `BUSINESS_MANAGER`, approve the request on `/transfers`, then have both parties confirm handover on `/transfers/:id`. Verify the listing availability and source batch quantity decrease accordingly.
10. **Test 10 — Dashboard & Analytics:** Open `/` (Dashboard) and `/analytics` to verify live Recharts metrics update after sales and completed transfers (including CSV export).
11. **Test 11 — Admin Panel:** After running `npm --prefix backend run seed:admin`, open `http://localhost:5173/admin/login` (log out of any regular account first) and sign in with your `ADMIN_EMAIL` / `ADMIN_PASSWORD`. Verify platform overview charts, user status toggles, global inventory inspection, read-only sales/invoices, transfer cancellation, and multilingual announcements.

---

## I. API Documentation

Base URL: `http://localhost:5000/api` (Authentication uses HTTP-only JWT cookies; include cookies in Postman/REST client).

### Health & Public
| Method | Endpoint | Purpose | Auth / Role |
| :--- | :--- | :--- | :--- |
| `GET` | `/health` | API & MongoDB connection health check | Public |
| `GET` | `/public/feedback` | List approved landing-page feedback | Public |
| `POST` | `/public/feedback` | Submit visitor feedback (rate-limited) | Public / Optional Auth |
| `GET` | `/public/feedback/admin` | List all feedback for moderation | `ADMIN` |
| `PATCH` | `/public/feedback/:id/moderate` | Approve or reject feedback | `ADMIN` |
| `DELETE` | `/public/feedback/:id` | Delete feedback (owner or admin) | Authenticated |
| `GET` | `/public/likes` | Get landing appreciation count | Public / Optional Auth |
| `POST` | `/public/likes/toggle` | Toggle appreciation like | Public / Optional Auth |

### Authentication
| Method | Endpoint | Purpose | Auth / Role |
| :--- | :--- | :--- | :--- |
| `POST` | `/auth/register` | Register `BUSINESS_MANAGER`, `RECEIVING_BUSINESS`, or `RECOVERY_ORGANIZATION` (rate-limited) | Public |
| `POST` | `/auth/login` | Sign in and set JWT cookie (rate-limited) | Public |
| `POST` | `/auth/admin-login` | Sign in strictly for `ADMIN` accounts (rate-limited) | Public |
| `POST` | `/auth/logout` | Clear auth cookie | Public |
| `GET` | `/auth/me` | Get authenticated user profile | Authenticated |
| `PATCH` | `/auth/me` | Update profile and `preferredLanguage` (`en`/`hi`/`mr`) | Authenticated |

### Products, Categories, Batches, Sales & POS (`BUSINESS_MANAGER`)
| Method | Endpoint | Purpose | Auth / Role |
| :--- | :--- | :--- | :--- |
| `GET` | `/products/next-code` | Preview next `SW-XXXXXX` product code | `BUSINESS_MANAGER` |
| `GET` | `/products/suggestions` | Autocomplete existing product suggestions | `BUSINESS_MANAGER` |
| `GET` / `POST` | `/products` | List/search products or create a product | `BUSINESS_MANAGER` |
| `GET` / `PATCH` / `DELETE` | `/products/:id` | Get detail, update, or archive product | `BUSINESS_MANAGER` |
| `GET` / `POST` | `/categories` | List predefined + custom categories or add category | Authenticated / `BUSINESS_MANAGER` |
| `GET` / `POST` | `/batches` | List batches or add a batch | `BUSINESS_MANAGER` |
| `GET` / `PATCH` | `/batches/:id` | View or adjust/update batch | `BUSINESS_MANAGER` |
| `GET` / `POST` | `/sales` | List sales history or record FEFO sale | `BUSINESS_MANAGER` |
| `GET` | `/movements` | View stock movement audit trail | `BUSINESS_MANAGER` |
| `GET` | `/pos/products` | Search sellable POS products with live stock | `BUSINESS_MANAGER` |
| `GET` | `/pos/stats` | Today's POS sales, revenue, and top items | `BUSINESS_MANAGER` |
| `GET` / `POST` | `/pos/bills` | List POS invoices or create atomic POS bill | `BUSINESS_MANAGER` |
| `GET` | `/pos/bills/:id` | Get single POS invoice | `BUSINESS_MANAGER` |

### Intelligence, Analytics, Marketplace, Transfers & Notifications
| Method | Endpoint | Purpose | Auth / Role |
| :--- | :--- | :--- | :--- |
| `GET` | `/analytics/dashboard` | Role-scoped dashboard KPIs and charts | Non-Admin Authenticated |
| `GET` | `/analytics/reports` | Summary reports and CSV-ready data | `BUSINESS_MANAGER`, `RECOVERY_ORGANIZATION` |
| `GET` | `/analytics/risk` | Batch-level expiry risk analysis | `BUSINESS_MANAGER` |
| `GET` | `/analytics/demand` | Sales velocity & demand forecast | `BUSINESS_MANAGER` |
| `GET` | `/analytics/exposure` | Estimated financial exposure summary | `BUSINESS_MANAGER` |
| `GET` | `/recommendations` | Preventive action recommendations | `BUSINESS_MANAGER` |
| `GET` | `/marketplace/listings` | Browse active, non-expired surplus listings | Non-Admin Authenticated |
| `GET` | `/marketplace/my-listings` | List seller's own listings | `BUSINESS_MANAGER` |
| `POST` | `/marketplace/listings` | Publish surplus `SALE` or `DONATION` listing | `BUSINESS_MANAGER` |
| `GET` | `/marketplace/listings/:id` | View active listing details | Non-Admin Authenticated |
| `PATCH` | `/marketplace/listings/:id/close` | Close seller's listing | `BUSINESS_MANAGER` |
| `GET` | `/transfers` | List incoming/outgoing transfers | Non-Admin Authenticated |
| `POST` | `/transfers` | Request stock from a listing | `RECEIVING_BUSINESS`, `RECOVERY_ORGANIZATION` |
| `GET` | `/transfers/:id` | View transfer details | Non-Admin Authenticated |
| `PATCH` | `/transfers/:id/approve` | Approve & reserve listing stock | `BUSINESS_MANAGER` |
| `PATCH` | `/transfers/:id/reject` | Reject & release reserved stock | `BUSINESS_MANAGER` |
| `PATCH` | `/transfers/:id/cancel` | Cancel request & release reserved stock | `RECEIVING_BUSINESS`, `RECOVERY_ORGANIZATION` |
| `PATCH` | `/transfers/:id/confirm-handover` | Dual-party handover confirmation & stock deduction | Non-Admin Authenticated |
| `GET` | `/notifications` | Paginated user notifications | Authenticated |
| `GET` | `/notifications/unread-count` | Unread notification count | Authenticated |
| `PATCH` | `/notifications/read-all` | Mark all notifications read | Authenticated |
| `PATCH` / `DELETE` | `/notifications/:id/read` / `/:id` | Mark single notification read or delete | Authenticated |

### Admin Console (`ADMIN`)
| Method | Endpoint | Purpose | Auth / Role |
| :--- | :--- | :--- | :--- |
| `GET` | `/admin/dashboard` | Live platform overview cards and Recharts data | `ADMIN` |
| `GET` | `/admin/users` | Search/filter all users and businesses | `ADMIN` |
| `GET` / `PATCH` | `/admin/users/:id` | Inspect user activity or update status/profile | `ADMIN` |
| `GET` | `/admin/inventory` | Monitor global products and risk status | `ADMIN` |
| `GET` | `/admin/products/:id` | Inspect product batches across any business | `ADMIN` |
| `GET` | `/admin/sales-billing` | Read-only platform sales and POS invoice monitoring | `ADMIN` |
| `GET` | `/admin/transfers` | Monitor platform stock transfers | `ADMIN` |
| `POST` | `/admin/transfers/:id/intervene` | Audited `CANCEL` intervention on pending/approved transfers | `ADMIN` |
| `GET` | `/admin/notifications` | View platform notification feed | `ADMIN` |
| `POST` | `/admin/announcements` | Send multilingual (`en`/`hi`/`mr`) announcements | `ADMIN` |

**Example Register Request (`POST /api/auth/register`):**
```json
{
  "fullName": "Aarav Sharma",
  "email": "aarav@sharmastores.in",
  "password": "StrongPassword@2026",
  "organizationName": "Sharma Kirana Mart",
  "role": "BUSINESS_MANAGER"
}
```

---

## J. Testing Commands

- **Backend Automated Test Suite** (10 suites, 53 tests using `node:test`, `supertest`, and isolated `mongodb-memory-server`):
  ```powershell
  npm --prefix backend test
  ```
- **Frontend Production Build** (Vite bundle check):
  ```powershell
  npm --prefix frontend run build
  ```
- **Frontend Automated Tests & Linting:** Not configured in `frontend/package.json` (`dev`, `build`, `preview` only). Use the manual walkthrough in [Section H](#h-how-to-test-the-application--recruiter-walkthrough) to verify UI workflows.

---

## K. Common Errors and Troubleshooting

| Symptom | Likely Cause | Fix |
| :--- | :--- | :--- |
| `querySrv ECONNREFUSED` on MongoDB connect | Local network DNS blocks SRV lookups | `db.js` automatically applies `dns.setServers(['8.8.8.8', '8.8.4.4'])` for `mongodb+srv://`; ensure internet access is active. |
| `MONGODB_URI is not configured in backend/.env` | Missing `backend/.env` | Copy `backend/.env.example` to `backend/.env` and set `MONGODB_URI`. |
| `JWT_SECRET is not configured` (`500` on auth) | Empty `JWT_SECRET` in `backend/.env` | Set a non-empty `JWT_SECRET` in `backend/.env` and restart the backend. |
| `Origin ... not allowed by CORS` | `CLIENT_URL` mismatch | Set `CLIENT_URL=http://localhost:5173` in `backend/.env` (comma-separated for multiple origins). |
| `EADDRINUSE` on port `5000` or `5173` | Another process is using the port | Stop the existing Node process or change `PORT` in `backend/.env`. |
| Empty dashboard after fresh setup | New database has no products/batches/sales | Add a product, create batches, and record a sale or POS bill to populate live metrics. |
| Cannot sign in at `/admin/login` | Admin account not seeded yet | Set `ADMIN_EMAIL` and `ADMIN_PASSWORD` in `backend/.env` and run `npm --prefix backend run seed:admin`. |

---

## L. Application Screenshots

### Landing Page & Authentication

#### Landing Page
![StockWise Landing Page](screenshots/Landing_page.png)

#### Login
![StockWise Login Page](screenshots/Login.png)

#### Register
![StockWise Registration Page](screenshots/Register.png)

### Admin Dashboard

#### Admin Platform Overview
![StockWise Admin Dashboard](screenshots/Admin_Dashboard.png)

### Business Manager Dashboard & Inventory

#### Business Manager Dashboard
![StockWise Business Manager Dashboard](screenshots/BM_Dashboard.png)

#### Inventory & Stock Management
![StockWise Business Manager Stock Management](screenshots/Business_Manager_Stock.png)

#### Notifications
![StockWise Business Manager Notifications](screenshots/BM_Notification.png)

### Sales & Billing

#### Record Sale (FEFO)
![StockWise Record Sale Interface](screenshots/BM_Sell.png)

#### Point of Sale (POS) Billing
![StockWise POS Product Billing](screenshots/Product%20Billing.png)

#### Customer Bill & Receipt
![StockWise Printable Bill Receipt](screenshots/Bill_receipt.png)

### Marketplace & Recommendations

#### Surplus Marketplace
![StockWise Surplus Marketplace](screenshots/Marketplace.png)

#### Expiry-Risk Recommendations
![StockWise Expiry-Risk Recommendations](screenshots/Recommendations.png)

### Recovery Organizations

#### Recovery Organization View
![StockWise Recovery Organizations](screenshots/Recovery_Organizations.png)

---

## M. Security and Configuration Notes

- **Password Hashing:** `bcryptjs` (salt rounds `12`) via `User.passwordHash` (`select: false` so hashes are never returned in queries).
- **JWT Cookie Auth:** Tokens are signed with `JWT_SECRET` and stored in `httpOnly` cookies (`sameSite: 'none', secure: true` in production; `sameSite: 'lax'` in development).
- **Rate Limiting:** Sliding-window rate limiters protect `/api/auth/register`, `/api/auth/login`, `/api/auth/admin-login`, `/api/public/feedback`, and `/api/public/likes/toggle`.
- **Business Isolation:** All inventory, batch, sales, POS, and notification queries scope strictly to `req.user._id` (or `seller`/`requester` participation on transfers).
- **CSV Sanitization:** `csvExport.js` prefixes cells starting with `=`, `+`, `-`, `@`, `\t`, or `\r` with `'` to prevent spreadsheet formula injection.
- **Evaluator Notice:** Always use your own test MongoDB Atlas cluster and freshly generated `JWT_SECRET`; never commit `.env` files.
  
---

## N. AI Development Experience - Code0

- **Codebase Analysis:** `Used Code0` to analyze the existing MERN architecture, understand frontend-backend integration, and identify areas requiring improvement.
- **Bug Identification:** `Used Code0` to identify potential frontend and backend issues, troubleshoot API integration problems, and improve error handling.
- **Responsive Design:** `Used Code0` to improve mobile, tablet, and desktop responsiveness across key application pages.
- **Code0** was used as an AI-assisted development tool throughout **StockWise** to support code analysis, UI development, debugging, responsive design improvements, and backend logic review.
  
---
  
## O. Future Improvements

*Planned enhancements not yet implemented:*
- Dedicated Admin UI tab for public feedback moderation (`/admin/feedback`) complementing the existing `ADMIN`-protected backend moderation APIs.
- Automated frontend component and E2E browser test suite (e.g., Vitest / Playwright) plus ESLint configuration in `frontend/package.json`.
- Real-time WebSocket / Socket.IO push notifications to replace 15-second polling.
- Localized translations (`hi`/`mr`) for `LandingPage.jsx` and the Admin Console.

---

## P. Author and Project Information

- **Project:** StockWise — Intelligent Inventory Loss Prevention & Surplus Redistribution Platform
- **Author:** `<Srushti K. Shivanwar>`
- **GitHub:** `<https://github.com/Srushti1427/>`
- **Email:** `<srushtishivanwar24@gmail.com>`


