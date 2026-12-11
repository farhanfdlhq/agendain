"use client"

import { useState } from "react"
import { toast } from "react-hot-toast"
import { Trash2 } from "lucide-react"
import { useConfirm } from "@/components/Providers/ConfirmProvider"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { WARNA_LABEL } from "@/lib/tasks"
import { ChipLabel, type LabelTugas } from "./shared"

const NAMA_WARNA: Record<string, string> = {
  abu: "Abu-abu", merah: "Merah", oranye: "Oranye", kuning: "Kuning", hijau: "Hijau", biru: "Biru", ungu: "Ungu", pink: "Pink",
}

async function kirim(url: string, method: string, body?: unknown) {
  const res = await fetch(url, {
    method,
    headers: body ? { "Content-Type": "application/json" } : undefined,
    body: body ? JSON.stringify(body) : undefined,
  })
  const hasil = await res.json().catch(() => ({}))
  if (!res.ok) throw new Error(hasil.error || "Gagal menyimpan label")
  return hasil
}

function PilihWarna({ value, onChange, label }: { value: string; onChange: (v: string) => void; label: string }) {
  return (
    <Select value={value} onValueChange={onChange}>
      <SelectTrigger className="h-9 w-32 shrink-0" aria-label={label}><SelectValue /></SelectTrigger>
      <SelectContent>
        {Object.keys(WARNA_LABEL).map(w => (
          <SelectItem key={w} value={w}><ChipLabel label={{ nama: NAMA_WARNA[w], warna: w }} /></SelectItem>
        ))}
      </SelectContent>
    </Select>
  )
}

/** Kelola daftar label tugas (seperti label Planner). Perubahan langsung tersimpan. */
export default function LabelDialog({ labels, onChange, onClose }: {
  labels: LabelTugas[]
  onChange: (labels: LabelTugas[]) => void
  onClose: () => void
}) {
  const { confirm } = useConfirm()
  const [nama, setNama] = useState("")
  const [warna, setWarna] = useState("biru")
  const [draf, setDraf] = useState<Record<number, string>>({})

  const tambah = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!nama.trim()) return
    try {
      const l = await kirim("/api/tugas/label", "POST", { nama: nama.trim(), warna })
      onChange([...labels, l].sort((a, b) => a.nama.localeCompare(b.nama)))
      setNama("")
    } catch (err) { toast.error((err as Error).message) }
  }

  const ubah = async (l: LabelTugas, perubahan: Partial<Pick<LabelTugas, "nama" | "warna">>) => {
    const next = { nama: l.nama, warna: l.warna, ...perubahan }
    if (!next.nama.trim() || (next.nama === l.nama && next.warna === l.warna)) return
    try {
      await kirim(`/api/tugas/label/${l.id}`, "PUT", { nama: next.nama.trim(), warna: next.warna })
      onChange(labels.map(x => (x.id === l.id ? { ...x, ...next, nama: next.nama.trim() } : x)))
    } catch (err) {
      toast.error((err as Error).message)
      setDraf(d => ({ ...d, [l.id]: l.nama }))
    }
  }

  const hapus = async (l: LabelTugas) => {
    const pesan = l.dipakai
      ? `Label "${l.nama}" dilepas dari ${l.dipakai} tugas. Tugasnya tetap ada.`
      : `Label "${l.nama}" akan dihapus.`
    if (!(await confirm({ title: "Hapus label", message: pesan, confirmText: "Ya, hapus" }))) return
    try {
      await kirim(`/api/tugas/label/${l.id}`, "DELETE")
      onChange(labels.filter(x => x.id !== l.id))
    } catch (err) { toast.error((err as Error).message) }
  }

  return (
    <Dialog open onOpenChange={o => { if (!o) onClose() }}>
      <DialogContent className="sm:max-w-lg max-h-[92dvh] overflow-y-auto rounded-2xl">
        <DialogHeader>
          <DialogTitle>Kelola label</DialogTitle>
          <DialogDescription>Label membantu mengelompokkan tugas.</DialogDescription>
        </DialogHeader>

        <ul className="space-y-2">
          {labels.length === 0 && <li className="text-sm text-muted-foreground">Belum ada label.</li>}
          {labels.map(l => (
            <li key={l.id} className="flex items-center gap-2">
              <Input className="h-9" maxLength={40} aria-label={`Nama label ${l.nama}`}
                value={draf[l.id] ?? l.nama}
                onChange={e => setDraf(d => ({ ...d, [l.id]: e.target.value }))}
                onBlur={() => ubah(l, { nama: draf[l.id] ?? l.nama })}
                onKeyDown={e => { if (e.key === "Enter") e.currentTarget.blur() }} />
              <PilihWarna value={l.warna} label={`Warna label ${l.nama}`} onChange={w => ubah(l, { warna: w })} />
              <Button type="button" variant="ghost" size="icon" className="h-9 w-9 shrink-0" aria-label={`Hapus label ${l.nama}`} onClick={() => hapus(l)}>
                <Trash2 className="h-4 w-4" />
              </Button>
            </li>
          ))}
        </ul>

        <form onSubmit={tambah} className="flex items-center gap-2 border-t pt-4">
          <Input className="h-9" maxLength={40} placeholder="Nama label baru" aria-label="Nama label baru"
            value={nama} onChange={e => setNama(e.target.value)} />
          <PilihWarna value={warna} label="Warna label baru" onChange={setWarna} />
          <Button type="submit" size="sm" className="h-9 shrink-0" disabled={!nama.trim()}>Tambah</Button>
        </form>
      </DialogContent>
    </Dialog>
  )
}
