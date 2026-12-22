# API Plan — Blood Donation Management System

Backend = Next.js API Routes. Database = PostgreSQL via Prisma.

| Method | Endpoint | Purpose |
|---|---|---|
| POST | /api/auth/login | Demo login with seeded users (demo123) |
| GET | /api/dashboard | Stock levels + counts (donors, appointments, requests, users) |
| GET | /api/donors?q= | List/search donors |
| POST | /api/donors | Register donor |
| DELETE | /api/donors?id= | Delete donor |
| GET | /api/appointments | List appointments |
| POST | /api/appointments | Book appointment |
| PATCH | /api/appointments | Change appointment status |
| GET | /api/stock | Blood stock by type |
| PATCH | /api/stock | Adjust stock { bloodType, delta } |
| GET | /api/requests | List hospital requests |
| POST | /api/requests | Submit hospital request |
| PATCH | /api/requests | Change status; FULFILLED deducts stock |
| GET | /api/users | List users/roles |
| POST | /api/users | Create user |
| PATCH | /api/users | Change role / activate / deactivate |

Roles: ADMIN (everything), STAFF (donors/appointments/stock),
HOSPITAL (requests), DONOR (register + book).

Test steps:
1. Open /login, sign in as admin@demo.so / demo123 → dashboard shows stock.
2. Register a donor → it appears in the donors table and search finds it.
3. Book an appointment for that donor → status PENDING, change to CONFIRMED.
4. Submit a hospital request for O+ → set FULFILLED → O+ stock decreases.
5. Users page: create a user, deactivate it.
