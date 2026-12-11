import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { serverError } from "@/lib/security";
import { requirePermission } from "@/lib/rbac";
import { WadahTugasSchema } from "@/lib/tasks";
import { namaSudahAda } from "@/lib/tasks-server";

export async function POST(req: Request) {
  try {
    const gate = await requirePermission(req, "POST /api/tugas/wadah", "tugas_manage");
    if (gate.denied) return gate.denied;

    const parsed = WadahTugasSchema.safeParse(await req.json().catch(() => null));
    if (!parsed.success) return NextResponse.json({ error: "Nama wadah harus diisi." }, { status: 400 });

    // Wadah baru masuk paling kanan, seperti "Tambahkan wadah baru" di Planner.
    const { _max } = await prisma.taskBucket.aggregate({ _max: { urutan: true } });
    const wadah = await prisma.taskBucket.create({
      data: { ...parsed.data, urutan: (_max.urutan ?? -1) + 1 },
      select: { id: true, nama: true },
    });
    return NextResponse.json(wadah, { status: 201 });
  } catch (error) {
    if (namaSudahAda(error)) return NextResponse.json({ error: "Wadah dengan nama itu sudah ada." }, { status: 409 });
    return serverError("tugas/wadah", error);
  }
}
