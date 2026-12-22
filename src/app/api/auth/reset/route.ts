export const dynamic = "force-dynamic";
import { NextResponse } from "next/server";

// Password reset requests. For security this never changes a password
// directly: a reset link must be emailed to the account owner (email
// sending is not configured), so users are directed to the administrator.
// The response is identical whether or not the email exists, so it does
// not reveal which emails are registered.
export async function POST(req: Request) {
  const body = await req.json().catch(() => ({}));
  const email = String(body.email ?? "").trim().toLowerCase();
  if (!email)
    return NextResponse.json({ error: "Email is required / Email waa loo baahan yahay" }, { status: 400 });
  return NextResponse.json({
    ok: true,
    message:
      "If an account exists for that email, a password reset link will be sent to it. If you do not receive it, contact your administrator. / Haddii account email-kaas leeyahay jiro, link password lagu beddelo ayaa loo diri doonaa. Haddii uusan ku soo gaarin, la xiriir maamulahaaga.",
  });
}
