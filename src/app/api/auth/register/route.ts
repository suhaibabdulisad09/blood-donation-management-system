export const dynamic = "force-dynamic";
import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { hashPassword } from "@/lib/password";
import { dbUnavailable, BLOOD_TYPES } from "@/lib/auth";

// Tells the register page whether first-time setup is needed (no users yet,
// so the first account created becomes the ADMIN).
export async function GET() {
  try {
    const count = await prisma.user.count();
    return NextResponse.json({ setupRequired: count === 0 });
  } catch {
    return dbUnavailable();
  }
}

// Public registration. The very first account becomes ADMIN (setup);
// afterwards public registration creates DONOR accounts only. Staff and
// hospital accounts are created by an admin on the Users page.
export async function POST(req: Request) {
  const body = await req.json().catch(() => ({}));
  const name = String(body.name ?? "").trim();
  const email = String(body.email ?? "").trim().toLowerCase();
  const password = String(body.password ?? "");
  const phone = String(body.phone ?? "").trim();
  const bloodType = String(body.bloodType ?? "").trim();
  const city = String(body.city ?? "").trim();
  if (!name || !email || !password)
    return NextResponse.json({ error: "Name, email and password are required / Magac, email iyo password waa loo baahan yahay" }, { status: 400 });
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email))
    return NextResponse.json({ error: "Enter a valid email address / Email sax ah geli" }, { status: 400 });
  if (password.length < 8)
    return NextResponse.json({ error: "Password must be at least 8 characters / Password-ku waa inuu ugu yaraan 8 xaraf yahay" }, { status: 400 });
  try {
    const result = await prisma.$transaction(async (tx) => {
      const userCount = await tx.user.count();
      const isFirstAdmin = userCount === 0;
      if (!isFirstAdmin && (!phone || !BLOOD_TYPES.includes(bloodType)))
        return { error: "Phone and a valid blood type are required / Telefoon iyo blood type sax ah waa loo baahan yahay", status: 400 as const };
      const existing = await tx.user.findUnique({ where: { email } });
      if (existing)
        return { error: "Email already registered / Email-kan horay ayaa loo diiwaangeliyay", status: 409 as const };
      const user = await tx.user.create({
        data: { name, email, passwordHash: hashPassword(password), role: isFirstAdmin ? "ADMIN" : "DONOR", phone: phone || null },
      });
      if (!isFirstAdmin) {
        await tx.donor.upsert({
          where: { email },
          update: { userId: user.id, fullName: name, bloodType, phone, city: city || null },
          create: { fullName: name, bloodType, phone, email, city: city || null, userId: user.id },
        });
      }
      return { user: { id: user.id, name: user.name, email: user.email, role: user.role }, status: 201 as const };
    });
    if ("error" in result) return NextResponse.json({ error: result.error }, { status: result.status });
    return NextResponse.json({ user: result.user }, { status: 201 });
  } catch (e: any) {
    if (e?.code === "P2002")
      return NextResponse.json({ error: "Email already registered / Email-kan horay ayaa loo diiwaangeliyay" }, { status: 409 });
    return dbUnavailable();
  }
}
