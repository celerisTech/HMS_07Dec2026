import { withAuth } from '@/lib/api-auth';
//app\api\dashboard\stats\route.ts
import { NextRequest, NextResponse } from 'next/server';
export const dynamic = 'force-dynamic';
import { prisma } from '@/lib/prisma';

let cachedStats: any = null;
let lastStatsTime = 0;
const STATS_TTL = 15000; // 15s in-memory cache

async function _hms_GET(request: NextRequest) {
    try {
        const forceFresh = request.nextUrl.searchParams.get('fresh') === 'true';
        if (!forceFresh && cachedStats && Date.now() - lastStatsTime < STATS_TTL) {
            return NextResponse.json(cachedStats);
        }
        // Get today's date range
        const today = new Date();
        today.setHours(0, 0, 0, 0);
        const tomorrow = new Date(today);
        tomorrow.setDate(tomorrow.getDate() + 1);

        // Get 24 hours ago for recent activity
        const yesterday = new Date();
        yesterday.setHours(yesterday.getHours() - 24);

        // Parallel queries for better performance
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
            // 1. Today's new patient registrations
            prisma.patient.count({
                where: {
                    createdAt: {
                        gte: today,
                        lt: tomorrow
                    }
                }
            }),

            // 2. Active doctors count
            prisma.employee.count({
                where: {
                    employeeType: 'DOCTOR',
                    employmentStatus: 'ACTIVE'
                }
            }),

            // 3. Today's OP visits
            prisma.oPVisit.count({
                where: {
                    visitDate: {
                        gte: today,
                        lt: tomorrow
                    }
                }
            }),

            // 4. Pending OP bills
            prisma.bill.count({
                where: {
                    billType: 'OP',
                    paymentStatus: {
                        not: 'paid'
                    }
                }
            }),

            // 5. Pending IP bills
            prisma.bill.count({
                where: {
                    billType: 'IP',
                    paymentStatus: {
                        not: 'paid'
                    }
                }
            }),

            // 6. Recent patients (last 24 hours) for activity feed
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

            // 7. Recent OP visits (last 24 hours)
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
                include: {
                    patient: {
                        select: {
                            firstName: true,
                            lastName: true
                        }
                    }
                }
            }),

            // 8. Pending consultations count (REGISTERED)
            prisma.oPVisit.count({
                where: {
                    visitDate: { gte: today, lt: tomorrow },
                    status: 'REGISTERED'
                }
            }),

            // 9. Emergency cases count
            prisma.oPVisit.count({
                where: {
                    visitDate: { gte: today, lt: tomorrow },
                    visitType: 'EMERGENCY'
                }
            }),

            // 10. Get active doctors
            prisma.employee.findMany({
                where: {
                    employeeType: 'DOCTOR',
                    employmentStatus: 'ACTIVE'
                },
                take: 5,
                select: {
                    firstName: true,
                    lastName: true,
                    specialization: true,
                    availability: true
                }
            })
        ]);

        // counts are now already fetched from DB

        // Build today's activity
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

        // Build upcoming appointments from doctor availability
        const upcomingAppointments = activeDoctors
            .filter((doctor: { availability: any[] }) => doctor.availability && doctor.availability.length > 0)
            .slice(0, 4)
            .map((doctor: { firstName: string; lastName: string; specialization: string | null }, index: number) => {
                const doctorName = `Dr. ${doctor.firstName} ${doctor.lastName}`;
                // Generate sample times (in real app, would come from actual appointment bookings)
                const baseHour = 10 + index;
                const time = `${baseHour}:${index % 2 === 0 ? '00' : '30'} AM`;

                return {
                    doctorName,
                    time,
                    specialty: doctor.specialization || 'General Medicine'
                };
            });

        // Build recent activity feed
        const recentActivity: Array<{
            type: string;
            description: string;
            timestamp: Date;
        }> = [];

        // Add recent patients to activity
        recentPatients.forEach((patient: { firstName: string; lastName: string; createdAt: Date }) => {
            recentActivity.push({
                type: 'patient',
                description: `New patient ${patient.firstName} ${patient.lastName} registered`,
                timestamp: patient.createdAt
            });
        });

        // Add recent OP visits to activity
        recentOPVisits.forEach((visit: { patient: { firstName: string; lastName: string } | null; visitDate: Date }) => {
            if (visit.patient) {
                recentActivity.push({
                    type: 'visit',
                    description: `OP visit for ${visit.patient.firstName} ${visit.patient.lastName}`,
                    timestamp: visit.visitDate
                });
            }
        });

        // Sort by timestamp and take top 5
        recentActivity.sort((a, b) => b.timestamp.getTime() - a.timestamp.getTime());
        const topRecentActivity = recentActivity.slice(0, 5);

        const responsePayload = {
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

        cachedStats = responsePayload;
        lastStatsTime = Date.now();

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
