# RentalHub: rental management SaaS for business centers

RentalHub is a multi-tenant SaaS for running business-center buildings. Each building has floors of numbered rooms, and the rooms are let to businesses: stores, cafes, barbershops, gyms, decor shops, restaurants, offices, clinics and others. Each customer organization manages its buildings, rooms, business tenants, leases, rent invoices, payments and maintenance in its own isolated workspace.

```
rental-management-system/
├── backend/    Node.js + Express 5 + TypeScript API (modular), Drizzle ORM, MySQL 8 / MariaDB
├── frontend/   Next.js 16 (App Router) + React 19 + Tailwind CSS 4 web app
├── docker-compose.yml
└── DEPLOY-CPANEL.md   step-by-step guide for cPanel hosting
```

To put RentalHub on a cPanel hosting account, follow **[DEPLOY-CPANEL.md](DEPLOY-CPANEL.md)**.

## Features

- **Multi-tenant SaaS.** Anyone can sign up and create an organization. Every record is scoped to an organization, and users of one organization can never see another's data. The plans (Starter, Professional, Enterprise) limit buildings, rooms and team members.
- **Buildings and floor plans.** Set floors and basements for each building. The floor plan shows every numbered room, colored by status, with the tenant's business type.
- **Rooms.** Each room has a number, floor, type (shop, office, restaurant, kiosk, studio, hall…), area and asking rent. You can add rooms in bulk (for example `B-101`…`B-120` on floor 1). Room status (vacant, occupied, reserved or maintenance) stays in sync with leases.
- **Business tenants.** 15 business categories (retail, cafe, restaurant, barbershop, beauty salon, gym, decor and interiors, electronics, clothing, pharmacy, clinic, bank, office, supermarket, other), with contact and license details, balances and history.
- **Leases.** A room cannot be leased twice for overlapping dates. Each lease has rent, a service charge, a deposit, a billing cycle (monthly, quarterly, half-yearly or yearly) and payment terms. You can terminate a lease early. An hourly job expires finished leases and frees their rooms.
- **Billing.** One click generates the month's rent invoices for all active leases, and running it twice does not double-bill. Invoices are numbered in sequence (`INV-2026-00001`), include tax and the service charge, and the last period of a lease is prorated. You can also issue one-off invoices, void invoices and print them.
- **Payments.** Payments can be full or partial and record the method (cash, bank transfer, mobile money, cheque, card). Invoice balances and statuses update automatically, and overdue invoices are flagged.
- **Maintenance.** Requests for a room or a common area, with a category, priority, status flow and cost.
- **Dashboard.** Occupancy, rent roll, invoiced vs collected over 6 months, occupancy per building, tenant mix by business type, leases expiring soon, overdue invoices and recent payments.
- **Team and roles.** Owner, Admin, Manager and Accountant, enforced by the API and reflected in the UI.

## Quick start (local development)

Requirements: **Node.js 20.12+** (22 recommended) and **MySQL 8.0+** (MariaDB 10.6+ also works).

The API connects to `mysql://rental:rental@localhost:3306/rental_management` by default. Create that user once (or put your own connection URL in `backend/.env`, see below):

```sql
CREATE USER 'rental'@'%' IDENTIFIED BY 'rental';
GRANT ALL PRIVILEGES ON rental_management.* TO 'rental'@'%';
GRANT ALL PRIVILEGES ON rental_test.* TO 'rental'@'%';   -- for npm test
```

No MySQL installed? Start only the database from the compose file: `docker compose up -d db`. It creates the same user and database and exposes port 3306.

```bash
# 1. API
cd backend
npm install
npm run db:migrate     # create the database and schema
npm run db:seed        # optional: demo business center with tenants, leases, invoices
npm run dev            # http://localhost:4000
```

```bash
# 2. Web app (in a second terminal)
cd frontend
npm install
npm run dev            # http://localhost:3000
```

Open http://localhost:3000 and either create an organization or sign in with the demo data:

| Role    | Email                   | Password    |
|---------|-------------------------|-------------|
| Owner   | `demo@rentalhub.app`    | `demo12345` |
| Manager | `manager@rentalhub.app` | `demo12345` |

### Database connection

Copy `backend/.env.example` to `backend/.env` and set `DATABASE_URL`:

```
DATABASE_URL=mysql://user:password@host:3306/rental_management?allowPublicKeyRetrieval=true
```

Query parameters are passed to the [mysql2](https://github.com/sidorares/node-mysql2) driver. `allowPublicKeyRetrieval=true` lets MySQL 8's default password authentication work without TLS. Use it only on your own machine or a private network. For a remote or managed database, use TLS instead: `?ssl={"rejectUnauthorized":true}`.

### Docker (MySQL + API + web app)

```bash
JWT_SECRET="$(openssl rand -base64 48)" docker compose up --build -d
docker compose exec backend node dist/db/seed.js    # optional demo data
```

Then open http://localhost:3000. The API applies migrations automatically when it starts.

## Architecture

### Backend (`backend/`)

The backend is an Express 5 API in TypeScript (ESM), organized as **self-contained feature modules**. Each module owns its database table, validation, business logic and HTTP layer:

```
src/
├── app.ts / server.ts      app factory, startup, graceful shutdown
├── config/env.ts           validated environment (zod)
├── core/                   errors, error handler, validation helpers, pagination, dates, job scheduler
├── db/                     Drizzle client (mysql2 pool), schema index, migrate & seed scripts
└── modules/
    ├── auth/               register, login, JWT cookie, authenticate/authorize middleware
    ├── organizations/      SaaS tenant settings, subscription plans and limits
    ├── users/              team members and roles
    ├── buildings/          buildings, floors, stats
    ├── rooms/              numbered rooms, bulk creation, status sync
    ├── tenants/            business tenants and categories
    ├── leases/             leases, overlap rules, termination, lifecycle job
    ├── invoices/           invoices, line items, billing periods, generation
    ├── payments/           payments and invoice balances
    ├── maintenance/        maintenance requests
    └── dashboard/          aggregated portfolio metrics
```

Every module follows the same layout, for example `leases/`:

| File                  | Responsibility                                     |
|-----------------------|----------------------------------------------------|
| `lease.model.ts`      | Drizzle table and enums                            |
| `lease.validation.ts` | zod schemas for request bodies and queries         |
| `lease.service.ts`    | business rules and database access                 |
| `lease.controller.ts` | turns HTTP requests into service calls             |
| `lease.routes.ts`     | Express router with auth and role guards           |
| `index.ts`            | exports the module: `{ name, basePath, router, jobs }` |

Modules are registered in `src/modules/index.ts` and mounted under `/api/v1`. To add a feature, create a module folder and add it to that list.

#### API overview (`/api/v1`)

| Area         | Endpoints |
|--------------|-----------|
| Auth         | `POST /auth/register`, `POST /auth/login`, `POST /auth/logout`, `GET/PATCH /auth/me`, `POST /auth/change-password` |
| Organization | `GET/PATCH /organization`, `GET /organization/usage`, `PUT /organization/plan` |
| Users        | `GET/POST /users`, `PATCH /users/:id` |
| Buildings    | `GET/POST /buildings`, `GET/PATCH/DELETE /buildings/:id` |
| Rooms        | `GET/POST /rooms`, `POST /rooms/bulk`, `GET/PATCH/DELETE /rooms/:id` |
| Tenants      | `GET/POST /tenants`, `GET/PATCH/DELETE /tenants/:id` |
| Leases       | `GET/POST /leases`, `GET/PATCH /leases/:id`, `POST /leases/:id/terminate` |
| Invoices     | `GET/POST /invoices`, `POST /invoices/generate`, `GET /invoices/:id`, `POST /invoices/:id/void` |
| Payments     | `GET/POST /payments`, `DELETE /payments/:id` |
| Maintenance  | `GET/POST /maintenance`, `PATCH/DELETE /maintenance/:id` |
| Dashboard    | `GET /dashboard/summary` |

Authentication uses a JWT in an httpOnly cookie (`access_token`), or an `Authorization: Bearer` header for API clients. Errors share one shape: `{ "error": { "code", "message", "details?" } }`.

#### Scripts

| Command               | Description |
|-----------------------|-------------|
| `npm run dev`         | API with reload on change |
| `npm run build` / `npm start` | compile to `dist/` and run it |
| `npm test`            | integration tests against MySQL. They drop and recreate `rental_test` (override with `TEST_DATABASE_URL`; the name must contain "test") |
| `npm run typecheck`   | TypeScript check |
| `npm run db:generate` | create a migration after changing a `*.model.ts` |
| `npm run db:migrate`  | apply migrations |
| `npm run db:seed`     | load demo data |
| `npm run db:studio`   | Drizzle Studio |
| `npm run prod:migrate` / `prod:seed` / `prod:jobs` | apply migrations, load demo data, or run the scheduled jobs once, from the compiled `dist/` (for servers without the dev tools) |
| `npm run package:cpanel` | build `release/rentalhub-api.tar.gz` for cPanel ([guide](DEPLOY-CPANEL.md)) |

### Frontend (`frontend/`)

The frontend is a Next.js 16 App Router app. Route files in `src/app` are thin; each feature's UI and data hooks live in a matching module:

```
src/
├── app/
│   ├── (auth)/             login, register
│   ├── (app)/              signed-in pages: dashboard, buildings, rooms, tenants,
│   │                       leases, invoices, payments, maintenance, settings
│   └── page.tsx            public landing page
├── components/             UI kit (buttons, forms, modals, tables) and the app shell
├── lib/                    API client, formatting, constants, form and mutation helpers
├── modules/<feature>/      api.ts (typed TanStack Query hooks) + feature components
└── proxy.ts                redirects signed-out users to /login
```

The Next.js server proxies `/api/v1/*` to the API (`BACKEND_URL`), so the browser talks to a single origin and the auth cookie stays first-party.

| Command         | Description |
|-----------------|-------------|
| `npm run dev`   | development server on :3000 |
| `npm run build` | production build (standalone output) |
| `npm run lint`  | ESLint |
| `BACKEND_URL=https://api.example.com npm run package:cpanel` | build `release/rentalhub-web.tar.gz` for cPanel ([guide](DEPLOY-CPANEL.md)) |

## Configuration

- **Backend:** see `backend/.env.example`. In production set at least `NODE_ENV=production`, a MySQL `DATABASE_URL` and a strong `JWT_SECRET`. The auth cookie is `Secure` in production; set `COOKIE_SECURE=false` only when serving over plain HTTP. `TRUST_PROXY` says which proxies may report the client IP used by rate limits: a hop count (default `1`, the Next.js server), or trusted proxy addresses such as `loopback,203.0.113.10` when the web app reaches the API through a public address, as on cPanel.
- **Frontend:** `BACKEND_URL` (default `http://localhost:4000`). It is read when `next build` runs.
