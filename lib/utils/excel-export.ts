import { format } from 'date-fns';

interface OPVisitExportData {
    id: string;
    visitDate: string;
    tokenNumber: number;
    patient: {
        patientId: string;
        firstName: string;
        lastName: string;
        age?: number;
        gender: string;
        phone: string;
    };
    doctor: {
        firstName: string;
        lastName: string;
        specialization?: string;
    };
    status: string;
    visitType?: string;
    chiefComplaint?: string;
    weight?: string;
    height?: string;
    bloodPressure?: string;
    saturation?: string;
    temperature?: string;
    pulseRate?: string;
    notes?: string;
}

export async function exportOPVisitsToExcel(visits: OPVisitExportData[], dateRange?: { startDate: string; endDate: string }) {
    try {
        // Dynamically import xlsx only when needed (client-side only)
        const XLSX = await import('xlsx');

        // Prepare data for Excel
        const excelData = visits.map((visit) => ({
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

        // Set column widths for better readability
        const columnWidths = [
            { wch: 12 }, // Visit Date
            { wch: 10 }, // Token No.
            { wch: 12 }, // Patient ID
            { wch: 20 }, // Patient Name
            { wch: 6 },  // Age
            { wch: 8 },  // Gender
            { wch: 15 }, // Phone
            { wch: 20 }, // Doctor
            { wch: 18 }, // Specialization
            { wch: 12 }, // Visit Type
            { wch: 12 }, // Status
            { wch: 12 }, // Weight
            { wch: 12 }, // Height
            { wch: 15 }, // Blood Pressure
            { wch: 10 }, // SpO2
            { wch: 12 }, // Temperature
            { wch: 12 }, // Pulse Rate
            { wch: 30 }, // Chief Complaint
            { wch: 30 }, // Notes
        ];
        worksheet['!cols'] = columnWidths;

        // Generate filename with date range
        let filename = 'OP_Visits_Report';
        if (dateRange?.startDate && dateRange?.endDate) {
            filename += `_${dateRange.startDate}_to_${dateRange.endDate}`;
        } else {
            filename += `_${format(new Date(), 'yyyy-MM-dd')}`;
        }
        filename += '.xlsx';

        // Convert workbook to array buffer
        const excelBuffer = XLSX.write(workbook, { bookType: 'xlsx', type: 'array' });

        // Check if running in Electron
        if (typeof window !== 'undefined' && (window as any).electron) {
            // Use Electron's dialog to save file
            const blob = new Blob([excelBuffer], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
            const buffer = await blob.arrayBuffer();
            const uint8Array = new Uint8Array(buffer);

            const result = await (window as any).electron.saveFile({
                defaultPath: filename,
                filters: [
                    { name: 'Excel Files', extensions: ['xlsx'] }
                ],
                data: Array.from(uint8Array)
            });

            if (!result.success) {
                throw new Error(result.error || 'Failed to save file');
            }
        } else {
            // Fallback for browser environment
            const blob = new Blob([excelBuffer], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
            const url = URL.createObjectURL(blob);
            const link = document.createElement('a');
            link.href = url;
            link.download = filename;
            document.body.appendChild(link);
            link.click();
            document.body.removeChild(link);
            URL.revokeObjectURL(url);
        }
    } catch (error) {
        console.error('Error in exportOPVisitsToExcel:', error);
        throw error;
    }
}
