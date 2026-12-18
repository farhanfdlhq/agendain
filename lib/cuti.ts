import { z } from "zod";
import { dariTanggalDb, keTanggalDb, tambahHari } from "@/lib/tasks";

// Cuti & Izin (menu Tim). Murni data & hitungan: aman diimpor client & server.
// Saldo tidak disimpan di DB; selalu dihitung dari data di sini (lihat hitungSaldo).

export const JENIS_CUTI = [
  { id: "tahunan", label: "Cuti tahunan", potongSaldo: true },
  { id: "sakit", label: "Sakit", potongSaldo: false },
  { id: "khusus", label: "Izin khusus", potongSaldo: false },
  { id: "lain", label: "Izin lain (tidak dibayar)", potongSaldo: false },
] as const;
export type JenisCuti = (typeof JENIS_CUTI)[number]["id"];

export const STATUS_CUTI = [
  { id: "menunggu", label: "Menunggu" },
  { id: "disetujui", label: "Disetujui" },
  { id: "ditolak", label: "Ditolak" },
  { id: "dibatalkan", label: "Dibatalkan" },
] as const;
export type StatusCuti = (typeof STATUS_CUTI)[number]["id"];

const ID_JENIS = JENIS_CUTI.map((j) => j.id) as [JenisCuti, ...JenisCuti[]];

// --- pengaturan (Setting "cuti_settings", diubah penyetuju) -------------------

const AlasanKhususSchema = z.object({
  id: z.string().trim().regex(/^[a-z0-9_]{1,40}$/, "Id alasan hanya huruf kecil, angka, dan _"),
  nama: z.string().trim().min(1, "Nama alasan harus diisi").max(100),
  /** Batas hari kerja sebagai panduan (bukan dipaksakan); null = tanpa batas hari kerja. */
  hari: z.number().int().min(1).max(120).nullable(),
});

export const PengaturanCutiSchema = z
  .object({
    jatahTahunan: z.number().int().min(0).max(60),
    /** Tahun pertama jatah berlaku (2027: perusahaan resmi Okt 2026, jatah 2026 = 0). */
    mulaiTahun: z.number().int().min(2026).max(2100),
    /** Sisa cuti tahun lalu hangus setelah bulan ke-n tahun berikutnya (2 = akhir Februari). */
    batasBulanSisa: z.number().int().min(0).max(12),
    izinKhusus: z.array(AlasanKhususSchema).max(30),
  })
  .strict();
export type PengaturanCuti = z.infer<typeof PengaturanCutiSchema>;

// Izin khusus bawaan dari UU 13/2003 Pasal 93 ayat (4) & Pasal 82; dicek ulang terhadap UU 27/2026
// lalu disesuaikan Founder lewat Pengaturan bila berbeda.
export const PENGATURAN_CUTI_BAWAAN: PengaturanCuti = {
  jatahTahunan: 12,
  mulaiTahun: 2027,
  batasBulanSisa: 2,
  izinKhusus: [
    { id: "menikah", nama: "Menikah", hari: 3 },
    { id: "menikahkan_anak", nama: "Menikahkan anak", hari: 2 },
    { id: "khitan_baptis_anak", nama: "Mengkhitankan/membaptiskan anak", hari: 2 },
    { id: "istri_melahirkan", nama: "Istri melahirkan atau keguguran", hari: 2 },
    { id: "keluarga_inti_meninggal", nama: "Suami/istri, orang tua/mertua, anak/menantu meninggal", hari: 2 },
    { id: "keluarga_serumah_meninggal", nama: "Anggota keluarga serumah meninggal", hari: 1 },
    { id: "melahirkan", nama: "Melahirkan (1,5 bulan sebelum & sesudah)", hari: null },
    { id: "keguguran", nama: "Keguguran (1,5 bulan)", hari: null },
  ],
};

/** Nilai tersimpan (bisa rusak/lama) → pengaturan valid; yang tak valid kembali ke bawaan. */
export function bacaPengaturan(raw: string | null | undefined): PengaturanCuti {
  if (!raw) return PENGATURAN_CUTI_BAWAAN;
  try {
    const hasil = PengaturanCutiSchema.safeParse(JSON.parse(raw));
    return hasil.success ? hasil.data : PENGATURAN_CUTI_BAWAAN;
  } catch {
    return PENGATURAN_CUTI_BAWAAN;
  }
}

// --- hitungan ---------------------------------------------------------------

/** Hari kerja (Senin–Jumat, bukan libur nasional/cuti bersama) dari `mulai` s/d `selesai`. */
export function hariKerja(mulai: string, selesai: string, libur: ReadonlySet<string>): string[] {
  const hasil: string[] = [];
  // Batas aman: pengajuan dibatasi skema ≤ 366 hari kalender.
  for (let d = mulai, i = 0; d <= selesai && i < 400; d = tambahHari(d, 1), i++) {
    const hari = keTanggalDb(d).getUTCDay();
    if (hari !== 0 && hari !== 6 && !libur.has(d)) hasil.push(d);
  }
  return hasil;
}

export type Saldo = {
  tahun: number;
  /** Jatah tahun ini (0 bila tidak berhak atau sebelum mulaiTahun). */
  jatah: number;
  penyesuaian: number;
  /** Sisa tahun lalu yang dibawa ke awal tahun ini (berlaku s/d batasBulanSisa). */
  sisaLalu: number;
  /** Bagian sisa tahun lalu yang sudah dipakai cuti Jan–batas bulan. */
  sisaLaluTerpakai: number;
  /** true setelah batas bulan lewat: sisa tahun lalu yang belum dipakai sudah hangus. */
  sisaLaluHangus: boolean;
  /** Hari cuti tahunan disetujui tahun ini (termasuk yang memakai sisa tahun lalu). */
  terpakai: number;
  /** Saldo yang masih bisa dipakai hari ini (boleh negatif bila disesuaikan/terlanjur). */
  sisa: number;
};

/**
 * Saldo cuti tahunan seseorang di `tahun`.
 * `hariCuti` = tanggal hari kerja cuti tahunan yang DISETUJUI (semua tahun); cuti lintas tahun
 * sudah terpecah per hari, jadi tiap hari masuk tahunnya sendiri. Cuti di Januari s/d batas bulan
 * memakai sisa tahun lalu lebih dulu; sisa yang tak terpakai hangus setelah batas bulan.
 */
export function hitungSaldo(p: {
  tahun: number;
  berhak: boolean;
  pengaturan: Pick<PengaturanCuti, "jatahTahunan" | "mulaiTahun" | "batasBulanSisa">;
  penyesuaian: Readonly<Record<number, number>>;
  hariCuti: readonly string[];
  hariIni: string;
}): Saldo {
  const { jatahTahunan, mulaiTahun, batasBulanSisa } = p.pengaturan;
  const perTahun = new Map<number, string[]>();
  for (const d of p.hariCuti) {
    const y = Number(d.slice(0, 4));
    perTahun.set(y, [...(perTahun.get(y) ?? []), d]);
  }
  const awal = Math.min(mulaiTahun, p.tahun, ...[...perTahun.keys()], ...Object.keys(p.penyesuaian).map(Number));

  let sisaLalu = 0;
  let hasil: Saldo | null = null;
  for (let y = awal; y <= p.tahun; y++) {
    const hari = perTahun.get(y) ?? [];
    const awalTahun = hari.filter((d) => Number(d.slice(5, 7)) <= batasBulanSisa).length;
    const sisaLaluTerpakai = Math.min(sisaLalu, awalTahun);
    const jatah = p.berhak && y >= mulaiTahun ? jatahTahunan : 0;
    const penyesuaian = p.penyesuaian[y] ?? 0;
    const sisaTahunIni = jatah + penyesuaian - (hari.length - sisaLaluTerpakai);
    const sisaLaluHangus = p.hariIni > `${y}-${String(batasBulanSisa).padStart(2, "0")}-31`;
    hasil = {
      tahun: y,
      jatah,
      penyesuaian,
      sisaLalu,
      sisaLaluTerpakai,
      sisaLaluHangus,
      terpakai: hari.length,
      sisa: sisaTahunIni + (sisaLaluHangus ? 0 : sisaLalu - sisaLaluTerpakai),
    };
    // Yang dibawa ke tahun depan hanya sisa jatah tahun ini, bukan sisa bawaan (itu sudah hangus).
    sisaLalu = Math.max(0, sisaTahunIni);
  }
  return hasil!;
}

/**
 * Status pengajuan dari keputusan penyetuju: satu tolak = ditolak; semua penyetuju wajib
 * (penyetuju selain pemohon) setuju = disetujui. Tanpa penyetuju lain → langsung disetujui.
 */
export function statusDariKeputusan(wajib: readonly number[], keputusan: readonly { penyetujuId: number; setuju: boolean }[]): StatusCuti {
  if (keputusan.some((k) => !k.setuju)) return "ditolak";
  const setuju = new Set(keputusan.filter((k) => k.setuju).map((k) => k.penyetujuId));
  return wajib.every((id) => setuju.has(id)) ? "disetujui" : "menunggu";
}

/** Pemohon boleh membatalkan selama menunggu, atau sudah disetujui tapi belum dimulai. */
export const bisaDibatalkan = (status: string, mulai: string, hariIni: string) =>
  status === "menunggu" || (status === "disetujui" && mulai > hariIni);

// --- validasi ---------------------------------------------------------------

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;
const tanggal = z
  .string()
  .regex(ISO_DATE, "Format tanggal YYYY-MM-DD")
  .refine((s) => dariTanggalDb(keTanggalDb(s)) === s, "Tanggal tidak valid");

export const PengajuanCutiSchema = z
  .object({
    jenis: z.enum(ID_JENIS),
    alasanKhusus: z.string().trim().max(40).nullable().optional(),
    mulai: tanggal,
    selesai: tanggal,
    catatan: z.string().trim().max(1000).nullable().optional(),
  })
  .strict()
  .refine((d) => d.mulai <= d.selesai, { message: "Tanggal selesai tidak boleh sebelum tanggal mulai", path: ["selesai"] })
  .refine((d) => (keTanggalDb(d.selesai).getTime() - keTanggalDb(d.mulai).getTime()) / 864e5 < 366, {
    message: "Satu pengajuan maksimal satu tahun",
    path: ["selesai"],
  })
  .refine((d) => d.jenis !== "khusus" || !!d.alasanKhusus, { message: "Pilih alasan izin khusus", path: ["alasanKhusus"] });
export type PengajuanCuti = z.infer<typeof PengajuanCutiSchema>;

export const KeputusanCutiSchema = z
  .object({ aksi: z.enum(["setujui", "tolak", "batalkan"]), catatan: z.string().trim().max(500).optional() })
  .strict();

export const LiburSchema = z
  .object({ tanggal, nama: z.string().trim().min(1, "Nama libur harus diisi").max(150), cutiBersama: z.boolean() })
  .strict();

export const PenyesuaianSchema = z
  .object({
    userId: z.number().int().positive(),
    tahun: z.number().int().min(2026).max(2100),
    hari: z.number().int().min(-60).max(60).refine((n) => n !== 0, "Jumlah hari tidak boleh 0"),
    alasan: z.string().trim().min(3, "Alasan harus diisi").max(300),
  })
  .strict();
