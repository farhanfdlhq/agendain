"use client"

import { useState } from "react"
import { ChevronLeft, ChevronRight } from "lucide-react"
import { Button } from "@/components/ui/button"
import { garisMinggu, geserRentang, tambahHari, terlambat } from "@/lib/tasks"
import { cn } from "@/lib/utils"
import type { Tugas, UbahTugas } from "./shared"

const HARI = ["Sen", "Sel", "Rab", "Kam", "Jum", "Sab", "Min"]
const fmtBulan = new Intl.DateTimeFormat("id-ID", { month: "long", year: "numeric", timeZone: "UTC" })

/** "YYYY-MM" ± n bulan. */
function geserBulan(bulan: string, n: number) {
  const [y, m] = bulan.split("-").map(Number)
  return new Date(Date.UTC(y, m - 1 + n, 1)).toISOString().slice(0, 7)
}

/**
 * Tampilan Kalender seperti Planner: tugas tampil sebagai garis dari tanggal
 * mulai sampai tenggat (minggu mulai Senin). Digeser ke hari lain = tenggat
 * pindah ke hari itu, tanggal mulai ikut bergeser agar lamanya tetap.
 */
export default function Kalender({ tugas, hariIni, onBuka, onGeser }: {
  tugas: Tugas[]
  hariIni: string
  onBuka: (id: number) => void
  onGeser: (t: Tugas, ubah: UbahTugas) => void
}) {
  const [bulan, setBulan] = useState(hariIni.slice(0, 7))
  const [sasaran, setSasaran] = useState<string | null>(null)
  const [menyeret, setMenyeret] = useState(false)
  const awalBulan = `${bulan}-01`
  const offset = (new Date(`${awalBulan}T00:00:00Z`).getUTCDay() + 6) % 7
  const mulai = tambahHari(awalBulan, -offset)
  const hariBulan = new Date(Date.UTC(+bulan.slice(0, 4), +bulan.slice(5, 7), 0)).getUTCDate()
  const jumlahMinggu = Math.ceil((offset + hariBulan) / 7)
  const minggu = Array.from({ length: jumlahMinggu }, (_, w) => Array.from({ length: 7 }, (_, i) => tambahHari(mulai, w * 7 + i)))
  const tanpaTanggal = tugas.filter(t => !t.jatuhTempo && !t.mulai && t.status !== "selesai").length

  const jatuhkan = (e: React.DragEvent, tgl: string) => {
    e.preventDefault()
    setSasaran(null)
    setMenyeret(false)
    const t = tugas.find(x => x.id === Number(e.dataTransfer.getData("text/plain")))
    const ubah = t && geserRentang(t, tgl)
    if (t && ubah) onGeser(t, ubah)
  }

  return (
    <section aria-label="Kalender tugas" className="space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        <Button type="button" variant="outline" size="sm" className="h-9" onClick={() => setBulan(hariIni.slice(0, 7))}>Hari ini</Button>
        <Button type="button" variant="ghost" size="icon" className="h-9 w-9" aria-label="Bulan sebelumnya" onClick={() => setBulan(b => geserBulan(b, -1))}>
          <ChevronLeft className="h-4 w-4" />
        </Button>
        <Button type="button" variant="ghost" size="icon" className="h-9 w-9" aria-label="Bulan berikutnya" onClick={() => setBulan(b => geserBulan(b, 1))}>
          <ChevronRight className="h-4 w-4" />
        </Button>
        <h3 className="text-base font-semibold capitalize" aria-live="polite">{fmtBulan.format(new Date(`${awalBulan}T00:00:00Z`))}</h3>
        {tanpaTanggal > 0 && <p className="ml-auto text-sm text-muted-foreground">{tanpaTanggal} tugas belum punya tanggal</p>}
      </div>

      <div className="overflow-x-auto rounded-2xl border bg-card">
        <div className="min-w-[44rem]">
          <div className="grid grid-cols-7 border-b">
            {HARI.map(h => <div key={h} className="px-2 py-2 text-xs font-medium text-muted-foreground">{h}</div>)}
          </div>
          {minggu.map(hari => {
            const garis = garisMinggu(tugas, hari[0])
            const jalur = garis.reduce((n, g) => Math.max(n, g.jalur + 1), 0)
            return (
              // Sel hari jadi latar (membentang semua baris); garis tugas di baris jalur di atasnya.
              <div key={hari[0]} className="grid min-h-28 grid-cols-7 border-b last:border-b-0"
                style={{ gridTemplateRows: `2rem repeat(${jalur}, auto) minmax(0.75rem, 1fr)` }}>
                {hari.map((tgl, i) => {
                  const luar = !tgl.startsWith(bulan)
                  return (
                    <div key={tgl} style={{ gridColumn: i + 1, gridRow: `1 / span ${jalur + 2}` }}
                      onDragOver={e => { e.preventDefault(); if (sasaran !== tgl) setSasaran(tgl) }}
                      onDrop={e => jatuhkan(e, tgl)}
                      className={cn("border-r p-1.5 last:border-r-0", luar && "bg-muted/40", sasaran === tgl && "bg-primary/10")}>
                      <p className={cn("flex h-6 w-6 items-center justify-center rounded-full text-xs",
                        tgl === hariIni ? "bg-primary font-semibold text-primary-foreground" : luar ? "text-muted-foreground" : "")}>
                        {Number(tgl.slice(8))}
                      </p>
                    </div>
                  )
                })}
                {garis.map(({ t, dari, sampai, jalur: j, lanjutKiri, lanjutKanan }) => {
                  const selesai = t.status === "selesai"
                  return (
                    <div key={t.id} draggable
                      style={{ gridColumn: `${dari + 1} / ${sampai + 2}`, gridRow: j + 2 }}
                      onDragStart={e => { e.dataTransfer.setData("text/plain", String(t.id)); e.dataTransfer.effectAllowed = "move"; setMenyeret(true) }}
                      onDragEnd={() => { setMenyeret(false); setSasaran(null) }}
                      // Saat menyeret, garis diabaikan agar sel hari di bawahnya menerima jatuhan.
                      className={cn("relative z-10 py-0.5", lanjutKiri ? "pl-0" : "pl-1", lanjutKanan ? "pr-0" : "pr-1", menyeret && "pointer-events-none")}>
                      <button type="button" onClick={() => onBuka(t.id)} title={t.judul}
                        className={cn("block w-full truncate border px-1.5 py-0.5 text-left text-xs hover:brightness-95",
                          lanjutKiri ? "rounded-l-none border-l-0" : "rounded-l-md",
                          lanjutKanan ? "rounded-r-none border-r-0" : "rounded-r-md",
                          selesai ? "bg-muted text-muted-foreground line-through"
                            : terlambat(t.jatuhTempo, t.status, hariIni) ? "border-red-300 bg-red-50 text-red-700"
                              : "border-primary/30 bg-primary/10 text-foreground")}>
                        {t.judul}
                      </button>
                    </div>
                  )
                })}
              </div>
            )
          })}
        </div>
      </div>
    </section>
  )
}
