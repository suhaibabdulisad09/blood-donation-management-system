export const dynamic = "force-dynamic";
import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { verifyIdentity, unauthorized, forbidden, dbUnavailable, isAdminOrStaff, BLOOD_TYPES, ensureStockRows } from "@/lib/auth";
import { sendEmail } from "@/lib/email";

// Scoped: ADMIN/STAFF see all hospital requests; HOSPITAL sees only requests
// they created (requestedBy = their user); DONOR has no access.
export async function GET(req: Request) {
  try {
    const id = await verifyIdentity(req);
    if (!id) return unauthorized();
    if (id.role === "DONOR") return forbidden();
    const rows = await prisma.hospitalRequest.findMany({
      where: id.role === "HOSPITAL" ? { requestedById: id.userId } : undefined,
      orderBy: { createdAt: "desc" },
    });
    return NextResponse.json({
      requests: rows.map((r) => ({ id: r.id, hospitalName: r.hospitalName, bloodType: r.bloodType, units: r.units, urgency: r.urgency, status: r.status, createdAt: r.createdAt.toISOString().slice(0, 10) })),
    });
  } catch {
    return dbUnavailable();
  }
}

export async function POST(req: Request) {
  try {
    const id = await verifyIdentity(req);
    if (!id) return unauthorized();
    if (id.role === "DONOR") return forbidden();
    const body = await req.json().catch(() => ({}));
    if (!BLOOD_TYPES.includes(body.bloodType) || !Number(body.units) || Number(body.units) < 1 || (id.role !== "HOSPITAL" && !body.hospitalName))
      return NextResponse.json({ error: "Isbitaal, blood type sax ah iyo units waa loo baahan yahay / Hospital, a valid blood type and units are required" }, { status: 400 });
    // Tag the request to the logged-in hospital user so only they (and
    // admin/staff) can see it afterwards.
    const r = await prisma.hospitalRequest.create({
      data: {
        hospitalName: body.hospitalName || id.name,
        bloodType: body.bloodType, units: Number(body.units), urgency: body.urgency || "NORMAL",
        requestedById: id.role === "HOSPITAL" ? id.userId : null,
      },
    });
    // Fire-and-forget email to all ADMIN/STAFF; never break the API.
    const urgent = String(r.urgency).toUpperCase() === "URGENT";
    prisma.user.findMany({ where: { role: { in: ["ADMIN", "STAFF"] }, active: true }, select: { email: true } })
      .then((staff) => Promise.all(staff.map((u) => sendEmail(u.email,
        urgent ? `🚨 URGENT blood request: ${r.bloodType} x${r.units} / Codsi DEGDEG ah` : `New hospital blood request: ${r.bloodType} x${r.units} / Codsi cusub`,
        `<p>${urgent ? "<b>🚨 URGENT / DEGDEG:</b> " : ""}Hospital <b>${r.hospitalName}</b> requested <b>${r.units} unit(s)</b> of <b>${r.bloodType}</b> blood (urgency: ${r.urgency}).</p><p>Isbitaalka <b>${r.hospitalName}</b> wuxuu codsaday <b>${r.units} unit</b> oo dhiig <b>${r.bloodType}</b> ah (degdeg: ${r.urgency}).</p>`
      )))).catch(() => {});
    return NextResponse.json({ request: r }, { status: 201 });
  } catch {
    return dbUnavailable();
  }
}

// Change status (ADMIN/STAFF only); when FULFILLED, deduct units from stock.
export async function PATCH(req: Request) {
  try {
    const idn = await verifyIdentity(req);
    if (!idn) return unauthorized();
    if (!isAdminOrStaff(idn)) return forbidden();
    const { id, status } = await req.json().catch(() => ({}));
    if (!["PENDING", "APPROVED", "FULFILLED", "REJECTED"].includes(status))
      return NextResponse.json({ error: "Invalid status" }, { status: 400 });
    const existing = await prisma.hospitalRequest.findUnique({ where: { id: Number(id) } });
    if (!existing) return NextResponse.json({ error: "Request not found" }, { status: 404 });
    if (status === "FULFILLED" && existing.status !== "FULFILLED") await ensureStockRows();
    await prisma.$transaction(async (tx) => {
      await tx.hospitalRequest.update({ where: { id: existing.id }, data: { status } });
      if (status === "FULFILLED" && existing.status !== "FULFILLED") {
        const stock = await tx.bloodStock.findUnique({ where: { bloodType: existing.bloodType } });
        await tx.bloodStock.update({
          where: { bloodType: existing.bloodType },
          data: { units: Math.max(0, (stock?.units ?? 0) - existing.units) },
        });
      }
    });
    return NextResponse.json({ ok: true });
  } catch {
    return dbUnavailable();
  }
}
