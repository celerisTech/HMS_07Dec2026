import { withAuth } from '@/lib/api-auth';
import { getSession } from '@/lib/session';
import { NextResponse } from 'next/server';
export const dynamic = 'force-dynamic';
import prisma from '@/lib/prisma';
import { ipServerCache } from '@/lib/services/ip-cache.service';

// Helper to get ward info for an admission
// PERFORMANCE: Optimized helper to get ward info via targeted Bed query instead of searching all Wards
async function getWardInfoForAdmission(roomNumber: string, bedNumber: string) {
    // 1. Find the bed directly using its properties
    const bed = await prisma.bed.findFirst({
        where: { 
            bedNumber,
            room: { roomNumber }
        },
        include: {
            room: {
                include: {
                    ward: true
                }
            }
        }
    });

    if (bed && bed.room && bed.room.ward) {
        const room = bed.room;
        const ward = room.ward;
        return {
            ward: { id: ward.id, wardName: ward.wardName, wardType: ward.wardType, dailyRoomCharge: ward.dailyRoomCharge },
            room: { id: room.id, roomNumber: room.roomNumber, roomType: room.roomType },
            bed: { id: bed.id, bedNumber: bed.bedNumber, status: bed.status }
        };
    }
    
    return { ward: null, room: null, bed: null };
}

async function _hms_GET(request: Request, { params }: { params: { id: string } }) {
    try {
        const { searchParams } = new URL(request.url);
        const forceFresh = searchParams.get('fresh') === 'true';

        if (!forceFresh) {
            const cached = ipServerCache.getAdmissionDetails(params.id);
            if (cached) return NextResponse.json(cached);
        }

        const admission = await prisma.admission.findUnique({
            where: { id: params.id },
            include: {
                patient: {
                    include: {
                        allergies: true,
                        medicalHistory: {
                            orderBy: { createdAt: 'desc' }
                        },
                        regularMedications: true,
                        opVisits: {
                            orderBy: [
                                { visitDate: 'desc' },
                                { createdAt: 'desc' },
                            ],
                            take: 5,
                            include: {
                                prescriptions: {
                                    orderBy: { createdAt: 'desc' },
                                    include: { items: true }
                                }
                            }
                        }
                    }
                },
                doctor: {
                    select: {
                        id: true,
                        employeeCode: true,
                        firstName: true,
                        lastName: true,
                        specialization: true,
                        qualification: true,
                        consultationFee: true,
                    }
                },
                observations: {
                    orderBy: { observationDate: 'desc' },
                    take: 200
                },
                bills: true,
                ipMedications: {
                    orderBy: { createdAt: 'desc' }
                },
                ipProcedures: {
                    orderBy: { procedureDate: 'desc' }
                },
                ipConsumables: true,
                ipItems: true,
                ipReturns: true,
                nursingNotes: {
                    orderBy: { noteDate: 'desc' },
                    take: 20
                },
                dischargeSummaries: {
                    orderBy: { createdAt: 'desc' },
                    take: 1
                }
            }
        });

        if (!admission) {
            return NextResponse.json({ error: 'Admission not found' }, { status: 404 });
        }

        // Get ward info
        const wardInfo = await getWardInfoForAdmission(admission.roomNumber, admission.bedNumber);

        const result = {
            ...admission,
            ward: wardInfo.ward,
            room: wardInfo.room,
            bed: wardInfo.bed
        };

        ipServerCache.setAdmissionDetails(params.id, result);

        return NextResponse.json(result);
    } catch (error) {
        console.error('Error fetching admission:', error);
        return NextResponse.json({ error: 'Failed to fetch admission' }, { status: 500 });
    }
}

async function _hms_PATCH(request: Request, { params }: { params: { id: string } }) {
    try {
        const session = await getSession();
        const roleUpper = String(session?.role || '').toUpperCase();
        const privUpper = String(session?.privilege || '').toUpperCase();
        const isNurse = roleUpper === 'NURSE' || privUpper === 'NURSE';

        const body = await request.json();
        const { status, dischargeDate, diagnosis, notes, doctorId, expectedDischargeDate, admissionType, action } = body;

        const admission = await prisma.admission.findUnique({
            where: { id: params.id }
        });

        if (!admission) {
            return NextResponse.json({ error: 'Admission not found' }, { status: 404 });
        }

        const stripDischargePendingTag = (raw: string | null | undefined) =>
            (raw || '').replace(/\s*\[DISCHARGE_PENDING:[^\]]*\]/g, '').trim();

        // Nurse initiates discharge -> mark pending doctor approval without discharging
        if (action === 'REQUEST_DISCHARGE') {
            const requesterName = (session?.fullName || session?.username || 'Staff Nurse').replace(/[|\]]/g, '');
            const cleanNotes = stripDischargePendingTag(admission.notes);
            const tag = `[DISCHARGE_PENDING:${requesterName}|${new Date().toISOString()}]`;
            const nextNotes = cleanNotes ? `${cleanNotes}\n${tag}` : tag;

            await prisma.admission.update({
                where: { id: params.id },
                data: {
                    notes: nextNotes,
                    ...(diagnosis && { diagnosis }),
                }
            });
        } else if (action === 'CANCEL_DISCHARGE_REQUEST') {
            const cleanNotes = stripDischargePendingTag(admission.notes);
            await prisma.admission.update({
                where: { id: params.id },
                data: { notes: cleanNotes || null }
            });
        } else if (status === 'discharged' && admission.status !== 'discharged') {
            if (isNurse) {
                return NextResponse.json(
                    { error: 'Nurses cannot finalize discharge directly. Please submit for Doctor approval.' },
                    { status: 403 }
                );
            }
            const cleanNotes = stripDischargePendingTag(notes !== undefined ? notes : admission.notes);
            await prisma.$transaction(async (tx) => {
                // Update admission
                await tx.admission.update({
                    where: { id: params.id },
                    data: {
                        status,
                        dischargeDate: dischargeDate ? new Date(dischargeDate) : new Date(),
                        diagnosis,
                        notes: cleanNotes || null,
                        ...(admissionType && { admissionType })
                    }
                });

                // Find and free up the bed based on room/bed numbers
                const rooms = await tx.room.findMany({
                    where: { roomNumber: admission.roomNumber },
                    include: { beds: true }
                });

                for (const room of rooms) {
                    const bed = room.beds.find(b => b.bedNumber === admission.bedNumber);
                    if (bed) {
                        await tx.bed.update({
                            where: { id: bed.id },
                            data: { status: 'CLEANING' }
                        });
                        break;
                    }
                }
            });
        } else {
            // Regular update
            await prisma.admission.update({
                where: { id: params.id },
                data: {
                    ...(status && { status }),
                    ...(diagnosis && { diagnosis }),
                    ...(notes !== undefined && { notes }),
                    ...(doctorId && { doctorId }),
                    ...(admissionType && { admissionType }),
                    ...(expectedDischargeDate && { expectedDischargeDate: new Date(expectedDischargeDate) })
                }
            });
        }

        // Invalidate in-memory caches
        ipServerCache.invalidateAllAdmissionData(params.id);

        // Fetch updated admission with ward info
        const updatedAdmission = await prisma.admission.findUnique({
            where: { id: params.id },
            include: {
                patient: true,
                doctor: true
            }
        });

        if (!updatedAdmission) {
            return NextResponse.json({ error: 'Admission not found' }, { status: 404 });
        }

        const wardInfo = await getWardInfoForAdmission(updatedAdmission.roomNumber, updatedAdmission.bedNumber);

        const responsePayload = {
            ...updatedAdmission,
            ward: wardInfo.ward,
            room: wardInfo.room,
            bed: wardInfo.bed
        };

        return NextResponse.json(responsePayload);
    } catch (error) {
        console.error('Error updating admission:', error);
        return NextResponse.json({ error: 'Failed to update admission' }, { status: 500 });
    }
}

// Role-based authorization wrappers [C1, C2]
export const GET = withAuth(_hms_GET, '*');
export const PATCH = withAuth(_hms_PATCH, ['ADMIN', 'DOCTOR', 'NURSE', 'CONSULTANT', 'WARD_MANAGEMENT', 'CASHIER', 'FRONT_DESK', 'RECEPTIONIST']);
