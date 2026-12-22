export const dynamic = "force-dynamic";
import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { sample } from "@/lib/sample";

export async function GET() {
  try {
    const rows = await prisma.appointment.findMany({ include: { donor: true }, orderBy: { date: "asc" } });
    if (rows.length === 0) throw new Error("empty");
    return NextResponse.json({
      appointments: rows.map((a) => ({ id: a.id, donorId: a.donorId, donorName: a.donor.fullName, date: a.date.toISOString().slice(0, 10), time: a.time, status: a.status, notes: a.notes ?? "" })),
      source: "database",
    });
  } catch {
    return NextResponse.json({ appointments: sample.appointments, source: "sample" });
  }
}

export async function POST(req: Request) {
  const body = await req.json().catch(() => ({}));
  if (!body.donorId || !body.date || !body.time)
    return NextResponse.json({ error: "Donor, taariikh iyo waqti waa loo baahan yahay" }, { status: 400 });
  try {
    const a = await prisma.appointment.create({
      data: { donorId: Number(body.donorId), date: new Date(body.date), time: body.time, notes: body.notes || null },
      include: { donor: true },
    });
    return NextResponse.json({ appointment: { id: a.id, donorName: a.donor.fullName, date: body.date, time: a.time, status: a.status } }, { status: 201 });
  } catch {
    const donor = sample.donors.find((d: any) => d.id === Number(body.donorId));
    const appointment = { id: sample.nextId++, donorId: Number(body.donorId), donorName: donor?.fullName ?? "Donor", date: body.date, time: body.time, status: "PENDING", notes: body.notes || "" };
    sample.appointments.unshift(appointment);
    return NextResponse.json({ appointment, demo: true }, { status: 201 });
  }
}

export async function PATCH(req: Request) {
  const { id, status } = await req.json().catch(() => ({}));
  try {
    await prisma.appointment.update({ where: { id: Number(id) }, data: { status } });
  } catch {
    const a = sample.appointments.find((x: any) => x.id === Number(id));
    if (a) a.status = status;
  }
  return NextResponse.json({ ok: true });
}
