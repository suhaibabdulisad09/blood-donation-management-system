export const dynamic = "force-dynamic";
import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { hashPassword } from "@/lib/password";
import { verifyIdentity, unauthorized, forbidden, dbUnavailable, BLOOD_TYPES } from "@/lib/auth";

// Users management is ADMIN only. The admin sets each new user's initial
// password; the user can change it later on their Profile page.
async function adminOnly(req: Request) {
  const id = await verifyIdentity(req);
  if (!id) return { error: unauthorized() };
  if (id.role !== "ADMIN") return { error: forbidden() };
  return { id };
}

export async function GET(req: Request) {
  try {
    const gate = await adminOnly(req);
    if (gate.error) return gate.error;
    const users = await prisma.user.findMany({ orderBy: { id: "asc" }, select: { id: true, name: true, email: true, role: true, phone: true, active: true } });
    return NextResponse.json({ users });
  } catch {
    return dbUnavailable();
  }
}

export async function POST(req: Request) {
  try {
    const gate = await adminOnly(req);
    if (gate.error) return gate.error;
    const body = await req.json().catch(() => ({}));
    const email = String(body.email ?? "").trim().toLowerCase();
    const password = String(body.password ?? "");
    if (!body.name || !email || !["ADMIN", "STAFF", "HOSPITAL", "DONOR"].includes(body.role))
      return NextResponse.json({ error: "Magac, email iyo role sax ah waa loo baahan yahay / Name, email and a valid role are required" }, { status: 400 });
    if (password.length < 8)
      return NextResponse.json({ error: "Initial password must be at least 8 characters / Password-ka bilowga ah waa inuu ugu yaraan 8 xaraf yahay" }, { status: 400 });
    const user = await prisma.user.create({
      data: { name: body.name, email, role: body.role, phone: body.phone || null, passwordHash: hashPassword(password) },
      select: { id: true, name: true, email: true, role: true, phone: true, active: true },
    });
    // A new DONOR user gets their own donor record (same email) so their
    // scoped views (profile + appointments) work immediately.
    if (body.role === "DONOR") {
      await prisma.donor.upsert({
        where: { email },
        update: { userId: user.id },
        create: { fullName: body.name, bloodType: BLOOD_TYPES.includes(body.bloodType) ? body.bloodType : "O+", phone: body.phone || "", email, userId: user.id },
      });
    }
    return NextResponse.json({ user }, { status: 201 });
  } catch (e: any) {
    if (e?.code === "P2002")
      return NextResponse.json({ error: "A user with that email already exists / User email-kaas leh horay ayuu u jiray" }, { status: 409 });
    return dbUnavailable();
  }
}

// Update role/name or activate/deactivate: { id, role?, active?, name? }
export async function PATCH(req: Request) {
  try {
    const gate = await adminOnly(req);
    if (gate.error) return gate.error;
    const { id, role, active, name } = await req.json().catch(() => ({}));
    if (role && !["ADMIN", "STAFF", "HOSPITAL", "DONOR"].includes(role))
      return NextResponse.json({ error: "Invalid role" }, { status: 400 });
    await prisma.user.update({ where: { id: Number(id) }, data: { ...(role ? { role } : {}), ...(typeof active === "boolean" ? { active } : {}), ...(name ? { name } : {}) } });
    return NextResponse.json({ ok: true });
  } catch (e: any) {
    if (e?.code === "P2025") return NextResponse.json({ error: "User not found" }, { status: 404 });
    return dbUnavailable();
  }
}
