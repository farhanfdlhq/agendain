import { JENIS_CUTI, STATUS_CUTI, type PengaturanCuti, type Saldo } from "@/lib/cuti"
import { cn } from "@/lib/utils"

// Bentuk data dari GET /api/cuti.
export type Pengajuan = {
  id: number
  userId: number
  jenis: string
  alasanKhusus: string | null
  mulai: string
  selesai: string
  /** Hari kerja dalam rentang (tanpa akhir pekan & libur). */
  hari: number
  catatan: string | null
  status: string
  createdAt: string
  keputusan: { penyetujuId: number; setuju: boolean; catatan: string | null; createdAt: string }[]
  /** Hanya untuk penyetuju/HRD pada cuti tahunan yang menunggu: saldo pemohon di tahun pengajuan. */
  saldoPemohon?: { tahun: number; sisa: number; hari: number }
}
export type AnggotaCuti = { id: number; nama: string; avatar: string | null; penyetuju: boolean; berhakCuti: boolean }
export type Libur = { id: number; tanggal: string; nama: string; cutiBersama: boolean }
export type Penyesuaian = { id: number; userId: number; tahun: number; hari: number; alasan: string; olehNama: string | null; createdAt: string }
export type DataCuti = {
  saya: { id: number; penyetuju: boolean; pengelolaHrd: boolean; berhakCuti: boolean }
  hariIni: string
  tahun: number
  pengaturan: PengaturanCuti
  anggota: AnggotaCuti[]
  libur: Libur[]
  pengajuan: Pengajuan[]
  saldo: Record<string, Saldo>
  penyesuaian: Penyesuaian[]
}

const fmtHari = new Intl.DateTimeFormat("id-ID", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" })
const fmtHariSingkat = new Intl.DateTimeFormat("id-ID", { day: "numeric", month: "short", timeZone: "UTC" })
const tgl = (iso: string) => new Date(`${iso}T00:00:00Z`)

export const tampilTanggal = (iso: string) => fmtHari.format(tgl(iso))

/** "4 Jan 2027" atau "4 Jan – 6 Jan 2027" (tahun cukup sekali bila sama). */
export function tampilRentang(mulai: string, selesai: string) {
  if (mulai === selesai) return tampilTanggal(mulai)
  const awal = mulai.slice(0, 4) === selesai.slice(0, 4) ? fmtHariSingkat.format(tgl(mulai)) : tampilTanggal(mulai)
  return `${awal} – ${tampilTanggal(selesai)}`
}

export const labelJenis = (p: Pick<Pengajuan, "jenis" | "alasanKhusus">, pengaturan: PengaturanCuti) => {
  const jenis = JENIS_CUTI.find(j => j.id === p.jenis)?.label ?? p.jenis
  const alasan = p.alasanKhusus ? pengaturan.izinKhusus.find(a => a.id === p.alasanKhusus)?.nama ?? p.alasanKhusus : null
  return alasan ? `${jenis}: ${alasan}` : jenis
}

const GAYA_STATUS: Record<string, string> = {
  menunggu: "border-amber-300 bg-amber-50 text-amber-800 dark:border-amber-800 dark:bg-amber-950 dark:text-amber-300",
  disetujui: "border-green-300 bg-green-50 text-green-800 dark:border-green-800 dark:bg-green-950 dark:text-green-300",
  ditolak: "border-red-300 bg-red-50 text-red-800 dark:border-red-800 dark:bg-red-950 dark:text-red-300",
  dibatalkan: "border-border bg-muted text-muted-foreground",
}

export function ChipStatus({ status }: { status: string }) {
  return (
    <span className={cn("inline-flex h-6 items-center rounded-full border px-2.5 text-xs font-medium", GAYA_STATUS[status])}>
      {STATUS_CUTI.find(s => s.id === status)?.label ?? status}
    </span>
  )
}

/** Hari dengan satuan: "1 hari kerja", "3 hari kerja". */
export const teksHari = (n: number) => `${n} hari kerja`
