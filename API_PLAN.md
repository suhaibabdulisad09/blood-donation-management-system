# API Reference — Blood Donation Management System

Backend = Next.js API Routes. Database = PostgreSQL via Prisma.
Authenticated requests send the logged-in user's `x-user-email` and
`x-user-role` headers; the server verifies them against the database and
scopes data per role (donors/hospitals only receive their own records).

| Method | Endpoint | Purpose |
|---|---|---|
| GET | /api/auth/register | Whether first-time setup is required (no users yet) |
| POST | /api/auth/register | Register; first account becomes ADMIN, later accounts are DONOR |
| POST | /api/auth/login | Sign in (scrypt-hashed passwords) |
| POST | /api/auth/reset | Request a password reset link (never changes the password directly) |
| GET | /api/dashboard | Stock levels + role-scoped counts |
| GET | /api/donors?q= | List/search donors (scoped) |
| POST | /api/donors | Register donor (admin/staff) |
| DELETE | /api/donors?id= | Delete donor (admin/staff) |
| GET | /api/appointments | List appointments (scoped) |
| POST | /api/appointments | Book appointment |
| PATCH | /api/appointments | Change status (donor may cancel own) |
| GET | /api/stock | Blood stock by type |
| PATCH | /api/stock | Adjust stock { bloodType, delta } (admin/staff) |
| GET | /api/requests | List hospital requests (scoped) |
| POST | /api/requests | Submit hospital request |
| PATCH | /api/requests | Change status; FULFILLED deducts stock (admin/staff) |
| GET | /api/users | List users (admin) |
| POST | /api/users | Create user with initial password (admin) |
| PATCH | /api/users | Change role / activate / deactivate (admin) |
| GET/PATCH | /api/profile | Own profile; password change requires current password |

Roles: ADMIN (everything), STAFF (donors/appointments/stock/requests),
HOSPITAL (own requests), DONOR (own profile/appointments).
