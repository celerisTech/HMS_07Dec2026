/* eslint-disable @typescript-eslint/no-explicit-any, @typescript-eslint/no-unused-vars, react-hooks/exhaustive-deps */
'use client';
import { Suspense } from 'react';
import dynamic from 'next/dynamic';

import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { format } from 'date-fns';
import {
  Clipboard, Activity, Pill, Stethoscope, FileText,
  CheckCircle, ArrowLeft, RefreshCw, Building, Bed, Receipt,
  User, Calendar, Phone, AlertTriangle, Plus,
  Heart, Zap, XCircle, Clock, Scissors, FileCheck, ShieldCheck, ShieldAlert,
  MessageSquare, FileSpreadsheet, Printer, ChevronRight, ChevronLeft, ChevronDown, Baby, AlertCircle,
  Layers, MoreHorizontal, Search
} from 'lucide-react';
import { formatCurrency } from '@/lib/utils/format';
import OverviewTab from './components/OverviewTab';
import StandardHeader from "@/app/components/StandardHeader";
import { printStandardHospitalForm } from "@/lib/reports/form-generator";
import { hmsStore } from '@/lib/services/store.service';
import { authService } from '@/lib/services/auth.service';
import { toast } from 'sonner';

// Lazy-loaded heavy tabs and modals to reduce initial bundle size [Phase 8]
const VitalsTab = dynamic(() => import('./components/VitalsTab'), { ssr: false });
const TreatmentTab = dynamic(() => import('./components/TreatmentTab'), { ssr: false });
const NotesTab = dynamic(() => import('./components/NotesTab'), { ssr: false });
const DoctorNotesTab = dynamic(() => import('./components/DoctorNotesTab'), { ssr: false });
const SurgicalNotesTab = dynamic(() => import('./components/SurgicalNotesTab'), { ssr: false });
const DischargeTab = dynamic(() => import('./components/DischargeTab'), { ssr: false });
const DiagnosticsTab = dynamic(() => import('./components/DiagnosticsTab'), { ssr: false });
const ConsentTab = dynamic(() => import('./components/ConsentTab'), { ssr: false });
const RiskAssessmentTab = dynamic(() => import('./components/RiskAssessmentTab'), { ssr: false });
const ClinicalAuditTab = dynamic(() => import('./components/ClinicalAuditTab'), { ssr: false });
const StandardFormsWorkspaceTab = dynamic(() => import('./components/StandardFormsWorkspaceTab'), { ssr: false });
const ConsultantVisitingCardTab = dynamic(() => import('./components/ConsultantVisitingCardTab'), { ssr: false });
const BedsideEquipmentTab = dynamic(() => import('./components/BedsideEquipmentTab'), { ssr: false });
const ProcedureSheetTab = dynamic(() => import('./components/ProcedureSheetTab'), { ssr: false });
const NewBornCaseSheetModal = dynamic(() => import("@/app/components/pediatrics/NewBornCaseSheetModal"), { ssr: false });
const ConsultantVisitingCardModal = dynamic(() => import('@/app/components/ip/ConsultantVisitingCardModal'), { ssr: false });

export type TabCategory = 'ALL' | 'CLINICAL' | 'NURSING' | 'MONITORING' | 'ADMIN';

interface TabItem {
  id: string;
  label: string;
  shortLabel?: string;
  icon?: any;
  tag?: string;
  category: TabCategory;
  description?: string;
}

const IP_TABS: TabItem[] = [
  { id: 'overview', label: 'Summary', shortLabel: 'Summary', icon: Clipboard, category: 'ALL' },

  // ── Clinical & Doctor Examination ──
  { id: 'form-RH006', label: 'RH/006 IP Initial Exam', shortLabel: 'IP Initial Exam', icon: Stethoscope, tag: 'DR', category: 'CLINICAL' },
  { id: 'form-RH007', label: 'RH/007 Doctor Progress Notes', shortLabel: 'Doctor Progress', icon: Stethoscope, tag: 'DR', category: 'CLINICAL' },
  { id: 'surgical-notes', label: 'Surgical Notes', shortLabel: 'Surgical (OT)', icon: Scissors, tag: 'OT', category: 'CLINICAL' },

  // ── Inpatient Nursing & Medication Administration ──
  { id: 'form-RH008', label: 'RH/008 Nurse Initial Assessment', shortLabel: 'Nurse Initial', icon: FileText, tag: 'NURSE', category: 'NURSING' },
  { id: 'form-RH009', label: 'RH/009 Nurses Notes (24/7)', shortLabel: 'Nurses Notes', icon: FileText, tag: 'NURSE', category: 'NURSING' },
  { id: 'form-RH012', label: 'RH/012 Drug Chart (MAR)', shortLabel: 'Drug Chart (MAR)', icon: Pill, tag: 'MAR', category: 'NURSING' },
  { id: 'consultant-visiting-card', label: 'Consultant Visiting Card', shortLabel: 'Doctor Rounds', icon: Stethoscope, tag: 'ROUNDS', category: 'NURSING' },
  { id: 'bedside-equipment', label: 'Bedside Equipment Sheet', shortLabel: 'Equipment', icon: Activity, tag: 'HOURLY', category: 'NURSING' },
  { id: 'procedure-sheet', label: 'Procedure Sheet', shortLabel: 'Procedures', icon: Stethoscope, tag: 'QTY/HR', category: 'NURSING' },

  // ── Monitoring, Vitals & Diagnostics ──
  { id: 'form-RH010', label: 'RH/010 Hourly Vitals', shortLabel: 'Hourly Vitals', icon: Activity, tag: 'VITALS', category: 'MONITORING' },
  { id: 'form-RH011', label: 'RH/011 Graphic TPR Sheet', shortLabel: 'Graphic TPR', icon: Activity, tag: 'TPR', category: 'MONITORING' },
  { id: 'form-RH013', label: 'RH/013 Fluid Balance (I/O)', shortLabel: 'Fluid Balance', icon: Activity, tag: 'I/O', category: 'MONITORING' },
  { id: 'form-RH014', label: 'RH/014 Diabetic Chart', shortLabel: 'Diabetic Chart', icon: Activity, tag: 'SUGAR', category: 'MONITORING' },
  { id: 'form-RH030', label: 'RH/030 Lab & Diagnostics Log', shortLabel: 'Diagnostics Log', icon: Activity, tag: 'LAB', category: 'MONITORING' },

  // ── Legal, Consents, Billing & Discharge ──
  { id: 'consents', label: 'Digital E-Consents', shortLabel: 'E-Consents', icon: FileCheck, tag: 'PRE.2', category: 'ADMIN' },
  { id: 'risk-assessment', label: 'Risk Assessment', shortLabel: 'Risk Assessment', icon: ShieldAlert, tag: 'PSQ.3', category: 'ADMIN' },
  { id: 'discharge', label: 'Discharge Summary', shortLabel: 'Discharge', icon: CheckCircle, category: 'ADMIN' },
  { id: 'audit-trail', label: 'Audit Log', shortLabel: 'Audit Trail', icon: ShieldCheck, tag: 'IMS.4', category: 'ADMIN' },
  { id: 'standard-forms', label: 'All NABH Standard Forms', shortLabel: 'All 40 Forms', icon: FileSpreadsheet, tag: 'ALL 40', category: 'ADMIN' },
];

const TAB_CATEGORIES = [
  { id: 'ALL' as const, label: 'All Workspaces', icon: Layers },
  { id: 'CLINICAL' as const, label: 'Doctor & Rounds', icon: Stethoscope },
  { id: 'NURSING' as const, label: 'Nursing & MAR', icon: Pill },
  { id: 'MONITORING' as const, label: 'Vitals & Labs', icon: Activity },
  { id: 'ADMIN' as const, label: 'Records & Billing', icon: FileCheck },
];

// ── Left Sidebar Navigation Sections (Doctor & Nurse Frequent Forms) ──
const SIDEBAR_SECTIONS = [
  {
    title: 'DOCTOR WORKSPACE',
    items: [
      { id: 'form-RH006', label: 'IP Initial Medical Exam', icon: Activity, badge: 'RH/006' },
      { id: 'form-RH007', label: 'Daily Doctor Progress', icon: Stethoscope, badge: 'SOAP' },
      { id: 'surgical-notes', label: 'Surgical & OT Records', icon: Scissors, badge: 'OT' },
    ]
  },
  {
    title: 'NURSING & BEDSIDE',
    items: [
      { id: 'form-RH008', label: 'Nurse Initial Assessment', icon: FileText, badge: 'RH/008' },
      { id: 'form-RH012', label: 'Drug Chart (MAR)', icon: Pill, badge: '24/7 Meds' },
      { id: 'form-RH010', label: 'Hourly Vitals & TPR', icon: Heart, badge: 'Vitals' },
      { id: 'form-RH009', label: 'Nurses Notes (24/7)', icon: FileText, badge: 'Nurse' },
      { id: 'form-RH013', label: 'Fluid Balance (I/O)', icon: Activity, badge: 'I/O' },
      { id: 'form-RH014', label: 'Diabetic Sugar Chart', icon: Zap, badge: 'Sugar' },
      { id: 'consultant-visiting-card', label: 'Consultant Visiting Card', icon: Stethoscope, badge: 'ROUNDS' },
      { id: 'bedside-equipment', label: 'Bedside Equipment Sheet', icon: Activity, badge: 'Hourly' },
      { id: 'procedure-sheet', label: 'Procedure Sheet', icon: Stethoscope, badge: 'Qty / Hr' },
    ]
  },
  {
    title: 'LABS & DIAGNOSTICS',
    items: [
      { id: 'form-RH030', label: 'Lab & Diagnostics Log', icon: Activity, badge: 'Labs' },
    ]
  },
  {
    title: 'BILLING & CLEARANCE',
    items: [
      { id: 'overview', label: 'Patient Stay Summary', icon: Clipboard, badge: 'Overview' },
      { id: 'discharge', label: 'Discharge Summary', icon: CheckCircle, badge: 'NABH' },
      { id: 'consents', label: 'Digital E-Consents', icon: FileCheck, badge: 'Consent' },
      { id: 'audit-trail', label: 'Clinical Audit Trail', icon: ShieldCheck, badge: 'Audit' },
      { id: 'standard-forms', label: 'All 40 NABH Forms', icon: FileSpreadsheet, badge: 'Forms' },
    ]
  }
];

function AdmissionDetailsContent({ params }: { params: { id: string } }) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const returnUrl = searchParams.get('returnUrl');
  const tabParam = searchParams.get('tab');

  const resolveInitialTab = (tab: string | null): string => {
    if (!tab) return 'form-RH006';
    if (tab === 'form-RH006' || tab === 'initial-exam' || tab === 'rh006' || tab === 'RH006' || tab === 'treatment') return 'form-RH006';
    if (tab === 'form-RH007' || tab === 'doctor-notes' || tab === 'rh007' || tab === 'RH007') return 'form-RH007';
    if (tab === 'form-RH008' || tab === 'nursing-assessment' || tab === 'rh008' || tab === 'RH008') return 'form-RH008';
    if (tab === 'form-RH009' || tab === 'notes' || tab === 'rh009' || tab === 'RH009') return 'form-RH009';
    if (tab === 'form-RH010' || tab === 'vitals' || tab === 'rh010' || tab === 'RH010') return 'form-RH010';
    if (tab === 'form-RH011' || tab === 'tpr' || tab === 'rh011' || tab === 'RH011') return 'form-RH011';
    if (tab === 'form-RH012' || tab === 'mar' || tab === 'drug-chart' || tab === 'rh012' || tab === 'RH012') return 'form-RH012';
    if (tab === 'form-RH013' || tab === 'io' || tab === 'fluid-balance' || tab === 'rh013' || tab === 'RH013') return 'form-RH013';
    if (tab === 'form-RH014' || tab === 'sugar' || tab === 'diabetic' || tab === 'rh014' || tab === 'RH014') return 'form-RH014';
    if (tab === 'form-RH030' || tab === 'diagnostics' || tab === 'labs' || tab === 'rh030' || tab === 'RH030') return 'form-RH030';
    if (['overview', 'discharge', 'consents', 'audit-trail', 'standard-forms', 'surgical-notes', 'risk-assessment'].includes(tab)) return tab;
    return 'form-RH006';
  };

  const [activeTab, setActiveTab] = useState(() => resolveInitialTab(tabParam));

  useEffect(() => {
    if (tabParam) {
      setActiveTab(resolveInitialTab(tabParam));
    }
  }, [tabParam]);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [currentUser, setCurrentUser] = useState<any>(null);
  useEffect(() => {
    setCurrentUser(authService.getCurrentUser());
  }, []);
  const isNurse =
    String(currentUser?.role || '').toUpperCase() === 'NURSE' ||
    String(currentUser?.privilege || '').toUpperCase() === 'NURSE';
  const [admission, setAdmission] = useState<any>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState('');
  const [existingBill, setExistingBill] = useState<any>(null);
  const [showNewBornModal, setShowNewBornModal] = useState(false);
  const [showConsultantVisitingModal, setShowConsultantVisitingModal] = useState(false);

  // Quick Action Modals for Instant Clinical Entry (No tab hunting!)
  const [showQuickVitalsModal, setShowQuickVitalsModal] = useState(false);
  const [savingVitals, setSavingVitals] = useState(false);
  const [quickVitals, setQuickVitals] = useState({
    temperature: '',
    bloodPressure: '',
    pulse: '',
    respiratoryRate: '',
    spO2: '',
    notes: ''
  });

  const [showQuickDoctorNoteModal, setShowQuickDoctorNoteModal] = useState(false);
  const [savingDoctorNote, setSavingDoctorNote] = useState(false);
  const [quickDoctorNote, setQuickDoctorNote] = useState({
    roundType: 'ROUTINE',
    notes: '',
    assessment: '',
    plan: ''
  });

  const [activeCategory, setActiveCategory] = useState<TabCategory>('CLINICAL');

  const handleNavigateBack = useCallback(() => {
    if (returnUrl) {
      router.push(returnUrl);
    } else {
      router.push('/ip/dashboard');
    }
  }, [returnUrl, router]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement;
      if (['INPUT', 'TEXTAREA', 'SELECT'].includes(target?.tagName)) {
        return;
      }
      if (e.key === 'Escape') {
        handleNavigateBack();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [handleNavigateBack]);

  const fetchAdmission = useCallback(async () => {
    try {
      const res = await fetch(`/api/ip/admissions/${params.id}?fresh=true`, { cache: 'no-store' });
      if (!res.ok) throw new Error('Failed to fetch admission details');
      const data = await res.json();
      setAdmission(data);
      hmsStore.set(`ip_admission_${params.id}`, data, 60000);
      setError('');
    } catch (err) {
      if (!hmsStore.get(`ip_admission_${params.id}`)) {
        setAdmission(null);
        setError('Failed to load admission details');
      }
    } finally {
      setLoading(false);
    }
  }, [params.id]);

  const checkExistingBill = async () => {
    try {
      const res = await fetch(`/api/billing/ip/${params.id}`);
      if (res.ok) {
        const data = await res.json();
        if (data.success && data.data) {
          setExistingBill(data.data);
          hmsStore.set(`ip_bill_${params.id}`, data.data, 30000);
        }
      }
    } catch { }
  };

  useEffect(() => {
    // Populate from local cache immediately on client mount
    const cachedAdm = hmsStore.get(`ip_admission_${params.id}`);
    if (cachedAdm) {
      setAdmission(cachedAdm);
      setLoading(false);
    }
    const cachedBill = hmsStore.get(`ip_bill_${params.id}`);
    if (cachedBill) {
      setExistingBill(cachedBill);
    }
    fetchAdmission();
    checkExistingBill();
  }, [params.id, fetchAdmission]);

  const getDaysAdmitted = () => {
    if (!admission?.admissionDate) return 1;
    return Math.max(1, Math.ceil((Date.now() - new Date(admission.admissionDate).getTime()) / (1000 * 60 * 60 * 24)));
  };

  const handleSaveQuickVitals = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingVitals(true);
    try {
      const res = await fetch(`/api/ip/admissions/${params.id}/observations`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          observationDate: new Date().toISOString(),
          temperature: quickVitals.temperature || null,
          bloodPressure: quickVitals.bloodPressure || null,
          pulse: quickVitals.pulse || null,
          respiratoryRate: quickVitals.respiratoryRate || null,
          spO2: quickVitals.spO2 || null,
          notes: quickVitals.notes || null,
        })
      });
      if (!res.ok) throw new Error('Failed to save vitals');
      toast.success('Vitals recorded successfully!');
      setShowQuickVitalsModal(false);
      setQuickVitals({ temperature: '', bloodPressure: '', pulse: '', respiratoryRate: '', spO2: '', notes: '' });
      fetchAdmission();
    } catch (err: any) {
      toast.error(err.message || 'Could not record vitals');
    } finally {
      setSavingVitals(false);
    }
  };

  const handleSaveQuickDoctorNote = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!quickDoctorNote.notes.trim()) {
      toast.error('Please enter clinical progress notes');
      return;
    }
    setSavingDoctorNote(true);
    try {
      const res = await fetch(`/api/ip/admissions/${params.id}/doctor-notes`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          dayNumber: getDaysAdmitted() || 1,
          roundDate: new Date().toISOString(),
          roundTime: new Date().toLocaleTimeString('en-US', { hour12: false, hour: '2-digit', minute: '2-digit' }),
          roundType: quickDoctorNote.roundType,
          notes: quickDoctorNote.notes,
          assessment: quickDoctorNote.assessment || null,
          plan: quickDoctorNote.plan || null,
          doctorId: admission?.doctorId || null
        })
      });
      if (!res.ok) throw new Error('Failed to save doctor note');
      toast.success('Clinical progress note saved successfully!');
      setShowQuickDoctorNoteModal(false);
      setQuickDoctorNote({ roundType: 'ROUTINE', notes: '', assessment: '', plan: '' });
      fetchAdmission();
    } catch (err: any) {
      toast.error(err.message || 'Could not record doctor note');
    } finally {
      setSavingDoctorNote(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-[#f8fafc] flex items-center justify-center">
        <div className="text-center">
          <div className="w-10 h-10 border-4 border-teal-600 border-t-transparent rounded-full animate-spin mx-auto mb-3" />
          <p className="text-slate-500 text-xs font-semibold">Loading Inpatient Case Sheet...</p>
        </div>
      </div>
    );
  }

  if (error || !admission) {
    return (
      <div className="min-h-screen bg-[#f8fafc] flex items-center justify-center p-4">
        <div className="text-center bg-white p-8 rounded-none border border-slate-300 shadow-2xs max-w-md w-full">
          <XCircle className="mx-auto mb-3 text-rose-500" size={36} />
          <h2 className="text-sm font-bold text-slate-900 mb-1 uppercase tracking-wide">Admission Record Not Found</h2>
          <p className="text-slate-500 text-xs mb-4">{error || 'Could not load admission details.'}</p>
          <Link href="/ip/dashboard" className="text-teal-600 hover:underline text-xs font-bold">
            ← Back to In-Patient Services
          </Link>
        </div>
      </div>
    );
  }

  const days = getDaysAdmitted();
  const isICU = admission.ward?.wardType === 'ICU';
  const isDischarged = admission.status === 'discharged';
  const isEmergency = admission.admissionType === 'EMERGENCY';
  const isMaternity = admission.admissionType === 'MATERNITY';
  const isMLC = admission.admissionType === 'TRAUMA_MLC' || !!admission.notes?.includes('[MLC_AR:');
  const isConsentPending = !!admission.notes?.includes('Consent Pending');

  const arMatch = admission.notes?.match(/\[MLC_AR:([^\]]+)\]/);
  const arNumber = arMatch ? arMatch[1] : admission.arNumber;

  const patientName = `${admission.patient?.firstName || ''} ${admission.patient?.lastName || ''}`.trim() || 'Patient';
  const patientAge = admission.patient?.age ? `${admission.patient.age} Y` : '—';
  const patientGender = admission.patient?.gender ? admission.patient.gender.charAt(0).toUpperCase() : '—';
  const admissionDateStr = admission.admissionDate ? format(new Date(admission.admissionDate), 'dd MMM yyyy, hh:mm a') : '—';

  return (
    <div className="min-h-screen bg-[#f8fafc] flex flex-col relative text-slate-800 font-sans">
      <StandardHeader onSync={fetchAdmission} isSyncing={loading} />

      {/* ── Consolidated Clinical App Bar & Patient Banner ───────────────── */}
      <div className="bg-white border-b border-slate-200 px-4 sm:px-6 py-2 sticky top-0 z-30 shadow-xs">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-2.5">
          {/* Left: Patient Primary Identity & Ward Context */}
          <div className="flex items-center gap-3 min-w-0">
            <button
              onClick={handleNavigateBack}
              className="p-1.5 text-slate-500 hover:text-slate-800 hover:bg-slate-100 rounded-md transition-colors cursor-pointer shrink-0"
              title="Back (Esc)"
            >
              <ArrowLeft size={16} />
            </button>

            <div className="min-w-0">
              {/* Row 1: Patient Name, Demographics, ID, Status & Alerts */}
              <div className="flex items-center gap-2 flex-wrap">
                <span className="text-sm font-bold text-slate-900 truncate">
                  {patientName}
                </span>

                <span className="text-xs text-slate-500 font-medium">
                  {patientAge} · {patientGender}
                </span>

                <span className="font-mono text-xs font-semibold text-slate-700 bg-slate-100 border border-slate-200 px-1.5 py-0.5 rounded">
                  {admission.patient?.patientId || `IP #${admission.admissionNumber || admission.id?.slice(0, 8)}`}
                </span>

                <span className={`px-2 py-0.5 rounded text-[10.5px] font-semibold uppercase tracking-wider border ${
                  isDischarged
                    ? 'bg-slate-100 text-slate-700 border-slate-300'
                    : isICU
                      ? 'bg-rose-50 text-rose-800 border-rose-300'
                      : isEmergency
                        ? 'bg-amber-50 text-amber-800 border-amber-300'
                        : 'bg-emerald-50 text-emerald-800 border-emerald-300'
                }`}>
                  {isDischarged ? 'Discharged' : isICU ? 'Critical (ICU)' : isEmergency ? 'Emergency' : 'Admitted'}
                </span>

                {/* Stay Duration */}
                <span className="text-[11px] font-medium text-slate-600 bg-slate-50 border border-slate-200 px-1.5 py-0.5 rounded tabular-nums">
                  Day {days} ({admissionDateStr})
                </span>

                {/* Pathway Alerts */}
                {isMLC && (
                  <span className="px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wide border bg-rose-50 text-rose-800 border-rose-300 flex items-center gap-1">
                    <AlertTriangle size={10} className="text-rose-600" />
                    <span>MLC {arNumber ? `(${arNumber})` : ''}</span>
                  </span>
                )}

                {isMaternity && (
                  <span className="px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wide border bg-pink-50 text-pink-800 border-pink-300 flex items-center gap-1">
                    <Baby size={10} className="text-pink-600" />
                    <span>Maternity</span>
                  </span>
                )}

                {isConsentPending && (
                  <button
                    type="button"
                    onClick={() => setActiveTab('consents')}
                    className="px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wide border bg-amber-50 text-amber-900 border-amber-300 hover:bg-amber-100 transition cursor-pointer flex items-center gap-1"
                    title="Click to sign pending admission consent"
                  >
                    <AlertCircle size={10} className="text-amber-600" />
                    <span>Consent Pending</span>
                  </button>
                )}
              </div>

              {/* Row 2: Location, Doctor, Phone, Allergies */}
              <div className="flex items-center gap-2 text-[11.5px] text-slate-500 mt-0.5 flex-wrap">
                <span className="font-medium text-slate-700">
                  {admission.ward?.wardName || 'Ward'} · Room {admission.roomNumber || '—'} · Bed {admission.bedNumber || '—'}
                </span>
                <span className="text-slate-300">·</span>
                <span>
                  {admission.doctor ? `Dr. ${admission.doctor.firstName} ${admission.doctor.lastName}` : 'Duty Medical Officer'}
                </span>
                {admission.patient?.phone && admission.patient.phone !== '0000000000' && admission.patient.phone !== '9999999999' && (
                  <>
                    <span className="text-slate-300">·</span>
                    <span className="font-mono text-slate-600">{admission.patient.phone}</span>
                  </>
                )}
                <span className="text-slate-300">·</span>
                {admission.patient?.allergies && admission.patient.allergies.length > 0 ? (
                  <span className="inline-flex items-center gap-1 text-rose-700 font-semibold bg-rose-50 border border-rose-200 px-1.5 py-0.5 rounded text-[10.5px]">
                    <AlertTriangle size={10} />
                    Allergy: {admission.patient.allergies.map((a: any) => a.allergenName).join(', ')}
                  </span>
                ) : (
                  <span className="text-slate-400 text-[10.5px]">No Allergies</span>
                )}
              </div>
            </div>
          </div>

          {/* Right: Clean Clinical Quick Action Buttons */}
          <div className="flex items-center gap-1.5 flex-shrink-0 flex-wrap">
            {/* Pathway Quick Actions */}
            {isMaternity && (
              <button
                type="button"
                onClick={() => setShowNewBornModal(true)}
                className="inline-flex items-center gap-1 px-2.5 py-1 bg-pink-50 hover:bg-pink-100 text-pink-800 border border-pink-200 rounded-md text-xs font-medium transition cursor-pointer"
                title="Record Newborn Baby Delivery & Case Sheet (RH/001)"
              >
                <Baby size={12} className="text-pink-600" />
                <span>Record Delivery</span>
              </button>
            )}

            {isMLC && (
              <button
                type="button"
                onClick={() => printStandardHospitalForm({
                  formCode: 'RH/039',
                  context: {
                    patientName,
                    age: patientAge,
                    gender: patientGender,
                    uhid: admission.patient?.patientId,
                    phone: admission.patient?.phone,
                    address: admission.patient?.address,
                    ipNumber: admission.admissionNumber || admission.id?.slice(0, 8),
                    arNumber: arNumber || 'AR/2026/0001',
                    ward: admission.ward?.wardName,
                    doctorName: admission.doctor ? `Dr. ${admission.doctor.firstName} ${admission.doctor.lastName}` : 'Duty Medical Officer'
                  }
                })}
                className="inline-flex items-center gap-1 px-2.5 py-1 bg-rose-50 hover:bg-rose-100 text-rose-800 border border-rose-200 rounded-md text-xs font-medium transition cursor-pointer"
                title="Print Police Intimation & Accident Register Report (RH/039)"
              >
                <Printer size={12} className="text-rose-600" />
                <span>Police Intimation</span>
              </button>
            )}

            {admission.patientId && (
              <Link
                href={`/patients/${admission.patientId}?returnUrl=${encodeURIComponent(`/ip/admissions/${admission.id}`)}`}
                className="inline-flex items-center gap-1 px-3 py-1 bg-teal-700 hover:bg-teal-800 text-white rounded text-xs font-semibold transition shadow-xs"
              >
                <User size={12} />
                <span>Patient 360</span>
              </Link>
            )}

            <button
              type="button"
              onClick={() => {
                setActiveTab('overview');
                setTimeout(() => {
                  document.getElementById('consultant-visiting-card-section')?.scrollIntoView({ behavior: 'smooth' });
                }, 100);
              }}
              className="inline-flex items-center gap-1.5 px-3 py-1 bg-amber-500 hover:bg-amber-600 text-slate-950 font-bold rounded text-xs transition shadow-2xs cursor-pointer"
              title="Consultant Visiting Card in Inpatient Summary"
            >
              <Stethoscope size={12} className="text-slate-950" />
              <span>Visiting Card</span>
            </button>

            {existingBill && (
              <Link
                href={`/billing/bills/${existingBill.id}`}
                className="inline-flex items-center gap-1 px-2.5 py-1 bg-white hover:bg-slate-50 text-slate-700 border border-slate-300 rounded-md text-xs font-medium transition shadow-2xs"
              >
                <span>Bill</span>
              </Link>
            )}
          </div>
        </div>
      </div>

      {/* ── Main Inpatient Clinical Workspace (Left Sidebar + Content) ── */}
      <div className="flex-1 flex max-w-[1700px] w-full mx-auto px-2 sm:px-3 py-2 gap-2.5 pb-6 items-start">
        {/* ── Left Clinical Navigation Sidebar (Full Height & Sticky while Right Page Scrolls) ── */}
        <aside className={`${sidebarCollapsed ? 'w-14' : 'w-60'} bg-white border border-slate-200 rounded-lg shadow-sm flex flex-col shrink-0 transition-all duration-200 select-none sticky top-[72px] h-[calc(100vh-84px)] overflow-hidden z-20`}>
          {/* Sidebar Header with Collapse Toggle */}
          <div className="p-2.5 border-b border-slate-200 flex items-center justify-between bg-slate-50 shrink-0">
            {!sidebarCollapsed && (
              <span className="text-xs font-bold text-slate-800 uppercase tracking-wider flex items-center gap-1.5 pl-1">
                <Layers size={14} className="text-blue-600" />
                Inpatient Chart
              </span>
            )}
            <button
              type="button"
              onClick={() => setSidebarCollapsed(!sidebarCollapsed)}
              className="p-1 text-slate-500 hover:text-slate-800 hover:bg-slate-200/60 rounded transition cursor-pointer mx-auto"
              title={sidebarCollapsed ? "Expand Sidebar" : "Collapse Sidebar"}
            >
              {sidebarCollapsed ? <ChevronRight size={14} /> : <ChevronLeft size={14} />}
            </button>
          </div>

          {/* Navigation Items Grouped by Role & Frequency (Fills Full Height, Smooth Scroll Inside) */}
          <div className="p-2 space-y-3 flex-1 overflow-y-auto text-xs">
            {SIDEBAR_SECTIONS.map((section) => (
              <div key={section.title} className="space-y-0.5">
                {!sidebarCollapsed && (
                  <p className="px-2 pt-1 pb-1 text-[10px] font-bold text-slate-600 uppercase tracking-wider">
                    {section.title}
                  </p>
                )}
                {section.items.map((item) => {
                  const isActive = activeTab === item.id;
                  const Icon = item.icon;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setActiveTab(item.id)}
                      title={item.label}
                      className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-md text-xs font-medium transition cursor-pointer text-left ${
                        isActive
                          ? 'bg-blue-600 text-white shadow-sm font-semibold'
                          : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                      }`}
                    >
                      <Icon size={14} className={isActive ? 'text-white shrink-0' : 'text-slate-400 shrink-0'} />
                      {!sidebarCollapsed && (
                        <span className="truncate flex-1 min-w-0">{item.label}</span>
                      )}
                    </button>
                  );
                })}
              </div>
            ))}
          </div>

          {/* Sidebar Bottom Footer: Anchors the card cleanly to the bottom */}
          {!sidebarCollapsed && (
            <div className="p-2 border-t border-slate-100 bg-slate-50/70 text-[10px] text-slate-400 text-center shrink-0">
              Inpatient Clinical Chart &bull; NABH
            </div>
          )}
        </aside>

        {/* ── Main Tab Content Workspace ── */}
        <main className={`flex-1 min-w-0 bg-white border border-slate-300 rounded shadow-2xs ${
          activeTab.startsWith('form-') || activeTab === 'doctor-notes' || activeTab === 'notes' || activeTab === 'vitals' || activeTab === 'treatment' || activeTab === 'diagnostics' || activeTab === 'standard-forms'
            ? 'sticky top-[72px] h-[calc(100vh-84px)] flex flex-col overflow-hidden p-0'
            : 'p-2 sm:p-2.5 min-h-[calc(100vh-84px)]'
        }`}>
          {activeTab === 'overview' && <OverviewTab admission={admission} onRefresh={fetchAdmission} />}

          {activeTab === 'consultant-visiting-card' && (
            <ConsultantVisitingCardTab
              admissionId={admission.id}
              admission={admission}
            />
          )}

          {activeTab === 'bedside-equipment' && (
            <BedsideEquipmentTab
              admissionId={admission.id}
              admission={admission}
            />
          )}

          {activeTab === 'procedure-sheet' && (
            <ProcedureSheetTab
              admissionId={admission.id}
              admission={admission}
            />
          )}

          {/* ── 10 Inpatient Ward Monitoring NABH Forms (Digital Entry & Legal A4) ── */}
          {activeTab === 'form-RH006' && (
            <StandardFormsWorkspaceTab
              admissionId={admission.id}
              admission={admission}
              defaultFormCode="RH/006"
              hideSidebar={true}
              readOnly={isNurse}
              onNavigateForm={(code) => setActiveTab(`form-${code.replace('/', '')}`)}
            />
          )}
          {(activeTab === 'form-RH007' || activeTab === 'doctor-notes') && (
            <StandardFormsWorkspaceTab
              admissionId={admission.id}
              admission={admission}
              defaultFormCode="RH/007"
              hideSidebar={true}
              readOnly={isNurse}
              onNavigateForm={(code) => setActiveTab(`form-${code.replace('/', '')}`)}
            />
          )}
          {activeTab === 'form-RH008' && (
            <StandardFormsWorkspaceTab
              admissionId={admission.id}
              admission={admission}
              defaultFormCode="RH/008"
              hideSidebar={true}
              onNavigateForm={(code) => setActiveTab(`form-${code.replace('/', '')}`)}
            />
          )}
          {(activeTab === 'form-RH009' || activeTab === 'notes') && (
            <StandardFormsWorkspaceTab
              admissionId={admission.id}
              admission={admission}
              defaultFormCode="RH/009"
              hideSidebar={true}
              onNavigateForm={(code) => setActiveTab(`form-${code.replace('/', '')}`)}
            />
          )}
          {(activeTab === 'form-RH010' || activeTab === 'vitals') && (
            <StandardFormsWorkspaceTab
              admissionId={admission.id}
              admission={admission}
              defaultFormCode="RH/010"
              hideSidebar={true}
              onNavigateForm={(code) => setActiveTab(`form-${code.replace('/', '')}`)}
            />
          )}
          {activeTab === 'form-RH011' && (
            <StandardFormsWorkspaceTab
              admissionId={admission.id}
              admission={admission}
              defaultFormCode="RH/011"
              hideSidebar={true}
              onNavigateForm={(code) => setActiveTab(`form-${code.replace('/', '')}`)}
            />
          )}
          {(activeTab === 'form-RH012' || activeTab === 'treatment') && (
            <StandardFormsWorkspaceTab
              admissionId={admission.id}
              admission={admission}
              defaultFormCode="RH/012"
              hideSidebar={true}
              onNavigateForm={(code) => setActiveTab(`form-${code.replace('/', '')}`)}
            />
          )}
          {activeTab === 'form-RH013' && (
            <StandardFormsWorkspaceTab
              admissionId={admission.id}
              admission={admission}
              defaultFormCode="RH/013"
              hideSidebar={true}
              onNavigateForm={(code) => setActiveTab(`form-${code.replace('/', '')}`)}
            />
          )}
          {activeTab === 'form-RH014' && (
            <StandardFormsWorkspaceTab
              admissionId={admission.id}
              admission={admission}
              defaultFormCode="RH/014"
              hideSidebar={true}
              onNavigateForm={(code) => setActiveTab(`form-${code.replace('/', '')}`)}
            />
          )}
          {(activeTab === 'form-RH030' || activeTab === 'diagnostics') && (
            <StandardFormsWorkspaceTab
              admissionId={admission.id}
              admission={admission}
              defaultFormCode="RH/030"
              hideSidebar={true}
              onNavigateForm={(code) => setActiveTab(`form-${code.replace('/', '')}`)}
            />
          )}

          {/* All 40 Standard Forms Master Directory */}
          {activeTab === 'standard-forms' && (
            <StandardFormsWorkspaceTab
              admissionId={admission.id}
              admission={admission}
              hideSidebar={false}
              readOnlyDoctorForms={isNurse}
              onNavigateForm={(code) => setActiveTab(`form-${code.replace('/', '')}`)}
            />
          )}

          {/* Dynamic Custom Forms or Unmatched Form Codes */}
          {activeTab.startsWith('form-') && ![
            'form-RH006', 'form-RH007', 'form-RH008', 'form-RH009', 'form-RH010',
            'form-RH011', 'form-RH012', 'form-RH013', 'form-RH014', 'form-RH030'
          ].includes(activeTab) && (
            <StandardFormsWorkspaceTab
              admissionId={admission.id}
              admission={admission}
              defaultFormCode={activeTab.replace('form-', '').replace(/([A-Za-z]+)(\d+)/, '$1/$2')}
              hideSidebar={true}
              onNavigateForm={(code) => setActiveTab(`form-${code.replace('/', '')}`)}
            />
          )}

          {/* Surgical, Consents, Discharge & Audit */}
          {activeTab === 'surgical-notes' && <SurgicalNotesTab admissionId={admission.id} admission={admission} readOnly={isNurse} />}
          {activeTab === 'consents' && <ConsentTab admissionId={admission.id} admission={admission} />}
          {activeTab === 'risk-assessment' && <RiskAssessmentTab admissionId={admission.id} admission={admission} />}
          {activeTab === 'discharge' && <DischargeTab admissionId={admission.id} admission={admission} />}
          {activeTab === 'audit-trail' && <ClinicalAuditTab admissionId={admission.id} admission={admission} />}
        </main>
      </div>

      {/* Newborn Delivery Modal (RH/001) */}
      {showNewBornModal && (
        <NewBornCaseSheetModal
          isOpen={showNewBornModal}
          onClose={() => setShowNewBornModal(false)}
          motherContext={{
            motherAdmissionId: admission.id,
            motherUhid: admission.patient?.patientId,
            motherName: patientName,
            address: admission.patient?.address
          }}
        />
      )}

      {/* ── ⚡ Quick Vitals Entry Modal (Instant entry without tab hunting) ── */}
      {showQuickVitalsModal && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-2xs flex items-center justify-center p-4">
          <div className="bg-white rounded-lg shadow-2xl border border-slate-300 max-w-lg w-full overflow-hidden animate-in fade-in zoom-in-95 duration-150">
            <div className="bg-gradient-to-r from-teal-700 to-emerald-800 text-white px-5 py-3 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Activity size={16} className="text-emerald-300" />
                <h3 className="text-xs font-bold uppercase tracking-wider">
                  ⚡ Quick Inpatient Vitals Entry
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setShowQuickVitalsModal(false)}
                className="text-white/80 hover:text-white font-bold text-sm cursor-pointer"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleSaveQuickVitals} className="p-5 space-y-4 text-xs">
              <div className="text-[11px] text-slate-500 bg-teal-50 border border-teal-200 p-2 rounded">
                Recording vitals for <strong>{patientName}</strong> ({admission.ward?.wardName || 'Ward'} · Bed {admission.bedNumber || '—'})
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-[10px] font-bold text-slate-700 uppercase mb-1">
                    BP (mmHg)
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. 120/80"
                    className="w-full p-2 bg-slate-50 border border-slate-300 rounded font-semibold text-xs focus:bg-white focus:border-teal-500"
                    value={quickVitals.bloodPressure}
                    onChange={e => setQuickVitals({ ...quickVitals, bloodPressure: e.target.value })}
                    autoFocus
                  />
                </div>

                <div>
                  <label className="block text-[10px] font-bold text-slate-700 uppercase mb-1">
                    Pulse (bpm)
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. 74"
                    className="w-full p-2 bg-slate-50 border border-slate-300 rounded font-semibold text-xs focus:bg-white focus:border-teal-500"
                    value={quickVitals.pulse}
                    onChange={e => setQuickVitals({ ...quickVitals, pulse: e.target.value })}
                  />
                </div>

                <div>
                  <label className="block text-[10px] font-bold text-slate-700 uppercase mb-1">
                    Temp (°F)
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. 98.6"
                    className="w-full p-2 bg-slate-50 border border-slate-300 rounded font-semibold text-xs focus:bg-white focus:border-teal-500"
                    value={quickVitals.temperature}
                    onChange={e => setQuickVitals({ ...quickVitals, temperature: e.target.value })}
                  />
                </div>

                <div>
                  <label className="block text-[10px] font-bold text-slate-700 uppercase mb-1">
                    SpO2 (%)
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. 99"
                    className="w-full p-2 bg-slate-50 border border-slate-300 rounded font-semibold text-xs focus:bg-white focus:border-teal-500"
                    value={quickVitals.spO2}
                    onChange={e => setQuickVitals({ ...quickVitals, spO2: e.target.value })}
                  />
                </div>

                <div>
                  <label className="block text-[10px] font-bold text-slate-700 uppercase mb-1">
                    Resp Rate (/min)
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. 18"
                    className="w-full p-2 bg-slate-50 border border-slate-300 rounded font-semibold text-xs focus:bg-white focus:border-teal-500"
                    value={quickVitals.respiratoryRate}
                    onChange={e => setQuickVitals({ ...quickVitals, respiratoryRate: e.target.value })}
                  />
                </div>
              </div>

              <div>
                <label className="block text-[10px] font-bold text-slate-700 uppercase mb-1">
                  Clinical Observation / Nurse Remarks
                </label>
                <textarea
                  rows={2}
                  placeholder="Patient condition, conscious level, pain score..."
                  className="w-full p-2 bg-slate-50 border border-slate-300 rounded text-xs font-medium focus:bg-white focus:border-teal-500 resize-none"
                  value={quickVitals.notes}
                  onChange={e => setQuickVitals({ ...quickVitals, notes: e.target.value })}
                />
              </div>

              <div className="border-t border-slate-200 pt-3 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowQuickVitalsModal(false)}
                  className="px-3.5 py-1.5 text-xs font-bold text-slate-600 hover:bg-slate-100 rounded cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingVitals}
                  className="px-4 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded text-xs font-bold shadow-xs cursor-pointer flex items-center gap-1.5 disabled:opacity-50"
                >
                  <CheckCircle size={13} />
                  <span>{savingVitals ? 'Saving...' : 'Save Vitals Now'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ── ⚡ Quick Doctor Progress Note Modal ── */}
      {showQuickDoctorNoteModal && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-2xs flex items-center justify-center p-4">
          <div className="bg-white rounded-lg shadow-2xl border border-slate-300 max-w-lg w-full overflow-hidden animate-in fade-in zoom-in-95 duration-150">
            <div className="bg-gradient-to-r from-blue-700 to-indigo-800 text-white px-5 py-3 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Stethoscope size={16} className="text-blue-300" />
                <h3 className="text-xs font-bold uppercase tracking-wider">
                  ⚡ Quick Doctor Round & Progress Note
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setShowQuickDoctorNoteModal(false)}
                className="text-white/80 hover:text-white font-bold text-sm cursor-pointer"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleSaveQuickDoctorNote} className="p-5 space-y-4 text-xs">
              <div className="text-[11px] text-slate-500 bg-blue-50 border border-blue-200 p-2 rounded">
                Patient: <strong>{patientName}</strong> · Day {getDaysAdmitted()} of Inpatient Stay
              </div>

              <div>
                <label className="block text-[10px] font-bold text-slate-700 uppercase mb-1">
                  Round Type
                </label>
                <select
                  className="w-full p-2 bg-slate-50 border border-slate-300 rounded font-semibold text-xs focus:bg-white focus:border-teal-500 cursor-pointer"
                  value={quickDoctorNote.roundType}
                  onChange={e => setQuickDoctorNote({ ...quickDoctorNote, roundType: e.target.value })}
                >
                  <option value="ROUTINE">Routine Daily Round</option>
                  <option value="EMERGENCY">Emergency / SOS Round</option>
                  <option value="POST_OP">Post-Operative Review</option>
                  <option value="SPECIALIST">Consultant / Specialist Review</option>
                </select>
              </div>

              <div>
                <label className="block text-[10px] font-bold text-slate-700 uppercase mb-1">
                  Progress Notes & Examination Findings <span className="text-rose-600">*</span>
                </label>
                <textarea
                  rows={3}
                  required
                  placeholder="Clinical progress, response to treatment, general condition..."
                  className="w-full p-2 bg-slate-50 border border-slate-300 rounded text-xs font-medium focus:bg-white focus:border-teal-500 resize-none"
                  value={quickDoctorNote.notes}
                  onChange={e => setQuickDoctorNote({ ...quickDoctorNote, notes: e.target.value })}
                  autoFocus
                />
              </div>

              <div>
                <label className="block text-[10px] font-bold text-slate-700 uppercase mb-1">
                  Assessment & Clinical Plan (optional)
                </label>
                <input
                  type="text"
                  placeholder="e.g. Continue IV antibiotics, taper steroids, review ultrasound tomorrow"
                  className="w-full p-2 bg-slate-50 border border-slate-300 rounded text-xs font-medium focus:bg-white focus:border-teal-500"
                  value={quickDoctorNote.plan}
                  onChange={e => setQuickDoctorNote({ ...quickDoctorNote, plan: e.target.value })}
                />
              </div>

              <div className="border-t border-slate-200 pt-3 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowQuickDoctorNoteModal(false)}
                  className="px-3.5 py-1.5 text-xs font-bold text-slate-600 hover:bg-slate-100 rounded cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingDoctorNote}
                  className="px-4 py-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded text-xs font-bold shadow-xs cursor-pointer flex items-center gap-1.5 disabled:opacity-50"
                >
                  <CheckCircle size={13} />
                  <span>{savingDoctorNote ? 'Saving...' : 'Save Doctor Note'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Consultant Visiting Card Modal */}
      {admission && (
        <ConsultantVisitingCardModal
          isOpen={showConsultantVisitingModal}
          onClose={() => setShowConsultantVisitingModal(false)}
          initialAdmissionId={admission.id}
          initialPatientName={patientName}
          loggedInStaffName="Staff Nurse"
        />
      )}
    </div>
  );
}

export default function AdmissionDetailPage({ params }: { params: { id: string } }) {
  return (
    <Suspense fallback={
      <div className="min-h-screen bg-[#f8fafc] flex items-center justify-center">
        <div className="w-10 h-10 border-4 border-teal-600 border-t-transparent rounded-full animate-spin" />
      </div>
    }>
      <AdmissionDetailsContent params={params} />
    </Suspense>
  );
}
