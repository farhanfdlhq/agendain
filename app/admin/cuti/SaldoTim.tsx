"use client"

import { useState } from "react"
import { toast } from "react-hot-toast"
import { ChevronLeft, ChevronRight } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { tampilTanggal, type AnggotaCuti, type DataCuti } from "./shared"

/** Saldo cuti tahunan semua anggota (penyetuju & HRD) + penyesuaian manual. */
export default function SaldoTim({ data, onTahun, onBerubah }: {
  data: DataCuti
  onTahun: (tahun: number) => void
  onBerubah: () => void
}) {
  const [sesuaikan, setSesuaikan] = useState<AnggotaCuti | null>(null)
  const [hari, setHari] = useState("")
  const [alasan, setAlasan] = useState("")
  const [saving, setSaving] = useState(false)
  const nama = new Map(data.anggota.map(a => [a.id, a.nama]))
  const batasSisa = new Intl.DateTimeFormat("id-ID", { month: "long", timeZone: "UTC" })
    .format(new Date(Date.UTC(2000, Math.max(0, data.pengaturan.batasBulanSisa - 1), 1)))

  const simpan = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!sesuaikan) return
    setSaving(true)
    try {
      const res = await fetch("/api/cuti/penyesuaian", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userId: sesuaikan.id, tahun: data.tahun, hari: Number(hari), alasan: alasan.trim() }),
      })
      const hasil = await res.json().catch(() => ({}))
      if (!res.ok) throw new Error(hasil.error || "Gagal menyimpan penyesuaian")
      toast.success("Saldo disesuaikan")
      setSesuaikan(null); setHari(""); setAlasan("")
      onBerubah()
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Gagal menyimpan penyesuaian")
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-2">
        <Button variant="ghost" size="icon" className="h-9 w-9" aria-label="Tahun sebelumnya" disabled={data.tahun <= 2026}
          onClick={() => onTahun(data.tahun - 1)}><ChevronLeft className="h-4 w-4" /></Button>
        <span className="min-w-16 text-center font-semibold tabular-nums" aria-live="polite">{data.tahun}</span>
        <Button variant="ghost" size="icon" className="h-9 w-9" aria-label="Tahun berikutnya"
          onClick={() => onTahun(data.tahun + 1)}><ChevronRight className="h-4 w-4" /></Button>
        <p className="ml-2 text-sm text-muted-foreground">
          Jatah {data.pengaturan.jatahTahunan} hari mulai {data.pengaturan.mulaiTahun}. Sisa tahun lalu berlaku sampai akhir {batasSisa}.
        </p>
      </div>

      <div className="overflow-x-auto rounded-xl border bg-card">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Anggota</TableHead>
              <TableHead className="text-right">Jatah</TableHead>
              <TableHead className="text-right">Penyesuaian</TableHead>
              <TableHead className="text-right">Sisa tahun lalu</TableHead>
              <TableHead className="text-right">Terpakai</TableHead>
              <TableHead className="text-right">Sisa</TableHead>
              <TableHead className="w-28" />
            </TableRow>
          </TableHeader>
          <TableBody>
            {data.anggota.map(a => {
              const s = data.saldo[a.id]
              if (!s) return null
              return (
                <TableRow key={a.id}>
                  <TableCell>
                    <span className="font-medium">{a.nama}</span>
                    {!a.berhakCuti && <span className="block text-xs text-muted-foreground">Tanpa jatah cuti tahunan</span>}
                  </TableCell>
                  <TableCell className="text-right tabular-nums">{s.jatah}</TableCell>
                  <TableCell className="text-right tabular-nums">{s.penyesuaian > 0 ? `+${s.penyesuaian}` : s.penyesuaian}</TableCell>
                  <TableCell className="text-right tabular-nums">
                    {s.sisaLalu}
                    {s.sisaLalu > 0 && s.sisaLaluHangus && <span className="block text-xs text-muted-foreground">hangus</span>}
                  </TableCell>
                  <TableCell className="text-right tabular-nums">{s.terpakai}</TableCell>
                  <TableCell className={`text-right font-semibold tabular-nums ${s.sisa < 0 ? "text-red-600 dark:text-red-400" : ""}`}>{s.sisa}</TableCell>
                  <TableCell className="text-right">
                    <Button variant="outline" size="sm" className="rounded-full" onClick={() => setSesuaikan(a)}>Sesuaikan</Button>
                  </TableCell>
                </TableRow>
              )
            })}
          </TableBody>
        </Table>
      </div>

      <section aria-labelledby="riwayat-penyesuaian" className="space-y-2">
        <h3 id="riwayat-penyesuaian" className="font-semibold">Riwayat penyesuaian</h3>
        {data.penyesuaian.length === 0 ? (
          <p className="text-sm text-muted-foreground">Belum ada penyesuaian saldo.</p>
        ) : (
          <ul className="divide-y rounded-xl border bg-card text-sm">
            {data.penyesuaian.map(p => (
              <li key={p.id} className="flex flex-wrap items-baseline gap-x-3 gap-y-1 px-4 py-2.5">
                <span className="font-medium">{nama.get(p.userId) ?? "Akun terhapus"}</span>
                <span className="tabular-nums">{p.hari > 0 ? `+${p.hari}` : p.hari} hari ({p.tahun})</span>
                <span className="text-muted-foreground">{p.alasan}</span>
                <span className="ml-auto text-xs text-muted-foreground">{p.olehNama ?? "-"}, {tampilTanggal(p.createdAt.slice(0, 10))}</span>
              </li>
            ))}
          </ul>
        )}
      </section>

      <Dialog open={!!sesuaikan} onOpenChange={o => { if (!o) setSesuaikan(null) }}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Sesuaikan saldo {sesuaikan?.nama}</DialogTitle>
            <DialogDescription>Tahun {data.tahun}. Angka positif menambah saldo, negatif mengurangi.</DialogDescription>
          </DialogHeader>
          <form onSubmit={simpan} className="grid gap-4">
            <div className="grid gap-2">
              <Label htmlFor="adj-hari">Jumlah hari</Label>
              <Input id="adj-hari" type="number" inputMode="numeric" min={-60} max={60} step={1} required value={hari}
                onChange={e => setHari(e.target.value)} placeholder="Mis. -2 atau 3" />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="adj-alasan">Alasan</Label>
              <Input id="adj-alasan" required minLength={3} maxLength={300} value={alasan} onChange={e => setAlasan(e.target.value)}
                placeholder="Mis. cuti Desember 2026 sebelum sistem ada" />
            </div>
            <DialogFooter>
              <Button type="button" variant="ghost" className="rounded-full" onClick={() => setSesuaikan(null)}>Batal</Button>
              <Button type="submit" className="rounded-full" disabled={saving || !Number(hari)}>{saving ? "Menyimpan…" : "Simpan"}</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  )
}
