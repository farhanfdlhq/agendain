import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getClientIp, serverError } from "@/lib/security";
import { requirePermission } from "@/lib/rbac";
import { logAudit } from "@/lib/audit";
import { KeputusanCutiSchema, bisaDibatalkan, statusDariKeputusan } from "@/lib/cuti";
import { dariTanggalDb, hariIniWIB } from "@/lib/tasks";
import { PILIH_PENGAJUAN, bentukPengajuan, muatLibur, penyetujuWajib, tandaAkun } from "@/lib/cuti-server";

type Ctx = { params: Promise<{ id: string }> };
const gagal = (error: string, status = 400) => NextResponse.json({ error }, { status });

// Setujui/tolak (penyetuju selain pemohon) atau batalkan (pemohon sendiri).
export async function PATCH(req: Request, ctx: Ctx) {
  try {
    const gate = await requirePermission(req, "PATCH /api/cuti/[id]", "cuti_manage");
    if (gate.denied) return gate.denied;
    const saya = await tandaAkun(gate.actor.userId);
    if (!saya) return gagal("Unauthorized", 401);

    const id = Number((await ctx.params).id);
    const p = Number.isInteger(id) && id > 0
      ? await prisma.leaveRequest.findUnique({ where: { id }, select: { id: true, userId: true, status: true, mulai: true, jenis: true } })
      : null;
    if (!p) return gagal("Pengajuan tidak ditemukan.", 404);

    const parsed = KeputusanCutiSchema.safeParse(await req.json().catch(() => null));
    if (!parsed.success) return gagal("Aksi tidak valid.");
    const { aksi, catatan } = parsed.data;

    let status: string;
    if (aksi === "batalkan") {
      if (p.userId !== saya.id) return gagal("Hanya pemohon yang bisa membatalkan.", 403);
      if (!bisaDibatalkan(p.status, dariTanggalDb(p.mulai)!, hariIniWIB())) {
        return gagal("Pengajuan ini tidak bisa dibatalkan lagi.");
      }
      status = "dibatalkan";
      // Bersyarat status lama: keputusan penyetuju yang masuk bersamaan tidak tertimpa diam-diam.
      const { count } = await prisma.leaveRequest.updateMany({ where: { id, status: p.status }, data: { status } });
      if (!count) return gagal("Status pengajuan baru saja berubah. Muat ulang halaman.");
    } else {
      if (!saya.penyetuju) return gagal("Hanya penyetuju yang bisa memutuskan pengajuan.", 403);
      if (p.userId === saya.id) return gagal("Pengajuan sendiri tidak bisa disetujui sendiri.", 403);
      if (p.status !== "menunggu") return gagal("Pengajuan ini sudah diputuskan.");

      const wajib = await penyetujuWajib(p.userId);
      status = await prisma.$transaction(async (tx) => {
        // Kunci baris pengajuan: dua penyetuju yang memutuskan bersamaan diproses bergiliran, jadi
        // yang kedua melihat keputusan yang pertama (tanpa ini status macet di "menunggu").
        const [kunci] = await tx.$queryRaw<{ status: string }[]>`SELECT status FROM LeaveRequest WHERE id = ${id} FOR UPDATE`;
        if (kunci?.status !== "menunggu") throw Object.assign(new Error("berubah"), { berubah: true });
        // Unik (pengajuan, penyetuju): keputusan kedua dari orang yang sama ditolak DB.
        await tx.leaveApproval.create({ data: { requestId: id, penyetujuId: saya.id, setuju: aksi === "setujui", catatan: catatan || null } });
        const keputusan = await tx.leaveApproval.findMany({ where: { requestId: id }, select: { penyetujuId: true, setuju: true } });
        const baru = statusDariKeputusan(wajib, keputusan);
        // Hanya dari "menunggu": pembatalan yang terjadi bersamaan tidak tertimpa.
        if (baru !== "menunggu") await tx.leaveRequest.updateMany({ where: { id, status: "menunggu" }, data: { status: baru } });
        return baru;
      }).catch((e) => {
        if ((e as { code?: string }).code === "P2002") throw Object.assign(new Error("sudah"), { sudah: true });
        throw e;
      });
    }

    await logAudit({
      action: `leave.${aksi === "setujui" ? "approve" : aksi === "tolak" ? "reject" : "cancel"}`,
      actorId: gate.actor.userId,
      actorEmail: gate.actor.email,
      targetType: "LeaveRequest",
      targetId: id,
      detail: { jenis: p.jenis, mulai: dariTanggalDb(p.mulai), status },
      ip: getClientIp(req),
      userAgent: req.headers.get("user-agent"),
    });

    const [hasil, libur] = await Promise.all([
      prisma.leaveRequest.findUniqueOrThrow({ where: { id }, select: PILIH_PENGAJUAN }),
      muatLibur(),
    ]);
    return NextResponse.json(bentukPengajuan(hasil, libur));
  } catch (error) {
    if ((error as { sudah?: boolean }).sudah) return gagal("Anda sudah memutuskan pengajuan ini.");
    if ((error as { berubah?: boolean }).berubah) return gagal("Status pengajuan baru saja berubah. Muat ulang halaman.");
    return serverError("cuti/[id]", error);
  }
}
