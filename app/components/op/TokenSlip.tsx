
'use client';

import { useRef } from 'react';
import { format } from 'date-fns';
import { X, Printer, QrCode } from 'lucide-react';
import { toast } from 'sonner';

interface Patient {
    id: string;
    patientId: string;
    firstName: string;
    lastName: string;
    phone: string;
    gender?: string;
    dateOfBirth?: string;
}

interface Doctor {
    id: string;
    employeeCode: string;
    firstName: string;
    lastName: string;
    specialization?: string;
}

interface Visit {
    id: string;
    visitDate: string;
    tokenNumber: number;
    visitType?: string;
    status: string;
    patient: Patient;
    doctor: Doctor;
    weight?: string;
    bloodPressure?: string;
    saturation?: string;
    pulseRate?: string;
}

interface TokenSlipProps {
    visit: Visit;
    onClose: () => void;
}

export default function TokenSlip({ visit, onClose }: TokenSlipProps) {
    const printRef = useRef<HTMLDivElement>(null);

    const handlePrint = () => {
        const printWindow = window.open('', '_blank');
        if (!printWindow) {
            toast.error('Please allow popups to print');
            return;
        }

        // Format dates for print using current time
        const now = new Date();
        const pDate = format(now, 'dd MMM yyyy');
        const pTime = format(now, 'hh:mm a');

        const htmlContent = `
            <!DOCTYPE html>
            <html>
            <head>
                <title>Token #${visit.tokenNumber} - ${visit.patient.patientId}</title>
                <style>
                    * { margin: 0; padding: 0; box-sizing: border-box; }
                    @page { margin: 0; }
                    body {
                        font-family: 'Arial', 'Courier New', monospace;
                        width: 58mm;
                        margin: 0 auto;
                        padding: 2mm 2mm 2mm 1mm;
                        background: white;
                        font-size: 11px;
                        line-height: 1.3;
                        color: #000;
                    }
                    .header {
                        text-align: center;
                        border-bottom: 2px solid #000;
                        padding-bottom: 4px;
                        margin-bottom: 6px;
                    }
                    .hospital-name {
                        font-size: 13px;
                        font-weight: 900;
                        color: #000;
                        text-transform: uppercase;
                        letter-spacing: 0.5px;
                    }
                    .hospital-address {
                        font-size: 9px;
                        color: #000;
                        font-weight: 600;
                        margin-top: 1px;
                    }
                    .slip-title {
                        background: #000;
                        color: white;
                        text-align: center;
                        padding: 5px;
                        font-weight: 900;
                        font-size: 11px;
                        letter-spacing: 1.5px;
                        margin-bottom: 6px;
                    }
                    .token-box {
                        border: 3px solid #000;
                        text-align: center;
                        padding: 8px;
                        margin: 6px 0;
                        background: white;
                    }
                    .token-label {
                        font-size: 10px;
                        color: #000;
                        font-weight: 700;
                        text-transform: uppercase;
                        letter-spacing: 1px;
                    }
                    .token-number {
                        font-size: 36px;
                        font-weight: 900;
                        color: #000;
                        line-height: 1;
                        margin: 2px 0;
                    }
                    .section {
                        margin: 6px 0;
                        padding-bottom: 4px;
                        border-bottom: 1px dashed #cbd5e1;
                    }
                    .section:last-child { border-bottom: none; }
                    .section-title {
                        font-size: 9px;
                        font-weight: 900;
                        color: #000;
                        text-transform: uppercase;
                        letter-spacing: 0.5px;
                        margin-bottom: 4px;
                        border-bottom: 1.5px solid #000;
                        padding-bottom: 2px;
                    }
                    .row {
                        display: flex;
                        justify-content: space-between;
                        padding: 1px 0;
                    }
                    .label {
                        color: #000;
                        font-size: 10px;
                        font-weight: 600;
                    }
                    .value {
                        font-weight: 700;
                        color: #000;
                        font-size: 10px;
                        text-align: right;
                    }
                    .vitals-grid {
                        display: grid;
                        grid-template-columns: 1fr 1fr;
                        gap: 4px;
                    }
                    .vital-item {
                        background: white;
                        padding: 3px;
                        text-align: center;
                        border: 2px solid #000;
                    }
                    .vital-label {
                        font-size: 8px;
                        color: #000;
                        font-weight: 700;
                        text-transform: uppercase;
                    }
                    .vital-value {
                        font-size: 11px;
                        font-weight: 900;
                        color: #000;
                    }
                    .footer {
                        text-align: center;
                        margin-top: 8px;
                        padding-top: 6px;
                        border-top: 2px solid #000;
                    }
                    .footer-note {
                        font-size: 9px;
                        color: #000;
                        font-weight: 600;
                    }
                    .datetime {
                        display: flex;
                        justify-content: space-between;
                        background: white;
                        border: 2px solid #000;
                        padding: 4px;
                        margin: 6px 0;
                        font-size: 10px;
                    }
                    .datetime-item { text-align: center; }
                    .datetime-label { 
                        font-size: 8px; 
                        color: #000;
                        font-weight: 700;
                        text-transform: uppercase; 
                    }
                    .datetime-value { 
                        font-weight: 900; 
                        color: #000; 
                    }
                </style>
            </head>
            <body>
                <div class="header">
                    <div class="hospital-name">Saraswathi Hospital</div>
                    <div class="hospital-address">SH 15, North Rangasamuthram, Sathyamangalam, Tamil Nadu 638402</div>
                   
                </div>

                <div class="slip-title">OUT-PATIENT TOKEN</div>

                <div class="token-box">
                    <div class="token-label">Token Number</div>
                    <div class="token-number">${String(visit.tokenNumber).padStart(2, '0')}</div>
                    <div class="token-label">Please wait for your turn</div>
                </div>

                <div class="datetime">
                    <div class="datetime-item">
                        <div class="datetime-label">Date</div>
                        <div class="datetime-value">${pDate}</div>
                    </div>
                    <div class="datetime-item">
                        <div class="datetime-label">Time</div>
                        <div class="datetime-value">${pTime}</div>
                    </div>
                    <div class="datetime-item">
                        <div class="datetime-label">Type</div>
                        <div class="datetime-value">${visit.visitType || 'NEW'}</div>
                    </div>
                </div>

                <div class="section">
                    <div class="section-title">Patient Details</div>
                    <div class="row">
                        <span class="label">Name</span>
                        <span class="value">${visit.patient.firstName} ${visit.patient.lastName}</span>
                    </div>
                    <div class="row">
                        <span class="label">Patient ID</span>
                        <span class="value">${visit.patient.patientId}</span>
                    </div>
                    <div class="row">
                        <span class="label">Phone</span>
                        <span class="value">${visit.patient.phone}</span>
                    </div>
                    ${visit.patient.gender ? `
                    <div class="row">
                        <span class="label">Gender</span>
                        <span class="value">${visit.patient.gender}</span>
                    </div>` : ''}
                </div>

                <div class="section">
                    <div class="section-title">Consulting Doctor</div>
                    <div class="row">
                        <span class="label">Doctor</span>
                        <span class="value">Dr. ${visit.doctor.firstName} ${visit.doctor.lastName}</span>
                    </div>
                    ${visit.doctor.specialization ? `
                    <div class="row">
                        <span class="label">Specialization</span>
                        <span class="value">${visit.doctor.specialization}</span>
                    </div>` : ''}
                    <div class="row">
                        <span class="label">Code</span>
                        <span class="value">${visit.doctor.employeeCode}</span>
                    </div>
                </div>

                ${(visit.weight || visit.bloodPressure || visit.saturation || visit.pulseRate) ? `
                <div class="section">
                    <div class="section-title">Patient Vitals</div>
                    <div class="vitals-grid">
                        ${visit.weight ? `
                        <div class="vital-item">
                            <div class="vital-label">Weight</div>
                            <div class="vital-value">${visit.weight} kg</div>
                        </div>` : ''}
                        ${visit.bloodPressure ? `
                        <div class="vital-item">
                            <div class="vital-label">BP</div>
                            <div class="vital-value">${visit.bloodPressure} mm/Hg</div>
                        </div>` : ''}
                        ${visit.saturation ? `
                        <div class="vital-item">
                            <div class="vital-label">SpO2</div>
                            <div class="vital-value">${visit.saturation}%</div>
                        </div>` : ''}
                        ${visit.pulseRate ? `
                        <div class="vital-item">
                            <div class="vital-label">Pulse</div>
                            <div class="vital-value">${visit.pulseRate} b/min</div>
                        </div>` : ''}
                    </div>
                </div>` : ''}

                <div class="footer">
                    <div class="footer-note">Please keep this token safe. Show it when called.</div>
                    <div class="footer-note" style="font-size: 8px; margin-top: 4px; color: #94a3b8;">This is a computer-generated token.</div>
                </div>
            </body>
            </html>
        `;

        printWindow.document.write(htmlContent);
        printWindow.document.close();
        setTimeout(() => {
            printWindow.focus();
            printWindow.print();
            printWindow.close();
        }, 300);
    };

    const now = new Date();
    const formattedDate = format(now, 'dd MMM yyyy');
    const formattedTime = format(now, 'hh:mm a');
    const hasVitals = visit.weight || visit.bloodPressure || visit.saturation || visit.pulseRate;

    return (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50 p-4">
            <div className="bg-white rounded-xl shadow-2xl w-full max-w-sm overflow-hidden">

                {/* Modal Header */}
                <div className="bg-slate-800 text-white px-5 py-1 flex items-center justify-between">
                    <h2 className="text-lg font-bold">OP Token Slip</h2>
                    <button
                        onClick={onClose}
                        className="p-1.5 hover:bg-white/10 rounded-lg transition-colors"
                    >
                        <X className="w-5 h-5" />
                    </button>
                </div>

                {/* Token Slip Content */}
                <div className="p-5 max-h-[70vh] overflow-y-auto">
                    <div ref={printRef} className="bg-white">

                        {/* Hospital Header */}
                        <div className="text-center border-b-2 border-slate-800 pb-3 mb-1">
                            <h1 className="text-xl font-bold text-slate-800 tracking-tight">
                                Saraswathi Hospital
                            </h1>
                            <p className="text-xs text-slate-500 ">
                                SH 15, North Rangasamuthram, Sathyamangalam, Tamil Nadu 638402.
                            </p>
                            {/* <p className="text-xs text-slate-500">
                                Ph: +91 9159799944 | info@celerissolutions.com
                            </p> */}
                        </div>

                        {/* Slip Title */}
                        <div className="bg-slate-800 text-white text-center py-2 text-sm font-bold tracking-widest mb-1">
                            OUT-PATIENT TOKEN
                        </div>

                        {/* Token Number Box */}
                        <div className="border-2 border-slate-800 p-1 text-center mb-4 bg-slate-50">
                            <p className="text-[10px] text-slate-500 uppercase tracking-widest mb-1">
                                Token Number
                            </p>
                            <p className="text-6xl font-black text-slate-800 leading-none">
                                {String(visit.tokenNumber).padStart(2, '0')}
                            </p>
                            <p className="text-xs text-slate-500 mt-2">
                                Please wait for your turn
                            </p>
                        </div>

                        {/* Date & Time */}
                        <div className="grid grid-cols-2 gap-2 bg-slate-100 p-3 mb-1 text-center">
                            <div>
                                <p className="text-[9px] text-slate-500 uppercase">Date</p>
                                <p className="text-sm font-bold text-slate-800">{formattedDate}</p>
                            </div>
                            <div>
                                <p className="text-[9px] text-slate-500 uppercase">Time</p>
                                <p className="text-sm font-bold text-slate-800">{formattedTime}</p>
                            </div>

                        </div>

                        {/* Patient Details */}
                        <div className="mb-4 pb-3 border-b border-dashed border-slate-300">
                            <p className="text-[9px] text-slate-500 uppercase tracking-wide font-semibold mb-2 pb-1 border-b border-slate-200">
                                Patient Details
                            </p>
                            <div className="space-y-1.5">
                                <div className="flex justify-between">
                                    <span className="text-xs text-slate-500">Name</span>
                                    <span className="text-xs font-semibold text-slate-800">
                                        {visit.patient.firstName} {visit.patient.lastName}
                                    </span>
                                </div>
                                <div className="flex justify-between">
                                    <span className="text-xs text-slate-500">Patient ID</span>
                                    <span className="text-xs font-semibold text-slate-800">
                                        {visit.patient.patientId}
                                    </span>
                                </div>
                                <div className="flex justify-between">
                                    <span className="text-xs text-slate-500">Phone</span>
                                    <span className="text-xs font-semibold text-slate-800">
                                        {visit.patient.phone}
                                    </span>
                                </div>
                                {visit.patient.gender && (
                                    <div className="flex justify-between">
                                        <span className="text-xs text-slate-500">Gender</span>
                                        <span className="text-xs font-semibold text-slate-800">
                                            {visit.patient.gender}
                                        </span>
                                    </div>
                                )}
                            </div>
                        </div>

                        {/* Doctor Details */}
                        <div className="mb-4 pb-3 border-b border-dashed border-slate-300">
                            <p className="text-[9px] text-slate-500 uppercase tracking-wide font-semibold mb-2 pb-1 border-b border-slate-200">
                                Consulting Doctor
                            </p>
                            <div className="space-y-1.5">
                                <div className="flex justify-between">
                                    <span className="text-xs text-slate-500">Doctor</span>
                                    <span className="text-xs font-semibold text-slate-800">
                                        Dr. {visit.doctor.firstName} {visit.doctor.lastName}
                                    </span>
                                </div>
                                {visit.doctor.specialization && (
                                    <div className="flex justify-between">
                                        <span className="text-xs text-slate-500">Specialization</span>
                                        <span className="text-xs font-semibold text-slate-800">
                                            {visit.doctor.specialization}
                                        </span>
                                    </div>
                                )}
                                <div className="flex justify-between">
                                    <span className="text-xs text-slate-500">Doctor Code</span>
                                    <span className="text-xs font-semibold text-slate-800">
                                        {visit.doctor.employeeCode}
                                    </span>
                                </div>
                            </div>
                        </div>

                        {/* Vitals - Only if present */}
                        {hasVitals && (
                            <div className="mb-4 pb-3 border-b border-dashed border-slate-300">
                                <p className="text-[9px] text-slate-500 uppercase tracking-wide font-semibold mb-2 pb-1 border-b border-slate-200">
                                    Patient Vitals
                                </p>
                                <div className="grid grid-cols-2 gap-2">
                                    {visit.weight && (
                                        <div className="bg-slate-50 border border-slate-200 p-2 text-center">
                                            <p className="text-[8px] text-slate-500 uppercase">Weight</p>
                                            <p className="text-sm font-bold text-slate-800">{visit.weight} kg</p>
                                        </div>
                                    )}
                                    {visit.bloodPressure && (
                                        <div className="bg-slate-50 border border-slate-200 p-2 text-center">
                                            <p className="text-[8px] text-slate-500 uppercase">BP</p>
                                            <p className="text-sm font-bold text-slate-800">{visit.bloodPressure} mmoFHg</p>
                                        </div>
                                    )}
                                    {visit.saturation && (
                                        <div className="bg-slate-50 border border-slate-200 p-2 text-center">
                                            <p className="text-[8px] text-slate-500 uppercase">SpO2</p>
                                            <p className="text-sm font-bold text-slate-800">{visit.saturation}%</p>
                                        </div>
                                    )}
                                    {visit.pulseRate && (
                                        <div className="bg-slate-50 border border-slate-200 p-2 text-center">
                                            <p className="text-[8px] text-slate-500 uppercase">Pulse rate</p>

                                            <p className="text-sm font-bold text-slate-800">{visit.pulseRate} b/min</p>
                                        </div>
                                    )}
                                </div>
                            </div>
                        )}

                        {/* Footer Note */}
                        <div className="mt-4 pt-3 border-t-2 border-slate-800 text-center">
                            <p className="text-[9px] text-slate-600">
                                Please keep this token safe. Show it when called.
                            </p>
                            <p className="text-[8px] text-slate-400 mt-1">
                                This is a computer-generated token.
                            </p>
                        </div>
                    </div>
                </div>

                {/* Action Buttons */}
                <div className="p-4 bg-slate-50 border-t flex gap-3">
                    <button
                        onClick={handlePrint}
                        className="flex-1 px-4 py-2.5 bg-slate-800 text-white rounded-lg hover:bg-slate-700 transition-colors flex items-center justify-center gap-2 font-semibold text-sm"
                    >
                        <Printer className="w-4 h-4" />
                        Print Token
                    </button>
                    <button
                        onClick={onClose}
                        className="flex-1 px-4 py-2.5 bg-white text-slate-700 border border-slate-300 rounded-lg hover:bg-slate-100 transition-colors font-semibold text-sm"
                    >
                        Close
                    </button>
                </div>
            </div>
        </div>
    );
}
