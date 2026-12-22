import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function GET() {
  const users = [
    { name: "Admin Tusaale", email: "admin@demo.so", role: "ADMIN" as const, phone: "0610000001" },
    { name: "Staff Tusaale", email: "staff@demo.so", role: "STAFF" as const, phone: "0610000002" },
    { name: "Hospital Tusaale", email: "hospital@demo.so", role: "HOSPITAL" as const, phone: "0610000003" },
    { name: "Donor Tusaale", email: "donor@demo.so", role: "DONOR" as const, phone: "0610000004" },
  ];
  for (const u of users) await prisma.user.upsert({ where: { email: u.email }, update: {}, create: { ...u, passwordHash: "demo123" } });
  const stock: [string, number][] = [["A+",24],["A-",6],["B+",18],["B-",3],["AB+",9],["AB-",2],["O+",32],["O-",5]];
  for (const [bloodType, units] of stock) await prisma.bloodStock.upsert({ where: { bloodType }, update: {}, create: { bloodType, units } });
  const donor = await prisma.donor.upsert({ where: { email: "axmed@demo.so" }, update: {}, create: { fullName: "Axmed Cali (tusaale)", bloodType: "O+", phone: "0611111111", email: "axmed@demo.so", city: "Hargeysa" } });
  await prisma.donor.upsert({ where: { email: "faadumo@demo.so" }, update: {}, create: { fullName: "Faadumo Yuusuf (tusaale)", bloodType: "A+", phone: "0612222222", email: "faadumo@demo.so", city: "Hargeysa" } });
  if ((await prisma.appointment.count()) === 0) {
    await prisma.appointment.create({ data: { donorId: donor.id, date: new Date("2026-12-28"), time: "09:00", status: "CONFIRMED", notes: "Ballan tusaale" } });
    await prisma.hospitalRequest.create({ data: { hospitalName: "Isbitaalka Guud (tusaale)", bloodType: "O+", units: 4, urgency: "HIGH", status: "PENDING" } });
  }
  return NextResponse.json({ ok: true, message: "Seed complete" });
}
