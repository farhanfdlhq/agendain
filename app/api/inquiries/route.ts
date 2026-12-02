import { NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { requirePermission } from '@/lib/rbac'
import { PrivateTripStatusUpdateSchema, getClientIp, serverError } from '@/lib/security'
import { logAudit } from '@/lib/audit'

export async function GET() {
  try {
    const gate = await requirePermission(undefined, 'GET /api/inquiries', 'inquiry_view')
    if (gate.denied) return gate.denied

    // Tanpa batas: sama seperti daftar booking (filter di browser).
    const privateTrips = await prisma.privateTrip.findMany({
      orderBy: { createdAt: 'desc' }
    })

    return NextResponse.json({ privateTrips })
  } catch (error) {
    return serverError('GET /api/inquiries', error)
  }
}

export async function PUT(request: Request) {
  try {
    const gate = await requirePermission(request, 'PUT /api/inquiries', 'inquiry_edit')
    if (gate.denied) return gate.denied

    const result = PrivateTripStatusUpdateSchema.safeParse(await request.json())
    if (!result.success) {
      return NextResponse.json({ error: 'Validasi gagal', details: result.error.format() }, { status: 400 })
    }
    const { id, status } = result.data

    const existing = await prisma.privateTrip.findUnique({
      where: { id },
      select: { id: true, nama: true, status: true, destinasi: true },
    })

    if (!existing) {
      return NextResponse.json({ error: 'Permintaan tidak ditemukan' }, { status: 404 })
    }

    await prisma.privateTrip.update({
      where: { id },
      data: { status },
    })

    if (existing.status !== status) {
      await logAudit({
        action: 'inquiry.status_change',
        actorId: gate.actor.userId,
        actorEmail: gate.actor.email,
        targetType: 'PrivateTrip',
        targetId: id,
        detail: {
          pelanggan: existing.nama,
          destinasi: existing.destinasi,
          dari: existing.status,
          ke: status,
        },
        ip: getClientIp(request),
        userAgent: request.headers.get('user-agent'),
      })
    }

    return NextResponse.json({ success: true, status })
  } catch (error) {
    return serverError('PUT /api/inquiries', error, { req: request })
  }
}
