import { withAuth, AuthenticatedRequest } from '@/lib/api-auth';
import { NextRequest, NextResponse } from 'next/server';
export const dynamic = 'force-dynamic';
import { prisma } from '@/lib/prisma';
// session handled by withAuth

async function _hms_GET(request: NextRequest) {
    try {
        const session = (request as AuthenticatedRequest).user;
        if (!session) {
            return NextResponse.json(
                { success: false, error: 'Unauthorized' },
                { status: 401 }
            );
        }

        const searchParams = request.nextUrl.searchParams;
        const startDateParam = searchParams.get('startDate');
        const endDateParam = searchParams.get('endDate');
        const doctorIdParam = searchParams.get('doctorId');

        // Determine date range (default to current month)
        const now = new Date();
        const start = startDateParam ? new Date(startDateParam) : new Date(now.getFullYear(), now.getMonth(), 1);
        const end = endDateParam ? new Date(endDateParam) : new Date(now.getFullYear(), now.getMonth() + 1, 0, 23, 59, 59, 999);

        // Ensure end date includes the full day if manual input didn't specify time
        if (endDateParam && !endDateParam.includes('T')) {
            end.setHours(23, 59, 59, 999);
        }

        // Determine doctor filter
        let filterUserId = doctorIdParam;

        // If logged in as DOCTOR, force filter to their own ID
        if (session.role === 'DOCTOR') {
            filterUserId = session.id;
        }

        // Build Where Clause
        let whereClause = `WHERE obi.createdAt >= ? AND obi.createdAt <= ?`;
        const queryParams: any[] = [start, end];

        if (filterUserId && filterUserId !== 'all') {
            whereClause += ` AND ov.doctorId = ?`;
            queryParams.push(filterUserId);
        } else {
            // Only include items where doctor is assigned
            whereClause += ` AND ov.doctorId IS NOT NULL`;
        }

        // Fetch aggregated data
        const billingData = await prisma.$queryRawUnsafe<any[]>(`
            SELECT 
                ov.doctorId as userId,
                e.firstName,
                e.lastName,
                obi.description,
                obi.paymentMode,
                SUM(obi.amount) as totalAmount
            FROM op_billing_items obi
            INNER JOIN op_visits ov ON obi.opVisitId = ov.id
            LEFT JOIN employees e ON ov.doctorId = e.id
            ${whereClause}
            GROUP BY ov.doctorId, obi.description, obi.paymentMode
        `, ...queryParams);

        // Process data into report format
        const doctorsMap = new Map<string, any>();

        billingData.forEach((row: any) => {
            const doctorId = row.userId;
            const doctorName = row.firstName ? `Dr. ${row.firstName} ${row.lastName}` : (row.username || 'Unknown Doctor');

            if (!doctorsMap.has(doctorId)) {
                doctorsMap.set(doctorId, {
                    userId: doctorId,
                    doctorName,
                    consultationCash: 0,
                    consultationDigital: 0,
                    medicineCash: 0,
                    medicineDigital: 0,
                    othersCash: 0,
                    othersDigital: 0,
                    doctorOwesHospital: 0,
                    hospitalOwesDoctor: 0,
                    netAmount: 0 // Positive = Hospital pays Doctor; Negative = Doctor pays Hospital
                });
            }

            const doctorStats = doctorsMap.get(doctorId);
            const amount = parseFloat(row.totalAmount); // Ensure number
            const mode = row.paymentMode; // CASH, UPI, CARD, etc.
            const desc = row.description.toLowerCase();
            const isDigital = mode !== 'CASH';

            // Categorize
            if (desc.includes('consultation')) {
                if (isDigital) doctorStats.consultationDigital += amount;
                else doctorStats.consultationCash += amount;
            } else if (desc.includes('medicine') || desc.includes('medication')) {
                if (isDigital) doctorStats.medicineDigital += amount;
                else doctorStats.medicineCash += amount;
            } else {
                if (isDigital) doctorStats.othersDigital += amount;
                else doctorStats.othersCash += amount;
            }
        });

        // Calculate final reconciliation amounts per doctor
        const report = Array.from(doctorsMap.values()).map(doc => {
            // Logic:
            // Doctor Owes Hospital = Medicine Cash + Others Cash + Consultation Cash (if hospital collects it)
            // Wait, usually:
            // - Consultation: Doctor's income.
            // - Medicine/Others: Hospital's income.

            // Scenario 1: Hospital collects EVERYTHING via reception.
            // Then Hospital owes Doctor their Share of Consultation.
            // But here the "Reconciliation" often implies "Doctor collected Cash sitting in their cabin".
            // Let's assume standard small clinic flow:
            // - Doctor collects Cash Consultation in cabin -> Doctor Keeps it.
            // - Reception collects Registration/Medicine/etc.

            // BUT, the user requirement said:
            // "Doctor owes Hospital (Medicine Cash + Others Cash)"
            // "Hospital owes Doctor (Consultation Digital)"

            // This implies:
            // 1. Medicine/Others Cash was collected by DOCTOR? (Or just simply that these categories belong to hospital).
            //    If Doctor collected Medicine Cash, he owes it to hospital.
            //    This implies the "Cash" entries in this table are money CURRENTLY WITH THE DOCTOR.
            //    So "Medicine Cash" + "Others Cash" = Money with Doctor that belongs to Hospital.

            // 2. "Consultation Digital"
            //    Digital payments go to Hospital Bank Account initially.
            //    This money belongs to Doctor (Consultation Fee).
            //    So Hospital owes this to Doctor.

            // What about "Consultation Cash"?
            // If Doctor collected it (Cash), and it belongs to Doctor -> No debt. He keeps his own money.

            // What about "Medicine Digital"?
            // Hospital got it (Digital). It belongs to Hospital. -> No debt.

            doc.doctorOwesHospital = doc.medicineCash + doc.othersCash;
            doc.hospitalOwesDoctor = doc.consultationDigital;
            doc.netAmount = doc.hospitalOwesDoctor - doc.doctorOwesHospital;

            return doc;
        });

        return NextResponse.json({
            success: true,
            data: report,
            period: { start, end }
        });

    } catch (error: any) {
        console.error('Reconciliation Error:', error);
        return NextResponse.json(
            { success: false, error: 'Failed to generate report' },
            { status: 500 }
        );
    }
}

// Role-based authorization wrappers [C1, C2]
export const GET = withAuth(_hms_GET, '*');
