"use client"

import { useState } from "react"
import { toast } from "react-hot-toast"
import { Trash2 } from "lucide-react"
import { useConfirm } from "@/components/Providers/ConfirmProvider"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Checkbox } from "@/components/ui/checkbox"
import { DatePicker } from "@/components/ui/date-picker"
import type { PengaturanCuti } from "@/lib/cuti"
import { tampilTanggal, type DataCuti } from "./shared"

const BULAN = ["Januari", "Februari", "Maret", "April", "Mei", "Juni", "Juli", "Agustus", "September", "Oktober", "November", "Desember"]

// Id alasan dari nama ("Menikahkan anak" → "menikahkan_anak"); dibuat sekali saat baris ditambah.
const keId = (nama: string) => nama.toLowerCase().normalize("NFKD").replace(/[^a-z0-9]+/g, "_").replace(/^_|_$/g, "").slice(0, 40)

/** Aturan cuti & daftar libur. Hanya penyetuju (Founder, Co-Founder). */
export default function Pengaturan({ data, onBerubah }: { data: DataCuti; onBerubah: () => void }) {
  const { confirm } = useConfirm()
  const [atur, setAtur] = useState<PengaturanCuti>(data.pengaturan)
  const [savingAtur, setSavingAtur] = useState(false)
  const [alasanBaru, setAlasanBaru] = useState("")
  const [libur, setLibur] = useState({ tanggal: "", nama: "", cutiBersama: false })
  const [savingLibur, setSavingLibur] = useState(false)
  const tahunIni = Number(data.hariIni.slice(0, 4))
  const liburTampil = data.libur.filter(l => Number(l.tanggal.slice(0, 4)) >= tahunIni - 1)

  const simpanAtur = async (e: React.FormEvent) => {
    e.preventDefault()
    if (atur.izinKhusus.some(a => !a.nama.trim() || !a.id)) { toast.error("Nama alasan izin khusus harus diisi"); return }
    setSavingAtur(true)
    try {
      const res = await fetch("/api/cuti/pengaturan", {
        method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify(atur),
      })
      const hasil = await res.json().catch(() => ({}))
      if (!res.ok) throw new Error(hasil.error || "Gagal menyimpan aturan")
      toast.success("Aturan cuti disimpan")
      onBerubah()
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Gagal menyimpan aturan")
    } finally {
      setSavingAtur(false)
    }
  }

  const tambahLibur = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!libur.tanggal) { toast.error("Pilih tanggal libur"); return }
    setSavingLibur(true)
    try {
      const res = await fetch("/api/cuti/libur", {
        method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ...libur, nama: libur.nama.trim() }),
      })
      const hasil = await res.json().catch(() => ({}))
      if (!res.ok) throw new Error(hasil.error || "Gagal menambah libur")
      setLibur({ tanggal: "", nama: "", cutiBersama: false })
      onBerubah()
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Gagal menambah libur")
    } finally {
      setSavingLibur(false)
    }
  }

  const hapusLibur = async (id: number, nama: string) => {
    if (!(await confirm({ title: "Hapus libur", message: `"${nama}" dihapus dari daftar libur. Tanggal itu kembali dihitung hari kerja.`, confirmText: "Hapus" }))) return
    const res = await fetch(`/api/cuti/libur/${id}`, { method: "DELETE" })
    if (res.ok) onBerubah()
    else toast.error((await res.json().catch(() => ({}))).error || "Gagal menghapus libur")
  }

  const angka = (k: "jatahTahunan" | "mulaiTahun" | "batasBulanSisa", v: string) => setAtur(a => ({ ...a, [k]: Number(v) }))

  return (
    <div className="grid gap-8 lg:grid-cols-2">
      <form onSubmit={simpanAtur} className="space-y-5 rounded-xl border bg-card p-5" aria-labelledby="judul-aturan">
        <h3 id="judul-aturan" className="font-semibold">Aturan cuti</h3>
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="grid gap-2">
            <Label htmlFor="atur-jatah">Jatah cuti tahunan (hari)</Label>
            <Input id="atur-jatah" type="number" min={0} max={60} required value={atur.jatahTahunan} onChange={e => angka("jatahTahunan", e.target.value)} />
          </div>
          <div className="grid gap-2">
            <Label htmlFor="atur-mulai">Jatah berlaku mulai tahun</Label>
            <Input id="atur-mulai" type="number" min={2026} max={2100} required value={atur.mulaiTahun} onChange={e => angka("mulaiTahun", e.target.value)} />
          </div>
          <div className="grid gap-2 sm:col-span-2">
            <Label htmlFor="atur-batas">Sisa cuti tahun lalu berlaku sampai akhir bulan</Label>
            <select id="atur-batas" value={atur.batasBulanSisa} onChange={e => angka("batasBulanSisa", e.target.value)}
              className="h-10 rounded-md border bg-background px-3 text-sm">
              <option value={0}>Tidak dibawa (hangus akhir tahun)</option>
              {BULAN.map((b, i) => <option key={b} value={i + 1}>{b}</option>)}
            </select>
          </div>
        </div>

        <fieldset className="space-y-2">
          <legend className="text-sm font-medium">Alasan izin khusus</legend>
          <p className="text-xs text-muted-foreground">Batas hari hanya panduan saat mengajukan. Kosongkan bila tanpa batas hari kerja.</p>
          <ul className="space-y-2">
            {atur.izinKhusus.map((a, i) => (
              <li key={a.id || i} className="flex items-center gap-2">
                <Input aria-label={`Nama alasan ${i + 1}`} value={a.nama} maxLength={100}
                  onChange={e => setAtur(s => ({ ...s, izinKhusus: s.izinKhusus.map((x, j) => (j === i ? { ...x, nama: e.target.value } : x)) }))} />
                <Input aria-label={`Batas hari ${a.nama}`} className="w-20" type="number" min={1} max={120} value={a.hari ?? ""}
                  onChange={e => setAtur(s => ({ ...s, izinKhusus: s.izinKhusus.map((x, j) => (j === i ? { ...x, hari: e.target.value ? Number(e.target.value) : null } : x)) }))} />
                <Button type="button" variant="ghost" size="icon" className="h-9 w-9 shrink-0" aria-label={`Hapus alasan ${a.nama}`}
                  onClick={() => setAtur(s => ({ ...s, izinKhusus: s.izinKhusus.filter((_, j) => j !== i) }))}>
                  <Trash2 className="h-4 w-4" />
                </Button>
              </li>
            ))}
          </ul>
          <div className="flex gap-2">
            <Input aria-label="Nama alasan baru" value={alasanBaru} maxLength={100} placeholder="Alasan baru, mis. Ibadah haji"
              onChange={e => setAlasanBaru(e.target.value)} />
            <Button type="button" variant="outline" className="shrink-0 rounded-full"
              onClick={() => {
                const nama = alasanBaru.trim()
                const id = keId(nama)
                if (!id || atur.izinKhusus.some(a => a.id === id)) { toast.error("Alasan itu sudah ada atau namanya kosong"); return }
                setAtur(s => ({ ...s, izinKhusus: [...s.izinKhusus, { id, nama, hari: null }] }))
                setAlasanBaru("")
              }}>
              Tambah alasan
            </Button>
          </div>
        </fieldset>
        <Button type="submit" className="rounded-full" disabled={savingAtur}>{savingAtur ? "Menyimpan…" : "Simpan aturan"}</Button>
      </form>

      <section className="space-y-4 rounded-xl border bg-card p-5" aria-labelledby="judul-libur">
        <div>
          <h3 id="judul-libur" className="font-semibold">Libur nasional & cuti bersama</h3>
          <p className="mt-1 text-xs text-muted-foreground">Ikut ketetapan pemerintah (SKB). Tanggal di sini bukan hari kerja dan tidak memotong saldo cuti.</p>
        </div>
        <form onSubmit={tambahLibur} className="grid gap-3 sm:grid-cols-[10rem_1fr]">
          <DatePicker id="libur-tanggal" value={libur.tanggal} onChange={v => setLibur(l => ({ ...l, tanggal: v }))} placeholder="Tanggal" />
          <Input aria-label="Nama libur" required maxLength={150} value={libur.nama} placeholder="Mis. Tahun Baru Imlek"
            onChange={e => setLibur(l => ({ ...l, nama: e.target.value }))} />
          <label className="flex items-center gap-2 text-sm sm:col-span-2">
            <Checkbox checked={libur.cutiBersama} onCheckedChange={v => setLibur(l => ({ ...l, cutiBersama: v === true }))} />
            Cuti bersama
          </label>
          <Button type="submit" variant="outline" className="rounded-full sm:col-span-2 sm:justify-self-start" disabled={savingLibur}>Tambah libur</Button>
        </form>
        {liburTampil.length === 0 ? (
          <p className="text-sm text-muted-foreground">Belum ada libur untuk {tahunIni}–{tahunIni + 1}. Isi dari SKB libur nasional & cuti bersama.</p>
        ) : (
          <ul className="divide-y rounded-lg border text-sm">
            {liburTampil.map(l => (
              <li key={l.id} className="flex items-center gap-3 px-3 py-2">
                <span className="w-28 shrink-0 tabular-nums">{tampilTanggal(l.tanggal)}</span>
                <span className="min-w-0 flex-1">{l.nama}{l.cutiBersama && <span className="text-muted-foreground"> · cuti bersama</span>}</span>
                <Button type="button" variant="ghost" size="icon" className="h-8 w-8" aria-label={`Hapus libur ${l.nama}`} onClick={() => void hapusLibur(l.id, l.nama)}>
                  <Trash2 className="h-4 w-4" />
                </Button>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  )
}
