import { withAuth } from '@/lib/api-auth';
import { NextRequest, NextResponse } from 'next/server';
export const dynamic = 'force-dynamic';
import prisma from '@/lib/prisma';
import { normalizeStation } from '@/lib/constants/stations';
import { getVisitStatusMeta } from '@/lib/constants/status';

async function _hms_GET(request: NextRequest) {
    try {
        const { searchParams } = new URL(request.url);
        const query = (searchParams.get('q') || '').trim();

        if (!query || query.length < 2) {
            return NextResponse.json({
                success: true,
                data: []
            });
        }

        const now = new Date();
        const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 0, 0, 0, 0);
        const endOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 23, 59, 59, 999);

        // Search patients by ID, first name, last name, or phone (limit 8)
        const patients = await prisma.patient.findMany({
            where: {
                OR: [
                    { patientId: { contains: query } },
                    { firstName: { contains: query } },
                    { lastName: { contains: query } },
                    { phone: { contains: query } }
                ]
            },
            take: 8,
            select: {
                id: true,
                patientId: true,
                title: true,
                firstName: true,
                lastName: true,
                age: true,
                gender: true,
                phone: true,
                bloodGroup: true,
                opVisits: {
                    orderBy: { visitDate: 'desc' },
                    take: 1,
                    select: {
                        id: true,
                        visitDate: true,
                        status: true,
                        currentStation: true,
                        tokenNumber: true
                    }
                }
            }
        });

        const formatted = patients.map((p) => {
            const rawPhone = p.phone || '';
            let phoneMasked = rawPhone;
            if (rawPhone.length >= 8) {
                phoneMasked = `${rawPhone.slice(0, 2)}xxxxxx${rawPhone.slice(-2)}`;
            }

            const fullName = `${p.title ? p.title + ' ' : ''}${p.firstName} ${p.lastName || ''}`.trim();
            const latestVisit = p.opVisits[0] || null;

            let todayStatus = null;
            let lastVisitDate = null;

            if (latestVisit) {
                const vDate = new Date(latestVisit.visitDate);
                lastVisitDate = latestVisit.visitDate;
                const isToday = vDate >= startOfToday && vDate <= endOfToday;

                if (isToday) {
                    const stationMeta = normalizeStation(latestVisit.currentStation);
                    const statusMeta = getVisitStatusMeta(latestVisit.status, latestVisit.currentStation);
                    todayStatus = {
                        visitId: latestVisit.id,
                        status: latestVisit.status,
                        station: stationMeta.shortLabel,
                        tokenNumber: latestVisit.tokenNumber,
                        chipColor: statusMeta.chipColor
                    };
                }
            }

            return {
                id: p.id,
                patientId: p.patientId,
                name: fullName,
                age: p.age,
                gender: p.gender,
                bloodGroup: p.bloodGroup,
                phone: rawPhone,
                phoneMasked,
                lastVisitDate,
                todayStatus
            };
        });

        return NextResponse.json({
            success: true,
            data: formatted
        });
    } catch (error: any) {
        console.error('Error in global search:', error);
        return NextResponse.json({
            success: false,
            error: 'Failed to perform global search',
            details: error?.message || 'Database error'
        }, { status: 500 });
    }
}

// Role-based authorization wrappers [C1, C2]
export const GET = withAuth(_hms_GET, '*');
