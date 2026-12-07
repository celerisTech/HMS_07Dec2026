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
            const cached = ipServerCache.getActiveAdmissions();
            if (cached) return NextResponse.json(cached);
        }

        const admissions = await prisma.admission.findMany({
            where: {
                status: 'admitted'
            },
            select: {
                id: true,
                admissionDate: true,
                expectedDischargeDate: true,
                roomNumber: true,
                bedNumber: true,
                status: true,
                diagnosis: true,
                chiefComplaint: true,
                admissionType: true,
                dischargeDate: true,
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
                admissionDate: 'desc'
            },
            take: 200
        });

        // Enrich with ward info using cached lookup if available
        let wardLookup = ipServerCache.getWardLookup();
        if (!wardLookup) {
            const wards = await prisma.ward.findMany({
                include: {
                    rooms: {
                        include: {
                            beds: true
                        }
                    }
                }
            });

            wardLookup = new Map();
            wards.forEach(ward => {
                ward.rooms.forEach(room => {
                    room.beds.forEach(bed => {
                        wardLookup!.set(`${room.roomNumber}-${bed.bedNumber}`, {
                            ward: { id: ward.id, wardName: ward.wardName, wardType: ward.wardType, dailyRoomCharge: ward.dailyRoomCharge },
                            room: { id: room.id, roomNumber: room.roomNumber, roomType: room.roomType },
                            bed: { id: bed.id, bedNumber: bed.bedNumber, status: bed.status }
                        });
                    });
                });
            });

            ipServerCache.setWardLookup(wardLookup);
        }

        const enrichedAdmissions = admissions.map(admission => {
            const lookup = wardLookup!.get(`${admission.roomNumber}-${admission.bedNumber}`) || {};
            return {
                ...admission,
                ward: lookup.ward || null,
                room: lookup.room || null,
                bed: lookup.bed || null
            };
        });

        ipServerCache.setActiveAdmissions(enrichedAdmissions);

        return NextResponse.json(enrichedAdmissions);
    } catch (error) {
        console.error('Error fetching active admissions:', error);
        return NextResponse.json({ error: 'Failed to fetch active admissions' }, { status: 500 });
    }
}

// Role-based authorization wrappers [C1, C2]
export const GET = withAuth(_hms_GET, '*');
