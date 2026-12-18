"use client"

import { useMemo, useState } from "react"
import { toast } from "react-hot-toast"
import { Button } from "@/components/ui/button"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { DatePicker } from "@/components/ui/date-picker"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { JENIS_CUTI, hariKerja, type JenisCuti } from "@/lib/cuti"
import { teksHari, type DataCuti, type Pengajuan } from "./shared"

/** Form "Ajukan cuti/izin" untuk diri sendiri. Hari kerja & sisa saldo dihitung langsung saat mengisi. */
export default function AjukanDialog({ data, onClose, onDibuat }: {
  data: DataCuti
  onClose: () => void
  onDibuat: (p: Pengajuan) => void
}) {
  const [jenis, setJenis] = useState<JenisCuti>("tahunan")
  const [alasan, setAlasan] = useState("")
  const [mulai, setMulai] = useState("")
  const [selesai, setSelesai] = useState("")
  const [catatan, setCatatan] = useState("")
  const [saving, setSaving] = useState(false)

  const libur = useMemo(() => new Set(data.libur.map(l => l.tanggal)), [data.libur])
  const hariList = mulai && selesai && mulai <= selesai ? hariKerja(mulai, selesai, libur) : null
  const hari = hariList?.length ?? null
  // Saldo per tahun: cuti lintas tahun memotong saldo tahunnya masing-masing.
  const hariTahunIni = hariList?.filter(d => d.startsWith(String(data.tahun))).length ?? 0
  const saldo = data.saldo[data.saya.id]
  const batasKhusus = jenis === "khusus" ? data.pengaturan.izinKhusus.find(a => a.id === alasan)?.hari ?? null : null

  const kirim = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!mulai || !selesai) { toast.error("Isi tanggal mulai dan selesai"); return }
    if (jenis === "khusus" && !alasan) { toast.error("Pilih alasan izin khusus"); return }
    setSaving(true)
    try {
      const res = await fetch("/api/cuti", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ jenis, alasanKhusus: jenis === "khusus" ? alasan : null, mulai, selesai, catatan: catatan.trim() || null }),
      })
      const hasil = await res.json().catch(() => ({}))
      if (!res.ok) throw new Error(hasil.error || "Gagal mengajukan")
      toast.success(hasil.status === "disetujui" ? "Pengajuan langsung disetujui" : "Pengajuan dikirim ke penyetuju")
      onDibuat(hasil)
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Gagal mengajukan")
    } finally {
      setSaving(false)
    }
  }

  return (
    <Dialog open onOpenChange={o => { if (!o) onClose() }}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Ajukan cuti atau izin</DialogTitle>
          <DialogDescription>Akhir pekan, libur nasional, dan cuti bersama tidak dihitung.</DialogDescription>
        </DialogHeader>
        <form onSubmit={kirim} className="grid gap-4">
          <div className="grid gap-2">
            <Label htmlFor="cuti-jenis">Jenis</Label>
            <Select value={jenis} onValueChange={v => setJenis(v as JenisCuti)}>
              <SelectTrigger id="cuti-jenis"><SelectValue /></SelectTrigger>
              <SelectContent>
                {JENIS_CUTI.map(j => <SelectItem key={j.id} value={j.id}>{j.label}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
          {jenis === "khusus" && (
            <div className="grid gap-2">
              <Label htmlFor="cuti-alasan">Alasan</Label>
              <Select value={alasan} onValueChange={setAlasan}>
                <SelectTrigger id="cuti-alasan"><SelectValue placeholder="Pilih alasan" /></SelectTrigger>
                <SelectContent>
                  {data.pengaturan.izinKhusus.map(a => (
                    <SelectItem key={a.id} value={a.id}>{a.nama}{a.hari ? ` (${a.hari} hari)` : ""}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          )}
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="grid gap-2">
              <Label htmlFor="cuti-mulai">Mulai</Label>
              <DatePicker id="cuti-mulai" value={mulai} max={selesai || undefined}
                onChange={v => { setMulai(v); if (!selesai || selesai < v) setSelesai(v) }} />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="cuti-selesai">Selesai</Label>
              <DatePicker id="cuti-selesai" value={selesai} min={mulai || undefined} onChange={setSelesai} />
            </div>
          </div>

          {hari !== null && (
            <div className="space-y-1 rounded-xl border bg-muted/40 px-3 py-2.5 text-sm" aria-live="polite">
              <p className="font-medium">{hari === 0 ? "Rentang ini tidak berisi hari kerja." : teksHari(hari)}</p>
              {jenis === "tahunan" && saldo && hariTahunIni > 0 && (
                <p className={hariTahunIni > saldo.sisa ? "text-red-600 dark:text-red-400" : "text-muted-foreground"}>
                  Sisa cuti tahunan {data.tahun}: {saldo.sisa} hari{hariTahunIni !== hari ? ` (${hariTahunIni} hari pengajuan ini jatuh di ${data.tahun})` : ""}{hariTahunIni > saldo.sisa ? `; melebihi sisa ${hariTahunIni - saldo.sisa} hari. Tetap bisa diajukan, keputusan di penyetuju.` : `, setelah ini ${saldo.sisa - hariTahunIni} hari.`}
                </p>
              )}
              {batasKhusus !== null && hari > batasKhusus && (
                <p className="text-amber-700 dark:text-amber-400">Melebihi {batasKhusus} hari yang diatur untuk alasan ini.</p>
              )}
            </div>
          )}

          <div className="grid gap-2">
            <Label htmlFor="cuti-catatan">Catatan <span className="font-normal text-muted-foreground">(opsional)</span></Label>
            <Textarea id="cuti-catatan" rows={3} maxLength={1000} value={catatan} onChange={e => setCatatan(e.target.value)}
              placeholder="Mis. keperluan keluarga, siapa yang menggantikan pekerjaan" />
          </div>
          <DialogFooter>
            <Button type="button" variant="ghost" className="rounded-full" onClick={onClose}>Batal</Button>
            <Button type="submit" className="rounded-full" disabled={saving || hari === 0}>{saving ? "Mengirim…" : "Ajukan"}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
