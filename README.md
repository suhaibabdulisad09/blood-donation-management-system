# Blood Donation Management System
### Nidaamka Maareynta Dhiig-bixinta

Web app for registering blood donors, booking appointments, tracking blood
stock by type (A+ … O-), and handling hospital blood requests, with user
roles: **Admin, Staff, Hospital, Donor**. English by default, with an
EN | SO language switcher.

## Stack

| Layer | Technology |
|---|---|
| Frontend | Next.js (App Router) + React + TypeScript |
| Backend | Next.js API Routes (`src/app/api/...`) |
| ORM | Prisma (`prisma/schema.prisma`) |
| Database | PostgreSQL |
| Hosting | GitHub (code) + Vercel (deploy) |

Database tables: `users`, `donors`, `appointments`, `blood_stock`,
`hospital_requests`.

A PostgreSQL database is required — the app does not run without one.
Passwords are hashed with scrypt; there are no built-in accounts.

## First-time setup

1. Set `DATABASE_URL` (see below) and create the tables:
   `npx prisma db push`
2. Optionally initialize the blood-stock rows:
   `npm run db:seed` (creates the 8 blood types at 0 units; the app also
   creates them automatically on first load).
3. Open the site and choose **Create an account**. Because no users exist
   yet, the first account you create becomes the **administrator**.
4. After that, public registration creates donor accounts. The admin
   creates staff and hospital accounts (with an initial password) on the
   **Users** page; each user can change their password on their Profile.

Forgot-password requests do not change passwords directly: a reset link
must be emailed to the account owner. Email sending is not configured, so
users who forget their password should contact the administrator.

## Run locally

You need: Node.js 18+, Git, and a PostgreSQL database.

```bash
npm install
cp .env.example .env        # then edit .env and put your DATABASE_URL
npx prisma db push          # create tables
npm run dev
```

Open http://localhost:3000 and create the first administrator account.

### Local database option (Docker)

```bash
docker run --name blood-postgres -e POSTGRES_PASSWORD=choose-a-password \
  -e POSTGRES_DB=blood_donation -p 5432:5432 -d postgres
```

Then in `.env`:
`DATABASE_URL=postgresql://postgres:choose-a-password@localhost:5432/blood_donation`

## Deploy on Vercel

1. Push the code to GitHub.
2. On vercel.com: **Add New → Project → Import Git Repository** and select
   the repository. Framework Preset: **Next.js**. Root Directory: `./`
3. Add a PostgreSQL database (e.g. the Neon integration under Storage),
   which sets `DATABASE_URL`, or add `DATABASE_URL` yourself under
   Environment Variables.
4. Click **Deploy**. The build runs `prisma db push`, so tables are
   created/updated automatically.
5. Open the live site and create the first administrator account.

After that, every `git push` to GitHub makes Vercel redeploy automatically.

## Project structure

```
prisma/schema.prisma     Database models (User, Donor, Appointment, BloodStock, HospitalRequest)
prisma/seed.ts           Initializes blood-stock rows only
src/app/                 Frontend pages (dashboard, donors, appointments, requests, users, profile, login)
src/app/api/             Backend API routes (auth, donors, appointments, stock, requests, users, dashboard, profile)
src/lib/                 Prisma client, identity verification, password hashing, translations
API_PLAN.md              API reference
```
