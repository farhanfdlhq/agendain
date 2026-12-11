import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { serverError } from "@/lib/security";
import { requirePermission } from "@/lib/rbac";
import { KomentarTugasSchema } from "@/lib/tasks";

type Ctx = { params: Promise<{ id: string }> };

// Komentar per tugas menggantikan chat untuk urusan tugas. Seperti Planner,
// komentar tidak bisa diubah/dihapus: jejak diskusi tetap utuh.
export async function POST(req: Request, ctx: Ctx) {
  try {
    const gate = await requirePermission(req, "POST /api/tugas/[id]/komentar", "tugas_manage");
    if (gate.denied) return gate.denied;

    const taskId = Number((await ctx.params).id);
    if (!Number.isInteger(taskId) || taskId <= 0 || !(await prisma.task.count({ where: { id: taskId } }))) {
      return NextResponse.json({ error: "Tugas tidak ditemukan." }, { status: 404 });
    }

    const parsed = KomentarTugasSchema.safeParse(await req.json().catch(() => null));
    if (!parsed.success) return NextResponse.json({ error: "Komentar harus diisi, maksimal 2.000 karakter." }, { status: 400 });

    const komentar = await prisma.taskComment.create({
      data: { taskId, isi: parsed.data.isi, authorId: gate.actor.userId },
      select: { id: true, isi: true, createdAt: true, author: { select: { id: true, nama: true, avatar: true } } },
    });
    return NextResponse.json(komentar, { status: 201 });
  } catch (error) {
    return serverError("tugas/[id]/komentar", error);
  }
}
