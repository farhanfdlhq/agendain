import { z } from "zod";

// Task Tracker (menu Tim → Tugas). Kolom & pilihan meniru Microsoft Planner
// supaya tim tidak belajar dari nol. Murni data: aman diimpor client & server.

export const STATUS_TUGAS = [
  { id: "belum", label: "Belum dimulai" },
  { id: "proses", label: "Sedang dikerjakan" },
  { id: "selesai", label: "Selesai" },
] as const;

export const PRIORITAS_TUGAS = [
  { id: "mendesak", label: "Mendesak" },
  { id: "penting", label: "Penting" },
  { id: "sedang", label: "Sedang" },
  { id: "rendah", label: "Rendah" },
] as const;

/** Urutan kartu di papan: prioritas tertinggi dulu. */
export const RANK_PRIORITAS: Record<string, number> = { mendesak: 0, penting: 1, sedang: 2, rendah: 3 };

// Kelas ditulis utuh (bukan dirakit) agar terbaca pemindai Tailwind.
export const WARNA_LABEL = {
  abu: "bg-zinc-100 text-zinc-700 border-zinc-200",
  merah: "bg-red-100 text-red-800 border-red-200",
  oranye: "bg-orange-100 text-orange-800 border-orange-200",
  kuning: "bg-amber-100 text-amber-800 border-amber-200",
  hijau: "bg-green-100 text-green-800 border-green-200",
  biru: "bg-blue-100 text-blue-800 border-blue-200",
  ungu: "bg-violet-100 text-violet-800 border-violet-200",
  pink: "bg-pink-100 text-pink-800 border-pink-200",
} as const;
export type WarnaLabel = keyof typeof WARNA_LABEL;
const WARNA_IDS = Object.keys(WARNA_LABEL) as [WarnaLabel, ...WarnaLabel[]];

// --- tanggal -----------------------------------------------------------------
// Kolom tanggal bertipe DATE (tanpa jam). Di API dipertukarkan sebagai
// "YYYY-MM-DD"; "hari ini" dihitung di zona WIB agar status terlambat sama
// bagi seluruh tim, apa pun zona waktu server.

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

export function hariIniWIB(now: Date = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Jakarta" }).format(now);
}

export const keTanggalDb = (iso: string) => new Date(`${iso}T00:00:00.000Z`);
export const dariTanggalDb = (d: Date | null | undefined) => (d ? d.toISOString().slice(0, 10) : null);

/** Lewat tenggat = tanggalnya sudah lewat (hari H belum terlambat) dan belum selesai. */
export function terlambat(jatuhTempo: string | null | undefined, status: string, hariIni: string): boolean {
  return !!jatuhTempo && status !== "selesai" && jatuhTempo < hariIni;
}

const ENTITAS: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', "#39": "'", nbsp: " " };

/** Catatan (HTML dari editor) → teks polos, mis. untuk cuplikan kartu. */
export const teksPolos = (html: string) =>
  html.replace(/<[^>]*>/g, " ").replace(/&(amp|lt|gt|quot|#39|nbsp);/g, (_, e: string) => ENTITAS[e]);

/** Cuplikan catatan di kartu papan: satu baris rapi, dipotong di batas kata. */
export function cuplikan(teks: string | null | undefined, maks = 140): string | null {
  const rapi = teksPolos(teks ?? "").replace(/\s+/g, " ").trim();
  if (rapi.length <= maks) return rapi || null;
  const potong = rapi.slice(0, maks);
  const spasi = potong.lastIndexOf(" ");
  return `${(spasi > maks * 0.6 ? potong.slice(0, spasi) : potong).trimEnd()}…`;
}

export function tambahHari(iso: string, n: number): string {
  const d = keTanggalDb(iso);
  d.setUTCDate(d.getUTCDate() + n);
  return dariTanggalDb(d)!;
}

/** Hari ke berapa dalam minggu (Senin = 0), untuk batas "minggu ini". */
const hariKe = (iso: string) => (keTanggalDb(iso).getUTCDay() + 6) % 7;

// Kolom papan saat dikelompokkan per tanggal, seperti Planner. Minggu dimulai Senin.
export const GRUP_TANGGAL = [
  { id: "lewat", label: "Terlambat" },
  { id: "hari-ini", label: "Hari ini" },
  { id: "besok", label: "Besok" },
  { id: "minggu-ini", label: "Minggu ini" },
  { id: "minggu-depan", label: "Minggu depan" },
  { id: "mendatang", label: "Mendatang" },
  { id: "kosong", label: "Tanpa tanggal" },
] as const;
export type GrupTanggal = (typeof GRUP_TANGGAL)[number]["id"];

export function grupTanggal(tgl: string | null, hariIni: string): GrupTanggal {
  if (!tgl) return "kosong";
  if (tgl < hariIni) return "lewat";
  if (tgl === hariIni) return "hari-ini";
  if (tgl === tambahHari(hariIni, 1)) return "besok";
  const akhirMinggu = tambahHari(hariIni, 6 - hariKe(hariIni));
  if (tgl <= akhirMinggu) return "minggu-ini";
  if (tgl <= tambahHari(akhirMinggu, 7)) return "minggu-depan";
  return "mendatang";
}

export const selisihHari = (a: string, b: string) =>
  Math.round((keTanggalDb(b).getTime() - keTanggalDb(a).getTime()) / 864e5);

/**
 * Garis tugas di kalender untuk satu minggu (7 hari mulai `senin`), seperti
 * Planner: membentang dari tanggal mulai sampai tenggat (bila hanya satu yang
 * diisi, satu hari). `jalur` = baris agar garis yang bertumpuk tidak tertimpa.
 */
export function garisMinggu<T extends { mulai: string | null; jatuhTempo: string | null }>(tugas: T[], senin: string) {
  const minggu = tambahHari(senin, 6);
  const garis = tugas.flatMap((t) => {
    const a = t.mulai ?? t.jatuhTempo;
    const b = t.jatuhTempo ?? t.mulai;
    if (!a || !b || b < senin || a > minggu) return [];
    const awal = a <= b ? a : b;
    return [{
      t,
      dari: Math.max(0, selisihHari(senin, awal)),
      sampai: Math.min(6, selisihHari(senin, b)),
      lanjutKiri: awal < senin,
      lanjutKanan: b > minggu,
    }];
  }).sort((x, y) => x.dari - y.dari || y.sampai - x.sampai);
  const ujung: number[] = [];
  return garis.map((g) => {
    let jalur = ujung.findIndex((u) => u < g.dari);
    if (jalur < 0) jalur = ujung.push(-1) - 1;
    ujung[jalur] = g.sampai;
    return { ...g, jalur };
  });
}

/**
 * Kartu digeser antarkolom orang/label: id kolom asal diganti id kolom tujuan.
 * `ke` null = kolom "Belum ditetapkan"/"Tanpa label" → semua dikosongkan.
 */
export function gantiId(ids: number[], dari: number | null, ke: number | null): number[] {
  if (ke === null) return [];
  return [...new Set([...ids.filter((id) => id !== dari), ke])];
}

/**
 * Garis kalender dijatuhkan di `tgl`: tenggat pindah ke hari itu dan tanggal
 * mulai ikut bergeser agar lamanya tetap. Tanpa tenggat = yang dipindah tanggal
 * mulai. null = tidak ada perubahan.
 */
export function geserRentang(t: { mulai: string | null; jatuhTempo: string | null }, tgl: string):
  { mulai?: string; jatuhTempo?: string } | null {
  if (!t.jatuhTempo) return t.mulai === tgl ? null : { mulai: tgl };
  if (t.jatuhTempo === tgl) return null;
  const geser = selisihHari(t.jatuhTempo, tgl);
  return { jatuhTempo: tgl, ...(t.mulai && { mulai: tambahHari(t.mulai, geser) }) };
}

/**
 * Kartu dijatuhkan di kolom tanggal papan (Hari ini, Besok, Tanpa tanggal).
 * Bila rentang jadi terbalik, tanggal satunya ikut ke hari itu agar tidak ditolak server.
 */
export function aturTanggal(t: { mulai: string | null; jatuhTempo: string | null }, kol: "mulai" | "jatuhTempo", tgl: string | null) {
  if (kol === "mulai") return { mulai: tgl, ...(tgl && t.jatuhTempo && t.jatuhTempo < tgl && { jatuhTempo: tgl }) };
  return { jatuhTempo: tgl, ...(tgl && t.mulai && t.mulai > tgl && { mulai: tgl }) };
}

export const GRUP_SELESAI = [
  { id: "hari-ini", label: "Hari ini" },
  { id: "kemarin", label: "Kemarin" },
  { id: "minggu-ini", label: "Minggu ini" },
  { id: "sebelumnya", label: "Sebelumnya" },
  { id: "belum", label: "Belum selesai" },
] as const;
export type GrupSelesai = (typeof GRUP_SELESAI)[number]["id"];

/** `selesaiAt` berupa waktu lengkap; tanggalnya dihitung di WIB. */
export function grupSelesai(selesaiAt: string | null, hariIni: string): GrupSelesai {
  if (!selesaiAt) return "belum";
  const tgl = hariIniWIB(new Date(selesaiAt));
  if (tgl >= hariIni) return "hari-ini";
  if (tgl === tambahHari(hariIni, -1)) return "kemarin";
  return tgl >= tambahHari(hariIni, -hariKe(hariIni)) ? "minggu-ini" : "sebelumnya";
}

export function tautanWhatsApp(judul: string, url: string): string {
  return `https://wa.me/?text=${encodeURIComponent(`Tugas: ${judul}\n${url}`)}`;
}

// --- validasi ----------------------------------------------------------------

const tanggal = z
  .string()
  .regex(ISO_DATE, "Format tanggal YYYY-MM-DD")
  .refine((s) => dariTanggalDb(keTanggalDb(s)) === s, "Tanggal tidak valid");

const idList = z.array(z.number().int().positive()).max(30);

export const TugasSchema = z
  .object({
    judul: z.string().trim().min(1, "Judul harus diisi").max(200),
    // Catatan berupa HTML dari editor teks (Tiptap), jadi batasnya lebih longgar.
    deskripsi: z.string().trim().max(20000).nullable().optional(),
    status: z.enum(["belum", "proses", "selesai"]).optional(),
    prioritas: z.enum(["mendesak", "penting", "sedang", "rendah"]).optional(),
    mulai: tanggal.nullable().optional(),
    jatuhTempo: tanggal.nullable().optional(),
    openTripId: z.number().int().positive().nullable().optional(),
    wadahId: z.number().int().positive().nullable().optional(),
    assigneeIds: idList.optional(),
    labelIds: idList.optional(),
    checklist: z
      .array(z.object({ teks: z.string().trim().min(1).max(300), selesai: z.boolean() }))
      .max(50)
      .optional(),
    checklistDiPapan: z.boolean().optional(),
  })
  .strict();
export type TugasInput = z.infer<typeof TugasSchema>;

/** PATCH: semua kolom opsional (mis. hanya `status` saat kartu digeser di papan). */
export const TugasPatchSchema = TugasSchema.partial().strict();

export const LabelTugasSchema = z
  .object({
    nama: z.string().trim().min(1, "Nama label harus diisi").max(40),
    warna: z.enum(WARNA_IDS),
  })
  .strict();

export const WadahTugasSchema = z.object({ nama: z.string().trim().min(1, "Nama wadah harus diisi").max(60) }).strict();

/** Geser kolom wadah di papan (menu "Pindahkan ke kiri/kanan"). */
export const GeserWadahSchema = z.object({ arah: z.enum(["kiri", "kanan"]) }).strict();

export const KomentarTugasSchema = z.object({ isi: z.string().trim().min(1, "Komentar kosong").max(2000) }).strict();

// --- lampiran ----------------------------------------------------------------
// Tipe file yang boleh dilampirkan: dokumen kerja & gambar. Isinya diverifikasi
// lewat magic bytes di server (lib/security → matchesFileSignature).
export const TIPE_LAMPIRAN = [
  "image/jpeg",
  "image/png",
  "image/webp",
  "application/pdf",
  "application/msword",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  "application/vnd.ms-excel",
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  "application/vnd.ms-powerpoint",
  "application/vnd.openxmlformats-officedocument.presentationml.presentation",
] as const;
export const MAKS_UKURAN_LAMPIRAN = 10 * 1024 * 1024;
export const MAKS_LAMPIRAN_PER_TUGAS = 20;

/** "Tampilkan di kartu" / "Jangan tampilkan di kartu" dari menu `...` lampiran. */
/** Alamat lampiran tautan: hanya http(s), jadi `javascript:` dkk. tak pernah jadi href. */
const urlTautan = z
  .string()
  .trim()
  .max(2000)
  .url("Tautan tidak valid")
  .refine((u) => /^https?:\/\//i.test(u), "Tautan harus diawali http:// atau https://");

export const TautanLampiranSchema = z.object({ url: urlTautan, nama: z.string().trim().max(200).optional() }).strict();

/** Menu `...` lampiran: "Edit" (nama, alamat tautan) dan "Tampilkan di kartu". */
export const LampiranPatchSchema = z
  .object({
    diKartu: z.boolean().optional(),
    nama: z.string().trim().min(1, "Nama lampiran harus diisi").max(200).optional(),
    url: urlTautan.optional(),
  })
  .strict()
  .refine((d) => Object.keys(d).length > 0, "Tidak ada perubahan");

/** Tanggal mulai tidak boleh sesudah tenggat (keduanya opsional). */
export const rentangValid = (mulai?: string | null, jatuhTempo?: string | null) =>
  !mulai || !jatuhTempo || mulai <= jatuhTempo;
