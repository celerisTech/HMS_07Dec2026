import { withAuth } from '@/lib/api-auth';
import { NextRequest, NextResponse } from 'next/server';
export const dynamic = 'force-dynamic';
import prisma from '@/lib/prisma';

const analyticsCache = new Map<string, { data: any; ts: number }>();
const CACHE_TTL = 15000; // 15s in-memory cache per date

async function _hms_GET(request: NextRequest) {
    try {
        const { searchParams } = new URL(request.url);
        const dateParam = searchParams.get('date');
        const startDateParam = searchParams.get('startDate');
        const endDateParam = searchParams.get('endDate');

        const parseLocalDay = (val: string | null) => {
            if (!val) return null;
            const d = new Date(`${val}T00:00:00`);
            return isNaN(d.getTime()) ? null : d;
        };

        const rawStart = parseLocalDay(startDateParam) || parseLocalDay(dateParam) || new Date();
        rawStart.setHours(0, 0, 0, 0);

        const rawEnd = parseLocalDay(endDateParam) || new Date(rawStart);
        rawEnd.setHours(0, 0, 0, 0);

        const targetStart = rawStart <= rawEnd ? new Date(rawStart) : new Date(rawEnd);
        const endInclusive = rawStart <= rawEnd ? new Date(rawEnd) : new Date(rawStart);
        const targetEnd = new Date(endInclusive);
        targetEnd.setDate(targetEnd.getDate() + 1);

        const toDateStr = (d: Date) =>
            `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
        const startDateStr = toDateStr(targetStart);
        const endDateStr = toDateStr(endInclusive);
        const cacheKey = `${startDateStr}_${endDateStr}`;
        const cachedEntry = analyticsCache.get(cacheKey);
        if (cachedEntry && Date.now() - cachedEntry.ts < CACHE_TTL) {
            return NextResponse.json(cachedEntry.data);
        }

        const weekAgo = new Date(targetStart);
        weekAgo.setDate(weekAgo.getDate() - 7);
        const monthStart = new Date(targetStart.getFullYear(), targetStart.getMonth(), 1);

        const [
            dayBills,
            weekBills,
            monthBills,
            dayAdmissions,
            dayDischarges,
            totalActivePatients,
            wards,
            outstandingBills,
            doctorsWithPatients,
            dayOpVisits,
            dayAppointments,
            dayDiagnosticItems,
            dayPrescriptionItems,
            dayOpBillingItems,
        ] = await Promise.all([
            prisma.bill.findMany({
                where: { createdAt: { gte: targetStart, lt: targetEnd } },
                select: {
                    id: true,
                    billType: true,
                    totalAmount: true,
                    netAmount: true,
                    advancePaid: true,
                    balanceAmount: true,
                    paymentStatus: true,
                },
            }),
            prisma.bill.aggregate({
                where: { createdAt: { gte: weekAgo, lt: targetEnd } },
                _sum: { totalAmount: true },
            }),
            prisma.bill.aggregate({
                where: { createdAt: { gte: monthStart, lt: targetEnd } },
                _sum: { totalAmount: true },
            }),
            prisma.admission.count({
                where: { admissionDate: { gte: targetStart, lt: targetEnd } },
            }),
            prisma.admission.count({
                where: { status: 'discharged', dischargeDate: { gte: targetStart, lt: targetEnd } },
            }),
            prisma.patient.count(),
            prisma.ward.findMany({
                include: { rooms: { include: { beds: true } } },
            }),
            prisma.bill.aggregate({
                where: { paymentStatus: { in: ['pending', 'partial'] } },
                _sum: { balanceAmount: true },
            }),
            prisma.admission.groupBy({
                by: ['doctorId'],
                where: { doctorId: { not: null }, status: 'admitted' },
                _count: { id: true },
                orderBy: { _count: { id: 'desc' } },
                take: 5,
            }),
            prisma.oPVisit.findMany({
                where: { visitDate: { gte: targetStart, lt: targetEnd } },
                select: {
                    id: true,
                    visitType: true,
                    doctorId: true,
                },
            }).catch(() => []),
            Promise.all([
                prisma.$queryRawUnsafe<Array<{ id: string; status: string }>>(
                    `SELECT id, status FROM hospital_appointments WHERE DATE(appointmentDate) BETWEEN DATE(?) AND DATE(?)`,
                    startDateStr,
                    endDateStr
                ).catch(() => []),
                prisma.appointment.findMany({
                    where: { appointmentDate: { gte: targetStart, lt: targetEnd } },
                    select: { id: true, status: true },
                }).catch(() => []),
            ]).then(([hospitalAppts, legacyAppts]) => {
                const seen = new Set<string>();
                const merged: Array<{ id: string; status: string }> = [];
                for (const a of [...hospitalAppts, ...legacyAppts]) {
                    if (a?.id && !seen.has(a.id)) {
                        seen.add(a.id);
                        merged.push(a);
                    }
                }
                return merged;
            }),
            prisma.diagnosticOrderItem.findMany({
                where: { createdAt: { gte: targetStart, lt: targetEnd } },
                select: { id: true, scanType: true, bodyPart: true, cost: true, status: true },
            }).catch(() => []),
            prisma.oPPrescriptionItem.findMany({
                where: { createdAt: { gte: targetStart, lt: targetEnd } },
                select: { id: true, medicineName: true },
            }).catch(() => []),
            prisma.oPBillingItem.findMany({
                where: { createdAt: { gte: targetStart, lt: targetEnd } },
                select: { id: true, amount: true },
            }).catch(() => []),
        ]);

        // Bed occupancy
        const allBeds = wards.flatMap(ward => ward.rooms.flatMap(room => room.beds));
        const totalBeds = allBeds.length;
        const occupiedBeds = allBeds.filter(bed => bed.status === 'OCCUPIED').length;
        const availableBedsCount = allBeds.filter(bed => bed.status === 'AVAILABLE').length;
        const occupancyRate = totalBeds > 0 ? Math.round((occupiedBeds / totalBeds) * 100) : 0;

        const outstandingAmount = Number(outstandingBills._sum.balanceAmount || 0);

        // Top admitted doctors
        const doctorIds = doctorsWithPatients.map(doc => doc.doctorId!);
        const doctors = doctorIds.length > 0
            ? await prisma.employee.findMany({
                where: { id: { in: doctorIds } },
                select: { id: true, firstName: true, lastName: true, specialization: true },
            })
            : [];
        const topDoctors = doctorsWithPatients
            .map(doc => {
                const doctor = doctors.find(d => d.id === doc.doctorId);
                return doctor ? { ...doctor, patientCount: doc._count.id } : null;
            })
            .filter(Boolean);

        // Ward stats
        const wardStats = wards.map(ward => {
            const wardBeds = ward.rooms.flatMap(room => room.beds);
            const wardOccupied = wardBeds.filter(bed => bed.status === 'OCCUPIED').length;
            return {
                id: ward.id,
                name: ward.wardName,
                type: ward.wardType,
                totalBeds: wardBeds.length,
                occupiedBeds: wardOccupied,
                occupancyRate: wardBeds.length > 0 ? Math.round((wardOccupied / wardBeds.length) * 100) : 0,
            };
        });

        // KPIs for selected date
        const newPatients = dayOpVisits.filter(v => {
            const vt = String(v.visitType || 'NEW').toUpperCase();
            return vt === 'NEW' || vt === 'WALKIN' || vt === 'EMERGENCY';
        }).length;
        const returningPatients = dayOpVisits.length - newPatients;

        const opBillsList = dayBills.filter(b => b.billType === 'OP');
        const ipBillsList = dayBills.filter(b => b.billType === 'IP');

        const billsBilled = dayBills.reduce((s, b) => s + Number(b.totalAmount || 0), 0);
        const billsPaid = dayBills.reduce((s, b) => {
            if (b.paymentStatus === 'paid') return s + Number(b.netAmount || b.totalAmount || 0);
            return s + Number(b.advancePaid || 0);
        }, 0);
        const billsPending = dayBills.reduce((s, b) => s + Number(b.balanceAmount || 0), 0);

        const opItemsBilled = dayOpBillingItems.reduce((s, it) => s + Number(it.amount || 0), 0);
        const opItemsPaid = opItemsBilled;

        const totalIncome = Math.round(billsPaid + opItemsPaid);
        const totalBilled = Math.round(billsBilled + opItemsBilled);
        const totalPending = Math.round(billsPending);

        // Top 5 Consultants (OP visits on selected date)
        const consultantIdCounts = new Map<string, number>();
        dayOpVisits.forEach(v => {
            if (!v.doctorId) return;
            consultantIdCounts.set(v.doctorId, (consultantIdCounts.get(v.doctorId) || 0) + 1);
        });
        const topConsultantIds = Array.from(consultantIdCounts.keys());
        const consultantEmployees = topConsultantIds.length > 0
            ? await prisma.employee.findMany({
                where: { id: { in: topConsultantIds } },
                select: { id: true, firstName: true, lastName: true },
            })
            : [];
        const consultantEmpMap = new Map(
            consultantEmployees.map(e => [e.id, `Dr. ${e.firstName} ${e.lastName || ''}`.trim()])
        );
        const topConsultants = Array.from(consultantIdCounts.entries())
            .map(([id, count]) => ({ name: consultantEmpMap.get(id) || 'Consultant', count }))
            .sort((a, b) => b.count - a.count)
            .slice(0, 5);

        // Top 5 Tests (DiagnosticOrderItem on selected date)
        const testCounts = new Map<string, number>();
        dayDiagnosticItems.forEach(item => {
            const label = item.bodyPart && item.bodyPart !== 'N/A' && item.bodyPart !== 'General'
                ? item.bodyPart
                : item.scanType;
            if (!label) return;
            testCounts.set(label, (testCounts.get(label) || 0) + 1);
        });
        const topTests = Array.from(testCounts.entries())
            .map(([name, count]) => ({ name, count }))
            .sort((a, b) => b.count - a.count)
            .slice(0, 5);

        const labCatCounts = new Map<string, number>();
        dayDiagnosticItems.forEach(item => {
            const cat = (item.scanType || 'General Lab').trim();
            labCatCounts.set(cat, (labCatCounts.get(cat) || 0) + 1);
        });
        const labByCategory = Array.from(labCatCounts.entries())
            .map(([name, count]) => ({ name, count }))
            .sort((a, b) => b.count - a.count)
            .slice(0, 6);

        const labCompletedCount = dayDiagnosticItems.filter(i => String(i.status || '').toUpperCase() === 'COMPLETED').length;
        const labCancelledCount = dayDiagnosticItems.filter(i => String(i.status || '').toUpperCase() === 'CANCELLED').length;
        const labPendingCount = dayDiagnosticItems.filter(i => {
            const s = String(i.status || '').toUpperCase();
            return s !== 'COMPLETED' && s !== 'CANCELLED';
        }).length;

        // Top 5 Medicines (OPPrescriptionItem on selected date)
        const medCounts = new Map<string, number>();
        dayPrescriptionItems.forEach(item => {
            const name = (item.medicineName || '').trim();
            if (!name) return;
            medCounts.set(name, (medCounts.get(name) || 0) + 1);
        });
        const topMedicines = Array.from(medCounts.entries())
            .map(([name, count]) => ({ name, count }))
            .sort((a, b) => b.count - a.count)
            .slice(0, 5);

        // Appointments breakdown
        const apptStats = {
            scheduled: 0,
            checkedIn: 0,
            completed: 0,
            cancelled: 0,
        };
        dayAppointments.forEach(a => {
            const st = (a.status || '').toLowerCase();
            if (st === 'cancelled' || st === 'no_show') apptStats.cancelled++;
            else if (st === 'completed') apptStats.completed++;
            else if (st === 'checked_in' || st === 'with_doctor') apptStats.checkedIn++;
            else apptStats.scheduled++;
        });

        // Income by Type
        const opIncome = Math.round(
            opBillsList.reduce((s, b) => s + (b.paymentStatus === 'paid' ? Number(b.netAmount || b.totalAmount || 0) : Number(b.advancePaid || 0)), 0) +
            opItemsPaid
        );
        const ipIncome = Math.round(
            ipBillsList.reduce((s, b) => s + (b.paymentStatus === 'paid' ? Number(b.netAmount || b.totalAmount || 0) : Number(b.advancePaid || 0)), 0)
        );
        const labIncome = Math.round(
            dayDiagnosticItems
                .filter(i => i.status !== 'CANCELLED')
                .reduce((s, i) => s + Number(i.cost || 0), 0)
        );

        const responsePayload = {
            date: cacheKey,
            revenue: {
                today: totalBilled,
                week: Number(weekBills._sum.totalAmount || 0),
                month: Number(monthBills._sum.totalAmount || 0),
            },
            patientFlow: {
                activePatients: totalActivePatients,
                todayAdmissions: dayAdmissions,
                todayDischarges: dayDischarges,
            },
            occupancy: {
                totalBeds,
                occupiedBeds,
                availableBeds: availableBedsCount,
                occupancyRate,
            },
            financial: {
                outstandingAmount,
            },
            kpis: {
                newPatients,
                returningPatients,
                income: totalIncome,
                billedAmount: totalBilled,
                pendingAmount: totalPending,
            },
            topConsultants,
            topTests,
            topMedicines,
            appointmentStats: apptStats,
            ipStats: {
                admitted: dayAdmissions,
                discharged: dayDischarges,
                occupiedBeds,
                availableBeds: availableBedsCount,
            },
            incomeByType: {
                op: opIncome,
                ip: ipIncome,
                labs: labIncome,
            },
            billCounts: {
                opBills: opBillsList.length + (dayOpVisits.length > 0 && opBillsList.length === 0 ? dayOpVisits.length : 0),
                ipBills: ipBillsList.length,
                labOrders: dayDiagnosticItems.length,
                pending: dayBills.filter(b => b.paymentStatus === 'pending' || b.paymentStatus === 'partial').length,
                completed: dayDiagnosticItems.filter(i => i.status === 'COMPLETED').length,
                cancelled: apptStats.cancelled + dayDiagnosticItems.filter(i => i.status === 'CANCELLED').length,
            },
            labStats: {
                total: dayDiagnosticItems.length,
                pending: labPendingCount,
                completed: labCompletedCount,
                cancelled: labCancelledCount,
            },
            labByCategory,
            topDoctors,
            wardStats,
        };

        analyticsCache.set(cacheKey, { data: responsePayload, ts: Date.now() });

        return NextResponse.json(responsePayload);
    } catch (error: any) {
        console.error('Analytics error:', error);
        return NextResponse.json(
            { error: 'Failed to fetch analytics', details: error?.message },
            { status: 500 }
        );
    }
}

export const GET = withAuth(_hms_GET, '*');
