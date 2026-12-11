// Penulis .xlsx minimal (satu sheet, teks & angka) tanpa dependensi: zip
// tanpa kompresi (STORE) + XML Office Open. Cukup untuk "Ekspor sebagai Excel".
// shortcut: tanpa gaya/format tanggal/rumus; pakai pustaka (mis. exceljs) bila butuh itu.

export type Sel = string | number | null | undefined;

const enc = new TextEncoder();

const CRC_TABEL = Array.from({ length: 256 }, (_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});

export function crc32(data: Uint8Array): number {
  let c = 0xffffffff;
  for (const b of data) c = CRC_TABEL[(c ^ b) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function zip(berkas: { nama: string; isi: Uint8Array }[]): Uint8Array {
  const lokal: Uint8Array[] = [];
  const pusat: Uint8Array[] = [];
  let offset = 0;
  for (const { nama, isi } of berkas) {
    const n = enc.encode(nama);
    const crc = crc32(isi);
    const kepala = new DataView(new ArrayBuffer(30));
    kepala.setUint32(0, 0x04034b50, true);
    kepala.setUint16(4, 20, true);
    kepala.setUint16(6, 0x0800, true); // nama berkas UTF-8
    kepala.setUint32(14, crc, true);
    kepala.setUint32(18, isi.length, true);
    kepala.setUint32(22, isi.length, true);
    kepala.setUint16(26, n.length, true);
    lokal.push(new Uint8Array(kepala.buffer), n, isi);

    const d = new DataView(new ArrayBuffer(46));
    d.setUint32(0, 0x02014b50, true);
    d.setUint16(4, 20, true);
    d.setUint16(6, 20, true);
    d.setUint16(8, 0x0800, true);
    d.setUint32(16, crc, true);
    d.setUint32(20, isi.length, true);
    d.setUint32(24, isi.length, true);
    d.setUint16(28, n.length, true);
    d.setUint32(42, offset, true);
    pusat.push(new Uint8Array(d.buffer), n);
    offset += 30 + n.length + isi.length;
  }
  const ukuranPusat = pusat.reduce((s, b) => s + b.length, 0);
  const akhir = new DataView(new ArrayBuffer(22));
  akhir.setUint32(0, 0x06054b50, true);
  akhir.setUint16(8, berkas.length, true);
  akhir.setUint16(10, berkas.length, true);
  akhir.setUint32(12, ukuranPusat, true);
  akhir.setUint32(16, offset, true);
  const bagian = [...lokal, ...pusat, new Uint8Array(akhir.buffer)];
  const hasil = new Uint8Array(bagian.reduce((s, b) => s + b.length, 0));
  let i = 0;
  for (const b of bagian) { hasil.set(b, i); i += b.length; }
  return hasil;
}

// Karakter kontrol (selain tab/baris baru) tidak sah di XML.
const xml = (s: string) => s.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, "")
  .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

function kolom(i: number): string {
  let s = "";
  for (let n = i + 1; n > 0; n = Math.floor((n - 1) / 26)) s = String.fromCharCode(65 + ((n - 1) % 26)) + s;
  return s;
}

/** Baris pertama diperlakukan sebagai judul kolom (dibekukan saat digulir). */
export function buatXlsx(namaSheet: string, baris: Sel[][]): Uint8Array {
  const isiBaris = baris.map((r, y) => `<row r="${y + 1}">${r.map((v, x) => {
    const ref = `${kolom(x)}${y + 1}`;
    if (v === null || v === undefined || v === "") return "";
    if (typeof v === "number" && Number.isFinite(v)) return `<c r="${ref}"><v>${v}</v></c>`;
    return `<c r="${ref}" t="inlineStr"><is><t xml:space="preserve">${xml(String(v))}</t></is></c>`;
  }).join("")}</row>`).join("");
  const sheet = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews><sheetData>${isiBaris}</sheetData></worksheet>`;
  const nama = xml(namaSheet.replace(/[\\/?*[\]:]/g, " ").slice(0, 31) || "Sheet1");
  return zip([
    { nama: "[Content_Types].xml", isi: enc.encode(`<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/></Types>`) },
    { nama: "_rels/.rels", isi: enc.encode(`<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>`) },
    { nama: "xl/workbook.xml", isi: enc.encode(`<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets><sheet name="${nama}" sheetId="1" r:id="rId1"/></sheets></workbook>`) },
    { nama: "xl/_rels/workbook.xml.rels", isi: enc.encode(`<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/></Relationships>`) },
    { nama: "xl/worksheets/sheet1.xml", isi: enc.encode(sheet) },
  ]);
}
