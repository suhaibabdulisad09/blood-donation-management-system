"use client";

import { useEffect, useState } from "react";
import Link from "next/link";

const BLOOD_TYPES = ["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-"];
const TABS = [
  { href: "/", label: "Dashboard", key: "dashboard" },
  { href: "/donors", label: "Deeq-bixiyeyaal", key: "donors" },
  { href: "/appointments", label: "Ballamo", key: "appointments" },
  { href: "/requests", label: "Codsiyo Isbitaal", key: "requests" },
  { href: "/users", label: "Users", key: "users" },
  { href: "/architecture", label: "System Architecture", key: "architecture" },
  { href: "/login", label: "Login", key: "login" },
];

async function api(path: string, options?: RequestInit) {
  const res = await fetch(path, { headers: { "Content-Type": "application/json" }, ...options });
  return res.json();
}

export default function App({ tab }: { tab: string }) {
  const [user, setUser] = useState<any>(null);
  const [data, setData] = useState<any>({});
  const [msg, setMsg] = useState("");
  const [form, setForm] = useState<any>({});
  const [q, setQ] = useState("");

  async function load() {
    const [dash, donors, appts, reqs, users] = await Promise.all([
      api("/api/dashboard"), api("/api/donors?q=" + encodeURIComponent(q)),
      api("/api/appointments"), api("/api/requests"), api("/api/users"),
    ]);
    setData({ dash, donors: donors.donors ?? [], appointments: appts.appointments ?? [], requests: reqs.requests ?? [], users: users.users ?? [] });
  }
  useEffect(() => {
    const saved = localStorage.getItem("bdms-user");
    if (saved) setUser(JSON.parse(saved));
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [q]);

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

  return (
    <>
      <header className="top">
        <div>
          <h1>🩸 Blood Donation Management System</h1>
          <p>Nidaamka Maareynta Dhiig-bixinta</p>
        </div>
        <div style={{ fontSize: 14 }}>
          {user ? <>Ku soo dhawoow, <b>{user.name}</b> <span className="badge">{user.role}</span>{" "}
            <button className="ghost small" onClick={() => { localStorage.removeItem("bdms-user"); setUser(null); }}>Ka bax</button></>
            : <Link href="/login">Login →</Link>}
        </div>
      </header>
      <nav className="tabs">
        {TABS.map((t) => <Link key={t.key} href={t.href} className={tab === t.key ? "on" : ""}>{t.label}</Link>)}
      </nav>
      <main>
        {data.dash?.source === "sample" && tab !== "architecture" && (
          <div className="banner">⚠️ Xog <b>tusaale (sample)</b> ah ayaa muuqata — database-ka weli lama xirin. Markaad DATABASE_URL dejiso oo seed-gareyso, xogta PostgreSQL ayaa muuqan doonta.</div>
        )}
        {msg && <div className="banner">{msg}</div>}

        {tab === "login" && (
          <section className="card" style={{ maxWidth: 440, margin: "30px auto" }}>
            <h3>Login (demo)</h3>
            <p style={{ fontSize: 14 }}>Users-ka tusaalaha ah — password-ka dhammaan: <b>demo123</b><br />
            admin@demo.so · staff@demo.so · hospital@demo.so · donor@demo.so</p>
            <div className="formgrid" style={{ gridTemplateColumns: "1fr" }}>
              <input placeholder="Email" onChange={set("email")} />
              <input placeholder="Password" type="password" onChange={set("password")} />
              <button onClick={async () => {
                const r = await api("/api/auth/login", { method: "POST", body: JSON.stringify({ email: form.email, password: form.password }) });
                if (r.user) { localStorage.setItem("bdms-user", JSON.stringify(r.user)); setUser(r.user); setMsg("Waad gashay: " + r.user.name + " (" + r.user.role + ")"); }
                else setMsg(r.error ?? "Login waa fashilmay");
              }}>Gal</button>
            </div>
          </section>
        )}

        {tab === "dashboard" && (
          <>
            <h2>Dashboard — Kaydka Dhiigga</h2>
            <div className="grid" style={{ marginBottom: 16 }}>
              <div className="card"><h3>Deeq-bixiyeyaal</h3><div className="big">{stats.donors ?? "…"}</div></div>
              <div className="card"><h3>Ballamo firfircoon</h3><div className="big">{stats.appointments ?? "…"}</div></div>
              <div className="card"><h3>Codsiyo furan</h3><div className="big">{stats.requests ?? "…"}</div></div>
              <div className="card"><h3>Users</h3><div className="big">{stats.users ?? "…"}</div></div>
            </div>
            <div className="grid">
              {stock.map((s: any) => (
                <div className="card" key={s.bloodType}>
                  <h3>{s.bloodType}</h3>
                  <div className="big">{s.units} <small style={{ fontSize: 14 }}>units</small></div>
                  <div className="bar"><div style={{ width: Math.min(100, (s.units / maxUnits) * 100) + "%" }} /></div>
                  {s.units <= 5 ? <span className="low">⚠️ Kaydku wuu yar yahay!</span> : <span className="ok">Kaydku waa fiican yahay</span>}
                  <div style={{ display: "flex", gap: 6, marginTop: 10 }}>
                    <button className="small" onClick={() => patch("/api/stock", { bloodType: s.bloodType, delta: 1 })}>+1 deeq</button>
                    <button className="ghost small" onClick={() => patch("/api/stock", { bloodType: s.bloodType, delta: -1 })}>−1 bixi</button>
                  </div>
                </div>
              ))}
            </div>
          </>
        )}

        {tab === "donors" && (
          <>
            <h2>Deeq-bixiyeyaasha (Donors)</h2>
            <input placeholder="Raadi magac, telefoon ama blood type…" value={q} onChange={(e) => setQ(e.target.value)} style={{ maxWidth: 380 }} />
            <form className="row" onSubmit={(e) => { e.preventDefault(); submit("/api/donors", form, "Deeq-bixiyaha waa la diiwaangeliyay ✅"); }}>
              <input placeholder="Magaca oo buuxa" required onChange={set("fullName")} />
              <select required onChange={set("bloodType")} defaultValue=""><option value="" disabled>Blood type</option>{BLOOD_TYPES.map((b) => <option key={b}>{b}</option>)}</select>
              <input placeholder="Telefoon" required onChange={set("phone")} />
              <input placeholder="Email" onChange={set("email")} />
              <input placeholder="Magaalo" onChange={set("city")} />
              <button>Diiwaangeli</button>
            </form>
            <table><thead><tr><th>Magac</th><th>Blood</th><th>Telefoon</th><th>Magaalo</th><th></th></tr></thead>
              <tbody>{(data.donors ?? []).map((d: any) => (
                <tr key={d.id}><td>{d.fullName}</td><td><span className="badge">{d.bloodType}</span></td><td>{d.phone}</td><td>{d.city ?? ""}</td>
                <td><button className="ghost small" onClick={async () => { await api("/api/donors?id=" + d.id, { method: "DELETE" }); load(); }}>Tirtir</button></td></tr>
              ))}</tbody></table>
          </>
        )}

        {tab === "appointments" && (
          <>
            <h2>Ballamaha (Appointments)</h2>
            <form className="row" onSubmit={(e) => { e.preventDefault(); submit("/api/appointments", form, "Ballanta waa la qabsaday ✅"); }}>
              <select required onChange={set("donorId")} defaultValue=""><option value="" disabled>Dooro deeq-bixiye</option>
                {(data.donors ?? []).map((d: any) => <option key={d.id} value={d.id}>{d.fullName} ({d.bloodType})</option>)}</select>
              <input type="date" required onChange={set("date")} />
              <input type="time" required onChange={set("time")} />
              <input placeholder="Xusuusin (notes)" onChange={set("notes")} />
              <button>Ballan qabo</button>
            </form>
            <table><thead><tr><th>Deeq-bixiye</th><th>Taariikh</th><th>Waqti</th><th>Xaalad</th><th>Beddel xaaladda</th></tr></thead>
              <tbody>{(data.appointments ?? []).map((a: any) => (
                <tr key={a.id}><td>{a.donorName}</td><td>{a.date}</td><td>{a.time}</td><td><span className="badge">{a.status}</span></td>
                <td><select value={a.status} onChange={(e) => patch("/api/appointments", { id: a.id, status: e.target.value })} style={{ width: "auto", padding: 5 }}>
                  {["PENDING", "CONFIRMED", "COMPLETED", "CANCELLED"].map((s) => <option key={s}>{s}</option>)}</select></td></tr>
              ))}</tbody></table>
          </>
        )}

        {tab === "requests" && (
          <>
            <h2>Codsiyada Isbitaalka (Hospital Requests)</h2>
            <form className="row" onSubmit={(e) => { e.preventDefault(); submit("/api/requests", form, "Codsiga waa la gudbiyay ✅"); }}>
              <input placeholder="Magaca isbitaalka" required onChange={set("hospitalName")} />
              <select required onChange={set("bloodType")} defaultValue=""><option value="" disabled>Blood type</option>{BLOOD_TYPES.map((b) => <option key={b}>{b}</option>)}</select>
              <input placeholder="Units" type="number" min="1" required onChange={set("units")} />
              <select onChange={set("urgency")} defaultValue="NORMAL"><option>NORMAL</option><option>HIGH</option><option>URGENT</option></select>
              <button>Codso</button>
            </form>
            <table><thead><tr><th>Isbitaal</th><th>Blood</th><th>Units</th><th>Degdeg</th><th>Xaalad</th><th>Beddel</th></tr></thead>
              <tbody>{(data.requests ?? []).map((r: any) => (
                <tr key={r.id}><td>{r.hospitalName}</td><td><span className="badge">{r.bloodType}</span></td><td>{r.units}</td><td>{r.urgency}</td>
                <td><span className="badge">{r.status}</span></td>
                <td><select value={r.status} onChange={(e) => patch("/api/requests", { id: r.id, status: e.target.value })} style={{ width: "auto", padding: 5 }}>
                  {["PENDING", "APPROVED", "FULFILLED", "REJECTED"].map((s) => <option key={s}>{s}</option>)}</select></td></tr>
              ))}</tbody></table>
            <p style={{ fontSize: 13 }}>Marka xaaladdu noqoto <b>FULFILLED</b>, units-ka si toos ah ayaa kaydka dhiigga looga jaraa.</p>
          </>
        )}

        {tab === "users" && (
          <>
            <h2>Users &amp; Roles</h2>
            <div className="grid" style={{ marginBottom: 16 }}>
              {[["ADMIN", "Maamule — wax walba, warbixino iyo users"], ["STAFF", "Shaqaalaha xarunta — donors, ballamo, kayd"],
                ["HOSPITAL", "Shaqaalaha isbitaalka — codsiyo gudbi oo la soco"], ["DONOR", "Deeq-bixiye — isdiiwaangeli, ballan qabo"]]
                .map(([role, desc]) => <div className="card" key={role}><h3>{role}</h3><p style={{ fontSize: 14 }}>{desc}</p></div>)}
            </div>
            <form className="row" onSubmit={(e) => { e.preventDefault(); submit("/api/users", form, "User-ka waa la abuuray ✅"); }}>
              <input placeholder="Magac" required onChange={set("name")} />
              <input placeholder="Email" required onChange={set("email")} />
              <select required onChange={set("role")} defaultValue=""><option value="" disabled>Role</option>
                {["ADMIN", "STAFF", "HOSPITAL", "DONOR"].map((r) => <option key={r}>{r}</option>)}</select>
              <input placeholder="Telefoon" onChange={set("phone")} />
              <button>Abuur user</button>
            </form>
            <table><thead><tr><th>Magac</th><th>Email</th><th>Role</th><th>Telefoon</th><th>Active</th><th></th></tr></thead>
              <tbody>{(data.users ?? []).map((u: any) => (
                <tr key={u.id}><td>{u.name}</td><td>{u.email}</td><td><span className="badge">{u.role}</span></td><td>{u.phone ?? ""}</td>
                <td>{u.active ? "Haa" : "Maya"}</td>
                <td><button className="ghost small" onClick={() => patch("/api/users", { id: u.id, active: !u.active })}>{u.active ? "Xir" : "Fur"}</button></td></tr>
              ))}</tbody></table>
          </>
        )}

        {tab === "architecture" && (
          <>
            <h2>System Architecture — Frontend, Backend &amp; Database</h2>
            <div className="arch"><span>User</span><i>→</i><span>Frontend (Next.js / React)</span><i>→</i><span>Backend API (Next.js API Routes)</span><i>→</i><span>Prisma ORM</span><i>→</i><span>PostgreSQL Database</span></div>
            <div className="grid">
              <div className="card"><h3>Frontend</h3><p>Next.js App Router + React (TypeScript). Bogagga: Dashboard, Donors, Appointments, Requests, Users, Login, Architecture. UI-gu wuxuu API-ga ka soo qaataa xogta (fetch).</p></div>
              <div className="card"><h3>Backend / API</h3><p>Next.js API Routes: <code>/api/auth/login</code>, <code>/api/donors</code>, <code>/api/appointments</code>, <code>/api/stock</code>, <code>/api/requests</code>, <code>/api/users</code>, <code>/api/dashboard</code>. CRUD: GET, POST, PATCH, DELETE.</p></div>
              <div className="card"><h3>Database</h3><p>PostgreSQL + Prisma ORM. Schema: <code>prisma/schema.prisma</code>. Xiriirka DATABASE_URL wuxuu ku jiraa <code>.env</code> (local) ama Vercel Environment Variables.</p></div>
            </div>
            <h3 style={{ marginTop: 24 }}>Database Tables</h3>
            <table><thead><tr><th>Table</th><th>Fields</th><th>Relationships</th></tr></thead><tbody>
              <tr><td><b>users</b></td><td>id, name, email, passwordHash, role (ADMIN/STAFF/HOSPITAL/DONOR), phone, active</td><td>1 user → 1 donor; 1 user → many hospital_requests</td></tr>
              <tr><td><b>donors</b></td><td>id, fullName, bloodType, phone, email, city, lastDonation, userId (FK)</td><td>1 donor → many appointments</td></tr>
              <tr><td><b>appointments</b></td><td>id, donorId (FK), date, time, status, notes</td><td>many appointments → 1 donor</td></tr>
              <tr><td><b>blood_stock</b></td><td>id, bloodType (unique), units, updatedAt</td><td>—</td></tr>
              <tr><td><b>hospital_requests</b></td><td>id, hospitalName, bloodType, units, urgency, status, requestedById (FK)</td><td>many requests → 1 user</td></tr>
            </tbody></table>
            <h3 style={{ marginTop: 24 }}>Sida xogtu u socoto (example)</h3>
            <pre>{`Isbitaalku codsi gudbiyaa (Frontend form)
  → POST /api/requests (Backend)
  → Prisma: hospitalRequest.create() (ORM)
  → PostgreSQL: INSERT INTO hospital_requests ...
Marka status = FULFILLED:
  → Backend wuxuu units-ka ka jaraa blood_stock (transaction)`}</pre>
          </>
        )}
      </main>
    </>
  );
}
