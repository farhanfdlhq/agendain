import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { serverError } from "@/lib/security";
import { requirePermission } from "@/lib/rbac";
import { LabelTugasSchema } from "@/lib/tasks";
import { namaSudahAda } from "@/lib/tasks-server";

type Ctx = { params: Promise<{ id: string }> };

const idDari = async (ctx: Ctx) => {
  const n = Number((await ctx.params).id);
  return Number.isInteger(n) && n > 0 ? n : null;
};
const tidakAda = () => NextResponse.json({ error: "Label tidak ditemukan." }, { status: 404 });

export async function PUT(req: Request, ctx: Ctx) {
  try {
    const gate = await requirePermission(req, "PUT /api/tugas/label/[id]", "tugas_manage");
    if (gate.denied) return gate.denied;
    const id = await idDari(ctx);
    if (!id || !(await prisma.taskLabel.count({ where: { id } }))) return tidakAda();

    const parsed = LabelTugasSchema.safeParse(await req.json().catch(() => null));
    if (!parsed.success) return NextResponse.json({ error: "Nama label harus diisi (maks. 40 karakter) dan warnanya dipilih dari daftar." }, { status: 400 });

    const label = await prisma.taskLabel.update({ where: { id }, data: parsed.data, select: { id: true, nama: true, warna: true } });
    return NextResponse.json(label);
  } catch (error) {
    if (namaSudahAda(error)) return NextResponse.json({ error: "Label dengan nama itu sudah ada." }, { status: 409 });
    return serverError("tugas/label/[id]", error);
  }
}

// Menghapus label hanya melepasnya dari tugas; tugasnya tetap ada.
export async function DELETE(req: Request, ctx: Ctx) {
  try {
    const gate = await requirePermission(req, "DELETE /api/tugas/label/[id]", "tugas_manage");
    if (gate.denied) return gate.denied;
    const id = await idDari(ctx);
    if (!id || !(await prisma.taskLabel.count({ where: { id } }))) return tidakAda();

    await prisma.taskLabel.delete({ where: { id } });
    return NextResponse.json({ ok: true });
  } catch (error) {
    return serverError("tugas/label/[id]", error);
  }
}
