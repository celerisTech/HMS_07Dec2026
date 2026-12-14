import { withAuth } from '@/lib/api-auth';
import { NextRequest, NextResponse } from 'next/server';
export const dynamic = 'force-dynamic';
import { prisma } from '@/lib/prisma';
import { serverCache } from '@/lib/services/server-cache.service';
import { getServerHospitalTimezone } from '@/lib/services/hospital-time.service';
import { getHospitalDayRange } from '@/lib/utils/time';

async function _hms_GET(request: NextRequest) {
    try {
        const forceFresh = request.nextUrl.searchParams.get('fresh') === 'true';

        const hospitalTz = await getServerHospitalTimezone();
        const responsePayload = await serverCache.getOrSet(
            `dashboard:stats:${hospitalTz}`,
            async () => {
                const { start: today, nextDay: tomorrow } = getHospitalDayRange(new Date(), hospitalTz);

                const yesterday = new Date(Date.now() - 86400000);

                const [
                    todayPatientsCount,
                    activeDoctorsCount,
                    todayOPVisitsCount,
                    pendingOPBillsCount,
                    pendingIPBillsCount,
                    recentPatients,
                    recentOPVisits,
                    pendingConsultations,
                    emergencyCases,
                    activeDoctors
                ] = await Promise.all([
                    prisma.patient.count({
                        where: {
                            createdAt: {
                                gte: today,
                                lt: tomorrow
                            }
                        }
                    }),
                    prisma.employee.count({
                        where: {
                            employeeType: 'DOCTOR',
                            employmentStatus: 'ACTIVE'
                        }
                    }),
                    prisma.oPVisit.count({
                        where: {
                            visitDate: {
                                gte: today,
                                lt: tomorrow
                            }
                        }
                    }),
                    prisma.bill.count({
                        where: {
                            billType: 'OP',
                            paymentStatus: { in: ['pending', 'partial', 'PENDING', 'PARTIAL'] }
                        }
                    }),
                    prisma.bill.count({
                        where: {
                            billType: 'IP',
                            paymentStatus: { in: ['pending', 'partial', 'PENDING', 'PARTIAL'] }
                        }
                    }),
                    prisma.patient.findMany({
                        where: {
                            createdAt: {
                                gte: yesterday
                            }
                        },
                        orderBy: {
                            createdAt: 'desc'
                        },
                        take: 10,
                        select: {
                            firstName: true,
                            lastName: true,
                            createdAt: true
                        }
                    }),
                    prisma.oPVisit.findMany({
                        where: {
                            visitDate: {
                                gte: yesterday
                            }
                        },
                        orderBy: {
                            visitDate: 'desc'
                        },
                        take: 10,
                        select: {
                            visitDate: true,
                            patient: {
                                select: {
                                    firstName: true,
                                    lastName: true
                                }
                            }
                        }
                    }),
                    prisma.oPVisit.count({
                        where: {
                            visitDate: { gte: today, lt: tomorrow },
                            status: 'REGISTERED'
                        }
                    }),
                    prisma.oPVisit.count({
                        where: {
                            visitDate: { gte: today, lt: tomorrow },
                            visitType: 'EMERGENCY'
                        }
                    }),
                    prisma.employee.findMany({
                        where: {
                            employeeType: 'DOCTOR',
                            employmentStatus: 'ACTIVE',
                            availability: { some: {} }
                        },
                        take: 4,
                        select: {
                            firstName: true,
                            lastName: true,
                            specialization: true
                        }
                    })
                ]);

                const todayActivity = [
                    {
                        type: 'patients',
                        count: todayPatientsCount,
                        description: `new patient${todayPatientsCount !== 1 ? 's' : ''} registered`
                    },
                    {
                        type: 'consultations',
                        count: pendingConsultations,
                        description: 'pending OP consultations'
                    },
                    {
                        type: 'emergency',
                        count: emergencyCases,
                        description: `emergency case${emergencyCases !== 1 ? 's' : ''} admitted`
                    }
                ];

                const upcomingAppointments = activeDoctors
                    .slice(0, 4)
                    .map((doctor: { firstName: string; lastName: string; specialization: string | null }, index: number) => {
                        const doctorName = `Dr. ${doctor.firstName} ${doctor.lastName}`;
                        const baseHour = 10 + index;
                        const time = `${baseHour}:${index % 2 === 0 ? '00' : '30'} AM`;

                        return {
                            doctorName,
                            time,
                            specialty: doctor.specialization || 'General Medicine'
                        };
                    });

                const recentActivity: Array<{
                    type: string;
                    description: string;
                    timestamp: Date;
                }> = [];

                recentPatients.forEach((patient: { firstName: string; lastName: string; createdAt: Date }) => {
                    recentActivity.push({
                        type: 'patient',
                        description: `New patient ${patient.firstName} ${patient.lastName} registered`,
                        timestamp: patient.createdAt
                    });
                });

                recentOPVisits.forEach((visit: { patient: { firstName: string; lastName: string } | null; visitDate: Date }) => {
                    if (visit.patient) {
                        recentActivity.push({
                            type: 'visit',
                            description: `OP visit for ${visit.patient.firstName} ${visit.patient.lastName}`,
                            timestamp: visit.visitDate
                        });
                    }
                });

                recentActivity.sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());
                const topRecentActivity = recentActivity.slice(0, 5);

                return {
                    success: true,
                    data: {
                        todayPatients: todayPatientsCount,
                        doctorsOnDuty: activeDoctorsCount,
                        todayOPVisits: todayOPVisitsCount,
                        pendingBills: pendingOPBillsCount + pendingIPBillsCount,
                        todayActivity,
                        upcomingAppointments,
                        recentActivity: topRecentActivity
                    }
                };
            },
            { freshTtlMs: 20_000, staleTtlMs: 120_000, forceFresh }
        );

        return NextResponse.json(responsePayload);
    } catch (error: any) {
        console.error('Error fetching dashboard stats:', error);

        const errorMessage = error?.message || 'Failed to fetch dashboard statistics';
        const isPrismaError = error?.code?.startsWith('P') || error?.name?.includes('Prisma');

        return NextResponse.json(
            {
                success: false,
                error: isPrismaError
                    ? 'Database connection error. Please check your database configuration.'
                    : errorMessage
            },
            { status: 500 }
        );
    }
}

// Role-based authorization wrappers [C1, C2]
export const GET = withAuth(_hms_GET, '*');
