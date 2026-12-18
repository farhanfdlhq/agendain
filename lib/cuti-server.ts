import { prisma } from "@/lib/prisma";
import { bacaPengaturan, hariKerja, hitungSaldo, type PengaturanCuti, type Saldo } from "@/lib/cuti";
import { dariTanggalDb } from "@/lib/tasks";

export const KUNCI_PENGATURAN_CUTI = "cuti_settings";

export async function muatPengaturan(): Promise<PengaturanCuti> {
  const row = await prisma.setting.findUnique({ where: { key: KUNCI_PENGATURAN_CUTI } });
  return bacaPengaturan(row?.value);
}

/** Tanda akun untuk Cuti & Izin (penyetuju/HRD/berhak), dibaca dari DB tiap permintaan. */
export async function tandaAkun(userId: number | null) {
  if (!userId) return null;
  return prisma.adminUser.findUnique({
    where: { id: userId },
    select: { id: true, nama: true, penyetuju: true, pengelolaHrd: true, berhakCuti: true },
  });
}

/** Semua libur (data kecil: ±25 baris per tahun) sebagai set "YYYY-MM-DD". */
export async function muatLibur(): Promise<Set<string>> {
  const rows = await prisma.holiday.findMany({ select: { tanggal: true } });
  return new Set(rows.map((r) => dariTanggalDb(r.tanggal)!));
}

/** Penyetuju yang wajib memutuskan pengajuan seorang pemohon: semua penyetuju selain dirinya. */
export async function penyetujuWajib(pemohonId: number): Promise<number[]> {
  const rows = await prisma.adminUser.findMany({ where: { penyetuju: true, NOT: { id: pemohonId } }, select: { id: true } });
  return rows.map((r) => r.id);
}

/**
 * Saldo cuti tahunan untuk banyak orang sekaligus di `tahun`. Saldo tidak disimpan:
 * dihitung dari jatah (tanda berhakCuti), penyesuaian, dan cuti tahunan yang disetujui.
 */
export async function saldoAnggota(
  userIds: number[],
  tahun: number,
  hariIni: string,
  pengaturan: PengaturanCuti,
  libur: ReadonlySet<string>,
): Promise<Map<number, Saldo>> {
  const [akun, cuti, penyesuaian] = await Promise.all([
    prisma.adminUser.findMany({ where: { id: { in: userIds } }, select: { id: true, berhakCuti: true } }),
    prisma.leaveRequest.findMany({
      where: { userId: { in: userIds }, jenis: "tahunan", status: "disetujui" },
      select: { userId: true, mulai: true, selesai: true },
    }),
    prisma.leaveAdjustment.groupBy({ by: ["userId", "tahun"], where: { userId: { in: userIds } }, _sum: { hari: true } }),
  ]);
  const hasil = new Map<number, Saldo>();
  for (const a of akun) {
    const hariCuti = cuti
      .filter((c) => c.userId === a.id)
      .flatMap((c) => hariKerja(dariTanggalDb(c.mulai)!, dariTanggalDb(c.selesai)!, libur));
    const adj = Object.fromEntries(penyesuaian.filter((p) => p.userId === a.id).map((p) => [p.tahun, p._sum.hari ?? 0]));
    hasil.set(a.id, hitungSaldo({ tahun, berhak: a.berhakCuti, pengaturan, penyesuaian: adj, hariCuti, hariIni }));
  }
  return hasil;
}

/** Bentuk pengajuan untuk klien. */
export const PILIH_PENGAJUAN = {
  id: true,
  userId: true,
  jenis: true,
  alasanKhusus: true,
  mulai: true,
  selesai: true,
  catatan: true,
  status: true,
  createdAt: true,
  keputusan: { select: { penyetujuId: true, setuju: true, catatan: true, createdAt: true } },
} as const;

type BarisPengajuan = {
  id: number;
  userId: number;
  jenis: string;
  alasanKhusus: string | null;
  mulai: Date;
  selesai: Date;
  catatan: string | null;
  status: string;
  createdAt: Date;
  keputusan: { penyetujuId: number; setuju: boolean; catatan: string | null; createdAt: Date }[];
};

export const bentukPengajuan = (r: BarisPengajuan, libur: ReadonlySet<string>) => ({
  ...r,
  mulai: dariTanggalDb(r.mulai)!,
  selesai: dariTanggalDb(r.selesai)!,
  hari: hariKerja(dariTanggalDb(r.mulai)!, dariTanggalDb(r.selesai)!, libur).length,
});
