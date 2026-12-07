import { withAuth } from '@/lib/api-auth';
import { NextRequest, NextResponse } from 'next/server';
export const dynamic = 'force-dynamic';
import prisma from '@/lib/prisma';

// Re-validated IP Admission Orders [id] route

// GET /api/ip/admission-orders/[id]
async function _hms_GET(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const ipModel = (prisma as any).iPAdmissionOrder;
    if (ipModel && typeof ipModel.findUnique === 'function') {
      const order = await ipModel.findUnique({
        where: { id: params.id },
        include: {
          patient: true,
          doctor: true,
          opVisit: {
            include: {
              prescriptions: { include: { items: true } },
              diagnosticOrders: { include: { items: true } }
            }
          },
          admission: true
        }
      });

      if (!order) {
        return NextResponse.json({ success: false, error: 'Order not found' }, { status: 404 });
      }

      return NextResponse.json({ success: true, data: order });
    }

    // Raw SQL fallback
    const rows: any[] = (await prisma.$queryRawUnsafe(`
      SELECT o.*,
             p.firstName as pFirstName, p.lastName as pLastName, p.patientId as pMrd, p.age as pAge, p.gender as pGender, p.phone as pPhone, p.bloodGroup as pBloodGroup,
             d.firstName as dFirstName, d.lastName as dLastName, d.specialization as dSpec, d.employeeCode as dCode,
             v.tokenNumber as vToken, v.visitDate as vDate, v.status as vStatus, v.chiefComplaint as vComplaint, v.diagnosis as vDiag,
             a.roomNumber as aRoom, a.bedNumber as aBed, a.status as aStatus, a.admissionDate as aDate
      FROM ip_admission_orders o
      LEFT JOIN patients p ON o.patientId = p.id
      LEFT JOIN employees d ON o.doctorId = d.id
      LEFT JOIN op_visits v ON o.opVisitId = v.id
      LEFT JOIN admissions a ON o.admissionId = a.id
      WHERE o.id = ?
      LIMIT 1
    `, params.id).catch(() => [])) as any[];

    if (!rows || rows.length === 0) {
      return NextResponse.json({ success: false, error: 'Order not found' }, { status: 404 });
    }

    const r = rows[0];
    const formatted = {
      id: r.id,
      orderNumber: r.orderNumber,
      patientId: r.patientId,
      opVisitId: r.opVisitId,
      doctorId: r.doctorId,
      admissionId: r.admissionId,
      orderPassedBy: r.orderPassedBy,
      admissionDate: r.admissionDate,
      expectedDischargeDate: r.expectedDischargeDate,
      diagnosis: r.diagnosis,
      admissionType: r.admissionType,
      priority: r.priority,
      clinicalNotes: r.clinicalNotes,
      status: r.status,
      createdAt: r.createdAt,
      patient: r.pFirstName ? {
        id: r.patientId,
        patientId: r.pMrd,
        firstName: r.pFirstName,
        lastName: r.pLastName,
        age: r.pAge,
        gender: r.pGender,
        bloodGroup: r.pBloodGroup,
        phone: r.pPhone
      } : null,
      doctor: r.dFirstName ? {
        id: r.doctorId,
        employeeCode: r.dCode,
        firstName: r.dFirstName,
        lastName: r.dLastName,
        specialization: r.dSpec
      } : null,
      opVisit: r.vToken ? {
        id: r.opVisitId,
        tokenNumber: r.vToken,
        visitDate: r.vDate,
        status: r.vStatus,
        chiefComplaint: r.vComplaint,
        diagnosis: r.vDiag
      } : null,
      admission: r.aRoom ? {
        id: r.admissionId,
        roomNumber: r.aRoom,
        bedNumber: r.aBed,
        status: r.aStatus,
        admissionDate: r.aDate
      } : null
    };

    return NextResponse.json({ success: true, data: formatted });
  } catch (error: any) {
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}

// PATCH /api/ip/admission-orders/[id] (e.g. Cancel order)
async function _hms_PATCH(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const body = await request.json();
    const { status, cancelledReason, processedBy } = body;

    const ipModel = (prisma as any).iPAdmissionOrder;
    if (ipModel && typeof ipModel.findUnique === 'function') {
      const existing = await ipModel.findUnique({
        where: { id: params.id }
      });

      if (!existing) {
        return NextResponse.json({ success: false, error: 'Order not found' }, { status: 404 });
      }

      if (existing.status === 'ADMITTED') {
        return NextResponse.json({ success: false, error: 'Cannot modify already admitted order' }, { status: 400 });
      }

      const updated = await ipModel.update({
        where: { id: params.id },
        data: {
          status: status || existing.status,
          cancelledReason: cancelledReason || existing.cancelledReason,
          processedBy: processedBy || existing.processedBy
        }
      });

      return NextResponse.json({ success: true, data: updated });
    }

    // Raw SQL fallback
    await prisma.$executeRawUnsafe(
      'UPDATE ip_admission_orders SET status = ?, cancelledReason = ?, processedBy = ?, updatedAt = NOW() WHERE id = ?',
      status || 'CANCELLED', cancelledReason || null, processedBy || null, params.id
    ).catch(() => {});

    return NextResponse.json({ success: true, message: 'Order updated' });
  } catch (error: any) {
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}

// Role-based authorization wrappers [C1, C2]
export const GET = withAuth(_hms_GET, '*');
export const PATCH = withAuth(_hms_PATCH, ['ADMIN', 'DOCTOR', 'NURSE', 'CONSULTANT', 'WARD_MANAGEMENT', 'CASHIER', 'FRONT_DESK', 'RECEPTIONIST']);
