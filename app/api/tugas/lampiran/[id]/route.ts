import { NextResponse } from "next/server";
import { readFile } from "fs/promises";
import path from "path";
import { prisma } from "@/lib/prisma";
import { getClientIp, serverError } from "@/lib/security";
import { requirePermission } from "@/lib/rbac";
import { logAudit } from "@/lib/audit";
import { LampiranPatchSchema } from "@/lib/tasks";
import { DIR_LAMPIRAN, PILIH_LAMPIRAN, bisaPratinjau, hapusBerkas, pratinjauLampiran } from "@/lib/tasks-server";

type Ctx = { params: Promise<{ id: string }> };

const cari = async (ctx: Ctx) => {
  const id = Number((await ctx.params).id);
  if (!Number.isInteger(id) || id <= 0) return null;
  return prisma.taskAttachment.findUnique({
    where: { id },
    select: { id: true, taskId: true, nama: true, url: true, berkas: true, mime: true, task: { select: { judul: true } } },
  });
};

const tidakAda = () => NextResponse.json({ error: "Lampiran tidak ditemukan." }, { status: 404 });

// Membuka/mengunduh file lampiran. Hanya pemegang izin Task Tracker.
export async function GET(req: Request, ctx: Ctx) {
  try {
    const gate = await requirePermission(req, "GET /api/tugas/lampiran/[id]", "tugas_manage");
    if (gate.denied) return gate.denied;
    const l = await cari(ctx);
    if (!l?.berkas || !l.mime) return tidakAda();

    // ?thumb=1: pratinjau kecil untuk kartu papan (gambar diperkecil, PDF halaman pertama),
    // agar papan tak memuat berkas asli yang bisa sampai 10 MB.
    if (new URL(req.url).searchParams.has("thumb")) {
      const thumb = bisaPratinjau(l.mime) ? await pratinjauLampiran(l.berkas, l.mime) : null;
      if (!thumb) return tidakAda();
      return new NextResponse(new Uint8Array(thumb), {
        headers: { "Content-Type": "image/webp", "Cache-Control": "private, max-age=86400", "X-Content-Type-Options": "nosniff" },
      });
    }

    const isi = await readFile(path.join(DIR_LAMPIRAN, path.basename(l.berkas))).catch(() => null);
    if (!isi) return tidakAda();

    // Gambar & PDF dibuka di tab baru; dokumen Office langsung diunduh.
    const inline = l.mime.startsWith("image/") || l.mime === "application/pdf";
    return new NextResponse(new Uint8Array(isi), {
      headers: {
        "Content-Type": l.mime,
        "Content-Disposition": `${inline ? "inline" : "attachment"}; filename*=UTF-8''${encodeURIComponent(l.nama)}`,
        // Isi lampiran per id tak pernah berubah; cache hanya di browser pengguna itu.
        "Cache-Control": "private, max-age=86400",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch (error) {
    return serverError("tugas/lampiran/[id]", error);
  }
}

// Menu `...` lampiran: "Edit" (nama; alamat khusus tautan) dan "Tampilkan di kartu"
// (hanya satu lampiran per tugas yang tampil di kartu papan).
export async function PATCH(req: Request, ctx: Ctx) {
  try {
    const gate = await requirePermission(req, "PATCH /api/tugas/lampiran/[id]", "tugas_manage");
    if (gate.denied) return gate.denied;
    const l = await cari(ctx);
    if (!l) return tidakAda();
    const parsed = LampiranPatchSchema.safeParse(await req.json().catch(() => null));
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Data tidak valid." }, { status: 400 });
    }
    const { diKartu, nama, url } = parsed.data;
    // Alamat file ditentukan server; hanya lampiran tautan yang alamatnya bisa diubah.
    if (url !== undefined && !l.url) return NextResponse.json({ error: "Alamat hanya bisa diubah pada tautan." }, { status: 400 });

    const lampiran = await prisma.$transaction(async (tx) => {
      if (diKartu) await tx.taskAttachment.updateMany({ where: { taskId: l.taskId, diKartu: true }, data: { diKartu: false } });
      return tx.taskAttachment.update({ where: { id: l.id }, data: { diKartu, nama, url }, select: PILIH_LAMPIRAN });
    });

    if (nama !== undefined || url !== undefined) {
      await logAudit({
        action: "task.attachment_update",
        actorId: gate.actor.userId,
        actorEmail: gate.actor.email,
        targetType: "Task",
        targetId: l.taskId,
        detail: { judul: l.task.judul, dari: l.nama, ke: lampiran.nama, ...(url !== undefined && { url }) },
        ip: getClientIp(req),
        userAgent: req.headers.get("user-agent"),
      });
    }
    return NextResponse.json(lampiran);
  } catch (error) {
    return serverError("tugas/lampiran/[id]", error);
  }
}

export async function DELETE(req: Request, ctx: Ctx) {
  try {
    const gate = await requirePermission(req, "DELETE /api/tugas/lampiran/[id]", "tugas_manage");
    if (gate.denied) return gate.denied;
    const l = await cari(ctx);
    if (!l) return tidakAda();

    await prisma.taskAttachment.delete({ where: { id: l.id } });
    await hapusBerkas([l.berkas]);

    await logAudit({
      action: "task.attachment_delete",
      actorId: gate.actor.userId,
      actorEmail: gate.actor.email,
      targetType: "Task",
      targetId: l.taskId,
      detail: { judul: l.task.judul, lampiran: l.nama },
      ip: getClientIp(req),
      userAgent: req.headers.get("user-agent"),
    });

    return NextResponse.json({ ok: true });
  } catch (error) {
    return serverError("tugas/lampiran/[id]", error);
  }
}
