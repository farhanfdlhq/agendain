"use client"

import { useEffect, useMemo, useState } from "react"
import { toast } from "react-hot-toast"
import { Check, MessageSquare, MoreHorizontal, Plus, Tag, UserPlus, X } from "lucide-react"
import { useConfirm } from "@/components/Providers/ConfirmProvider"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { TiptapEditor } from "@/components/ui/tiptap-editor"
import { Checkbox } from "@/components/ui/checkbox"
import { DatePicker } from "@/components/ui/date-picker"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogTitle } from "@/components/ui/dialog"
import { DropdownMenu, DropdownMenuCheckboxItem, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu"
import AirplaneLoader from "@/components/ui/airplane-loader"
import { PRIORITAS_TUGAS, STATUS_TUGAS, WARNA_LABEL, tautanWhatsApp, teksPolos, type WarnaLabel } from "@/lib/tasks"
import { cn } from "@/lib/utils"
import { AvatarAnggota, type DataTugas, type Tugas } from "./shared"
import LampiranTugas, { type Lampiran } from "./Lampiran"

type Komentar = { id: number; isi: string; createdAt: string; author: { id: number; nama: string; avatar: string | null } | null }
type Form = {
  judul: string
  deskripsi: string
  status: string
  prioritas: string
  mulai: string
  jatuhTempo: string
  openTripId: string
  wadahId: string
  assigneeIds: number[]
  labelIds: number[]
  checklist: { teks: string; selesai: boolean }[]
  checklistDiPapan: boolean
}

const fmtWaktu = new Intl.DateTimeFormat("id-ID", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })

/** Form → bentuk API (tanggal kosong = null, pilihan "none" = null). */
function keMuatan(f: Form) {
  return {
    ...f,
    deskripsi: f.deskripsi.trim() || null,
    mulai: f.mulai || null,
    jatuhTempo: f.jatuhTempo || null,
    openTripId: f.openTripId === "none" ? null : Number(f.openTripId),
    wadahId: f.wadahId === "none" ? null : Number(f.wadahId),
  }
}

/** Lingkaran centang ala Planner (tugas & item daftar periksa). */
function Lingkaran({ aktif, label, onClick, className }: { aktif: boolean; label: string; onClick: () => void; className?: string }) {
  return (
    <button type="button" aria-pressed={aktif} aria-label={label} title={label} onClick={onClick}
      className={cn("flex h-5 w-5 shrink-0 items-center justify-center rounded-full border-2 transition-colors",
        aktif ? "border-green-600 bg-green-600 text-white" : "border-muted-foreground/50 text-transparent hover:border-green-600 hover:text-green-600",
        className)}>
      <Check className="h-3 w-3" strokeWidth={3} aria-hidden />
    </button>
  )
}

/**
 * Buat/ubah satu tugas. `tugasId` null = tugas baru. Simpan hanya mengirim
 * kolom yang diubah, jadi tidak menimpa perubahan rekan di kolom lain
 * (mis. status yang digeser di papan saat dialog terbuka). Komentar terkirim
 * langsung (bukan bagian form).
 */
export default function TugasDialog({ tugasId, statusAwal, wadahAwal, data, onClose, onSaved, onDeleted, onLampiran }: {
  tugasId: number | null
  statusAwal: string
  /** Id wadah saat tugas baru dibuat dari kolom wadah di papan. */
  wadahAwal: number | null
  data: DataTugas
  onClose: () => void
  onSaved: (t: Tugas, baru: boolean) => void
  onDeleted: (id: number) => void
  /** Jumlah lampiran berubah: ikon klip di kartu papan ikut diperbarui. */
  onLampiran: (id: number, lampiran: Lampiran[]) => void
}) {
  const { confirm } = useConfirm()
  const baru = tugasId === null
  const kosong: Form = {
    judul: "", deskripsi: "", status: statusAwal, prioritas: "sedang", mulai: "", jatuhTempo: "",
    openTripId: "none", wadahId: wadahAwal ? String(wadahAwal) : "none", assigneeIds: [data.saya], labelIds: [], checklist: [], checklistDiPapan: false,
  }
  const [form, setForm] = useState<Form>(kosong)
  const [awal, setAwal] = useState<Form>(kosong)
  const [meta, setMeta] = useState<{ dibuatOleh: string | null; createdAt: string; selesaiAt: string | null; selesaiOlehId: number | null } | null>(null)
  const [komentar, setKomentar] = useState<Komentar[]>([])
  const [lampiran, setLampiran] = useState<Lampiran[]>([])
  // Tab "Detail tugas" / "Lampiran" seperti Planner.
  const [tab, setTab] = useState<"detail" | "lampiran">("detail")
  const [komentarBaru, setKomentarBaru] = useState("")
  const [itemBaru, setItemBaru] = useState("")
  const [loading, setLoading] = useState(!baru)
  const [saving, setSaving] = useState(false)
  const [sending, setSending] = useState(false)
  // Panel "Obrolan tugas" di samping form (seperti Planner); terbuka sendiri bila sudah ada komentar.
  const [obrolan, setObrolan] = useState(false)

  useEffect(() => {
    if (tugasId === null) return
    const ctrl = new AbortController()
    fetch(`/api/tugas/${tugasId}`, { signal: ctrl.signal })
      .then(res => (res.ok ? res.json() : Promise.reject(new Error(res.status === 404 ? "Tugas tidak ditemukan" : "Gagal memuat tugas"))))
      .then(t => {
        const f: Form = {
          judul: t.judul, deskripsi: t.deskripsi ?? "", status: t.status, prioritas: t.prioritas,
          mulai: t.mulai ?? "", jatuhTempo: t.jatuhTempo ?? "",
          openTripId: t.openTripId ? String(t.openTripId) : "none",
          wadahId: t.wadahId ? String(t.wadahId) : "none",
          assigneeIds: t.assigneeIds, labelIds: t.labelIds, checklist: t.checklist, checklistDiPapan: t.checklistDiPapan,
        }
        setForm(f); setAwal(f)
        setMeta({ dibuatOleh: t.dibuatOleh, createdAt: t.createdAt, selesaiAt: t.selesaiAt, selesaiOlehId: t.selesaiOlehId })
        setKomentar(t.komentar)
        setLampiran(t.lampiran)
        setObrolan(t.komentar.length > 0)
        setLoading(false)
      })
      .catch(e => {
        if (ctrl.signal.aborted) return
        toast.error(e.message)
        onClose()
      })
    return () => ctrl.abort()
  }, [tugasId, onClose])

  const berubah = useMemo(() => JSON.stringify(form) !== JSON.stringify(awal), [form, awal])
  const set = <K extends keyof Form>(k: K, v: Form[K]) => setForm(f => ({ ...f, [k]: v }))
  const toggle = (k: "assigneeIds" | "labelIds", id: number) =>
    setForm(f => ({ ...f, [k]: f[k].includes(id) ? f[k].filter(x => x !== id) : [...f[k], id] }))

  const tutup = async () => {
    if (berubah && !(await confirm({ title: "Buang perubahan?", message: "Perubahan pada tugas ini belum disimpan.", confirmText: "Buang" }))) return
    onClose()
  }

  const tambahItem = () => {
    const teks = itemBaru.trim()
    if (!teks) return
    set("checklist", [...form.checklist, { teks, selesai: false }])
    setItemBaru("")
  }

  const simpan = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!form.judul.trim()) { toast.error("Judul harus diisi"); return }
    if (form.mulai && form.jatuhTempo && form.mulai > form.jatuhTempo) {
      toast.error("Tanggal mulai tidak boleh sesudah tenggat"); return
    }
    const muatan = keMuatan(form)
    const lama = keMuatan(awal)
    const kirim = baru ? muatan : Object.fromEntries(
      Object.entries(muatan).filter(([k, v]) => JSON.stringify(v) !== JSON.stringify(lama[k as keyof typeof lama])),
    )
    setSaving(true)
    try {
      const res = await fetch(baru ? "/api/tugas" : `/api/tugas/${tugasId}`, {
        method: baru ? "POST" : "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(kirim),
      })
      const hasil = await res.json().catch(() => ({}))
      if (!res.ok) throw new Error(hasil.error || "Gagal menyimpan tugas")
      toast.success(baru ? "Tugas dibuat" : "Tugas disimpan")
      onSaved(hasil, baru)
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Gagal menyimpan tugas")
    } finally {
      setSaving(false)
    }
  }

  const hapus = async () => {
    if (!(await confirm({ title: "Hapus tugas", message: `"${awal.judul}" beserta daftar periksa, lampiran, dan komentarnya akan dihapus permanen.`, confirmText: "Ya, hapus" }))) return
    const res = await fetch(`/api/tugas/${tugasId}`, { method: "DELETE" })
    if (res.ok) { toast.success("Tugas dihapus"); onDeleted(tugasId!) }
    else toast.error((await res.json().catch(() => ({}))).error || "Gagal menghapus")
  }

  const kirimKomentar = async () => {
    const isi = komentarBaru.trim()
    if (!isi || tugasId === null) return
    setSending(true)
    try {
      const res = await fetch(`/api/tugas/${tugasId}/komentar`, {
        method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ isi }),
      })
      const hasil = await res.json().catch(() => ({}))
      if (!res.ok) throw new Error(hasil.error || "Gagal mengirim komentar")
      setKomentar(k => [...k, hasil])
      setKomentarBaru("")
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Gagal mengirim komentar")
    } finally {
      setSending(false)
    }
  }

  const salinTautan = async () => {
    try {
      await navigator.clipboard.writeText(urlTugas)
      toast.success("Tautan tugas disalin")
    } catch {
      toast.error("Tautan tidak bisa disalin")
    }
  }

  const penyelesai = meta?.selesaiOlehId ? data.anggota.find(a => a.id === meta.selesaiOlehId)?.nama : null
  const urlTugas = typeof window !== "undefined" && tugasId ? `${window.location.origin}/admin/tugas?tugas=${tugasId}` : ""

  const selesai = form.status === "selesai"
  const labelDipilih = data.label.filter(l => form.labelIds.includes(l.id))
  const orangDipilih = data.anggota.filter(a => form.assigneeIds.includes(a.id))

  return (
    <Dialog open onOpenChange={(o) => { if (!o) void tutup() }}>
      <DialogContent showCloseButton={false}
        className={cn("max-h-[92dvh] gap-0 overflow-y-auto rounded-2xl p-0", obrolan && !baru ? "sm:max-w-5xl" : "sm:max-w-2xl")}>
        {/* Bar atas seperti Planner: nama di kiri, menu, obrolan, tutup di kanan. */}
        <div className="sticky top-0 z-10 flex items-center gap-0.5 border-b bg-background px-5 py-2.5">
          <DialogTitle className="min-w-0 flex-1 truncate text-sm font-normal text-muted-foreground">
            {baru ? "Tugas baru" : "Detail tugas"}
          </DialogTitle>
          {!baru && !loading && (
            <>
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button type="button" variant="ghost" size="icon" className="h-9 w-9" aria-label="Menu tugas">
                    <MoreHorizontal className="h-4 w-4" />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end">
                  <DropdownMenuItem onSelect={() => void salinTautan()}>Salin tautan ke tugas</DropdownMenuItem>
                  <DropdownMenuItem asChild>
                    <a href={tautanWhatsApp(awal.judul, urlTugas)} target="_blank" rel="noopener noreferrer">Bagikan ke WhatsApp</a>
                  </DropdownMenuItem>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem variant="destructive" onSelect={() => void hapus()}>Hapus</DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
              <Button type="button" variant={obrolan ? "secondary" : "ghost"} size="icon" className="h-9 w-9"
                aria-pressed={obrolan} aria-label="Obrolan tugas" title="Obrolan tugas" onClick={() => setObrolan(v => !v)}>
                <MessageSquare className="h-4 w-4" />
              </Button>
            </>
          )}
          <Button type="button" variant="ghost" size="icon" className="h-9 w-9" aria-label="Tutup" onClick={() => void tutup()}>
            <X className="h-4 w-4" />
          </Button>
        </div>

        <div className={cn("p-5 sm:p-6", obrolan && !baru && !loading && "lg:grid lg:grid-cols-[minmax(0,1fr)_20rem] lg:gap-6")}>
        <div className="min-w-0 space-y-5">

        {loading ? (
          <div className="flex h-48 items-center justify-center"><AirplaneLoader size={40} /></div>
        ) : (
          <form id="form-tugas" onSubmit={simpan} className="space-y-5">
            {/* Lingkaran selesai + nama tugas, lalu baris label dan penanggung jawab. */}
            <div className="flex items-start gap-3">
              <Lingkaran aktif={selesai} className="mt-2.5"
                label={selesai ? "Tandai belum selesai" : "Tandai selesai"}
                onClick={() => set("status", selesai ? "belum" : "selesai")} />
              <div className="min-w-0 flex-1">
                <Input value={form.judul} maxLength={200} autoFocus={baru} aria-label="Nama tugas"
                  onChange={e => set("judul", e.target.value)} placeholder="Masukkan nama tugas"
                  className={cn("h-auto rounded-md border-0 bg-transparent px-1 py-1.5 text-xl font-semibold shadow-none md:text-xl",
                    selesai && "text-muted-foreground line-through")} />
                <DialogDescription className="px-1 text-xs">
                  {meta?.selesaiAt && awal.status === "selesai"
                    ? `Diselesaikan${penyelesai ? ` oleh ${penyelesai}` : ""} pada ${fmtWaktu.format(new Date(meta.selesaiAt))}`
                    : meta ? `Dibuat ${meta.dibuatOleh ? `oleh ${meta.dibuatOleh} ` : ""}pada ${fmtWaktu.format(new Date(meta.createdAt))}`
                      : "Isi nama tugas, lalu atur penanggung jawab dan tenggat."}
                </DialogDescription>
              </div>
            </div>

            <div className="flex items-start gap-3">
              <Tag className="mt-2 h-5 w-5 shrink-0 text-muted-foreground" aria-hidden />
              <div className="flex min-w-0 flex-1 flex-wrap items-center gap-2" role="group" aria-label="Label">
                {labelDipilih.map(l => (
                  <span key={l.id} className={cn("inline-flex h-8 items-center gap-1 rounded-full border pl-3 pr-1 text-xs font-medium",
                    WARNA_LABEL[l.warna as WarnaLabel] ?? WARNA_LABEL.abu)}>
                    {l.nama}
                    <button type="button" className="rounded-full p-1 hover:bg-black/10" aria-label={`Hapus label ${l.nama}`}
                      onClick={() => toggle("labelIds", l.id)}>
                      <X className="h-3 w-3" />
                    </button>
                  </span>
                ))}
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button type="button" variant="ghost" size="sm" className="h-8 text-muted-foreground">Tambahkan label</Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="start" className="w-56">
                    {data.label.length === 0 && <DropdownMenuItem disabled>Belum ada label</DropdownMenuItem>}
                    {data.label.map(l => (
                      <DropdownMenuCheckboxItem key={l.id} checked={form.labelIds.includes(l.id)}
                        onSelect={e => e.preventDefault()} onCheckedChange={() => toggle("labelIds", l.id)}>
                        {l.nama}
                      </DropdownMenuCheckboxItem>
                    ))}
                  </DropdownMenuContent>
                </DropdownMenu>
              </div>
            </div>

            <div className="flex items-start gap-3">
              <UserPlus className="mt-2 h-5 w-5 shrink-0 text-muted-foreground" aria-hidden />
              <div className="flex min-w-0 flex-1 flex-wrap items-center gap-2" role="group" aria-label="Ditugaskan kepada">
                {orangDipilih.map(a => (
                  <span key={a.id} className="inline-flex h-8 items-center gap-2 rounded-full border py-1 pl-1 pr-1 text-sm">
                    <AvatarAnggota anggota={a} className="border-0" />
                    {a.nama}
                    <button type="button" className="rounded-full p-1 hover:bg-muted" aria-label={`Hapus ${a.nama} dari tugas`}
                      onClick={() => toggle("assigneeIds", a.id)}>
                      <X className="h-3 w-3" />
                    </button>
                  </span>
                ))}
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button type="button" variant="ghost" size="sm" className="h-8 text-muted-foreground">Tetapkan</Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="start" className="w-60">
                    {data.anggota.map(a => (
                      <DropdownMenuCheckboxItem key={a.id} checked={form.assigneeIds.includes(a.id)}
                        onSelect={e => e.preventDefault()} onCheckedChange={() => toggle("assigneeIds", a.id)}>
                        {a.nama}{a.id === data.saya && " (saya)"}
                      </DropdownMenuCheckboxItem>
                    ))}
                  </DropdownMenuContent>
                </DropdownMenu>
              </div>
            </div>

            {!baru && (
              <div className="flex gap-2" role="tablist" aria-label="Bagian tugas">
                {([["detail", "Detail tugas"], ["lampiran", `Lampiran (${lampiran.length})`]] as const).map(([id, teks]) => (
                  <button key={id} type="button" role="tab" aria-selected={tab === id} onClick={() => setTab(id)}
                    className={cn("h-9 rounded-full border px-4 text-sm font-medium transition-colors",
                      tab === id ? "border-primary bg-primary text-primary-foreground" : "hover:bg-muted")}>
                    {teks}
                  </button>
                ))}
              </div>
            )}

            <div hidden={tab !== "detail"} className="space-y-5">
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="tugas-status">Status</Label>
                <Select value={form.status} onValueChange={v => set("status", v)}>
                  <SelectTrigger id="tugas-status" className="w-full"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {STATUS_TUGAS.map(s => <SelectItem key={s.id} value={s.id}>{s.label}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="tugas-prioritas">Prioritas</Label>
                <Select value={form.prioritas} onValueChange={v => set("prioritas", v)}>
                  <SelectTrigger id="tugas-prioritas" className="w-full"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {PRIORITAS_TUGAS.map(p => <SelectItem key={p.id} value={p.id}>{p.label}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="tugas-mulai">Tanggal mulai</Label>
                <DatePicker id="tugas-mulai" value={form.mulai} onChange={v => set("mulai", v)} max={form.jatuhTempo || undefined} />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="tugas-tempo">Tenggat</Label>
                <DatePicker id="tugas-tempo" value={form.jatuhTempo} onChange={v => set("jatuhTempo", v)} min={form.mulai || undefined} />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="tugas-wadah">Wadah</Label>
                <Select value={form.wadahId} onValueChange={v => set("wadahId", v)}>
                  <SelectTrigger id="tugas-wadah" className="w-full"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">Tanpa wadah</SelectItem>
                    {data.wadah.map(w => <SelectItem key={w.id} value={String(w.id)}>{w.nama}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="tugas-trip">Open Trip</Label>
                <Select value={form.openTripId} onValueChange={v => set("openTripId", v)}>
                  <SelectTrigger id="tugas-trip" className="w-full"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">Tidak ada</SelectItem>
                    {data.trip.map(t => <SelectItem key={t.id} value={String(t.id)}>{t.nama}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
            </div>

            <section aria-labelledby="judul-checklist" className="space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 id="judul-checklist" className="text-sm font-semibold">
                  Daftar periksa
                  {form.checklist.length > 0 && ` (${form.checklist.filter(c => c.selesai).length} dari ${form.checklist.length} item selesai)`}
                </h3>
                <label className="flex cursor-pointer items-center gap-2 text-sm text-muted-foreground">
                  <Checkbox checked={form.checklistDiPapan} onCheckedChange={v => set("checklistDiPapan", v === true)} />
                  Tampilkan dalam tampilan papan
                </label>
              </div>
              <ul className="space-y-0.5">
                {form.checklist.map((c, i) => (
                  <li key={i} className="group/item flex items-center gap-3">
                    <Lingkaran aktif={c.selesai} label={`${c.selesai ? "Batal centang" : "Centang"}: ${c.teks}`}
                      onClick={() => set("checklist", form.checklist.map((x, j) => (j === i ? { ...x, selesai: !x.selesai } : x)))} />
                    <Input value={c.teks} maxLength={300} aria-label={`Item ${i + 1}`}
                      className={cn("h-9 border-transparent bg-transparent px-1 shadow-none hover:border-border", c.selesai && "text-muted-foreground line-through")}
                      onChange={e => set("checklist", form.checklist.map((x, j) => (j === i ? { ...x, teks: e.target.value } : x)))} />
                    <Button type="button" variant="ghost" size="icon" className="h-9 w-9 shrink-0 opacity-60 group-hover/item:opacity-100" aria-label={`Hapus item ${i + 1}`}
                      onClick={() => set("checklist", form.checklist.filter((_, j) => j !== i))}>
                      <X className="h-4 w-4" />
                    </Button>
                  </li>
                ))}
                {form.checklist.length < 50 && (
                  <li className="flex items-center gap-3">
                    <span className="h-5 w-5 shrink-0 rounded-full border-2 border-muted-foreground/30" aria-hidden />
                    <Input value={itemBaru} maxLength={300} placeholder="Tambahkan item" aria-label="Item baru (tekan Enter untuk menambah)"
                      className="h-9 border-transparent bg-transparent px-1 shadow-none hover:border-border"
                      onChange={e => setItemBaru(e.target.value)}
                      onKeyDown={e => { if (e.key === "Enter") { e.preventDefault(); tambahItem() } }} />
                    <Button type="button" variant="outline" size="sm" className="h-9 shrink-0" onClick={tambahItem} disabled={!itemBaru.trim()}>
                      <Plus className="mr-1 h-4 w-4" /> Tambah
                    </Button>
                  </li>
                )}
              </ul>
            </section>

            <section aria-labelledby="judul-catatan" className="space-y-1.5">
              <h3 id="judul-catatan" className="text-sm font-semibold">Catatan</h3>
              {/* Editor yang sama dengan Blog & CMS, tanpa gambar: unggahan masuk media publik website. */}
              <TiptapEditor value={form.deskripsi} gambar={false} placeholder="Ketik deskripsi atau tambahkan catatan di sini"
                onChange={html => set("deskripsi", teksPolos(html).trim() ? html : "")} />
            </section>
            </div>
          </form>
        )}

        {!baru && !loading && tab === "lampiran" && <LampiranTugas tugasId={tugasId} items={lampiran}
          onChange={l => { setLampiran(l); onLampiran(tugasId, l) }} />}

        {!loading && (
          <DialogFooter className="flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <div className="flex gap-2 sm:justify-end">
              <Button type="button" variant="outline" className="flex-1 sm:flex-none" onClick={() => void tutup()}>Batal</Button>
              <Button type="submit" form="form-tugas" className="flex-1 sm:flex-none" disabled={saving || (!baru && !berubah)}>
                {saving ? "Menyimpan..." : baru ? "Buat tugas" : "Simpan"}
              </Button>
            </div>
          </DialogFooter>
        )}
        </div>

        {obrolan && !baru && !loading && (
          <section aria-labelledby="judul-komentar"
            className="mt-5 space-y-3 border-t pt-4 lg:mt-0 lg:border-l lg:border-t-0 lg:pl-6 lg:pt-0">
            <h3 id="judul-komentar" className="text-sm font-semibold">Obrolan tugas</h3>
            {komentar.length === 0 && <p className="text-sm text-muted-foreground">Belum ada komentar.</p>}
            <ul className="space-y-3">
              {komentar.map(k => (
                <li key={k.id} className="flex gap-2.5">
                  {k.author ? <AvatarAnggota anggota={k.author} className="mt-0.5 h-7 w-7 border-0" /> : <span className="h-7 w-7 shrink-0 rounded-full bg-muted" />}
                  <div className="min-w-0 flex-1 rounded-xl bg-muted/60 px-3 py-2">
                    <p className="text-xs text-muted-foreground">
                      <span className="font-semibold text-foreground">{k.author?.nama ?? "Akun dihapus"}</span>
                      {" · "}{fmtWaktu.format(new Date(k.createdAt))}
                    </p>
                    <p className="mt-0.5 whitespace-pre-wrap break-words text-sm">{k.isi}</p>
                  </div>
                </li>
              ))}
            </ul>
            <div className="space-y-2">
              <Textarea rows={2} maxLength={2000} value={komentarBaru} aria-label="Tulis komentar"
                placeholder="Tulis komentar" onChange={e => setKomentarBaru(e.target.value)} />
              <div className="flex justify-end">
                <Button type="button" size="sm" variant="secondary" onClick={kirimKomentar} disabled={sending || !komentarBaru.trim()}>
                  {sending ? "Mengirim..." : "Kirim komentar"}
                </Button>
              </div>
            </div>
          </section>
        )}
        </div>
      </DialogContent>
    </Dialog>
  )
}
