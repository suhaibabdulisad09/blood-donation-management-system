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
  { href: "/profile", labelKey: "navProfile", key: "profile" },
];

// Which tabs each role may see.
const ROLE_TABS: Record<string, string[]> = {
  ADMIN: ["dashboard", "donors", "appointments", "requests", "users", "profile"],
  STAFF: ["dashboard", "donors", "appointments", "requests", "profile"],
  HOSPITAL: ["dashboard", "requests", "profile"],
  DONOR: ["dashboard", "appointments", "profile"],
};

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
  const json = await res.json().catch(() => ({}));
  return { ...json, _status: res.status };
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
  const [authView, setAuthView] = useState<"login" | "register" | "forgot">("login");
  const [authMsg, setAuthMsg] = useState("");
  const [dark, setDark] = useState(false);
  const [showNotifs, setShowNotifs] = useState(false);
  const [donorBlood, setDonorBlood] = useState("");
  const [reqStatus, setReqStatus] = useState("");
  const [reqBlood, setReqBlood] = useState("");
  const [apptStatus, setApptStatus] = useState("");
  const [profile, setProfile] = useState<any>(null);
  const [setupRequired, setSetupRequired] = useState(false);
  const [loadError, setLoadError] = useState(false);
  const t = translations[lang];
  function switchLang(l: Lang) { setLang(l); localStorage.setItem("bdms-lang", l); document.documentElement.lang = l; }

  async function load() {
    if (!user) return;
    // Fetch only what this role may see; the API also filters server-side.
    const role = user.role;
    const [dash, donors, appts, reqs, users, prof] = await Promise.all([
      api("/api/dashboard"),
      role === "HOSPITAL" ? Promise.resolve({ donors: [] }) : api("/api/donors?q=" + encodeURIComponent(q)),
      role === "HOSPITAL" ? Promise.resolve({ appointments: [] }) : api("/api/appointments"),
      role === "DONOR" ? Promise.resolve({ requests: [] }) : api("/api/requests"),
      role === "ADMIN" ? api("/api/users") : Promise.resolve({ users: [] }),
      api("/api/profile"),
    ]);
    if ([dash, donors, appts, reqs, users].some((r: any) => r._status >= 500)) { setLoadError(true); return; }
    if (dash._status === 401) { doLogout(); return; }
    setLoadError(false);
    setData({ dash, donors: donors.donors ?? [], appointments: appts.appointments ?? [], requests: reqs.requests ?? [], users: users.users ?? [] });
    if (prof.profile) setProfile(prof.profile);
  }
  useEffect(() => {
    const savedLang = localStorage.getItem("bdms-lang");
    if (savedLang === "en" || savedLang === "so") { setLang(savedLang); document.documentElement.lang = savedLang; }
    if (localStorage.getItem("bdms-dark") === "1") { setDark(true); document.body.classList.add("dark"); }
    const saved = localStorage.getItem("bdms-user");
    if (saved) { try { setUser(JSON.parse(saved)); } catch { localStorage.removeItem("bdms-user"); } }
    setAuthReady(true);
    if (!saved) {
      api("/api/auth/register").then((r: any) => {
        if (r.setupRequired) { setSetupRequired(true); setAuthView("register"); }
      }).catch(() => {});
    }
  }, []);
  // Data is only fetched after login — nothing is visible to visitors.
  useEffect(() => {
    if (user) load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user, q]);

  useEffect(() => { if (user && tab === "login") router.replace("/"); }, [user, tab, router]);

  const allowedTabs = user ? (ROLE_TABS[user.role] ?? ["dashboard"]) : [];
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
  function toggleDark() {
    const next = !dark; setDark(next);
    document.body.classList.toggle("dark", next);
    localStorage.setItem("bdms-dark", next ? "1" : "0");
  }
  async function doRegister(e: any) {
    e.preventDefault(); setLoginError(""); setAuthMsg("");
    const r = await api("/api/auth/register", { method: "POST", body: JSON.stringify(form) });
    if (r.error) setLoginError(r.error);
    else { setAuthMsg(setupRequired ? t.adminCreated : t.accountCreated); setSetupRequired(false); setAuthView("login"); setForm({ email: form.email }); }
  }
  async function doReset(e: any) {
    e.preventDefault(); setLoginError(""); setAuthMsg("");
    const r = await api("/api/auth/reset", { method: "POST", body: JSON.stringify({ email: form.email }) });
    if (r.error) setLoginError(r.error);
    else { setAuthMsg(t.passwordResetDone); setAuthView("login"); setForm({ email: form.email }); }
  }
  async function saveProfile(e: any) {
    e.preventDefault();
    const r = await api("/api/profile", { method: "PATCH", body: JSON.stringify(form) });
    if (r.error) setMsg(r.error);
    else {
      setMsg(t.profileSaved); setForm({});
      if (r.profile) {
        setProfile(r.profile);
        const updated = { ...user, name: r.profile.name };
        setUser(updated); localStorage.setItem("bdms-user", JSON.stringify(updated));
      }
      load();
    }
  }
  const langToggle = (
    <div className="lang-toggle" role="group" aria-label="Language / Luuqad">
      <button type="button" className={lang === "en" ? "on" : ""} onClick={() => switchLang("en")}>EN</button>
      <span>|</span>
      <button type="button" className={lang === "so" ? "on" : ""} onClick={() => switchLang("so")}>SO</button>
    </div>
  );

  const darkToggle = (
    <button type="button" className="ghost small" onClick={toggleDark} title={dark ? t.lightMode : t.darkMode}>
      {dark ? "☀️" : "🌙"} {dark ? t.lightMode : t.darkMode}
    </button>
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
  const notifications: string[] = [];
  if (user && (user.role === "ADMIN" || user.role === "STAFF")) {
    (data.requests ?? []).filter((r: any) => r.status === "PENDING" && String(r.urgency).toUpperCase() === "URGENT")
      .forEach((r: any) => notifications.push(`🚨 ${t.notifUrgentRequest}: ${r.hospitalName} — ${r.bloodType} × ${r.units} ${t.units}`));
    stock.filter((x: any) => x.units <= 5).forEach((x: any) => notifications.push(`⚠️ ${t.notifLowStock}: ${x.bloodType} — ${x.units} ${t.units}`));
    const pending = (data.requests ?? []).filter((r: any) => r.status === "PENDING").length;
    if (pending) notifications.push(`🏥 ${pending} ${t.notifPendingRequests}`);
  }
  if (user?.role === "DONOR") {
    (data.appointments ?? []).filter((a: any) => ["PENDING", "CONFIRMED"].includes(a.status))
      .forEach((a: any) => notifications.push(`📅 ${t.notifUpcoming}: ${a.date} ${a.time} (${a.status})`));
  }
  if (user?.role === "HOSPITAL") {
    (data.requests ?? []).filter((r: any) => r.status !== "PENDING")
      .forEach((r: any) => notifications.push(`🏥 ${t.notifRequestStatus}: ${r.bloodType} × ${r.units} — ${r.status}`));
  }
  const monthCounts: Record<string, number> = {};
  (data.appointments ?? []).forEach((a: any) => { const m = String(a.date).slice(0, 7); if (m) monthCounts[m] = (monthCounts[m] ?? 0) + 1; });
  const months = Object.entries(monthCounts).sort();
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
        <div className="login-top">{darkToggle}{langToggle}</div>
        <div className="login-card">
          <div className="login-logo">🩸</div>
          <h1>Blood Donation<br />Management System</h1>
          <p className="login-sub">{t.subtitle}</p>
          {authView === "login" && (<>
          <h2>{t.loginTitle}</h2>
          <p className="login-hint">{t.loginSubtitle}</p>
          {authMsg && <div className="banner">{authMsg}</div>}
          <form onSubmit={doLogin} className="login-form">
            <label>{t.email}
              <input type="email" required autoComplete="email" placeholder="you@example.com"
                value={form.email ?? ""} onChange={set("email")} /></label>
            <label>{t.password}
              <input type="password" required autoComplete="current-password" placeholder="••••••••"
                value={form.password ?? ""} onChange={set("password")} /></label>
            {loginError && <div className="login-error">⚠️ {loginError}</div>}
            <button type="submit" disabled={signingIn}>{signingIn ? t.signingIn : t.signIn}</button>
          </form>
          <p style={{ fontSize: 13, display: "flex", justifyContent: "space-between", marginTop: 14 }}>
            <a href="#" onClick={(e) => { e.preventDefault(); setAuthView("forgot"); setLoginError(""); setAuthMsg(""); }}>{t.forgotPassword}</a>
            <a href="#" onClick={(e) => { e.preventDefault(); setAuthView("register"); setLoginError(""); setAuthMsg(""); setForm({}); }}>{t.noAccount}</a>
          </p>
          </>)}
          {authView === "register" && (<>
          <h2>{setupRequired ? t.setupTitle : t.registerTitle}</h2>
          <p className="login-hint">{setupRequired ? t.setupSubtitle : t.registerSubtitle}</p>
          <form onSubmit={doRegister} className="login-form">
            <label>{t.fullName}<input required value={form.name ?? ""} onChange={set("name")} /></label>
            <label>{t.email}<input type="email" required autoComplete="email" value={form.email ?? ""} onChange={set("email")} /></label>
            <label>{t.password}<input type="password" required autoComplete="new-password" value={form.password ?? ""} onChange={set("password")} /></label>
            {!setupRequired && (<>
            <label>{t.phone}<input required value={form.phone ?? ""} onChange={set("phone")} /></label>
            <label>{t.bloodType}
              <select required value={form.bloodType ?? ""} onChange={set("bloodType")}>
                <option value="" disabled>{t.bloodType}</option>{BLOOD_TYPES.map((b) => <option key={b}>{b}</option>)}
              </select></label>
            <label>{t.city}<input value={form.city ?? ""} onChange={set("city")} /></label>
            </>)}
            {loginError && <div className="login-error">⚠️ {loginError}</div>}
            <button type="submit">{setupRequired ? t.createAdmin : t.createAccount}</button>
          </form>
          <p style={{ fontSize: 13, marginTop: 14 }}>
            <a href="#" onClick={(e) => { e.preventDefault(); setAuthView("login"); setLoginError(""); }}>{t.haveAccount}</a>
          </p>
          </>)}
          {authView === "forgot" && (<>
          <h2>{t.resetTitle}</h2>
          <p className="login-hint">{t.resetSubtitle}</p>
          <form onSubmit={doReset} className="login-form">
            <label>{t.email}<input type="email" required autoComplete="email" value={form.email ?? ""} onChange={set("email")} /></label>
            {loginError && <div className="login-error">⚠️ {loginError}</div>}
            <button type="submit">{t.resetPassword}</button>
          </form>
          <p style={{ fontSize: 13, marginTop: 14 }}>
            <a href="#" onClick={(e) => { e.preventDefault(); setAuthView("login"); setLoginError(""); }}>{t.backToLogin}</a>
          </p>
          </>)}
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
          {darkToggle}
          {langToggle}
          <span style={{ position: "relative" }}>
            <button className="ghost small" onClick={() => setShowNotifs(!showNotifs)} aria-label={t.notifications}>
              🔔{notifications.length ? ` (${notifications.length})` : ""}
            </button>
            {showNotifs && (
              <span className="notif-panel">
                <b>{t.notifications}</b>
                {notifications.length === 0 ? <span>{t.noNotifications}</span>
                  : notifications.map((n, i) => <span key={i}>{n}</span>)}
              </span>
            )}
          </span>
          <span>{t.welcome}, <b>{user.name}</b> <span className="badge">{user.role}</span>{" "}
            <button className="ghost small" onClick={doLogout}>{t.logout}</button></span>
        </div>
      </header>
      <nav className="tabs">
        {TABS.filter((tabItem) => allowedTabs.includes(tabItem.key))
          .map((tabItem) => <Link key={tabItem.key} href={tabItem.href} className={tab === tabItem.key ? "on" : ""}>{t[tabItem.labelKey]}</Link>)}
      </nav>
      <main>
        {loadError && (
          <div className="banner">⚠️ {t.dbError} <button className="ghost small" onClick={load}>{t.retry}</button></div>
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
            {(user.role === "ADMIN" || user.role === "STAFF") && data.dash?.monthly && (
              <div className="card" style={{ marginBottom: 16 }}>
                <h3>🗓️ {t.reportTitle}</h3>
                <div className="grid">
                  <div><div className="big">{data.dash.monthly.newDonors}</div><small>{t.reportNewDonors}</small></div>
                  <div><div className="big">{data.dash.monthly.appointments}</div><small>{t.reportAppointments}</small></div>
                  <div><div className="big">{data.dash.monthly.completedDonations}</div><small>{t.reportCompleted}</small></div>
                  <div><div className="big">{data.dash.monthly.fulfilledRequests}</div><small>{t.reportFulfilled}</small></div>
                  <div><div className="big">{data.dash.monthly.stockTotal}</div><small>{t.reportStockTotal} ({t.units})</small></div>
                </div>
              </div>
            )}
            <div className="grid" style={{ marginBottom: 16 }}>
              <div className="card">
                <h3>📊 {t.chartStock}</h3>
                <div className="chart">
                  {stock.map((x: any) => (
                    <div className="chart-col" key={x.bloodType} title={`${x.bloodType}: ${x.units}`}>
                      <small>{x.units}</small>
                      <div className="chart-bar" style={{ height: Math.max(4, (x.units / maxUnits) * 110) + "px", background: x.units <= 5 ? "#f59e0b" : "#dc2626" }} />
                      <small>{x.bloodType}</small>
                    </div>
                  ))}
                </div>
              </div>
              {user.role !== "HOSPITAL" && months.length > 0 && (
                <div className="card">
                  <h3>📈 {t.chartAppointments}</h3>
                  <div className="chart">
                    {months.map(([m, c]) => (
                      <div className="chart-col" key={m} title={`${m}: ${c}`}>
                        <small>{c}</small>
                        <div className="chart-bar" style={{ height: Math.max(4, (c / Math.max(...months.map((x) => x[1]))) * 110) + "px", background: "#991b1b" }} />
                        <small>{m.slice(5)}/{m.slice(2, 4)}</small>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
            {user.role === "DONOR" && (
              <div className="card" style={{ marginBottom: 16 }}>
                <h3>{t.donationHistory}</h3>
                {(data.appointments ?? []).length === 0 ? <p style={{ fontSize: 14 }}>{t.noHistory}</p> : (
                  <table><thead><tr><th>{t.thDate}</th><th>{t.thTime}</th><th>{t.thStatus}</th><th>{t.notes}</th></tr></thead>
                  <tbody>{[...(data.appointments ?? [])].sort((a: any, b: any) => String(b.date).localeCompare(String(a.date))).map((a: any) => (
                    <tr key={a.id}><td>{a.date}</td><td>{a.time}</td><td><span className="badge">{a.status}</span></td><td>{a.notes ?? ""}</td></tr>
                  ))}</tbody></table>
                )}
              </div>
            )}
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
            <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
              <input placeholder={t.searchDonors} value={q} onChange={(e) => setQ(e.target.value)} style={{ maxWidth: 380 }} />
            </div>
            <div style={{ display: "flex", gap: 6, flexWrap: "wrap", margin: "10px 0" }} role="group" aria-label={t.filterBy}>
              <button type="button" className={donorBlood === "" ? "small" : "ghost small"} onClick={() => setDonorBlood("")}>{t.all}</button>
              {BLOOD_TYPES.map((b) => (
                <button type="button" key={b} className={donorBlood === b ? "small" : "ghost small"} onClick={() => setDonorBlood(donorBlood === b ? "" : b)}>{b}</button>
              ))}
            </div>
            <form className="row" onSubmit={(e) => { e.preventDefault(); submit("/api/donors", form, t.donorRegistered); }}>
              <input placeholder={t.fullName} required onChange={set("fullName")} />
              <select required onChange={set("bloodType")} defaultValue=""><option value="" disabled>{t.bloodType}</option>{BLOOD_TYPES.map((b) => <option key={b}>{b}</option>)}</select>
              <input placeholder={t.phone} required onChange={set("phone")} />
              <input placeholder={t.email} onChange={set("email")} />
              <input placeholder={t.city} onChange={set("city")} />
              <button>{t.register}</button>
            </form>
            <table><thead><tr><th>{t.thName}</th><th>{t.thBlood}</th><th>{t.thPhone}</th><th>{t.thCity}</th><th>{t.historyCount}</th><th></th></tr></thead>
              <tbody>{(data.donors ?? []).filter((d: any) => !donorBlood || d.bloodType === donorBlood).length === 0 && (
                <tr><td colSpan={6}>{t.noDonors}</td></tr>)}
              {(data.donors ?? []).filter((d: any) => !donorBlood || d.bloodType === donorBlood).map((d: any) => (
                <tr key={d.id}><td>{d.fullName}</td><td><span className="badge">{d.bloodType}</span></td><td>{d.phone}</td><td>{d.city ?? ""}</td><td>{d.historyCount ?? 0}</td>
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
            <select value={apptStatus} onChange={(e) => setApptStatus(e.target.value)} style={{ maxWidth: 220, marginBottom: 10 }} aria-label={t.filterBy}>
              <option value="">{t.allStatuses}</option>{["PENDING", "CONFIRMED", "COMPLETED", "CANCELLED"].map((x) => <option key={x}>{x}</option>)}
            </select>
            <table><thead><tr><th>{t.thDonor}</th><th>{t.thDate}</th><th>{t.thTime}</th><th>{t.thStatus}</th><th>{t.thChangeStatus}</th></tr></thead>
              <tbody>{(data.appointments ?? []).filter((a: any) => !apptStatus || a.status === apptStatus).length === 0 && (
                <tr><td colSpan={5}>{t.noAppointments}</td></tr>)}
              {(data.appointments ?? []).filter((a: any) => !apptStatus || a.status === apptStatus).map((a: any) => (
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
            <div style={{ display: "flex", gap: 10, flexWrap: "wrap", marginBottom: 10 }}>
              <select value={reqStatus} onChange={(e) => setReqStatus(e.target.value)} style={{ maxWidth: 220 }} aria-label={t.filterBy}>
                <option value="">{t.allStatuses}</option>{["PENDING", "APPROVED", "FULFILLED", "REJECTED"].map((x) => <option key={x}>{x}</option>)}
              </select>
              <select value={reqBlood} onChange={(e) => setReqBlood(e.target.value)} style={{ maxWidth: 200 }} aria-label={t.filterBy}>
                <option value="">{t.allBloodTypes}</option>{BLOOD_TYPES.map((b) => <option key={b}>{b}</option>)}
              </select>
            </div>
            <table><thead><tr><th>{t.thHospital}</th><th>{t.thBlood}</th><th>{t.thUnits}</th><th>{t.thUrgency}</th><th>{t.thStatus}</th><th>{t.thChange}</th></tr></thead>
              <tbody>{(data.requests ?? []).filter((r: any) => (!reqStatus || r.status === reqStatus) && (!reqBlood || r.bloodType === reqBlood)).length === 0 && (
                <tr><td colSpan={6}>{t.noRequests}</td></tr>)}
              {(data.requests ?? []).filter((r: any) => (!reqStatus || r.status === reqStatus) && (!reqBlood || r.bloodType === reqBlood)).map((r: any) => (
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
              <input placeholder={t.initialPassword} type="password" required autoComplete="new-password" onChange={set("password")} />
              <button>{t.createUser}</button>
            </form>
            <table><thead><tr><th>{t.thName}</th><th>{t.thEmail}</th><th>{t.thRole}</th><th>{t.thPhone}</th><th>{t.thActive}</th><th></th></tr></thead>
              <tbody>{(data.users ?? []).length === 0 && (
                <tr><td colSpan={6}>{t.noUsers}</td></tr>)}
              {(data.users ?? []).map((u: any) => (
                <tr key={u.id}><td>{u.name}</td><td>{u.email}</td><td><span className="badge">{u.role}</span></td><td>{u.phone ?? ""}</td>
                <td>{u.active ? t.yes : t.no}</td>
                <td><button className="ghost small" onClick={() => patch("/api/users", { id: u.id, active: !u.active })}>{u.active ? t.deactivate : t.activate}</button></td></tr>
              ))}</tbody></table>
          </>
        )}

        {canView && tab === "profile" && (
          <>
            <h2>{t.profileTitle}</h2>
            <form className="card login-form" style={{ maxWidth: 520 }} onSubmit={saveProfile}>
              <label>{t.name}<input defaultValue={profile?.name ?? user.name} onChange={set("name")} /></label>
              <label>{t.email} <small>({t.emailLocked})</small><input value={user.email} disabled /></label>
              <label>{t.phone}<input defaultValue={profile?.phone ?? ""} onChange={set("phone")} /></label>
              {user.role === "DONOR" && (<>
                <label>{t.bloodType}
                  <select defaultValue={profile?.bloodType ?? "O+"} onChange={set("bloodType")}>
                    {BLOOD_TYPES.map((b) => <option key={b}>{b}</option>)}
                  </select></label>
                <label>{t.city}<input defaultValue={profile?.city ?? ""} onChange={set("city")} /></label>
              </>)}
              <label>{t.currentPassword}<input type="password" autoComplete="current-password" onChange={set("currentPassword")} /></label>
              <label>{t.changePassword}<input type="password" autoComplete="new-password" onChange={set("password")} /></label>
              <button type="submit">{t.saveProfile}</button>
            </form>
            {user.role === "DONOR" && (
              <div className="card" style={{ marginTop: 16, maxWidth: 720 }}>
                <h3>{t.donationHistory}</h3>
                {(data.appointments ?? []).length === 0 ? <p style={{ fontSize: 14 }}>{t.noHistory}</p> : (
                  <table><thead><tr><th>{t.thDate}</th><th>{t.thTime}</th><th>{t.thStatus}</th></tr></thead>
                  <tbody>{[...(data.appointments ?? [])].sort((a: any, b: any) => String(b.date).localeCompare(String(a.date))).map((a: any) => (
                    <tr key={a.id}><td>{a.date}</td><td>{a.time}</td><td><span className="badge">{a.status}</span></td></tr>
                  ))}</tbody></table>
                )}
              </div>
            )}
          </>
        )}

      </main>
    </>
  );
}
