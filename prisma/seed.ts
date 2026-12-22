import { PrismaClient, Role } from "@prisma/client";

const prisma = new PrismaClient();

// SAMPLE data (tusaale) — delete/replace with real records after setup.
// Demo password for every seeded user: demo123 (demo only, not secure).
async function main() {
  const users: { name: string; email: string; role: Role; phone: string }[] = [
    { name: "Admin Tusaale", email: "admin@demo.so", role: "ADMIN", phone: "0610000001" },
    { name: "Staff Tusaale", email: "staff@demo.so", role: "STAFF", phone: "0610000002" },
    { name: "Hospital Tusaale", email: "hospital@demo.so", role: "HOSPITAL", phone: "0610000003" },
    { name: "Donor Tusaale", email: "donor@demo.so", role: "DONOR", phone: "0610000004" },
  ];
  for (const u of users) {
    await prisma.user.upsert({
      where: { email: u.email },
      update: {},
      create: { ...u, passwordHash: "demo123" },
    });
  }

  const stock: [string, number][] = [["A+",24],["A-",6],["B+",18],["B-",3],["AB+",9],["AB-",2],["O+",32],["O-",5]];
  for (const [bloodType, units] of stock) {
    await prisma.bloodStock.upsert({ where: { bloodType }, update: { units }, create: { bloodType, units } });
  }

  const donor = await prisma.donor.upsert({
    where: { email: "axmed@demo.so" },
    update: {},
    create: { fullName: "Axmed Cali (tusaale)", bloodType: "O+", phone: "0611111111", email: "axmed@demo.so", city: "Hargeysa" },
  });
  await prisma.donor.upsert({
    where: { email: "faadumo@demo.so" },
    update: {},
    create: { fullName: "Faadumo Yuusuf (tusaale)", bloodType: "A+", phone: "0612222222", email: "faadumo@demo.so", city: "Hargeysa" },
  });

  const existing = await prisma.appointment.count();
  if (existing === 0) {
    await prisma.appointment.create({
      data: { donorId: donor.id, date: new Date("2026-12-28"), time: "09:00", status: "CONFIRMED", notes: "Ballan tusaale" },
    });
    await prisma.hospitalRequest.create({
      data: { hospitalName: "Isbitaalka Guud (tusaale)", bloodType: "O+", units: 4, urgency: "HIGH", status: "PENDING" },
    });
  }
  console.log("Seed complete: sample users, donors, stock, appointment, request.");
}

main().finally(() => prisma.$disconnect());
