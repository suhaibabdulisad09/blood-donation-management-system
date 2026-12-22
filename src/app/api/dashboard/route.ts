export const dynamic = "force-dynamic";
import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { sample } from "@/lib/sample";
import { getIdentity, unauthorized } from "@/lib/auth";

// Stock levels are general (all roles). Stats are scoped: DONOR sees their
// own profile + own active appointments; HOSPITAL sees their own open
// requests; ADMIN/STAFF see system-wide totals.
export async function GET(req: Request) {
  const id = getIdentity(req);
  if (!id) return unauthorized();
  try {
    const stock = await prisma.bloodStock.findMany({ orderBy: { bloodType: "asc" } });
    if (stock.length === 0) throw new Error("empty");
    let stats: any; let profile: any = null;
    if (id.role === "DONOR") {
      profile = await prisma.donor.findUnique({ where: { email: id.email } });
      const appointments = profile
        ? await prisma.appointment.count({ where: { donorId: profile.id, status: { in: ["PENDING", "CONFIRMED"] } } })
        : 0;
      stats = { donors: profile ? 1 : 0, appointments, requests: 0, users: 1 };
    } else if (id.role === "HOSPITAL") {
      const requests = await prisma.hospitalRequest.count({
        where: { requestedBy: { email: id.email }, status: { in: ["PENDING", "APPROVED"] } },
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
    }
    return NextResponse.json({ stock, stats, profile, source: "database" });
  } catch {
    let stats: any; let profile: any = null;
    if (id.role === "DONOR") {
      profile = sample.donors.find((d: any) => d.email === id.email) ?? null;
      const appointments = profile
        ? sample.appointments.filter((a: any) => a.donorId === profile.id && ["PENDING", "CONFIRMED"].includes(a.status)).length
        : 0;
      stats = { donors: profile ? 1 : 0, appointments, requests: 0, users: 1 };
    } else if (id.role === "HOSPITAL") {
      const requests = sample.requests.filter((r: any) => r.requestedByEmail === id.email && ["PENDING", "APPROVED"].includes(r.status)).length;
      stats = { donors: 0, appointments: 0, requests, users: 1 };
    } else {
      stats = { donors: sample.donors.length, appointments: sample.appointments.length, requests: sample.requests.length, users: sample.users.length };
    }
    return NextResponse.json({ stock: sample.stock, stats, profile, source: "sample" });
  }
}
