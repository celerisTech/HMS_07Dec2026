import { withAuth } from '@/lib/api-auth';
import { NextResponse } from 'next/server';
export const dynamic = 'force-dynamic';
import prisma from '@/lib/prisma';
import { ipServerCache } from '@/lib/services/ip-cache.service';

async function _hms_GET(request: Request) {
    try {
        const { searchParams } = new URL(request.url);
        const forceFresh = searchParams.get('fresh') === 'true';

        if (!forceFresh) {
            const cached = ipServerCache.getDischargedAdmissions();
            if (cached) return NextResponse.json(cached);
        }

        const admissions = await prisma.admission.findMany({
            where: {
                status: 'discharged'
            },
            select: {
                id: true,
                admissionDate: true,
                expectedDischargeDate: true,
                dischargeDate: true,
                roomNumber: true,
                bedNumber: true,
                status: true,
                diagnosis: true,
                chiefComplaint: true,
                admissionType: true,
                patientId: true,
                doctorId: true,
                patient: {
                    select: {
                        id: true,
                        patientId: true,
                        firstName: true,
                        lastName: true,
                        gender: true,
                        age: true,
                        phone: true,
                        bloodGroup: true,
                    }
                },
                doctor: {
                    select: {
                        id: true,
                        employeeCode: true,
                        firstName: true,
                        lastName: true,
                        specialization: true
                    }
                }
            },
            orderBy: {
                dischargeDate: 'desc'
            },
            take: 100
        });

        // Enrich with ward info using cached lookup if available
        let roomWardLookup = ipServerCache.getRoomWardLookup();
        if (!roomWardLookup) {
            const wards = await prisma.ward.findMany({
                include: {
                    rooms: {
                        select: {
                            id: true,
                            roomNumber: true,
                            roomType: true
                        }
                    }
                }
            });

            roomWardLookup = new Map();
            wards.forEach(ward => {
                ward.rooms.forEach(room => {
                    roomWardLookup!.set(room.roomNumber, {
                        id: ward.id,
                        wardName: ward.wardName,
                        wardType: ward.wardType
                    });
                });
            });

            ipServerCache.setRoomWardLookup(roomWardLookup);
        }

        const enrichedAdmissions = admissions.map(admission => {
            const ward = roomWardLookup!.get(admission.roomNumber);
            return {
                ...admission,
                ward: ward || null
            };
        });

        ipServerCache.setDischargedAdmissions(enrichedAdmissions);

        return NextResponse.json(enrichedAdmissions);
    } catch (error) {
        console.error('Error fetching discharged admissions:', error);
        return NextResponse.json({ error: 'Failed to fetch discharged admissions' }, { status: 500 });
    }
}

// Role-based authorization wrappers [C1, C2]
export const GET = withAuth(_hms_GET, '*');
