# CareerConnect — Job Application Management System (Node backend)

A job board + admin dashboard with a **Node.js/Express API** and a
**PostgreSQL** database (hosted on Supabase, or anywhere else — it's
just Postgres). No Supabase client library is used; the frontend talks
only to your own Node server.

## Stack

- **Backend:** Node.js, Express, `pg` (raw SQL, no ORM), JWT auth, `multer` for résumé uploads
- **Database:** PostgreSQL (schema in `schema.sql`) — works with Supabase's Postgres or any Postgres instance
- **Frontend:** Static HTML/CSS/JS served by Express from `public/`

## Project structure

```
server.js              Express app entry point
db.js                   PostgreSQL connection pool (uses CONNECTION_URL)
schema.sql              Tables + seed data
routes/
  auth.js               POST /api/auth/login, GET /api/auth/me
  jobs.js               Public + admin job endpoints
  companies.js           Public + admin company endpoints
  applications.js        Public application submission + admin review
  stats.js               Counters for the public stats bar & dashboard KPIs
middleware/
  auth.js               JWT verification for admin-only routes
scripts/
  createAdmin.js         CLI to create/update an admin login
public/
  index.html, style.css, script.js       Public job board
  dashboard.html, dashboard.css, dashboard.js   Admin dashboard
uploads/                 Uploaded résumés (served at /uploads/...)
```

## 1. Install dependencies

```bash
npm install
```

## 2. Set up the database

Point `schema.sql` at any Postgres database — a Supabase project works
well since it gives you a hosted Postgres instance and a connection
string for free.

1. Create a Supabase project (or any Postgres database).
2. Run `schema.sql` against it — in Supabase, paste it into the **SQL Editor** and run.
   This creates `admins`, `companies`, `jobs`, `applications`, plus seed data.

## 3. Configure environment variables

```bash
cp .env.example .env
```

Edit `.env`:

```
CONNECTION_URL=postgresql://postgres:YOUR-PASSWORD@db.YOUR-PROJECT-REF.supabase.co:5432/postgres
JWT_SECRET=some-long-random-string
PORT=3000
```

Get the connection string from Supabase: **Project Settings → Database
→ Connection string (URI)**.

## 4. Create your admin login

There's no public sign-up route (by design). Create your first admin
from the command line:

```bash
node scripts/createAdmin.js you@example.com "a-strong-password" "Your Name"
```

Run it again any time to reset a password — it upserts by email.

## 5. Run the server

```bash
npm start
```

or, for auto-reload during development:

```bash
npm run dev
```

Then open:
- `http://localhost:3000` — public job board
- `http://localhost:3000/dashboard.html` — admin dashboard (sign in with the account from step 4)

## API overview

| Method | Route                              | Auth   | Purpose                          |
|--------|-------------------------------------|--------|-----------------------------------|
| POST   | `/api/auth/login`                   | —      | Admin login, returns a JWT        |
| GET    | `/api/auth/me`                      | ✅     | Verify the current token          |
| GET    | `/api/jobs`                         | —      | List open jobs                    |
| GET    | `/api/jobs/admin`                   | ✅     | List all jobs (any status)        |
| POST   | `/api/jobs`                         | ✅     | Create a job                      |
| PUT    | `/api/jobs/:id`                     | ✅     | Update a job                      |
| DELETE | `/api/jobs/:id`                     | ✅     | Delete a job                      |
| GET    | `/api/companies`                    | —      | List companies                    |
| POST   | `/api/companies`                    | ✅     | Create a company                  |
| PUT    | `/api/companies/:id`                | ✅     | Update a company                  |
| DELETE | `/api/companies/:id`                | ✅     | Delete a company                  |
| POST   | `/api/applications`                 | —      | Submit an application (+ résumé)  |
| GET    | `/api/applications/admin`           | ✅     | List applications (`?status=` filter) |
| PATCH  | `/api/applications/:id/status`      | ✅     | Update an application's stage     |
| GET    | `/api/stats`                        | —      | Public counters                   |
| GET    | `/api/stats/admin`                  | ✅     | Dashboard KPIs                    |

✅ = requires `Authorization: Bearer <token>` header, issued by `/api/auth/login`.

## How auth works

- Passwords are hashed with `bcryptjs` and stored in the `admins` table.
- Logging in returns a JWT (signed with `JWT_SECRET`, 7-day expiry) which
  the dashboard stores in `localStorage` and sends on every admin request.
- All write access to jobs/companies/applications requires that token —
  there's no client-side-only gate to bypass.

## Deploying

- Any Node host works (Render, Railway, Fly.io, a VPS, etc.) — set the
  same environment variables there.
- Résumés are saved to local disk (`uploads/`). If you deploy somewhere
  with an ephemeral filesystem, swap the `multer` disk storage in
  `routes/applications.js` for an object storage service (S3, Supabase
  Storage, etc.) instead.
