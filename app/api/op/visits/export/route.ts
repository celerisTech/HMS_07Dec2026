import { withAuth } from '@/lib/api-auth';
import { NextRequest, NextResponse } from 'next/server';
export const dynamic = 'force-dynamic';
import { prisma } from '@/lib/prisma';
import * as XLSX from 'xlsx';
import { format } from 'date-fns';

async function _hms_GET(request: NextRequest) {
    try {
        const searchParams = request.nextUrl.searchParams;
        const startDate = searchParams.get('startDate');
        const endDate = searchParams.get('endDate');
        const date = searchParams.get('date');
        const status = searchParams.get('status');
        const search = searchParams.get('search');

        const where: any = {};

        // Date filter - support both single date and date range
        if (startDate && endDate) {
            const start = new Date(startDate);
            start.setHours(0, 0, 0, 0);
            const end = new Date(endDate);
            end.setHours(23, 59, 59, 999);

            where.visitDate = {
                gte: start,
                lte: end,
            };
        } else if (date) {
            const dateObj = new Date(date);
            dateObj.setHours(0, 0, 0, 0);
            const nextDay = new Date(dateObj);
            nextDay.setDate(nextDay.getDate() + 1);

            where.visitDate = {
                gte: dateObj,
                lt: nextDay,
            };
        }

        // Status filter
        if (status) {
            where.status = status;
        }

        // Search filter
        if (search) {
            const searchNum = parseInt(search);
            if (!isNaN(searchNum)) {
                where.tokenNumber = searchNum;
            } else {
                where.OR = [
                    {
                        patient: {
                            OR: [
                                { firstName: { contains: search, mode: 'insensitive' } },
                                { lastName: { contains: search, mode: 'insensitive' } },
                                { patientId: { contains: search, mode: 'insensitive' } },
                            ],
                        },
                    },
                ];
            }
        }

        // Fetch visits
        const visits = await prisma.oPVisit.findMany({
            where,
            orderBy: [
                { visitDate: 'desc' },
                { tokenNumber: 'asc' },
            ],
            include: {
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
            },
        });

        // Prepare data for Excel
        const excelData = visits.map((visit: any) => ({
            'Visit Date': format(new Date(visit.visitDate), 'dd/MM/yyyy'),
            'Token No.': visit.tokenNumber,
            'Patient ID': visit.patient.patientId,
            'Patient Name': `${visit.patient.firstName} ${visit.patient.lastName}`,
            'Age': visit.patient.age || '',
            'Gender': visit.patient.gender,
            'Phone': visit.patient.phone,
            'Doctor': `Dr. ${visit.doctor.firstName} ${visit.doctor.lastName}`,
            'Specialization': visit.doctor.specialization || '',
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
        }));

        // Create workbook and worksheet
        
        const worksheet = XLSX.utils.json_to_sheet(excelData);
        const workbook = XLSX.utils.book_new();
        XLSX.utils.book_append_sheet(workbook, worksheet, 'OP Visits');

        // Set column widths
        const columnWidths = [
            { wch: 12 }, { wch: 10 }, { wch: 12 }, { wch: 20 }, { wch: 6 },
            { wch: 8 }, { wch: 15 }, { wch: 20 }, { wch: 18 }, { wch: 12 },
            { wch: 12 }, { wch: 12 }, { wch: 12 }, { wch: 15 }, { wch: 10 },
            { wch: 12 }, { wch: 12 }, { wch: 30 }, { wch: 30 },
        ];
        worksheet['!cols'] = columnWidths;

        // Generate Excel file
        const excelBuffer = XLSX.write(workbook, { bookType: 'xlsx', type: 'buffer' });

        // Generate filename
        let filename = 'OP_Visits_Report';
        if (startDate && endDate) {
            filename += `_${startDate}_to_${endDate}`;
        } else if (date) {
            filename += `_${date}`;
        } else {
            filename += `_${format(new Date(), 'yyyy-MM-dd')}`;
        }
        filename += '.xlsx';

        // Return Excel file
        return new NextResponse(excelBuffer, {
            headers: {
                'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
                'Content-Disposition': `attachment; filename="${filename}"`,
            },
        });
    } catch (error: any) {
        console.error('Error generating Excel report:', error);
        return NextResponse.json(
            {
                success: false,
                error: error?.message || 'Failed to generate Excel report',
            },
            { status: 500 }
        );
    }
}

// Role-based authorization wrappers [C1, C2]
export const GET = withAuth(_hms_GET, '*');
