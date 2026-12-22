export const dynamic = "force-dynamic";
import { NextResponse } from "next/server";
import { PrismaClient, Role } from "@prisma/client";
import { prisma } from "@/lib/prisma";

// Visit /api/seed once after deploy to load sample data and link ownership:
// donor@demo.so -> own donor record + appointment;
// hospital@demo.so -> own hospital request. Idempotent (safe to re-run).

async function seed(prisma: PrismaClient) {
  const users: { name: string; email: string; role: Role; phone: string }[] = [
    { name: "Admin Tusaale", email: "admin@demo.so", role: "ADMIN", phone: "0610000001" },
    { name: "Staff Tusaale", email: "staff@demo.so", role: "STAFF", phone: "0610000002" },
    { name: "Hospital Tusaale", email: "hospital@demo.so", role: "HOSPITAL", phone: "0610000003" },
    { name: "Donor Tusaale", email: "donor@demo.so", role: "DONOR", phone: "0610000004" },
  ];
  const byEmail: Record<string, any> = {};
  for (const u of users) {
    byEmail[u.email] = await prisma.user.upsert({
      where: { email: u.email },
      update: { name: u.name, role: u.role, phone: u.phone, active: true },
      create: { ...u, passwordHash: "demo123" },
    });
  }

  const stock: [string, number][] = [["A+",24],["A-",6],["B+",18],["B-",3],["AB+",9],["AB-",2],["O+",32],["O-",5]];
  for (const [bloodType, units] of stock) {
    await prisma.bloodStock.upsert({ where: { bloodType }, update: {}, create: { bloodType, units } });
  }

  const axmed = await prisma.donor.upsert({
    where: { email: "axmed@demo.so" },
    update: {},
    create: { fullName: "Axmed Cali (tusaale)", bloodType: "O+", phone: "0611111111", email: "axmed@demo.so", city: "Hargeysa" },
  });
  await prisma.donor.upsert({
    where: { email: "faadumo@demo.so" },
    update: {},
    create: { fullName: "Faadumo Yuusuf (tusaale)", bloodType: "A+", phone: "0612222222", email: "faadumo@demo.so", city: "Hargeysa" },
  });
  // Donor record owned by the donor@demo.so login (same email + userId link),
  // so the DONOR role sees their own profile and appointments only.
  const ownDonor = await prisma.donor.upsert({
    where: { email: "donor@demo.so" },
    update: { userId: byEmail["donor@demo.so"].id },
    create: { fullName: "Donor Tusaale", bloodType: "O+", phone: "0610000004", email: "donor@demo.so", city: "Hargeysa", userId: byEmail["donor@demo.so"].id },
  });

  if ((await prisma.appointment.count({ where: { donorId: axmed.id } })) === 0) {
    await prisma.appointment.create({
      data: { donorId: axmed.id, date: new Date("2026-12-28"), time: "09:00", status: "CONFIRMED", notes: "Ballan tusaale" },
    });
  }
  if ((await prisma.appointment.count({ where: { donorId: ownDonor.id } })) === 0) {
    await prisma.appointment.create({
      data: { donorId: ownDonor.id, date: new Date("2026-12-30"), time: "09:30", status: "CONFIRMED", notes: "Ballankaaga tusaale" },
    });
  }

  // Request owned by hospital@demo.so (requestedBy link) + one belonging to
  // another hospital, to demonstrate per-hospital scoping. Existing rows are
  // re-linked so re-seeding an old database fixes ownership.
  const hospitalUser = byEmail["hospital@demo.so"];
  const ownReq = await prisma.hospitalRequest.findFirst({ where: { hospitalName: "Isbitaalka Guud (tusaale)" } });
  if (ownReq) {
    await prisma.hospitalRequest.update({ where: { id: ownReq.id }, data: { requestedById: hospitalUser.id } });
  } else {
    await prisma.hospitalRequest.create({
      data: { hospitalName: "Isbitaalka Guud (tusaale)", bloodType: "O+", units: 4, urgency: "HIGH", status: "PENDING", requestedById: hospitalUser.id },
    });
  }
  const otherReq = await prisma.hospitalRequest.findFirst({ where: { hospitalName: "Isbitaalka Carruurta (tusaale)" } });
  if (!otherReq) {
    await prisma.hospitalRequest.create({
      data: { hospitalName: "Isbitaalka Carruurta (tusaale)", bloodType: "A+", units: 2, urgency: "NORMAL", status: "APPROVED" },
    });
  }
}

export async function GET() {
  try {
    await seed(prisma as unknown as PrismaClient);
    return NextResponse.json({ ok: true, message: "Seed complete" });
  } catch (e: any) {
    return NextResponse.json({ ok: false, error: String(e?.message ?? e) }, { status: 500 });
  }
}
