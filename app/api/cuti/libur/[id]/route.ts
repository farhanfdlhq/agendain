import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getClientIp, serverError } from "@/lib/security";
import { requirePermission } from "@/lib/rbac";
import { logAudit } from "@/lib/audit";
import { dariTanggalDb } from "@/lib/tasks";
import { tandaAkun } from "@/lib/cuti-server";

type Ctx = { params: Promise<{ id: string }> };

export async function DELETE(req: Request, ctx: Ctx) {
  try {
    const gate = await requirePermission(req, "DELETE /api/cuti/libur/[id]", "cuti_manage");
    if (gate.denied) return gate.denied;
    if (!(await tandaAkun(gate.actor.userId))?.penyetuju) {
      return NextResponse.json({ error: "Hanya penyetuju yang bisa mengatur libur." }, { status: 403 });
    }
    const id = Number((await ctx.params).id);
    const libur = Number.isInteger(id) && id > 0 ? await prisma.holiday.findUnique({ where: { id } }) : null;
    if (!libur) return NextResponse.json({ error: "Libur tidak ditemukan." }, { status: 404 });

    await prisma.holiday.delete({ where: { id } });
    await logAudit({
      action: "leave.holiday_delete",
      actorId: gate.actor.userId,
      actorEmail: gate.actor.email,
      targetType: "Holiday",
      targetId: id,
      detail: { tanggal: dariTanggalDb(libur.tanggal), nama: libur.nama },
      ip: getClientIp(req),
      userAgent: req.headers.get("user-agent"),
    });
    return NextResponse.json({ ok: true });
  } catch (error) {
    return serverError("cuti/libur/[id]", error);
  }
}
