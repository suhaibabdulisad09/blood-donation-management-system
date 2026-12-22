export const dynamic = "force-dynamic";
import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { sample, DEMO_PASSWORD } from "@/lib/sample";

// Demo login: accepts seeded users with the demo password (demo123).
// For production, replace with real password hashing + sessions (e.g. NextAuth).
export async function POST(req: Request) {
  const { email, password } = await req.json().catch(() => ({}));
  if (!email || !password) return NextResponse.json({ error: "Email iyo password waa loo baahan yahay" }, { status: 400 });
  try {
    const user = await prisma.user.findUnique({ where: { email } });
    if (user && user.active && password === user.passwordHash) {
      return NextResponse.json({ user: { id: user.id, name: user.name, email: user.email, role: user.role } });
    }
    if (user) return NextResponse.json({ error: "Email ama password khaldan" }, { status: 401 });
    throw new Error("not-in-db");
  } catch {
    const user = sample.users.find((u: any) => u.email === email && u.active);
    if (user && password === DEMO_PASSWORD) {
      return NextResponse.json({ user: { id: user.id, name: user.name, email: user.email, role: user.role }, demo: true });
    }
    return NextResponse.json({ error: "Email ama password khaldan" }, { status: 401 });
  }
}
