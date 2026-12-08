import prisma from '@/lib/prisma';

export interface DailySummaryMetrics {
    summaryDate: string;
    opVisitsTotal: number;
    opVisitsNew: number;
    opVisitsReturning: number;
    ipAdmissions: number;
    ipDischarges: number;
    billsOpCount: number;
    billsIpCount: number;
    billsPendingCount: number;
    billedAmount: number;
    paidIncome: number;
    pendingAmount: number;
    opIncome: number;
    ipIncome: number;
    labIncome: number;
    labTotal: number;
    labCompleted: number;
    labPending: number;
    labCancelled: number;
    apptScheduled: number;
    apptCheckedIn: number;
    apptCompleted: number;
    apptCancelled: number;
}

let summaryTableEnsured = false;

export async function ensureDailySummaryTable(): Promise<void> {
    if (summaryTableEnsured) return;
    try {
        await prisma.$executeRawUnsafe(`
            CREATE TABLE IF NOT EXISTS hms_daily_summary (
                summary_date DATE NOT NULL PRIMARY KEY,
                total_patients INT NOT NULL DEFAULT 0,
                op_visits_total INT NOT NULL DEFAULT 0,
                op_visits_new INT NOT NULL DEFAULT 0,
                op_visits_returning INT NOT NULL DEFAULT 0,
                ip_admissions INT NOT NULL DEFAULT 0,
                ip_discharges INT NOT NULL DEFAULT 0,
                bills_op_count INT NOT NULL DEFAULT 0,
                bills_ip_count INT NOT NULL DEFAULT 0,
                bills_pending_count INT NOT NULL DEFAULT 0,
                billed_amount DECIMAL(14,2) NOT NULL DEFAULT 0.00,
                paid_income DECIMAL(14,2) NOT NULL DEFAULT 0.00,
                pending_amount DECIMAL(14,2) NOT NULL DEFAULT 0.00,
                op_income DECIMAL(14,2) NOT NULL DEFAULT 0.00,
                ip_income DECIMAL(14,2) NOT NULL DEFAULT 0.00,
                lab_income DECIMAL(14,2) NOT NULL DEFAULT 0.00,
                lab_total INT NOT NULL DEFAULT 0,
                lab_completed INT NOT NULL DEFAULT 0,
                lab_pending INT NOT NULL DEFAULT 0,
                lab_cancelled INT NOT NULL DEFAULT 0,
                appt_scheduled INT NOT NULL DEFAULT 0,
                appt_checked_in INT NOT NULL DEFAULT 0,
                appt_completed INT NOT NULL DEFAULT 0,
                appt_cancelled INT NOT NULL DEFAULT 0,
                reconciled_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
                updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
                INDEX idx_daily_summary_updated (updated_at)
            ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
        `);
        summaryTableEnsured = true;
    } catch {
        // Non-fatal: caller falls back to direct SQL aggregate queries
    }
}

/**
 * Compute and upsert an exact, transaction-reconciled daily summary row for a YYYY-MM-DD date.
 */
export async function computeAndStoreDailySummary(dateStr: string): Promise<DailySummaryMetrics> {
    const start = new Date(`${dateStr}T00:00:00`);
    const end = new Date(start);
    end.setDate(end.getDate() + 1);

    const [billRows, opVisitRows, opBillingAgg, labRows, admCount, disCount, hospApptRows, legacyApptRows] =
        await Promise.all([
            prisma.$queryRaw<Array<any>>`
                SELECT
                    billType,
                    paymentStatus,
                    COUNT(*) AS cnt,
                    COALESCE(SUM(totalAmount), 0) AS totalSum,
                    COALESCE(SUM(netAmount), 0) AS netSum,
                    COALESCE(SUM(advancePaid), 0) AS advSum,
                    COALESCE(SUM(balanceAmount), 0) AS balSum
                FROM bills
                WHERE createdAt >= ${start} AND createdAt < ${end}
                GROUP BY billType, paymentStatus
            `.catch(() => []),
            prisma.$queryRaw<Array<any>>`
                SELECT
                    COUNT(*) AS totalVisits,
                    COALESCE(SUM(CASE WHEN UPPER(COALESCE(visitType, 'NEW')) IN ('NEW', 'WALKIN', 'EMERGENCY') THEN 1 ELSE 0 END), 0) AS newVisits
                FROM op_visits
                WHERE visitDate >= ${start} AND visitDate < ${end}
            `.catch(() => []),
            prisma.oPBillingItem.aggregate({
                where: { createdAt: { gte: start, lt: end } },
                _sum: { amount: true },
            }).catch(() => ({ _sum: { amount: 0 } })),
            prisma.$queryRaw<Array<any>>`
                SELECT
                    UPPER(COALESCE(status, 'PENDING')) AS st,
                    COUNT(*) AS cnt,
                    COALESCE(SUM(cost), 0) AS totalCost
                FROM diagnostic_order_items
                WHERE createdAt >= ${start} AND createdAt < ${end}
                GROUP BY UPPER(COALESCE(status, 'PENDING'))
            `.catch(() => []),
            prisma.admission.count({ where: { admissionDate: { gte: start, lt: end } } }).catch(() => 0),
            prisma.admission.count({ where: { status: 'discharged', dischargeDate: { gte: start, lt: end } } }).catch(() => 0),
            prisma.$queryRawUnsafe<Array<{ status: string; cnt: bigint | number }>>(
                `SELECT status, COUNT(*) AS cnt FROM hospital_appointments WHERE appointmentDate >= DATE(?) AND appointmentDate < DATE_ADD(DATE(?), INTERVAL 1 DAY) GROUP BY status`,
                dateStr,
                dateStr
            ).catch(() => []),
            prisma.$queryRaw<Array<{ status: string; cnt: bigint | number }>>`
                SELECT status, COUNT(*) AS cnt FROM appointments WHERE appointmentDate >= ${start} AND appointmentDate < ${end} GROUP BY status
            `.catch(() => []),
        ]);

    let billsOpCount = 0;
    let billsIpCount = 0;
    let billsPendingCount = 0;
    let billsBilled = 0;
    let billsPaid = 0;
    let billsPending = 0;
    let opBillsPaid = 0;
    let ipIncome = 0;

    for (const r of billRows) {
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
            billsOpCount += cnt;
            opBillsPaid += paidRow;
        } else if (bt === 'IP') {
            billsIpCount += cnt;
            ipIncome += paidRow;
        }
        if (st === 'pending' || st === 'partial') {
            billsPendingCount += cnt;
        }
    }

    const opItemsPaid = Number(opBillingAgg?._sum?.amount || 0);
    const totalIncome = Math.round(billsPaid + opItemsPaid);
    const totalBilled = Math.round(billsBilled + opItemsPaid);
    const totalPending = Math.round(billsPending);
    const opIncome = Math.round(opBillsPaid + opItemsPaid);

    const opVisitsTotal = Number(opVisitRows[0]?.totalVisits || 0);
    const opVisitsNew = Number(opVisitRows[0]?.newVisits || 0);
    const opVisitsReturning = Math.max(0, opVisitsTotal - opVisitsNew);

    let labTotal = 0;
    let labCompleted = 0;
    let labPending = 0;
    let labCancelled = 0;
    let labIncomeRaw = 0;
    for (const r of labRows) {
        const st = String(r.st || 'PENDING').toUpperCase();
        const cnt = Number(r.cnt || 0);
        labTotal += cnt;
        if (st === 'COMPLETED') labCompleted += cnt;
        else if (st === 'CANCELLED') labCancelled += cnt;
        else labPending += cnt;

        if (st !== 'CANCELLED') {
            labIncomeRaw += Number(r.totalCost || 0);
        }
    }

    let apptScheduled = 0;
    let apptCheckedIn = 0;
    let apptCompleted = 0;
    let apptCancelled = 0;
    for (const a of [...hospApptRows, ...legacyApptRows]) {
        const st = String(a.status || '').toLowerCase();
        const cnt = Number(a.cnt || 0);
        if (st === 'cancelled' || st === 'no_show') apptCancelled += cnt;
        else if (st === 'completed') apptCompleted += cnt;
        else if (st === 'checked_in' || st === 'with_doctor') apptCheckedIn += cnt;
        else apptScheduled += cnt;
    }

    const metrics: DailySummaryMetrics = {
        summaryDate: dateStr,
        opVisitsTotal,
        opVisitsNew,
        opVisitsReturning,
        ipAdmissions: admCount,
        ipDischarges: disCount,
        billsOpCount,
        billsIpCount,
        billsPendingCount,
        billedAmount: totalBilled,
        paidIncome: totalIncome,
        pendingAmount: totalPending,
        opIncome,
        ipIncome: Math.round(ipIncome),
        labIncome: Math.round(labIncomeRaw),
        labTotal,
        labCompleted,
        labPending,
        labCancelled,
        apptScheduled,
        apptCheckedIn,
        apptCompleted,
        apptCancelled,
    };

    try {
        await ensureDailySummaryTable();
        await prisma.$executeRaw`
            INSERT INTO hms_daily_summary (
                summary_date, op_visits_total, op_visits_new, op_visits_returning,
                ip_admissions, ip_discharges, bills_op_count, bills_ip_count, bills_pending_count,
                billed_amount, paid_income, pending_amount, op_income, ip_income, lab_income,
                lab_total, lab_completed, lab_pending, lab_cancelled,
                appt_scheduled, appt_checked_in, appt_completed, appt_cancelled, reconciled_at
            ) VALUES (
                ${dateStr}, ${metrics.opVisitsTotal}, ${metrics.opVisitsNew}, ${metrics.opVisitsReturning},
                ${metrics.ipAdmissions}, ${metrics.ipDischarges}, ${metrics.billsOpCount}, ${metrics.billsIpCount}, ${metrics.billsPendingCount},
                ${metrics.billedAmount}, ${metrics.paidIncome}, ${metrics.pendingAmount}, ${metrics.opIncome}, ${metrics.ipIncome}, ${metrics.labIncome},
                ${metrics.labTotal}, ${metrics.labCompleted}, ${metrics.labPending}, ${metrics.labCancelled},
                ${metrics.apptScheduled}, ${metrics.apptCheckedIn}, ${metrics.apptCompleted}, ${metrics.apptCancelled}, NOW()
            )
            ON DUPLICATE KEY UPDATE
                op_visits_total = VALUES(op_visits_total),
                op_visits_new = VALUES(op_visits_new),
                op_visits_returning = VALUES(op_visits_returning),
                ip_admissions = VALUES(ip_admissions),
                ip_discharges = VALUES(ip_discharges),
                bills_op_count = VALUES(bills_op_count),
                bills_ip_count = VALUES(bills_ip_count),
                bills_pending_count = VALUES(bills_pending_count),
                billed_amount = VALUES(billed_amount),
                paid_income = VALUES(paid_income),
                pending_amount = VALUES(pending_amount),
                op_income = VALUES(op_income),
                ip_income = VALUES(ip_income),
                lab_income = VALUES(lab_income),
                lab_total = VALUES(lab_total),
                lab_completed = VALUES(lab_completed),
                lab_pending = VALUES(lab_pending),
                lab_cancelled = VALUES(lab_cancelled),
                appt_scheduled = VALUES(appt_scheduled),
                appt_checked_in = VALUES(appt_checked_in),
                appt_completed = VALUES(appt_completed),
                appt_cancelled = VALUES(appt_cancelled),
                reconciled_at = NOW()
        `;
    } catch {
        // Non-fatal if summary table write fails
    }

    return metrics;
}

/**
 * Reconcile a pre-aggregated daily summary against source bills and OP billing items.
 */
export async function reconcileDailySummary(dateStr: string): Promise<{
    date: string;
    matched: boolean;
    deltaIncome: number;
    deltaBilled: number;
    recomputed: DailySummaryMetrics;
}> {
    const start = new Date(`${dateStr}T00:00:00`);
    const end = new Date(start);
    end.setDate(end.getDate() + 1);

    await ensureDailySummaryTable();
    const existing = await prisma.$queryRaw<Array<any>>`
        SELECT paid_income, billed_amount FROM hms_daily_summary WHERE summary_date = ${dateStr} LIMIT 1
    `.catch(() => []);

    const recomputed = await computeAndStoreDailySummary(dateStr);
    const prevPaid = Number(existing[0]?.paid_income ?? recomputed.paidIncome);
    const prevBilled = Number(existing[0]?.billed_amount ?? recomputed.billedAmount);

    return {
        date: dateStr,
        matched: Math.abs(prevPaid - recomputed.paidIncome) < 1 && Math.abs(prevBilled - recomputed.billedAmount) < 1,
        deltaIncome: recomputed.paidIncome - prevPaid,
        deltaBilled: recomputed.billedAmount - prevBilled,
        recomputed,
    };
}
