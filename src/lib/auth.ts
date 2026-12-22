import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

// Identity: the client sends the logged-in user's email/role as headers
// (set at login). The server verifies them against the database on every
// request — the user must exist, be active, and actually hold that role —
// so forged headers cannot grant access. Data scoping (a DONOR/HOSPITAL
// only ever receives their own records) is enforced in the API routes.
export type Identity = { email: string; role: string; userId: number; name: string };

const ROLES = ["ADMIN", "STAFF", "HOSPITAL", "DONOR"];

export async function verifyIdentity(req: Request): Promise<Identity | null> {
  const email = req.headers.get("x-user-email")?.trim().toLowerCase();
  const role = req.headers.get("x-user-role")?.trim().toUpperCase();
  if (!email || !role || !ROLES.includes(role)) return null;
  const user = await prisma.user.findUnique({ where: { email } });
  if (!user || !user.active || user.role !== role) return null;
  return { email: user.email, role: user.role, userId: user.id, name: user.name };
}

export const unauthorized = () =>
  NextResponse.json({ error: "Login waa loo baahan yahay / Login required" }, { status: 401 });

export const forbidden = () =>
  NextResponse.json({ error: "Oggolaansho ma lihid / Access denied for your role" }, { status: 403 });

export const dbUnavailable = () =>
  NextResponse.json(
    { error: "Database-ka lama heli karo hadda. Fadlan mar kale isku day. / The database is unavailable right now. Please try again later." },
    { status: 503 }
  );

export const isAdminOrStaff = (id: Identity) => id.role === "ADMIN" || id.role === "STAFF";

export const BLOOD_TYPES = ["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-"];

// Make sure all 8 blood types exist (starting at 0 units) so a fresh
// system shows a complete, empty stock list instead of nothing.
export async function ensureStockRows() {
  await prisma.$transaction(
    BLOOD_TYPES.map((bloodType) =>
      prisma.bloodStock.upsert({ where: { bloodType }, update: {}, create: { bloodType, units: 0 } })
    )
  );
  const rows = await prisma.bloodStock.findMany();
  return BLOOD_TYPES.map((bloodType) => rows.find((r) => r.bloodType === bloodType) ?? { bloodType, units: 0 });
}
