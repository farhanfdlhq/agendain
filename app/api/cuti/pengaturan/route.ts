import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getClientIp, serverError } from "@/lib/security";
import { requirePermission } from "@/lib/rbac";
import { logAudit } from "@/lib/audit";
import { PengaturanCutiSchema } from "@/lib/cuti";
import { KUNCI_PENGATURAN_CUTI, muatPengaturan, tandaAkun } from "@/lib/cuti-server";

// Aturan cuti (jatah, tahun mulai, batas sisa, alasan izin khusus). Hanya penyetuju.
export async function PUT(req: Request) {
  try {
    const gate = await requirePermission(req, "PUT /api/cuti/pengaturan", "cuti_manage");
    if (gate.denied) return gate.denied;
    if (!(await tandaAkun(gate.actor.userId))?.penyetuju) {
      return NextResponse.json({ error: "Hanya penyetuju yang bisa mengubah aturan cuti." }, { status: 403 });
    }
    const parsed = PengaturanCutiSchema.safeParse(await req.json().catch(() => null));
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Data tidak valid." }, { status: 400 });
    }
    const ids = parsed.data.izinKhusus.map((a) => a.id);
    if (new Set(ids).size !== ids.length) {
      return NextResponse.json({ error: "Ada alasan izin khusus yang kembar." }, { status: 400 });
    }

    const lama = await muatPengaturan();
    const value = JSON.stringify(parsed.data);
    await prisma.setting.upsert({ where: { key: KUNCI_PENGATURAN_CUTI }, update: { value }, create: { key: KUNCI_PENGATURAN_CUTI, value } });
    await logAudit({
      action: "leave.settings_update",
      actorId: gate.actor.userId,
      actorEmail: gate.actor.email,
      targetType: "Setting",
      targetId: KUNCI_PENGATURAN_CUTI,
      detail: { dari: lama, ke: parsed.data },
      ip: getClientIp(req),
      userAgent: req.headers.get("user-agent"),
    });
    return NextResponse.json(parsed.data);
  } catch (error) {
    return serverError("cuti/pengaturan", error);
  }
}
