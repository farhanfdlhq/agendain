import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getClientIp, serverError } from "@/lib/security";
import { requirePermission } from "@/lib/rbac";
import { logAudit } from "@/lib/audit";
import { PenyesuaianSchema } from "@/lib/cuti";
import { tandaAkun } from "@/lib/cuti-server";

// Penyesuaian saldo manual (mis. koreksi, cuti sebelum sistem ada). Penyetuju & HRD.
// Riwayatnya disimpan di tabel sendiri: Audit Log hanya bertahan 14 hari.
export async function POST(req: Request) {
  try {
    const gate = await requirePermission(req, "POST /api/cuti/penyesuaian", "cuti_manage");
    if (gate.denied) return gate.denied;
    const saya = await tandaAkun(gate.actor.userId);
    if (!saya?.penyetuju && !saya?.pengelolaHrd) {
      return NextResponse.json({ error: "Hanya penyetuju atau HRD yang bisa menyesuaikan saldo." }, { status: 403 });
    }
    const parsed = PenyesuaianSchema.safeParse(await req.json().catch(() => null));
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Data tidak valid." }, { status: 400 });
    }
    const d = parsed.data;
    const target = await prisma.adminUser.findUnique({ where: { id: d.userId }, select: { nama: true } });
    if (!target) return NextResponse.json({ error: "Anggota tidak ditemukan." }, { status: 404 });

    const baris = await prisma.leaveAdjustment.create({ data: { ...d, olehId: saya.id, olehNama: saya.nama } });
    await logAudit({
      action: "leave.adjust",
      actorId: gate.actor.userId,
      actorEmail: gate.actor.email,
      targetType: "AdminUser",
      targetId: d.userId,
      detail: { untuk: target.nama, tahun: d.tahun, hari: d.hari, alasan: d.alasan },
      ip: getClientIp(req),
      userAgent: req.headers.get("user-agent"),
    });
    return NextResponse.json(baris, { status: 201 });
  } catch (error) {
    return serverError("cuti/penyesuaian", error);
  }
}
