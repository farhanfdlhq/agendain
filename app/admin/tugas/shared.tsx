"use client"

import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { WARNA_LABEL, type WarnaLabel } from "@/lib/tasks"
import { cn } from "@/lib/utils"

// Bentuk data dari GET /api/tugas (lihat lib/tasks-server.ts → ringkas).
export type Tugas = {
  id: number
  judul: string
  status: string
  prioritas: string
  mulai: string | null
  jatuhTempo: string | null
  selesaiAt: string | null
  selesaiOlehId: number | null
  /** Potongan deskripsi untuk kartu papan (deskripsi utuh di dialog). */
  cuplikan: string | null
  openTripId: number | null
  wadahId: number | null
  createdAt: string
  assigneeIds: number[]
  labelIds: number[]
  checklistTotal: number
  checklistSelesai: number
  checklistDiPapan: boolean
  checklistPapan: { teks: string; selesai: boolean }[] | null
  jumlahKomentar: number
  jumlahLampiran: number
  /** Lampiran "Tampilkan di kartu": pratinjau gambar + nama di kartu papan. */
  lampiranKartu: { id: number; nama: string; url: string | null; mime: string | null } | null
}
/** Perubahan dari papan: geser kartu antarkolom atau nilai awal "Tambahkan tugas". */
export type UbahTugas = Partial<Pick<Tugas, "status" | "wadahId" | "prioritas" | "mulai" | "jatuhTempo" | "assigneeIds" | "labelIds">>
export type Anggota = { id: number; nama: string; avatar: string | null }
export type LabelTugas = { id: number; nama: string; warna: string; dipakai: number }
export type Trip = { id: number; nama: string }
export type Wadah = { id: number; nama: string }
export type DataTugas = { tugas: Tugas[]; anggota: Anggota[]; label: LabelTugas[]; trip: Trip[]; wadah: Wadah[]; saya: number }

const fmtTanggal = new Intl.DateTimeFormat("id-ID", { day: "numeric", month: "short", timeZone: "UTC" })
const fmtTanggalTahun = new Intl.DateTimeFormat("id-ID", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" })

/** "YYYY-MM-DD" → "7 Des" (tahun ditulis bila beda dengan tahun ini). */
export function tampilTanggal(iso: string | null, hariIni: string) {
  if (!iso) return ""
  const d = new Date(`${iso}T00:00:00Z`)
  return (iso.slice(0, 4) === hariIni.slice(0, 4) ? fmtTanggal : fmtTanggalTahun).format(d)
}

export function ChipLabel({ label, className }: { label: Pick<LabelTugas, "nama" | "warna">; className?: string }) {
  return (
    <span className={cn(
      "inline-flex max-w-full items-center truncate rounded-full border px-2 py-0.5 text-[11px] font-medium",
      WARNA_LABEL[label.warna as WarnaLabel] ?? WARNA_LABEL.abu, className,
    )}>
      {label.nama}
    </span>
  )
}

export function AvatarAnggota({ anggota, className }: { anggota: Anggota; className?: string }) {
  return (
    <Avatar className={cn("h-6 w-6 border-2 border-background", className)} title={anggota.nama}>
      <AvatarImage src={anggota.avatar || ""} alt="" />
      <AvatarFallback className="bg-primary/10 text-[10px] font-bold text-primary">
        {anggota.nama.charAt(0).toUpperCase()}
      </AvatarFallback>
    </Avatar>
  )
}

/** Tumpukan avatar penanggung jawab (maks. 3 + sisa). */
export function TumpukanAvatar({ ids, anggota }: { ids: number[]; anggota: Map<number, Anggota> }) {
  const orang = ids.map(id => anggota.get(id)).filter((a): a is Anggota => !!a)
  if (orang.length === 0) return null
  return (
    <div className="flex -space-x-1.5" aria-label={`Ditugaskan: ${orang.map(o => o.nama).join(", ")}`}>
      {orang.slice(0, 3).map(o => <AvatarAnggota key={o.id} anggota={o} />)}
      {orang.length > 3 && (
        <span className="flex h-6 w-6 items-center justify-center rounded-full border-2 border-background bg-muted text-[10px] font-semibold">
          +{orang.length - 3}
        </span>
      )}
    </div>
  )
}

export const GAYA_PRIORITAS: Record<string, string> = {
  mendesak: "text-red-700 bg-red-50 border-red-200",
  penting: "text-orange-700 bg-orange-50 border-orange-200",
  sedang: "text-muted-foreground bg-muted border-border",
  rendah: "text-muted-foreground bg-transparent border-border",
}
