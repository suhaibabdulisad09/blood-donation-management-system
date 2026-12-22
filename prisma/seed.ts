import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

// Initializes the 8 blood-stock rows at 0 units. No users or other data
// are created: the first account registered in the app becomes the ADMIN.
async function main() {
  for (const bloodType of ["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-"]) {
    await prisma.bloodStock.upsert({
      where: { bloodType },
      update: {},
      create: { bloodType, units: 0 },
    });
  }
  console.log("Blood stock rows initialized (0 units each).");
}

main().finally(() => prisma.$disconnect());
