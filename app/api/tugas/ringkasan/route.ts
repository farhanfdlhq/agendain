import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { serverError } from "@/lib/security";
import { requirePermission } from "@/lib/rbac";
import { hariIniWIB, keTanggalDb } from "@/lib/tasks";

// Angka di sidebar: tugas saya yang lewat tenggat dan belum selesai.
export async function GET(req: Request) {
  try {
    const gate = await requirePermission(req, "GET /api/tugas/ringkasan", "tugas_manage");
    if (gate.denied) return gate.denied;

    const terlambat = await prisma.task.count({
      where: {
        status: { not: "selesai" },
        jatuhTempo: { lt: keTanggalDb(hariIniWIB()) },
        assignees: { some: { id: gate.actor.userId ?? -1 } },
      },
    });
    return NextResponse.json({ terlambat });
  } catch (error) {
    return serverError("tugas/ringkasan", error);
  }
}
