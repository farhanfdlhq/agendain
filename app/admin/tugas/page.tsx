"use client"

import { Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react"
import { usePathname, useRouter, useSearchParams } from "next/navigation"
import { flushSync } from "react-dom"
import { toast } from "react-hot-toast"
import { ArrowDown, ArrowUp, CalendarClock, Check, ChevronDown, ChevronLeft, ChevronRight, ListChecks, ListFilter, MessageSquare, MoreHorizontal, Paperclip, Plus, Rows3, Search, Tags } from "lucide-react"
import { useConfirm } from "@/components/Providers/ConfirmProvider"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Card, CardContent } from "@/components/ui/card"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuRadioGroup, DropdownMenuRadioItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { Switch } from "@/components/ui/switch"
import AirplaneLoader from "@/components/ui/airplane-loader"
import { GRUP_SELESAI, GRUP_TANGGAL, PRIORITAS_TUGAS, RANK_PRIORITAS, STATUS_TUGAS, aturTanggal, gantiId, grupSelesai, grupTanggal, hariIniWIB, tambahHari, terlambat } from "@/lib/tasks"
import { cn } from "@/lib/utils"
import TugasDialog from "./TugasDialog"
import { IkonLampiran, hrefLampiran } from "./Lampiran"
import LabelDialog from "./LabelDialog"
import TambahCepat from "./TambahCepat"
import Kalender from "./Kalender"
import { buatXlsx } from "@/lib/xlsx"
import { ChipLabel, GAYA_PRIORITAS, TumpukanAvatar, tampilTanggal, type DataTugas, type Tugas, type UbahTugas, type Wadah } from "./shared"

const LABEL_PRIORITAS = Object.fromEntries(PRIORITAS_TUGAS.map(p => [p.id, p.label]))

// Pilihan "Kelompokkan berdasarkan" di papan, urutannya mengikuti Planner.
const KELOMPOK = [
  { id: "orang", label: "Ditugaskan kepada" },
  { id: "wadah", label: "Wadah" },
  { id: "label", label: "Label" },
  { id: "mulai", label: "Tanggal mulai" },
  { id: "tenggat", label: "Tanggal tenggat" },
  { id: "selesai", label: "Tanggal selesai" },
  { id: "prioritas", label: "Prioritas" },
  { id: "status", label: "Status" },
] as const
type Kelompok = (typeof KELOMPOK)[number]["id"]
const RANK_STATUS: Record<string, number> = { belum: 0, proses: 1, selesai: 2 }
const fmtSelesai = new Intl.DateTimeFormat("id-ID", { day: "numeric", month: "short", timeZone: "Asia/Jakarta" })

type KolomUrut = "judul" | "status" | "prioritas" | "jatuhTempo"

/** Kunci kolom orang/label ("o5", "l2") → id; kolom "o0"/"l0" (kosong) → null. */
const idKolom = (kunci: string) => Number(kunci.slice(1)) || null

/** Diterima layout admin untuk memperbarui angka tugas terlambat di sidebar. */
const KUNCI_URUT_ORANG = "tugas-urutan-orang"

const beritahuSidebar = () => window.dispatchEvent(new Event("tugas-berubah"))

async function kirimWadah(url: string, method: string, body?: unknown) {
  const res = await fetch(url, {
    method,
    headers: body ? { "Content-Type": "application/json" } : undefined,
    body: body ? JSON.stringify(body) : undefined,
  })
  const hasil = await res.json().catch(() => ({}))
  if (!res.ok) throw new Error(hasil.error || "Gagal menyimpan wadah")
  return hasil
}

// Tenggat kosong selalu di akhir; lalu prioritas sebagai penentu.
function bandingTempo(a: Tugas, b: Tugas) {
  if (a.jatuhTempo !== b.jatuhTempo) {
    if (!a.jatuhTempo) return 1
    if (!b.jatuhTempo) return -1
    return a.jatuhTempo < b.jatuhTempo ? -1 : 1
  }
  return RANK_PRIORITAS[a.prioritas] - RANK_PRIORITAS[b.prioritas]
}

/** Urutan kartu dalam kolom: prioritas, lalu tenggat terdekat. */
const urutKartu = (a: Tugas, b: Tugas) =>
  RANK_PRIORITAS[a.prioritas] - RANK_PRIORITAS[b.prioritas] || bandingTempo(a, b)
/** Yang baru selesai di atas. */
const urutSelesai = (a: Tugas, b: Tugas) => (b.selesaiAt ?? "").localeCompare(a.selesaiAt ?? "")

export default function TugasPage() {
  return (
    <Suspense fallback={<div className="flex h-64 items-center justify-center"><AirplaneLoader size={48} /></div>}>
      <TugasContent />
    </Suspense>
  )
}

function TugasContent() {
  const router = useRouter()
  const pathname = usePathname()
  const search = useSearchParams()
  const { confirm, prompt } = useConfirm()
  const [data, setData] = useState<DataTugas | null>(null)
  const [gagal, setGagal] = useState(false)
  const [cari, setCari] = useState("")
  const [hanyaSaya, setHanyaSaya] = useState(false)
  const [fAnggota, setFAnggota] = useState("semua")
  const [fLabel, setFLabel] = useState("semua")
  const [fPrioritas, setFPrioritas] = useState("semua")
  const [urut, setUrut] = useState<{ kolom: KolomUrut; naik: boolean }>({ kolom: "jatuhTempo", naik: true })
  const [fWadah, setFWadah] = useState("semua")
  const [baru, setBaru] = useState<{ status: string; wadahId: number | null } | null>(null)
  const [kelolaLabel, setKelolaLabel] = useState(false)
  // dari = kolom asal kartu, untuk mengganti orang/label yang tepat saat digeser.
  const [seret, setSeret] = useState<{ id: number; dari: string; ke: string | null } | null>(null)
  const [cariBuka, setCariBuka] = useState(false)
  // "Ubah Nama" wadah langsung di judul kolom, seperti Planner.
  const [ubahNama, setUbahNama] = useState<{ id: number; nama: string } | null>(null)
  // Menu yang ditutup mengembalikan fokus ke tombol "..."; ditahan agar isian nama tetap fokus.
  const tahanFokusMenu = useRef(false)
  const inputNamaWadah = useRef<HTMLInputElement>(null)
  const hariIni = hariIniWIB()

  // URL = sumber state tampilan & tugas yang dibuka, agar tautan WhatsApp
  // (?tugas=ID) dan tombol Back berfungsi.
  // Kisi = tabel (dulu "daftar"; tautan lama tetap berlaku).
  const tampilan = ({ kisi: "kisi", daftar: "kisi", kalender: "kalender" } as const)[search.get("tampilan") ?? ""] ?? "papan"
  // Bawaan: Ditugaskan kepada.
  const kelompok: Kelompok = KELOMPOK.find(k => k.id === search.get("kelompok"))?.id ?? "orang"
  const tugasDibuka = Number(search.get("tugas")) || null
  // Dibaca dari window saat dipanggil agar fungsi ini stabil (tidak ikut
  // berubah tiap URL berubah dan memicu ulang efek di dialog).
  const setQuery = useCallback((ubah: Record<string, string | null>) => {
    const q = new URLSearchParams(window.location.search)
    for (const [k, v] of Object.entries(ubah)) {
      if (v === null) q.delete(k)
      else q.set(k, v)
    }
    const s = q.toString()
    router.replace(s ? `${pathname}?${s}` : pathname, { scroll: false })
  }, [router, pathname])

  const muat = useCallback(async () => {
    try {
      const res = await fetch("/api/tugas")
      if (!res.ok) throw new Error()
      setData(await res.json())
      setGagal(false)
    } catch {
      setGagal(true)
      toast.error("Gagal memuat tugas")
    }
  }, [])
  // eslint-disable-next-line react-hooks/set-state-in-effect -- muat awal dari API; setState terjadi setelah await
  useEffect(() => { void muat() }, [muat])

  const anggotaMap = useMemo(() => new Map((data?.anggota ?? []).map(a => [a.id, a])), [data])
  const labelMap = useMemo(() => new Map((data?.label ?? []).map(l => [l.id, l])), [data])
  const tripMap = useMemo(() => new Map((data?.trip ?? []).map(t => [t.id, t.nama])), [data])
  const wadahMap = useMemo(() => new Map((data?.wadah ?? []).map(w => [w.id, w.nama])), [data])

  const terfilter = useMemo(() => {
    if (!data) return []
    const q = cari.trim().toLowerCase()
    return data.tugas.filter(t =>
      (!hanyaSaya || t.assigneeIds.includes(data.saya)) &&
      (fAnggota === "semua" || t.assigneeIds.includes(Number(fAnggota))) &&
      (fLabel === "semua" || t.labelIds.includes(Number(fLabel))) &&
      (fPrioritas === "semua" || t.prioritas === fPrioritas) &&
      (fWadah === "semua" || (fWadah === "none" ? t.wadahId === null : t.wadahId === Number(fWadah))) &&
      (!q || t.judul.toLowerCase().includes(q)),
    )
  }, [data, cari, hanyaSaya, fAnggota, fLabel, fPrioritas, fWadah])

  // Satu kolom papan. tugas = aktif; selesai = dilipat di bawah (kecuali
  // kelompok Status & Tanggal selesai). jatuh = perubahan saat kartu dijatuhkan
  // ke kolom ini (null = kolom tidak menerima kartu); baru = nilai awal
  // "Tambahkan tugas" (null = tanpa tombol tambah).
  type Kolom = {
    key: string; label: string; wadah?: Wadah; tugas: Tugas[]; selesai: Tugas[]
    jatuh: ((t: Tugas, dari: string) => UbahTugas) | null; baru: UbahTugas | null
  }
  // Urutan kolom orang disimpan per browser (localStorage), bukan di DB: tiap orang bisa beda.
  const [urutOrang, setUrutOrang] = useState<number[]>(() => {
    if (typeof window === "undefined") return []
    try {
      const v = JSON.parse(localStorage.getItem(KUNCI_URUT_ORANG) ?? "[]")
      return Array.isArray(v) ? v.filter(Number.isInteger) : []
    } catch { return [] }
  })
  const anggotaUrut = useMemo(() => {
    const pos = new Map(urutOrang.map((id, i) => [id, i]))
    return [...(data?.anggota ?? [])].sort((a, b) => (pos.get(a.id) ?? urutOrang.length) - (pos.get(b.id) ?? urutOrang.length))
  }, [data, urutOrang])
  const geserOrang = (i: number, arah: -1 | 1, tombol: HTMLElement) => {
    const ids = anggotaUrut.map(a => a.id)
    const j = i + arah
    if (i < 0 || j < 0 || j >= ids.length) return
    ;[ids[i], ids[j]] = [ids[j], ids[i]]
    // Animasi FLIP: kolom tetap di dalam papan gulir (ikut terpotong). View Transitions
    // menggambar kolom di lapisan teratas, sehingga kolom di luar layar menimpa sidebar.
    const papan = tombol.closest("section")?.parentElement
    const kolom = () => [...(papan?.children ?? [])] as HTMLElement[]
    const posisi = new Map(kolom().map(el => [el.getAttribute("aria-labelledby"), el.getBoundingClientRect()]))
    flushSync(() => setUrutOrang(ids))
    if (!matchMedia("(prefers-reduced-motion: reduce)").matches) {
      for (const el of kolom()) {
        const lama = posisi.get(el.getAttribute("aria-labelledby"))
        const baru = el.getBoundingClientRect()
        if (lama && (lama.left !== baru.left || lama.top !== baru.top)) {
          el.animate([{ transform: `translate(${lama.left - baru.left}px, ${lama.top - baru.top}px)` }, { transform: "none" }],
            { duration: 250, easing: "ease-out" })
        }
      }
    }
    try { localStorage.setItem(KUNCI_URUT_ORANG, JSON.stringify(ids)) } catch { /* penyimpanan browser penuh/diblokir: urutan hanya berlaku sampai muat ulang */ }
  }

  const kolomPapan = useMemo<Kolom[]>(() => {
    if (!data) return []
    const lipat = kelompok !== "status" && kelompok !== "selesai"
    const buat = (key: string, label: string, ts: Tugas[], jatuh: Kolom["jatuh"], baru: Kolom["baru"], wadah?: Wadah): Kolom => ({
      key, label, wadah, jatuh, baru,
      tugas: (lipat ? ts.filter(t => t.status !== "selesai") : ts)
        .sort(kelompok === "selesai" || key === "selesai" ? urutSelesai : urutKartu),
      selesai: lipat ? ts.filter(t => t.status === "selesai").sort(urutSelesai) : [],
    })
    switch (kelompok) {
      case "status":
        return STATUS_TUGAS.map(st => buat(st.id, st.label, terfilter.filter(t => t.status === st.id), () => ({ status: st.id }), { status: st.id }))
      case "prioritas":
        return PRIORITAS_TUGAS.map(p => buat(p.id, p.label, terfilter.filter(t => t.prioritas === p.id), () => ({ prioritas: p.id }), { prioritas: p.id }))
      // Satu tugas bisa tampil di beberapa kolom orang/label. Digeser = orang/label
      // kolom asal diganti dengan kolom tujuan; ke kolom "Belum/Tanpa" = dikosongkan.
      case "orang":
        return [
          buat("o0", "Belum ditetapkan", terfilter.filter(t => t.assigneeIds.length === 0), () => ({ assigneeIds: [] }), {}),
          ...anggotaUrut.map(a => buat(`o${a.id}`, a.nama, terfilter.filter(t => t.assigneeIds.includes(a.id)),
            (t, dari) => ({ assigneeIds: gantiId(t.assigneeIds, idKolom(dari), a.id) }),
            { assigneeIds: [a.id] })),
        ]
      case "label":
        return [
          buat("l0", "Tanpa label", terfilter.filter(t => t.labelIds.length === 0), () => ({ labelIds: [] }), {}),
          ...data.label.map(l => buat(`l${l.id}`, l.nama, terfilter.filter(t => t.labelIds.includes(l.id)),
            (t, dari) => ({ labelIds: gantiId(t.labelIds, idKolom(dari), l.id) }),
            { labelIds: [l.id] })),
        ]
      case "mulai":
      case "tenggat": {
        const kol = kelompok === "mulai" ? "mulai" : "jatuhTempo"
        return GRUP_TANGGAL.map(g => {
          // Hanya kolom bertanggal pasti yang menerima kartu & tugas baru.
          const nilai = g.id === "hari-ini" ? hariIni : g.id === "besok" ? tambahHari(hariIni, 1) : g.id === "kosong" ? null : undefined
          const ubah: UbahTugas | null = nilai === undefined ? null : { [kol]: nilai }
          return buat(g.id, g.id === "lewat" && kol === "mulai" ? "Sudah lewat" : g.label,
            terfilter.filter(t => grupTanggal(t[kol], hariIni) === g.id), nilai === undefined ? null : t => aturTanggal(t, kol, nilai), ubah)
        })
      }
      case "selesai":
        return GRUP_SELESAI.map(g => buat(g.id, g.label, terfilter.filter(t => grupSelesai(t.selesaiAt, hariIni) === g.id),
          g.id === "hari-ini" ? () => ({ status: "selesai" }) : g.id === "belum" ? t => (t.status === "selesai" ? { status: "belum" } : {}) : null,
          g.id === "belum" ? {} : null))
    }
    const kolom = data.wadah.map(w => buat(`w${w.id}`, w.nama, terfilter.filter(t => t.wadahId === w.id),
      () => ({ wadahId: w.id }), { status: "belum", wadahId: w.id }, w))
    const tanpa = terfilter.filter(t => t.wadahId === null)
    if (tanpa.length || kolom.length === 0) {
      kolom.push(buat("none", "Tanpa wadah", tanpa, () => ({ wadahId: null }), { status: "belum", wadahId: null }))
    }
    return kolom
  }, [terfilter, kelompok, data, hariIni, anggotaUrut])

  const barisDaftar = useMemo(() => {
    const arah = urut.naik ? 1 : -1
    return [...terfilter].sort((a, b) => {
      switch (urut.kolom) {
        case "judul": return arah * a.judul.localeCompare(b.judul)
        case "status": return arah * (RANK_STATUS[a.status] - RANK_STATUS[b.status])
        case "prioritas": return arah * (RANK_PRIORITAS[a.prioritas] - RANK_PRIORITAS[b.prioritas])
        default: return arah * bandingTempo(a, b)
      }
    })
  }, [terfilter, urut])

  // Gagal simpan: kembalikan hanya tugas itu, perubahan kartu lain yang sedang berjalan tetap.
  const batalLokal = (t: Tugas) => setData(d => (d ? { ...d, tugas: d.tugas.map(x => (x.id === t.id ? t : x)) } : d))

  // Dipakai saat kartu digeser (status/wadah), lingkaran selesai di kartu,
  // dan pilihan status di daftar.
  const ubahTugas = async (t: Tugas, ubah: UbahTugas) => {
    const berubah = (Object.keys(ubah) as (keyof UbahTugas)[]).some(k => JSON.stringify(ubah[k]) !== JSON.stringify(t[k]))
    if (!berubah || !data) return
    const selesai = ubah.status === "selesai"
    const lokal = {
      ...ubah,
      ...(ubah.status && ubah.status !== t.status && {
        selesaiAt: selesai ? new Date().toISOString() : null,
        selesaiOlehId: selesai ? data.saya : null,
      }),
    }
    setData({ ...data, tugas: data.tugas.map(x => (x.id === t.id ? { ...x, ...lokal } : x)) })
    try {
      const res = await fetch(`/api/tugas/${t.id}`, {
        method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify(ubah),
      })
      if (!res.ok) throw new Error((await res.json().catch(() => ({}))).error || "Gagal mengubah tugas")
      beritahuSidebar()
    } catch (e) {
      batalLokal(t)
      toast.error(e instanceof Error ? e.message : "Gagal mengubah tugas")
    }
  }

  // Centang langkah langsung di kartu (opsi "Tampilkan dalam tampilan papan").
  const centangLangkah = async (t: Tugas, i: number) => {
    if (!data || !t.checklistPapan) return
    const checklist = t.checklistPapan.map((c, j) => (j === i ? { ...c, selesai: !c.selesai } : c))
    const lokal = { checklistPapan: checklist, checklistSelesai: checklist.filter(c => c.selesai).length }
    setData({ ...data, tugas: data.tugas.map(x => (x.id === t.id ? { ...x, ...lokal } : x)) })
    try {
      const res = await fetch(`/api/tugas/${t.id}`, {
        method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ checklist }),
      })
      if (!res.ok) throw new Error((await res.json().catch(() => ({}))).error || "Gagal mengubah daftar periksa")
    } catch (e) {
      batalLokal(t)
      toast.error(e instanceof Error ? e.message : "Gagal mengubah daftar periksa")
    }
  }

  const tutupDialog = useCallback(() => {
    setBaru(null)
    setQuery({ tugas: null })
  }, [setQuery])

  const setelahBerubah = () => {
    tutupDialog()
    void muat()
    beritahuSidebar()
  }

  const tugasDitambah = (t: Tugas) => {
    setData(d => (d ? { ...d, tugas: [t, ...d.tugas] } : d))
    beritahuSidebar()
  }

  // --- menu wadah (seperti menu "..." pada wadah Planner) --------------------
  const tambahWadah = async () => {
    const nama = (await prompt({ title: "Tambahkan wadah baru", placeholder: "Nama wadah", confirmText: "Tambahkan" }))?.trim()
    if (!nama) return
    try {
      const w: Wadah = await kirimWadah("/api/tugas/wadah", "POST", { nama })
      setData(d => (d ? { ...d, wadah: [...d.wadah, w] } : d))
    } catch (e) { toast.error((e as Error).message) }
  }

  const simpanNamaWadah = async () => {
    if (!ubahNama) return
    const w = data?.wadah.find(x => x.id === ubahNama.id)
    const nama = ubahNama.nama.trim()
    setUbahNama(null)
    if (!w || !nama || nama === w.nama) return
    try {
      await kirimWadah(`/api/tugas/wadah/${w.id}`, "PUT", { nama })
      setData(d => (d ? { ...d, wadah: d.wadah.map(x => (x.id === w.id ? { ...x, nama } : x)) } : d))
    } catch (e) { toast.error((e as Error).message) }
  }

  const geserWadah = async (w: Wadah, arah: "kiri" | "kanan") => {
    if (!data) return
    const urutan = [...data.wadah]
    const i = urutan.findIndex(x => x.id === w.id)
    const j = arah === "kiri" ? i - 1 : i + 1
    if (i < 0 || j < 0 || j >= urutan.length) return
    ;[urutan[i], urutan[j]] = [urutan[j], urutan[i]]
    setData({ ...data, wadah: urutan })
    try {
      await kirimWadah(`/api/tugas/wadah/${w.id}`, "PATCH", { arah })
    } catch (e) {
      toast.error((e as Error).message)
      void muat()
    }
  }

  const hapusWadah = async (w: Wadah) => {
    if (!data) return
    const n = data.tugas.filter(t => t.wadahId === w.id).length
    const pesan = n ? `${n} tugas di wadah "${w.nama}" pindah ke Tanpa wadah. Tugasnya tetap ada.` : `Wadah "${w.nama}" akan dihapus.`
    if (!(await confirm({ title: "Hapus wadah", message: pesan, confirmText: "Ya, hapus" }))) return
    try {
      await kirimWadah(`/api/tugas/wadah/${w.id}`, "DELETE")
      setData(d => (d ? {
        ...d,
        wadah: d.wadah.filter(x => x.id !== w.id),
        tugas: d.tugas.map(t => (t.wadahId === w.id ? { ...t, wadahId: null } : t)),
      } : d))
    } catch (e) { toast.error((e as Error).message) }
  }

  // "Ekspor sebagai Excel" seperti Planner: seluruh tugas, bukan hanya yang terfilter.
  const eksporExcel = () => {
    if (!data) return
    const nama = (id: number | null) => (id ? anggotaMap.get(id)?.nama ?? "" : "")
    const tgl = (waktu: string | null) => (waktu ? hariIniWIB(new Date(waktu)) : "")
    const baris = [
      ["ID tugas", "Nama tugas", "Wadah", "Status", "Prioritas", "Ditugaskan kepada", "Dibuat pada", "Tanggal mulai",
        "Tenggat", "Terlambat", "Tanggal selesai", "Diselesaikan oleh", "Daftar periksa", "Label", "Open Trip"],
      ...data.tugas.map(t => [
        t.id, t.judul, t.wadahId ? wadahMap.get(t.wadahId) ?? "" : "",
        STATUS_TUGAS.find(x => x.id === t.status)?.label ?? t.status, LABEL_PRIORITAS[t.prioritas] ?? t.prioritas,
        t.assigneeIds.map(nama).join("; "), tgl(t.createdAt), t.mulai ?? "", t.jatuhTempo ?? "",
        terlambat(t.jatuhTempo, t.status, hariIni) ? "Ya" : "Tidak", tgl(t.selesaiAt), nama(t.selesaiOlehId),
        t.checklistTotal ? `${t.checklistSelesai}/${t.checklistTotal}` : "",
        t.labelIds.map(id => labelMap.get(id)?.nama ?? "").join("; "), t.openTripId ? tripMap.get(t.openTripId) ?? "" : "",
      ]),
    ]
    const berkas = buatXlsx("Tugas", baris)
    const url = URL.createObjectURL(new Blob([berkas.buffer as ArrayBuffer], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" }))
    const a = document.createElement("a")
    a.href = url
    a.download = `Task Tracker Agendain ${hariIni}.xlsx`
    a.click()
    URL.revokeObjectURL(url)
  }

  const gantiUrut = (kolom: KolomUrut) =>
    setUrut(u => (u.kolom === kolom ? { kolom, naik: !u.naik } : { kolom, naik: true }))

  if (!data) {
    return gagal ? (
      <div className="flex h-64 flex-col items-center justify-center gap-3">
        <p>Tugas belum bisa dimuat.</p>
        <Button variant="outline" onClick={() => void muat()}>Coba lagi</Button>
      </div>
    ) : <div className="flex h-64 items-center justify-center"><AirplaneLoader size={48} /></div>
  }

  // Kartu: lingkaran = tandai selesai; klik di bagian lain membuka detail
  // (tombol judul direntangkan menutupi kartu, jadi tidak ada tombol bersarang).
  const kartu = (t: Tugas, dari: string) => {
    const selesai = t.status === "selesai"
    const telat = terlambat(t.jatuhTempo, t.status, hariIni)
    const penyelesai = t.selesaiOlehId ? anggotaMap.get(t.selesaiOlehId)?.nama : null
    const lk = t.lampiranKartu
    return (
      <li key={t.id} draggable
        onDragStart={e => { e.dataTransfer.setData("text/plain", String(t.id)); e.dataTransfer.effectAllowed = "move"; setSeret({ id: t.id, dari, ke: null }) }}
        onDragEnd={() => setSeret(null)}
        className={cn(
          "relative flex cursor-pointer flex-wrap gap-2.5 rounded-xl border bg-card p-3 shadow-xs transition-shadow hover:shadow-md has-[[data-buka]:focus-visible]:ring-2 has-[[data-buka]:focus-visible]:ring-ring",
          seret?.id === t.id && "opacity-50",
        )}>
        {(lk?.mime?.startsWith("image/") || lk?.mime === "application/pdf") && (
          // Pratinjau seperti Planner (PDF: bagian atas halaman pertama); klik tetap membuka tugas
          // karena tombol judul menutupi kartu. Pratinjau gagal dibuat → disembunyikan, baris nama tetap ada.
          <img src={`/api/tugas/lampiran/${lk.id}?thumb=1`} alt="" loading="lazy" draggable={false}
            onError={e => { e.currentTarget.hidden = true }}
            className={cn("-mx-3 -mt-3 mb-0.5 aspect-[16/9] w-[calc(100%+1.5rem)] basis-full rounded-t-xl border-b bg-white object-cover",
              lk.mime === "application/pdf" && "object-top")} />
        )}
        <button type="button" aria-pressed={selesai}
          aria-label={selesai ? `Tandai belum selesai: ${t.judul}` : `Tandai selesai: ${t.judul}`}
          title={selesai ? "Tandai belum selesai" : "Tandai selesai"}
          onClick={() => void ubahTugas(t, { status: selesai ? "belum" : "selesai" })}
          className={cn(
            "group/cek relative z-10 mt-px flex h-5 w-5 shrink-0 items-center justify-center rounded-full border-2 transition-colors",
            selesai ? "border-green-600 bg-green-600 text-white" : "border-muted-foreground/50 text-transparent hover:border-green-600 hover:text-green-600",
          )}>
          <Check className="h-3 w-3" strokeWidth={3} aria-hidden />
        </button>
        <div className="min-w-0 flex-1 space-y-2">
          {t.labelIds.length > 0 && (
            <div className="flex flex-wrap gap-1">
              {t.labelIds.map(id => labelMap.get(id)).filter(l => !!l).map(l => <ChipLabel key={l!.id} label={l!} />)}
            </div>
          )}
          <button type="button" data-buka onClick={() => setQuery({ tugas: String(t.id) })}
            className={cn(
              "block w-full text-left text-sm font-medium leading-snug outline-none after:absolute after:inset-0 after:rounded-xl",
              selesai && "text-muted-foreground line-through",
            )}>
            {t.judul}
          </button>
          {lk && (
            <a href={hrefLampiran(lk)} target="_blank" rel="noopener noreferrer"
              className="relative z-10 flex min-w-0 items-center gap-1.5 text-xs hover:underline">
              <IkonLampiran l={lk} className="h-4 w-6" />
              <span className="truncate">{lk.nama}</span>
            </a>
          )}
          {t.cuplikan && !selesai && <p className="line-clamp-2 text-xs text-muted-foreground">{t.cuplikan}</p>}
          {t.checklistPapan && t.checklistPapan.length > 0 && !selesai && (
            <ul className="space-y-1">
              {t.checklistPapan.map((c, i) => (
                <li key={i} className="flex items-start gap-2 text-xs">
                  <button type="button" aria-pressed={c.selesai}
                    aria-label={`${c.selesai ? "Batalkan centang" : "Centang"}: ${c.teks}`}
                    onClick={() => void centangLangkah(t, i)}
                    className={cn(
                      "relative z-10 mt-px flex h-3.5 w-3.5 shrink-0 items-center justify-center rounded-full border",
                      c.selesai ? "border-primary bg-primary text-primary-foreground" : "border-muted-foreground/60 text-transparent hover:border-primary",
                    )}>
                    <Check className="h-2.5 w-2.5" strokeWidth={3} aria-hidden />
                  </button>
                  <span className={cn("min-w-0 break-words", c.selesai && "text-muted-foreground line-through")}>{c.teks}</span>
                </li>
              ))}
            </ul>
          )}
          {t.openTripId && tripMap.get(t.openTripId) && (
            <p className="truncate text-xs text-muted-foreground">Trip: {tripMap.get(t.openTripId)}</p>
          )}
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
            {kelompok !== "status" && t.status === "proses" && (
              <span className="rounded-full border border-blue-200 bg-blue-50 px-1.5 py-px font-medium text-blue-700">Sedang dikerjakan</span>
            )}
            {t.prioritas !== "sedang" && !selesai && (
              <span className={cn("rounded-full border px-1.5 py-px font-medium", GAYA_PRIORITAS[t.prioritas])}>{LABEL_PRIORITAS[t.prioritas]}</span>
            )}
            {t.jatuhTempo && !selesai && (
              <span className={cn("inline-flex items-center gap-1", telat && "rounded-full bg-red-600 px-1.5 py-px font-semibold text-white")}>
                <CalendarClock className="h-3.5 w-3.5" aria-hidden />
                <span className="sr-only">{telat ? "Terlambat:" : "Tenggat:"}</span>
                {tampilTanggal(t.jatuhTempo, hariIni)}
              </span>
            )}
            {t.jumlahLampiran > 0 && (
              <span className="inline-flex items-center gap-1">
                <Paperclip className="h-3.5 w-3.5" aria-hidden />
                <span className="sr-only">Lampiran:</span>{t.jumlahLampiran}
              </span>
            )}
            {t.checklistTotal > 0 && (
              <span className="inline-flex items-center gap-1">
                <ListChecks className="h-3.5 w-3.5" aria-hidden />
                <span className="sr-only">Daftar periksa:</span>{t.checklistSelesai}/{t.checklistTotal}
              </span>
            )}
            {t.jumlahKomentar > 0 && (
              <span className="inline-flex items-center gap-1">
                <MessageSquare className="h-3.5 w-3.5" aria-hidden />
                <span className="sr-only">Komentar:</span>{t.jumlahKomentar}
              </span>
            )}
            <span className="ml-auto"><TumpukanAvatar ids={t.assigneeIds} anggota={anggotaMap} /></span>
          </div>
          {selesai && t.selesaiAt && (
            <p className="text-xs text-muted-foreground">
              Diselesaikan{penyelesai ? ` oleh ${penyelesai}` : ""} pada {fmtSelesai.format(new Date(t.selesaiAt))}
            </p>
          )}
        </div>
      </li>
    )
  }

  const kepalaUrut = (kolom: KolomUrut, teks: string, className?: string) => (
    <TableHead className={cn("font-semibold text-muted-foreground", className)}
      aria-sort={urut.kolom === kolom ? (urut.naik ? "ascending" : "descending") : undefined}>
      <button type="button" className="inline-flex items-center gap-1 hover:text-foreground" onClick={() => gantiUrut(kolom)}>
        {teks}
        {urut.kolom === kolom && (urut.naik ? <ArrowUp className="h-3.5 w-3.5" /> : <ArrowDown className="h-3.5 w-3.5" />)}
      </button>
    </TableHead>
  )

  const jumlahFilter = [hanyaSaya, fAnggota !== "semua", fLabel !== "semua", fPrioritas !== "semua", fWadah !== "semua"].filter(Boolean).length
  const adaFilter = jumlahFilter > 0 || !!cari
  const labelKelompok = KELOMPOK.find(k => k.id === kelompok)!.label

  return (
    <div className="mx-auto flex w-full flex-col gap-6 py-4">
      <div className="flex flex-col items-start justify-between gap-4 border-b pb-4 sm:flex-row sm:items-center">
        <div>
          <h2 className="text-2xl font-bold tracking-tight text-foreground">Task Tracker</h2>
          <p className="mt-1 text-sm text-muted-foreground">Pekerjaan tim, penanggung jawab, dan tenggatnya.</p>
        </div>
        <div className="flex w-full gap-2 sm:w-auto">
          <Button variant="outline" className="rounded-full" onClick={() => setKelolaLabel(true)}>
            <Tags className="mr-2 h-4 w-4" /> Label
          </Button>
          <Button className="flex-1 rounded-full px-4 sm:flex-none sm:px-6" onClick={() => setBaru({ status: "belum", wadahId: null })}>
            <Plus className="mr-2 h-4 w-4" /> Tugas baru
          </Button>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button type="button" variant="ghost" size="icon" className="h-9 w-9" aria-label="Opsi lainnya">
              <MoreHorizontal className="h-4 w-4" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="start">
            <DropdownMenuItem onSelect={eksporExcel}>Ekspor sebagai Excel</DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
        <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Tampilan">
          {([["kisi", "Kisi"], ["papan", "Papan"], ["kalender", "Kalender"]] as const).map(([v, teks]) => (
            <button key={v} type="button" aria-pressed={tampilan === v}
              onClick={() => setQuery({ tampilan: v === "papan" ? null : v })}
              className={cn("h-9 rounded-full border px-4 text-sm font-medium transition-colors",
                tampilan === v ? "border-primary bg-primary/10 text-primary" : "border-border text-foreground/70 hover:bg-muted hover:text-foreground")}>
              {teks}
            </button>
          ))}
        </div>
        {/* Cari, filter, kelompokkan di kanan seperti toolbar Planner. */}
        <div className="ml-auto flex items-center gap-1">
          {cariBuka || cari ? (
            <div className="relative w-48 sm:w-56">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
              <Input autoFocus placeholder="Cari tugas" aria-label="Cari tugas" value={cari}
                onChange={e => setCari(e.target.value)}
                onBlur={() => { if (!cari) setCariBuka(false) }}
                onKeyDown={e => { if (e.key === "Escape") { setCari(""); setCariBuka(false) } }}
                className="h-9 rounded-full pl-9" />
            </div>
          ) : (
            <Button type="button" variant="ghost" size="icon" className="h-9 w-9" aria-label="Cari tugas" title="Cari"
              onClick={() => setCariBuka(true)}>
              <Search className="h-4 w-4" />
            </Button>
          )}
          <Popover>
            <PopoverTrigger asChild>
              <Button type="button" variant={jumlahFilter ? "secondary" : "ghost"} className="h-9 gap-1.5 px-2.5"
                aria-label={jumlahFilter ? `Filter, ${jumlahFilter} aktif` : "Filter"} title="Filter">
                <ListFilter className="h-4 w-4" />
                {jumlahFilter > 0 && <span className="text-sm">{jumlahFilter}</span>}
              </Button>
            </PopoverTrigger>
            <PopoverContent align="end" className="w-72 space-y-3">
              <label className="flex items-center justify-between gap-3 text-sm font-medium">
                Tugas saya
                <Switch checked={hanyaSaya} onCheckedChange={setHanyaSaya} />
              </label>
              <Select value={fAnggota} onValueChange={setFAnggota}>
                <SelectTrigger className="h-9 w-full" aria-label="Filter penanggung jawab"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="semua">Semua anggota</SelectItem>
                  {data.anggota.map(a => <SelectItem key={a.id} value={String(a.id)}>{a.nama}</SelectItem>)}
                </SelectContent>
              </Select>
              <Select value={fLabel} onValueChange={setFLabel}>
                <SelectTrigger className="h-9 w-full" aria-label="Filter label"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="semua">Semua label</SelectItem>
                  {data.label.map(l => <SelectItem key={l.id} value={String(l.id)}>{l.nama}</SelectItem>)}
                </SelectContent>
              </Select>
              <Select value={fPrioritas} onValueChange={setFPrioritas}>
                <SelectTrigger className="h-9 w-full" aria-label="Filter prioritas"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="semua">Semua prioritas</SelectItem>
                  {PRIORITAS_TUGAS.map(p => <SelectItem key={p.id} value={p.id}>{p.label}</SelectItem>)}
                </SelectContent>
              </Select>
              {data.wadah.length > 0 && (
                <Select value={fWadah} onValueChange={setFWadah}>
                  <SelectTrigger className="h-9 w-full" aria-label="Filter wadah"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="semua">Semua wadah</SelectItem>
                    {data.wadah.map(w => <SelectItem key={w.id} value={String(w.id)}>{w.nama}</SelectItem>)}
                    <SelectItem value="none">Tanpa wadah</SelectItem>
                  </SelectContent>
                </Select>
              )}
              {jumlahFilter > 0 && (
                <Button type="button" size="sm" variant="ghost" className="w-full" onClick={() => {
                  setHanyaSaya(false); setFAnggota("semua"); setFLabel("semua"); setFPrioritas("semua"); setFWadah("semua")
                }}>
                  Hapus filter
                </Button>
              )}
            </PopoverContent>
          </Popover>
          {tampilan === "papan" && (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button type="button" variant="ghost" className="h-9 gap-1 px-2.5" title={`Kelompokkan berdasarkan: ${labelKelompok}`}
                  aria-label={`Kelompokkan berdasarkan: ${labelKelompok}`}>
                  <Rows3 className="h-4 w-4" />
                  <ChevronDown className="h-3.5 w-3.5" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-52">
                <DropdownMenuLabel className="text-xs font-normal text-muted-foreground">Kelompokkan berdasarkan</DropdownMenuLabel>
                <DropdownMenuRadioGroup value={kelompok} onValueChange={v => setQuery({ kelompok: v === "orang" ? null : v })}>
                  {KELOMPOK.map(k => <DropdownMenuRadioItem key={k.id} value={k.id}>{k.label}</DropdownMenuRadioItem>)}
                </DropdownMenuRadioGroup>
              </DropdownMenuContent>
            </DropdownMenu>
          )}
        </div>
      </div>

      {tampilan === "kalender" ? (
        <Kalender tugas={terfilter} hariIni={hariIni} onBuka={id => setQuery({ tugas: String(id) })}
          onGeser={(t, ubah) => void ubahTugas(t, ubah)} />
      ) : tampilan === "papan" ? (
        // Jumlah kolom bebas: di laptop kolom bergeser ke samping seperti Planner.
        <div className="flex flex-col gap-4 md:flex-row md:items-start md:overflow-x-auto md:pb-2">
          {kolomPapan.map((kol, i) => (
            <section key={kol.key} aria-labelledby={`kolom-${kol.key}`}
              onDragOver={e => { if (seret && kol.jatuh) { e.preventDefault(); if (seret.ke !== kol.key) setSeret({ ...seret, ke: kol.key }) } }}
              onDrop={e => {
                e.preventDefault()
                const t = data.tugas.find(x => x.id === Number(e.dataTransfer.getData("text/plain")))
                const dari = seret?.dari ?? ""
                setSeret(null)
                if (t && kol.jatuh && dari !== kol.key) void ubahTugas(t, kol.jatuh(t, dari))
              }}
              className={cn("flex min-h-40 flex-col gap-3 rounded-2xl bg-muted/50 p-3 transition-colors",
                "md:w-72 md:shrink-0",
                seret?.ke === kol.key && "bg-primary/10 ring-2 ring-primary/40")}>
              <div className="flex min-h-8 items-center gap-1">
                {/* Menu di kiri judul; pindah yang tidak berlaku disembunyikan (seperti Planner). */}
                {kol.wadah && (
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <Button type="button" variant="ghost" size="icon" className="h-8 w-8 shrink-0" aria-label={`Menu wadah ${kol.label}`}>
                        <MoreHorizontal className="h-4 w-4" />
                      </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="start" onCloseAutoFocus={e => { if (tahanFokusMenu.current) { e.preventDefault(); tahanFokusMenu.current = false; inputNamaWadah.current?.focus() } }}>
                      <DropdownMenuItem onSelect={() => { tahanFokusMenu.current = true; setUbahNama({ id: kol.wadah!.id, nama: kol.wadah!.nama }) }}>Ubah nama</DropdownMenuItem>
                      <DropdownMenuItem onSelect={() => void hapusWadah(kol.wadah!)}>Hapus</DropdownMenuItem>
                      {i < data.wadah.length - 1 && (
                        <DropdownMenuItem onSelect={() => void geserWadah(kol.wadah!, "kanan")}>Pindah ke kanan</DropdownMenuItem>
                      )}
                      {i > 0 && <DropdownMenuItem onSelect={() => void geserWadah(kol.wadah!, "kiri")}>Pindah ke kiri</DropdownMenuItem>}
                    </DropdownMenuContent>
                  </DropdownMenu>
                )}
                {kol.wadah && ubahNama?.id === kol.wadah.id ? (
                  <Input ref={inputNamaWadah} maxLength={60} value={ubahNama.nama} aria-label={`Nama wadah ${kol.label}`}
                    className="h-8 text-sm font-semibold"
                    onChange={e => setUbahNama({ ...ubahNama, nama: e.target.value })}
                    onFocus={e => e.currentTarget.select()}
                    onBlur={() => void simpanNamaWadah()}
                    onKeyDown={e => {
                      if (e.key === "Enter") e.currentTarget.blur()
                      if (e.key === "Escape") setUbahNama(null)
                    }} />
                ) : (
                  <h3 id={`kolom-${kol.key}`} className={cn("min-w-0 truncate text-sm font-semibold", !kol.wadah && "px-1")}>
                    {kol.label} <span className="font-normal text-muted-foreground">({kol.tugas.length + kol.selesai.length})</span>
                  </h3>
                )}
                {kelompok === "orang" && kol.key !== "o0" && (() => {
                  const i = anggotaUrut.findIndex(a => `o${a.id}` === kol.key)
                  return (
                    <div className="ml-auto flex shrink-0">
                      <Button type="button" variant="ghost" size="icon" className="h-8 w-8" disabled={i <= 0}
                        aria-label={`Pindahkan kolom ${kol.label} ke kiri`} title="Pindah ke kiri" onClick={e => geserOrang(i, -1, e.currentTarget)}>
                        <ChevronLeft className="h-4 w-4" />
                      </Button>
                      <Button type="button" variant="ghost" size="icon" className="h-8 w-8" disabled={i >= anggotaUrut.length - 1}
                        aria-label={`Pindahkan kolom ${kol.label} ke kanan`} title="Pindah ke kanan" onClick={e => geserOrang(i, 1, e.currentTarget)}>
                        <ChevronRight className="h-4 w-4" />
                      </Button>
                    </div>
                  )
                })()}
              </div>
              {kol.baru && (
                <TambahCepat key={`${kelompok}-${kol.key}`} kolom={kol.label} awal={kol.baru} anggota={data.anggota} onDibuat={tugasDitambah} />
              )}
              <ul className="flex flex-col gap-2">
                {kol.tugas.map(t => kartu(t, kol.key))}
              </ul>
              {kol.tugas.length === 0 && kol.selesai.length === 0 && (
                <p className="px-1 py-4 text-center text-xs text-muted-foreground">
                  {adaFilter ? "Tidak ada tugas yang cocok." : "Belum ada tugas."}
                </p>
              )}
              {kol.selesai.length > 0 && (
                <details className="group/selesai">
                  <summary className="flex h-10 cursor-pointer list-none items-center gap-2 rounded-xl bg-card px-3 text-sm font-medium shadow-xs hover:bg-muted [&::-webkit-details-marker]:hidden">
                    <ChevronDown className="h-4 w-4 shrink-0 transition-transform group-open/selesai:rotate-180" aria-hidden />
                    Tugas yang sudah selesai
                    <span className="ml-auto text-muted-foreground">{kol.selesai.length}</span>
                  </summary>
                  <ul className="mt-2 flex flex-col gap-2">
                    {kol.selesai.map(t => kartu(t, kol.key))}
                  </ul>
                </details>
              )}
            </section>
          ))}
          {kelompok === "wadah" && (
            <Button type="button" variant="ghost" className="h-11 justify-start rounded-2xl px-4 text-muted-foreground md:w-60 md:shrink-0"
              onClick={() => void tambahWadah()}>
              <Plus className="mr-2 h-4 w-4" /> Tambahkan wadah baru
            </Button>
          )}
        </div>
      ) : (
        <Card>
          <CardContent className="p-0">
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow className="hover:bg-transparent">
                    {kepalaUrut("judul", "Judul", "py-4 pl-6")}
                    <TableHead className="font-semibold text-muted-foreground">Ditugaskan kepada</TableHead>
                    {kepalaUrut("status", "Status")}
                    {kepalaUrut("prioritas", "Prioritas")}
                    {kepalaUrut("jatuhTempo", "Tenggat")}
                    <TableHead className="font-semibold text-muted-foreground">Wadah</TableHead>
                    <TableHead className="pr-6 font-semibold text-muted-foreground">Label</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {barisDaftar.map(t => {
                    const telat = terlambat(t.jatuhTempo, t.status, hariIni)
                    return (
                      <TableRow key={t.id}>
                        <TableCell className="max-w-72 py-3 pl-6">
                          <button type="button" className="text-left font-medium hover:underline" onClick={() => setQuery({ tugas: String(t.id) })}>
                            {t.judul}
                          </button>
                          {t.openTripId && tripMap.get(t.openTripId) && (
                            <p className="truncate text-xs text-muted-foreground">Trip: {tripMap.get(t.openTripId)}</p>
                          )}
                        </TableCell>
                        <TableCell><TumpukanAvatar ids={t.assigneeIds} anggota={anggotaMap} /></TableCell>
                        <TableCell>
                          <Select value={t.status} onValueChange={v => void ubahTugas(t, { status: v })}>
                            <SelectTrigger className="h-8 w-40 text-xs" aria-label={`Status ${t.judul}`}><SelectValue /></SelectTrigger>
                            <SelectContent>
                              {STATUS_TUGAS.map(s => <SelectItem key={s.id} value={s.id}>{s.label}</SelectItem>)}
                            </SelectContent>
                          </Select>
                        </TableCell>
                        <TableCell>
                          <span className={cn("rounded-full border px-2 py-0.5 text-xs font-medium", GAYA_PRIORITAS[t.prioritas])}>
                            {LABEL_PRIORITAS[t.prioritas]}
                          </span>
                        </TableCell>
                        <TableCell className={cn("whitespace-nowrap text-sm", telat && "font-semibold text-red-600")}>
                          {t.jatuhTempo ? tampilTanggal(t.jatuhTempo, hariIni) : <span className="text-muted-foreground">-</span>}
                          {telat && <span className="sr-only"> (terlambat)</span>}
                        </TableCell>
                        <TableCell className="whitespace-nowrap text-sm">
                          {t.wadahId && wadahMap.get(t.wadahId) ? wadahMap.get(t.wadahId) : <span className="text-muted-foreground">-</span>}
                        </TableCell>
                        <TableCell className="pr-6">
                          <div className="flex flex-wrap gap-1">
                            {t.labelIds.map(id => labelMap.get(id)).filter(l => !!l).map(l => <ChipLabel key={l!.id} label={l!} />)}
                          </div>
                        </TableCell>
                      </TableRow>
                    )
                  })}
                  {barisDaftar.length === 0 && (
                    <TableRow>
                      <TableCell colSpan={7} className="h-32 text-center text-muted-foreground">
                        {adaFilter ? "Tidak ada tugas yang cocok dengan filter." : "Belum ada tugas. Klik “Tugas baru” untuk membuat yang pertama."}
                      </TableCell>
                    </TableRow>
                  )}
                </TableBody>
              </Table>
            </div>
          </CardContent>
        </Card>
      )}

      {(baru !== null || tugasDibuka !== null) && (
        <TugasDialog
          key={baru ? `baru-${baru.status}-${baru.wadahId}` : tugasDibuka}
          tugasId={baru !== null ? null : tugasDibuka}
          statusAwal={baru?.status ?? "belum"}
          wadahAwal={baru?.wadahId ?? null}
          data={data}
          onClose={tutupDialog}
          onSaved={setelahBerubah}
          onDeleted={setelahBerubah}
          onLampiran={(id, l) => setData(d => (d ? {
            ...d,
            tugas: d.tugas.map(x => (x.id === id ? { ...x, jumlahLampiran: l.length, lampiranKartu: l.find(a => a.diKartu) ?? null } : x)),
          } : d))}
        />
      )}
      {kelolaLabel && (
        <LabelDialog
          labels={data.label}
          onChange={label => setData(d => (d ? { ...d, label } : d))}
          onClose={() => { setKelolaLabel(false); void muat() }}
        />
      )}
    </div>
  )
}
