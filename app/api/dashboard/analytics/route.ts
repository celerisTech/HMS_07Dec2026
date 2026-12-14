import { withAuth } from '@/lib/api-auth';
import { NextRequest, NextResponse } from 'next/server';
export const dynamic = 'force-dynamic';
import prisma from '@/lib/prisma';
import { serverCache } from '@/lib/services/server-cache.service';
import { getServerHospitalTimezone } from '@/lib/services/hospital-time.service';
import { getHospitalDateParts, getHospitalTodayYMD, parseHospitalDate } from '@/lib/utils/time';
import {
    computeAndStoreDailySummary,
    ensureDailySummaryTable,
    reconcileDailySummary,
} from '@/lib/services/summary-aggregator.service';

async function _hms_GET(request: NextRequest) {
    try {
        const { searchParams } = new URL(request.url);
        const dateParam = searchParams.get('date');
        const startDateParam = searchParams.get('startDate');
        const endDateParam = searchParams.get('endDate');
        const forceFresh = searchParams.get('fresh') === 'true';
        const reconcile = searchParams.get('reconcile') === 'true';

        const hospitalTz = await getServerHospitalTimezone();
        const rawStart = parseHospitalDate(startDateParam || dateParam || new Date(), hospitalTz) || parseHospitalDate(new Date(), hospitalTz)!;
        const rawEnd = parseHospitalDate(endDateParam, hospitalTz) || new Date(rawStart.getTime());

        const targetStart = rawStart <= rawEnd ? new Date(rawStart.getTime()) : new Date(rawEnd.getTime());
        const endInclusive = rawStart <= rawEnd ? new Date(rawEnd.getTime()) : new Date(rawStart.getTime());
        const targetEnd = new Date(endInclusive.getTime() + 86400000);

        const toDateStr = (d: Date) => {
            const p = getHospitalDateParts(d, hospitalTz);
            return `${p.year}-${String(p.month).padStart(2, '0')}-${String(p.day).padStart(2, '0')}`;
        };
        const startDateStr = toDateStr(targetStart);
        const endDateStr = toDateStr(endInclusive);
        const todayStr = getHospitalTodayYMD(hospitalTz);
        const cacheKey = `dashboard:analytics:${hospitalTz}:${startDateStr}_${endDateStr}`;

        if (reconcile && startDateStr === endDateStr) {
            const reconciliation = await reconcileDailySummary(startDateStr);
            serverCache.invalidatePrefix('dashboard:analytics:');
            return NextResponse.json({ success: true, reconciliation });
        }

        const responsePayload = await serverCache.getOrSet(cacheKey, async () => {
            const weekAgo = new Date(targetStart.getTime() - 7 * 86400000);
            const startParts = getHospitalDateParts(targetStart, hospitalTz);
            const monthStart = parseHospitalDate(`${startParts.year}-${String(startParts.month).padStart(2, '0')}-01`, hospitalTz) || targetStart;
            const isPastRange = endDateStr < todayStr;
            const expectedDays = Math.round((targetEnd.getTime() - targetStart.getTime()) / 86_400_000);

            // Check if pre-aggregated summary table covers a closed historical range
            let preAggregated: any = null;
            if (isPastRange && !forceFresh) {
                try {
                    await ensureDailySummaryTable();
                    if (expectedDays === 1) {
                        const existingRows = await prisma.$queryRaw<Array<any>>`
                            SELECT * FROM hms_daily_summary WHERE summary_date = ${startDateStr} LIMIT 1
                        `;
                        if (existingRows[0]) {
                            preAggregated = { ...existingRows[0], dayCount: 1 };
                        } else {
                            // Incremental compute + store for historical day so next queries are <5ms
                            const computed = await computeAndStoreDailySummary(startDateStr);
                            preAggregated = {
                                dayCount: 1,
                                op_visits_total: computed.opVisitsTotal,
                                op_visits_new: computed.opVisitsNew,
                                op_visits_returning: computed.opVisitsReturning,
                                ip_admissions: computed.ipAdmissions,
                                ip_discharges: computed.ipDischarges,
                                bills_op_count: computed.billsOpCount,
                                bills_ip_count: computed.billsIpCount,
                                bills_pending_count: computed.billsPendingCount,
                                billed_amount: computed.billedAmount,
                                paid_income: computed.paidIncome,
                                pending_amount: computed.pendingAmount,
                                op_income: computed.opIncome,
                                ip_income: computed.ipIncome,
                                lab_income: computed.labIncome,
                                lab_total: computed.labTotal,
                                lab_completed: computed.labCompleted,
                                lab_pending: computed.labPending,
                                lab_cancelled: computed.labCancelled,
                                appt_scheduled: computed.apptScheduled,
                                appt_checked_in: computed.apptCheckedIn,
                                appt_completed: computed.apptCompleted,
                                appt_cancelled: computed.apptCancelled,
                            };
                        }
                    } else if (expectedDays > 1 && expectedDays <= 366) {
                        const aggRows = await prisma.$queryRaw<Array<any>>`
                            SELECT
                                COUNT(*) AS dayCount,
                                COALESCE(SUM(op_visits_total), 0) AS op_visits_total,
                                COALESCE(SUM(op_visits_new), 0) AS op_visits_new,
                                COALESCE(SUM(op_visits_returning), 0) AS op_visits_returning,
                                COALESCE(SUM(ip_admissions), 0) AS ip_admissions,
                                COALESCE(SUM(ip_discharges), 0) AS ip_discharges,
                                COALESCE(SUM(bills_op_count), 0) AS bills_op_count,
                                COALESCE(SUM(bills_ip_count), 0) AS bills_ip_count,
                                COALESCE(SUM(bills_pending_count), 0) AS bills_pending_count,
                                COALESCE(SUM(billed_amount), 0) AS billed_amount,
                                COALESCE(SUM(paid_income), 0) AS paid_income,
                                COALESCE(SUM(pending_amount), 0) AS pending_amount,
                                COALESCE(SUM(op_income), 0) AS op_income,
                                COALESCE(SUM(ip_income), 0) AS ip_income,
                                COALESCE(SUM(lab_income), 0) AS lab_income,
                                COALESCE(SUM(lab_total), 0) AS lab_total,
                                COALESCE(SUM(lab_completed), 0) AS lab_completed,
                                COALESCE(SUM(lab_pending), 0) AS lab_pending,
                                COALESCE(SUM(lab_cancelled), 0) AS lab_cancelled,
                                COALESCE(SUM(appt_scheduled), 0) AS appt_scheduled,
                                COALESCE(SUM(appt_checked_in), 0) AS appt_checked_in,
                                COALESCE(SUM(appt_completed), 0) AS appt_completed,
                                COALESCE(SUM(appt_cancelled), 0) AS appt_cancelled
                            FROM hms_daily_summary
                            WHERE summary_date >= ${startDateStr} AND summary_date <= ${endDateStr}
                        `;
                        if (Number(aggRows[0]?.dayCount || 0) === expectedDays) {
                            preAggregated = aggRows[0];
                        }
                    }
                } catch {
                    preAggregated = null;
                }
            }

            // Always run lightweight SQL aggregates (no raw multi-thousand row hydration in Node.js)
            const [
                weekBills,
                monthBills,
                totalActivePatients,
                wards,
                outstandingBills,
                doctorsWithPatients,
                topConsultantRows,
                topTestRows,
                labCatRows,
                topMedRows,
                // Fallback live-range aggregates (skipped when preAggregated covers range)
                billSummaryRows,
                opVisitStats,
                opBillingAgg,
                labStatusRows,
                dayAdmissions,
                dayDischarges,
                apptGroupRows,
                activeOpVisitsCount,
                activeAdmissionsCount,
                allPendingBillsCount,
                allPendingLabCount,
                todayPatientFlowCount,
                dischargePendingAdmissions,
            ] = await Promise.all([
                prisma.bill.aggregate({
                    where: { createdAt: { gte: weekAgo, lt: targetEnd } },
                    _sum: { totalAmount: true },
                }),
                prisma.bill.aggregate({
                    where: { createdAt: { gte: monthStart, lt: targetEnd } },
                    _sum: { totalAmount: true },
                }),
                prisma.patient.count(),
                prisma.ward.findMany({
                    select: {
                        id: true,
                        wardName: true,
                        wardType: true,
                        rooms: {
                            select: {
                                beds: { select: { status: true } },
                            },
                        },
                    },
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
                prisma.$queryRaw<Array<{ doctorId: string; cnt: bigint | number }>>`
                    SELECT doctorId, COUNT(*) AS cnt
                    FROM op_visits
                    WHERE visitDate >= ${targetStart} AND visitDate < ${targetEnd} AND doctorId IS NOT NULL
                    GROUP BY doctorId
                    ORDER BY cnt DESC
                    LIMIT 5
                `.catch(() => []),
                prisma.$queryRaw<Array<{ name: string; cnt: bigint | number }>>`
                    SELECT COALESCE(NULLIF(NULLIF(bodyPart, 'N/A'), 'General'), scanType) AS name, COUNT(*) AS cnt
                    FROM diagnostic_order_items
                    WHERE createdAt >= ${targetStart} AND createdAt < ${targetEnd}
                    GROUP BY name
                    HAVING name IS NOT NULL AND name <> ''
                    ORDER BY cnt DESC
                    LIMIT 5
                `.catch(() => []),
                prisma.$queryRaw<Array<{ name: string; cnt: bigint | number }>>`
                    SELECT COALESCE(NULLIF(TRIM(scanType), ''), 'General Lab') AS name, COUNT(*) AS cnt
                    FROM diagnostic_order_items
                    WHERE createdAt >= ${targetStart} AND createdAt < ${targetEnd}
                    GROUP BY name
                    ORDER BY cnt DESC
                    LIMIT 6
                `.catch(() => []),
                prisma.$queryRaw<Array<{ name: string; cnt: bigint | number }>>`
                    SELECT TRIM(medicineName) AS name, COUNT(*) AS cnt
                    FROM op_prescription_items
                    WHERE createdAt >= ${targetStart} AND createdAt < ${targetEnd} AND medicineName IS NOT NULL AND TRIM(medicineName) <> ''
                    GROUP BY name
                    ORDER BY cnt DESC
                    LIMIT 5
                `.catch(() => []),

                // Live transactional aggregates (only when not served from hms_daily_summary)
                preAggregated
                    ? Promise.resolve([])
                    : prisma.$queryRaw<Array<any>>`
                        SELECT
                            billType,
                            paymentStatus,
                            COUNT(*) AS cnt,
                            COALESCE(SUM(totalAmount), 0) AS totalSum,
                            COALESCE(SUM(netAmount), 0) AS netSum,
                            COALESCE(SUM(advancePaid), 0) AS advSum,
                            COALESCE(SUM(balanceAmount), 0) AS balSum
                        FROM bills
                        WHERE createdAt >= ${targetStart} AND createdAt < ${targetEnd}
                        GROUP BY billType, paymentStatus
                    `.catch(() => []),
                preAggregated
                    ? Promise.resolve([])
                    : prisma.$queryRaw<Array<any>>`
                        SELECT
                            COUNT(*) AS totalVisits,
                            COALESCE(SUM(CASE WHEN UPPER(COALESCE(visitType, 'NEW')) IN ('NEW', 'WALKIN', 'EMERGENCY') THEN 1 ELSE 0 END), 0) AS newVisits
                        FROM op_visits
                        WHERE visitDate >= ${targetStart} AND visitDate < ${targetEnd}
                    `.catch(() => []),
                preAggregated
                    ? Promise.resolve({ _sum: { amount: 0 } })
                    : prisma.oPBillingItem.aggregate({
                        where: { createdAt: { gte: targetStart, lt: targetEnd } },
                        _sum: { amount: true },
                    }).catch(() => ({ _sum: { amount: 0 } })),
                preAggregated
                    ? Promise.resolve([])
                    : prisma.$queryRaw<Array<any>>`
                        SELECT
                            UPPER(COALESCE(status, 'PENDING')) AS st,
                            COUNT(*) AS cnt,
                            COALESCE(SUM(cost), 0) AS totalCost
                        FROM diagnostic_order_items
                        WHERE createdAt >= ${targetStart} AND createdAt < ${targetEnd}
                        GROUP BY UPPER(COALESCE(status, 'PENDING'))
                    `.catch(() => []),
                preAggregated
                    ? Promise.resolve(Number(preAggregated.ip_admissions || 0))
                    : prisma.admission.count({ where: { admissionDate: { gte: targetStart, lt: targetEnd } } }),
                preAggregated
                    ? Promise.resolve(Number(preAggregated.ip_discharges || 0))
                    : prisma.admission.count({ where: { status: 'discharged', dischargeDate: { gte: targetStart, lt: targetEnd } } }),
                preAggregated
                    ? Promise.resolve([])
                    : prisma.$queryRawUnsafe<Array<{ status: string; cnt: bigint | number }>>(
                        `SELECT status, COUNT(*) AS cnt FROM (
                            SELECT id, status FROM hospital_appointments WHERE appointmentDate >= DATE(?) AND appointmentDate < DATE_ADD(DATE(?), INTERVAL 1 DAY)
                            UNION
                            SELECT id, status FROM appointments WHERE appointmentDate >= ? AND appointmentDate < ?
                        ) merged_appts GROUP BY status`,
                        startDateStr,
                        endDateStr,
                        targetStart,
                        targetEnd
                    ).catch(() =>
                        prisma.$queryRaw<Array<{ status: string; cnt: bigint | number }>>`
                            SELECT status, COUNT(*) AS cnt FROM appointments
                            WHERE appointmentDate >= ${targetStart} AND appointmentDate < ${targetEnd}
                            GROUP BY status
                        `.catch(() => [])
                    ),
                prisma.oPVisit.count({
                    where: {
                        visitDate: { gte: targetStart, lt: targetEnd },
                        status: { notIn: ['COMPLETED', 'CANCELLED'] },
                        NOT: {
                            currentStation: 'BILLING',
                            status: 'REGISTERED',
                        },
                    },
                }).catch(() => 0),
                prisma.admission.count({
                    where: { status: { notIn: ['discharged', 'DISCHARGED', 'cancelled', 'CANCELLED'] } },
                }).catch(() => 0),
                prisma.bill.count({
                    where: { paymentStatus: { in: ['pending', 'partial', 'PENDING', 'PARTIAL'] } },
                }).catch(() => 0),
                prisma.diagnosticOrderItem.count({
                    where: {
                        status: { in: ['PENDING', 'BILLED', 'PAID', 'IN_PROGRESS'] },
                        order: {
                            status: { in: ['BILLED', 'PAID', 'COMPLETED', 'IN_PROGRESS', 'PENDING'] },
                        },
                    },
                }).catch(() => 0),
                prisma.oPVisit.count({
                    where: {
                        visitDate: { gte: targetStart, lt: targetEnd },
                        status: { notIn: ['CANCELLED'] },
                    },
                }).catch(() => 0),
                prisma.admission.findMany({
                    where: {
                        status: { notIn: ['discharged', 'DISCHARGED', 'cancelled', 'CANCELLED'] },
                        notes: { contains: '[DISCHARGE_PENDING:' },
                    },
                    select: {
                        id: true,
                        admissionDate: true,
                        roomNumber: true,
                        bedNumber: true,
                        diagnosis: true,
                        notes: true,
                        patient: {
                            select: {
                                id: true,
                                patientId: true,
                                firstName: true,
                                lastName: true,
                                age: true,
                                gender: true,
                            },
                        },
                        doctor: {
                            select: {
                                id: true,
                                firstName: true,
                                lastName: true,
                            },
                        },
                    },
                    orderBy: { updatedAt: 'desc' },
                    take: 50,
                }).catch(() => []),
            ]);

            // Bed occupancy (small master table)
            const allBeds = wards.flatMap(ward => ward.rooms.flatMap(room => room.beds));
            const totalBeds = allBeds.length;
            const occupiedBeds = allBeds.filter(bed => bed.status === 'OCCUPIED').length;
            const availableBedsCount = allBeds.filter(bed => bed.status === 'AVAILABLE').length;
            const occupancyRate = totalBeds > 0 ? Math.round((occupiedBeds / totalBeds) * 100) : 0;

            const outstandingAmount = Number(outstandingBills._sum.balanceAmount || 0);

            // Fetch employee metadata for top admitted doctors + top OP consultants in one lookup
            const admittedDocIds = doctorsWithPatients.map(d => d.doctorId!).filter(Boolean);
            const consultantIds = topConsultantRows.map(r => r.doctorId).filter(Boolean);
            const combinedDocIds = [...new Set([...admittedDocIds, ...consultantIds])];
            const employeeRows = combinedDocIds.length > 0
                ? await prisma.employee.findMany({
                    where: { id: { in: combinedDocIds } },
                    select: { id: true, firstName: true, lastName: true, specialization: true },
                })
                : [];
            const empMap = new Map(employeeRows.map(e => [e.id, e]));

            const topDoctors = doctorsWithPatients
                .map(doc => {
                    const doctor = empMap.get(doc.doctorId!);
                    return doctor ? { ...doctor, patientCount: doc._count.id } : null;
                })
                .filter(Boolean);

            const topConsultants = topConsultantRows.map(r => {
                const doc = empMap.get(r.doctorId);
                return {
                    name: doc ? `Dr. ${doc.firstName} ${doc.lastName || ''}`.trim() : 'Consultant',
                    count: Number(r.cnt || 0),
                };
            });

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

            // Compute metrics either from preAggregated summary or SQL aggregate rows
            let newPatients = 0;
            let returningPatients = 0;
            let opVisitsTotal = 0;
            let totalIncome = 0;
            let totalBilled = 0;
            let totalPending = 0;
            let opIncome = 0;
            let ipIncome = 0;
            let labIncome = 0;
            let opBillsCount = 0;
            let ipBillsCount = 0;
            let billsPendingCount = 0;
            let labTotal = 0;
            let labCompletedCount = 0;
            let labPendingCount = 0;
            let labCancelledCount = 0;
            const apptStats = { scheduled: 0, checkedIn: 0, completed: 0, cancelled: 0 };

            if (preAggregated) {
                opVisitsTotal = Number(preAggregated.op_visits_total || 0);
                newPatients = Number(preAggregated.op_visits_new || 0);
                returningPatients = Number(preAggregated.op_visits_returning || 0);
                totalIncome = Number(preAggregated.paid_income || 0);
                totalBilled = Number(preAggregated.billed_amount || 0);
                totalPending = Number(preAggregated.pending_amount || 0);
                opIncome = Number(preAggregated.op_income || 0);
                ipIncome = Number(preAggregated.ip_income || 0);
                labIncome = Number(preAggregated.lab_income || 0);
                opBillsCount = Number(preAggregated.bills_op_count || 0);
                ipBillsCount = Number(preAggregated.bills_ip_count || 0);
                billsPendingCount = Number(preAggregated.bills_pending_count || 0);
                labTotal = Number(preAggregated.lab_total || 0);
                labCompletedCount = Number(preAggregated.lab_completed || 0);
                labPendingCount = Number(preAggregated.lab_pending || 0);
                labCancelledCount = Number(preAggregated.lab_cancelled || 0);
                apptStats.scheduled = Number(preAggregated.appt_scheduled || 0);
                apptStats.checkedIn = Number(preAggregated.appt_checked_in || 0);
                apptStats.completed = Number(preAggregated.appt_completed || 0);
                apptStats.cancelled = Number(preAggregated.appt_cancelled || 0);
            } else {
                opVisitsTotal = Number(opVisitStats[0]?.totalVisits || 0);
                newPatients = Number(opVisitStats[0]?.newVisits || 0);
                returningPatients = Math.max(0, opVisitsTotal - newPatients);

                let billsBilled = 0;
                let billsPaid = 0;
                let billsPending = 0;
                let opBillsPaid = 0;
                let ipBillsPaid = 0;

                for (const r of billSummaryRows) {
                    const cnt = Number(r.cnt || 0);
                    const tot = Number(r.totalSum || 0);
                    const net = Number(r.netSum || 0);
                    const adv = Number(r.advSum || 0);
                    const bal = Number(r.balSum || 0);
                    const st = String(r.paymentStatus || '').toLowerCase();
                    const bt = String(r.billType || '').toUpperCase();

                    billsBilled += tot;
                    const paidRow = st === 'paid' ? (net || tot) : adv;
                    billsPaid += paidRow;
                    billsPending += bal;

                    if (bt === 'OP') {
                        opBillsCount += cnt;
                        opBillsPaid += paidRow;
                    } else if (bt === 'IP') {
                        ipBillsCount += cnt;
                        ipBillsPaid += paidRow;
                    }
                    if (st === 'pending' || st === 'partial') {
                        billsPendingCount += cnt;
                    }
                }

                const opItemsPaid = Number(opBillingAgg?._sum?.amount || 0);
                totalIncome = Math.round(billsPaid + opItemsPaid);
                totalBilled = Math.round(billsBilled + opItemsPaid);
                totalPending = Math.round(billsPending);
                opIncome = Math.round(opBillsPaid + opItemsPaid);
                ipIncome = Math.round(ipBillsPaid);

                let labCostSum = 0;
                for (const r of labStatusRows) {
                    const st = String(r.st || 'PENDING').toUpperCase();
                    const cnt = Number(r.cnt || 0);
                    labTotal += cnt;
                    if (st === 'COMPLETED') labCompletedCount += cnt;
                    else if (st === 'CANCELLED') labCancelledCount += cnt;
                    else labPendingCount += cnt;

                    if (st !== 'CANCELLED') {
                        labCostSum += Number(r.totalCost || 0);
                    }
                }
                labIncome = Math.round(labCostSum);

                for (const a of apptGroupRows) {
                    const st = String(a.status || '').toLowerCase();
                    const cnt = Number(a.cnt || 0);
                    if (st === 'cancelled' || st === 'no_show') apptStats.cancelled += cnt;
                    else if (st === 'completed') apptStats.completed += cnt;
                    else if (st === 'checked_in' || st === 'with_doctor') apptStats.checkedIn += cnt;
                    else apptStats.scheduled += cnt;
                }
            }

            const topTests = topTestRows.map(r => ({ name: r.name, count: Number(r.cnt || 0) }));
            const labByCategory = labCatRows.map(r => ({ name: r.name, count: Number(r.cnt || 0) }));
            const topMedicines = topMedRows.map(r => ({ name: r.name, count: Number(r.cnt || 0) }));

            return {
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
                    opBills: opBillsCount + (opVisitsTotal > 0 && opBillsCount === 0 ? opVisitsTotal : 0),
                    ipBills: ipBillsCount,
                    labOrders: labTotal,
                    pending: billsPendingCount,
                    completed: labCompletedCount,
                    cancelled: apptStats.cancelled + labCancelledCount,
                },
                labStats: {
                    total: labTotal,
                    pending: labPendingCount,
                    completed: labCompletedCount,
                    cancelled: labCancelledCount,
                },
                labByCategory,
                topDoctors,
                wardStats,
                sidebarCounts: {
                    manageOp: Number(activeOpVisitsCount || 0) + (apptStats.checkedIn + apptStats.scheduled),
                    inPatientServices: Number(activeAdmissionsCount || 0),
                    investigationBilling: Number(allPendingLabCount || 0),
                    ipBilling: Number(activeAdmissionsCount || 0),
                    cashier: Number(allPendingBillsCount || 0),
                    diagnostics: Number(allPendingLabCount || 0),
                    patientFlow: Number(todayPatientFlowCount || 0),
                },
                dischargePendingAdmissions,
            };
        }, { freshTtlMs: 4_000, staleTtlMs: 15_000, forceFresh });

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
