export const dynamic = "force-dynamic";
import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { verifyIdentity, unauthorized, forbidden, dbUnavailable, isAdminOrStaff, BLOOD_TYPES, ensureStockRows } from "@/lib/auth";

// Stock levels are visible to every logged-in role; only ADMIN/STAFF adjust.
export async function GET(req: Request) {
  try {
    const id = await verifyIdentity(req);
    if (!id) return unauthorized();
    const stock = await ensureStockRows();
    return NextResponse.json({ stock });
  } catch {
    return dbUnavailable();
  }
}

// Adjust stock: { bloodType, delta }  e.g. delta +1 donation, -2 issued
export async function PATCH(req: Request) {
  try {
    const id = await verifyIdentity(req);
    if (!id) return unauthorized();
    if (!isAdminOrStaff(id)) return forbidden();
    const { bloodType, delta } = await req.json().catch(() => ({}));
    if (!BLOOD_TYPES.includes(bloodType) || typeof delta !== "number")
      return NextResponse.json({ error: "bloodType sax ah iyo delta waa loo baahan yahay" }, { status: 400 });
    await ensureStockRows();
    const current = await prisma.bloodStock.findUnique({ where: { bloodType } });
    const units = Math.max(0, (current?.units ?? 0) + delta);
    const row = await prisma.bloodStock.update({ where: { bloodType }, data: { units } });
    return NextResponse.json({ stock: row });
  } catch {
    return dbUnavailable();
  }
}
