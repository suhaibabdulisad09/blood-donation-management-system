// Clearly labelled SAMPLE data (tusaale). Used by the seed script and as an
// in-memory fallback when DATABASE_URL is not configured yet, so the app can
// still be demonstrated. Real data lives in PostgreSQL via Prisma.
export const BLOOD_TYPES = ["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-"];

export type SampleUser = { id: number; name: string; email: string; role: string; phone: string; active: boolean };
export type SampleDonor = { id: number; fullName: string; bloodType: string; phone: string; email: string; city: string; lastDonation: string | null };
export type SampleAppointment = { id: number; donorId: number; donorName: string; date: string; time: string; status: string; notes: string };
export type SampleStock = { id: number; bloodType: string; units: number };
export type SampleRequest = { id: number; hospitalName: string; bloodType: string; units: number; urgency: string; status: string; createdAt: string; requestedByEmail: string };

const g = globalThis as unknown as { __sample?: any };
if (!g.__sample) {
  g.__sample = {
    users: [
      { id: 1, name: "Admin Tusaale", email: "admin@demo.so", role: "ADMIN", phone: "0610000001", active: true },
      { id: 2, name: "Staff Tusaale", email: "staff@demo.so", role: "STAFF", phone: "0610000002", active: true },
      { id: 3, name: "Hospital Tusaale", email: "hospital@demo.so", role: "HOSPITAL", phone: "0610000003", active: true },
      { id: 4, name: "Donor Tusaale", email: "donor@demo.so", role: "DONOR", phone: "0610000004", active: true },
    ] as SampleUser[],
    donors: [
      { id: 1, fullName: "Axmed Cali (tusaale)", bloodType: "O+", phone: "0611111111", email: "axmed@demo.so", city: "Hargeysa", lastDonation: "2026-10-01" },
      { id: 2, fullName: "Faadumo Yuusuf (tusaale)", bloodType: "A+", phone: "0612222222", email: "faadumo@demo.so", city: "Hargeysa", lastDonation: null },
      { id: 4, fullName: "Donor Tusaale", bloodType: "O+", phone: "0610000004", email: "donor@demo.so", city: "Hargeysa", lastDonation: null },
      { id: 3, fullName: "Maxamed Warsame (tusaale)", bloodType: "B-", phone: "0613333333", email: "maxamed@demo.so", city: "Burco", lastDonation: "2026-09-15" },
    ] as SampleDonor[],
    appointments: [
      { id: 1, donorId: 1, donorName: "Axmed Cali (tusaale)", date: "2026-12-28", time: "09:00", status: "CONFIRMED", notes: "Ballan tusaale" },
      { id: 2, donorId: 2, donorName: "Faadumo Yuusuf (tusaale)", date: "2026-12-29", time: "10:30", status: "PENDING", notes: "" },
      { id: 3, donorId: 4, donorName: "Donor Tusaale", date: "2026-12-30", time: "09:30", status: "CONFIRMED", notes: "Ballankaaga tusaale" },
    ] as SampleAppointment[],
    stock: BLOOD_TYPES.map((bloodType, i) => ({ id: i + 1, bloodType, units: [24, 6, 18, 3, 9, 2, 32, 5][i] })) as SampleStock[],
    requests: [
      { id: 1, hospitalName: "Isbitaalka Guud (tusaale)", bloodType: "O+", units: 4, urgency: "HIGH", status: "PENDING", createdAt: "2026-12-22", requestedByEmail: "hospital@demo.so" },
      { id: 2, hospitalName: "Isbitaalka Carruurta (tusaale)", bloodType: "A+", units: 2, urgency: "NORMAL", status: "APPROVED", createdAt: "2026-12-21", requestedByEmail: "other-hospital@demo.so" },
    ] as SampleRequest[],
    nextId: 100,
  };
}
export const sample = g.__sample;
export const DEMO_PASSWORD = "demo123"; // demo only, shown on the login page
