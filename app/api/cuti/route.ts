import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getClientIp, serverError } from "@/lib/security";
import { requirePermission } from "@/lib/rbac";
import { logAudit } from "@/lib/audit";
import { PengajuanCutiSchema, hariKerja, statusDariKeputusan } from "@/lib/cuti";
import { hariIniWIB, keTanggalDb, dariTanggalDb } from "@/lib/tasks";
import {
  PILIH_PENGAJUAN,
  bentukPengajuan,
  muatLibur,
  muatPengaturan,
  penyetujuWajib,
  saldoAnggota,
  tandaAkun,
} from "@/lib/cuti-server";

// Semua data halaman Cuti & Izin dalam satu panggilan (tim kecil, data sedikit).
export async function GET(req: Request) {
  try {
    const gate = await requirePermission(req, "GET /api/cuti", "cuti_manage");
    if (gate.denied) return gate.denied;
    const saya = await tandaAkun(gate.actor.userId);
    if (!saya) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    const kelola = saya.penyetuju || saya.pengelolaHrd;

    const hariIni = hariIniWIB();
    const tahunParam = Number(new URL(req.url).searchParams.get("tahun"));
    const tahun = Number.isInteger(tahunParam) && tahunParam >= 2026 && tahunParam <= 2100 ? tahunParam : Number(hariIni.slice(0, 4));

    const [pengaturan, libur, anggota, liburDaftar, pengajuan, penyesuaian] = await Promise.all([
      muatPengaturan(),
      muatLibur(),
      prisma.adminUser.findMany({
        select: { id: true, nama: true, avatar: true, penyetuju: true, berhakCuti: true },
        orderBy: { nama: "asc" },
      }),
      prisma.holiday.findMany({ orderBy: { tanggal: "asc" } }),
      prisma.leaveRequest.findMany({
        // Anggota biasa hanya melihat pengajuan orang lain yang disetujui/menunggu (untuk kalender tim).
        where: kelola ? {} : { OR: [{ userId: saya.id }, { status: { in: ["disetujui", "menunggu"] } }] },
        select: PILIH_PENGAJUAN,
        orderBy: { mulai: "desc" },
      }),
      prisma.leaveAdjustment.findMany({
        where: kelola ? {} : { userId: saya.id },
        orderBy: { createdAt: "desc" },
        take: 200,
      }),
    ]);

    const saldo = await saldoAnggota(kelola ? anggota.map((a) => a.id) : [saya.id], tahun, hariIni, pengaturan, libur);

    // Penyetuju perlu saldo pemohon di TAHUN pengajuannya (bukan tahun yang sedang dilihat).
    const menungguTahunan = kelola ? pengajuan.filter((p) => p.status === "menunggu" && p.jenis === "tahunan") : [];
    const saldoPerTahun = new Map<number, Awaited<ReturnType<typeof saldoAnggota>>>();
    for (const y of new Set(menungguTahunan.map((p) => p.mulai.getUTCFullYear()))) {
      saldoPerTahun.set(y, await saldoAnggota([...new Set(menungguTahunan.map((p) => p.userId))], y, hariIni, pengaturan, libur));
    }

    return NextResponse.json({
      saya: { id: saya.id, penyetuju: saya.penyetuju, pengelolaHrd: saya.pengelolaHrd, berhakCuti: saya.berhakCuti },
      hariIni,
      tahun,
      pengaturan,
      anggota,
      libur: liburDaftar.map((l) => ({ ...l, tanggal: dariTanggalDb(l.tanggal)! })),
      pengajuan: pengajuan.map((p) => {
        const y = p.mulai.getUTCFullYear();
        const s = saldoPerTahun.get(y)?.get(p.userId);
        const b = {
          ...bentukPengajuan(p, libur),
          ...(s && { saldoPemohon: { tahun: y, sisa: s.sisa, hari: hariKerja(dariTanggalDb(p.mulai)!, dariTanggalDb(p.selesai)!, libur).filter((d) => d.startsWith(String(y))).length } }),
        };
        // Catatan & alasan izin khusus orang lain (bisa data kesehatan/keluarga) hanya untuk penyetuju/HRD.
        return kelola || p.userId === saya.id
          ? b
          : { ...b, alasanKhusus: null, catatan: null, keputusan: b.keputusan.map((k) => ({ ...k, catatan: null })) };
      }),
      saldo: Object.fromEntries(saldo),
      penyesuaian,
    });
  } catch (error) {
    return serverError("cuti", error);
  }
}

// Mengajukan cuti/izin untuk diri sendiri.
export async function POST(req: Request) {
  try {
    const gate = await requirePermission(req, "POST /api/cuti", "cuti_manage");
    if (gate.denied) return gate.denied;
    const saya = await tandaAkun(gate.actor.userId);
    if (!saya) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const parsed = PengajuanCutiSchema.safeParse(await req.json().catch(() => null));
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Data tidak valid." }, { status: 400 });
    }
    const d = parsed.data;

    const [pengaturan, libur] = await Promise.all([muatPengaturan(), muatLibur()]);
    if (d.jenis === "khusus" && !pengaturan.izinKhusus.some((a) => a.id === d.alasanKhusus)) {
      return NextResponse.json({ error: "Alasan izin khusus tidak ditemukan." }, { status: 400 });
    }
    const hari = hariKerja(d.mulai, d.selesai, libur).length;
    if (hari === 0) {
      return NextResponse.json({ error: "Rentang itu tidak berisi hari kerja (akhir pekan atau libur)." }, { status: 400 });
    }
    // Tanpa penyetuju lain (mis. belum ada yang ditandai), pengajuan langsung disetujui.
    const status = statusDariKeputusan(await penyetujuWajib(saya.id), []);
    const dibuat = await prisma.$transaction(async (tx) => {
      // Kunci akun pemohon: pengajuan yang terkirim bersamaan (klik ganda) dicek bentrok bergiliran.
      await tx.$queryRaw`SELECT id FROM AdminUser WHERE id = ${saya.id} FOR UPDATE`;
      // Tanggal yang sama tidak boleh diajukan dua kali (kecuali pengajuan lama ditolak/dibatalkan).
      const bentrok = await tx.leaveRequest.count({
        where: {
          userId: saya.id,
          status: { in: ["menunggu", "disetujui"] },
          mulai: { lte: keTanggalDb(d.selesai) },
          selesai: { gte: keTanggalDb(d.mulai) },
        },
      });
      if (bentrok) return null;
      return tx.leaveRequest.create({
        data: {
          userId: saya.id,
          jenis: d.jenis,
          alasanKhusus: d.jenis === "khusus" ? d.alasanKhusus : null,
          mulai: keTanggalDb(d.mulai),
          selesai: keTanggalDb(d.selesai),
          catatan: d.catatan || null,
          status,
        },
        select: PILIH_PENGAJUAN,
      });
    });
    if (!dibuat) {
      return NextResponse.json({ error: "Sudah ada pengajuan lain di tanggal itu." }, { status: 400 });
    }

    await logAudit({
      action: "leave.create",
      actorId: gate.actor.userId,
      actorEmail: gate.actor.email,
      targetType: "LeaveRequest",
      targetId: dibuat.id,
      detail: { jenis: d.jenis, mulai: d.mulai, selesai: d.selesai, hari, status },
      ip: getClientIp(req),
      userAgent: req.headers.get("user-agent"),
    });

    return NextResponse.json(bentukPengajuan(dibuat, libur), { status: 201 });
  } catch (error) {
    return serverError("cuti", error);
  }
}
