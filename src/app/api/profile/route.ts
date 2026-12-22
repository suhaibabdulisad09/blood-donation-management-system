export const dynamic = "force-dynamic";
import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { hashPassword, verifyPassword } from "@/lib/password";
import { verifyIdentity, unauthorized, dbUnavailable, BLOOD_TYPES } from "@/lib/auth";

// Own profile only, identified by the verified login identity.
export async function GET(req: Request) {
  try {
    const id = await verifyIdentity(req);
    if (!id) return unauthorized();
    const user = await prisma.user.findUnique({
      where: { id: id.userId },
      select: { id: true, name: true, email: true, role: true, phone: true, active: true },
    });
    if (!user) return NextResponse.json({ error: "Profile not found" }, { status: 404 });
    const donor = id.role === "DONOR" ? await prisma.donor.findUnique({ where: { email: id.email } }) : null;
    return NextResponse.json({ profile: { ...user, city: donor?.city ?? "", bloodType: donor?.bloodType ?? "" } });
  } catch {
    return dbUnavailable();
  }
}

export async function PATCH(req: Request) {
  try {
    const id = await verifyIdentity(req);
    if (!id) return unauthorized();
    const body = await req.json().catch(() => ({}));
    const name = body.name ? String(body.name).trim() : undefined;
    const phone = body.phone !== undefined ? String(body.phone).trim() : undefined;
    const password = body.password ? String(body.password) : undefined;
    const currentPassword = body.currentPassword ? String(body.currentPassword) : undefined;
    if (password) {
      if (password.length < 8)
        return NextResponse.json({ error: "Password must be at least 8 characters / Password-ku waa inuu ugu yaraan 8 xaraf yahay" }, { status: 400 });
      const existing = await prisma.user.findUnique({ where: { id: id.userId } });
      if (!existing || !currentPassword || !verifyPassword(currentPassword, existing.passwordHash))
        return NextResponse.json({ error: "Current password is incorrect / Password-kaaga hadda waa khaldan yahay" }, { status: 400 });
    }
    const user = await prisma.user.update({
      where: { id: id.userId },
      data: { ...(name ? { name } : {}), ...(phone !== undefined ? { phone } : {}), ...(password ? { passwordHash: hashPassword(password) } : {}) },
      select: { id: true, name: true, email: true, role: true, phone: true, active: true },
    });
    let donor: any = null;
    if (id.role === "DONOR") {
      donor = await prisma.donor.update({
        where: { email: id.email },
        data: {
          ...(name ? { fullName: name } : {}),
          ...(phone !== undefined ? { phone } : {}),
          ...(body.city !== undefined ? { city: String(body.city).trim() || null } : {}),
          ...(BLOOD_TYPES.includes(body.bloodType) ? { bloodType: body.bloodType } : {}),
        },
      }).catch(() => null);
    }
    return NextResponse.json({ profile: { ...user, city: donor?.city ?? "", bloodType: donor?.bloodType ?? "" } });
  } catch {
    return dbUnavailable();
  }
}
