import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { serverError } from "@/lib/security";
import { requirePermission } from "@/lib/rbac";
import { GeserWadahSchema, WadahTugasSchema } from "@/lib/tasks";
import { namaSudahAda } from "@/lib/tasks-server";

type Ctx = { params: Promise<{ id: string }> };

const idDari = async (ctx: Ctx) => {
  const n = Number((await ctx.params).id);
  return Number.isInteger(n) && n > 0 ? n : null;
};
const tidakAda = () => NextResponse.json({ error: "Wadah tidak ditemukan." }, { status: 404 });

export async function PUT(req: Request, ctx: Ctx) {
  try {
    const gate = await requirePermission(req, "PUT /api/tugas/wadah/[id]", "tugas_manage");
    if (gate.denied) return gate.denied;
    const id = await idDari(ctx);
    if (!id || !(await prisma.taskBucket.count({ where: { id } }))) return tidakAda();

    const parsed = WadahTugasSchema.safeParse(await req.json().catch(() => null));
    if (!parsed.success) return NextResponse.json({ error: "Nama wadah harus diisi." }, { status: 400 });

    const wadah = await prisma.taskBucket.update({ where: { id }, data: parsed.data, select: { id: true, nama: true } });
    return NextResponse.json(wadah);
  } catch (error) {
    if (namaSudahAda(error)) return NextResponse.json({ error: "Wadah dengan nama itu sudah ada." }, { status: 409 });
    return serverError("tugas/wadah/[id]", error);
  }
}

// Pindahkan kolom wadah satu langkah ke kiri/kanan. Seluruh urutan ditulis
// ulang 0..n agar wadah lama (urutan sama-sama 0) tetap konsisten.
export async function PATCH(req: Request, ctx: Ctx) {
  try {
    const gate = await requirePermission(req, "PATCH /api/tugas/wadah/[id]", "tugas_manage");
    if (gate.denied) return gate.denied;
    const id = await idDari(ctx);
    if (!id) return tidakAda();

    const parsed = GeserWadahSchema.safeParse(await req.json().catch(() => null));
    if (!parsed.success) return NextResponse.json({ error: "Arah harus kiri atau kanan." }, { status: 400 });

    const semua = await prisma.taskBucket.findMany({ select: { id: true }, orderBy: [{ urutan: "asc" }, { id: "asc" }] });
    const i = semua.findIndex((w) => w.id === id);
    if (i < 0) return tidakAda();
    const j = parsed.data.arah === "kiri" ? i - 1 : i + 1;
    if (j < 0 || j >= semua.length) return NextResponse.json({ ok: true });

    [semua[i], semua[j]] = [semua[j], semua[i]];
    await prisma.$transaction(semua.map((w, urutan) => prisma.taskBucket.update({ where: { id: w.id }, data: { urutan } })));
    return NextResponse.json({ ok: true });
  } catch (error) {
    return serverError("tugas/wadah/[id]", error);
  }
}

// Menghapus wadah tidak menghapus tugasnya: tugas pindah ke "Tanpa wadah".
export async function DELETE(req: Request, ctx: Ctx) {
  try {
    const gate = await requirePermission(req, "DELETE /api/tugas/wadah/[id]", "tugas_manage");
    if (gate.denied) return gate.denied;
    const id = await idDari(ctx);
    if (!id || !(await prisma.taskBucket.count({ where: { id } }))) return tidakAda();

    await prisma.taskBucket.delete({ where: { id } });
    return NextResponse.json({ ok: true });
  } catch (error) {
    return serverError("tugas/wadah/[id]", error);
  }
}
