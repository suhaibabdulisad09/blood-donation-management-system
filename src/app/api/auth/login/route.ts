export const dynamic = "force-dynamic";
import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { verifyPassword } from "@/lib/password";
import { dbUnavailable } from "@/lib/auth";

export async function POST(req: Request) {
  const body = await req.json().catch(() => ({}));
  const email = String(body.email ?? "").trim().toLowerCase();
  const password = String(body.password ?? "");
  if (!email || !password)
    return NextResponse.json({ error: "Email iyo password waa loo baahan yahay / Email and password are required" }, { status: 400 });
  try {
    const user = await prisma.user.findUnique({ where: { email } });
    if (!user || !user.active || !verifyPassword(password, user.passwordHash))
      return NextResponse.json({ error: "Email ama password khaldan / Incorrect email or password" }, { status: 401 });
    return NextResponse.json({ user: { id: user.id, name: user.name, email: user.email, role: user.role } });
  } catch {
    return dbUnavailable();
  }
}
