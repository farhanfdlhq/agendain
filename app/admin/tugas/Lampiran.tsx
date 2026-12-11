"use client"

import { useRef, useState } from "react"
import { toast } from "react-hot-toast"
import { Link2, MoreHorizontal, Paperclip } from "lucide-react"
import { useConfirm } from "@/components/Providers/ConfirmProvider"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu"
import { MAKS_LAMPIRAN_PER_TUGAS, MAKS_UKURAN_LAMPIRAN, TIPE_LAMPIRAN } from "@/lib/tasks"
import { extensionForType } from "@/lib/upload-name"
import { cn } from "@/lib/utils"

export type Lampiran = { id: number; nama: string; url: string | null; mime: string | null; ukuran: number | null; diKartu: boolean; createdAt: string }
type LampiranRingkas = Pick<Lampiran, "id" | "nama" | "url" | "mime">

const ukuranTampil = (b: number) => (b < 1024 * 1024 ? `${Math.max(1, Math.round(b / 1024))} KB` : `${(b / 1024 / 1024).toFixed(1)} MB`)

// Warna jenis file seperti ikon Office di Planner.
const WARNA_EKSTENSI: Record<string, string> = {
  pdf: "text-red-600", doc: "text-blue-700", docx: "text-blue-700",
  xls: "text-green-700", xlsx: "text-green-700", ppt: "text-orange-600", pptx: "text-orange-600",
}

export const hrefLampiran = (l: LampiranRingkas) => l.url ?? `/api/tugas/lampiran/${l.id}`

/** Penanda jenis lampiran: thumbnail gambar, ikon tautan, atau ekstensi berwarna (PDF, DOCX, ...). */
export function IkonLampiran({ l, className }: { l: LampiranRingkas; className?: string }) {
  if (l.mime?.startsWith("image/")) {
    // <img> biasa: file privat lewat API berizin, bukan aset publik untuk next/image
    return <img src={`/api/tugas/lampiran/${l.id}?thumb=1`} alt="" className={cn("shrink-0 rounded object-cover", className)} />
  }
  if (l.url) return <Link2 className={cn("shrink-0 p-1.5 text-muted-foreground", className)} aria-hidden />
  const ext = (l.mime && extensionForType(l.mime)) || "file"
  return (
    <span aria-hidden className={cn("flex shrink-0 items-center justify-center text-[10px] font-bold uppercase", WARNA_EKSTENSI[ext] ?? "text-muted-foreground", className)}>
      {ext}
    </span>
  )
}

/**
 * Tab "Lampiran" di detail tugas, seperti Planner: daftar lampiran dengan menu `...`
 * (Buka, Edit, Tampilkan di kartu, Hapus) dan tombol "Tambahkan lampiran" (File / Tautan) di bawahnya.
 * Tersimpan langsung, terpisah dari tombol Simpan tugas.
 */
export default function LampiranTugas({ tugasId, items, onChange }: {
  tugasId: number
  items: Lampiran[]
  onChange: (items: Lampiran[]) => void
}) {
  const { confirm } = useConfirm()
  const fileRef = useRef<HTMLInputElement>(null)
  // Menu memulihkan fokus ke tombolnya saat tertutup; saat memilih Tautan, fokus ke kolom alamat.
  const keTautan = useRef(false)
  const urlRef = useRef<HTMLInputElement>(null)
  const [busy, setBusy] = useState(false)
  const [formTautan, setFormTautan] = useState(false)
  const [url, setUrl] = useState("")
  const [nama, setNama] = useState("")
  // Menu "Edit": ubah nama (dan alamat bila tautan) langsung di baris lampiran.
  const [ubah, setUbah] = useState<{ id: number; nama: string; url: string | null } | null>(null)
  const penuh = items.length >= MAKS_LAMPIRAN_PER_TUGAS

  const kirim = async (body: FormData | string) => {
    setBusy(true)
    try {
      const res = await fetch(`/api/tugas/${tugasId}/lampiran`, {
        method: "POST",
        ...(typeof body === "string" && { headers: { "Content-Type": "application/json" } }),
        body,
      })
      const hasil = await res.json().catch(() => ({}))
      if (!res.ok) throw new Error(hasil.error || "Gagal menambah lampiran")
      onChange([...items, hasil])
      return true
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Gagal menambah lampiran")
      return false
    } finally {
      setBusy(false)
    }
  }

  const pilihFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    e.target.value = ""
    if (!file) return
    if (file.size > MAKS_UKURAN_LAMPIRAN) { toast.error("Ukuran file maksimal 10 MB."); return }
    const fd = new FormData()
    fd.append("file", file)
    if (await kirim(fd)) toast.success("File dilampirkan")
  }

  const simpanTautan = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!url.trim()) return
    if (await kirim(JSON.stringify({ url: url.trim(), nama: nama.trim() || undefined }))) {
      setUrl(""); setNama(""); setFormTautan(false)
    }
  }

  const perbarui = async (id: number, body: { diKartu?: boolean; nama?: string; url?: string }) => {
    const res = await fetch(`/api/tugas/lampiran/${id}`, {
      method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body),
    })
    const hasil = await res.json().catch(() => ({}))
    if (!res.ok) { toast.error(hasil.error || "Gagal mengubah lampiran"); return false }
    // Hanya satu lampiran yang tampil di kartu: yang lain ikut dilepas.
    onChange(items.map(x => (x.id === id ? hasil : body.diKartu ? { ...x, diKartu: false } : x)))
    return true
  }

  // Form Edit tertutup: fokus kembali ke lampiran itu, bukan hilang ke halaman (pengguna keyboard).
  const tutupUbah = () => {
    const id = ubah?.id
    setUbah(null)
    requestAnimationFrame(() => document.getElementById(`lampiran-${id}`)?.focus())
  }

  const simpanUbah = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!ubah?.nama.trim()) return
    const lama = items.find(x => x.id === ubah.id)
    const body = {
      ...(ubah.nama.trim() !== lama?.nama && { nama: ubah.nama.trim() }),
      ...(ubah.url !== null && ubah.url.trim() !== lama?.url && { url: ubah.url.trim() }),
    }
    if (Object.keys(body).length === 0 || (await perbarui(ubah.id, body))) tutupUbah()
  }

  const hapus = async (l: Lampiran) => {
    if (!(await confirm({ title: "Hapus lampiran", message: `"${l.nama}" akan dihapus dari tugas ini.`, confirmText: "Hapus" }))) return
    const res = await fetch(`/api/tugas/lampiran/${l.id}`, { method: "DELETE" })
    if (res.ok) onChange(items.filter(x => x.id !== l.id))
    else toast.error((await res.json().catch(() => ({}))).error || "Gagal menghapus lampiran")
  }

  return (
    <div className="space-y-3">
      {items.length === 0 && !formTautan && (
        <p className="text-sm text-muted-foreground">Belum ada lampiran. Gambar, PDF, Word, Excel, PowerPoint (maks. 10 MB) atau tautan.</p>
      )}

      {items.length > 0 && (
        <ul className="space-y-2">
          {items.map(l => ubah?.id === l.id ? (
            <li key={l.id} className="rounded-lg border p-3">
              <form onSubmit={simpanUbah} className="space-y-2">
                <Input autoFocus required maxLength={200} value={ubah.nama} aria-label="Nama lampiran"
                  onChange={e => setUbah({ ...ubah, nama: e.target.value })} />
                {ubah.url !== null && (
                  <Input type="url" required maxLength={2000} value={ubah.url} aria-label="Alamat tautan"
                    onChange={e => setUbah({ ...ubah, url: e.target.value })} />
                )}
                <div className="flex justify-end gap-2">
                  <Button type="button" variant="outline" size="sm" onClick={tutupUbah}>Batal</Button>
                  <Button type="submit" size="sm" disabled={!ubah.nama.trim()}>Simpan</Button>
                </div>
              </form>
            </li>
          ) : (
            <li key={l.id} className="flex items-center gap-4 rounded-lg border px-4 py-3">
              <IkonLampiran l={l} className="h-9 w-9" />
              <div className="min-w-0 flex-1">
                <a id={`lampiran-${l.id}`} href={hrefLampiran(l)} target="_blank" rel="noopener noreferrer"
                  className="block truncate text-sm font-semibold hover:underline">{l.nama}</a>
                <p className="truncate text-xs text-muted-foreground">
                  {l.url ?? [l.mime && extensionForType(l.mime)?.toUpperCase(), l.ukuran && ukuranTampil(l.ukuran)].filter(Boolean).join(" · ")}
                  {l.diKartu && " · Tampil di kartu"}
                </p>
              </div>
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button type="button" variant="ghost" size="icon" className="h-8 w-8 shrink-0" aria-label={`Menu lampiran ${l.nama}`}>
                    <MoreHorizontal className="h-4 w-4" />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="w-52">
                  <DropdownMenuItem asChild>
                    <a href={hrefLampiran(l)} target="_blank" rel="noopener noreferrer">Buka</a>
                  </DropdownMenuItem>
                  <DropdownMenuItem onSelect={() => setUbah({ id: l.id, nama: l.nama, url: l.url })}>Edit</DropdownMenuItem>
                  <DropdownMenuItem onSelect={() => void perbarui(l.id, { diKartu: !l.diKartu })}>
                    {l.diKartu ? "Jangan tampilkan di kartu" : "Tampilkan di kartu"}
                  </DropdownMenuItem>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem variant="destructive" onSelect={() => void hapus(l)}>Hapus</DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </li>
          ))}
        </ul>
      )}

      {formTautan && (
        <form onSubmit={simpanTautan} className="space-y-2 rounded-lg border p-3">
          <Input ref={urlRef} type="url" required maxLength={2000} value={url} onChange={e => setUrl(e.target.value)}
            placeholder="https://" aria-label="Alamat tautan" />
          <Input maxLength={200} value={nama} onChange={e => setNama(e.target.value)}
            placeholder="Teks yang ditampilkan (opsional)" aria-label="Teks yang ditampilkan" />
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" size="sm" onClick={() => { setFormTautan(false); setUrl(""); setNama("") }}>Batal</Button>
            <Button type="submit" size="sm" disabled={busy || !url.trim()}>Lampirkan</Button>
          </div>
        </form>
      )}

      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button type="button" variant="outline" disabled={busy || penuh}>
            <Paperclip className="mr-1.5 h-4 w-4" aria-hidden />
            {busy ? "Mengunggah..." : penuh ? `Maksimal ${MAKS_LAMPIRAN_PER_TUGAS} lampiran` : "Tambahkan lampiran"}
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="start" className="w-44"
          onCloseAutoFocus={e => { if (keTautan.current) { e.preventDefault(); keTautan.current = false; urlRef.current?.focus() } }}>
          <DropdownMenuItem onSelect={() => fileRef.current?.click()}>File</DropdownMenuItem>
          <DropdownMenuItem onSelect={() => { keTautan.current = true; setFormTautan(true) }}>Tautan</DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
      <input ref={fileRef} type="file" hidden accept={TIPE_LAMPIRAN.join(",")} onChange={pilihFile} />
    </div>
  )
}
