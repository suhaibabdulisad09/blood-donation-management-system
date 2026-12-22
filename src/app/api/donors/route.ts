export const dynamic = "force-dynamic";
import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { verifyIdentity, unauthorized, forbidden, dbUnavailable, isAdminOrStaff, BLOOD_TYPES } from "@/lib/auth";

// Scoped: ADMIN/STAFF see all donors; DONOR sees only their own record
// (matched by login email); HOSPITAL cannot see the donors list.
export async function GET(req: Request) {
  try {
    const id = await verifyIdentity(req);
    if (!id) return unauthorized();
    if (id.role === "HOSPITAL") return forbidden();
    const q = new URL(req.url).searchParams.get("q")?.toLowerCase() ?? "";
    const donors = await prisma.donor.findMany({
      where: id.role === "DONOR" ? { email: id.email } : undefined,
      orderBy: { createdAt: "desc" },
      include: { _count: { select: { appointments: true } } },
    });
    return NextResponse.json({
      donors: donors
        .map((d) => ({ ...d, historyCount: d._count.appointments }))
        .filter((d) => JSON.stringify(d).toLowerCase().includes(q)),
    });
  } catch {
    return dbUnavailable();
  }
}

export async function POST(req: Request) {
  try {
    const id = await verifyIdentity(req);
    if (!id) return unauthorized();
    if (!isAdminOrStaff(id)) return forbidden();
    const body = await req.json().catch(() => ({}));
    if (!body.fullName || !BLOOD_TYPES.includes(body.bloodType) || !body.phone)
      return NextResponse.json({ error: "Magac, blood type sax ah iyo telefoon waa loo baahan yahay / Name, a valid blood type and phone are required" }, { status: 400 });
    const donor = await prisma.donor.create({
      data: { fullName: body.fullName, bloodType: body.bloodType, phone: body.phone, email: body.email || null, city: body.city || null },
    });
    return NextResponse.json({ donor }, { status: 201 });
  } catch (e: any) {
    if (e?.code === "P2002")
      return NextResponse.json({ error: "A donor with that email already exists / Deeq-bixiye email-kaas leh horay ayuu u jiray" }, { status: 409 });
    return dbUnavailable();
  }
}

export async function DELETE(req: Request) {
  try {
    const idn = await verifyIdentity(req);
    if (!idn) return unauthorized();
    if (!isAdminOrStaff(idn)) return forbidden();
    const id = Number(new URL(req.url).searchParams.get("id"));
    if (!id) return NextResponse.json({ error: "id waa loo baahan yahay" }, { status: 400 });
    await prisma.donor.delete({ where: { id } });
    return NextResponse.json({ ok: true });
  } catch (e: any) {
    if (e?.code === "P2025") return NextResponse.json({ error: "Donor not found" }, { status: 404 });
    return dbUnavailable();
  }
}
