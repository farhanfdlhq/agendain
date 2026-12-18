"use client"

import { useCallback, useEffect, useMemo, useState } from "react"
import { toast } from "react-hot-toast"
import { ChevronLeft, ChevronRight, Plus } from "lucide-react"
import { useConfirm } from "@/components/Providers/ConfirmProvider"
import { Button } from "@/components/ui/button"
import { Textarea } from "@/components/ui/textarea"
import AirplaneLoader from "@/components/ui/airplane-loader"
import { bisaDibatalkan } from "@/lib/cuti"
import { cn } from "@/lib/utils"
import AjukanDialog from "./AjukanDialog"
import SaldoTim from "./SaldoTim"
import Pengaturan from "./Pengaturan"
import { ChipStatus, labelJenis, tampilRentang, tampilTanggal, teksHari, type DataCuti, type Pengajuan } from "./shared"

type Tab = "saya" | "jadwal" | "persetujuan" | "saldo" | "pengaturan"

/** Diterima layout admin untuk memperbarui angka persetujuan di sidebar. */
const beritahuSidebar = () => window.dispatchEvent(new Event("cuti-berubah"))

export default function CutiPage() {
  const { confirm } = useConfirm()
  const [data, setData] = useState<DataCuti | null>(null)
  const [gagal, setGagal] = useState(false)
  const [tahun, setTahun] = useState<number | null>(null)
  const [tab, setTab] = useState<Tab>("saya")
  const [ajukan, setAjukan] = useState(false)
  const [catatan, setCatatan] = useState<Record<number, string>>({})
  const [proses, setProses] = useState<number | null>(null)

  const muat = useCallback(async () => {
    try {
      const res = await fetch(`/api/cuti${tahun ? `?tahun=${tahun}` : ""}`)
      if (!res.ok) throw new Error()
      setData(await res.json())
      setGagal(false)
    } catch {
      setGagal(true)
      toast.error("Gagal memuat cuti & izin")
    }
  }, [tahun])
  // eslint-disable-next-line react-hooks/set-state-in-effect -- muat dari API; setState terjadi setelah await
  useEffect(() => { void muat() }, [muat])

  const nama = useMemo(() => new Map((data?.anggota ?? []).map(a => [a.id, a.nama])), [data])

  if (!data) {
    return gagal ? (
      <div className="flex h-64 flex-col items-center justify-center gap-3">
        <p>Cuti & izin belum bisa dimuat.</p>
        <Button variant="outline" onClick={() => void muat()}>Coba lagi</Button>
      </div>
    ) : <div className="flex h-64 items-center justify-center"><AirplaneLoader size={48} /></div>
  }

  const { saya, hariIni, pengaturan } = data
  const kelola = saya.penyetuju || saya.pengelolaHrd
  const milikSaya = data.pengajuan.filter(p => p.userId === saya.id)
  const perluKeputusan = saya.penyetuju
    ? data.pengajuan.filter(p => p.status === "menunggu" && p.userId !== saya.id).sort((a, b) => a.mulai.localeCompare(b.mulai))
    : []
  const belumSaya = perluKeputusan.filter(p => !p.keputusan.some(k => k.penyetujuId === saya.id)).length
  const jadwal = data.pengajuan
    .filter(p => (p.status === "disetujui" || p.status === "menunggu") && p.selesai >= hariIni)
    .sort((a, b) => a.mulai.localeCompare(b.mulai))
  const liburMendatang = data.libur.filter(l => l.tanggal >= hariIni).slice(0, 8)
  const saldoSaya = data.saldo[saya.id]
  const menungguSaya = milikSaya.filter(p => p.status === "menunggu" && p.jenis === "tahunan").reduce((n, p) => n + p.hari, 0)

  const ganti = (p: Pengajuan) => setData(d => (d ? { ...d, pengajuan: d.pengajuan.map(x => (x.id === p.id ? { ...p, saldoPemohon: x.saldoPemohon } : x)) } : d))

  const putuskan = async (p: Pengajuan, aksi: "setujui" | "tolak" | "batalkan") => {
    if (aksi === "batalkan" && !(await confirm({ title: "Batalkan pengajuan", message: `${labelJenis(p, pengaturan)}, ${tampilRentang(p.mulai, p.selesai)} dibatalkan.`, confirmText: "Batalkan pengajuan" }))) return
    if (aksi === "tolak" && !(await confirm({ title: "Tolak pengajuan", message: `Pengajuan ${nama.get(p.userId)} ditolak. Satu penolakan membuat pengajuan langsung ditolak.`, confirmText: "Tolak" }))) return
    setProses(p.id)
    try {
      const res = await fetch(`/api/cuti/${p.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ aksi, catatan: catatan[p.id]?.trim() || undefined }),
      })
      const hasil = await res.json().catch(() => ({}))
      if (!res.ok) throw new Error(hasil.error || "Gagal menyimpan")
      toast.success(aksi === "batalkan" ? "Pengajuan dibatalkan" : aksi === "tolak" ? "Pengajuan ditolak" : hasil.status === "disetujui" ? "Pengajuan disetujui" : "Persetujuan Anda tercatat, menunggu penyetuju lain")
      // Saldo ikut berubah saat cuti disetujui/dibatalkan: muat ulang semuanya.
      if (hasil.status === "disetujui" || aksi === "batalkan") void muat()
      else ganti(hasil)
      beritahuSidebar()
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Gagal menyimpan")
    } finally {
      setProses(null)
    }
  }

  const tabs: [Tab, string][] = [
    ["saya", "Pengajuan saya"],
    ["jadwal", "Jadwal tim"],
    ...(saya.penyetuju ? [["persetujuan", belumSaya ? `Persetujuan (${belumSaya})` : "Persetujuan"] as [Tab, string]] : []),
    ...(kelola ? [["saldo", "Saldo tim"] as [Tab, string]] : []),
    ...(saya.penyetuju ? [["pengaturan", "Pengaturan"] as [Tab, string]] : []),
  ]

  const keputusanTeks = (p: Pengajuan) =>
    p.keputusan.map(k => `${nama.get(k.penyetujuId) ?? "Penyetuju"} ${k.setuju ? "menyetujui" : "menolak"}${k.catatan ? `: "${k.catatan}"` : ""}`).join(" · ")

  return (
    <div className="mx-auto flex w-full flex-col gap-6 py-4">
      <div className="flex flex-col items-start justify-between gap-4 border-b pb-4 sm:flex-row sm:items-center">
        <div>
          <h2 className="text-2xl font-bold tracking-tight text-foreground">Cuti & Izin</h2>
          <p className="mt-1 text-sm text-muted-foreground">Ajukan cuti, sakit, atau izin, dan lihat siapa yang sedang tidak masuk.</p>
        </div>
        <Button className="w-full rounded-full px-6 sm:w-auto" onClick={() => setAjukan(true)}>
          <Plus className="mr-2 h-4 w-4" /> Ajukan
        </Button>
      </div>

      <div className="flex flex-wrap gap-1.5" role="group" aria-label="Bagian">
        {tabs.map(([v, teks]) => (
          <button key={v} type="button" aria-pressed={tab === v} onClick={() => setTab(v)}
            className={cn("h-9 rounded-full border px-4 text-sm font-medium transition-colors",
              tab === v ? "border-primary bg-primary/10 text-primary" : "border-border text-foreground/70 hover:bg-muted hover:text-foreground")}>
            {teks}
          </button>
        ))}
      </div>

      {tab === "saya" && (
        <div className="space-y-6">
          {saldoSaya && (saya.berhakCuti || saldoSaya.sisa !== 0) ? (
            <section aria-labelledby="judul-saldo" className="flex flex-wrap items-end gap-x-8 gap-y-3 rounded-xl border bg-card p-5">
              <div>
                <div className="flex items-center gap-1">
                  <h3 id="judul-saldo" className="text-sm text-muted-foreground">Sisa cuti tahunan {data.tahun}</h3>
                  {/* Desember: rencana cuti tahun depan perlu saldo tahun depan. */}
                  <Button variant="ghost" size="icon" className="h-7 w-7" aria-label="Saldo tahun sebelumnya" disabled={data.tahun <= 2026}
                    onClick={() => setTahun(data.tahun - 1)}><ChevronLeft className="h-4 w-4" /></Button>
                  <Button variant="ghost" size="icon" className="h-7 w-7" aria-label="Saldo tahun berikutnya"
                    onClick={() => setTahun(data.tahun + 1)}><ChevronRight className="h-4 w-4" /></Button>
                </div>
                <p className="text-4xl font-bold tabular-nums">{saldoSaya.sisa}<span className="ml-1.5 text-base font-normal text-muted-foreground">hari</span></p>
              </div>
              <dl className="flex flex-wrap gap-x-6 gap-y-1 text-sm">
                <div><dt className="text-muted-foreground">Jatah</dt><dd className="tabular-nums">{saldoSaya.jatah}</dd></div>
                {saldoSaya.penyesuaian !== 0 && <div><dt className="text-muted-foreground">Penyesuaian</dt><dd className="tabular-nums">{saldoSaya.penyesuaian > 0 ? "+" : ""}{saldoSaya.penyesuaian}</dd></div>}
                {saldoSaya.sisaLalu > 0 && (
                  <div><dt className="text-muted-foreground">Sisa tahun lalu</dt><dd className="tabular-nums">{saldoSaya.sisaLalu}{saldoSaya.sisaLaluHangus ? " (hangus)" : ""}</dd></div>
                )}
                <div><dt className="text-muted-foreground">Terpakai</dt><dd className="tabular-nums">{saldoSaya.terpakai}</dd></div>
                {menungguSaya > 0 && <div><dt className="text-muted-foreground">Menunggu persetujuan</dt><dd className="tabular-nums">{menungguSaya}</dd></div>}
              </dl>
              {saldoSaya.jatah === 0 && data.tahun < pengaturan.mulaiTahun && (
                <p className="basis-full text-xs text-muted-foreground">Jatah cuti tahunan mulai berlaku {pengaturan.mulaiTahun}.</p>
              )}
            </section>
          ) : (
            <p className="rounded-xl border bg-card p-5 text-sm text-muted-foreground">
              Akun Anda tidak mendapat jatah cuti tahunan. Sakit dan izin tetap bisa diajukan.
            </p>
          )}

          <section aria-labelledby="judul-pengajuan-saya" className="space-y-2">
            <h3 id="judul-pengajuan-saya" className="font-semibold">Pengajuan saya</h3>
            {milikSaya.length === 0 ? (
              <p className="text-sm text-muted-foreground">Belum ada pengajuan.</p>
            ) : (
              <ul className="divide-y rounded-xl border bg-card">
                {milikSaya.map(p => (
                  <li key={p.id} className="flex flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3 text-sm">
                    <div className="min-w-0 flex-1">
                      <p className="font-medium">{labelJenis(p, pengaturan)}</p>
                      <p className="text-muted-foreground">{tampilRentang(p.mulai, p.selesai)} · {teksHari(p.hari)}</p>
                      {p.keputusan.length > 0 && <p className="mt-1 text-xs text-muted-foreground">{keputusanTeks(p)}</p>}
                    </div>
                    <ChipStatus status={p.status} />
                    {bisaDibatalkan(p.status, p.mulai, hariIni) && (
                      <Button variant="ghost" size="sm" className="rounded-full" disabled={proses === p.id} onClick={() => void putuskan(p, "batalkan")}>Batalkan</Button>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      )}

      {tab === "jadwal" && (
        <div className="grid gap-6 lg:grid-cols-[1fr_20rem]">
          <section aria-labelledby="judul-jadwal" className="space-y-2">
            <h3 id="judul-jadwal" className="font-semibold">Cuti & izin mendatang</h3>
            {jadwal.length === 0 ? (
              <p className="text-sm text-muted-foreground">Tidak ada anggota yang cuti atau izin dalam waktu dekat.</p>
            ) : (
              <ul className="divide-y rounded-xl border bg-card">
                {jadwal.map(p => (
                  <li key={p.id} className="flex flex-wrap items-center gap-x-4 gap-y-1 px-4 py-3 text-sm">
                    <span className="w-full font-medium sm:w-40 sm:shrink-0">{nama.get(p.userId) ?? "-"}</span>
                    <span className="min-w-0 flex-1">
                      {tampilRentang(p.mulai, p.selesai)}
                      <span className="text-muted-foreground"> · {labelJenis(p, pengaturan)}{p.mulai <= hariIni ? " · sedang berlangsung" : ""}</span>
                    </span>
                    <ChipStatus status={p.status} />
                  </li>
                ))}
              </ul>
            )}
          </section>
          <section aria-labelledby="judul-libur-mendatang" className="space-y-2">
            <h3 id="judul-libur-mendatang" className="font-semibold">Libur mendatang</h3>
            {liburMendatang.length === 0 ? (
              <p className="text-sm text-muted-foreground">Belum ada libur yang dicatat.</p>
            ) : (
              <ul className="divide-y rounded-xl border bg-card text-sm">
                {liburMendatang.map(l => (
                  <li key={l.id} className="px-4 py-2.5">
                    <span className="tabular-nums">{tampilTanggal(l.tanggal)}</span>
                    <span className="block text-muted-foreground">{l.nama}{l.cutiBersama ? " · cuti bersama" : ""}</span>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      )}

      {tab === "persetujuan" && (
        <section aria-label="Pengajuan yang menunggu keputusan" className="space-y-3">
          {perluKeputusan.length === 0 ? (
            <p className="text-sm text-muted-foreground">Tidak ada pengajuan yang menunggu keputusan.</p>
          ) : perluKeputusan.map(p => {
            const sudah = p.keputusan.some(k => k.penyetujuId === saya.id)
            const s = p.saldoPemohon
            return (
              <article key={p.id} aria-labelledby={`pengajuan-${p.id}`} className="space-y-3 rounded-xl border bg-card p-4">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <h3 id={`pengajuan-${p.id}`} className="font-semibold">{nama.get(p.userId) ?? "-"}</h3>
                    <p className="text-sm">{labelJenis(p, pengaturan)} · {tampilRentang(p.mulai, p.selesai)} · {teksHari(p.hari)}</p>
                    {s && (
                      <p className={cn("text-xs", s.sisa < s.hari ? "text-red-600 dark:text-red-400" : "text-muted-foreground")}>
                        Sisa cuti tahunan {s.tahun}: {s.sisa} hari{s.sisa < s.hari ? `, kurang ${s.hari - s.sisa} hari` : `, setelah disetujui ${s.sisa - s.hari} hari`}
                      </p>
                    )}
                  </div>
                  <span className="text-xs text-muted-foreground">Diajukan {tampilTanggal(p.createdAt.slice(0, 10))}</span>
                </div>
                {p.catatan && <p className="whitespace-pre-line rounded-lg bg-muted/50 px-3 py-2 text-sm">{p.catatan}</p>}
                {p.keputusan.length > 0 && <p className="text-xs text-muted-foreground">{keputusanTeks(p)}</p>}
                {sudah ? (
                  <p className="text-sm text-muted-foreground">Keputusan Anda sudah tercatat. Menunggu penyetuju lain.</p>
                ) : (
                  <div className="flex flex-col gap-2 sm:flex-row sm:items-end">
                    <Textarea aria-label={`Catatan untuk ${nama.get(p.userId)}`} rows={1} maxLength={500} placeholder="Catatan (opsional)"
                      value={catatan[p.id] ?? ""} onChange={e => setCatatan(c => ({ ...c, [p.id]: e.target.value }))} className="min-h-9 flex-1" />
                    <div className="flex gap-2">
                      <Button variant="outline" className="rounded-full" disabled={proses === p.id} onClick={() => void putuskan(p, "tolak")}>Tolak</Button>
                      <Button className="rounded-full" disabled={proses === p.id} onClick={() => void putuskan(p, "setujui")}>Setujui</Button>
                    </div>
                  </div>
                )}
              </article>
            )
          })}
        </section>
      )}

      {tab === "saldo" && kelola && <SaldoTim data={data} onTahun={setTahun} onBerubah={() => void muat()} />}
      {tab === "pengaturan" && saya.penyetuju && <Pengaturan key={JSON.stringify(data.pengaturan)} data={data} onBerubah={() => void muat()} />}

      {ajukan && (
        <AjukanDialog data={data} onClose={() => setAjukan(false)}
          onDibuat={p => { setAjukan(false); setData(d => (d ? { ...d, pengajuan: [p, ...d.pengajuan] } : d)); if (p.status === "disetujui") void muat(); beritahuSidebar() }} />
      )}
    </div>
  )
}
