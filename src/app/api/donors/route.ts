export const dynamic = "force-dynamic";
import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { sample } from "@/lib/sample";

export async function GET(req: Request) {
  const q = new URL(req.url).searchParams.get("q")?.toLowerCase() ?? "";
  try {
    const donors = await prisma.donor.findMany({ orderBy: { createdAt: "desc" } });
    if (donors.length === 0) throw new Error("empty");
    return NextResponse.json({ donors: donors.filter((d) => JSON.stringify(d).toLowerCase().includes(q)), source: "database" });
  } catch {
    return NextResponse.json({ donors: sample.donors.filter((d: any) => JSON.stringify(d).toLowerCase().includes(q)), source: "sample" });
  }
}

export async function POST(req: Request) {
  const body = await req.json().catch(() => ({}));
  if (!body.fullName || !body.bloodType || !body.phone)
    return NextResponse.json({ error: "Magac, blood type iyo telefoon waa loo baahan yahay" }, { status: 400 });
  try {
    const donor = await prisma.donor.create({
      data: { fullName: body.fullName, bloodType: body.bloodType, phone: body.phone, email: body.email || null, city: body.city || null },
    });
    return NextResponse.json({ donor }, { status: 201 });
  } catch {
    const donor = { id: sample.nextId++, fullName: body.fullName, bloodType: body.bloodType, phone: body.phone, email: body.email || "", city: body.city || "", lastDonation: null };
    sample.donors.unshift(donor);
    return NextResponse.json({ donor, demo: true }, { status: 201 });
  }
}

export async function DELETE(req: Request) {
  const id = Number(new URL(req.url).searchParams.get("id"));
  try {
    await prisma.donor.delete({ where: { id } });
  } catch {
    sample.donors = sample.donors.filter((d: any) => d.id !== id);
  }
  return NextResponse.json({ ok: true });
}
