"use client";
import { Suspense, useState } from "react";
import { useSearchParams } from "next/navigation";

function ResetForm() {
  const token = useSearchParams().get("token") ?? "";
  const [password, setPassword] = useState("");
  const [msg, setMsg] = useState("");
  const [done, setDone] = useState(false);
  async function submit(e: any) {
    e.preventDefault();
    const res = await fetch("/api/auth/reset/confirm", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ token, password }) });
    const json = await res.json().catch(() => ({}));
    if (json.ok) { setDone(true); setMsg("Password changed. You can now log in. / Password-ka waa beddelay. Hadda waad geli kartaa."); }
    else setMsg(json.error ?? "Something went wrong.");
  }
  return (
    <div className="login-page"><div className="login-card">
      <div className="login-logo">🩸</div>
      <h1>Blood Donation<br />Management System</h1>
      <h2>Reset password / Password beddel</h2>
      {msg && <div className="banner">{msg}</div>}
      {!done && (
        <form onSubmit={submit} className="login-form">
          <label>New password / Password cusub
            <input type="password" required minLength={8} autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} /></label>
          <button type="submit">Change password / Beddel</button>
        </form>
      )}
      <p style={{ fontSize: 13, marginTop: 14 }}><a href="/login">Back to login / Ku noqo login-ka</a></p>
    </div></div>
  );
}
export default function Page() { return <Suspense><ResetForm /></Suspense>; }
