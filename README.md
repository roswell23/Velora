<div align="center">

# VÉLORA

**The Essence of Elegance.**

Customer fragrance boutique and ERP workspace, connected through one shared PostgreSQL database.

<p>
  <a href="#1-system-architecture-overview">Architecture</a> •
  <a href="#3-technology-stack">Tech Stack</a> •
  <a href="#-getting-started">Getting Started</a> •
  <a href="#-testing--verification">Verification</a> •
  <a href="#-spec-driven-development-workflow">Specifications</a>
</p>

</div>

---

## 1. System Architecture & Overview

VÉLORA is developed as a modular client-server system for the System Integration and Architecture course project.

```text
               ┌────────────────────────┐       ┌──────────────────────┐
               │    Customer Portal     │       │      ERP Portal      │
               │   (client/customer)    │       │    (client/admin)    │
               │  React + Vite + TW     │       │  React + Vite + TW   │
               └───────────┬────────────┘       └──────────┬───────────┘
                           │                               │
                           │  HTTP / REST (JSON)           │
                           ▼                               ▼
               ┌───────────────────────────────────────────────────────┐
               │                  Express.js Backend                   │
               │                       (server)                        │
               └───────────────────────────┬───────────────────────────┘
                                           │ Prisma ORM
                                           ▼
               ┌───────────────────────────────────────────────────────┐
               │              Neon PostgreSQL Database                 │
               │            (Shared Centralized Schema)                │
               └───────────────────────────────────────────────────────┘
```

---

## 2. Project Modules & Team Ownership

| Member   | Area          | Scope                     | Key Deliverables                                             |
| -------- | ------------- | ------------------------- | ------------------------------------------------------------ |
| Member 1 | E-Commerce A  | Customer Storefront       | Product catalog, filters, search, product detail, cart       |
| Member 2 | E-Commerce B  | Customer Account & Orders | Registration, customer login, checkout (COD), order tracking |
| Member 3 | ERP Sales     | Sales Management          | Customer database, internal order creation, sales pipeline   |
| Member 4 | ERP Inventory | Inventory & Warehouse     | Product catalog management, stock-in, order fulfillment      |
| Member 5 | ERP Finance   | Financial Control         | COD payment recording, revenue reports, purchase costs       |

---

## 3. Technology Stack

- **Frontend:** React, Vite, Tailwind CSS, Lucide React, React Router
- **Backend:** Node.js (ES modules), Express.js, Zod
- **Database & ORM:** PostgreSQL (Neon), Prisma ORM
- **Auth & Security:** JWT bearer sessions with access tokens in frontend localStorage, Argon2id, Helmet, allowlisted CORS, database-backed rate limits
- **Email:** Brevo (Transactional Email API)
- **Testing:** Vitest, Supertest

---

## 🚀 Getting Started

Follow these steps to run the VÉLORA storefront, ERP portal, and backend locally.

### Prerequisites

- [Node.js](https://nodejs.org/) v20 or later
- npm v10 or later
- A PostgreSQL database. [Neon](https://neon.tech/) is recommended; local PostgreSQL also works.
- A database connection with permission to create or update the project tables.

---

### 1. Clone the Repository

```bash
# Replace the placeholder with your team's repository URL
git clone <your-repository-url> Velora
cd Velora
npm install
```

`npm install` at the repository root installs dependencies for all workspaces: `server/`, `client/customer/`, and `client/admin/`. Run it before starting any of the apps; separate `npm install` commands inside the client folders are not needed for this workspace setup.

---

### 2. Configure the Backend (`server/`)

Create the backend environment file from the repository root.

**PowerShell:**

```powershell
Copy-Item server/.env.example server/.env
```

**macOS / Linux:**

```bash
cp server/.env.example server/.env
```

Edit `server/.env` and set:

```env
DATABASE_URL="<pooled PostgreSQL connection string>"
DIRECT_URL="<direct PostgreSQL connection string>"
JWT_SECRET="<private random secret, at least 32 characters>"
DEMO_SEED_PASSWORD="<seed password, at least 14 characters>"

# Configure these to deliver registration and password-reset email
BREVO_API_KEY="<brevo-api-key>"
BREVO_SENDER_EMAIL="<verified-brevo-sender-email>"
BREVO_SENDER_NAME=VÉLORA
```

For Neon, use its pooled URL for `DATABASE_URL` and direct, non-pooled URL for `DIRECT_URL`. For local PostgreSQL, both can use the same URL. For Brevo, `BREVO_SENDER_EMAIL` must be a verified sender in your Brevo account. Keep `server/.env` private and out of Git. When email is not configured, development skips sending messages and does not print verification codes or reset links; email-based registration and password reset therefore require a working test or development mail provider.

---

### 3. Prepare the Database and Load Demo Data

From the repository root, run Prisma from the server directory:

```bash
cd server
npx prisma generate
npx prisma migrate dev
npx prisma db seed
cd ..
```

Before migrating, confirm that `DATABASE_URL` and `DIRECT_URL` point to the intended disposable local/development database with fake data. Prisma migrations change that database's schema. `npx prisma migrate dev` applies committed migrations under `server/prisma/migrations/` during local development. For a deployment, review the target and migration plan, then run `npx prisma migrate deploy` as part of the release process; do not use `migrate dev` against production. Run `npx prisma generate` after schema changes. Make sure `DEMO_SEED_PASSWORD` (at least 14 characters) is set in `server/.env` before running `npx prisma db seed`. The seed script creates demo accounts, customers, categories, products, orders, payments, and stock movements. It refuses to run in production.

---

### 4. Install Modern Web Guidance for the Frontend Apps

Each frontend has a `skills-lock.json` that pins the **Modern Web Guidance** skill version. The installed `.agents/` folders are ignored by Git, so restore the skill separately in each client before using an AI coding agent on its frontend.

```bash
cd client/customer
npx skills install
cd ../admin
npx skills install
cd ../..
```

The Vercel Skills CLI restores the locked skill from each app's `skills-lock.json`. See the [Modern Web Guidance installation options](https://github.com/GoogleChrome/modern-web-guidance#alternative-installation-methods).

---

### 5. Configure the Frontends (Optional)

Both frontend apps use `http://localhost:5000/api` by default. To change the API URL, create `.env` in `client/customer/` or `client/admin/` and add:

```env
VITE_API_BASE_URL=http://localhost:5000/api
```

No frontend environment file is needed for the default local setup.

---

### 6. Start the Applications

Open three terminals in the repository root and run one command in each.

The Vite servers require the listed ports (`5173` and `5174`). If a port is already in use, stop the other dev server before starting VÉLORA; Vite is configured not to switch to a different port, which would no longer match the backend CORS allowlist.

**Terminal 1 — Backend API** (`http://localhost:5000`):

```bash
npm run dev:server
```

**Terminal 2 — Customer storefront** (`http://localhost:5173`):

```bash
npm run dev:customer
```

**Terminal 3 — ERP portal** (`http://localhost:5174`):

```bash
npm run dev:admin
```

Check the API at `http://localhost:5000/api/health`. Open the storefront at `http://localhost:5173` (customer auth at `/login`, `/register`, `/forgot-password`, `/reset-password`) and the ERP sign-in at `http://localhost:5174/login`.

---

### 7. Sign In with a Demo Staff Account

Set `DEMO_SEED_PASSWORD` in your local `server/.env` before running the seed (for example, `VeloraDemoPass2026!`). The seed script refuses to run in production.

| Role      | Email                    | Password              |
| --------- | ------------------------ | --------------------- |
| ADMIN     | `admin@velora.local`     | `VeloraDemoPass2026!` |
| SALES     | `sales@velora.local`     | `VeloraDemoPass2026!` |
| INVENTORY | `inventory@velora.local` | `VeloraDemoPass2026!` |
| FINANCE   | `finance@velora.local`   | `VeloraDemoPass2026!` |

The seed also creates `customer@velora.local` with the same password (`VeloraDemoPass2026!`), which can sign in at `http://localhost:5173/login`. New customers can register with a 6-digit email verification code at `/register` or reset their password via `/forgot-password` and `/reset-password`; configure a development mail provider to receive these messages.

### Session behavior

- Successful customer or staff login returns a JWT access token. The customer and admin frontends persist it under `velora_customer_token` and `velora_admin_token` in localStorage and send it as `Authorization: Bearer <token>` on API requests.
- `GET /api/auth/session` returns `200` with the current user, or `user: null` when signed out. This is the normal session check used by both portals.
- `GET /api/auth/me` is protected and returns `401` when no valid session is present. Seeing that response while signed out is expected; the portals use `/auth/session` so normal sign-out does not generate an unauthorized response.
- Signing out removes the token from localStorage. Logging in again creates a fresh session token.

> **Current scaffold status:** Customer authentication (`/login`, `/register`, `/forgot-password`, `/reset-password`) and ERP staff auth/users are wired to the live backend API. Storefront catalog, bag, and ERP department pages still use preview/mocked views unless wired to their endpoints.

## 🧪 Testing & Verification

Run these commands from the repository root:

```bash
npm run lint
npm test
npm run format:check
```

Build the frontend workspaces for production:

```bash
npm run build --workspace=client/customer
npm run build --workspace=client/admin
```

## 📘 Spec-Driven Development Workflow

This project strictly enforces **Spec-Driven Development (SDD)**:

1. **Phase 1: Project Setup** (scaffolding, configuration, linting, health check)
2. **Phase 2: Specification** (System architecture, ERD, API specs, module specs, traceability)
3. **Phase 3: Implementation by Vertical Slice** (Spec → Tests → Code)
4. **Phase 4: Verification & Documentation** (Automated & manual testing, demo rehearsal)
