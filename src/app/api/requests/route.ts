export const dynamic = "force-dynamic";
import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { sample } from "@/lib/sample";

export async function GET() {
  try {
    const rows = await prisma.hospitalRequest.findMany({ orderBy: { createdAt: "desc" } });
    if (rows.length === 0) throw new Error("empty");
    return NextResponse.json({
      requests: rows.map((r) => ({ id: r.id, hospitalName: r.hospitalName, bloodType: r.bloodType, units: r.units, urgency: r.urgency, status: r.status, createdAt: r.createdAt.toISOString().slice(0, 10) })),
      source: "database",
    });
  } catch {
    return NextResponse.json({ requests: sample.requests, source: "sample" });
  }
}

export async function POST(req: Request) {
  const body = await req.json().catch(() => ({}));
  if (!body.hospitalName || !body.bloodType || !body.units)
    return NextResponse.json({ error: "Isbitaal, blood type iyo units waa loo baahan yahay" }, { status: 400 });
  try {
    const r = await prisma.hospitalRequest.create({
      data: { hospitalName: body.hospitalName, bloodType: body.bloodType, units: Number(body.units), urgency: body.urgency || "NORMAL" },
    });
    return NextResponse.json({ request: r }, { status: 201 });
  } catch {
    const request = { id: sample.nextId++, hospitalName: body.hospitalName, bloodType: body.bloodType, units: Number(body.units), urgency: body.urgency || "NORMAL", status: "PENDING", createdAt: new Date().toISOString().slice(0, 10) };
    sample.requests.unshift(request);
    return NextResponse.json({ request, demo: true }, { status: 201 });
  }
}

// Change status; when FULFILLED, deduct units from blood stock.
export async function PATCH(req: Request) {
  const { id, status } = await req.json().catch(() => ({}));
  try {
    const existing = await prisma.hospitalRequest.findUnique({ where: { id: Number(id) } });
    if (!existing) throw new Error("missing");
    await prisma.$transaction(async (tx) => {
      await tx.hospitalRequest.update({ where: { id: Number(id) }, data: { status } });
      if (status === "FULFILLED" && existing.status !== "FULFILLED") {
        const stock = await tx.bloodStock.findUnique({ where: { bloodType: existing.bloodType } });
        await tx.bloodStock.update({
          where: { bloodType: existing.bloodType },
          data: { units: Math.max(0, (stock?.units ?? 0) - existing.units) },
        });
      }
    });
  } catch {
    const r = sample.requests.find((x: any) => x.id === Number(id));
    if (r) {
      if (status === "FULFILLED" && r.status !== "FULFILLED") {
        const stock = sample.stock.find((s: any) => s.bloodType === r.bloodType);
        if (stock) stock.units = Math.max(0, stock.units - r.units);
      }
      r.status = status;
    }
  }
  return NextResponse.json({ ok: true });
}
