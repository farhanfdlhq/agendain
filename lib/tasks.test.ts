import { describe, expect, it } from "vitest";
import { GeserWadahSchema, LampiranPatchSchema, TautanLampiranSchema, TugasPatchSchema, TugasSchema, aturTanggal, cuplikan, gantiId, garisMinggu, geserRentang, grupSelesai, selisihHari, grupTanggal, hariIniWIB, tambahHari, rentangValid, tautanWhatsApp, terlambat } from "./tasks";

describe("tanggal Task Tracker", () => {
  it("hari ini dihitung di WIB, bukan zona server", () => {
    // 18:00 UTC = 01:00 WIB keesokan harinya.
    expect(hariIniWIB(new Date("2026-12-07T18:00:00Z"))).toBe("2026-12-08");
    expect(hariIniWIB(new Date("2026-12-07T16:59:00Z"))).toBe("2026-12-07");
  });

  it("terlambat hanya bila lewat jatuh tempo dan belum selesai", () => {
    expect(terlambat("2026-12-06", "proses", "2026-12-07")).toBe(true);
    expect(terlambat("2026-12-07", "proses", "2026-12-07")).toBe(false);
    expect(terlambat("2026-12-06", "selesai", "2026-12-07")).toBe(false);
    expect(terlambat(null, "belum", "2026-12-07")).toBe(false);
  });

  it("tanggal mulai tidak boleh sesudah jatuh tempo", () => {
    expect(rentangValid("2026-12-08", "2026-12-07")).toBe(false);
    expect(rentangValid("2026-12-07", "2026-12-07")).toBe(true);
    expect(rentangValid(null, "2026-12-07")).toBe(true);
  });
});

describe("validasi tugas", () => {
  it("menolak tanggal yang tidak ada dan kolom asing", () => {
    expect(TugasSchema.safeParse({ judul: "A", jatuhTempo: "2026-02-30" }).success).toBe(false);
    expect(TugasSchema.safeParse({ judul: "A", role: "super_admin" }).success).toBe(false);
    expect(TugasSchema.safeParse({ judul: "  " }).success).toBe(false);
  });

  it("PATCH boleh hanya status", () => {
    expect(TugasPatchSchema.safeParse({ status: "selesai" }).success).toBe(true);
    expect(TugasPatchSchema.safeParse({ status: "arsip" }).success).toBe(false);
    // Pindah ke "Tanpa wadah" = wadahId null.
    expect(TugasPatchSchema.safeParse({ wadahId: null }).success).toBe(true);
    expect(TugasPatchSchema.safeParse({ wadahId: 0 }).success).toBe(false);
  });
});

it("tautan WhatsApp membawa judul dan alamat tugas", () => {
  const url = new URL(tautanWhatsApp("Urus visa & tiket", "https://agendain.com/admin/tugas?tugas=5"));
  expect(url.searchParams.get("text")).toBe("Tugas: Urus visa & tiket\nhttps://agendain.com/admin/tugas?tugas=5");
});

describe("papan ala Planner", () => {
  it("cuplikan deskripsi dirapikan dan dipotong di batas kata", () => {
    expect(cuplikan(null)).toBeNull();
    expect(cuplikan("   ")).toBeNull();
    expect(cuplikan("Baris satu\n\nbaris   dua")).toBe("Baris satu baris dua");
    expect(cuplikan("<p>Urus <strong>visa</strong> &amp; tiket</p><p></p>")).toBe("Urus visa & tiket");
    expect(cuplikan("<p></p>")).toBeNull();
    const hasil = cuplikan("kata ".repeat(60))!;
    expect(hasil.length).toBeLessThanOrEqual(141);
    expect(hasil.endsWith("kata…")).toBe(true);
  });

  it("kelompok tanggal mengikuti minggu Senin–Minggu", () => {
    const hariIni = "2026-12-09"; // Rabu
    expect(grupTanggal(null, hariIni)).toBe("kosong");
    expect(grupTanggal("2026-12-08", hariIni)).toBe("lewat");
    expect(grupTanggal("2026-12-09", hariIni)).toBe("hari-ini");
    expect(grupTanggal("2026-12-10", hariIni)).toBe("besok");
    expect(grupTanggal("2026-12-13", hariIni)).toBe("minggu-ini");
    expect(grupTanggal("2026-12-14", hariIni)).toBe("minggu-depan");
    expect(grupTanggal("2026-12-20", hariIni)).toBe("minggu-depan");
    expect(grupTanggal("2026-12-21", hariIni)).toBe("mendatang");
    // Hari Minggu: besok (Senin) sudah minggu depan, tetap masuk "Besok".
    expect(grupTanggal("2026-12-14", "2026-12-13")).toBe("besok");
    expect(tambahHari("2026-12-31", 1)).toBe("2027-01-01");
  });

  it("kelompok tanggal selesai dihitung di WIB", () => {
    const hariIni = "2026-12-09";
    expect(grupSelesai(null, hariIni)).toBe("belum");
    expect(grupSelesai("2026-12-08T18:00:00Z", hariIni)).toBe("hari-ini"); // 01:00 WIB tgl 9
    expect(grupSelesai("2026-12-08T10:00:00Z", hariIni)).toBe("kemarin");
    expect(grupSelesai("2026-12-07T10:00:00Z", hariIni)).toBe("minggu-ini");
    expect(grupSelesai("2026-12-06T10:00:00Z", hariIni)).toBe("sebelumnya");
  });

  it("garis kalender membentang dari mulai sampai tenggat dan tidak bertumpuk", () => {
    const senin = "2026-12-07";
    const g = garisMinggu([
      { id: 1, mulai: "2026-12-07", jatuhTempo: "2026-12-11" }, // Sen–Jum
      { id: 2, mulai: null, jatuhTempo: "2026-12-09" }, // satu hari, Rab
      { id: 3, mulai: "2026-12-12", jatuhTempo: "2026-12-12" }, // Sab
      { id: 4, mulai: "2026-12-01", jatuhTempo: "2026-12-20" }, // melewati dua sisi
      { id: 5, mulai: null, jatuhTempo: "2026-12-14" }, // minggu depan
      { id: 6, mulai: null, jatuhTempo: null },
    ], senin);
    const per = Object.fromEntries(g.map((x) => [x.t.id, x]));
    expect(Object.keys(per).sort()).toEqual(["1", "2", "3", "4"]);
    expect(per[4]).toMatchObject({ dari: 0, sampai: 6, lanjutKiri: true, lanjutKanan: true, jalur: 0 });
    expect(per[1]).toMatchObject({ dari: 0, sampai: 4, lanjutKiri: false, lanjutKanan: false, jalur: 1 });
    expect(per[2]).toMatchObject({ dari: 2, sampai: 2, jalur: 2 });
    expect(per[3]).toMatchObject({ dari: 5, sampai: 5, jalur: 1 }); // jalur 1 kosong lagi sesudah Jumat
    expect(selisihHari("2026-12-11", "2026-12-07")).toBe(-4);
  });

  it("geser kartu antarkolom orang/label mengganti id kolom asal saja", () => {
    expect(gantiId([1, 2], 1, 3)).toEqual([2, 3]); // dari kolom 1 ke 3, orang 2 tetap
    expect(gantiId([], null, 3)).toEqual([3]); // dari "Belum ditetapkan"
    expect(gantiId([2, 3], 1, 3)).toEqual([2, 3]); // sudah ada di tujuan: tidak dobel
    expect(gantiId([1, 2], 1, null)).toEqual([]); // ke "Belum ditetapkan"
  });

  it("geser garis kalender memindah tenggat dan menjaga lamanya", () => {
    const t = { mulai: "2026-12-10", jatuhTempo: "2026-12-16" };
    expect(geserRentang(t, "2026-12-18")).toEqual({ jatuhTempo: "2026-12-18", mulai: "2026-12-12" });
    expect(geserRentang(t, "2026-12-14")).toEqual({ jatuhTempo: "2026-12-14", mulai: "2026-12-08" }); // mundur
    expect(geserRentang(t, "2026-12-16")).toBeNull();
    expect(geserRentang({ mulai: null, jatuhTempo: "2026-12-09" }, "2026-12-11")).toEqual({ jatuhTempo: "2026-12-11" });
    expect(geserRentang({ mulai: "2026-12-09", jatuhTempo: null }, "2026-12-11")).toEqual({ mulai: "2026-12-11" });
    expect(geserRentang({ mulai: "2026-12-09", jatuhTempo: null }, "2026-12-09")).toBeNull();
  });

  it("kartu di kolom tanggal papan tidak membuat rentang terbalik", () => {
    const t = { mulai: "2026-12-10", jatuhTempo: "2026-12-12" };
    expect(aturTanggal(t, "jatuhTempo", "2026-12-07")).toEqual({ jatuhTempo: "2026-12-07", mulai: "2026-12-07" });
    expect(aturTanggal(t, "jatuhTempo", "2026-12-11")).toEqual({ jatuhTempo: "2026-12-11" });
    expect(aturTanggal(t, "mulai", "2026-12-14")).toEqual({ mulai: "2026-12-14", jatuhTempo: "2026-12-14" });
    expect(aturTanggal(t, "mulai", null)).toEqual({ mulai: null }); // Tanpa tanggal
    expect(aturTanggal({ mulai: null, jatuhTempo: null }, "jatuhTempo", "2026-12-07")).toEqual({ jatuhTempo: "2026-12-07" });
  });

  it("geser wadah hanya kiri atau kanan", () => {
    expect(GeserWadahSchema.safeParse({ arah: "kiri" }).success).toBe(true);
    expect(GeserWadahSchema.safeParse({ arah: "atas" }).success).toBe(false);
    expect(GeserWadahSchema.safeParse({ arah: "kanan", urutan: 0 }).success).toBe(false);
  });
});

describe("lampiran tautan", () => {
  it("hanya menerima http(s)", () => {
    expect(TautanLampiranSchema.safeParse({ url: "https://contoh.com/a" }).success).toBe(true);
    expect(TautanLampiranSchema.safeParse({ url: "javascript:alert(1)" }).success).toBe(false);
    expect(TautanLampiranSchema.safeParse({ url: "data:text/html,x" }).success).toBe(false);
    expect(TautanLampiranSchema.safeParse({ url: "bukan url" }).success).toBe(false);
  });
  it("menolak kolom asing", () => {
    expect(TautanLampiranSchema.safeParse({ url: "https://a.id", berkas: "../x" }).success).toBe(false);
  });
});

describe("ubah lampiran", () => {
  it("Edit nama/alamat dan Tampilkan di kartu", () => {
    expect(LampiranPatchSchema.safeParse({ nama: "Rundown" }).success).toBe(true);
    expect(LampiranPatchSchema.safeParse({ url: "https://a.id/x", nama: "A" }).success).toBe(true);
    expect(LampiranPatchSchema.safeParse({ diKartu: false }).success).toBe(true);
  });
  it("menolak kosong, nama kosong, alamat non-http, kolom asing", () => {
    expect(LampiranPatchSchema.safeParse({}).success).toBe(false);
    expect(LampiranPatchSchema.safeParse({ nama: "  " }).success).toBe(false);
    expect(LampiranPatchSchema.safeParse({ url: "javascript:alert(1)" }).success).toBe(false);
    expect(LampiranPatchSchema.safeParse({ berkas: "../x" }).success).toBe(false);
  });
});
