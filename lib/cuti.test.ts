import { describe, expect, it } from "vitest";
import {
  PENGATURAN_CUTI_BAWAAN,
  PengajuanCutiSchema,
  PenyesuaianSchema,
  bacaPengaturan,
  bisaDibatalkan,
  hariKerja,
  hitungSaldo,
  statusDariKeputusan,
} from "./cuti";

const atur = { jatahTahunan: 12, mulaiTahun: 2027, batasBulanSisa: 2 };
const saldo = (o: Partial<Parameters<typeof hitungSaldo>[0]>) =>
  hitungSaldo({ tahun: 2027, berhak: true, pengaturan: atur, penyesuaian: {}, hariCuti: [], hariIni: "2027-01-04", ...o });

describe("hari kerja cuti", () => {
  it("melewati Sabtu, Minggu, dan libur nasional/cuti bersama", () => {
    // Jumat 1 Jan 2027 libur, 2–3 akhir pekan, Senin 4 s/d Rabu 6.
    expect(hariKerja("2027-01-01", "2027-01-06", new Set(["2027-01-01"]))).toEqual(["2027-01-04", "2027-01-05", "2027-01-06"]);
  });
  it("pengajuan di akhir pekan saja = 0 hari kerja", () => {
    expect(hariKerja("2027-01-02", "2027-01-03", new Set())).toEqual([]);
  });
});

describe("saldo cuti tahunan", () => {
  it("2026 tanpa jatah, 2027 dapat 12 hari bila berhak", () => {
    expect(saldo({ tahun: 2026, hariIni: "2026-12-17" }).sisa).toBe(0);
    expect(saldo({}).sisa).toBe(12);
    expect(saldo({ berhak: false }).sisa).toBe(0);
  });

  it("cuti & penyesuaian mengurangi/menambah saldo tahun itu", () => {
    const s = saldo({ hariCuti: ["2027-05-03", "2027-05-04"], penyesuaian: { 2027: 1 }, hariIni: "2027-06-01" });
    expect(s).toMatchObject({ jatah: 12, penyesuaian: 1, terpakai: 2, sisa: 11 });
  });

  it("sisa tahun lalu dibawa, dipakai dulu untuk cuti Januari–Februari, lalu hangus", () => {
    // 2027 terpakai 10 → sisa 2 dibawa ke 2028.
    const cuti2027 = Array.from({ length: 10 }, (_, i) => `2027-08-${String(i + 2).padStart(2, "0")}`);
    const awal2028 = saldo({ tahun: 2028, hariCuti: cuti2027, hariIni: "2028-01-10" });
    expect(awal2028).toMatchObject({ sisaLalu: 2, sisaLaluHangus: false, sisa: 14 });

    // Cuti 3 hari di Februari: 2 memakai sisa lalu, 1 memakai jatah 2028.
    const feb = saldo({ tahun: 2028, hariCuti: [...cuti2027, "2028-02-07", "2028-02-08", "2028-02-09"], hariIni: "2028-02-10" });
    expect(feb).toMatchObject({ sisaLaluTerpakai: 2, terpakai: 3, sisa: 11 });

    // Tanpa cuti awal tahun, sisa lalu hangus setelah Februari.
    expect(saldo({ tahun: 2028, hariCuti: cuti2027, hariIni: "2028-03-01" })).toMatchObject({ sisaLaluHangus: true, sisa: 12 });
  });

  it("cuti Maret tidak memakai sisa tahun lalu", () => {
    const s = saldo({ tahun: 2028, hariCuti: ["2028-03-06"], hariIni: "2028-03-07" });
    expect(s).toMatchObject({ sisaLalu: 12, sisaLaluTerpakai: 0, sisa: 11 });
  });

  it("saldo bisa negatif bila cuti melebihi jatah (pengajuan tetap boleh, dengan peringatan)", () => {
    const hari = Array.from({ length: 13 }, (_, i) => `2027-0${i < 9 ? 4 : 5}-${String((i % 9) + 5).padStart(2, "0")}`);
    expect(saldo({ hariCuti: hari, hariIni: "2027-06-01" }).sisa).toBe(-1);
  });
});

describe("status persetujuan", () => {
  it("semua penyetuju wajib setuju = disetujui", () => {
    expect(statusDariKeputusan([1, 2], [{ penyetujuId: 1, setuju: true }])).toBe("menunggu");
    expect(statusDariKeputusan([1, 2], [{ penyetujuId: 1, setuju: true }, { penyetujuId: 2, setuju: true }])).toBe("disetujui");
  });
  it("satu tolak = ditolak", () => {
    expect(statusDariKeputusan([1, 2], [{ penyetujuId: 1, setuju: true }, { penyetujuId: 2, setuju: false }])).toBe("ditolak");
  });
  it("pemohon salah satu penyetuju: cukup penyetuju lain; tanpa penyetuju lain langsung disetujui", () => {
    expect(statusDariKeputusan([2], [{ penyetujuId: 2, setuju: true }])).toBe("disetujui");
    expect(statusDariKeputusan([], [])).toBe("disetujui");
  });
  it("batal hanya saat menunggu atau sebelum tanggal mulai", () => {
    expect(bisaDibatalkan("menunggu", "2027-01-04", "2027-01-10")).toBe(true);
    expect(bisaDibatalkan("disetujui", "2027-01-11", "2027-01-10")).toBe(true);
    expect(bisaDibatalkan("disetujui", "2027-01-10", "2027-01-10")).toBe(false);
    expect(bisaDibatalkan("ditolak", "2027-02-01", "2027-01-10")).toBe(false);
  });
});

describe("validasi cuti", () => {
  it("pengajuan: rentang benar, izin khusus wajib alasan, maksimal setahun", () => {
    expect(PengajuanCutiSchema.safeParse({ jenis: "tahunan", mulai: "2027-01-05", selesai: "2027-01-04" }).success).toBe(false);
    expect(PengajuanCutiSchema.safeParse({ jenis: "khusus", mulai: "2027-01-04", selesai: "2027-01-04" }).success).toBe(false);
    expect(PengajuanCutiSchema.safeParse({ jenis: "khusus", alasanKhusus: "menikah", mulai: "2027-01-04", selesai: "2027-01-06" }).success).toBe(true);
    expect(PengajuanCutiSchema.safeParse({ jenis: "sakit", mulai: "2027-01-01", selesai: "2028-01-02" }).success).toBe(false);
    expect(PengajuanCutiSchema.safeParse({ jenis: "tahunan", mulai: "2027-02-30", selesai: "2027-03-01" }).success).toBe(false);
    expect(PengajuanCutiSchema.safeParse({ jenis: "tahunan", mulai: "2027-01-04", selesai: "2027-01-04", userId: 3 }).success).toBe(false);
  });
  it("penyesuaian tidak boleh 0 hari dan wajib alasan", () => {
    expect(PenyesuaianSchema.safeParse({ userId: 1, tahun: 2027, hari: 0, alasan: "koreksi" }).success).toBe(false);
    expect(PenyesuaianSchema.safeParse({ userId: 1, tahun: 2027, hari: -2, alasan: "" }).success).toBe(false);
    expect(PenyesuaianSchema.safeParse({ userId: 1, tahun: 2027, hari: -2, alasan: "cuti 2026 terlanjur" }).success).toBe(true);
  });
  it("pengaturan rusak/lama kembali ke bawaan", () => {
    expect(bacaPengaturan(null)).toEqual(PENGATURAN_CUTI_BAWAAN);
    expect(bacaPengaturan("{rusak")).toEqual(PENGATURAN_CUTI_BAWAAN);
    expect(bacaPengaturan(JSON.stringify({ ...PENGATURAN_CUTI_BAWAAN, jatahTahunan: 14 })).jatahTahunan).toBe(14);
  });
});
