import { NextResponse } from "next/server";
import { mkdir, writeFile } from "fs/promises";
import path from "path";
import { randomUUID } from "crypto";
import { prisma } from "@/lib/prisma";
import { getClientIp, matchesFileSignature, serverError } from "@/lib/security";
import { requirePermission } from "@/lib/rbac";
import { logAudit } from "@/lib/audit";
import { extensionForType } from "@/lib/upload-name";
import { MAKS_LAMPIRAN_PER_TUGAS, MAKS_UKURAN_LAMPIRAN, TIPE_LAMPIRAN, TautanLampiranSchema } from "@/lib/tasks";
import { DIR_LAMPIRAN, PILIH_LAMPIRAN, hapusBerkas } from "@/lib/tasks-server";

type Ctx = { params: Promise<{ id: string }> };

const gagal = (error: string, status = 400) => NextResponse.json({ error }, { status });

// Seperti Planner: "Tambahkan lampiran" → File (multipart) atau Tautan (JSON).
// Lampiran langsung tersimpan, bukan bagian tombol Simpan tugas.
export async function POST(req: Request, ctx: Ctx) {
  try {
    const gate = await requirePermission(req, "POST /api/tugas/[id]/lampiran", "tugas_manage");
    if (gate.denied) return gate.denied;

    const taskId = Number((await ctx.params).id);
    const tugas = Number.isInteger(taskId) && taskId > 0
      ? await prisma.task.findUnique({ where: { id: taskId }, select: { judul: true, _count: { select: { lampiran: true } } } })
      : null;
    if (!tugas) return gagal("Tugas tidak ditemukan.", 404);
    if (tugas._count.lampiran >= MAKS_LAMPIRAN_PER_TUGAS) {
      return gagal(`Maksimal ${MAKS_LAMPIRAN_PER_TUGAS} lampiran per tugas.`);
    }

    let data: { nama: string; url?: string; berkas?: string; mime?: string; ukuran?: number };

    if ((req.headers.get("content-type") ?? "").startsWith("multipart/form-data")) {
      const file = (await req.formData()).get("file");
      if (!(file instanceof File) || file.size === 0) return gagal("Pilih file yang akan dilampirkan.");
      if (file.size > MAKS_UKURAN_LAMPIRAN) return gagal("Ukuran file maksimal 10 MB.");
      const mime = file.type === "image/jpg" ? "image/jpeg" : file.type;
      const ext = extensionForType(mime);
      if (!ext || !(TIPE_LAMPIRAN as readonly string[]).includes(mime)) {
        return gagal("Format file tidak didukung. Pakai gambar, PDF, Word, Excel, atau PowerPoint.");
      }
      const buf = Buffer.from(await file.arrayBuffer());
      // Isi nyata harus cocok dengan tipe yang diklaim: file lain tak bisa menyamar.
      if (!matchesFileSignature(new Uint8Array(buf.subarray(0, 16)), mime)) {
        return gagal("Isi file tidak cocok dengan formatnya.");
      }
      // Nama di disk acak + ekstensi dari tipe terverifikasi; nama asli hanya untuk tampilan.
      const berkas = `${taskId}-${randomUUID()}.${ext}`;
      await mkdir(DIR_LAMPIRAN, { recursive: true });
      await writeFile(path.join(DIR_LAMPIRAN, berkas), buf);
      data = { nama: file.name.replace(/[\r\n"\\/]/g, "").slice(0, 200) || `lampiran.${ext}`, berkas, mime, ukuran: file.size };
    } else {
      const parsed = TautanLampiranSchema.safeParse(await req.json().catch(() => null));
      if (!parsed.success) return gagal(parsed.error.issues[0]?.message ?? "Tautan tidak valid.");
      const { url, nama } = parsed.data;
      data = { nama: nama || url.slice(0, 200), url };
    }

    // Seperti Planner: lampiran pertama otomatis tampil di kartu bila belum ada yang dipilih.
    const diKartu = !(await prisma.taskAttachment.count({ where: { taskId, diKartu: true } }));
    const lampiran = await prisma.taskAttachment
      .create({ data: { taskId, ...data, diKartu }, select: PILIH_LAMPIRAN })
      .catch(async (e) => {
        await hapusBerkas([data.berkas ?? null]); // jangan tinggalkan berkas yatim
        throw e;
      });

    await logAudit({
      action: "task.attachment_add",
      actorId: gate.actor.userId,
      actorEmail: gate.actor.email,
      targetType: "Task",
      targetId: taskId,
      detail: { judul: tugas.judul, lampiran: lampiran.nama, jenis: data.url ? "tautan" : "file" },
      ip: getClientIp(req),
      userAgent: req.headers.get("user-agent"),
    });

    return NextResponse.json(lampiran, { status: 201 });
  } catch (error) {
    return serverError("tugas/[id]/lampiran", error);
  }
}
