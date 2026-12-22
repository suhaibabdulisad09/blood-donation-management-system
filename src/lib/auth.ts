// Demo identity: the client sends the logged-in user's email/role as headers
// (set at login). Filtering/scoping is enforced here on the server, so a
// DONOR or HOSPITAL user never receives other people's records from the API.
// For production, replace with real sessions (e.g. NextAuth) + password hashing.
import { NextResponse } from "next/server";

export type Identity = { email: string; role: string };

export function getIdentity(req: Request): Identity | null {
  const email = req.headers.get("x-user-email")?.trim().toLowerCase();
  const role = req.headers.get("x-user-role")?.trim().toUpperCase();
  if (!email || !role) return null;
  if (!["ADMIN", "STAFF", "HOSPITAL", "DONOR"].includes(role)) return null;
  return { email, role };
}

export const unauthorized = () =>
  NextResponse.json({ error: "Login waa loo baahan yahay / Login required" }, { status: 401 });

export const forbidden = () =>
  NextResponse.json({ error: "Oggolaansho ma lihid / Access denied for your role" }, { status: 403 });

export const isAdminOrStaff = (id: Identity) => id.role === "ADMIN" || id.role === "STAFF";
