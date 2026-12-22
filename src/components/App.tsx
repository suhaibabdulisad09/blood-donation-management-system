"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { translations, type Lang } from "@/lib/i18n";

const BLOOD_TYPES = ["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-"];
const TABS: { href: string; labelKey: keyof (typeof translations)["en"]; key: string }[] = [
  { href: "/", labelKey: "navDashboard", key: "dashboard" },
  { href: "/donors", labelKey: "navDonors", key: "donors" },
  { href: "/appointments", labelKey: "navAppointments", key: "appointments" },
  { href: "/requests", labelKey: "navRequests", key: "requests" },
  { href: "/users", labelKey: "navUsers", key: "users" },
  { href: "/architecture", labelKey: "navArchitecture", key: "architecture" },
];

// Which tabs each role may see. Architecture is visible to every logged-in role.
const ROLE_TABS: Record<string, string[]> = {
  ADMIN: ["dashboard", "donors", "appointments", "requests", "users", "architecture"],
  STAFF: ["dashboard", "donors", "appointments", "requests", "architecture"],
  HOSPITAL: ["dashboard", "requests", "architecture"],
  DONOR: ["dashboard", "appointments", "architecture"],
};
const DEMO_ACCOUNTS = [
  { role: "ADMIN", email: "admin@demo.so" },
  { role: "STAFF", email: "staff@demo.so" },
  { role: "HOSPITAL", email: "hospital@demo.so" },
  { role: "DONOR", email: "donor@demo.so" },
];

async function api(path: string, options?: RequestInit) {
  // Send the logged-in identity so the API can scope data per user/role
  // server-side (DONOR/HOSPITAL only ever receive their own records).
  let identity: any = null;
  try { identity = JSON.parse(localStorage.getItem("bdms-user") ?? "null"); } catch {}
  const res = await fetch(path, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      ...(identity ? { "x-user-email": identity.email, "x-user-role": identity.role } : {}),
      ...(options?.headers ?? {}),
    },
  });
  return res.json();
}

export default function App({ tab }: { tab: string }) {
  const router = useRouter();
  const [user, setUser] = useState<any>(null);
  const [authReady, setAuthReady] = useState(false);
  const [loginError, setLoginError] = useState("");
  const [signingIn, setSigningIn] = useState(false);
  const [data, setData] = useState<any>({});
  const [msg, setMsg] = useState("");
  const [form, setForm] = useState<any>({});
  const [q, setQ] = useState("");
  const [lang, setLang] = useState<Lang>("en");
  const t = translations[lang];
  function switchLang(l: Lang) { setLang(l); localStorage.setItem("bdms-lang", l); document.documentElement.lang = l; }

  async function load() {
    if (!user) return;
    // Fetch only what this role may see; the API also filters server-side.
    const role = user.role;
    const [dash, donors, appts, reqs, users] = await Promise.all([
      api("/api/dashboard"),
      role === "HOSPITAL" ? Promise.resolve({ donors: [] }) : api("/api/donors?q=" + encodeURIComponent(q)),
      role === "HOSPITAL" ? Promise.resolve({ appointments: [] }) : api("/api/appointments"),
      role === "DONOR" ? Promise.resolve({ requests: [] }) : api("/api/requests"),
      role === "ADMIN" ? api("/api/users") : Promise.resolve({ users: [] }),
    ]);
    setData({ dash, donors: donors.donors ?? [], appointments: appts.appointments ?? [], requests: reqs.requests ?? [], users: users.users ?? [] });
  }
  useEffect(() => {
    const savedLang = localStorage.getItem("bdms-lang");
    if (savedLang === "en" || savedLang === "so") { setLang(savedLang); document.documentElement.lang = savedLang; }
    const saved = localStorage.getItem("bdms-user");
    if (saved) { try { setUser(JSON.parse(saved)); } catch { localStorage.removeItem("bdms-user"); } }
    setAuthReady(true);
  }, []);
  // Data is only fetched after login — nothing is visible to visitors.
  useEffect(() => {
    if (user) load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user, q]);

  useEffect(() => { if (user && tab === "login") router.replace("/"); }, [user, tab, router]);

  const allowedTabs = user ? (ROLE_TABS[user.role] ?? ["dashboard", "architecture"]) : [];
  const canView = tab === "login" || allowedTabs.includes(tab);

  async function doLogin(e: any) {
    e.preventDefault();
    setSigningIn(true); setLoginError("");
    const r = await api("/api/auth/login", { method: "POST", body: JSON.stringify({ email: form.email, password: form.password }) });
    setSigningIn(false);
    if (r.user) {
      localStorage.setItem("bdms-user", JSON.stringify(r.user));
      setUser(r.user); setForm({});
      const allowed = ROLE_TABS[r.user.role] ?? ["dashboard"];
      if (tab === "login" || !allowed.includes(tab)) router.push("/");
    } else setLoginError(r.error ?? t.loginFailed);
  }
  function doLogout() {
    localStorage.removeItem("bdms-user");
    setUser(null); setData({}); setMsg("");
    router.push("/login");
  }
  const langToggle = (
    <div className="lang-toggle" role="group" aria-label="Language / Luuqad">
      <button type="button" className={lang === "en" ? "on" : ""} onClick={() => switchLang("en")}>EN</button>
      <span>|</span>
      <button type="button" className={lang === "so" ? "on" : ""} onClick={() => switchLang("so")}>SO</button>
    </div>
  );

  const set = (k: string) => (e: any) => setForm({ ...form, [k]: e.target.value });
  async function submit(path: string, payload: any, okMsg: string) {
    const r = await api(path, { method: "POST", body: JSON.stringify(payload) });
    setMsg(r.error ?? okMsg);
    if (!r.error) { setForm({}); load(); }
  }
  async function patch(path: string, payload: any) {
    await api(path, { method: "PATCH", body: JSON.stringify(payload) });
    load();
  }

  const stock = data.dash?.stock ?? [];
  const stats = data.dash?.stats ?? {};
  const maxUnits = Math.max(10, ...stock.map((s: any) => s.units));

  // Entry point: visitors who are not logged in only ever see the Login page.
  if (!authReady) {
    return <div className="login-page"><div className="login-card" style={{ textAlign: "center" }}>
      <div className="login-logo">🩸</div><p>{t.loading}</p></div></div>;
  }
  if (!user) {
    return (
      <div className="login-page">
        <div className="login-top">{langToggle}</div>
        <div className="login-card">
          <div className="login-logo">🩸</div>
          <h1>Blood Donation<br />Management System</h1>
          <p className="login-sub">{t.subtitle}</p>
          <h2>{t.loginTitle}</h2>
          <p className="login-hint">{t.loginSubtitle}</p>
          <form onSubmit={doLogin} className="login-form">
            <label>{t.email}
              <input type="email" required autoComplete="email" placeholder="admin@demo.so"
                value={form.email ?? ""} onChange={set("email")} /></label>
            <label>{t.password}
              <input type="password" required autoComplete="current-password" placeholder="••••••••"
                value={form.password ?? ""} onChange={set("password")} /></label>
            {loginError && <div className="login-error">⚠️ {loginError}</div>}
            <button type="submit" disabled={signingIn}>{signingIn ? t.signingIn : t.signIn}</button>
          </form>
          <div className="demo-box">
            <p>{t.demoAccounts}<br />{t.loginHint} <b>demo123</b></p>
            <div className="demo-chips">
              {DEMO_ACCOUNTS.map((a) => (
                <button key={a.email} type="button" className="ghost small"
                  onClick={() => setForm({ email: a.email, password: "demo123" })}>
                  {a.role}<br /><small>{a.email}</small>
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <>
      <header className="top">
        <div>
          <h1>🩸 Blood Donation Management System</h1>
          <p>{t.subtitle}</p>
        </div>
        <div style={{ fontSize: 14, display: "flex", alignItems: "center", gap: 12, flexWrap: "wrap" }}>
          {langToggle}
          <span>{t.welcome}, <b>{user.name}</b> <span className="badge">{user.role}</span>{" "}
            <button className="ghost small" onClick={doLogout}>{t.logout}</button></span>
        </div>
      </header>
      <nav className="tabs">
        {TABS.filter((tabItem) => allowedTabs.includes(tabItem.key))
          .map((tabItem) => <Link key={tabItem.key} href={tabItem.href} className={tab === tabItem.key ? "on" : ""}>{t[tabItem.labelKey]}</Link>)}
      </nav>
      <main>
        {data.dash?.source === "sample" && tab !== "architecture" && (
          <div className="banner">⚠️ {t.sampleBanner}</div>
        )}
        {msg && <div className="banner">{msg}</div>}

        {!canView && (
          <section className="card" style={{ maxWidth: 440, margin: "40px auto", textAlign: "center" }}>
            <div style={{ fontSize: 40 }}>🔒</div>
            <h3>{t.accessDenied}</h3>
            <p style={{ fontSize: 14 }}>{t.accessDeniedText}</p>
            <Link href="/"><button>{t.goDashboard}</button></Link>
          </section>
        )}

        {canView && tab === "dashboard" && (
          <>
            <h2>{t.dashboardTitle}</h2>
            {(user.role === "DONOR" || user.role === "HOSPITAL") && (
              <div className="banner">🔒 {t.yourDataOnly}</div>
            )}
            {user.role === "DONOR" && data.dash?.profile && (
              <div className="card" style={{ marginBottom: 16 }}>
                <h3>{t.myProfile}</h3>
                <p style={{ fontSize: 15 }}>{data.dash.profile.fullName} · <span className="badge">{data.dash.profile.bloodType}</span> · {data.dash.profile.phone} · {data.dash.profile.city ?? ""} · {data.dash.profile.email}</p>
              </div>
            )}
            <div className="grid" style={{ marginBottom: 16 }}>
              {(user.role === "ADMIN" || user.role === "STAFF") && (
                <div className="card"><h3>{t.statDonors}</h3><div className="big">{stats.donors ?? "…"}</div></div>
              )}
              {user.role !== "HOSPITAL" && (
                <div className="card"><h3>{user.role === "DONOR" ? t.myAppointments : t.statAppointments}</h3><div className="big">{stats.appointments ?? "…"}</div></div>
              )}
              {user.role !== "DONOR" && (
                <div className="card"><h3>{user.role === "HOSPITAL" ? t.myRequests : t.statRequests}</h3><div className="big">{stats.requests ?? "…"}</div></div>
              )}
              {user.role === "ADMIN" && (
                <div className="card"><h3>{t.statUsers}</h3><div className="big">{stats.users ?? "…"}</div></div>
              )}
            </div>
            <div className="grid">
              {stock.map((s: any) => (
                <div className="card" key={s.bloodType}>
                  <h3>{s.bloodType}</h3>
                  <div className="big">{s.units} <small style={{ fontSize: 14 }}>{t.units}</small></div>
                  <div className="bar"><div style={{ width: Math.min(100, (s.units / maxUnits) * 100) + "%" }} /></div>
                  {s.units <= 5 ? <span className="low">⚠️ {t.stockLow}</span> : <span className="ok">{t.stockOk}</span>}
                  {(user.role === "ADMIN" || user.role === "STAFF") && (
                    <div style={{ display: "flex", gap: 6, marginTop: 10 }}>
                      <button className="small" onClick={() => patch("/api/stock", { bloodType: s.bloodType, delta: 1 })}>{t.addDonation}</button>
                      <button className="ghost small" onClick={() => patch("/api/stock", { bloodType: s.bloodType, delta: -1 })}>{t.issueUnit}</button>
                    </div>
                  )}
                </div>
              ))}
            </div>
          </>
        )}

        {canView && tab === "donors" && (
          <>
            <h2>{t.donorsTitle}</h2>
            <input placeholder={t.searchDonors} value={q} onChange={(e) => setQ(e.target.value)} style={{ maxWidth: 380 }} />
            <form className="row" onSubmit={(e) => { e.preventDefault(); submit("/api/donors", form, t.donorRegistered); }}>
              <input placeholder={t.fullName} required onChange={set("fullName")} />
              <select required onChange={set("bloodType")} defaultValue=""><option value="" disabled>{t.bloodType}</option>{BLOOD_TYPES.map((b) => <option key={b}>{b}</option>)}</select>
              <input placeholder={t.phone} required onChange={set("phone")} />
              <input placeholder={t.email} onChange={set("email")} />
              <input placeholder={t.city} onChange={set("city")} />
              <button>{t.register}</button>
            </form>
            <table><thead><tr><th>{t.thName}</th><th>{t.thBlood}</th><th>{t.thPhone}</th><th>{t.thCity}</th><th></th></tr></thead>
              <tbody>{(data.donors ?? []).map((d: any) => (
                <tr key={d.id}><td>{d.fullName}</td><td><span className="badge">{d.bloodType}</span></td><td>{d.phone}</td><td>{d.city ?? ""}</td>
                <td><button className="ghost small" onClick={async () => { await api("/api/donors?id=" + d.id, { method: "DELETE" }); load(); }}>{t.delete}</button></td></tr>
              ))}</tbody></table>
          </>
        )}

        {canView && tab === "appointments" && (
          <>
            <h2>{user.role === "DONOR" ? t.myAppointments : t.appointmentsTitle}</h2>
            <form className="row" onSubmit={(e) => { e.preventDefault(); submit("/api/appointments", form, t.appointmentBooked); }}>
              {user.role !== "DONOR" && (
                <select required onChange={set("donorId")} defaultValue=""><option value="" disabled>{t.chooseDonor}</option>
                  {(data.donors ?? []).map((d: any) => <option key={d.id} value={d.id}>{d.fullName} ({d.bloodType})</option>)}</select>
              )}
              <input type="date" required onChange={set("date")} />
              <input type="time" required onChange={set("time")} />
              <input placeholder={t.notes} onChange={set("notes")} />
              <button>{t.bookAppointment}</button>
            </form>
            <table><thead><tr><th>{t.thDonor}</th><th>{t.thDate}</th><th>{t.thTime}</th><th>{t.thStatus}</th><th>{t.thChangeStatus}</th></tr></thead>
              <tbody>{(data.appointments ?? []).map((a: any) => (
                <tr key={a.id}><td>{a.donorName}</td><td>{a.date}</td><td>{a.time}</td><td><span className="badge">{a.status}</span></td>
                <td>{user.role === "DONOR"
                  ? (a.status !== "CANCELLED" && a.status !== "COMPLETED"
                      ? <button className="ghost small" onClick={() => patch("/api/appointments", { id: a.id, status: "CANCELLED" })}>{t.cancel}</button>
                      : null)
                  : <select value={a.status} onChange={(e) => patch("/api/appointments", { id: a.id, status: e.target.value })} style={{ width: "auto", padding: 5 }}>
                      {["PENDING", "CONFIRMED", "COMPLETED", "CANCELLED"].map((s) => <option key={s}>{s}</option>)}</select>}</td></tr>
              ))}</tbody></table>
          </>
        )}

        {canView && tab === "requests" && (
          <>
            <h2>{user.role === "HOSPITAL" ? t.myRequests : t.requestsTitle}</h2>
            <form className="row" onSubmit={(e) => { e.preventDefault(); submit("/api/requests", form, t.requestSubmitted); }}>
              {user.role !== "HOSPITAL" && <input placeholder={t.hospitalName} required onChange={set("hospitalName")} />}
              <select required onChange={set("bloodType")} defaultValue=""><option value="" disabled>{t.bloodType}</option>{BLOOD_TYPES.map((b) => <option key={b}>{b}</option>)}</select>
              <input placeholder={t.unitsPlaceholder} type="number" min="1" required onChange={set("units")} />
              <select onChange={set("urgency")} defaultValue="NORMAL"><option>NORMAL</option><option>HIGH</option><option>URGENT</option></select>
              <button>{t.request}</button>
            </form>
            <table><thead><tr><th>{t.thHospital}</th><th>{t.thBlood}</th><th>{t.thUnits}</th><th>{t.thUrgency}</th><th>{t.thStatus}</th><th>{t.thChange}</th></tr></thead>
              <tbody>{(data.requests ?? []).map((r: any) => (
                <tr key={r.id}><td>{r.hospitalName}</td><td><span className="badge">{r.bloodType}</span></td><td>{r.units}</td><td>{r.urgency}</td>
                <td><span className="badge">{r.status}</span></td>
                <td>{(user.role === "ADMIN" || user.role === "STAFF")
                  ? <select value={r.status} onChange={(e) => patch("/api/requests", { id: r.id, status: e.target.value })} style={{ width: "auto", padding: 5 }}>
                      {["PENDING", "APPROVED", "FULFILLED", "REJECTED"].map((s) => <option key={s}>{s}</option>)}</select>
                  : null}</td></tr>
              ))}</tbody></table>
            <p style={{ fontSize: 13 }}>{t.fulfilledNote}</p>
          </>
        )}

        {canView && tab === "users" && (
          <>
            <h2>{t.usersTitle}</h2>
            <div className="grid" style={{ marginBottom: 16 }}>
              {[["ADMIN", t.roleAdminDesc], ["STAFF", t.roleStaffDesc],
                ["HOSPITAL", t.roleHospitalDesc], ["DONOR", t.roleDonorDesc]]
                .map(([role, desc]) => <div className="card" key={role}><h3>{role}</h3><p style={{ fontSize: 14 }}>{desc}</p></div>)}
            </div>
            <form className="row" onSubmit={(e) => { e.preventDefault(); submit("/api/users", form, t.userCreated); }}>
              <input placeholder={t.name} required onChange={set("name")} />
              <input placeholder={t.email} required onChange={set("email")} />
              <select required onChange={set("role")} defaultValue=""><option value="" disabled>{t.role}</option>
                {["ADMIN", "STAFF", "HOSPITAL", "DONOR"].map((r) => <option key={r}>{r}</option>)}</select>
              <input placeholder={t.phone} onChange={set("phone")} />
              <button>{t.createUser}</button>
            </form>
            <table><thead><tr><th>{t.thName}</th><th>{t.thEmail}</th><th>{t.thRole}</th><th>{t.thPhone}</th><th>{t.thActive}</th><th></th></tr></thead>
              <tbody>{(data.users ?? []).map((u: any) => (
                <tr key={u.id}><td>{u.name}</td><td>{u.email}</td><td><span className="badge">{u.role}</span></td><td>{u.phone ?? ""}</td>
                <td>{u.active ? t.yes : t.no}</td>
                <td><button className="ghost small" onClick={() => patch("/api/users", { id: u.id, active: !u.active })}>{u.active ? t.deactivate : t.activate}</button></td></tr>
              ))}</tbody></table>
          </>
        )}

        {canView && tab === "architecture" && (
          <>
            <h2>{t.archTitle}</h2>
            <div className="arch"><span>{t.archUser}</span><i>→</i><span>{t.archFrontend}</span><i>→</i><span>{t.archBackend}</span><i>→</i><span>Prisma ORM</span><i>→</i><span>PostgreSQL Database</span></div>
            <div className="grid">
              <div className="card"><h3>Frontend</h3><p>{t.archFrontendText}</p></div>
              <div className="card"><h3>Backend / API</h3><p>{t.archBackendText}</p></div>
              <div className="card"><h3>Database</h3><p>{t.archDatabaseText}</p></div>
            </div>
            <h3 style={{ marginTop: 24 }}>{t.archTables}</h3>
            <table><thead><tr><th>{t.thTable}</th><th>{t.thFields}</th><th>{t.thRelationships}</th></tr></thead><tbody>
              <tr><td><b>users</b></td><td>id, name, email, passwordHash, role (ADMIN/STAFF/HOSPITAL/DONOR), phone, active</td><td>1 user → 1 donor; 1 user → many hospital_requests</td></tr>
              <tr><td><b>donors</b></td><td>id, fullName, bloodType, phone, email, city, lastDonation, userId (FK)</td><td>1 donor → many appointments</td></tr>
              <tr><td><b>appointments</b></td><td>id, donorId (FK), date, time, status, notes</td><td>many appointments → 1 donor</td></tr>
              <tr><td><b>blood_stock</b></td><td>id, bloodType (unique), units, updatedAt</td><td>—</td></tr>
              <tr><td><b>hospital_requests</b></td><td>id, hospitalName, bloodType, units, urgency, status, requestedById (FK)</td><td>many requests → 1 user</td></tr>
            </tbody></table>
            <h3 style={{ marginTop: 24 }}>{t.archFlowTitle}</h3>
            <pre>{t.archFlow}</pre>
          </>
        )}
      </main>
    </>
  );
}
