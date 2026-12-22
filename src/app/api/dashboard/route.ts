export const dynamic = "force-dynamic";
import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { sample } from "@/lib/sample";

export async function GET() {
  try {
    const [stock, donors, appointments, requests, users] = await Promise.all([
      prisma.bloodStock.findMany({ orderBy: { bloodType: "asc" } }),
      prisma.donor.count(),
      prisma.appointment.count({ where: { status: { in: ["PENDING", "CONFIRMED"] } } }),
      prisma.hospitalRequest.count({ where: { status: { in: ["PENDING", "APPROVED"] } } }),
      prisma.user.count(),
    ]);
    if (stock.length === 0) throw new Error("empty");
    return NextResponse.json({ stock, stats: { donors, appointments, requests, users }, source: "database" });
  } catch {
    return NextResponse.json({
      stock: sample.stock,
      stats: { donors: sample.donors.length, appointments: sample.appointments.length, requests: sample.requests.length, users: sample.users.length },
      source: "sample",
    });
  }
}
