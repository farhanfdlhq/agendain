import { readFile, rename, unlink, writeFile } from "fs/promises";
import path from "path";
import { randomUUID } from "crypto";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { dariTanggalDb, type TugasInput } from "@/lib/tasks";

// Bentuk ringkas satu tugas untuk papan & daftar (tanpa deskripsi/komentar).
export const PILIH_RINGKAS = {
  id: true,
  judul: true,
  status: true,
  prioritas: true,
  mulai: true,
  jatuhTempo: true,
  selesaiAt: true,
  selesaiOlehId: true,
  cuplikan: true,
  openTripId: true,
  wadahId: true,
  createdAt: true,
  updatedAt: true,
  assignees: { select: { id: true } },
  labels: { select: { id: true } },
  checklistDiPapan: true,
  checklist: { select: { teks: true, selesai: true }, orderBy: { urutan: "asc" } },
  _count: { select: { komentar: true, lampiran: true } },
  // Lampiran "Tampilkan di kartu" untuk pratinjau di papan.
  lampiran: { where: { diKartu: true }, select: { id: true, nama: true, url: true, mime: true }, take: 1 },
} as const;

type BarisRingkas = {
  id: number;
  judul: string;
  status: string;
  prioritas: string;
  mulai: Date | null;
  jatuhTempo: Date | null;
  selesaiAt: Date | null;
  selesaiOlehId: number | null;
  cuplikan: string | null;
  openTripId: number | null;
  wadahId: number | null;
  createdAt: Date;
  updatedAt: Date;
  assignees: { id: number }[];
  labels: { id: number }[];
  checklistDiPapan: boolean;
  checklist: { teks: string; selesai: boolean }[];
  _count: { komentar: number; lampiran: number };
  lampiran: { id: number; nama: string; url: string | null; mime: string | null }[];
};

export function ringkas(t: BarisRingkas) {
  return {
    id: t.id,
    judul: t.judul,
    status: t.status,
    prioritas: t.prioritas,
    mulai: dariTanggalDb(t.mulai),
    jatuhTempo: dariTanggalDb(t.jatuhTempo),
    selesaiAt: t.selesaiAt,
    selesaiOlehId: t.selesaiOlehId,
    // Deskripsi utuh hanya di GET /api/tugas/[id]; papan cukup cuplikannya.
    cuplikan: t.cuplikan,
    openTripId: t.openTripId,
    wadahId: t.wadahId,
    createdAt: t.createdAt,
    updatedAt: t.updatedAt,
    assigneeIds: t.assignees.map((a) => a.id),
    labelIds: t.labels.map((l) => l.id),
    checklistTotal: t.checklist.length,
    checklistSelesai: t.checklist.filter((c) => c.selesai).length,
    checklistDiPapan: t.checklistDiPapan,
    // Langkahnya hanya dikirim bila dipilih tampil di kartu papan.
    checklistPapan: t.checklistDiPapan ? t.checklist : null,
    jumlahKomentar: t._count.komentar,
    jumlahLampiran: t._count.lampiran,
    lampiranKartu: t.lampiran[0] ?? null,
  };
}

/**
 * Id relasi yang dikirim klien wajib ada. Tanpa cek ini `connect` ke id fiktif
 * melempar error Prisma (500) alih-alih pesan yang jelas.
 */
export async function cekRelasi(d: Partial<TugasInput>): Promise<string | null> {
  const unik = (ids?: number[]) => [...new Set(ids ?? [])];
  const assignee = unik(d.assigneeIds);
  if (assignee.length && (await prisma.adminUser.count({ where: { id: { in: assignee } } })) !== assignee.length) {
    return "Anggota tim tidak ditemukan.";
  }
  const label = unik(d.labelIds);
  if (label.length && (await prisma.taskLabel.count({ where: { id: { in: label } } })) !== label.length) {
    return "Label tidak ditemukan.";
  }
  if (d.openTripId && !(await prisma.openTrip.count({ where: { id: d.openTripId } }))) {
    return "Open Trip tidak ditemukan.";
  }
  if (d.wadahId && !(await prisma.taskBucket.count({ where: { id: d.wadahId } }))) {
    return "Wadah tidak ditemukan.";
  }
  return null;
}

/** Kolom yang ikut berubah saat status diganti: kapan & oleh siapa diselesaikan. */
export const dataSelesai = (status: string, actorId: number | null) =>
  status === "selesai" ? { selesaiAt: new Date(), selesaiOlehId: actorId } : { selesaiAt: null, selesaiOlehId: null };

export const hubungkan = (ids: number[]) => [...new Set(ids)].map((id) => ({ id }));

/** Pelanggaran unik (mis. nama label kembar) → 409, bukan 500. */
export const namaSudahAda = (e: unknown) =>
  e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002";

// Berkas lampiran di luar public/: tak bisa dibuka lewat URL statis, hanya lewat
// GET /api/tugas/lampiran/[id] yang memeriksa izin. Folder ini tak ikut git & build.
/** Bentuk lampiran untuk klien (nama berkas di disk tidak ikut dikirim). */
export const PILIH_LAMPIRAN = { id: true, nama: true, url: true, mime: true, ukuran: true, diKartu: true, createdAt: true } as const;

export const DIR_LAMPIRAN = path.join(process.cwd(), "storage", "tugas");

const THUMB = ".thumb.webp";

/** Hapus berkas lampiran (beserta pratinjaunya) dari disk; yang sudah tidak ada diabaikan. */
export async function hapusBerkas(berkas: (string | null)[]) {
  await Promise.all(
    berkas
      .filter((b): b is string => !!b)
      .flatMap((b) => [b, b + THUMB])
      .map((b) =>
        unlink(path.join(DIR_LAMPIRAN, path.basename(b))).catch((e) => {
          if ((e as NodeJS.ErrnoException).code !== "ENOENT") console.error("hapus lampiran gagal:", e);
        }),
      ),
  );
}

/** Lampiran yang punya pratinjau di kartu papan. */
export const bisaPratinjau = (mime: string | null) => !!mime && (mime.startsWith("image/") || mime === "application/pdf");

/** Halaman pertama PDF → PNG (lebar 960 px), seperti pratinjau PDF di kartu Planner. */
async function halamanPertamaPdf(data: Buffer): Promise<Buffer> {
  const { getDocument } = await import("pdfjs-dist/legacy/build/pdf.mjs");
  const { createCanvas } = await import("@napi-rs/canvas");
  // pdf.js mewajibkan "/" di akhir folder data; di Windows pun "/" tetap terbaca.
  const root = path.join(process.cwd(), "node_modules", "pdfjs-dist").replaceAll("\\", "/");
  const task = getDocument({
    data: new Uint8Array(data),
    standardFontDataUrl: `${root}/standard_fonts/`,
    cMapUrl: `${root}/cmaps/`,
    wasmUrl: `${root}/wasm/`,
  });
  try {
    const doc = await task.promise;
    const page = await doc.getPage(1);
    const vp = page.getViewport({ scale: 960 / page.getViewport({ scale: 1 }).width });
    const canvas = createCanvas(Math.ceil(vp.width), Math.ceil(vp.height));
    // Kanvas Node (@napi-rs/canvas) kompatibel dengan API kanvas DOM yang diharapkan pdf.js.
    await page.render({ canvas: canvas as unknown as HTMLCanvasElement, viewport: vp }).promise;
    return canvas.toBuffer("image/png");
  } finally {
    await task.destroy();
  }
}

/**
 * Pratinjau kartu (WebP 480 px): gambar diperkecil, PDF halaman pertama.
 * Dibuat sekali saat pertama dilihat lalu disimpan di samping berkasnya.
 * null bila gagal (mis. PDF rusak/terkunci): kartu kembali ke baris nama saja.
 */
export async function pratinjauLampiran(berkas: string, mime: string): Promise<Buffer | null> {
  const asli = path.join(DIR_LAMPIRAN, path.basename(berkas));
  const simpanan = await readFile(asli + THUMB).catch(() => null);
  if (simpanan) return simpanan;
  try {
    const isi = await readFile(asli);
    const sumber = mime === "application/pdf" ? await halamanPertamaPdf(isi) : isi;
    const sharp = (await import("sharp")).default;
    const hasil = await sharp(sumber).rotate().resize({ width: 480, withoutEnlargement: true }).webp({ quality: 75 }).toBuffer();
    // Tulis ke file sementara lalu rename (atomik): permintaan bersamaan tak pernah membaca pratinjau setengah jadi.
    // Gagal menyimpan (mis. Windows menolak rename saat file tujuan sedang dibaca) tak menggagalkan pratinjau ini.
    const sementara = `${asli}${THUMB}.${randomUUID()}.tmp`;
    await writeFile(sementara, hasil)
      .then(() => rename(sementara, asli + THUMB))
      .catch(() => unlink(sementara).catch(() => {}));
    return hasil;
  } catch (e) {
    console.error("pratinjau lampiran gagal:", e);
    return null;
  }
}
