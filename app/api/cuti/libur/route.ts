import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getClientIp, serverError } from "@/lib/security";
import { requirePermission } from "@/lib/rbac";
import { logAudit } from "@/lib/audit";
import { LiburSchema } from "@/lib/cuti";
import { dariTanggalDb, keTanggalDb } from "@/lib/tasks";
import { tandaAkun } from "@/lib/cuti-server";

// Tambah libur nasional / cuti bersama (ketetapan pemerintah). Hanya penyetuju.
export async function POST(req: Request) {
  try {
    const gate = await requirePermission(req, "POST /api/cuti/libur", "cuti_manage");
    if (gate.denied) return gate.denied;
    if (!(await tandaAkun(gate.actor.userId))?.penyetuju) {
      return NextResponse.json({ error: "Hanya penyetuju yang bisa mengatur libur." }, { status: 403 });
    }
    const parsed = LiburSchema.safeParse(await req.json().catch(() => null));
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Data tidak valid." }, { status: 400 });
    }
    const { tanggal, nama, cutiBersama } = parsed.data;
    const libur = await prisma.holiday.create({ data: { tanggal: keTanggalDb(tanggal), nama, cutiBersama } }).catch((e) => {
      if ((e as { code?: string }).code === "P2002") return null;
      throw e;
    });
    if (!libur) return NextResponse.json({ error: "Tanggal itu sudah ada di daftar libur." }, { status: 409 });

    await logAudit({
      action: "leave.holiday_add",
      actorId: gate.actor.userId,
      actorEmail: gate.actor.email,
      targetType: "Holiday",
      targetId: libur.id,
      detail: { tanggal, nama, cutiBersama },
      ip: getClientIp(req),
      userAgent: req.headers.get("user-agent"),
    });
    return NextResponse.json({ ...libur, tanggal: dariTanggalDb(libur.tanggal) }, { status: 201 });
  } catch (error) {
    return serverError("cuti/libur", error);
  }
}
