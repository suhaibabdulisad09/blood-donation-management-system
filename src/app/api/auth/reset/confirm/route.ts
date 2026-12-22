export const dynamic = "force-dynamic";
import { NextResponse } from "next/server";
import { createHash } from "crypto";
import { prisma } from "@/lib/prisma";
import { hashPassword } from "@/lib/password";

export async function POST(req: Request) {
  const body = await req.json().catch(() => ({}));
  const token = String(body.token ?? "");
  const password = String(body.password ?? "");
  if (!token || password.length < 8)
    return NextResponse.json({ error: "Password must be at least 8 characters / Password-ku waa inuu ahaadaa ugu yaraan 8 xaraf" }, { status: 400 });
  const hash = createHash("sha256").update(token).digest("hex");
  const user = await prisma.user.findFirst({ where: { resetTokenHash: hash, resetTokenExpires: { gt: new Date() } } as any }).catch(() => null);
  if (!user)
    return NextResponse.json({ error: "This reset link is invalid or expired. Request a new one. / Link-gan waa dhacay ama sax ma aha. Mid cusub codso." }, { status: 400 });
  await prisma.user.update({ where: { id: user.id }, data: { passwordHash: hashPassword(password), resetTokenHash: null, resetTokenExpires: null } as any });
  return NextResponse.json({ ok: true });
}
