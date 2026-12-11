import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { serverError } from "@/lib/security";
import { requirePermission } from "@/lib/rbac";
import { LabelTugasSchema } from "@/lib/tasks";
import { namaSudahAda } from "@/lib/tasks-server";

export async function POST(req: Request) {
  try {
    const gate = await requirePermission(req, "POST /api/tugas/label", "tugas_manage");
    if (gate.denied) return gate.denied;

    const parsed = LabelTugasSchema.safeParse(await req.json().catch(() => null));
    if (!parsed.success) return NextResponse.json({ error: "Nama label harus diisi (maks. 40 karakter) dan warnanya dipilih dari daftar." }, { status: 400 });

    const label = await prisma.taskLabel.create({ data: parsed.data, select: { id: true, nama: true, warna: true } });
    return NextResponse.json({ ...label, dipakai: 0 }, { status: 201 });
  } catch (error) {
    if (namaSudahAda(error)) return NextResponse.json({ error: "Label dengan nama itu sudah ada." }, { status: 409 });
    return serverError("tugas/label", error);
  }
}
