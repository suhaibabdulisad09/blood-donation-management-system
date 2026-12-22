export const dynamic = "force-dynamic";
import { NextResponse } from "next/server";
import { createHash, randomBytes } from "crypto";
import { prisma } from "@/lib/prisma";
import { sendEmail } from "@/lib/email";

// Sends a one-hour password reset link by email. The response is identical
// whether or not the email exists, so registered emails are not revealed.
// Only the SHA-256 hash of the token is stored in the database.
export async function POST(req: Request) {
  const body = await req.json().catch(() => ({}));
  const email = String(body.email ?? "").trim().toLowerCase();
  if (!email)
    return NextResponse.json({ error: "Email is required / Email waa loo baahan yahay" }, { status: 400 });
  try {
    const user = await prisma.user.findUnique({ where: { email } });
    if (user && user.active) {
      const token = randomBytes(32).toString("hex");
      const hash = createHash("sha256").update(token).digest("hex");
      await prisma.user.update({ where: { id: user.id }, data: { resetTokenHash: hash, resetTokenExpires: new Date(Date.now() + 60 * 60 * 1000) } as any });
      const origin = process.env.NEXT_PUBLIC_SITE_URL || new URL(req.url).origin;
      const link = `${origin}/reset-password?token=${token}`;
      await sendEmail(email, "Reset your password / Password-kaaga beddel",
        `<p>Hello ${user.name},</p><p>Click the link below to reset your Blood Donation Management System password. It expires in 1 hour.</p><p><a href="${link}">${link}</a></p><p>If you did not request this, ignore this email.</p>`);
    }
  } catch {}
  return NextResponse.json({ ok: true, message: "If an account exists for that email, a password reset link will be sent to it. / Haddii account email-kaas leeyahay jiro, link password lagu beddelo ayaa loo diri doonaa." });
}
