export const dynamic = "force-dynamic";
import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { sample } from "@/lib/sample";

// Self-registration for new donors: creates a DONOR user + linked donor record.
export async function POST(req: Request) {
  const body = await req.json().catch(() => ({}));
  const name = String(body.name ?? "").trim();
  const email = String(body.email ?? "").trim().toLowerCase();
  const password = String(body.password ?? "");
  const phone = String(body.phone ?? "").trim();
  const bloodType = String(body.bloodType ?? "").trim();
  const city = String(body.city ?? "").trim();
  if (!name || !email || !password || !phone || !bloodType)
    return NextResponse.json({ error: "Name, email, password, phone and blood type are required / Magac, email, password, telefoon iyo blood type waa loo baahan yahay" }, { status: 400 });
  if (password.length < 6)
    return NextResponse.json({ error: "Password must be at least 6 characters / Password-ku waa inuu ugu yaraan 6 xaraf yahay" }, { status: 400 });
  try {
    const existing = await prisma.user.findUnique({ where: { email } });
    if (existing)
      return NextResponse.json({ error: "Email already registered / Email-kan horay ayaa loo diiwaangeliyay" }, { status: 409 });
    const user = await prisma.user.create({
      data: { name, email, passwordHash: password, role: "DONOR", phone },
    });
    await prisma.donor.upsert({
      where: { email },
      update: { userId: user.id, fullName: name, bloodType, phone, city: city || null },
      create: { fullName: name, bloodType, phone, email, city: city || null, userId: user.id },
    });
    return NextResponse.json({ user: { id: user.id, name: user.name, email: user.email, role: user.role } }, { status: 201 });
  } catch (e: any) {
    if (e?.code === "P2002")
      return NextResponse.json({ error: "Email already registered / Email-kan horay ayaa loo diiwaangeliyay" }, { status: 409 });
    // Sample fallback when the database is not connected.
    if (sample.users.some((u: any) => u.email === email))
      return NextResponse.json({ error: "Email already registered / Email-kan horay ayaa loo diiwaangeliyay" }, { status: 409 });
    const user = { id: sample.nextId++, name, email, role: "DONOR", phone, active: true, password };
    sample.users.push(user);
    sample.donors.unshift({ id: sample.nextId++, fullName: name, bloodType, phone, email, city, lastDonation: null });
    return NextResponse.json({ user: { id: user.id, name, email, role: "DONOR" }, demo: true }, { status: 201 });
  }
}
