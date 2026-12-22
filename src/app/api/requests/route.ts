export const dynamic = "force-dynamic";
import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { sample } from "@/lib/sample";
import { getIdentity, unauthorized, forbidden, isAdminOrStaff } from "@/lib/auth";

// Scoped: ADMIN/STAFF see all hospital requests; HOSPITAL sees only requests
// they created (requestedBy = their user, matched by login email);
// DONOR has no access.
export async function GET(req: Request) {
  const id = getIdentity(req);
  if (!id) return unauthorized();
  if (id.role === "DONOR") return forbidden();
  const ownOnly = id.role === "HOSPITAL";
  try {
    const rows = await prisma.hospitalRequest.findMany({
      where: ownOnly ? { requestedBy: { email: id.email } } : undefined,
      orderBy: { createdAt: "desc" },
    });
    if (!ownOnly && rows.length === 0) throw new Error("empty");
    return NextResponse.json({
      requests: rows.map((r) => ({ id: r.id, hospitalName: r.hospitalName, bloodType: r.bloodType, units: r.units, urgency: r.urgency, status: r.status, createdAt: r.createdAt.toISOString().slice(0, 10) })),
      source: "database",
    });
  } catch {
    const list = ownOnly ? sample.requests.filter((r: any) => r.requestedByEmail === id.email) : sample.requests;
    return NextResponse.json({ requests: list, source: "sample" });
  }
}

export async function POST(req: Request) {
  const id = getIdentity(req);
  if (!id) return unauthorized();
  if (id.role === "DONOR") return forbidden();
  const body = await req.json().catch(() => ({}));
  if (!body.bloodType || !body.units || (id.role !== "HOSPITAL" && !body.hospitalName))
    return NextResponse.json({ error: "Isbitaal, blood type iyo units waa loo baahan yahay" }, { status: 400 });
  try {
    // Tag the request to the logged-in hospital user so only they (and
    // admin/staff) can see it afterwards.
    const me = id.role === "HOSPITAL" ? await prisma.user.findUnique({ where: { email: id.email } }) : null;
    const r = await prisma.hospitalRequest.create({
      data: {
        hospitalName: body.hospitalName || me?.name || "Hospital",
        bloodType: body.bloodType, units: Number(body.units), urgency: body.urgency || "NORMAL",
        requestedById: me?.id ?? null,
      },
    });
    return NextResponse.json({ request: r }, { status: 201 });
  } catch {
    const request = { id: sample.nextId++, hospitalName: body.hospitalName || "Hospital Tusaale", bloodType: body.bloodType, units: Number(body.units), urgency: body.urgency || "NORMAL", status: "PENDING", createdAt: new Date().toISOString().slice(0, 10), requestedByEmail: id.role === "HOSPITAL" ? id.email : "" };
    sample.requests.unshift(request);
    return NextResponse.json({ request, demo: true }, { status: 201 });
  }
}

// Change status (ADMIN/STAFF only); when FULFILLED, deduct units from stock.
export async function PATCH(req: Request) {
  const idn = getIdentity(req);
  if (!idn) return unauthorized();
  if (!isAdminOrStaff(idn)) return forbidden();
  const { id, status } = await req.json().catch(() => ({}));
  try {
    const existing = await prisma.hospitalRequest.findUnique({ where: { id: Number(id) } });
    if (!existing) throw new Error("missing");
    await prisma.$transaction(async (tx) => {
      await tx.hospitalRequest.update({ where: { id: Number(id) }, data: { status } });
      if (status === "FULFILLED" && existing.status !== "FULFILLED") {
        const stock = await tx.bloodStock.findUnique({ where: { bloodType: existing.bloodType } });
        await tx.bloodStock.update({
          where: { bloodType: existing.bloodType },
          data: { units: Math.max(0, (stock?.units ?? 0) - existing.units) },
        });
      }
    });
  } catch {
    const r = sample.requests.find((x: any) => x.id === Number(id));
    if (r) {
      if (status === "FULFILLED" && r.status !== "FULFILLED") {
        const stock = sample.stock.find((s: any) => s.bloodType === r.bloodType);
        if (stock) stock.units = Math.max(0, stock.units - r.units);
      }
      r.status = status;
    }
  }
  return NextResponse.json({ ok: true });
}
