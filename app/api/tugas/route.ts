import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getClientIp, serverError } from "@/lib/security";
import { requirePermission } from "@/lib/rbac";
import { logAudit } from "@/lib/audit";
import { TugasSchema, cuplikan, keTanggalDb, rentangValid } from "@/lib/tasks";
import { PILIH_RINGKAS, cekRelasi, dataSelesai, hubungkan, ringkas } from "@/lib/tasks-server";

// Satu muatan untuk halaman Tugas: tugas + daftar anggota, label, dan trip
// untuk pilihan di form. Tim kecil (±8 orang), jadi tanpa paginasi.
export async function GET(req: Request) {
  try {
    const gate = await requirePermission(req, "GET /api/tugas", "tugas_manage");
    if (gate.denied) return gate.denied;

    const [tugas, anggota, label, trip, wadah] = await Promise.all([
      prisma.task.findMany({ select: PILIH_RINGKAS, orderBy: { createdAt: "desc" } }),
      prisma.adminUser.findMany({ select: { id: true, nama: true, avatar: true }, orderBy: { nama: "asc" } }),
      prisma.taskLabel.findMany({
        select: { id: true, nama: true, warna: true, _count: { select: { tasks: true } } },
        orderBy: { nama: "asc" },
      }),
      prisma.openTrip.findMany({ select: { id: true, nama: true }, orderBy: { createdAt: "desc" } }),
      // Urutan kolom diatur lewat menu wadah; wadah baru masuk paling kanan.
      prisma.taskBucket.findMany({ select: { id: true, nama: true }, orderBy: [{ urutan: "asc" }, { id: "asc" }] }),
    ]);

    return NextResponse.json({
      tugas: tugas.map(ringkas),
      anggota,
      label: label.map(({ _count, ...l }) => ({ ...l, dipakai: _count.tasks })),
      trip,
      wadah,
      saya: gate.actor.userId,
    });
  } catch (error) {
    return serverError("tugas", error);
  }
}

export async function POST(req: Request) {
  try {
    const gate = await requirePermission(req, "POST /api/tugas", "tugas_manage");
    if (gate.denied) return gate.denied;

    const parsed = TugasSchema.safeParse(await req.json().catch(() => null));
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Data tidak valid.", fieldErrors: parsed.error.flatten().fieldErrors },
        { status: 400 },
      );
    }
    const d = parsed.data;
    if (!rentangValid(d.mulai, d.jatuhTempo)) {
      return NextResponse.json({ error: "Tanggal mulai tidak boleh sesudah tenggat." }, { status: 400 });
    }
    const relasiSalah = await cekRelasi(d);
    if (relasiSalah) return NextResponse.json({ error: relasiSalah }, { status: 400 });

    const status = d.status ?? "belum";
    const created = await prisma.task.create({
      data: {
        judul: d.judul,
        deskripsi: d.deskripsi || null,
        cuplikan: cuplikan(d.deskripsi),
        status,
        prioritas: d.prioritas ?? "sedang",
        mulai: d.mulai ? keTanggalDb(d.mulai) : null,
        jatuhTempo: d.jatuhTempo ? keTanggalDb(d.jatuhTempo) : null,
        ...dataSelesai(status, gate.actor.userId),
        openTripId: d.openTripId ?? null,
        wadahId: d.wadahId ?? null,
        checklistDiPapan: d.checklistDiPapan ?? false,
        dibuatOlehId: gate.actor.userId,
        assignees: { connect: hubungkan(d.assigneeIds ?? []) },
        labels: { connect: hubungkan(d.labelIds ?? []) },
        checklist: { create: (d.checklist ?? []).map((c, urutan) => ({ ...c, urutan })) },
      },
      select: PILIH_RINGKAS,
    });

    await logAudit({
      action: "task.create",
      actorId: gate.actor.userId,
      actorEmail: gate.actor.email,
      targetType: "Task",
      targetId: created.id,
      detail: { judul: created.judul },
      ip: getClientIp(req),
      userAgent: req.headers.get("user-agent"),
    });

    return NextResponse.json(ringkas(created), { status: 201 });
  } catch (error) {
    return serverError("tugas", error);
  }
}
