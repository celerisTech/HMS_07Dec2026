'use client';

import React, { useEffect, useState } from 'react';
import {
    X, Edit, Trash2, User, Phone, Mail, MapPin,
    FileText, UserCheck, AlertTriangle, Pill, Activity, Loader2,
    Clock, Stethoscope, BadgeCheck, CreditCard, ChevronRight,
    FileSearch, CheckCircle2, AlertCircle, Receipt
} from 'lucide-react';
import { toast } from 'sonner';
import { useRouter } from 'next/navigation';
import { patientService } from '@/lib/services/patient.service';
import { formatCurrency, formatDate } from '@/lib/utils/format';
import Invoice from '@/app/components/billing/Invoice';
import OPVisitDetails from '@/app/components/op/OPVisitDetails';
import PatientRegistrationForm from './PatientRegistrationForm';

interface MedicalHistory {
    preExistingDiseases: string | null;
    chronicConditions: string | null;
    pastSurgeries: string | null;
    familyMedicalHistory: string | null;
}

interface Medication {
    id: string;
    medicationName: string;
    dosage: string | null;
    frequency: string | null;
    reason?: string | null;
    prescribedFor?: string | null;
    startDate: string | null;
    isActive: boolean;
}

interface Allergy {
    id: string;
    allergyType: string;
    allergenName?: string;
    allergyName?: string;
    severity: string;
    reaction: string | null;
}

interface Patient {
    id: string;
    patientId: string;
    firstName: string;
    lastName: string;
    dateOfBirth: string;
    age: number | null;
    gender: string;
    bloodGroup: string | null;
    height: number | null;
    weight: number | null;
    patientType?: string | null;
    referredBy?: string | null;
    idProofType?: string | null;
    idProofNumber?: string | null;
    phone: string;
    alternatePhone: string | null;
    email: string | null;
    address: string | null;
    city: string | null;
    district: string | null;
    state: string | null;
    pincode: string | null;
    emergencyContactName: string | null;
    emergencyContactPhone: string | null;
    emergencyContactRelation: string | null;
    createdAt: string;
    updatedAt: string;
    medicalHistory: MedicalHistory | null;
    regularMedications: Medication[];
    allergies: Allergy[];
}

const bloodGroupDisplayMap: Record<string, string> = {
    'A_POSITIVE': 'A+',
    'A_NEGATIVE': 'A-',
    'B_POSITIVE': 'B+',
    'B_NEGATIVE': 'B-',
    'AB_POSITIVE': 'AB+',
    'AB_NEGATIVE': 'AB-',
    'O_POSITIVE': 'O+',
    'O_NEGATIVE': 'O-',
};

interface PatientDetailsModalProps {
    patientId: string;
    onClose: () => void;
    onEdit: () => void;
    onDelete?: () => void;
}

export default function PatientDetailsModal({ patientId, onClose, onEdit, onDelete }: PatientDetailsModalProps): React.ReactNode {
    const router = useRouter();
    const [patient, setPatient] = useState<Patient | null>(null);
    const [loading, setLoading] = useState(true);
    const [activeTab, setActiveTab] = useState<'info' | 'history' | 'billing'>('history');
    const [history, setHistory] = useState<any>(null);
    const [historyLoading, setHistoryLoading] = useState(false);
    const [selectedBillData, setSelectedBillData] = useState<any>(null);
    const [billLoadingId, setBillLoadingId] = useState<string | null>(null);
    const [selectedVisitId, setSelectedVisitId] = useState<string | null>(null);
    const [editingStep, setEditingStep] = useState<number | null>(null);

    useEffect(() => {
        const fetchPatient = async () => {
            try {
                setLoading(true);
                const data = await patientService.getPatientById(patientId);

                if (data) {
                    // Cast to any to handle runtime medicalHistory normalization
                    const patientData = { ...data } as any;
                    if (Array.isArray(patientData.medicalHistory)) {
                        patientData.medicalHistory = patientData.medicalHistory[0] || null;
                    }
                    setPatient(patientData);
                } else {
                    toast.error('Patient not found');
                }
            } catch (error) {
                console.error('Error fetching patient:', error);
                toast.error('Failed to load patient details');
            } finally {
                setLoading(false);
            }
        };

        if (patientId) {
            fetchPatient();
        }
    }, [patientId]);

    useEffect(() => {
        if (activeTab === 'history' && !history && patientId) {
            fetchHistory();
        }
    }, [activeTab, patientId]);

    const fetchHistory = async () => {
        try {
            setHistoryLoading(true);
            const result = await patientService.getPatientHistory(patientId);
            if (result.success) {
                setHistory(result.data);
            } else {
                toast.error(result.error || 'Failed to load history');
            }
        } catch (error) {
            console.error('Error fetching history:', error);
            toast.error('Error loading activity history');
        } finally {
            setHistoryLoading(false);
        }
    };

    useEffect(() => {
        const handleEscape = (e: KeyboardEvent) => {
            if (e.key === 'Escape') {
                if (selectedBillData) {
                    e.preventDefault();
                    e.stopPropagation();
                    setSelectedBillData(null);
                } else if (selectedVisitId) {
                    e.preventDefault();
                    e.stopPropagation();
                    setSelectedVisitId(null);
                } else if (editingStep !== null) {
                    e.preventDefault();
                    e.stopPropagation();
                    setEditingStep(null);
                } else {
                    onClose();
                }
            }
        };
        document.addEventListener('keydown', handleEscape);
        return () => document.removeEventListener('keydown', handleEscape);
    }, [selectedBillData, selectedVisitId, editingStep, onClose]);

    const handleViewInvoice = async (billId: string) => {
        setBillLoadingId(billId);
        try {
            const res = await fetch(`/api/bills/${billId}`);
            const result = await res.json();
            if (result.success) {
                setSelectedBillData(result.data);
            } else {
                toast.error(result.error || 'Failed to fetch invoice details');
            }
        } catch (error) {
            console.error('Error fetching invoice:', error);
            toast.error('An error occurred while fetching the invoice');
        } finally {
            setBillLoadingId(null);
        }
    };


    const getStatusColor = (status: string) => {
        switch (status?.toUpperCase()) {
            case 'COMPLETED':
            case 'PAID':
                return 'text-green-600 bg-green-50 border-green-100';
            case 'IN_PROGRESS':
            case 'PENDING':
                return 'text-amber-600 bg-amber-50 border-amber-100';
            case 'PENDING_PAYMENT':
                return 'text-blue-600 bg-blue-50 border-blue-100';
            case 'CANCELLED':
                return 'text-red-600 bg-red-50 border-red-100';
            default:
                return 'text-gray-600 bg-gray-50 border-gray-100';
        }
    };

    if (!patientId) return null;

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-xs p-2 sm:p-4 animate-in fade-in duration-200">
            <div className="bg-slate-200/90 rounded-none shadow-2xl w-full max-w-5xl h-[88vh] flex flex-col overflow-hidden border border-slate-400/60 my-auto">

                {/* Header Section */}
                <div className="flex justify-between items-center px-6 py-3.5 border-b border-slate-300 shrink-0 bg-slate-200/95">
                    <div className="flex items-center gap-3">
                        <div className="w-10 h-10 bg-slate-300 border border-slate-400/60 rounded-none flex items-center justify-center text-blue-700 shadow-2xs">
                            <User className="w-5 h-5" />
                        </div>
                        <div>
                            <h2 className="text-lg font-bold text-slate-900">Patient Electronic Health Record</h2>
                            {patient && (
                                <p className="text-[11px] text-slate-600 font-medium">
                                    {patient.firstName} {patient.lastName} • <span className="font-bold text-slate-800">{patient.patientId}</span>
                                </p>
                            )}
                        </div>
                    </div>
                    <button
                        onClick={onClose}
                        className="w-8 h-8 rounded-none bg-slate-300 hover:bg-slate-400 text-slate-700 hover:text-slate-900 transition-colors flex items-center justify-center border border-slate-400/60 shadow-2xs group cursor-pointer"
                    >
                        <X className="w-4 h-4 group-hover:scale-110 transition-transform" />
                    </button>
                </div>

                {/* Tabs Switcher */}
                <div className="px-6 border-b border-slate-300 bg-slate-100/90 flex-shrink-0 overflow-x-auto no-scrollbar py-2">
                    <div className="flex gap-2 min-w-max">
                        <button
                            onClick={() => setActiveTab('history')}
                            className={`px-4 py-1.5 rounded-none text-xs font-bold transition-all cursor-pointer ${
                                activeTab === 'history'
                                    ? 'bg-blue-600 text-white shadow-2xs'
                                    : 'bg-white border border-slate-300 text-slate-700 hover:bg-slate-200'
                            }`}
                        >
                            Clinical History
                        </button>
                        <button
                            onClick={() => setActiveTab('info')}
                            className={`px-4 py-1.5 rounded-none text-xs font-bold transition-all cursor-pointer ${
                                activeTab === 'info'
                                    ? 'bg-blue-600 text-white shadow-2xs'
                                    : 'bg-white border border-slate-300 text-slate-700 hover:bg-slate-200'
                            }`}
                        >
                            Patient Demographics
                        </button>
                        <button
                            onClick={() => setActiveTab('billing')}
                            className={`px-4 py-1.5 rounded-none text-xs font-bold transition-all cursor-pointer ${
                                activeTab === 'billing'
                                    ? 'bg-blue-600 text-white shadow-2xs'
                                    : 'bg-white border border-slate-300 text-slate-700 hover:bg-slate-200'
                            }`}
                        >
                            Billing & Invoices
                        </button>
                    </div>
                </div>

                <div className="flex-1 overflow-y-auto bg-slate-200/70 p-4">
                    {activeTab === 'info' ? (
                        <div className="p-6">
                            {loading ? (
                                <div className="flex flex-col items-center justify-center py-12">
                                    <Loader2 className="w-8 h-8 text-blue-600 animate-spin" />
                                    <p className="mt-4 text-gray-500 font-medium">Loading records...</p>
                                </div>
                            ) : patient ? (
                                <div className="space-y-6">
                                    {/* Medical Aesthetics Profile Header */}
                                    <div className="bg-slate-900 p-6 rounded-none text-white shadow-lg relative overflow-hidden">
                                        <div className="absolute top-0 right-0 w-64 h-64 bg-white/5 rounded-full -mr-20 -mt-20 blur-3xl" />
                                        <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
                                            <div className="flex items-center gap-5">
                                                <div className="w-20 h-20 bg-white/20 backdrop-blur-md rounded-full flex items-center justify-center border-2 border-white/30">
                                                    <User className="w-10 h-10 text-white" />
                                                </div>
                                                <div>
                                                    <h1 className="text-3xl font-bold tracking-tight">
                                                        {patient.firstName} {patient.lastName}
                                                    </h1>
                                                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 mt-2 text-blue-50/90 text-sm font-medium">
                                                        <span className="bg-white/10 px-2 py-0.5 rounded uppercase tracking-wider text-xs">{patient.patientId}</span>
                                                        <span>•</span>
                                                        <span>{patient.age ? `${patient.age} Y` : 'Age N/A'}</span>
                                                        <span>•</span>
                                                        <span className="capitalize">{patient.gender}</span>
                                                        {patient.patientType && (
                                                            <>
                                                                <span>•</span>
                                                                <span className="text-white font-bold bg-blue-500/40 px-2 py-0.5 rounded text-xs">
                                                                    {patient.patientType}{patient.referredBy ? `: ${patient.referredBy}` : ''}
                                                                </span>
                                                            </>
                                                        )}
                                                        {patient.bloodGroup && (
                                                            <>
                                                                <span>•</span>
                                                                <span className="text-white font-bold bg-red-500/30 px-2 py-0.5 rounded">
                                                                    {bloodGroupDisplayMap[patient.bloodGroup] || patient.bloodGroup}
                                                                </span>
                                                            </>
                                                        )}
                                                    </div>
                                                </div>
                                            </div>
                                             {/* Actions removed as per request */}
                                        </div>
                                    </div>

                                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                                        {/* Contact & Personal Information Card */}
                                        <div
                                            onClick={() => setEditingStep(2)}
                                            className="bg-white border border-gray-100 rounded-none p-5 shadow-sm hover:shadow-md transition-shadow cursor-pointer hover:border-blue-100 group"
                                        >
                                            <div className="flex items-center justify-between mb-4">
                                                <h3 className="font-bold text-gray-800 flex items-center group-hover:text-blue-600 transition-colors">
                                                    <div className="p-2 bg-blue-50 rounded-none mr-3">
                                                        <Phone className="w-4 h-4 text-blue-600" />
                                                    </div>
                                                    Contact & Demographics
                                                </h3>
                                            </div>
                                            <div className="space-y-4">
                                                <div className="grid grid-cols-2 gap-4">
                                                    <div>
                                                        <p className="text-xs text-gray-400 font-bold uppercase tracking-wider mb-1">Phone</p>
                                                        <p className="text-gray-800 font-semibold">{patient.phone}</p>
                                                    </div>
                                                    <div>
                                                        <p className="text-xs text-gray-400 font-bold uppercase tracking-wider mb-1">Date of Birth</p>
                                                        <p className="text-gray-800 font-semibold">{formatDate(patient.dateOfBirth)}</p>
                                                    </div>
                                                </div>
                                                <div>
                                                    <p className="text-xs text-gray-400 font-bold uppercase tracking-wider mb-1">Email Address</p>
                                                    <p className="text-gray-800 font-semibold flex items-center gap-2">
                                                        {patient.email ? (
                                                            <>
                                                                <Mail className="w-3.5 h-3.5 text-gray-400" />
                                                                {patient.email}
                                                            </>
                                                        ) : (
                                                            <span className="italic font-normal text-gray-400">Not provided</span>
                                                        )}
                                                    </p>
                                                </div>
                                                <div>
                                                    <p className="text-xs text-gray-400 font-bold uppercase tracking-wider mb-1">Residential Address</p>
                                                    <p className="text-gray-800 font-semibold leading-relaxed">
                                                        {patient.address || 'Address not listed'}
                                                        {(patient.city || patient.state) && (
                                                            <span className="block text-gray-500 font-medium">
                                                                {[patient.city, patient.district, patient.state, patient.pincode].filter(Boolean).join(', ')}
                                                            </span>
                                                        )}
                                                    </p>
                                                </div>
                                                {patient.idProofNumber && (
                                                    <div>
                                                        <p className="text-xs text-gray-400 font-bold uppercase tracking-wider mb-1">
                                                            {patient.idProofType || 'ID Proof'}
                                                        </p>
                                                        <p className="text-gray-800 font-semibold flex items-center gap-2">
                                                            <span className="font-mono bg-slate-100 text-slate-800 px-2 py-0.5 rounded border border-slate-200 text-xs">
                                                                {patient.idProofNumber}
                                                            </span>
                                                        </p>
                                                    </div>
                                                )}
                                            </div>
                                        </div>

                                        {/* Clinical Measurements Card */}
                                        <div
                                            onClick={() => setEditingStep(1)}
                                            className="bg-white border border-gray-100 rounded-none p-5 shadow-sm hover:shadow-md transition-shadow cursor-pointer hover:border-teal-100 group"
                                        >
                                            <div className="flex items-center justify-between mb-4">
                                                <h3 className="font-bold text-gray-800 flex items-center group-hover:text-teal-600 transition-colors">
                                                    <div className="p-2 bg-teal-50 rounded-none mr-3">
                                                        <Activity className="w-4 h-4 text-teal-600" />
                                                    </div>
                                                    Biometrics
                                                </h3>
                                            </div>
                                            <div className="grid grid-cols-2 gap-6 h-full items-center pb-4">
                                                <div className="space-y-1 text-center p-4 bg-teal-50/50 rounded-none border border-teal-100">
                                                    <p className="text-xs text-teal-600 font-bold uppercase tracking-wider">Height</p>
                                                    <p className="text-3xl font-black text-gray-900">{patient.height || '--'} <span className="text-sm font-bold text-teal-600">cm</span></p>
                                                </div>
                                                <div className="space-y-1 text-center p-4 bg-indigo-50/50 rounded-none border border-indigo-100">
                                                    <p className="text-xs text-indigo-600 font-bold uppercase tracking-wider">Weight</p>
                                                    <p className="text-3xl font-black text-gray-900">{patient.weight || '--'} <span className="text-sm font-bold text-indigo-600">kg</span></p>
                                                </div>
                                            </div>
                                        </div>
                                    </div>

                                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                                        {/* Chronic/Pre-existing Medical History */}
                                        <div
                                            className="bg-white border border-gray-100 rounded-none p-5 shadow-sm transition-all"
                                        >
                                            <h3 className="font-bold text-gray-800 mb-4 flex items-center group-hover:text-purple-600 transition-colors">
                                                <div className="p-2 bg-purple-50 rounded-none mr-3">
                                                    <FileText className="w-4 h-4 text-purple-600" />
                                                </div>
                                                Medical History
                                            </h3>
                                            {patient.medicalHistory ? (
                                                <div className="space-y-4">
                                                    {patient.medicalHistory.preExistingDiseases && (
                                                        <div>
                                                            <p className="text-xs text-purple-600 font-bold uppercase mb-1">Pre-existing Diseases</p>
                                                            <p className="text-gray-700 text-sm leading-relaxed">{patient.medicalHistory.preExistingDiseases}</p>
                                                        </div>
                                                    )}
                                                    {patient.medicalHistory.chronicConditions && (
                                                        <div>
                                                            <p className="text-xs text-purple-600 font-bold uppercase mb-1">Chronic Conditions</p>
                                                            <p className="text-gray-700 text-sm leading-relaxed">{patient.medicalHistory.chronicConditions}</p>
                                                        </div>
                                                    )}
                                                    {!patient.medicalHistory.preExistingDiseases && !patient.medicalHistory.chronicConditions && (
                                                        <div className="py-4 text-center">
                                                            <p className="text-gray-400 italic text-sm">No significant history documented.</p>
                                                        </div>
                                                    )}
                                                </div>
                                            ) : (
                                                <div className="py-6 text-center">
                                                    <p className="text-gray-400 italic text-sm">Patient history record is empty.</p>
                                                </div>
                                            )}
                                        </div>

                                        {/* Allergies & Current Medications */}
                                        <div className="space-y-6">
                                            {/* Allergies Card */}
                                            <div
                                                className="bg-white border border-orange-100 rounded-none p-5 shadow-sm transition-all"
                                            >
                                                <h3 className="font-bold text-gray-800 mb-3 flex items-center group-hover:text-orange-600 transition-colors">
                                                    <AlertTriangle className="w-4 h-4 mr-3 text-orange-500" />
                                                    Critical Allergies
                                                </h3>
                                                {patient.allergies?.length > 0 ? (
                                                    <div className="flex flex-wrap gap-2">
                                                        {patient.allergies.map(a => (
                                                            <div key={a.id} className="px-3 py-1 bg-red-50 text-red-700 border border-red-100 rounded-none text-sm font-bold flex items-center gap-1.5">
                                                                <div className="w-1.5 h-1.5 bg-red-500 rounded-full" />
                                                                {a.allergenName || a.allergyName}
                                                                <span className="text-[10px] opacity-60 ml-0.5">({a.severity})</span>
                                                            </div>
                                                        ))}
                                                    </div>
                                                ) : (
                                                    <div className="flex items-center gap-2 text-green-600 py-1 font-semibold text-sm">
                                                        <CheckCircle2 className="w-4 h-4" />
                                                        No known allergies recorded.
                                                    </div>
                                                )}
                                            </div>

                                            {/* Regular Medications Card */}
                                            <div
                                                className="bg-white border border-indigo-100 rounded-none p-5 shadow-sm transition-all"
                                            >
                                                <h3 className="font-bold text-gray-800 mb-3 flex items-center group-hover:text-indigo-600 transition-colors">
                                                    <Pill className="w-4 h-4 mr-3 text-indigo-600" />
                                                    Regular Medications
                                                </h3>
                                                {patient.regularMedications?.length > 0 ? (
                                                    <div className="space-y-2">
                                                        {patient.regularMedications.map(m => (
                                                            <div key={m.id} className="flex items-center justify-between p-2 bg-indigo-50/50 rounded-none border border-indigo-50">
                                                                <div>
                                                                    <p className="text-sm font-bold text-gray-800">{m.medicationName}</p>
                                                                    <p className="text-[10px] text-indigo-600 font-bold uppercase">{m.dosage || 'Dosage N/A'} • {m.frequency || 'N/A'}</p>
                                                                </div>
                                                                {m.isActive && (
                                                                    <span className="px-2 py-0.5 bg-indigo-600 text-white text-[10px] font-black rounded-full uppercase">Active</span>
                                                                )}
                                                            </div>
                                                        ))}
                                                    </div>
                                                ) : (
                                                    <p className="text-gray-400 italic text-sm py-1">No medication regimen listed.</p>
                                                )}
                                            </div>
                                        </div>
                                    </div>
                                </div>
                            ) : (
                                <div className="text-center py-24">
                                    <AlertCircle className="w-12 h-12 text-gray-200 mx-auto mb-4" />
                                    <p className="text-gray-500 font-medium text-lg">Patient records could not be retrieved.</p>
                                </div>
                            )}
                        </div>
                    ) : activeTab === 'history' ? (
                        <div className="p-6">
                            {activeTab === 'history' && history?.summary && patient && (
                                <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-6">
                                    <div className="bg-slate-900 p-4 rounded-none text-white shadow-sm">
                                        <p className="text-[10px] font-black uppercase tracking-widest opacity-80 mb-1">OP Consults</p>
                                        <p className="text-2xl font-black">{history.summary.totalVisits}</p>
                                    </div>
                                    <div className="bg-blue-600 p-4 rounded-none text-white shadow-sm">
                                        <p className="text-[10px] font-black uppercase tracking-widest opacity-80 mb-1">IP Admissions</p>
                                        <p className="text-2xl font-black">{history.summary.totalAdmissions || 0}</p>
                                    </div>
                                    <div className="bg-white border border-gray-100 p-4 rounded-none shadow-sm text-center hidden md:block">
                                        <p className="text-[10px] text-gray-400 font-black uppercase tracking-widest mb-1">Last Interaction</p>
                                        <p className="text-sm font-black text-gray-800">
                                            {history.summary.lastVisit || history.summary.lastAdmission 
                                                ? formatDate(history.summary.lastVisit > history.summary.lastAdmission ? history.summary.lastVisit : history.summary.lastAdmission) 
                                                : 'None'}
                                        </p>
                                    </div>
                                    <div className="bg-white border border-gray-100 p-4 rounded-none shadow-sm text-center">
                                        <p className="text-[10px] text-gray-400 font-black uppercase tracking-widest mb-1">Blood Group</p>
                                        <p className="text-sm font-black text-red-600 uppercase">{patient.bloodGroup ? (bloodGroupDisplayMap[patient.bloodGroup] || patient.bloodGroup) : 'NA'}</p>
                                    </div>
                                </div>
                            )}

                            {historyLoading ? (
                                <div className="flex flex-col items-center justify-center py-24">
                                    <Loader2 className="w-10 h-10 text-blue-600 animate-spin" />
                                    <p className="mt-4 text-gray-500 font-bold tracking-tight">Compiling medical history...</p>
                                </div>
                            ) : ((history?.visits && history.visits.length > 0) || (history?.admissions && history.admissions.length > 0)) ? (
                                <div className="space-y-6 max-w-4xl mx-auto pb-8">
                                    {/* Combine Visits and Admissions into a single chronological timeline if needed, 
                                        but for now we can show them as separate sections or mixed by date. 
                                        Let's sort them together. */}
                                    {[
                                        ...(history.visits || []).map((v: any) => ({ ...v, type: 'OP' })),
                                        ...(history.admissions || []).map((a: any) => ({ ...a, type: 'IP', visitDate: a.admissionDate }))
                                    ].sort((a, b) => new Date(b.visitDate).getTime() - new Date(a.visitDate).getTime())
                                    .map((interaction: any, idx: number, array: any[]) => (
                                        <div key={interaction.id} className="relative pl-8 pb-10 last:pb-0">
                                            {/* Timeline Line */}
                                            {idx !== array.length - 1 && (
                                                <div className="absolute left-[15px] top-8 bottom-0 w-0.5 bg-gray-100" />
                                            )}

                                            {/* Timeline Node */}
                                            <div className={`absolute left-0 top-0 w-8 h-8 rounded-full flex items-center justify-center border-4 border-white shadow-sm z-10 ${
                                                interaction.type === 'IP' ? 'bg-indigo-600' : (interaction.status === 'COMPLETED' ? 'bg-green-500' : 'bg-blue-500')
                                            }`}>
                                                {interaction.type === 'IP' ? <Activity className="w-3 h-3 text-white" /> : <div className="w-2 h-2 bg-white rounded-full" />}
                                            </div>

                                            <div className="bg-white border border-gray-100 rounded-none overflow-hidden shadow-sm hover:shadow-md transition-shadow">
                                                {/* Interaction Header */}
                                                <div
                                                    onClick={() => {
                                                        if (interaction.type === 'OP') setSelectedVisitId(interaction.id);
                                                        else if (interaction.type === 'IP') router.push(`/ip/admissions/${interaction.id}`);
                                                    }}
                                                    className="p-4 flex items-center justify-between bg-white cursor-pointer hover:bg-gray-50 transition-colors group border-b border-transparent hover:border-gray-100"
                                                >
                                                    <div className="flex items-center gap-4">
                                                        <div className="flex flex-col">
                                                            <span className="text-sm font-black text-gray-900 group-hover:text-blue-700 transition-colors uppercase tracking-tight">
                                                                {interaction.type === 'IP' ? 'In-Patient Admission' : 'Out-Patient Visit'}
                                                            </span>
                                                            <span className="text-[11px] text-gray-500 flex items-center gap-1 font-bold italic">
                                                                <Clock className="w-3 h-3" /> {formatDate(interaction.visitDate)}
                                                            </span>
                                                        </div>
                                                        <div className="h-8 w-px bg-gray-100" />
                                                        <div className="flex items-center gap-2">
                                                            <div className={`w-8 h-8 ${interaction.type === 'IP' ? 'bg-indigo-50' : 'bg-blue-50'} rounded-full flex items-center justify-center group-hover:bg-blue-100 transition-colors`}>
                                                                {interaction.type === 'IP' ? <UserCheck className="w-4 h-4 text-indigo-600" /> : <Stethoscope className="w-4 h-4 text-blue-600" />}
                                                            </div>
                                                            <div>
                                                                <p className="text-sm font-bold text-gray-800">
                                                                    {interaction.doctor ? `Dr. ${interaction.doctor.firstName} ${interaction.doctor.lastName}` : 'Unassigned Doctor'}
                                                                </p>
                                                                <p className={`text-[10px] ${interaction.type === 'IP' ? 'text-indigo-600' : 'text-blue-600'} font-extrabold uppercase`}>
                                                                    {interaction.doctor?.specialization || (interaction.type === 'IP' ? 'In-Patient Care' : 'Clinical Consult')}
                                                                </p>
                                                            </div>
                                                        </div>
                                                    </div>
                                                    <div className="flex items-center gap-4">
                                                        <span className={`px-3 py-1 rounded-full text-[10px] font-black border uppercase tracking-wider ${getStatusColor(interaction.status)}`}>
                                                            {interaction.status}
                                                        </span>
                                                        <ChevronRight className="w-5 h-5 text-gray-300 group-hover:text-blue-500 transition-colors" />
                                                    </div>
                                                </div>

                                                {/* Visit/Admission Breakdown Details */}
                                                <div className="px-4 pb-4 space-y-4">
                                                    {interaction.type === 'IP' && (
                                                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mt-2">
                                                            <div className="bg-slate-50 p-3 rounded-none border border-slate-100">
                                                                <p className="text-[10px] font-black text-slate-400 uppercase mb-1">Stay Details</p>
                                                                <div className="space-y-1">
                                                                    <p className="text-xs font-bold text-slate-700">Room: {interaction.roomNumber} • Bed: {interaction.bedNumber}</p>
                                                                    <p className="text-[10px] text-slate-500">Admitted: {formatDate(interaction.admissionDate)}</p>
                                                                    {interaction.dischargeDate && (
                                                                        <p className="text-[10px] text-emerald-600 font-bold">Discharged: {formatDate(interaction.dischargeDate)}</p>
                                                                    )}
                                                                </div>
                                                            </div>
                                                            {interaction.diagnosis && (
                                                                <div className="bg-blue-50/30 p-3 rounded-none border border-blue-50">
                                                                    <p className="text-[10px] font-black text-blue-800 uppercase mb-1">Primary Diagnosis</p>
                                                                    <p className="text-xs font-medium text-blue-900 leading-relaxed">{interaction.diagnosis}</p>
                                                                </div>
                                                            )}
                                                        </div>
                                                    )}

                                                    {/* Diagnostics Section */}
                                                    {interaction.diagnosticOrders?.length > 0 && (
                                                        <div className="bg-blue-50/50 rounded-none p-3 border border-blue-50">
                                                            <h4 className="text-[10px] font-black text-blue-800 uppercase tracking-widest mb-2 flex items-center gap-1.5">
                                                                <FileSearch className="w-3.5 h-3.5" /> Diagnostics ({interaction.diagnosticOrders.reduce((acc: number, o: any) => acc + o.items.length, 0)})
                                                            </h4>
                                                            <div className="space-y-1.5">
                                                                {interaction.diagnosticOrders.flatMap((order: any) =>
                                                                    order.items.map((item: any) => (
                                                                        <div key={item.id} className="flex items-center justify-between text-xs bg-white/60 p-2 rounded-none border border-white/80">
                                                                            <span className="font-bold text-gray-700 capitalize">{item.bodyPart} - {item.scanType}</span>
                                                                            <span className={`px-1.5 py-0.5 rounded text-[9px] font-black uppercase ${getStatusColor(item.status)}`}>
                                                                                {item.status}
                                                                            </span>
                                                                        </div>
                                                                    ))
                                                                )}
                                                            </div>
                                                        </div>
                                                    )}

                                                    {/* Prescriptions / Medications Section */}
                                                    {(interaction.type === 'OP' ? interaction.prescriptions?.length > 0 : interaction.ipMedications?.length > 0) && (
                                                        <div className={`${interaction.type === 'OP' ? 'bg-indigo-50/50 border-indigo-50' : 'bg-purple-50/50 border-purple-50'} rounded-none p-3 border`}>
                                                            <h4 className={`text-[10px] font-black ${interaction.type === 'OP' ? 'text-indigo-800' : 'text-purple-800'} uppercase tracking-widest mb-2 flex items-center gap-1.5`}>
                                                                <Pill className="w-3.5 h-3.5" /> {interaction.type === 'OP' ? 'Prescriptions' : 'IP Medications'} ({interaction.type === 'OP' ? interaction.prescriptions.reduce((acc: number, p: any) => acc + p.items.length, 0) : interaction.ipMedications.length})
                                                            </h4>
                                                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                                                                {interaction.type === 'OP' ? 
                                                                    interaction.prescriptions.flatMap((p: any) =>
                                                                        p.items.map((item: any) => (
                                                                            <div key={item.id} className="flex flex-col bg-white/60 p-2 rounded-none border border-white/80">
                                                                                <span className="font-bold text-gray-800 leading-tight">{item.medicineName}</span>
                                                                                <span className="text-[9px] text-indigo-600 font-bold uppercase mt-0.5">
                                                                                    {item.dosage} • {item.frequency}
                                                                                </span>
                                                                            </div>
                                                                        ))
                                                                    ) : 
                                                                    interaction.ipMedications.map((m: any) => (
                                                                        <div key={m.id} className="flex flex-col bg-white/60 p-2 rounded-none border border-white/80">
                                                                            <span className="font-bold text-gray-800 leading-tight">{m.medicineName}</span>
                                                                            <span className="text-[9px] text-purple-600 font-bold uppercase mt-0.5">
                                                                                {m.dosage} • {m.frequency} • {m.route}
                                                                            </span>
                                                                        </div>
                                                                    ))
                                                                }
                                                            </div>
                                                        </div>
                                                    )}

                                                    {/* Nursing Notes Section (IP Only) */}
                                                    {interaction.type === 'IP' && interaction.nursingNotes?.length > 0 && (
                                                        <div className="bg-emerald-50/50 rounded-none p-3 border border-emerald-50">
                                                            <h4 className="text-[10px] font-black text-emerald-800 uppercase tracking-widest mb-2 flex items-center gap-1.5">
                                                                <FileText className="w-3.5 h-3.5" /> Clinical Notes ({interaction.nursingNotes.length})
                                                            </h4>
                                                            <div className="space-y-2">
                                                                {interaction.nursingNotes.slice(0, 3).map((note: any) => (
                                                                    <div key={note.id} className="bg-white/60 p-2 rounded-none border border-white/80">
                                                                        <div className="flex justify-between items-center mb-1">
                                                                            <span className="text-[9px] font-black text-emerald-600 uppercase tracking-tighter">{formatDate(note.noteDate)} @ {note.noteTime}</span>
                                                                            <span className="text-[9px] text-slate-400 font-medium">By: {note.recordedBy || 'Nurse'}</span>
                                                                        </div>
                                                                        <p className="text-[11px] text-slate-700 leading-snug line-clamp-2">{note.note}</p>
                                                                    </div>
                                                                ))}
                                                                {interaction.nursingNotes.length > 3 && (
                                                                    <p className="text-[9px] text-center text-slate-400 font-bold uppercase mt-1">+ {interaction.nursingNotes.length - 3} more notes</p>
                                                                )}
                                                            </div>
                                                        </div>
                                                    )}
                                                </div>
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            ) : (
                                <div className="text-center py-32 border-2 border-dashed border-gray-100 rounded-3xl">
                                    <div className="w-20 h-20 bg-gray-50 rounded-full flex items-center justify-center mx-auto mb-6">
                                        <BadgeCheck className="w-10 h-10 text-gray-200" />
                                    </div>
                                    <h3 className="text-xl font-bold text-gray-800">No medical history found</h3>
                                    <p className="text-gray-400 mt-1 max-w-xs mx-auto">Total consultations, prescriptions, and clinical data will appear here once recorded.</p>
                                </div>
                            )}
                        </div>
                    ) : activeTab === 'billing' ? (
                        <div className="p-0 overflow-hidden text-slate-900">
                            {historyLoading ? (
                                <div className="flex flex-col items-center justify-center py-24">
                                    <Loader2 className="w-8 h-8 text-blue-600 animate-spin" />
                                    <p className="mt-4 text-gray-500 font-medium text-sm">Loading ledger...</p>
                                </div>
                            ) : (
                                <div className="space-y-6 pb-8">
                                    {/* Billing Summary Cards */}
                                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4 p-6 bg-slate-50 border-b border-slate-100">
                                        <div className="bg-white p-4 rounded-none border border-slate-200 shadow-sm">
                                            <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1">Total Paid</p>
                                            <p className="text-2xl font-black text-emerald-600">
                                                {formatCurrency(history?.bills?.filter((b: any) => b.paymentStatus === 'PAID').reduce((sum: number, b: any) => sum + Number(b.totalAmount), 0) || 0)}
                                            </p>
                                        </div>
                                        <div className="bg-white p-4 rounded-none border border-amber-200 shadow-sm">
                                            <p className="text-[10px] font-black text-amber-500 uppercase tracking-widest mb-1">Pending at Cashier</p>
                                            <p className="text-2xl font-black text-amber-600">
                                                {formatCurrency(history?.summary?.pendingBillingAmount || 0)}
                                            </p>
                                        </div>
                                        <div className="bg-white p-4 rounded-none border border-blue-200 shadow-sm">
                                            <p className="text-[10px] font-black text-blue-400 uppercase tracking-widest mb-1">Active Stay Estimate</p>
                                            <p className="text-2xl font-black text-blue-600">
                                                {formatCurrency(history?.activeAdmissionEstimate?.totalEstimated || 0)}
                                            </p>
                                        </div>
                                    </div>

                                    {/* Pending Requests Section */}
                                    {history?.pendingRequests && history.pendingRequests.length > 0 && (
                                        <div className="px-6">
                                            <h3 className="text-xs font-black text-amber-600 uppercase tracking-widest mb-4 flex items-center gap-2">
                                                <AlertCircle className="w-4 h-4" /> Pending Payment Requests ({history.pendingRequests.length})
                                            </h3>
                                            <div className="grid grid-cols-1 gap-3">
                                                {history.pendingRequests.map((req: any) => (
                                                    <div key={req.id} className="bg-white border-2 border-amber-100 rounded-none p-4 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 hover:border-amber-200 transition-colors shadow-sm">
                                                        <div className="flex items-center gap-4">
                                                            <div className="w-10 h-10 bg-amber-50 rounded-full flex items-center justify-center">
                                                                <CreditCard className="w-5 h-5 text-amber-600" />
                                                            </div>
                                                            <div>
                                                                <p className="text-xs font-black text-slate-900 uppercase">
                                                                    {req.requestType?.replace(/_/g, ' ') || 'Payment Request'}
                                                                </p>
                                                                <p className="text-[10px] font-bold text-slate-400 mt-0.5 uppercase tracking-tighter">REF: {req.requestNumber}</p>
                                                                <p className="text-[10px] text-slate-500 font-medium mt-1 italic">Issued: {formatDate(req.createdAt)}</p>
                                                            </div>
                                                        </div>
                                                        <div className="flex items-center gap-3 w-full sm:w-auto justify-between sm:justify-end">
                                                            <div className="text-right">
                                                                <p className="text-lg font-black text-amber-600 line-height-1">
                                                                    {formatCurrency(req.amount)}
                                                                </p>
                                                                <span className="text-[9px] font-black bg-amber-100 text-amber-700 px-2 py-0.5 rounded uppercase leading-none">Awaiting Cashier</span>
                                                            </div>
                                                            <ChevronRight className="w-5 h-5 text-amber-300 hidden sm:block" />
                                                        </div>
                                                    </div>
                                                ))}
                                            </div>
                                        </div>
                                    )}

                                    {/* Active Admission Estimate Details */}
                                    {history?.activeAdmissionEstimate && (
                                        <div className="px-6">
                                            <h3 className="text-xs font-black text-blue-600 uppercase tracking-widest mb-4 flex items-center gap-2">
                                                <Activity className="w-4 h-4" /> Active Admission - Charges to Date
                                            </h3>
                                            <div className="bg-slate-900 text-white rounded-none p-6 shadow-xl relative overflow-hidden">
                                                <div className="absolute top-0 right-0 w-32 h-32 bg-blue-500/10 rounded-full -mr-16 -mt-16 blur-2xl" />
                                                <div className="flex flex-col md:flex-row justify-between gap-6 relative z-10">
                                                    <div className="space-y-4 flex-1">
                                                        <div>
                                                            <p className="text-[10px] font-black text-blue-300 uppercase tracking-widest mb-2">Charge Breakdown (Estimated)</p>
                                                            <div className="grid grid-cols-2 gap-x-8 gap-y-2">
                                                                <div className="flex justify-between border-b border-white/10 pb-1">
                                                                    <span className="text-xs text-white/60">Room & Bed ({history.activeAdmissionEstimate.days} days)</span>
                                                                    <span className="text-xs font-bold">{formatCurrency(history.activeAdmissionEstimate.roomCharges)}</span>
                                                                </div>
                                                                <div className="flex justify-between border-b border-white/10 pb-1">
                                                                    <span className="text-xs text-white/60">Medications</span>
                                                                    <span className="text-xs font-bold">{formatCurrency(history.activeAdmissionEstimate.medicationCharges)}</span>
                                                                </div>
                                                                <div className="flex justify-between border-b border-white/10 pb-1">
                                                                    <span className="text-xs text-white/60">Procedures</span>
                                                                    <span className="text-xs font-bold">{formatCurrency(history.activeAdmissionEstimate.procedureCharges)}</span>
                                                                </div>
                                                                <div className="flex justify-between border-b border-white/10 pb-1">
                                                                    <span className="text-xs text-white/60">Diagnostics</span>
                                                                    <span className="text-xs font-bold">{formatCurrency(history.activeAdmissionEstimate.diagnosticCharges)}</span>
                                                                </div>
                                                            </div>
                                                        </div>
                                                        <div className="flex items-center gap-2 text-[10px] text-blue-400 font-bold bg-blue-500/10 px-3 py-2 rounded-none border border-blue-500/20">
                                                            <AlertCircle className="w-3 h-3" />
                                                            <span>Note: Estimates are based on current clinical recording and may change upon final discharge review.</span>
                                                        </div>
                                                    </div>
                                                    <div className="md:w-px md:h-24 bg-white/10" />
                                                    <div className="flex flex-col justify-center items-end">
                                                        <p className="text-[10px] font-black text-blue-300 uppercase tracking-widest mb-1">Current Estimated Total</p>
                                                        <p className="text-4xl font-black text-white">{formatCurrency(history.activeAdmissionEstimate.totalEstimated)}</p>
                                                        <span className="text-[10px] font-bold text-white/40 mt-1">Calculated from {formatDate(new Date().toISOString())}</span>
                                                    </div>
                                                </div>
                                            </div>
                                        </div>
                                    )}

                                    {/* Finalized Invoices Table */}
                                    <div className="px-6">
                                        <h3 className="text-xs font-black text-slate-400 uppercase tracking-widest mb-4 flex items-center gap-2">
                                            <Receipt className="w-4 h-4" /> Finalized Invoices & Ledger
                                        </h3>
                                        <div className="bg-white border border-slate-100 rounded-none overflow-hidden shadow-sm">
                                            {history?.bills && history.bills.length > 0 ? (
                                                <div className="overflow-x-auto">
                                                    <table className="w-full text-left border-collapse">
                                                        <thead>
                                                            <tr className="bg-slate-50 border-b border-slate-100">
                                                                <th className="px-6 py-4 text-[10px] font-black text-slate-400 uppercase tracking-widest">Date / Invoice #</th>
                                                                <th className="px-6 py-4 text-[10px] font-black text-slate-400 uppercase tracking-widest">Description</th>
                                                                <th className="px-6 py-4 text-[10px] font-black text-slate-400 uppercase tracking-widest text-center">Status</th>
                                                                <th className="px-6 py-4 text-[10px] font-black text-slate-400 uppercase tracking-widest text-right">Amount</th>
                                                                <th className="px-6 py-4 text-[10px] font-black text-slate-400 uppercase tracking-widest text-right">Action</th>
                                                            </tr>
                                                        </thead>
                                                        <tbody className="divide-y divide-slate-50">
                                                            {history.bills.map((bill: any) => (
                                                                <tr key={bill.id} className="hover:bg-indigo-50/30 transition-colors group">
                                                                    <td className="px-6 py-4 whitespace-nowrap">
                                                                        <p className="text-xs font-black text-slate-900 leading-none">
                                                                            {formatDate(bill.createdAt || bill.billDate)}
                                                                        </p>
                                                                        <p className="text-[10px] font-bold text-slate-400 mt-1 uppercase tracking-tighter">#{bill.billNumber}</p>
                                                                    </td>
                                                                    <td className="px-6 py-4">
                                                                        {bill.items && bill.items.length > 0 ? (
                                                                            <p className="text-xs font-bold text-slate-600 truncate max-w-[200px]">
                                                                                {bill.items[0].description || bill.items[0].itemName}
                                                                                {bill.items.length > 1 && <span className="text-slate-400 ml-1"> (+{bill.items.length - 1} more)</span>}
                                                                            </p>
                                                                        ) : (
                                                                            <span className="text-xs text-slate-400 italic">No items</span>
                                                                        )}
                                                                    </td>
                                                                    <td className="px-6 py-4 text-center">
                                                                        <span className={`inline-block px-2 py-0.5 rounded text-[9px] font-black uppercase tracking-wider border ${getStatusColor(bill.paymentStatus)}`}>
                                                                            {bill.paymentStatus}
                                                                        </span>
                                                                    </td>
                                                                    <td className="px-6 py-4 text-right">
                                                                        <p className="text-sm font-black text-slate-900">
                                                                            {formatCurrency(bill.totalAmount)}
                                                                        </p>
                                                                    </td>
                                                                    <td className="px-6 py-4 text-right">
                                                                        <button
                                                                            onClick={() => handleViewInvoice(bill.id)}
                                                                            disabled={billLoadingId === bill.id}
                                                                            className="text-indigo-600 hover:text-indigo-800 transition-colors"
                                                                        >
                                                                            {billLoadingId === bill.id ? (
                                                                                <Loader2 className="w-4 h-4 animate-spin inline" />
                                                                            ) : (
                                                                                <ChevronRight className="w-5 h-5 ml-auto group-hover:translate-x-1 transition-transform" />
                                                                            )}
                                                                        </button>
                                                                    </td>
                                                                </tr>
                                                            ))}
                                                        </tbody>
                                                    </table>
                                                </div>
                                            ) : (
                                                <div className="text-center py-12">
                                                    <div className="w-12 h-12 bg-slate-50 rounded-full flex items-center justify-center mx-auto mb-3">
                                                        <Receipt className="w-6 h-6 text-slate-300" />
                                                    </div>
                                                    <p className="text-slate-400 text-sm font-medium">No finalized invoices found.</p>
                                                </div>
                                            )}
                                        </div>
                                    </div>

                                    {/* Past Cashier Payments Section */}
                                    {history?.paidRequests && history.paidRequests.length > 0 && (
                                        <div className="px-6">
                                            <h3 className="text-xs font-black text-emerald-600 uppercase tracking-widest mb-4 flex items-center gap-2">
                                                <CreditCard className="w-4 h-4" /> Past Cashier Payments ({history.paidRequests.length})
                                            </h3>
                                            <div className="bg-white border border-slate-100 rounded-none overflow-hidden shadow-sm">
                                                <div className="overflow-x-auto">
                                                    <table className="w-full text-left border-collapse">
                                                        <thead>
                                                            <tr className="bg-slate-50 border-b border-slate-100">
                                                                <th className="px-6 py-3 text-[10px] font-black text-slate-400 uppercase tracking-widest">Date / Ref</th>
                                                                <th className="px-6 py-3 text-[10px] font-black text-slate-400 uppercase tracking-widest">Type</th>
                                                                <th className="px-6 py-3 text-[10px] font-black text-slate-400 uppercase tracking-widest text-center">Mode</th>
                                                                <th className="px-6 py-3 text-[10px] font-black text-slate-400 uppercase tracking-widest text-right">Amount</th>
                                                            </tr>
                                                        </thead>
                                                        <tbody className="divide-y divide-slate-50">
                                                            {history.paidRequests.map((req: any) => (
                                                                <tr key={req.id} className="hover:bg-emerald-50/30 transition-colors">
                                                                    <td className="px-6 py-3 whitespace-nowrap">
                                                                        <p className="text-xs font-bold text-slate-900 leading-none">
                                                                            {formatDate(req.confirmedAt || req.createdAt)}
                                                                        </p>
                                                                        <p className="text-[9px] font-bold text-slate-400 mt-1 uppercase">#{req.requestNumber}</p>
                                                                    </td>
                                                                    <td className="px-6 py-3">
                                                                        <p className="text-xs font-black text-slate-600 uppercase">
                                                                            {req.requestType?.replace(/_/g, ' ')}
                                                                        </p>
                                                                    </td>
                                                                    <td className="px-6 py-3 text-center">
                                                                        <span className="inline-block px-1.5 py-0.5 rounded text-[9px] font-black uppercase bg-slate-100 text-slate-600 border border-slate-200">
                                                                            {req.paymentMode || 'N/A'}
                                                                        </span>
                                                                    </td>
                                                                    <td className="px-6 py-3 text-right">
                                                                        <p className="text-sm font-black text-emerald-600">
                                                                            {formatCurrency(req.amount)}
                                                                        </p>
                                                                    </td>
                                                                </tr>
                                                            ))}
                                                        </tbody>
                                                    </table>
                                                </div>
                                            </div>
                                        </div>
                                    )}
                                </div>
                            )}
                        </div>
                    ) : null}
                </div>

                {/* Footer Actions */}
                <div className="p-6 border-t shrink-0 bg-white shadow-[0_-4px_6px_-1px_rgba(0,0,0,0.05)] rounded-b-xl flex justify-between items-center z-10">
                    <button
                        onClick={onClose}
                        className="px-8 py-2.5 bg-gray-900 text-white rounded-none hover:bg-black font-extrabold text-sm shadow-md transition active:scale-95"
                    >
                        Close Portal
                    </button>
                </div>

                {/* Full-screen Invoice Overlay */}
                {selectedBillData && (
                    <div className="fixed inset-0 z-[60] bg-white flex flex-col animate-in fade-in zoom-in-95 duration-200">
                        <div className="bg-white px-6 py-4 flex justify-between items-center shadow-sm border-b shrink-0 hide-on-print print:hidden">
                            <div className="flex items-center gap-3">
                                <button
                                    onClick={() => setSelectedBillData(null)}
                                    className="p-2 hover:bg-gray-100 rounded-none transition-colors text-gray-500 hover:text-gray-800"
                                >
                                    <X className="w-5 h-5" />
                                </button>
                                <h3 className="font-bold text-gray-800 text-lg">Invoice Preview</h3>
                            </div>
                            <div className="flex items-center gap-4">
                                <span className="text-sm text-gray-400 font-medium hidden sm:inline-block">
                                    Press <kbd className="px-2 py-1 bg-gray-50 border border-gray-200 rounded text-xs font-mono font-bold text-gray-500 mx-1 shadow-sm">ESC</kbd> to go back
                                </span>
                                <button
                                    onClick={() => setSelectedBillData(null)}
                                    className="px-4 py-1.5 bg-gray-100 text-gray-700 text-sm font-bold rounded-none hover:bg-gray-200 transition"
                                >
                                    Return to Patient File
                                </button>
                            </div>
                        </div>
                        <div className="flex-1 overflow-y-auto bg-gray-100/50">
                            <Invoice bill={selectedBillData} />
                        </div>
                    </div>
                )}

                {/* Full-screen OP Visit Details Overlay */}
                {selectedVisitId && (
                    <div className="fixed inset-0 z-[60] bg-white flex flex-col animate-in fade-in zoom-in-95 duration-200">
                        <div className="flex-1 overflow-y-auto">
                            <OPVisitDetails visitId={selectedVisitId} onBack={() => setSelectedVisitId(null)} />
                        </div>
                    </div>
                )}

                {/* Full-screen Profile Editor Overlay */}
                {editingStep !== null && (
                    <div className="fixed inset-0 z-[60] bg-white flex flex-col animate-in fade-in zoom-in-95 duration-200">
                        <div className="flex-1 overflow-y-auto">
                            <PatientRegistrationForm
                                patientId={patientId}
                                initialStep={editingStep}
                                onSuccess={() => {
                                    setEditingStep(null);
                                    window.location.reload(); // Hard reload or trigger a refetch - user state may vary. Wait, we can trigger refetch.
                                }}
                                onCancel={() => setEditingStep(null)}
                            />
                        </div>
                    </div>
                )}
            </div>
        </div>
    );
}
