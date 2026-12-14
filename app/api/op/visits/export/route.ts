import { withAuth } from '@/lib/api-auth';
import { NextRequest, NextResponse } from 'next/server';
export const dynamic = 'force-dynamic';
import { prisma } from '@/lib/prisma';
import { format } from 'date-fns';
import { getServerHospitalTimezone } from '@/lib/services/hospital-time.service';
import { getHospitalDayRange } from '@/lib/utils/time';

const BATCH_SIZE = 2000;
const MAX_XLSX_ROWS = 25000;

function escapeCsvCell(val: unknown): string {
    const str = String(val ?? '');
    if (str.includes(',') || str.includes('"') || str.includes('\n') || str.includes('\r')) {
        return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
}

function mapVisitRow(visit: any) {
    return {
        'Visit Date': format(new Date(visit.visitDate), 'dd/MM/yyyy'),
        'Token No.': visit.tokenNumber,
        'Patient ID': visit.patient?.patientId || '',
        'Patient Name': `${visit.patient?.firstName || ''} ${visit.patient?.lastName || ''}`.trim(),
        'Age': visit.patient?.age || '',
        'Gender': visit.patient?.gender || '',
        'Phone': visit.patient?.phone || '',
        'Doctor': visit.doctor ? `Dr. ${visit.doctor.firstName} ${visit.doctor.lastName || ''}`.trim() : '',
        'Specialization': visit.doctor?.specialization || '',
        'Visit Type': visit.visitType || 'NEW',
        'Status': visit.status,
        'Weight (kg)': visit.weight || '',
        'Height (cm)': visit.height || '',
        'Blood Pressure': visit.bloodPressure || '',
        'SpO2 (%)': visit.saturation || '',
        'Temperature': visit.temperature || '',
        'Pulse Rate': visit.pulseRate || '',
        'Chief Complaint': visit.chiefComplaint || '',
        'Notes': visit.notes || '',
    };
}

async function _hms_GET(request: NextRequest) {
    try {
        const searchParams = request.nextUrl.searchParams;
        const startDate = searchParams.get('startDate');
        const endDate = searchParams.get('endDate');
        const date = searchParams.get('date');
        const status = searchParams.get('status');
        const search = searchParams.get('search')?.trim();
        const exportFormat = (searchParams.get('format') || 'xlsx').toLowerCase();

        const where: any = {};

        if (startDate && endDate) {
            const hospitalTz = await getServerHospitalTimezone();
            const start = getHospitalDayRange(startDate, hospitalTz).start;
            const end = getHospitalDayRange(endDate, hospitalTz).end;
            where.visitDate = { gte: start, lte: end };
        } else if (date) {
            const hospitalTz = await getServerHospitalTimezone();
            const { start: dateObj, nextDay } = getHospitalDayRange(date, hospitalTz);
            where.visitDate = { gte: dateObj, lt: nextDay };
        }

        if (status) {
            where.status = status;
        }

        if (search) {
            const isDigits = /^\d+$/.test(search);
            if (isDigits && search.length <= 4) {
                where.tokenNumber = parseInt(search, 10);
            } else if (isDigits && search.length >= 5) {
                where.patient = { phone: { startsWith: search } };
            } else {
                where.patient = {
                    OR: [
                        { patientId: { startsWith: search } },
                        { firstName: { startsWith: search } },
                        { lastName: { startsWith: search } },
                    ],
                };
            }
        }

        let baseFilename = 'OP_Visits_Report';
        if (startDate && endDate) baseFilename += `_${startDate}_to_${endDate}`;
        else if (date) baseFilename += `_${date}`;
        else baseFilename += `_${format(new Date(), 'yyyy-MM-dd')}`;

        const selectFields = {
            id: true,
            visitDate: true,
            tokenNumber: true,
            visitType: true,
            status: true,
            weight: true,
            height: true,
            bloodPressure: true,
            saturation: true,
            temperature: true,
            pulseRate: true,
            chiefComplaint: true,
            notes: true,
            patient: {
                select: {
                    id: true,
                    patientId: true,
                    firstName: true,
                    lastName: true,
                    age: true,
                    gender: true,
                    phone: true,
                },
            },
            doctor: {
                select: {
                    id: true,
                    firstName: true,
                    lastName: true,
                    specialization: true,
                },
            },
        };

        // Streaming CSV mode handles arbitrarily large 10M-scale exports in O(1) memory via cursor batching
        if (exportFormat === 'csv') {
            const encoder = new TextEncoder();
            const headers = [
                'Visit Date', 'Token No.', 'Patient ID', 'Patient Name', 'Age', 'Gender', 'Phone',
                'Doctor', 'Specialization', 'Visit Type', 'Status', 'Weight (kg)', 'Height (cm)',
                'Blood Pressure', 'SpO2 (%)', 'Temperature', 'Pulse Rate', 'Chief Complaint', 'Notes'
            ];

            const stream = new ReadableStream({
                async start(controller) {
                    try {
                        controller.enqueue(encoder.encode(headers.map(escapeCsvCell).join(',') + '\n'));
                        let cursorId: string | undefined = undefined;
                        while (true) {
                            const batch: any[] = await prisma.oPVisit.findMany({
                                where,
                                ...(cursorId ? { cursor: { id: cursorId }, skip: 1 } : {}),
                                take: BATCH_SIZE,
                                orderBy: [{ visitDate: 'desc' }, { id: 'asc' }],
                                select: selectFields,
                            });
                            if (batch.length === 0) break;

                            const chunkLines = batch.map(v => {
                                const row = mapVisitRow(v);
                                return headers.map(h => escapeCsvCell((row as any)[h])).join(',');
                            }).join('\n') + '\n';
                            controller.enqueue(encoder.encode(chunkLines));

                            if (batch.length < BATCH_SIZE) break;
                            cursorId = batch[batch.length - 1].id;
                        }
                        controller.close();
                    } catch (err) {
                        controller.error(err);
                    }
                }
            });

            return new NextResponse(stream, {
                headers: {
                    'Content-Type': 'text/csv; charset=utf-8',
                    'Content-Disposition': `attachment; filename="${baseFilename}.csv"`,
                },
            });
        }

        // Chunked keyset-cursor fetch for XLSX export (memory-bounded at MAX_XLSX_ROWS)
        const excelData: any[] = [];
        let cursorId: string | undefined = undefined;
        let truncated = false;

        while (excelData.length < MAX_XLSX_ROWS) {
            const batch: any[] = await prisma.oPVisit.findMany({
                where,
                ...(cursorId ? { cursor: { id: cursorId }, skip: 1 } : {}),
                take: Math.min(BATCH_SIZE, MAX_XLSX_ROWS - excelData.length),
                orderBy: [{ visitDate: 'desc' }, { id: 'asc' }],
                select: selectFields,
            });
            if (batch.length === 0) break;
            for (const visit of batch) {
                excelData.push(mapVisitRow(visit));
            }
            if (batch.length < BATCH_SIZE) break;
            cursorId = batch[batch.length - 1].id;
            if (excelData.length >= MAX_XLSX_ROWS) truncated = true;
        }

        const XLSX = await import('xlsx');
        const worksheet = XLSX.utils.json_to_sheet(excelData);
        const workbook = XLSX.utils.book_new();
        XLSX.utils.book_append_sheet(workbook, worksheet, 'OP Visits');

        worksheet['!cols'] = [
            { wch: 12 }, { wch: 10 }, { wch: 12 }, { wch: 20 }, { wch: 6 },
            { wch: 8 }, { wch: 15 }, { wch: 20 }, { wch: 18 }, { wch: 12 },
            { wch: 12 }, { wch: 12 }, { wch: 12 }, { wch: 15 }, { wch: 10 },
            { wch: 12 }, { wch: 12 }, { wch: 30 }, { wch: 30 },
        ];

        const excelBuffer = XLSX.write(workbook, { bookType: 'xlsx', type: 'buffer' });

        return new NextResponse(excelBuffer, {
            headers: {
                'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
                'Content-Disposition': `attachment; filename="${baseFilename}.xlsx"`,
                ...(truncated ? { 'X-Export-Truncated': 'true' } : {}),
            },
        });
    } catch (error: any) {
        console.error('Error generating export report:', error);
        return NextResponse.json(
            {
                success: false,
                error: error?.message || 'Failed to generate export report',
            },
            { status: 500 }
        );
    }
}

// Role-based authorization wrappers [C1, C2]
export const GET = withAuth(_hms_GET, '*');
