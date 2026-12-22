export const dynamic = "force-dynamic";
import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { sample } from "@/lib/sample";
import { getIdentity, unauthorized, forbidden, isAdminOrStaff } from "@/lib/auth";

// Stock levels are visible to every logged-in role; only ADMIN/STAFF adjust.
export async function GET(req: Request) {
  const id = getIdentity(req);
  if (!id) return unauthorized();
  try {
    const stock = await prisma.bloodStock.findMany({ orderBy: { bloodType: "asc" } });
    if (stock.length === 0) throw new Error("empty");
    return NextResponse.json({ stock, source: "database" });
  } catch {
    return NextResponse.json({ stock: sample.stock, source: "sample" });
  }
}

// Adjust stock: { bloodType, delta }  e.g. delta +1 donation, -2 issued
export async function PATCH(req: Request) {
  const id = getIdentity(req);
  if (!id) return unauthorized();
  if (!isAdminOrStaff(id)) return forbidden();
  const { bloodType, delta } = await req.json().catch(() => ({}));
  if (!bloodType || typeof delta !== "number") return NextResponse.json({ error: "bloodType iyo delta waa loo baahan yahay" }, { status: 400 });
  try {
    const row = await prisma.bloodStock.upsert({
      where: { bloodType },
      update: { units: { increment: delta } },
      create: { bloodType, units: Math.max(0, delta) },
    });
    if (row.units < 0) await prisma.bloodStock.update({ where: { bloodType }, data: { units: 0 } });
    return NextResponse.json({ stock: row });
  } catch {
    const row = sample.stock.find((s: any) => s.bloodType === bloodType);
    if (row) row.units = Math.max(0, row.units + delta);
    return NextResponse.json({ stock: row, demo: true });
  }
}
