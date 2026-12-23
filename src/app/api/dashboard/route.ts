export const dynamic = "force-dynamic";
import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { verifyIdentity, unauthorized, dbUnavailable, ensureStockRows } from "@/lib/auth";

// Stock levels are general (all roles). Stats are scoped: DONOR sees their
// own profile + own active appointments; HOSPITAL sees their own open
// requests; ADMIN/STAFF see system-wide totals.
export async function GET(req: Request) {
  try {
    const id = await verifyIdentity(req);
    if (!id) return unauthorized();
    const stock = await ensureStockRows();
    let stats: any; let profile: any = null; let monthly: any = null;
    if (id.role === "DONOR") {
      profile = await prisma.donor.findUnique({ where: { email: id.email } });
      const appointments = profile
        ? await prisma.appointment.count({ where: { donorId: profile.id, status: { in: ["PENDING", "CONFIRMED"] } } })
        : 0;
      stats = { donors: profile ? 1 : 0, appointments, requests: 0, users: 1 };
    } else if (id.role === "HOSPITAL") {
      const requests = await prisma.hospitalRequest.count({
        where: { requestedById: id.userId, status: { in: ["PENDING", "APPROVED"] } },
      });
      stats = { donors: 0, appointments: 0, requests, users: 1 };
    } else {
      const [donors, appointments, requests, users] = await Promise.all([
        prisma.donor.count(),
        prisma.appointment.count({ where: { status: { in: ["PENDING", "CONFIRMED"] } } }),
        prisma.hospitalRequest.count({ where: { status: { in: ["PENDING", "APPROVED"] } } }),
        prisma.user.count(),
      ]);
      stats = { donors, appointments, requests, users };
      const now = new Date();
      const start = new Date(now.getFullYear(), now.getMonth(), 1);
      const end = new Date(now.getFullYear(), now.getMonth() + 1, 1);
      const [newDonors, monthAppointments, completedDonations, fulfilledRequests] = await Promise.all([
        prisma.donor.count({ where: { createdAt: { gte: start, lt: end } } }),
        prisma.appointment.count({ where: { date: { gte: start, lt: end } } }),
        prisma.appointment.count({ where: { date: { gte: start, lt: end }, status: "COMPLETED" } }),
        prisma.hospitalRequest.count({ where: { createdAt: { gte: start, lt: end }, status: "FULFILLED" } }),
      ]);
      monthly = { newDonors, appointments: monthAppointments, completedDonations, fulfilledRequests,
        stockTotal: stock.reduce((sum: number, x: any) => sum + x.units, 0) };
    }
    return NextResponse.json({ stock, stats, profile, monthly });
  } catch {
    return dbUnavailable();
  }
}
