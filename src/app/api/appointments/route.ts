export const dynamic = "force-dynamic";
import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { verifyIdentity, unauthorized, forbidden, dbUnavailable, isAdminOrStaff } from "@/lib/auth";
import { sendEmail } from "@/lib/email";

// Scoped: ADMIN/STAFF see all appointments; DONOR sees only their own
// (donor record matched by login email); HOSPITAL has no access.
export async function GET(req: Request) {
  try {
    const id = await verifyIdentity(req);
    if (!id) return unauthorized();
    if (id.role === "HOSPITAL") return forbidden();
    const rows = await prisma.appointment.findMany({
      where: id.role === "DONOR" ? { donor: { email: id.email } } : undefined,
      include: { donor: true }, orderBy: { date: "asc" },
    });
    return NextResponse.json({
      appointments: rows.map((a) => ({ id: a.id, donorId: a.donorId, donorName: a.donor.fullName, date: a.date.toISOString().slice(0, 10), time: a.time, status: a.status, notes: a.notes ?? "" })),
    });
  } catch {
    return dbUnavailable();
  }
}

export async function POST(req: Request) {
  try {
    const id = await verifyIdentity(req);
    if (!id) return unauthorized();
    if (id.role === "HOSPITAL") return forbidden();
    const body = await req.json().catch(() => ({}));
    if (!body.date || !body.time || (id.role !== "DONOR" && !body.donorId))
      return NextResponse.json({ error: "Donor, taariikh iyo waqti waa loo baahan yahay / Donor, date and time are required" }, { status: 400 });
    // A DONOR can only book for their own donor record, whatever donorId was sent.
    let donorId = Number(body.donorId);
    if (id.role === "DONOR") {
      const own = await prisma.donor.findUnique({ where: { email: id.email } });
      if (!own) return NextResponse.json({ error: "Donor record-kaaga lama helin / Your donor record was not found" }, { status: 404 });
      donorId = own.id;
    }
    const a = await prisma.appointment.create({
      data: { donorId, date: new Date(body.date), time: body.time, notes: body.notes || null },
      include: { donor: true },
    });
    // Fire-and-forget confirmation email to the donor; never break the API.
    if (a.donor.email) {
      sendEmail(a.donor.email,
        "Appointment booked / Ballanta waa la qabsaday",
        `<p>Hello ${a.donor.fullName},</p><p>Your blood donation appointment is booked for <b>${body.date}</b> at <b>${a.time}</b>.</p><p>Ballantaada dhiig-bixinta waa la qabsaday: <b>${body.date}</b>, <b>${a.time}</b>. Mahadsanid!</p>`
      ).catch(() => {});
    }
    return NextResponse.json({ appointment: { id: a.id, donorName: a.donor.fullName, date: body.date, time: a.time, status: a.status } }, { status: 201 });
  } catch (e: any) {
    if (e?.code === "P2003") return NextResponse.json({ error: "Donor not found" }, { status: 404 });
    return dbUnavailable();
  }
}

// Status changes: ADMIN/STAFF any; DONOR may only cancel their own appointment.
export async function PATCH(req: Request) {
  try {
    const idn = await verifyIdentity(req);
    if (!idn) return unauthorized();
    if (idn.role === "HOSPITAL") return forbidden();
    const { id, status } = await req.json().catch(() => ({}));
    if (!["PENDING", "CONFIRMED", "COMPLETED", "CANCELLED"].includes(status))
      return NextResponse.json({ error: "Invalid status" }, { status: 400 });
    if (idn.role === "DONOR" && status !== "CANCELLED") return forbidden();
    const appt = await prisma.appointment.findUnique({ where: { id: Number(id) }, include: { donor: true } });
    if (!appt) return NextResponse.json({ error: "Appointment not found" }, { status: 404 });
    if (idn.role === "DONOR" && appt.donor.email !== idn.email) return forbidden();
    await prisma.appointment.update({ where: { id: appt.id }, data: { status } });
    return NextResponse.json({ ok: true });
  } catch {
    return dbUnavailable();
  }
}
