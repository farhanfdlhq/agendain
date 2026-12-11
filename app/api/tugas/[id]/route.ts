import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getClientIp, serverError } from "@/lib/security";
import { requirePermission } from "@/lib/rbac";
import { logAudit } from "@/lib/audit";
import { TugasPatchSchema, cuplikan, dariTanggalDb, keTanggalDb, rentangValid } from "@/lib/tasks";
import { PILIH_LAMPIRAN, PILIH_RINGKAS, cekRelasi, dataSelesai, hubungkan, hapusBerkas, ringkas } from "@/lib/tasks-server";

type Ctx = { params: Promise<{ id: string }> };

const idDari = async (ctx: Ctx) => {
  const n = Number((await ctx.params).id);
  return Number.isInteger(n) && n > 0 ? n : null;
};

const tidakDitemukan = () => NextResponse.json({ error: "Tugas tidak ditemukan." }, { status: 404 });

export async function GET(req: Request, ctx: Ctx) {
  try {
    const gate = await requirePermission(req, "GET /api/tugas/[id]", "tugas_manage");
    if (gate.denied) return gate.denied;
    const id = await idDari(ctx);
    if (!id) return tidakDitemukan();

    const t = await prisma.task.findUnique({
      where: { id },
      select: {
        ...PILIH_RINGKAS,
        deskripsi: true,
        dibuatOleh: { select: { nama: true } },
        checklist: { select: { teks: true, selesai: true }, orderBy: { urutan: "asc" } },
        komentar: {
          select: { id: true, isi: true, createdAt: true, author: { select: { id: true, nama: true, avatar: true } } },
          orderBy: { createdAt: "asc" },
        },
        lampiran: { select: PILIH_LAMPIRAN, orderBy: { createdAt: "asc" } },
      },
    });
    if (!t) return tidakDitemukan();

    return NextResponse.json({
      ...ringkas(t),
      deskripsi: t.deskripsi,
      dibuatOleh: t.dibuatOleh?.nama ?? null,
      checklist: t.checklist,
      komentar: t.komentar,
      lampiran: t.lampiran,
      // Daftar lengkap menimpa filter diKartu di PILIH_RINGKAS, jadi pilih ulang di sini.
      lampiranKartu: t.lampiran.find((l) => l.diKartu) ?? null,
    });
  } catch (error) {
    return serverError("tugas/[id]", error);
  }
}

export async function PATCH(req: Request, ctx: Ctx) {
  try {
    const gate = await requirePermission(req, "PATCH /api/tugas/[id]", "tugas_manage");
    if (gate.denied) return gate.denied;
    const id = await idDari(ctx);
    if (!id) return tidakDitemukan();

    const parsed = TugasPatchSchema.safeParse(await req.json().catch(() => null));
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Data tidak valid.", fieldErrors: parsed.error.flatten().fieldErrors },
        { status: 400 },
      );
    }
    const d = parsed.data;

    const lama = await prisma.task.findUnique({
      where: { id },
      select: { judul: true, status: true, mulai: true, jatuhTempo: true },
    });
    if (!lama) return tidakDitemukan();

    // Rentang dicek terhadap gabungan nilai baru + lama (PATCH bisa hanya kirim satu tanggal).
    const mulai = d.mulai !== undefined ? d.mulai : dariTanggalDb(lama.mulai);
    const jatuhTempo = d.jatuhTempo !== undefined ? d.jatuhTempo : dariTanggalDb(lama.jatuhTempo);
    if (!rentangValid(mulai, jatuhTempo)) {
      return NextResponse.json({ error: "Tanggal mulai tidak boleh sesudah tenggat." }, { status: 400 });
    }
    const relasiSalah = await cekRelasi(d);
    if (relasiSalah) return NextResponse.json({ error: relasiSalah }, { status: 400 });

    const statusBerubah = d.status !== undefined && d.status !== lama.status;
    const updated = await prisma.task.update({
      where: { id },
      data: {
        ...(d.judul !== undefined && { judul: d.judul }),
        ...(d.deskripsi !== undefined && { deskripsi: d.deskripsi || null, cuplikan: cuplikan(d.deskripsi) }),
        ...(d.prioritas !== undefined && { prioritas: d.prioritas }),
        ...(d.mulai !== undefined && { mulai: d.mulai ? keTanggalDb(d.mulai) : null }),
        ...(d.jatuhTempo !== undefined && { jatuhTempo: d.jatuhTempo ? keTanggalDb(d.jatuhTempo) : null }),
        ...(d.openTripId !== undefined && { openTripId: d.openTripId }),
        ...(d.wadahId !== undefined && { wadahId: d.wadahId }),
        ...(d.checklistDiPapan !== undefined && { checklistDiPapan: d.checklistDiPapan }),
        ...(statusBerubah && { status: d.status, ...dataSelesai(d.status!, gate.actor.userId) }),
        ...(d.assigneeIds && { assignees: { set: hubungkan(d.assigneeIds) } }),
        ...(d.labelIds && { labels: { set: hubungkan(d.labelIds) } }),
        ...(d.checklist && {
          checklist: { deleteMany: {}, create: d.checklist.map((c, urutan) => ({ ...c, urutan })) },
        }),
      },
      select: PILIH_RINGKAS,
    });

    await logAudit({
      action: statusBerubah ? "task.status_change" : "task.update",
      actorId: gate.actor.userId,
      actorEmail: gate.actor.email,
      targetType: "Task",
      targetId: id,
      detail: {
        judul: updated.judul,
        kolom: Object.keys(d),
        ...(statusBerubah && { dari: lama.status, ke: d.status }),
      },
      ip: getClientIp(req),
      userAgent: req.headers.get("user-agent"),
    });

    return NextResponse.json(ringkas(updated));
  } catch (error) {
    return serverError("tugas/[id]", error);
  }
}

export async function DELETE(req: Request, ctx: Ctx) {
  try {
    const gate = await requirePermission(req, "DELETE /api/tugas/[id]", "tugas_manage");
    if (gate.denied) return gate.denied;
    const id = await idDari(ctx);
    if (!id) return tidakDitemukan();

    const lama = await prisma.task.findUnique({
      where: { id },
      select: { judul: true, lampiran: { select: { berkas: true } } },
    });
    if (!lama) return tidakDitemukan();
    await prisma.task.delete({ where: { id } });
    // Baris lampiran ikut terhapus (cascade); berkasnya di disk dihapus di sini.
    await hapusBerkas(lama.lampiran.map((l) => l.berkas));

    await logAudit({
      action: "task.delete",
      actorId: gate.actor.userId,
      actorEmail: gate.actor.email,
      targetType: "Task",
      targetId: id,
      detail: { judul: lama.judul },
      ip: getClientIp(req),
      userAgent: req.headers.get("user-agent"),
    });

    return NextResponse.json({ ok: true });
  } catch (error) {
    return serverError("tugas/[id]", error);
  }
}
