export const dynamic = "force-dynamic";
import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { sample } from "@/lib/sample";
import { getIdentity, unauthorized, forbidden } from "@/lib/auth";

// Users management is ADMIN only.
function adminOnly(req: Request) {
  const id = getIdentity(req);
  if (!id) return { error: unauthorized() };
  if (id.role !== "ADMIN") return { error: forbidden() };
  return { id };
}

export async function GET(req: Request) {
  const gate = adminOnly(req);
  if (gate.error) return gate.error;
  try {
    const users = await prisma.user.findMany({ orderBy: { id: "asc" }, select: { id: true, name: true, email: true, role: true, phone: true, active: true } });
    if (users.length === 0) throw new Error("empty");
    return NextResponse.json({ users, source: "database" });
  } catch {
    return NextResponse.json({ users: sample.users, source: "sample" });
  }
}

export async function POST(req: Request) {
  const gate = adminOnly(req);
  if (gate.error) return gate.error;
  const body = await req.json().catch(() => ({}));
  if (!body.name || !body.email || !body.role) return NextResponse.json({ error: "Magac, email iyo role waa loo baahan yahay" }, { status: 400 });
  try {
    const user = await prisma.user.create({
      data: { name: body.name, email: body.email, role: body.role, phone: body.phone || null, passwordHash: "demo123" },
      select: { id: true, name: true, email: true, role: true, phone: true, active: true },
    });
    // A new DONOR user gets their own donor record (same email) so their
    // scoped views (profile + appointments) work immediately.
    if (body.role === "DONOR") {
      await prisma.donor.upsert({
        where: { email: body.email },
        update: { userId: user.id },
        create: { fullName: body.name, bloodType: body.bloodType || "O+", phone: body.phone || "", email: body.email, userId: user.id },
      });
    }
    return NextResponse.json({ user }, { status: 201 });
  } catch {
    const user = { id: sample.nextId++, name: body.name, email: body.email, role: body.role, phone: body.phone || "", active: true };
    sample.users.push(user);
    if (body.role === "DONOR" && !sample.donors.some((d: any) => d.email === body.email)) {
      sample.donors.unshift({ id: sample.nextId++, fullName: body.name, bloodType: body.bloodType || "O+", phone: body.phone || "", email: body.email, city: "", lastDonation: null });
    }
    return NextResponse.json({ user, demo: true }, { status: 201 });
  }
}

// Update role/name or activate/deactivate: { id, role?, active?, name? }
export async function PATCH(req: Request) {
  const gate = adminOnly(req);
  if (gate.error) return gate.error;
  const { id, role, active, name } = await req.json().catch(() => ({}));
  try {
    await prisma.user.update({ where: { id: Number(id) }, data: { ...(role ? { role } : {}), ...(typeof active === "boolean" ? { active } : {}), ...(name ? { name } : {}) } });
  } catch {
    const u = sample.users.find((x: any) => x.id === Number(id));
    if (u) { if (role) u.role = role; if (typeof active === "boolean") u.active = active; if (name) u.name = name; }
  }
  return NextResponse.json({ ok: true });
}
