export const dynamic = "force-dynamic";
import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { sample } from "@/lib/sample";
import { getIdentity, unauthorized, forbidden, isAdminOrStaff } from "@/lib/auth";

// Scoped: ADMIN/STAFF see all appointments; DONOR sees only their own
// (donor record matched by login email); HOSPITAL has no access.
export async function GET(req: Request) {
  const id = getIdentity(req);
  if (!id) return unauthorized();
  if (id.role === "HOSPITAL") return forbidden();
  const ownOnly = id.role === "DONOR";
  try {
    const rows = await prisma.appointment.findMany({
      where: ownOnly ? { donor: { email: id.email } } : undefined,
      include: { donor: true }, orderBy: { date: "asc" },
    });
    if (!ownOnly && rows.length === 0) throw new Error("empty");
    return NextResponse.json({
      appointments: rows.map((a) => ({ id: a.id, donorId: a.donorId, donorName: a.donor.fullName, date: a.date.toISOString().slice(0, 10), time: a.time, status: a.status, notes: a.notes ?? "" })),
      source: "database",
    });
  } catch {
    const own = sample.donors.find((d: any) => d.email === id.email);
    const list = ownOnly ? sample.appointments.filter((a: any) => own && a.donorId === own.id) : sample.appointments;
    return NextResponse.json({ appointments: list, source: "sample" });
  }
}

export async function POST(req: Request) {
  const id = getIdentity(req);
  if (!id) return unauthorized();
  if (id.role === "HOSPITAL") return forbidden();
  const body = await req.json().catch(() => ({}));
  if (!body.date || !body.time || (id.role !== "DONOR" && !body.donorId))
    return NextResponse.json({ error: "Donor, taariikh iyo waqti waa loo baahan yahay" }, { status: 400 });
  try {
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
    return NextResponse.json({ appointment: { id: a.id, donorName: a.donor.fullName, date: body.date, time: a.time, status: a.status } }, { status: 201 });
  } catch {
    const own = sample.donors.find((d: any) => d.email === id.email);
    const donor = id.role === "DONOR" ? own : sample.donors.find((d: any) => d.id === Number(body.donorId));
    if (!donor) return NextResponse.json({ error: "Donor lama helin" }, { status: 404 });
    const appointment = { id: sample.nextId++, donorId: donor.id, donorName: donor.fullName, date: body.date, time: body.time, status: "PENDING", notes: body.notes || "" };
    sample.appointments.unshift(appointment);
    return NextResponse.json({ appointment, demo: true }, { status: 201 });
  }
}

// Status changes: ADMIN/STAFF any; DONOR may only cancel their own appointment.
export async function PATCH(req: Request) {
  const idn = getIdentity(req);
  if (!idn) return unauthorized();
  if (idn.role === "HOSPITAL") return forbidden();
  const { id, status } = await req.json().catch(() => ({}));
  if (idn.role === "DONOR" && status !== "CANCELLED") return forbidden();
  try {
    if (idn.role === "DONOR") {
      const appt = await prisma.appointment.findUnique({ where: { id: Number(id) }, include: { donor: true } });
      if (!appt || appt.donor.email !== idn.email) return forbidden();
    }
    await prisma.appointment.update({ where: { id: Number(id) }, data: { status } });
  } catch {
    const own = sample.donors.find((d: any) => d.email === idn.email);
    const a = sample.appointments.find((x: any) => x.id === Number(id));
    if (a && (isAdminOrStaff(idn) || (own && a.donorId === own.id))) a.status = status;
    else if (a) return forbidden();
  }
  return NextResponse.json({ ok: true });
}
