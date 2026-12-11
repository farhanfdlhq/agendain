"use client"

import { useState } from "react"
import { toast } from "react-hot-toast"
import { Plus } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { DatePicker } from "@/components/ui/date-picker"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import type { Anggota, Tugas, UbahTugas } from "./shared"

/**
 * "Tambahkan tugas" di atas kolom papan, seperti Planner: nama wajib,
 * tenggat dan penanggung jawab opsional. Setelah tugas masuk, form ditutup;
 * Esc atau Batal juga menutupnya.
 */
export default function TambahCepat({ kolom, awal, anggota, onDibuat }: {
  kolom: string
  /** Nilai kolom tempat tugas ditambahkan (wadah, status, tenggat, orang, dst.). */
  awal: UbahTugas
  anggota: Anggota[]
  onDibuat: (t: Tugas) => void
}) {
  const [buka, setBuka] = useState(false)
  const [judul, setJudul] = useState("")
  const tenggatAwal = awal.jatuhTempo ?? ""
  const orangAwal = awal.assigneeIds?.length ? String(awal.assigneeIds[0]) : "none"
  const [tenggat, setTenggat] = useState(tenggatAwal)
  const [orang, setOrang] = useState(orangAwal)
  const [saving, setSaving] = useState(false)

  const tutup = () => { setBuka(false); setJudul(""); setTenggat(tenggatAwal); setOrang(orangAwal) }

  const simpan = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!judul.trim() || saving) return
    setSaving(true)
    try {
      const res = await fetch("/api/tugas", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...awal,
          judul: judul.trim(),
          jatuhTempo: tenggat || null,
          assigneeIds: orang === "none" ? [] : [Number(orang)],
        }),
      })
      const hasil = await res.json().catch(() => ({}))
      if (!res.ok) throw new Error(hasil.error || "Gagal menambah tugas")
      onDibuat(hasil)
      // Form ditutup & dikosongkan agar jelas tugas sudah masuk (kartunya muncul di kolom).
      tutup()
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Gagal menambah tugas")
    } finally {
      setSaving(false)
    }
  }

  if (!buka) {
    return (
      <Button type="button" variant="ghost" className="h-9 w-full justify-start rounded-xl text-muted-foreground"
        onClick={() => setBuka(true)}>
        <Plus className="mr-2 h-4 w-4" /> Tambahkan tugas
      </Button>
    )
  }

  return (
    <form onSubmit={simpan} onKeyDown={e => { if (e.key === "Escape") { e.stopPropagation(); tutup() } }}
      className="space-y-2 rounded-xl border bg-card p-2.5 shadow-xs">
      <Input autoFocus required maxLength={200} value={judul} onChange={e => setJudul(e.target.value)}
        placeholder="Masukkan nama tugas" aria-label={`Nama tugas baru di ${kolom}`} className="h-9" />
      <DatePicker value={tenggat} onChange={setTenggat} placeholder="Tetapkan tenggat" className="h-9 w-full" />
      <Select value={orang} onValueChange={setOrang}>
        <SelectTrigger className="h-9 w-full" aria-label="Tetapkan penanggung jawab"><SelectValue /></SelectTrigger>
        <SelectContent>
          <SelectItem value="none">Belum ditetapkan</SelectItem>
          {anggota.map(a => <SelectItem key={a.id} value={String(a.id)}>{a.nama}</SelectItem>)}
        </SelectContent>
      </Select>
      <div className="flex gap-2">
        <Button type="button" variant="ghost" size="sm" className="h-9 flex-1" onClick={tutup}>Batal</Button>
        <Button type="submit" size="sm" className="h-9 flex-1" disabled={saving || !judul.trim()}>
          {saving ? "Menambah..." : "Tambahkan tugas"}
        </Button>
      </div>
    </form>
  )
}
