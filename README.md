# Blood Donation Management System
### Nidaamka Maareynta Dhiig-bixinta

Web app for registering blood donors, booking appointments, tracking blood
stock by type (A+ … O-), and handling hospital blood requests, with user
roles: **Admin, Staff, Hospital, Donor**.

## Stack (Frontend + Backend + Database)

| Layer | Technology |
|---|---|
| Frontend | Next.js (App Router) + React + TypeScript |
| Backend | Next.js API Routes (`src/app/api/...`) |
| ORM | Prisma (`prisma/schema.prisma`) |
| Database | PostgreSQL |
| Hosting | GitHub (code) + Vercel (deploy) |

Database tables: `users`, `donors`, `appointments`, `blood_stock`,
`hospital_requests` (see the in-app **System Architecture** page).

> Note: if `DATABASE_URL` is not set yet, the app still runs with clearly
> labelled sample (tusaale) data so it can be demonstrated. Connect a real
> PostgreSQL database for real, saved data.

## 1. Run locally on your laptop

You need: Node.js 18+ and Git.

```bash
npm install
cp .env.example .env        # then edit .env and put your DATABASE_URL
npx prisma migrate dev --name init
npm run db:seed             # sample users/donors/stock
npm run dev
```

Open http://localhost:3000

Demo logins (password for all: `demo123` — demo only, change for real use):
`admin@demo.so`, `staff@demo.so`, `hospital@demo.so`, `donor@demo.so`

### Local database option (Docker, like in class)

```bash
docker run --name blood-postgres -e POSTGRES_PASSWORD=postgres \
  -e POSTGRES_DB=blood_donation -p 5432:5432 -d postgres
```

Then in `.env`:
`DATABASE_URL="postgresql://postgres:postgres@localhost:5432/blood_donation?schema=public"`

## 2. Push to GitHub

1. On github.com: **New repository** → name it
   `blood-donation-management-system` → Create (do not add README/.gitignore).
2. In the project folder on your laptop:

```bash
git init
git add .
git commit -m "Blood Donation Management System"
git branch -M main
git remote add origin https://github.com/YOUR-USERNAME/blood-donation-management-system.git
git push -u origin main
```

Every change after that: `git add .` → `git commit -m "..."` → `git push`.

## 3. Database for Vercel (Neon / Vercel Postgres)

Vercel cannot host the PostgreSQL database itself, so use a free hosted one:

- **Neon** (neon.tech): create a project → copy the connection string.
- Or **Vercel Postgres / Neon integration**: in your Vercel project →
  Storage → Create Database.

The connection string looks like:
`postgresql://USER:PASSWORD@HOST/DATABASE?sslmode=require`

Create the tables and sample data once, from your laptop:

```bash
# put the Neon connection string in .env as DATABASE_URL, then:
npx prisma db push
npm run db:seed
```

## 4. Deploy on Vercel

1. On vercel.com: **Add New → Project → Import Git Repository** and select
   `blood-donation-management-system`.
2. Framework Preset: **Next.js** (auto-detected). Root Directory: `./`
3. **Environment Variables**: add `DATABASE_URL` = your Neon/Vercel Postgres
   connection string.
4. Click **Deploy**. You get a live link like
   `https://blood-donation-management-system.vercel.app`.

After that, every `git push` to GitHub makes Vercel redeploy automatically.

## Project structure

```
prisma/schema.prisma     Database models (User, Donor, Appointment, BloodStock, HospitalRequest)
prisma/seed.ts           Sample data
src/app/                 Frontend pages (dashboard, donors, appointments, requests, users, architecture, login)
src/app/api/             Backend API routes (auth/login, donors, appointments, stock, requests, users, dashboard)
src/lib/prisma.ts        Prisma client
API_PLAN.md              API planning notes
```
