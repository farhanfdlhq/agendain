import { describe, expect, it } from "vitest";
import { buatXlsx, crc32 } from "./xlsx";

describe("ekspor xlsx", () => {
  it("crc32 sesuai nilai baku", () => {
    expect(crc32(new TextEncoder().encode("123456789"))).toBe(0xcbf43926);
  });

  it("menghasilkan zip berisi sheet dengan teks yang di-escape", () => {
    const b = buatXlsx("Tugas", [["Nama", "Jumlah"], ["A & <B>", 3], [null, ""]]);
    expect([b[0], b[1]]).toEqual([0x50, 0x4b]); // "PK"
    const teks = new TextDecoder().decode(b);
    expect(teks).toContain("A &amp; &lt;B&gt;");
    expect(teks).toContain('<c r="B2"><v>3</v></c>');
    expect(teks).toContain("xl/worksheets/sheet1.xml");
  });
});
