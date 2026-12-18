import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { serverError } from "@/lib/security";
import { requirePermission } from "@/lib/rbac";
import { tandaAkun } from "@/lib/cuti-server";

// Angka di sidebar: pengajuan orang lain yang menunggu keputusan saya (penyetuju saja).
export async function GET(req: Request) {
  try {
    const gate = await requirePermission(req, "GET /api/cuti/ringkasan", "cuti_manage");
    if (gate.denied) return gate.denied;
    const saya = await tandaAkun(gate.actor.userId);
    if (!saya?.penyetuju) return NextResponse.json({ menunggu: 0 });

    const menunggu = await prisma.leaveRequest.count({
      where: { status: "menunggu", NOT: { userId: saya.id }, keputusan: { none: { penyetujuId: saya.id } } },
    });
    return NextResponse.json({ menunggu });
  } catch (error) {
    return serverError("cuti/ringkasan", error);
  }
}
