import { withAuth } from '@/lib/api-auth';
import { NextRequest, NextResponse } from 'next/server';
export const dynamic = 'force-dynamic';
import prisma from '@/lib/prisma';

async function _hms_GET(
    request: NextRequest,
    { params }: { params: { id: string } }
) {
    try {
        const idOrPatientId = params.id;

        const patient = await prisma.patient.findFirst({
            where: {
                OR: [
                    { id: idOrPatientId },
                    { patientId: idOrPatientId }
                ]
            },
            select: { id: true, patientId: true }
        });

        if (!patient) {
            return NextResponse.json({ success: false, error: 'Patient not found' }, { status: 404 });
        }

        const patientId = patient.id;
        const searchParams = request.nextUrl.searchParams;
        const page = Math.max(1, parseInt(searchParams.get('page') || '1', 10) || 1);
        const limit = Math.min(Math.max(1, parseInt(searchParams.get('limit') || '50', 10) || 50), 100);
        const skip = (page - 1) * limit;

        const [orders, totalOrders] = await Promise.all([
            prisma.diagnosticOrder.findMany({
                where: { patientId },
                orderBy: { createdAt: 'desc' },
                skip,
                take: limit,
                include: {
                    items: {
                        select: {
                            id: true,
                            orderId: true,
                            bodyPart: true,
                            scanType: true,
                            cost: true,
                            result: true,
                            status: true,
                            createdAt: true,
                            updatedAt: true
                        }
                    },
                    doctor: {
                        select: { firstName: true, lastName: true, specialization: true }
                    },
                    opVisit: {
                        select: { id: true, tokenNumber: true, visitDate: true }
                    },
                    admission: {
                        select: {
                            id: true,
                            roomNumber: true,
                            bedNumber: true,
                            admissionDate: true,
                            dischargeDate: true,
                            status: true
                        }
                    }
                }
            }),
            prisma.diagnosticOrder.count({ where: { patientId } })
        ]);

        const formattedOrders = orders.map(o => {
            const isIP = Boolean(o.admissionId || o.admission);
            const source: 'IP' | 'OP' = isIP ? 'IP' : 'OP';
            const encounterType = isIP ? 'Inpatient Stay' : 'Outpatient Visit';
            const encounterLabel = isIP
                ? `IP Admission · Room ${o.admission?.roomNumber || '—'} / Bed ${o.admission?.bedNumber || '—'}`
                : `OP Consultation · Token #${o.opVisit?.tokenNumber || '—'}`;

            return {
                id: o.id,
                orderDate: o.createdAt,
                status: o.status,
                notes: o.notes,
                source,
                encounterType,
                encounterLabel,
                admissionId: o.admissionId || o.admission?.id || null,
                opVisitId: o.opVisitId || o.opVisit?.id || null,
                roomNumber: o.admission?.roomNumber || null,
                bedNumber: o.admission?.bedNumber || null,
                doctorName: o.doctor ? `Dr. ${o.doctor.firstName} ${o.doctor.lastName || ''}`.trim() : null,
                doctorSpecialization: o.doctor?.specialization || null,
                visitToken: o.opVisit?.tokenNumber || null,
                visitDate: o.opVisit?.visitDate || null,
                admissionDate: o.admission?.admissionDate || null,
                admissionStatus: o.admission?.status || null,
                items: o.items.map((i: any) => ({
                    id: i.id,
                    testName: i.testName || [i.scanType, i.bodyPart].filter(Boolean).join(' - ') || 'Diagnostic Investigation',
                    department: i.department || i.scanType || 'Pathology / Radiology',
                    price: Number(i.price || i.cost || 0),
                    status: i.status,
                    results: i.results || i.result || null,
                    notes: i.notes || null
                }))
            };
        });

        const opCount = formattedOrders.filter(o => o.source === 'OP').length;
        const ipCount = formattedOrders.filter(o => o.source === 'IP').length;

        return NextResponse.json({
            success: true,
            data: formattedOrders,
            counts: {
                total: totalOrders,
                op: opCount,
                ip: ipCount
            },
            pagination: {
                page,
                limit,
                total: totalOrders,
                totalPages: Math.ceil(totalOrders / limit)
            }
        });
    } catch (error: any) {
        console.error('Error fetching patient investigations:', error);
        return NextResponse.json({ success: false, error: error.message || 'Failed to fetch investigations' }, { status: 500 });
    }
}

// Role-based authorization wrappers [C1, C2]
export const GET = withAuth(_hms_GET, '*');
