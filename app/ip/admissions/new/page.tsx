'use client';

import React, { useState, useEffect, useCallback, useMemo, useTransition } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import Link from 'next/link';
import {
  ArrowLeft, ArrowRight, Search, User, Bed, Stethoscope,
  AlertCircle, CheckCircle, Loader2,
  ChevronRight, ChevronLeft, Zap, AlertTriangle, Phone, Droplets,
  Scissors, Package, Check, Sparkles, Filter,
  ShieldCheck, Printer, PenTool, Baby, Activity, UserPlus,
  RefreshCw, Eye, ChevronDown, X, Maximize2, Minimize2,
  Pill, FlaskConical, History, Send, Lock, Calculator, Users, Clock, Building
} from 'lucide-react';
import { formatCurrency, formatDate } from '@/lib/utils/format';
import StandardHeader from '@/app/components/StandardHeader';
import ConfirmDialog from '@/app/components/ConfirmDialog';
import SignaturePad from '@/app/components/clinical/SignaturePad';
import { printStandardHospitalForm, generateStandardHospitalFormHtml } from '@/lib/reports/form-generator';
import { HospitalHeaderConfig } from '@/lib/reports/hospital-forms-registry';
import { toast } from 'sonner';
import QuickPatientRegistrationModal from '@/app/components/op/QuickPatientRegistrationModal';
import DoctorAdmissionOrdersQueue, { type AdmissionOrder } from '@/app/components/ip/DoctorAdmissionOrdersQueue';
import AdmissionCostEstimateCard from '@/app/components/ip/AdmissionCostEstimateCard';
import { authService, type AuthUser } from '@/lib/services/auth.service';
import OPPatientMedicalRecordSection, {
  type MedicalHistoryData,
  type MedicationItem,
  type AllergyItem
} from '@/app/components/op/OPPatientMedicalRecordSection';
import { searchICD10InMemory, type ICD10Entry } from '@/lib/data/icd10-catalog';

interface Patient {
  id: string;
  patientId: string;
  firstName: string;
  lastName: string;
  phone: string;
  gender: string;
  age: number;
  bloodGroup: string;
  allergies?: { allergenName: string; severity?: string }[];
}
interface Doctor {
  id: string;
  employeeCode: string;
  firstName: string;
  lastName: string;
  specialization: string;
  consultationFee?: number | string | null;
}
interface BedItem {
  id: string;
  bedNumber: string;
  status: string;
}
interface Room {
  id: string;
  roomNumber: string;
  roomType: string;
  status: string;
  beds: BedItem[];
}
interface Ward {
  id: string;
  wardName: string;
  wardType: string;
  dailyRoomCharge: string;
  rooms: Room[];
}
interface SurgeryPackage {
  id: string;
  packageName: string;
  category: string;
  packagePrice: number | string;
  includedDays?: number;
  includedRoomType?: string;
  includedConsumablesLimit?: number | string;
  includedMedicinesLimit?: number | string;
  inclusions?: string;
  exclusions?: string;
  description?: string;
}

const WARD_BADGE: Record<string, string> = {
  ICU: 'bg-red-100 text-red-700 border-red-300',
  PRIVATE: 'bg-amber-100 text-amber-700 border-amber-300',
  DELUXE: 'bg-purple-100 text-purple-700 border-purple-300',
  GENERAL: 'bg-blue-100 text-blue-700 border-blue-300',
};

function formatLabResult(rawResult: any) {
  if (!rawResult) {
    return <span className="text-slate-400 italic text-[11px]">Awaiting report / samples</span>;
  }
  let parsed: unknown = rawResult;
  if (typeof rawResult === 'string') {
    const trimmed = rawResult.trim();
    if ((trimmed.startsWith('{') && trimmed.endsWith('}')) || (trimmed.startsWith('[') && trimmed.endsWith(']'))) {
      try {
        parsed = JSON.parse(trimmed);
      } catch {
        parsed = { text: rawResult };
      }
    } else {
      parsed = { text: rawResult };
    }
  }

  if (typeof parsed === 'object' && parsed !== null) {
    const pObj = parsed as any;
    const impression = pObj.impression;
    const findings = pObj.findings;
    const summary = pObj.summary;
    const text = pObj.text;
    const parameters = Array.isArray(pObj.parameters) ? pObj.parameters : [];

    const hasAnyContent = impression || findings || summary || text || parameters.length > 0;

    if (!hasAnyContent) {
      return <span className="text-emerald-700 font-semibold text-[11px]">✓ Completed & Verified</span>;
    }

    return (
      <div className="space-y-1 text-xs">
        {impression && (
          <div className="text-slate-900 leading-snug">
            <span className="font-bold text-teal-900 text-[10px] uppercase tracking-wide mr-1.5 bg-teal-50 px-1 py-0.2 rounded border border-teal-200">
              Impression
            </span>
            <span className="font-semibold">{impression}</span>
          </div>
        )}
        {findings && findings !== impression && (
          <div className="text-slate-700 leading-snug">
            <span className="font-bold text-slate-600 text-[10px] uppercase tracking-wide mr-1.5 bg-slate-100 px-1 py-0.2 rounded border border-slate-200">
              Findings
            </span>
            <span className="font-medium">{findings}</span>
          </div>
        )}
        {!impression && !findings && summary && (
          <div className="text-slate-800 leading-snug font-medium whitespace-pre-wrap">{summary}</div>
        )}
        {!impression && !findings && !summary && text && (
          <div className="text-slate-800 leading-snug font-medium whitespace-pre-wrap">{text}</div>
        )}
        {parameters.length > 0 && (
          <div className="flex flex-wrap gap-1.5 pt-1">
            {parameters.map((p: any, pIdx: number) => {
              const isAbnormal = p.status === 'ABNORMAL' || p.status === 'CRITICAL';
              return (
                <span
                  key={pIdx}
                  className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] border ${
                    isAbnormal
                      ? 'bg-rose-50 text-rose-800 border-rose-200 font-bold'
                      : 'bg-slate-50 text-slate-700 border-slate-200 font-medium'
                  }`}
                >
                  <span className="text-slate-800 font-semibold">{p.name || 'Test'}:</span>
                  <span>{p.value || 'Normal'} {p.unit || ''}</span>
                  {p.status && p.status !== 'NORMAL' && (
                    <span className="text-[9px] font-bold text-rose-600 font-mono">({p.status})</span>
                  )}
                </span>
              );
            })}
          </div>
        )}
      </div>
    );
  }

  return <span className="text-slate-800 font-medium">{String(parsed)}</span>;
}

function NewAdmissionContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const paramPatientId = searchParams.get('patientId');
  const paramDoctorId = searchParams.get('doctorId');
  const paramDiagnosis = searchParams.get('diagnosis');
  const paramChiefComplaint = searchParams.get('chiefComplaint');
  const paramBloodPressure = searchParams.get('bloodPressure');
  const paramTemperature = searchParams.get('temperature');
  const paramPulseRate = searchParams.get('pulseRate');
  const paramSaturation = searchParams.get('saturation');
  const paramWeight = searchParams.get('weight');
  const paramOpVisitId = searchParams.get('opVisitId');
  const paramPathway = searchParams.get('pathway') || 'OP_TRANSFER';
  const paramReturnUrl = searchParams.get('returnUrl');
  const paramOrderId = searchParams.get('orderId');

  const [selectedIPOrder, setSelectedIPOrder] = useState<AdmissionOrder | null>(null);
  const [patientPendingOrder, setPatientPendingOrder] = useState<AdmissionOrder | null>(null);
  const [currentStep, setCurrentStep] = useState<1 | 2>(1);
  const [currentUser, setCurrentUser] = useState<AuthUser | null>(null);

  useEffect(() => {
    const u = authService.getCurrentUser();
    if (u) {
      setCurrentUser(u);
      const role = u.role?.toUpperCase();
      const priv = u.privilege?.toUpperCase();
      const username = u.username?.toLowerCase();
      const adm = role === 'ADMIN' || priv === 'ADMIN' || username === 'admin';
      const doc = !adm && (role === 'DOCTOR' || priv === 'DOCTOR' || priv === 'CONSULTANT' || !!u.doctorInfo);

      if (adm) {
        setFormData(prev => ({
          ...prev,
          orderPassedBy: prev.orderPassedBy || (u.fullName ? `${u.fullName} (Admin)` : 'Hospital Administrator')
        }));
      } else if (doc) {
        let docName = u.doctorInfo?.firstName
          ? `${u.doctorInfo.firstName} ${u.doctorInfo.lastName || ''}`.trim()
          : (u.fullName?.trim() || u.username);
        if (!docName.toLowerCase().startsWith('dr.') && !docName.toLowerCase().startsWith('dr ')) {
          docName = `Dr. ${docName}`;
        }
        setFormData(prev => ({
          ...prev,
          doctorId: prev.doctorId || u.id,
          orderPassedBy: prev.orderPassedBy || docName
        }));
      }
    }
  }, []);

  const userRole = currentUser?.role?.toUpperCase();
  const userPriv = currentUser?.privilege?.toUpperCase();
  const userName = currentUser?.username?.toLowerCase();

  const isAdmin = userRole === 'ADMIN' || userPriv === 'ADMIN' || userName === 'admin';
  const isDoctorRole = !isAdmin && (userRole === 'DOCTOR' || userPriv === 'DOCTOR' || userPriv === 'CONSULTANT' || !!currentUser?.doctorInfo);

  // Admin can toggle between Clinical Advice Mode and Receptionist Bed Allocation Mode
  const paramMode = searchParams.get('mode');
  const [adminConsultationMode, setAdminConsultationMode] = useState<boolean>(paramMode === 'advice');
  const [icd10Results, setIcd10Results] = useState<ICD10Entry[]>([]);
  const [showIcd10Dropdown, setShowIcd10Dropdown] = useState(false);
  const [selectedIcd10List, setSelectedIcd10List] = useState<ICD10Entry[]>([]);
  const isDoctor = isDoctorRole || (isAdmin && adminConsultationMode);
  const isReceptionist = !isAdmin && !isDoctorRole;

  // Ordering fields (Pathway, Patient, Attending Doctor, Diagnosis, Dates, Order Passed By)
  // are locked only when an incoming Doctor Admission Order is selected for bed allocation
  const isOrderLocked = !isDoctor && Boolean(selectedIPOrder);

  const handleDoctorSubmitOrder = async () => {
    setError('');
    if (!selectedPatient) {
      setError('Please select a patient to admit');
      return;
    }
    if (existingActiveAdmission) {
      setError(`Patient is already admitted in ${existingActiveAdmission.ward?.wardName || 'Ward'} (Room ${existingActiveAdmission.roomNumber || 'N/A'}, Bed ${existingActiveAdmission.bedNumber || 'N/A'}). Cannot submit duplicate admission order.`);
      setShowAlreadyAdmittedModal(true);
      return;
    }
    const finalDiagnosis = formData.diagnosis?.trim() || 'Under Observation / IP Admission Advised';

    setLoading(true);
    try {
      let passedByName = formData.orderPassedBy?.trim();
      if (!passedByName || passedByName.toLowerCase() === 'doctor') {
        if (isAdmin) {
          passedByName = currentUser?.fullName ? `${currentUser.fullName} (Admin)` : 'Hospital Administrator';
        } else {
          const docInList = doctors.find(d => d.id === currentUser?.id || d.employeeCode?.toLowerCase() === currentUser?.username?.toLowerCase());
          if (docInList) {
            passedByName = `Dr. ${docInList.firstName} ${docInList.lastName || ''}`.trim();
          } else if (currentUser?.doctorInfo?.firstName) {
            passedByName = `Dr. ${currentUser.doctorInfo.firstName} ${currentUser.doctorInfo.lastName || ''}`.trim();
          } else {
            const rawName = currentUser?.fullName?.trim() || currentUser?.username || 'Doctor';
            passedByName = rawName.toLowerCase().startsWith('dr.') ? rawName : `Dr. ${rawName}`;
          }
        }
      }

      let mappedAdmissionType = 'REGULAR';
      if (pathway === 'EMERGENCY') mappedAdmissionType = 'EMERGENCY';
      else if (pathway === 'ACCIDENT_MLC') mappedAdmissionType = 'TRAUMA_MLC';
      else if (pathway === 'MATERNITY') mappedAdmissionType = 'MATERNITY';
      else if (pathway === 'OP_TRANSFER') mappedAdmissionType = 'OP_TRANSFER';

      const payload = {
        patientId: selectedPatient.id,
        opVisitId: opVisitId || null,
        doctorId: currentUser?.id || formData.doctorId,
        attendingDoctorId: formData.doctorId || currentUser?.id,
        orderPassedBy: passedByName,
        admissionDate: formData.admissionDate,
        expectedDischargeDate: formData.expectedDischargeDate || null,
        diagnosis: finalDiagnosis,
        admissionType: mappedAdmissionType,
        priority: pathway === 'EMERGENCY' ? 'URGENT' : (pathway === 'ACCIDENT_MLC' ? 'URGENT' : 'ROUTINE'),
        clinicalNotes: `[PATHWAY:${pathway}] ${formData.notes ? formData.notes.trim() : ''}`.trim(),
        pathway: pathway,
        createdBy: currentUser?.id,
        medicalHistory,
        medications,
        allergies
      };

      const res = await fetch('/api/ip/admission-orders', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });

      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || 'Failed to submit admission advice');
      }

      const patientFullName = selectedPatient ? `${selectedPatient.firstName} ${selectedPatient.lastName || ''}`.trim() : 'Patient';
      const doctorObj = doctors.find(d => d.id === formData.doctorId);
      const doctorFullName = doctorObj ? `Dr. ${doctorObj.firstName} ${doctorObj.lastName}` : (formData.orderPassedBy || 'Attending Physician');

      toast.success(`Allocated to Receptionist! IP Admission Order #${data.data.orderNumber} sent successfully.`);
      setAllocatedToReceptionistOrder({
        ...data.data,
        patientName: patientFullName,
        doctorName: doctorFullName,
        diagnosisText: finalDiagnosis
      });

      setSelectedPatient(null);
      setFormData(prev => ({
        ...prev,
        diagnosis: '',
        notes: '',
        expectedDischargeDate: ''
      }));
    } catch (err: any) {
      console.error('Error submitting doctor order:', err);
      setError(err.message || 'Failed to submit admission order');
    } finally {
      setLoading(false);
    }
  };

  const handleSelectOrder = (order: AdmissionOrder) => {
    setSelectedIPOrder(order);
    setPatientPendingOrder(order);
    if (!isDoctor) {
      setCurrentStep(2);
    }
    if (order.patient) {
      lastInitializedPatientIdRef.current = null;
      setSelectedPatient({
        id: order.patient.id,
        patientId: order.patient.patientId,
        firstName: order.patient.firstName,
        lastName: order.patient.lastName,
        phone: order.patient.phone || '',
        gender: order.patient.gender || 'Unknown',
        age: order.patient.age || 0,
        bloodGroup: order.patient.bloodGroup || ''
      });
    } else if (order.patientId) {
      // Defensive fallback if patient object wasn't expanded
      fetch(`/api/patients/${order.patientId}`)
        .then(r => r.json())
        .then(pRes => {
          if (pRes.success && pRes.data) {
            const p = pRes.data;
            lastInitializedPatientIdRef.current = null;
            setSelectedPatient({
              id: p.id,
              patientId: p.patientId,
              firstName: p.firstName,
              lastName: p.lastName,
              phone: p.phone || '',
              gender: p.gender || 'Unknown',
              age: p.age || 0,
              bloodGroup: p.bloodGroup || ''
            });
          }
        })
        .catch(err => console.error('Failed to fallback-fetch patient:', err));
    }

    // Clean internal pathway tag from notes if present
    let cleanNotes = order.clinicalNotes || '';
    if (cleanNotes.includes('[PATHWAY:')) {
      cleanNotes = cleanNotes.replace(/\[PATHWAY:[A-Z_]+\]\s*/g, '');
    }

    setFormData(prev => ({
      ...prev,
      doctorId: order.attendingDoctorId || order.doctorId,
      expectedDischargeDate: order.expectedDischargeDate ? order.expectedDischargeDate.split('T')[0] : prev.expectedDischargeDate,
      diagnosis: order.diagnosis,
      orderPassedBy: (order.orderPassedBy && order.orderPassedBy.trim().toLowerCase() !== 'doctor')
        ? order.orderPassedBy
        : (order.doctor ? `Dr. ${order.doctor.firstName} ${order.doctor.lastName || ''}`.trim() : (order.createdBy ? 'Hospital Administrator' : (prev.orderPassedBy || 'Hospital Administrator'))),
      notes: cleanNotes ? `[Doctor Order #${order.orderNumber}] ${cleanNotes}` : prev.notes,
      admissionType: order.admissionType
    }));

    if (order.opVisit) {
      setVitals(prev => ({
        ...prev,
        bloodPressure: order.opVisit?.bloodPressure || prev.bloodPressure || '',
        temperature: order.opVisit?.temperature || prev.temperature || '',
        pulseRate: order.opVisit?.pulseRate || prev.pulseRate || '',
        saturation: order.opVisit?.saturation || prev.saturation || '',
        respiratoryRate: (order.opVisit as any)?.respiratoryRate || prev.respiratoryRate || '',
        weight: order.opVisit?.weight || prev.weight || '',
        height: prev.height || '',
      }));
    }

    // Accurately map pathway from admissionType or clinicalNotes
    const rawType = (order.admissionType || '').toUpperCase();
    const rawNotes = (order.clinicalNotes || '').toUpperCase();
    if (rawType.includes('ACCIDENT') || rawType.includes('TRAUMA') || rawType.includes('MLC') || rawNotes.includes('PATHWAY:ACCIDENT_MLC')) {
      setPathway('ACCIDENT_MLC');
      setFormData(prev => ({ ...prev, admissionType: 'TRAUMA_MLC' }));
    } else if (rawType.includes('MATERN') || rawNotes.includes('PATHWAY:MATERNITY')) {
      setPathway('MATERNITY');
      setFormData(prev => ({ ...prev, admissionType: 'MATERNITY' }));
      const matWard = wards.find(w => w.wardName.toLowerCase().includes('matern') || w.wardName.toLowerCase().includes('labor'));
      if (matWard) setSelectedWard(matWard);
    } else if (rawType.includes('EMERG') || order.priority === 'ICU' || rawNotes.includes('PATHWAY:EMERGENCY')) {
      setPathway('EMERGENCY');
      setFormData(prev => ({ ...prev, admissionType: 'EMERGENCY' }));
      const icuWard = wards.find(w => w.wardType === 'ICU');
      if (icuWard) setSelectedWard(icuWard);
    } else {
      setPathway('OP_TRANSFER');
      setFormData(prev => ({ ...prev, admissionType: 'OP_TRANSFER' }));
    }

    const patientLabel = order.patient
      ? `${order.patient.firstName} ${order.patient.lastName || ''}`.trim()
      : 'Patient';
    toast.info(`Loaded Doctor IP Order #${order.orderNumber} for ${patientLabel}`);
  };

  const [pathway, setPathway] = useState<'OP_TRANSFER' | 'EMERGENCY' | 'ACCIDENT_MLC' | 'MATERNITY'>(
    (paramPathway as any) || 'OP_TRANSFER'
  );
  const [activeTab, setActiveTab] = useState<'bed' | 'clinical' | 'consent' | 'review'>('bed');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState(false);
  const [isPending, startTransition] = useTransition();

  const [patientSearch, setPatientSearch] = useState('');
  const [searchResults, setSearchResults] = useState<Patient[]>([]);
  const [searching, setSearching] = useState(false);
  const [selectedPatient, setSelectedPatient] = useState<Patient | null>(null);
  const [admittedPatientIds, setAdmittedPatientIds] = useState<Set<string>>(new Set());
  const [activeAdmissionsList, setActiveAdmissionsList] = useState<any[]>([]);
  const [showAlreadyAdmittedModal, setShowAlreadyAdmittedModal] = useState(false);
  const [checkingAdmissionStatus, setCheckingAdmissionStatus] = useState(false);

  const existingActiveAdmission = useMemo(() => {
    if (!selectedPatient) return null;
    return activeAdmissionsList.find((a: any) => a.patientId === selectedPatient.id);
  }, [selectedPatient, activeAdmissionsList]);
  const [isPatientDropdownOpen, setIsPatientDropdownOpen] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const patientDropdownRef = React.useRef<HTMLDivElement>(null);
  const searchInputRef = React.useRef<HTMLInputElement>(null);

  // Vitals state (migrated from OP Visit or entered during triage)
  const [vitals, setVitals] = useState({
    bloodPressure: paramBloodPressure || '',
    temperature: paramTemperature || '',
    pulseRate: paramPulseRate || '',
    saturation: paramSaturation || '',
    respiratoryRate: '',
    weight: paramWeight || '',
    height: '',
  });
  const [opVisitId, setOpVisitId] = useState(paramOpVisitId || '');

  // OP Transfer Data & History Flow
  const [opTransferData, setOpTransferData] = useState<any>(null);
  const [loadingOpTransfer, setLoadingOpTransfer] = useState(false);
  const [activeHistoryTab, setActiveHistoryTab] = useState<'prescriptions' | 'labs' | 'vitals'>('prescriptions');
  const [showOpHistoryCard, setShowOpHistoryCard] = useState(true);

  // Clinical History & Alerts (Auto-saved to Patient Profile - matches OP Registration)
  const [medicalHistory, setMedicalHistory] = useState<MedicalHistoryData>({
    preExistingDiseases: '',
    chronicConditions: '',
    hasPastSurgeries: false,
    pastSurgeries: '',
    familyMedicalHistory: '',
  });
  const [medications, setMedications] = useState<MedicationItem[]>([]);
  const [allergies, setAllergies] = useState<AllergyItem[]>([]);

  // Medico-Legal / Accident specific state (Pathway 3)
  const [mlcData, setMlcData] = useState({
    policeStation: 'Sathyamangalam PS',
    mark1: '',
    mark2: '',
    broughtBy: '108 Ambulance / Attender',
    relationship: 'Relative',
    emergencyType: 'RTA / Road Traffic Accident',
    injuries: '',
    isPoliceInformed: true
  });

  // Emergency rapid intake state (Pathway 2)
  const [consentPending, setConsentPending] = useState(false);
  const [creatingUnknown, setCreatingUnknown] = useState(false);

  const [doctors, setDoctors] = useState<Doctor[]>([]);
  const [doctorFeeMaster, setDoctorFeeMaster] = useState<Record<string, any>>({});
  const [wards, setWards] = useState<Ward[]>([]);
  const [selectedWard, setSelectedWard] = useState<Ward | null>(null);
  const [selectedRoom, setSelectedRoom] = useState<Room | null>(null);
  const [selectedBed, setSelectedBed] = useState<BedItem | null>(null);

  // Admission plan mode: Standard Ward Bed or Predefined Surgery Package
  const [admissionPlanType, setAdmissionPlanType] = useState<'WARD' | 'PACKAGE'>('WARD');
  const [packages, setPackages] = useState<SurgeryPackage[]>([]);
  const [loadingPackages, setLoadingPackages] = useState(false);
  const [selectedPackage, setSelectedPackage] = useState<SurgeryPackage | null>(null);
  const [packageSearch, setPackageSearch] = useState('');
  const [packageCategory, setPackageCategory] = useState('All');

  // Confirmation Modal when order is allocated/sent to Receptionist
  const [allocatedToReceptionistOrder, setAllocatedToReceptionistOrder] = useState<any>(null);

  // Admission Cost Estimate & Advance Deposit Customization (Front Desk & Admin)
  const [customTotalEstimate, setCustomTotalEstimate] = useState<number | null>(null);
  const [advanceDepositAmount, setAdvanceDepositAmount] = useState<number | null>(null);
  const [advancePaymentMode, setAdvancePaymentMode] = useState<string>('CASH');
  const [createAdvancePaymentRequest, setCreateAdvancePaymentRequest] = useState<boolean>(true);

  const getLocalDateTimeInput = () => {
    const now = new Date();
    const pad = (n: number) => String(n).padStart(2, '0');
    return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}T${pad(now.getHours())}:${pad(now.getMinutes())}`;
  };

  const [formData, setFormData] = useState({
    doctorId: '',
    admissionDate: getLocalDateTimeInput(),
    expectedDischargeDate: '',
    admissionType: 'REGULAR',
    diagnosis: '',
    chiefComplaint: '',
    orderPassedBy: '',
    notes: '',
  });

  // Mandatory Pre-Admission Consent State (RH/002)
  const [consentGuardianName, setConsentGuardianName] = useState('');
  const [consentRelationship, setConsentRelationship] = useState('Self');
  const [consentLanguage, setConsentLanguage] = useState<'EN' | 'TA' | 'BILINGUAL'>('EN');
  const [consentSignature, setConsentSignature] = useState('');
  const [consentWitnessName, setConsentWitnessName] = useState('');
  const [consentAgreed, setConsentAgreed] = useState(false);
  const [showSigPad, setShowSigPad] = useState(false);
  const [hospitalBranding, setHospitalBranding] = useState<HospitalHeaderConfig | undefined>(undefined);

  // Quick Unknown Patient Dialog State
  const [showUnknownDialog, setShowUnknownDialog] = useState(false);
  const [unknownGender, setUnknownGender] = useState<'MALE' | 'FEMALE'>('MALE');
  const [unknownAge, setUnknownAge] = useState('');
  const [unknownPhone, setUnknownPhone] = useState('');
  const [unknownPathway, setUnknownPathway] = useState<'EMERGENCY' | 'ACCIDENT_MLC'>('EMERGENCY');

  // Pre-Admission Standard Form Review Modal
  const [showPreAdmitModal, setShowPreAdmitModal] = useState(false);
  const [previewDocType, setPreviewDocType] = useState<'RH002' | 'ESTIMATE' | 'BOTH'>('RH002');
  const [hasReviewedForm, setHasReviewedForm] = useState(false);

  // Quick Patient Intake Modal (for registering new patient inside IP)
  const [showQuickPatientModal, setShowQuickPatientModal] = useState(false);

  // Pre-fill from URL params (e.g. from OP Case Sheet or Quick Intake)
  useEffect(() => {
    if (paramPatientId) {
      fetch(`/api/patients/${paramPatientId}`)
        .then(r => r.json())
        .then(d => {
          if (d.success && d.data) {
            setSelectedPatient(d.data);
          }
        })
        .catch(() => {});
    }
    if (paramDoctorId) {
      setFormData(prev => ({ ...prev, doctorId: paramDoctorId }));
    }
    if (paramDiagnosis) {
      setFormData(prev => ({ ...prev, diagnosis: paramDiagnosis }));
    }
    if (paramChiefComplaint) {
      setFormData(prev => ({ ...prev, chiefComplaint: paramChiefComplaint }));
    }
    if (paramBloodPressure || paramTemperature || paramPulseRate || paramSaturation || paramWeight) {
      setVitals({
        bloodPressure: paramBloodPressure || '',
        temperature: paramTemperature || '',
        pulseRate: paramPulseRate || '',
        saturation: paramSaturation || '',
        respiratoryRate: '',
        weight: paramWeight || '',
        height: '',
      });
    }
    if (paramOpVisitId) {
      setOpVisitId(paramOpVisitId);
    }
    if (paramPathway) {
      setPathway(paramPathway as any);
      if (paramPathway === 'ACCIDENT_MLC') {
        setFormData(prev => ({ ...prev, admissionType: 'TRAUMA_MLC' }));
      } else if (paramPathway === 'EMERGENCY') {
        setFormData(prev => ({ ...prev, admissionType: 'EMERGENCY' }));
        setConsentPending(true);
      } else if (paramPathway === 'MATERNITY') {
        setFormData(prev => ({ ...prev, admissionType: 'MATERNITY' }));
      }
    }
  }, [paramPatientId, paramDoctorId, paramDiagnosis, paramChiefComplaint, paramBloodPressure, paramTemperature, paramPulseRate, paramSaturation, paramWeight, paramOpVisitId, paramPathway]);

  useEffect(() => {
    if (paramOrderId) {
      fetch(`/api/ip/admission-orders/${paramOrderId}`)
        .then(r => r.json())
        .then(res => {
          if (res.success && res.data) {
            handleSelectOrder(res.data);
          }
        })
        .catch(err => console.error('Failed to pre-fill admission order:', err));
    }
  }, [paramOrderId]);

  useEffect(() => {
    fetch('/api/hospital/branding')
      .then(r => r.json())
      .then(res => {
        if (res.success && res.data) {
          setHospitalBranding({
            hospitalName: res.data.hospitalName || 'CELERIS HOSPITAL',
            hospitalTamilName: res.data.hospitalTamilName || '',
            addressLine1: res.data.address || 'Main Road, Health City',
            addressLine2: '',
            phone1: res.data.phone || '+91 98427 12345',
            phone2: res.data.emergencyPhone || '044-24567890',
            email: res.data.email || 'care@celerishospital.com',
            nabhText: res.data.nabhStatus || 'NABH ACCREDITED',
            tagline: res.data.subTitle || 'MULTI SPECIALITY HOSPITAL & EMERGENCY CARE',
            logoUrl: res.data.logoUrl || ''
          });
        }
      })
      .catch(() => {});
  }, []);

  const lastInitializedPatientIdRef = React.useRef<string | null>(null);

  useEffect(() => {
    if (selectedPatient && selectedPatient.id !== lastInitializedPatientIdRef.current) {
      lastInitializedPatientIdRef.current = selectedPatient.id;
      setConsentGuardianName(`${selectedPatient.firstName} ${selectedPatient.lastName}`);

      // Fetch OP Transfer Clinical Journey (Vitals, Doctor, Prescriptions, Lab Orders, Past History)
      setLoadingOpTransfer(true);
      fetch(`/api/patients/${selectedPatient.id}/op-transfer`)
        .then(r => r.json())
        .then(res => {
          if (res.success && res.data) {
            setOpTransferData(res.data);
            const { latestOpVisit } = res.data;
            // Auto-populate Clinical History & Alerts (aggregates all records + chronic conditions)
            const records = res.data.medicalHistory?.records || [];
            const rawHist = res.data.medicalHistory?.raw || records[0] || {};

            const diseasesSet = new Set<string>();
            records.forEach((r: any) => {
              if (r.preExistingDiseases) r.preExistingDiseases.split(',').forEach((s: string) => diseasesSet.add(s.trim()));
              if (r.chronicConditions) r.chronicConditions.split(',').forEach((s: string) => diseasesSet.add(s.trim()));
            });
            if (Array.isArray(res.data.medicalHistory?.chronicConditions)) {
              res.data.medicalHistory.chronicConditions.forEach((c: string) => diseasesSet.add(c.trim()));
            }

            // Also check latest OP visit diagnosis or chief complaint for comorbidity mentions
            if (latestOpVisit?.diagnosis) {
              const diag = latestOpVisit.diagnosis;
              if (/\b(dm|diabetes|sugar)\b/i.test(diag)) diseasesSet.add('Diabetes');
              if (/\b(htn|hypertension|high bp)\b/i.test(diag)) diseasesSet.add('Hypertension');
              if (/\b(asthma|bronchial)\b/i.test(diag)) diseasesSet.add('Bronchial asthma (for child)');
              if (/\b(cad|coronary|cardiac)\b/i.test(diag)) diseasesSet.add('Coronary artery disease');
              if (/\b(epilepsy|seizure)\b/i.test(diag)) diseasesSet.add('Epilepsy');
            }

            // Normalize diseasesSet to standard COMMON_DISEASES where applicable
            const normalizedDiseases = new Set<string>();
            diseasesSet.forEach(d => {
              if (/\b(dm|diabetes|sugar|t1dm|t2dm)\b/i.test(d)) normalizedDiseases.add('Diabetes');
              else if (/\b(htn|hypertension|high bp|blood pressure)\b/i.test(d) || d.trim().toLowerCase() === 'bp') normalizedDiseases.add('Hypertension');
              else if (/\b(asthma|bronchial)\b/i.test(d)) normalizedDiseases.add('Bronchial asthma (for child)');
              else if (/\b(cad|coronary|cardiac|ihd)\b/i.test(d)) normalizedDiseases.add('Coronary artery disease');
              else if (/\b(epilepsy|seizure|convulsion)\b/i.test(d)) normalizedDiseases.add('Epilepsy');
              else if (d.trim()) normalizedDiseases.add(d.trim());
            });

            const familySet = new Set<string>();
            records.forEach((r: any) => {
              if (r.familyMedicalHistory) r.familyMedicalHistory.split(',').forEach((s: string) => familySet.add(s.trim()));
            });
            const normalizedFamily = new Set<string>();
            familySet.forEach(f => {
              if (/\b(dm|diabetes|sugar|t1dm|t2dm)\b/i.test(f)) normalizedFamily.add('Diabetes');
              else if (/\b(htn|hypertension|high bp|blood pressure)\b/i.test(f) || f.trim().toLowerCase() === 'bp') normalizedFamily.add('Hypertension');
              else if (/\b(asthma|bronchial)\b/i.test(f)) normalizedFamily.add('Bronchial asthma (for child)');
              else if (/\b(cad|coronary|cardiac|ihd)\b/i.test(f)) normalizedFamily.add('Coronary artery disease');
              else if (/\b(epilepsy|seizure|convulsion)\b/i.test(f)) normalizedFamily.add('Epilepsy');
              else if (f.trim()) normalizedFamily.add(f.trim());
            });

            const surgerySet = new Set<string>();
            records.forEach((r: any) => {
              if (r.pastSurgeries) r.pastSurgeries.split(',').forEach((s: string) => surgerySet.add(s.trim()));
            });
            if (Array.isArray(res.data.medicalHistory?.pastSurgeries)) {
              res.data.medicalHistory.pastSurgeries.forEach((s: string) => surgerySet.add(s.trim()));
            }

            const combinedDiseases = Array.from(normalizedDiseases).filter(Boolean).join(', ');
            const combinedFamily = Array.from(normalizedFamily).filter(Boolean).join(', ');
            const combinedSurgeries = Array.from(surgerySet).filter(Boolean).join(', ');

            const hasSurgery = Boolean(
              combinedSurgeries &&
              combinedSurgeries.trim().length > 0 &&
              !/^(no|none|nil|na|n\/a)$/i.test(combinedSurgeries.trim())
            );

            setMedicalHistory({
              preExistingDiseases: combinedDiseases || rawHist.preExistingDiseases || '',
              chronicConditions: rawHist.chronicConditions || combinedDiseases || '',
              hasPastSurgeries: hasSurgery || !!(rawHist.pastSurgeries && !/^(no|none|nil|na|n\/a)$/i.test(rawHist.pastSurgeries.trim())),
              pastSurgeries: hasSurgery ? combinedSurgeries : (rawHist.pastSurgeries || ''),
              familyMedicalHistory: combinedFamily || rawHist.familyMedicalHistory || '',
            });

            // Regular / Ongoing Medications: only load true chronic/home medications on file
            // Strictly DO NOT auto-fetch acute OP visit prescriptions into Regular / Ongoing Medications
            const opPrescriptionNames = new Set(
              (Array.isArray(res.data.opPrescriptions) ? res.data.opPrescriptions : [])
                .map((p: any) => (p.medicineName || p.name || '').trim().toLowerCase())
                .filter(Boolean)
            );

            const regularMeds = (Array.isArray(res.data.regularMedications) ? res.data.regularMedications : [])
              .filter((m: any) => {
                if (m.reason && m.reason.includes('From OP Visit Prescription')) return false;
                const medName = (m.medicationName || '').trim().toLowerCase();
                if (opPrescriptionNames.has(medName)) return false;
                return true;
              });

            if (regularMeds.length > 0) {
              setMedications(regularMeds.map((m: any) => ({
                id: m.id,
                medicationName: m.medicationName,
                dosage: m.dosage || '',
                frequency: m.frequency || '',
                reason: m.reason || '',
                isActive: m.isActive ?? true,
              })));
            } else {
              setMedications([]);
            }

            if (Array.isArray(res.data.allergies) && res.data.allergies.length > 0) {
              setAllergies(res.data.allergies.map((a: any) => ({
                id: a.id,
                allergyType: a.allergyType || 'Medicine',
                allergenName: a.allergenName || '',
                reaction: a.reaction || '',
                severity: a.severity || 'Moderate',
              })));
            } else {
              setAllergies([]);
            }

            if (latestOpVisit) {
              if (latestOpVisit.id) {
                setOpVisitId(latestOpVisit.id);
              }
              if (latestOpVisit.doctor?.id) {
                setFormData(prev => ({
                  ...prev,
                  doctorId: prev.doctorId || latestOpVisit.doctor.id
                }));
              }
              if (latestOpVisit.doctor?.name) {
                setFormData(prev => ({
                  ...prev,
                  orderPassedBy: prev.orderPassedBy || latestOpVisit.doctor.name
                }));
              }
              if (latestOpVisit.diagnosis) {
                setFormData(prev => ({
                  ...prev,
                  diagnosis: prev.diagnosis || latestOpVisit.diagnosis
                }));
              }
              if (latestOpVisit.chiefComplaint) {
                setFormData(prev => ({
                  ...prev,
                  chiefComplaint: prev.chiefComplaint || latestOpVisit.chiefComplaint
                }));
              }
              if (latestOpVisit.vitals) {
                setVitals(prev => ({
                  bloodPressure: latestOpVisit.vitals.bloodPressure || prev.bloodPressure || '',
                  temperature: latestOpVisit.vitals.temperature || prev.temperature || '',
                  pulseRate: latestOpVisit.vitals.pulseRate || prev.pulseRate || '',
                  saturation: latestOpVisit.vitals.saturation || prev.saturation || '',
                  respiratoryRate: latestOpVisit.vitals.respiratoryRate || prev.respiratoryRate || '',
                  weight: latestOpVisit.vitals.weight || prev.weight || '',
                  height: latestOpVisit.vitals.height || prev.height || '',
                }));
              }
              toast.success('OP encounter data synced', {
                description: `Linked visit #${latestOpVisit.tokenNumber || '—'} · Dr. ${latestOpVisit.doctor?.name || 'Assigned'}`,
                duration: 3500
              });
            }
          } else {
            setOpTransferData(null);
          }
        })
        .catch(err => {
          console.error('Failed to fetch OP transfer data:', err);
          setOpTransferData(null);
        })
        .finally(() => {
          setLoadingOpTransfer(false);
        });
    } else if (!selectedPatient) {
      lastInitializedPatientIdRef.current = null;
      setOpTransferData(null);
      setMedicalHistory({
        preExistingDiseases: '',
        chronicConditions: '',
        hasPastSurgeries: false,
        pastSurgeries: '',
        familyMedicalHistory: '',
      });
      setMedications([]);
      setAllergies([]);
    }
  }, [selectedPatient]);

  useEffect(() => {
    fetch('/api/employees?type=DOCTOR&status=ACTIVE&limit=100')
      .then(r => r.json()).then(d => setDoctors(d.success ? d.data : [])).catch(() => setDoctors([]));
    fetch('/api/admin/hospital-settings')
      .then(r => r.json())
      .then(d => {
        if (d.success && d.data?.doctor_fee_master && typeof d.data.doctor_fee_master === 'object') {
          setDoctorFeeMaster(d.data.doctor_fee_master);
        }
      })
      .catch(() => {});
    fetch('/api/wards')
      .then(r => r.json()).then(d => {
        const wList = Array.isArray(d) ? d : [];
        setWards(wList);
        // Auto select first ward and first available bed if not selected
        if (wList.length > 0 && !selectedWard) {
          const firstWard = wList[0];
          setSelectedWard(firstWard);
          if (!selectedBed) {
            for (const r of firstWard.rooms || []) {
              const availBed = r.beds?.find((b: BedItem) => b.status === 'AVAILABLE');
              if (availBed) {
                setSelectedRoom(r);
                setSelectedBed(availBed);
                break;
              }
            }
          }
        }
      }).catch(() => { });
    
    // Fetch available surgery packages
    setLoadingPackages(true);
    fetch('/api/surgery-packages?activeOnly=true')
      .then(r => r.json())
      .then(d => {
        if (d.success && Array.isArray(d.data)) {
          setPackages(d.data);
        }
      })
      .catch(() => setPackages([]))
      .finally(() => setLoadingPackages(false));

    // Fetch currently admitted patients so we can detect and exclude them
    fetch('/api/ip/admissions?status=admitted&limit=500')
      .then(r => r.json())
      .then(d => {
        const list = Array.isArray(d) ? d : (d?.data && Array.isArray(d.data) ? d.data : []);
        setActiveAdmissionsList(list);
        setAdmittedPatientIds(new Set(list.map((a: any) => a.patientId)));
      })
      .catch(() => { });
    searchPatients('');
  }, []);

  // Real-time admission status check whenever selectedPatient changes
  useEffect(() => {
    if (!selectedPatient?.id) {
      setShowAlreadyAdmittedModal(false);
      return;
    }

    setCheckingAdmissionStatus(true);
    fetch(`/api/ip/admissions?patientId=${selectedPatient.id}&status=admitted&fresh=true`)
      .then(r => r.json())
      .then(d => {
        const list = Array.isArray(d) ? d : (d?.data && Array.isArray(d.data) ? d.data : []);
        if (list.length > 0) {
          const activeAdmit = list[0];
          setActiveAdmissionsList(prev => {
            const exists = prev.some(a => a.id === activeAdmit.id);
            return exists ? prev.map(a => a.id === activeAdmit.id ? activeAdmit : a) : [activeAdmit, ...prev];
          });
          setAdmittedPatientIds(prev => new Set(prev).add(selectedPatient.id));
          setShowAlreadyAdmittedModal(true);
        }
      })
      .catch(() => {})
      .finally(() => setCheckingAdmissionStatus(false));
  }, [selectedPatient?.id]);

  // Check if selected patient has an existing pending Doctor Admission Order waiting for bed allocation
  useEffect(() => {
    if (!selectedPatient?.id) {
      setPatientPendingOrder(null);
      return;
    }
    if (selectedIPOrder && (selectedIPOrder.patientId === selectedPatient.id || selectedIPOrder.patient?.id === selectedPatient.id)) {
      setPatientPendingOrder(selectedIPOrder);
      return;
    }

    fetch(`/api/ip/admission-orders?patientId=${selectedPatient.id}&status=PENDING&limit=1`)
      .then(r => r.json())
      .then(d => {
        if (d.success && Array.isArray(d.data) && d.data.length > 0) {
          const pendingOrder = d.data[0];
          setPatientPendingOrder(pendingOrder);
          if (!selectedIPOrder) {
            handleSelectOrder(pendingOrder);
          }
        } else {
          setPatientPendingOrder(null);
        }
      })
      .catch(() => setPatientPendingOrder(null));
  }, [selectedPatient?.id, selectedIPOrder?.id]);

  useEffect(() => {
    if (existingActiveAdmission) {
      setShowAlreadyAdmittedModal(true);
    }
  }, [existingActiveAdmission]);

  const resetAdmissionForm = useCallback(() => {
    setSelectedPatient(null);
    setShowAlreadyAdmittedModal(false);
    setSelectedIPOrder(null);
    setPatientPendingOrder(null);
    setCurrentStep(1);
    setSelectedWard(null);
    setSelectedRoom(null);
    setSelectedBed(null);
    setSelectedPackage(null);
    setOpTransferData(null);
    setFormData({
      doctorId: '',
      admissionDate: getLocalDateTimeInput(),
      expectedDischargeDate: '',
      admissionType: 'REGULAR',
      diagnosis: '',
      chiefComplaint: '',
      orderPassedBy: '',
      notes: ''
    });
    setVitals({
      bloodPressure: '',
      temperature: '',
      pulseRate: '',
      saturation: '',
      respiratoryRate: '',
      weight: '',
      height: ''
    });
    setMedicalHistory({
      preExistingDiseases: '',
      chronicConditions: '',
      hasPastSurgeries: false,
      pastSurgeries: '',
      familyMedicalHistory: '',
    });
    setMedications([]);
    setAllergies([]);
    setAdvanceDepositAmount(0);
    setError('');
    lastInitializedPatientIdRef.current = null;
    if (typeof window !== 'undefined' && window.location.search) {
      window.history.replaceState({}, '', window.location.pathname);
    }
  }, []);

  const handleBack = useCallback(() => {
    resetAdmissionForm();
    if (paramReturnUrl && !(isReceptionist && paramReturnUrl === '/ip/dashboard')) {
      router.push(paramReturnUrl);
    } else if (isReceptionist) {
      router.push('/dashboard');
    } else if (typeof window !== 'undefined' && window.history.length > 1) {
      router.back();
    } else {
      router.push('/ip/dashboard');
    }
  }, [paramReturnUrl, isReceptionist, router, resetAdmissionForm]);

  // Fullscreen change listener
  useEffect(() => {
    const handleFsChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement));
    };
    document.addEventListener('fullscreenchange', handleFsChange);
    return () => document.removeEventListener('fullscreenchange', handleFsChange);
  }, []);

  const toggleFullScreen = () => {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen().catch(() => {});
    } else {
      document.exitFullscreen().catch(() => {});
    }
  };

  // Click outside to close patient dropdown
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (patientDropdownRef.current && !patientDropdownRef.current.contains(e.target as Node)) {
        setIsPatientDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // Handle Escape key to close open modals or return to previous screen
  useEffect(() => {
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key !== 'Escape' && e.key !== 'Esc') return;

      // If Already Admitted warning modal is open, close it
      if (showAlreadyAdmittedModal) {
        setShowAlreadyAdmittedModal(false);
        return;
      }

      // If patient dropdown is open, close it first
      if (isPatientDropdownOpen) {
        setIsPatientDropdownOpen(false);
        return;
      }

      // If Quick Patient Intake modal is open, close it first
      if (showQuickPatientModal) {
        setShowQuickPatientModal(false);
        return;
      }

      // If Unknown patient dialog is open, close it
      if (showUnknownDialog) {
        setShowUnknownDialog(false);
        return;
      }

      // If signature pad is open, close it
      if (showSigPad) {
        setShowSigPad(false);
        return;
      }

      // If Pre-admit modal is open, close it
      if (showPreAdmitModal) {
        setShowPreAdmitModal(false);
        return;
      }

      // Otherwise, return back to previous screen
      e.preventDefault();
      e.stopPropagation();
      handleBack();
    };

    window.addEventListener('keydown', handleEsc, true);
    return () => window.removeEventListener('keydown', handleEsc, true);
  }, [handleBack, showAlreadyAdmittedModal, isPatientDropdownOpen, showQuickPatientModal, showUnknownDialog, showSigPad, showPreAdmitModal]);

  const searchPatients = useCallback(async (query: string) => {
    setSearching(true);
    try {
      const res = await fetch(`/api/patients?search=${encodeURIComponent(query)}&limit=30`);
      const data = await res.json();
      const all: Patient[] = data.success ? data.data : [];
      setSearchResults(all);
    } catch { setSearchResults([]); }
    finally { setSearching(false); }
  }, []);

  const unadmittedResults = useMemo(() => {
    return searchResults.filter(p => !admittedPatientIds.has(p.id));
  }, [searchResults, admittedPatientIds]);

  useEffect(() => {
    const t = setTimeout(() => searchPatients(patientSearch), 300);
    return () => clearTimeout(t);
  }, [patientSearch, searchPatients]);

  const dailyRate = selectedWard ? parseFloat(selectedWard.dailyRoomCharge) : 0;
  const selectedDoctorObj = doctors.find((d: any) => String(d.id) === String(formData.doctorId));
  const selectedDoctorDailyVisitCharge = (() => {
    if (!selectedDoctorObj) return 0;
    const baseFee = Number(selectedDoctorObj.consultationFee || 0);
    const roomCharges: Record<string, any> = doctorFeeMaster?.[selectedDoctorObj.id]?.roomVisitingCharges || {};
    if (!selectedWard || Object.keys(roomCharges).length === 0) return baseFee;
    const candidates = [selectedWard.id, selectedWard.wardType, selectedWard.wardName, selectedRoom?.roomNumber]
      .filter(Boolean)
      .map((c: any) => String(c).trim().toLowerCase());
    for (const [k, val] of Object.entries(roomCharges)) {
      const n = Number(val);
      if (!isNaN(n) && n > 0 && candidates.includes(k.trim().toLowerCase())) return n;
    }
    for (const [k, val] of Object.entries(roomCharges)) {
      const n = Number(val);
      const normKey = k.trim().toLowerCase().replace(/\s+ward$/i, '').trim();
      if (!isNaN(n) && n > 0 && normKey && candidates.some(c => c.replace(/\s+ward$/i, '').trim() === normKey || c.includes(normKey) || normKey.includes(c))) {
        return n;
      }
    }
    return baseFee;
  })();
  const estimatedDays = (() => {
    if (!formData.expectedDischargeDate) return null;
    const diff = (new Date(formData.expectedDischargeDate).getTime() - new Date(formData.admissionDate).getTime()) / (1000 * 60 * 60 * 24);
    return Math.max(1, Math.ceil(diff));
  })();
  const estimatedCost = selectedPackage 
    ? parseFloat(selectedPackage.packagePrice.toString())
    : (estimatedDays ? estimatedDays * dailyRate : null);

  const packageCategories = ['All', ...Array.from(new Set(packages.map(p => p.category).filter(Boolean)))];
  const filteredPackages = packages.filter(p => {
    const matchesCat = packageCategory === 'All' || p.category === packageCategory;
    const matchesSearch = !packageSearch.trim() || 
      p.packageName.toLowerCase().includes(packageSearch.toLowerCase()) ||
      (p.inclusions && p.inclusions.toLowerCase().includes(packageSearch.toLowerCase())) ||
      (p.category && p.category.toLowerCase().includes(packageSearch.toLowerCase()));
    return matchesCat && matchesSearch;
  });

  const handleOpenUnknownDialog = (gender: 'MALE' | 'FEMALE') => {
    setUnknownGender(gender);
    setUnknownAge('');
    setUnknownPhone('');
    setUnknownPathway(pathway === 'ACCIDENT_MLC' ? 'ACCIDENT_MLC' : 'EMERGENCY');
    setShowUnknownDialog(true);
  };

  const handleConfirmUnknownPatient = async () => {
    setShowUnknownDialog(false);
    setCreatingUnknown(true);
    setError('');
    try {
      const now = new Date();
      const timeStr = now.toLocaleTimeString('en-US', { hour12: false, hour: '2-digit', minute: '2-digit' }).replace(':', '');
      const dateStr = now.toISOString().slice(2, 10).replace(/-/g, '');
      const uniqueSuffix = `ER-${dateStr}-${timeStr}`;
      const parsedAge = unknownAge.trim() ? parseInt(unknownAge.trim()) : null;

      const res = await fetch('/api/patients', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          firstName: 'Unknown',
          lastName: `${unknownGender === 'MALE' ? 'Male' : 'Female'} (${uniqueSuffix})`,
          gender: unknownGender,
          age: parsedAge,
          phone: unknownPhone.trim() || '0000000000',
          address: 'Emergency Casualty Arrival (Unidentified)',
          isEmergencyUnknown: true
        })
      });

      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || 'Failed to auto-generate unknown emergency patient');
      }

      const newPat = data.data;
      setSelectedPatient(newPat);

      if (unknownPathway === 'ACCIDENT_MLC') {
        setPathway('ACCIDENT_MLC');
        setFormData(prev => ({
          ...prev,
          admissionType: 'TRAUMA_MLC',
          diagnosis: 'RTA / Accidental Trauma (Police Intimation Required)',
          chiefComplaint: 'Unconscious / Accident victim brought by passerby / 108 Ambulance'
        }));
        setMlcData(prev => ({
          ...prev,
          broughtBy: '108 Ambulance / Passerby',
          relationship: 'Emergency Attender',
          emergencyType: 'RTA (Road Traffic Accident)',
          injuries: 'Blunt trauma / Head injury / Lacerations noted on arrival',
          isPoliceInformed: true
        }));
      } else {
        setPathway('EMERGENCY');
        setFormData(prev => ({
          ...prev,
          admissionType: 'EMERGENCY',
          diagnosis: 'Acute Trauma / ER Emergency Stabilization',
          chiefComplaint: 'Brought by 108 Ambulance (Unconscious / Unidentified Arrival)'
        }));
      }
      setConsentPending(true);

      // Auto-assign ICU or Emergency ward and first available bed
      const targetWard = wards.find(w => w.wardType === 'ICU') || wards[0];
      if (targetWard) {
        setSelectedWard(targetWard);
        for (const r of targetWard.rooms) {
          const availBed = r.beds.find(b => b.status === 'AVAILABLE');
          if (availBed) {
            setSelectedRoom(r);
            setSelectedBed(availBed);
            break;
          }
        }
      }

      // Auto-assign doctor if available
      if (doctors.length > 0 && !formData.doctorId) {
        setFormData(prev => ({ ...prev, doctorId: doctors[0].id }));
      }
    } catch (err: any) {
      setError(err.message || 'Could not auto-generate unknown emergency patient');
    } finally {
      setCreatingUnknown(false);
    }
  };

  const handleRapidEmergencyFill = () => {
    // 1. Auto-assign ICU or Emergency ward and first available bed
    const targetWard = wards.find(w => w.wardType === 'ICU') || wards[0];
    if (targetWard) {
      setSelectedWard(targetWard);
      for (const r of targetWard.rooms) {
        const availBed = r.beds.find(b => b.status === 'AVAILABLE');
        if (availBed) {
          setSelectedRoom(r);
          setSelectedBed(availBed);
          break;
        }
      }
    }

    // 2. Auto-assign doctor if not selected
    if (doctors.length > 0 && !formData.doctorId) {
      setFormData(prev => ({
        ...prev,
        doctorId: doctors[0].id,
        diagnosis: prev.diagnosis || (pathway === 'ACCIDENT_MLC' ? 'RTA / Accidental Trauma (Police Intimation Required)' : 'Acute Trauma / ER Emergency Stabilization'),
        chiefComplaint: prev.chiefComplaint || (pathway === 'ACCIDENT_MLC' ? 'Accident victim brought by passerby / 108 Ambulance' : 'Emergency Casualty Arrival - Stabilization required')
      }));
    } else {
      setFormData(prev => ({
        ...prev,
        diagnosis: prev.diagnosis || (pathway === 'ACCIDENT_MLC' ? 'RTA / Accidental Trauma (Police Intimation Required)' : 'Acute Trauma / ER Emergency Stabilization'),
        chiefComplaint: prev.chiefComplaint || (pathway === 'ACCIDENT_MLC' ? 'Accident victim brought by passerby / 108 Ambulance' : 'Emergency Casualty Arrival - Stabilization required')
      }));
    }

    // 3. Baseline vitals if empty
    setVitals(prev => ({
      ...prev,
      bloodPressure: prev.bloodPressure || '120/80',
      pulseRate: prev.pulseRate || '78',
      temperature: prev.temperature || '98.6',
      saturation: prev.saturation || '98',
      respiratoryRate: prev.respiratoryRate || '18',
      weight: prev.weight || '65',
      height: prev.height || '170',
    }));

    // 4. Consent pending & agreed
    setConsentPending(true);
    setConsentAgreed(true);

    // 5. If MLC, fill defaults
    if (pathway === 'ACCIDENT_MLC') {
      setMlcData(prev => ({
        ...prev,
        policeStation: prev.policeStation || 'Sathyamangalam PS',
        broughtBy: prev.broughtBy || '108 Ambulance / Attender',
        emergencyType: prev.emergencyType || 'RTA / Road Traffic Accident',
        injuries: prev.injuries || 'Blunt trauma / Lacerations noted on arrival',
        isPoliceInformed: true
      }));
    }

    // 6. Jump straight to review
    setActiveTab('review');
  };

  const handleUpdateUnknownDetails = async (newAge: number, newPhone: string) => {
    if (!selectedPatient) return;
    const cleanP = newPhone.trim();
    const updated = {
      ...selectedPatient,
      age: newAge,
      phone: cleanP || '0000000000'
    };
    setSelectedPatient(updated);
    try {
      await fetch(`/api/patients/${selectedPatient.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          age: newAge,
          phone: cleanP || '0000000000'
        })
      });
    } catch (e) {
      console.warn('Update error:', e);
    }
  };

  const getPreAdmitFormHtml = useCallback(() => {
    const docObj = doctors.find(d => String(d.id) === String(formData.doctorId));
    const docFullName = docObj 
      ? `Dr. ${docObj.firstName} ${docObj.lastName || ''}`.trim() 
      : (formData.doctorId ? `Dr. ${formData.doctorId}` : 'Duty Medical Officer');
    
    const wardRoomText = selectedWard
      ? (selectedRoom && selectedBed
          ? `${selectedWard.wardName} (Room ${selectedRoom.roomNumber}, Bed ${selectedBed.bedNumber})`
          : `${selectedWard.wardName} (Bed Allocation Pending)`)
      : 'Bed Allocation Pending';
    
    const patientFull = selectedPatient 
      ? `${selectedPatient.firstName} ${selectedPatient.lastName}`.trim() 
      : (consentGuardianName || 'Unknown Emergency Patient');
    
    const patId = selectedPatient?.patientId || '';
    const generatedIp = patId ? `IP-${patId.replace('PAT', '')}-01` : 'IP-EMERGENCY-01';

    const patientAge = selectedPatient?.age !== undefined && selectedPatient?.age !== null && selectedPatient?.age > 0 
      ? selectedPatient.age 
      : (unknownAge.trim() ? parseInt(unknownAge.trim()) : undefined);

    const patientPhone = selectedPatient?.phone && selectedPatient?.phone !== '0000000000' && selectedPatient?.phone !== '9999999999'
      ? selectedPatient.phone
      : (unknownPhone.trim() || '');

    if (pathway === 'ACCIDENT_MLC') {
      return generateStandardHospitalFormHtml({
        formCode: 'RH/039',
        language: consentLanguage,
        hospitalConfig: hospitalBranding,
        context: {
          patientName: patientFull,
          uhid: patId || 'PAT-TEMP-MLC',
          gender: selectedPatient?.gender || 'MALE',
          age: patientAge || '',
          phone: patientPhone,
          ward: selectedWard?.wardName || '',
          wardRoom: wardRoomText,
          roomNumber: selectedRoom?.roomNumber || '',
          bedNumber: selectedBed?.bedNumber || '',
          ipNo: generatedIp,
          consultantName: docFullName,
          doctorName: docFullName,
          guardianName: consentGuardianName || patientFull,
          relation: consentRelationship || 'Self',
          relationship: consentRelationship || 'Self',
          witnessName: consentWitnessName || 'Duty Staff Nurse / Staff',
          date: new Date().toLocaleDateString('en-GB')
        },
        signatures: {
          patient: consentSignature,
          doctor: '',
          witness: ''
        },
        customData: {
          arNumber: patId ? `AR/${new Date().getFullYear()}/${patId.replace('PAT', '')}` : `AR/${new Date().getFullYear()}/0001`,
          policeStation: mlcData.policeStation || 'Local Police Station',
          mark1: mlcData.mark1 || 'Noted on examination',
          mark2: mlcData.mark2 || 'None noted',
          broughtBy: mlcData.broughtBy || 'Passerby / 108 Ambulance',
          relationship: mlcData.relationship || 'Emergency Attender',
          emergencyType: mlcData.emergencyType || 'RTA / Accident Trauma',
          mechanismOfInjury: formData.chiefComplaint || `Impact and trauma related to ${mlcData.emergencyType}`,
          injuries: mlcData.injuries || formData.diagnosis || 'Blunt injury / Trauma sustained',
          injury1: mlcData.injuries || formData.diagnosis || 'Blunt injury / Trauma sustained',
          injuriesSustained: [mlcData.injuries || formData.diagnosis || 'Blunt trauma / Injury sustained'].filter(Boolean),
          injuryNature: 'GRIEVOUS',
          isPoliceInformed: mlcData.isPoliceInformed,
          outcome: selectedWard ? `ADMITTED TO ${selectedWard.wardName.toUpperCase()} (R.${selectedRoom?.roomNumber || '—'} / B.${selectedBed?.bedNumber || '—'})` : 'ADMITTED FOR STABILIZATION',
          doctorRegNo: docObj?.employeeCode || 'REG-ACTIVE'
        }
      });
    }

    const commonContext = {
      patientName: patientFull,
      uhid: patId || 'PAT-TEMP-ER',
      gender: selectedPatient?.gender || 'MALE',
      age: patientAge || '',
      phone: patientPhone,
      ward: selectedWard?.wardName || '',
      wardRoom: wardRoomText,
      roomNumber: selectedRoom?.roomNumber || '',
      bedNumber: selectedBed?.bedNumber || '',
      ipNo: generatedIp,
      consultantName: docFullName,
      doctorName: docFullName,
      guardianName: consentGuardianName || patientFull,
      relation: consentRelationship || 'Self',
      relationship: consentRelationship || 'Self',
      witnessName: consentWitnessName || 'Duty Staff Nurse / Staff',
      date: new Date().toLocaleDateString('en-GB')
    };

    const commonSignatures = {
      patient: consentSignature,
      doctor: '',
      witness: ''
    };

    const stayDaysVal = (() => {
      if (formData.admissionDate && formData.expectedDischargeDate) {
        const start = new Date(formData.admissionDate).getTime();
        const end = new Date(formData.expectedDischargeDate).getTime();
        const diff = Math.ceil((end - start) / (1000 * 60 * 60 * 24));
        return Math.max(1, isNaN(diff) ? 1 : diff);
      }
      return 1;
    })();

    const combinedDailyRate =
      (Number(selectedWard?.dailyRoomCharge || 0)) +
      (Number(selectedDoctorDailyVisitCharge || 0)) +
      (Number((selectedWard as any)?.dailyNursingCharge || 0)) +
      (Number((selectedWard as any)?.dailyBioMedicalCharge || 0));

    const estTotal = customTotalEstimate !== null && customTotalEstimate !== undefined
      ? customTotalEstimate
      : combinedDailyRate * stayDaysVal;

    const estimateCustomData = {
      relationName: consentRelationship === 'Self' ? '' : (consentGuardianName || 'Relative / Attender'),
      witnessName: consentWitnessName || 'Front Desk Admission Officer',
      estimatedAmount: estTotal,
      wardName: selectedWard?.wardName || '',
      bedNumber: selectedBed?.bedNumber || '',
      roomNumber: selectedRoom?.roomNumber || '',
      dailyBedRate: combinedDailyRate,
      stayDays: stayDaysVal,
      packageName: selectedPackage?.packageName,
      packagePrice: selectedPackage?.packagePrice,
      packageDays: selectedPackage?.includedDays
    };

    if (previewDocType === 'ESTIMATE') {
      return generateStandardHospitalFormHtml({
        formCode: 'RH/ESTIMATE',
        language: consentLanguage,
        hospitalConfig: hospitalBranding,
        context: commonContext,
        signatures: commonSignatures,
        customData: estimateCustomData
      });
    }

    if (previewDocType === 'BOTH') {
      const html1 = generateStandardHospitalFormHtml({
        formCode: 'RH/002',
        language: consentLanguage,
        hospitalConfig: hospitalBranding,
        context: commonContext,
        signatures: commonSignatures,
        customData: {
          relationName: consentRelationship === 'Self' ? '' : (consentGuardianName || 'Relative / Attender'),
          witnessName: consentWitnessName || 'Duty Staff Nurse / Staff'
        }
      });
      const html2 = generateStandardHospitalFormHtml({
        formCode: 'RH/ESTIMATE',
        language: consentLanguage,
        hospitalConfig: hospitalBranding,
        context: commonContext,
        signatures: commonSignatures,
        customData: estimateCustomData
      });

      const page2Match = html2.match(/<div class="form-page-container">([\s\S]*?)<\/body>/i);
      if (page2Match) {
        return html1.replace('</body>', `<div style="page-break-before: always; margin-top: 15px;"></div><div class="form-page-container">${page2Match[1]}</body>`);
      }
      return html1;
    }

    // Default: RH/002 Standalone Page
    return generateStandardHospitalFormHtml({
      formCode: 'RH/002',
      language: consentLanguage,
      hospitalConfig: hospitalBranding,
      context: commonContext,
      signatures: commonSignatures,
      customData: {
        relationName: consentRelationship === 'Self' ? '' : (consentGuardianName || 'Relative / Attender'),
        witnessName: consentWitnessName || 'Duty Staff Nurse / Staff'
      }
    });
  }, [doctors, formData.doctorId, formData.diagnosis, formData.admissionDate, formData.expectedDischargeDate, selectedWard, selectedRoom, selectedBed, selectedPackage, selectedPatient, consentGuardianName, consentRelationship, consentWitnessName, consentSignature, consentLanguage, hospitalBranding, pathway, mlcData, unknownAge, unknownPhone, customTotalEstimate, previewDocType]);

  const handlePrintPreAdmitForm = () => {
    const html = getPreAdmitFormHtml();
    const printWin = window.open('', '_blank', 'width=900,height=950');
    if (!printWin) {
      alert('Please allow popups to print the standard form.');
      return;
    }
    printWin.document.open();
    printWin.document.write(html);
    printWin.document.close();
    printWin.focus();
    setTimeout(() => {
      printWin.print();
    }, 350);
  };

  const executeAdmission = async () => {
    setError('');
    if (!selectedPatient) { setError('Please select a patient to admit'); return; }
    if (existingActiveAdmission) {
      setError(`Patient is already admitted in ${existingActiveAdmission.ward?.wardName || 'Ward'} (Room ${existingActiveAdmission.roomNumber || 'N/A'}, Bed ${existingActiveAdmission.bedNumber || 'N/A'}). Duplicate admission cannot be created.`);
      setShowAlreadyAdmittedModal(true);
      return;
    }
    if (admissionPlanType === 'PACKAGE' && !selectedPackage) {
      setError('Please select a surgery package');
      return;
    }
    if (!selectedWard || !selectedRoom || !selectedBed) {
      setError('Please select a Ward, Room, and Bed for the patient');
      setActiveTab('bed');
      return;
    }

    setLoading(true);
    try {
      const res = await fetch('/api/ip/admissions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          patientId: selectedPatient.id,
          doctorId: formData.doctorId || null,
          wardId: selectedWard.id,
          roomId: selectedRoom.id,
          bedId: selectedBed.id,
          admissionDate: formData.admissionDate,
          expectedDischargeDate: formData.expectedDischargeDate || null,
          admissionType: formData.admissionType,
          diagnosis: formData.diagnosis,
          chiefComplaint: formData.chiefComplaint || null,
          orderPassedBy: formData.orderPassedBy || null,
          notes: formData.orderPassedBy 
            ? (formData.notes ? `[Order Passed By: ${formData.orderPassedBy}] ${formData.notes}` : `[Order Passed By: ${formData.orderPassedBy}]`)
            : formData.notes,
          surgeryPackageId: selectedPackage ? selectedPackage.id : null,
          surgeryPackageName: selectedPackage ? selectedPackage.packageName : null,
          surgeryPackagePrice: selectedPackage ? parseFloat(selectedPackage.packagePrice.toString()) : null,
          estimatedStayCost: customTotalEstimate,
          initialAdvanceAmount: advanceDepositAmount,
          advancePaymentMode: advancePaymentMode,
          vitals: (vitals.bloodPressure || vitals.temperature || vitals.pulseRate || vitals.saturation || vitals.respiratoryRate || vitals.weight) ? vitals : null,
          opVisitId: opVisitId || null,
          medicalHistory,
          medications,
          allergies,
          accidentData: pathway === 'ACCIDENT_MLC' ? {
            policeStation: mlcData.policeStation,
            identificationMarks: [mlcData.mark1, mlcData.mark2].filter(Boolean),
            broughtBy: mlcData.broughtBy,
            relationship: mlcData.relationship,
            emergencyType: mlcData.emergencyType,
            injuriesSustained: mlcData.injuries ? [mlcData.injuries] : [],
            isPoliceInformed: mlcData.isPoliceInformed
          } : null,
          isEmergencyFastTrack: pathway === 'EMERGENCY',
          consentPending: pathway === 'EMERGENCY' && consentPending,
          ipOrderId: selectedIPOrder?.id || null
        }),
      });
      if (!res.ok) { const d = await res.json(); throw new Error(d.error || 'Failed to create admission'); }
      const admission = await res.json();

      // Automatically store the mandatory pre-admission consent record (RH/002 or RH/039)
      try {
        const docObj = doctors.find(d => d.id === formData.doctorId);
        await fetch('/api/clinical/consents', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            admissionId: admission.id,
            patientId: selectedPatient.id,
            consentType: pathway === 'ACCIDENT_MLC' ? 'MEDICO_LEGAL' : 'GENERAL_ADMISSION',
            title: pathway === 'ACCIDENT_MLC' ? 'Accident Register & Police Intimation (RH/039)' : 'Medical Consent Form - IP (General Consent for Admission)',
            procedureName: formData.diagnosis || 'Inpatient Admission & Care',
            language: consentLanguage === 'TA' ? 'Tamil' : consentLanguage === 'BILINGUAL' ? 'Bilingual' : 'English',
            patientOrGuardianName: consentGuardianName || `${selectedPatient.firstName} ${selectedPatient.lastName}`,
            relationship: consentRelationship || 'Self',
            signatureDataUrl: consentSignature || (consentPending ? 'EMERGENCY_CONSENT_PENDING' : 'DATA_PENDING_PHYSICAL_SIGNATURE'),
            witnessName: consentWitnessName || 'Hospital Admin Staff',
            doctorName: docObj ? `Dr. ${docObj.firstName} ${docObj.lastName}` : 'Attending Physician',
            consentContent: pathway === 'ACCIDENT_MLC'
              ? `ACCIDENT / MEDICO-LEGAL REGISTRATION: Brought by ${mlcData.broughtBy || 'Attender'}, Police Station: ${mlcData.policeStation || 'Local PS'}, Injuries: ${mlcData.injuries || formData.diagnosis || 'Blunt trauma'}`
              : (consentPending
                ? 'EMERGENCY FAST-TRACK ADMISSION: Bed allocated prior to attender signature for critical stabilization. Consent undertaking pending.'
                : 'General Inpatient Admission, Medical Investigations, Emergency Interventions, Treatment and Payment Undertaking (RH/002)')
          })
        });
      } catch (cErr) {
        console.warn('Pre-admission consent record note:', cErr);
      }

      // Automatically log initial advance / deposit payment request for Cashier collection
      if (advanceDepositAmount && advanceDepositAmount > 0 && createAdvancePaymentRequest) {
        try {
          const docObj = doctors.find(d => d.id === formData.doctorId);
          const docFullName = docObj ? `Dr. ${docObj.firstName} ${docObj.lastName}` : (formData.orderPassedBy || 'Attending Physician');
          await fetch('/api/cashier/payment-requests', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              requestType: 'ADMISSION_ADVANCE',
              patientId: selectedPatient.id,
              patientName: `${selectedPatient.firstName} ${selectedPatient.lastName}`,
              admissionId: admission.id,
              amount: advanceDepositAmount,
              doctorName: docFullName,
              notes: `Admission Advance Deposit (${advancePaymentMode}) for Bed ${selectedBed?.bedNumber || selectedWard?.wardName || 'IP Bed'}`
            })
          });
        } catch (advErr) {
          console.warn('Could not post admission advance request to cashier:', advErr);
        }
      }

      setShowPreAdmitModal(false);
      resetAdmissionForm();
      setSuccess(true);
      toast.success('Admission completed successfully!');
      if (!isReceptionist) {
        router.prefetch(`/ip/admissions/${admission.id}`);
        setTimeout(() => {
          startTransition(() => {
            router.push(`/ip/admissions/${admission.id}`);
          });
        }, 500);
      }
    } catch (err: any) {
      setError(err.message || 'Failed to create admission');
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = async () => {
    setError('');
    if (!selectedPatient) { setError('Please select a patient to admit'); return; }
    if (existingActiveAdmission) {
      setError(`Patient is already admitted in ${existingActiveAdmission.ward?.wardName || 'Ward'} (Room ${existingActiveAdmission.roomNumber || 'N/A'}, Bed ${existingActiveAdmission.bedNumber || 'N/A'}). Duplicate admission cannot be created.`);
      setShowAlreadyAdmittedModal(true);
      return;
    }
    if (admissionPlanType === 'PACKAGE' && !selectedPackage) {
      setError('Please select a surgery package');
      return;
    }
    if (!selectedWard || !selectedRoom || !selectedBed) {
      setError('Please select a Ward, Room, and Bed for the patient');
      return;
    }
    if (!consentAgreed && !(pathway === 'EMERGENCY' && consentPending)) {
      setError('Please confirm admission consent undertaking (RH/002)');
      return;
    }

    await executeAdmission();
  };

  const isFormValid = !!(
    selectedPatient &&
    !existingActiveAdmission &&
    selectedWard &&
    selectedRoom &&
    selectedBed &&
    (admissionPlanType !== 'PACKAGE' || selectedPackage) &&
    (consentAgreed || (pathway === 'EMERGENCY' && consentPending))
  );

  const totalAvailableBeds = wards.reduce(
    (acc, w) => acc + w.rooms.reduce((rAcc, r) => rAcc + r.beds.filter(b => b.status === 'AVAILABLE').length, 0),
    0
  );

  return (
    <div className="min-h-screen bg-[#f8fafc] flex flex-col font-sans text-slate-800 w-full pl-[env(safe-area-inset-left)] pr-[env(safe-area-inset-right)]">
      <StandardHeader />

      {/* ── Sub Navigation Strip matching IP Dashboard ── */}
      <div className="bg-[#f1f5f9] border-b border-slate-300 px-4 pt-1 flex items-center justify-between text-xs shrink-0 overflow-x-auto">
        <div className="flex items-center gap-1">
          <span className="px-3.5 py-2 border-t-2 border-[#ea580c] bg-white text-[#ea580c] border-x border-slate-300 -mb-[1px] z-10 font-bold whitespace-nowrap flex items-center gap-1.5 shadow-2xs">
            <UserPlus size={13} />
            <span>New Admission</span>
          </span>
          <Link
            href="/ip/dashboard?view=list"
            className="px-3.5 py-2 text-slate-700 hover:text-slate-900 bg-transparent hover:bg-slate-200/50 font-bold whitespace-nowrap flex items-center gap-1.5 transition-colors"
          >
            <Users size={13} />
            <span>Active Inpatients</span>
          </Link>
          <Link
            href="/ip/dashboard?view=list&filter=OP_TRANSFER"
            className="px-3.5 py-2 text-slate-700 hover:text-slate-900 bg-transparent hover:bg-slate-200/50 font-bold whitespace-nowrap flex items-center gap-1.5 transition-colors"
          >
            <Stethoscope size={13} className="text-blue-600" />
            <span>OP Transfer</span>
          </Link>
          <Link
            href="/ip/dashboard?view=list&filter=EMERGENCY"
            className="px-3.5 py-2 text-slate-700 hover:text-slate-900 bg-transparent hover:bg-slate-200/50 font-bold whitespace-nowrap flex items-center gap-1.5 transition-colors"
          >
            <Zap size={13} className="text-red-600" />
            <span>Emergency (ER)</span>
          </Link>
          <Link
            href="/ip/dashboard?view=list&filter=MLC"
            className="px-3.5 py-2 text-slate-700 hover:text-slate-900 bg-transparent hover:bg-slate-200/50 font-bold whitespace-nowrap flex items-center gap-1.5 transition-colors"
          >
            <AlertTriangle size={13} className="text-rose-600" />
            <span>Accident / MLC</span>
          </Link>
          <Link
            href="/ip/dashboard?view=list&filter=MATERNITY"
            className="px-3.5 py-2 text-slate-700 hover:text-slate-900 bg-transparent hover:bg-slate-200/50 font-bold whitespace-nowrap flex items-center gap-1.5 transition-colors"
          >
            <Baby size={13} className="text-pink-600" />
            <span>Maternity</span>
          </Link>
          <span className="h-4 w-[1px] bg-slate-300 mx-1 self-center" />
          <Link
            href="/ip/dashboard?tab=history"
            className="px-3.5 py-2 text-slate-700 hover:text-slate-900 bg-transparent hover:bg-slate-200/50 font-bold whitespace-nowrap flex items-center gap-1.5 transition-colors"
          >
            <Clock size={13} />
            <span>Discharge History</span>
          </Link>
          <Link
            href="/ip/dashboard?tab=wards"
            className="px-3.5 py-2 text-slate-700 hover:text-slate-900 bg-transparent hover:bg-slate-200/50 font-bold whitespace-nowrap flex items-center gap-1.5 transition-colors"
          >
            <Building size={13} />
            <span>Ward &amp; Beds Occupancy</span>
          </Link>
        </div>
      </div>

      <main className="w-full mx-auto px-2 sm:px-4 md:px-6 lg:px-8 py-3 flex flex-col space-y-3 max-w-full pb-[max(3rem,calc(env(safe-area-inset-bottom)+1.5rem))]">
        {/* Single Form Card matching OP Registration UI - Full Width Responsive */}
        <div className="bg-white border border-slate-300 rounded-lg p-3 sm:p-4 md:p-5 shadow-xs flex flex-col space-y-3 w-full">
          {isAdmin && (
            <div className="flex items-center justify-end pb-2 border-b border-slate-200 shrink-0">
              <button
                type="button"
                onClick={() => setAdminConsultationMode(prev => !prev)}
                className="px-2.5 py-1 text-xs font-bold rounded border transition flex items-center gap-1.5 shadow-2xs bg-teal-50 border-teal-300 text-teal-800 hover:bg-teal-100 cursor-pointer"
              >
                <Stethoscope size={12} />
                <span>{adminConsultationMode ? 'Switch to Reception Desk Mode' : 'Switch to Clinical Advice Mode'}</span>
              </button>
            </div>
          )}

          {/* Error Alert */}
          {error && (
            <div className="p-2 bg-rose-50 border border-rose-300 text-rose-800 text-xs rounded flex items-center justify-between shrink-0">
              <span className="font-semibold">{error}</span>
              <button
                type="button"
                onClick={() => setError('')}
                className="text-rose-600 hover:text-rose-900 font-bold ml-2 text-sm cursor-pointer"
              >
                ✕
              </button>
            </div>
          )}

          {/* ── ALREADY ADMITTED ALERT BANNER (TOP ALERT) ── */}
          {existingActiveAdmission && selectedPatient && (
            <div className="p-3 bg-gradient-to-r from-amber-50 via-rose-50 to-amber-50 border-2 border-amber-400 text-amber-950 rounded-lg shadow-sm flex flex-col md:flex-row items-start md:items-center justify-between gap-3 shrink-0 animate-in fade-in slide-in-from-top-2">
              <div className="flex items-start gap-3">
                <div className="w-9 h-9 rounded-full bg-amber-100 text-amber-700 flex items-center justify-center shrink-0 border border-amber-300 shadow-2xs mt-0.5">
                  <AlertTriangle size={18} strokeWidth={2.5} />
                </div>
                <div className="space-y-0.5">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-xs font-black uppercase tracking-wider text-amber-900 flex items-center gap-1.5">
                      <span>⚠️ Patient is Already Admitted!</span>
                    </span>
                    <span className="bg-amber-200 text-amber-900 text-[10px] font-black px-2 py-0.5 rounded-full border border-amber-300">
                      Active Inpatient Stay
                    </span>
                    <span className="text-[11px] font-mono text-slate-600">
                      IP #{existingActiveAdmission.id?.slice(0, 8)}
                    </span>
                  </div>
                  <p className="text-xs text-amber-950 leading-snug">
                    <strong className="font-bold text-slate-900">{selectedPatient.firstName} {selectedPatient.lastName}</strong> ({selectedPatient.patientId}) is currently occupying{' '}
                    <strong className="font-black text-amber-900">
                      {existingActiveAdmission.ward?.wardName || 'Inpatient Ward'} • Room {existingActiveAdmission.roomNumber || existingActiveAdmission.room?.roomNumber || '—'} • Bed {existingActiveAdmission.bedNumber || existingActiveAdmission.bed?.bedNumber || '—'}
                    </strong>
                    {existingActiveAdmission.doctor && (
                      <> under <strong className="font-semibold text-slate-800">Dr. {existingActiveAdmission.doctor.firstName} {existingActiveAdmission.doctor.lastName}</strong></>
                    )}
                    {existingActiveAdmission.admissionDate && (
                      <> on <strong className="font-semibold text-slate-800">{new Date(existingActiveAdmission.admissionDate).toLocaleDateString()}</strong></>
                    )}.
                  </p>
                  <p className="text-[11px] text-amber-800 font-medium">
                    Duplicate admission cannot be created while this patient has an active inpatient stay.
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0 w-full md:w-auto justify-end flex-wrap">
                <button
                  type="button"
                  onClick={() => setShowAlreadyAdmittedModal(true)}
                  className="bg-amber-200 hover:bg-amber-300 text-amber-950 border border-amber-400 px-3 py-1.5 rounded text-xs font-bold transition flex items-center gap-1 cursor-pointer"
                >
                  <Eye size={12} />
                  <span>View Warning Details</span>
                </button>
                <Link
                  href={`/ip/admissions/${existingActiveAdmission.id}`}
                  className="bg-teal-700 hover:bg-teal-800 text-white px-3 py-1.5 rounded text-xs font-bold transition flex items-center gap-1 shadow-xs"
                >
                  <ChevronRight size={12} />
                  <span>Open Active IP File</span>
                </Link>
                <button
                  type="button"
                  onClick={resetAdmissionForm}
                  className="bg-white hover:bg-slate-100 text-slate-700 border border-slate-300 px-3 py-1.5 rounded text-xs font-bold transition cursor-pointer"
                >
                  Change Patient
                </button>
              </div>
            </div>
          )}

          {/* ── Doctor IP Admission Orders Queue (Visible to Receptionist and Admin only) ── */}
          {(!isDoctor || isAdmin) && (
            <div className="shrink-0">
              <DoctorAdmissionOrdersQueue
                onSelectOrder={handleSelectOrder}
                selectedOrderId={selectedIPOrder?.id || paramOrderId || undefined}
                selectedPatientId={selectedPatient?.id}
                selectedPatientName={selectedPatient ? `${selectedPatient.firstName} ${selectedPatient.lastName || ''}`.trim() : undefined}
              />
            </div>
          )}

          {/* Step 1: Patient & Clinical Information */}
          {(currentStep === 1 || (isDoctor && !isAdmin)) && (
            <div className="w-full flex flex-col space-y-3 pt-1">
              {/* Pathway Selector Bar */}
              <div className="flex flex-wrap items-center justify-between gap-1.5 p-1 bg-slate-50 rounded border border-slate-200 shrink-0">
                <div className="flex items-center gap-1.5 flex-wrap">
                  <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider ml-1 flex items-center gap-1">
                    {isOrderLocked && <Lock size={11} className="text-amber-600" />}
                    <span>Pathway:</span>
                  </span>
                  <button
                    type="button"
                    disabled={isOrderLocked}
                    onClick={() => {
                      if (isOrderLocked) return;
                      setPathway('OP_TRANSFER');
                      setFormData(prev => ({ ...prev, admissionType: 'REGULAR' }));
                    }}
                    className={`px-2.5 py-1 rounded text-xs font-bold transition flex items-center gap-1 ${
                      isOrderLocked ? 'cursor-not-allowed' : 'cursor-pointer'
                    } ${
                      pathway === 'OP_TRANSFER'
                        ? 'bg-blue-700 text-white shadow-xs'
                        : isOrderLocked ? 'bg-slate-100 text-slate-400 border border-slate-200 opacity-60' : 'bg-white hover:bg-slate-100 text-slate-700 border border-slate-200'
                    }`}
                  >
                    <Stethoscope size={12} />
                    <span>OP Transfer</span>
                  </button>
                  <button
                    type="button"
                    disabled={isOrderLocked}
                    onClick={() => {
                      if (isOrderLocked) return;
                      setPathway('EMERGENCY');
                      setFormData(prev => ({ ...prev, admissionType: 'EMERGENCY' }));
                      setConsentPending(true);
                      const icuWard = wards.find(w => w.wardType === 'ICU');
                      if (icuWard) setSelectedWard(icuWard);
                    }}
                    className={`px-2.5 py-1 rounded text-xs font-bold transition flex items-center gap-1 ${
                      isOrderLocked ? 'cursor-not-allowed' : 'cursor-pointer'
                    } ${
                      pathway === 'EMERGENCY'
                        ? 'bg-red-700 text-white shadow-xs'
                        : isOrderLocked ? 'bg-slate-100 text-slate-400 border border-slate-200 opacity-60' : 'bg-white hover:bg-red-50 text-red-700 border border-red-200'
                    }`}
                  >
                    <Zap size={12} />
                    <span>Emergency (ER) Fast-Track</span>
                  </button>
                  <button
                    type="button"
                    disabled={isOrderLocked}
                    onClick={() => {
                      if (isOrderLocked) return;
                      setPathway('ACCIDENT_MLC');
                      setFormData(prev => ({ ...prev, admissionType: 'TRAUMA_MLC' }));
                    }}
                    className={`px-2.5 py-1 rounded text-xs font-bold transition flex items-center gap-1 ${
                      isOrderLocked ? 'cursor-not-allowed' : 'cursor-pointer'
                    } ${
                      pathway === 'ACCIDENT_MLC'
                        ? 'bg-rose-900 text-white shadow-xs'
                        : isOrderLocked ? 'bg-slate-100 text-slate-400 border border-slate-200 opacity-60' : 'bg-white hover:bg-rose-50 text-rose-800 border border-rose-200'
                    }`}
                  >
                    <AlertTriangle size={12} className={pathway === 'ACCIDENT_MLC' ? "text-white" : "text-rose-600"} />
                    <span>Accident / MLC (RH/039)</span>
                  </button>
                  <button
                    type="button"
                    disabled={isOrderLocked}
                    onClick={() => {
                      if (isOrderLocked) return;
                      setPathway('MATERNITY');
                      setFormData(prev => ({ ...prev, admissionType: 'MATERNITY' }));
                      const matWard = wards.find(w => w.wardName.toLowerCase().includes('matern') || w.wardName.toLowerCase().includes('labor'));
                      if (matWard) setSelectedWard(matWard);
                    }}
                    className={`px-2.5 py-1 rounded text-xs font-bold transition flex items-center gap-1 ${
                      isOrderLocked ? 'cursor-not-allowed' : 'cursor-pointer'
                    } ${
                      pathway === 'MATERNITY'
                        ? 'bg-pink-700 text-white shadow-xs'
                        : isOrderLocked ? 'bg-slate-100 text-slate-400 border border-slate-200 opacity-60' : 'bg-white hover:bg-pink-50 text-pink-800 border border-pink-200'
                    }`}
                  >
                    <Baby size={12} className={pathway === 'MATERNITY' ? "text-white" : "text-pink-600"} />
                    <span>Maternity Intake</span>
                  </button>
                </div>
                {!isOrderLocked && (pathway === 'EMERGENCY' || pathway === 'ACCIDENT_MLC') && (
                  <button
                    type="button"
                    onClick={handleRapidEmergencyFill}
                    className="px-2 py-0.5 bg-gradient-to-r from-amber-500 to-rose-600 text-white rounded text-[11px] font-bold shadow-xs cursor-pointer flex items-center gap-1 animate-pulse"
                    title="1-Click auto selects ICU Bed & Doctor"
                  >
                    <Zap size={11} />
                    <span>⚡ Rapid Fill</span>
                  </button>
                )}
              </div>

              {/* Admission Date & Search Patient Box (Matching OP Registration layout exactly) */}
              <div className="grid grid-cols-1 md:grid-cols-12 gap-3 bg-slate-50/70 p-3 rounded border border-slate-200/90 shrink-0">
                {/* Admission Date */}
                <div className="md:col-span-4 lg:col-span-3">
                  <div className="h-6 flex items-center justify-between mb-1">
                    <label className="text-xs font-semibold text-slate-700 flex items-center gap-1">
                      {isOrderLocked && <Lock size={11} className="text-amber-600" />}
                      <span>Admission Date</span>
                      <span className="text-rose-500">*</span>
                    </label>
                  </div>
                  <input
                    type="datetime-local"
                    disabled={isOrderLocked}
                    className={`w-full border border-slate-300 rounded px-2.5 py-1.5 text-xs font-medium shadow-2xs ${
                      isOrderLocked ? 'bg-slate-100 text-slate-600 cursor-not-allowed' : 'bg-white text-slate-800 focus:outline-none focus:border-teal-500'
                    }`}
                    value={formData.admissionDate}
                    onChange={e => setFormData({ ...formData, admissionDate: e.target.value })}
                  />
                </div>

                {/* Patient Search / Selected Patient */}
                <div className="md:col-span-8 lg:col-span-9">
                  <div className="h-6 flex items-center justify-between mb-1">
                    <label className="text-xs font-semibold text-slate-700 flex items-center gap-1">
                      {isOrderLocked && <Lock size={11} className="text-amber-600" />}
                      <span>{isOrderLocked ? 'Prescribed Patient' : 'Search Patient'}</span>
                      <span className="text-rose-500">*</span>
                    </label>
                    {!isOrderLocked && (
                      <button
                        type="button"
                        onClick={() => setShowQuickPatientModal(true)}
                        className="text-xs font-semibold text-teal-700 hover:text-teal-900 cursor-pointer flex items-center gap-1"
                      >
                        <UserPlus size={12} />
                        <span>+ Quick Register</span>
                      </button>
                    )}
                  </div>

                  {!selectedPatient ? (
                    <div className="relative" ref={patientDropdownRef}>
                      <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" size={13} />
                      <input
                        ref={searchInputRef}
                        type="text"
                        placeholder="Search by (Name/ID), Phone, Address..."
                        className="w-full pl-8 pr-8 py-1.5 bg-white border border-slate-300 rounded text-xs font-medium text-slate-900 focus:outline-none focus:border-teal-600 transition shadow-2xs placeholder:text-slate-400 cursor-pointer"
                        value={patientSearch}
                        onChange={e => {
                          setPatientSearch(e.target.value);
                          if (!isPatientDropdownOpen) setIsPatientDropdownOpen(true);
                        }}
                        onFocus={() => setIsPatientDropdownOpen(true)}
                        onClick={() => setIsPatientDropdownOpen(true)}
                      />
                      <div className="absolute right-2 top-1/2 -translate-y-1/2 flex items-center gap-1">
                        {searching && <Loader2 className="text-slate-400 animate-spin" size={13} />}
                        <button
                          type="button"
                          onClick={() => setIsPatientDropdownOpen(prev => !prev)}
                          className="p-0.5 text-slate-500 hover:text-teal-700 cursor-pointer"
                        >
                          <ChevronDown size={14} className={`transition-transform ${isPatientDropdownOpen ? 'rotate-180 text-teal-700' : ''}`} />
                        </button>
                      </div>

                      {/* Floating Dropdown */}
                      {isPatientDropdownOpen && (
                        <div className="absolute left-0 top-full mt-1.5 w-full bg-white border border-slate-300 rounded-lg shadow-2xl z-50 overflow-hidden flex flex-col max-h-[320px] animate-in fade-in slide-in-from-top-1 duration-150">
                          <div className="bg-[#f8fafc] px-3 py-1.5 border-b border-slate-200 flex items-center justify-between text-xs font-bold text-slate-700 shrink-0">
                            <span>Select Patient ({searchResults.length} found)</span>
                            <button
                              type="button"
                              onClick={() => {
                                setIsPatientDropdownOpen(false);
                                setShowQuickPatientModal(true);
                              }}
                              className="text-teal-700 hover:text-teal-900 hover:underline flex items-center gap-1 text-[11px] font-bold cursor-pointer"
                            >
                              <UserPlus size={11} />
                              <span>+ Register New</span>
                            </button>
                          </div>
                          <div className="overflow-y-auto flex-1 divide-y divide-slate-100">
                            {searching ? (
                              <div className="py-6 flex items-center justify-center text-xs text-slate-500 gap-2">
                                <Loader2 className="animate-spin text-teal-600" size={14} />
                                <span>Searching patients...</span>
                              </div>
                            ) : searchResults.length > 0 ? (
                              <table className="w-full text-xs text-left border-collapse">
                                <thead className="bg-[#f1f5f9] text-[#b45309] font-bold text-[10px] uppercase border-b border-slate-200 sticky top-0 z-10">
                                  <tr>
                                    <th className="py-1 px-2.5">UHID</th>
                                    <th className="py-1 px-2.5">Name</th>
                                    <th className="py-1 px-2.5">Age/Sex</th>
                                    <th className="py-1 px-2.5">Phone</th>
                                    <th className="py-1 px-2.5 text-center">Action</th>
                                  </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-100 bg-white">
                                  {searchResults.map(p => {
                                    const isAdmitted = admittedPatientIds.has(p.id);
                                    const admittedStay = isAdmitted ? activeAdmissionsList.find((a: any) => a.patientId === p.id) : null;
                                    return (
                                      <tr
                                        key={p.id}
                                        onClick={() => {
                                          setSelectedPatient(p);
                                          setIsPatientDropdownOpen(false);
                                          setPatientSearch('');
                                          if (isAdmitted) {
                                            setShowAlreadyAdmittedModal(true);
                                          }
                                        }}
                                        className={`cursor-pointer transition-colors group ${
                                          isAdmitted ? 'bg-amber-50/70 hover:bg-amber-100/80' : 'hover:bg-teal-50/80'
                                        }`}
                                      >
                                        <td className="py-1.5 px-2.5 font-mono font-bold text-teal-900">{p.patientId}</td>
                                        <td className="py-1.5 px-2.5 font-bold text-slate-900">
                                          <div className="flex items-center gap-1.5 flex-wrap">
                                            <span>{p.firstName} {p.lastName}</span>
                                            {isAdmitted && (
                                              <span className="bg-amber-200 text-amber-950 text-[9px] font-black px-1.5 py-0.2 rounded border border-amber-400">
                                                Already Admitted {admittedStay?.bedNumber ? `(Bed ${admittedStay.bedNumber})` : ''}
                                              </span>
                                            )}
                                          </div>
                                        </td>
                                        <td className="py-1.5 px-2.5 text-slate-600">{p.age ? `${p.age} Y` : '—'} · {p.gender}</td>
                                        <td className="py-1.5 px-2.5 font-mono text-slate-600">{p.phone === '0000000000' || p.phone === '9999999999' ? '—' : p.phone}</td>
                                        <td className="py-1.5 px-2.5 text-center">
                                          {isAdmitted ? (
                                            <span className="px-2 py-0.5 bg-amber-600 text-white rounded font-bold text-[10px]">
                                              Admitted
                                            </span>
                                          ) : (
                                            <span className="px-2 py-0.5 bg-teal-600 group-hover:bg-teal-700 text-white rounded font-bold text-[10px]">
                                              Select
                                            </span>
                                          )}
                                        </td>
                                      </tr>
                                    );
                                  })}
                                </tbody>
                              </table>
                            ) : (
                              <div className="py-6 text-center text-xs text-slate-500">
                                <p className="font-semibold text-slate-700">No matching patient found.</p>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setIsPatientDropdownOpen(false);
                                    setShowQuickPatientModal(true);
                                  }}
                                  className="mt-2 px-3 py-1 bg-teal-600 text-white rounded text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
                                >
                                  <UserPlus size={12} />
                                  <span>Register New Patient</span>
                                </button>
                              </div>
                            )}
                          </div>
                        </div>
                      )}
                    </div>
                  ) : (
                    /* Selected Patient Profile Card - Styled with Unified OP/IP Theme */
                    <div className="bg-white border border-slate-200 rounded-lg p-2.5 shadow-2xs">
                      <div className="flex items-center justify-between border-b border-slate-100 pb-1.5 mb-2">
                        <div className="flex items-center gap-1.5 text-xs font-bold text-slate-800">
                          <User size={14} className="text-teal-600" />
                          <span>Patient Profile</span>
                          {isOrderLocked && (
                            <span className="px-1.5 py-0.5 rounded text-[10px] font-bold bg-teal-50 text-teal-800 border border-teal-200 flex items-center gap-1">
                              <Lock size={10} /> Prescribed Patient
                            </span>
                          )}
                        </div>
                        <div className="flex items-center gap-2 flex-wrap">
                          {existingActiveAdmission && (
                            <button
                              type="button"
                              onClick={() => setShowAlreadyAdmittedModal(true)}
                              className="px-2 py-0.5 rounded text-[10px] font-black bg-amber-100 hover:bg-amber-200 text-amber-900 border border-amber-300 uppercase flex items-center gap-1 cursor-pointer transition"
                              title="Click to view full active admission details"
                            >
                              <AlertTriangle size={11} className="text-amber-700" />
                              <span>Already Admitted ({existingActiveAdmission.ward?.wardName || 'Ward'} - Bed {existingActiveAdmission.bedNumber || '—'})</span>
                            </button>
                          )}
                          {selectedPatient.bloodGroup && (
                            <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-rose-50 text-rose-700 border border-rose-200 uppercase">
                              Blood Group: {selectedPatient.bloodGroup}
                            </span>
                          )}
                          {!isOrderLocked && (
                            <>
                              <button
                                type="button"
                                onClick={() => {
                                  resetAdmissionForm();
                                  setIsPatientDropdownOpen(true);
                                  setTimeout(() => searchInputRef.current?.focus(), 50);
                                }}
                                className="text-xs font-bold text-teal-700 hover:text-teal-900 hover:underline cursor-pointer"
                              >
                                [Change Patient]
                              </button>
                              <button
                                type="button"
                                onClick={resetAdmissionForm}
                                className="text-xs font-bold text-rose-600 hover:text-rose-800 hover:underline cursor-pointer"
                                title="Clear form and reset all fields"
                              >
                                [Clear Form]
                              </button>
                            </>
                          )}
                        </div>
                      </div>

                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
                        <div>
                          <span className="block text-[10px] font-semibold text-slate-400 uppercase">Full Name</span>
                          <span className="font-bold text-slate-900">{selectedPatient.firstName} {selectedPatient.lastName}</span>
                        </div>
                        <div>
                          <span className="block text-[10px] font-semibold text-slate-400 uppercase">Patient ID / UHID</span>
                          <span className="font-mono font-bold text-teal-900 bg-teal-50 px-1.5 py-0.2 rounded border border-teal-200 inline-block text-[11px]">{selectedPatient.patientId}</span>
                        </div>
                        <div>
                          <span className="block text-[10px] font-semibold text-slate-400 uppercase">Age / Gender</span>
                          <span className="font-semibold text-slate-700">{selectedPatient.age ? `${selectedPatient.age} Y` : '—'} · {selectedPatient.gender}</span>
                        </div>
                        <div>
                          <span className="block text-[10px] font-semibold text-slate-400 uppercase">Contact Phone</span>
                          <span className="font-mono font-semibold text-slate-700">
                            {selectedPatient.phone === '0000000000' || selectedPatient.phone === '9999999999' ? 'No Phone' : selectedPatient.phone}
                          </span>
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              </div>

              {/* Doctor & Clinical Diagnosis Grid - Responsive Multi-Column Layout */}
              <div className="border border-slate-200 rounded-lg p-3 bg-slate-50/70 space-y-3 shrink-0 shadow-2xs">
                <div className={isDoctor && !isAdmin ? "grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 items-end" : "grid grid-cols-1 sm:grid-cols-2 gap-3 items-end"}>
                  {/* Row 1, Col 1: Attending Doctor */}
                  <div>
                    <div className="h-6 flex items-center justify-between mb-1">
                      <label className="text-xs font-semibold text-slate-700 flex items-center gap-1">
                        {isOrderLocked && !isReceptionist && <Lock size={11} className="text-amber-600" />}
                        <span>Attending Doctor</span>
                        <span className="text-rose-500">*</span>
                        {isOrderLocked && !isReceptionist && (
                          <span className="text-[10px] text-amber-700 font-semibold ml-1">
                            (Assigned by Doctor)
                          </span>
                        )}
                      </label>
                    </div>
                    <select
                      disabled={isOrderLocked && !isReceptionist}
                      className={`w-full border border-slate-300 rounded px-2.5 py-1.5 text-xs font-medium shadow-2xs h-8.5 ${
                        isOrderLocked && !isReceptionist ? 'bg-slate-100 text-slate-700 cursor-not-allowed' : 'bg-white text-slate-800 focus:outline-none focus:border-teal-500 cursor-pointer'
                      }`}
                      value={formData.doctorId}
                      onChange={e => setFormData({ ...formData, doctorId: e.target.value })}
                    >
                      <option value="">-- Select Attending Doctor --</option>
                      {doctors.map(d => (
                        <option key={d.id} value={d.id}>
                          Dr. {d.firstName} {d.lastName} ({d.specialization || 'General'})
                        </option>
                      ))}
                    </select>
                  </div>

                  {/* Row 1, Col 2: Expected Discharge Date */}
                  <div>
                    <div className="h-6 flex items-center justify-between mb-1">
                      <label className="text-xs font-semibold text-slate-700 flex items-center gap-1">
                        {isOrderLocked && !isReceptionist && <Lock size={11} className="text-amber-600" />}
                        <span>Expected Discharge Date</span>
                      </label>
                    </div>
                    <input
                      type="date"
                      disabled={isOrderLocked && !isReceptionist}
                      className={`w-full border border-slate-300 rounded px-2.5 py-1.5 text-xs font-medium shadow-2xs h-8.5 ${
                        isOrderLocked && !isReceptionist ? 'bg-slate-100 text-slate-700 cursor-not-allowed' : 'bg-white text-slate-800 focus:outline-none focus:border-teal-500'
                      }`}
                      value={formData.expectedDischargeDate}
                      onChange={e => setFormData({ ...formData, expectedDischargeDate: e.target.value })}
                    />
                  </div>

                  {/* Row 2, Col 1: Provisional Diagnosis with ICD-10 Autocomplete */}
                  <div className="relative">
                    <div className="h-6 flex items-center justify-between mb-1">
                      <label className="text-xs font-semibold text-slate-700 flex items-center gap-1">
                        {isOrderLocked && <Lock size={11} className="text-amber-600" />}
                        <span>Provisional Diagnosis</span>
                        {isOrderLocked && (
                          <span className="text-[10px] text-amber-700 font-semibold ml-1">
                            (Doctor Clinical Order - Read Only)
                          </span>
                        )}
                      </label>
                    </div>
                    <div className="relative">
                      <input
                        type="text"
                        disabled={isOrderLocked}
                        placeholder="Type ICD-10 code or disease name (e.g. A90, Dengue, Viral Fever)..."
                        className={`w-full border border-slate-300 rounded px-2.5 py-1.5 text-xs font-medium shadow-2xs h-8.5 ${
                          isOrderLocked ? 'bg-slate-100 text-slate-700 cursor-not-allowed' : 'bg-white text-slate-800 focus:outline-none focus:border-teal-500'
                        }`}
                        value={formData.diagnosis}
                        onChange={e => {
                          const val = e.target.value;
                          setFormData({ ...formData, diagnosis: val });
                          const searchToken = val.split(',').pop()?.trim() || '';
                          if (!searchToken) {
                            setIcd10Results([]);
                            setShowIcd10Dropdown(false);
                          } else {
                            const matches = searchICD10InMemory(searchToken, 'All', 25);
                            setIcd10Results(matches);
                            setShowIcd10Dropdown(matches.length > 0);
                          }
                        }}
                        onFocus={() => {
                          const searchToken = formData.diagnosis.split(',').pop()?.trim() || '';
                          if (searchToken && !isOrderLocked) {
                            const matches = searchICD10InMemory(searchToken, 'All', 25);
                            setIcd10Results(matches);
                            setShowIcd10Dropdown(matches.length > 0);
                          }
                        }}
                        onBlur={() => {
                          setTimeout(() => setShowIcd10Dropdown(false), 180);
                        }}
                      />

                      {/* ICD-10 Autocomplete Dropdown (Same as OP Case Sheet) */}
                      {!isOrderLocked && showIcd10Dropdown && icd10Results.length > 0 && (
                        <div className="absolute left-0 right-0 top-full mt-1 bg-white border border-slate-300 rounded shadow-lg z-50 max-h-56 overflow-y-auto divide-y divide-slate-100">
                          {icd10Results.map((item) => (
                            <div
                              key={item.id}
                              onMouseDown={(e) => {
                                e.preventDefault();
                                const entryText = `[${item.code}] ${item.description}`;
                                const parts = formData.diagnosis.split(',').map(s => s.trim()).filter(Boolean);
                                // Replace the trailing partial search term if user was typing one, or append cleanly
                                const existingSelected = selectedIcd10List.map(d => `[${d.code}] ${d.description}`);
                                const baseParts = parts.filter(p => existingSelected.includes(p) || p.startsWith('['));
                                if (!baseParts.includes(entryText)) {
                                  baseParts.push(entryText);
                                }
                                setSelectedIcd10List(prev =>
                                  prev.some(d => d.code === item.code) ? prev : [...prev, item]
                                );
                                setFormData({ ...formData, diagnosis: baseParts.join(', ') });
                                setShowIcd10Dropdown(false);
                              }}
                              className="p-2 hover:bg-purple-50 text-xs text-slate-800 cursor-pointer flex items-center justify-between gap-2 transition-colors"
                            >
                              <span className="font-semibold text-purple-900">
                                {item.code} &rarr; <span className="font-normal text-slate-700">{item.description}</span>
                              </span>
                              <span className="text-[10px] text-slate-400 bg-slate-100 px-1.5 py-0.5 rounded shrink-0">
                                {item.sectionRef}
                              </span>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>

                    {/* Selected ICD-10 Chips */}
                    {selectedIcd10List.length > 0 && (
                      <div className="flex flex-wrap gap-1.5 mt-1.5">
                        {selectedIcd10List.map((item) => (
                          <span
                            key={item.code}
                            className="inline-flex items-center gap-1 px-2 py-0.5 bg-purple-50 border border-purple-200 text-purple-900 rounded text-[10.5px] font-semibold"
                          >
                            <span className="font-mono font-bold">{item.code}</span>
                            <span className="truncate max-w-[180px]">{item.description}</span>
                            {!isOrderLocked && (
                              <button
                                type="button"
                                onClick={() => {
                                  const nextList = selectedIcd10List.filter(d => d.code !== item.code);
                                  setSelectedIcd10List(nextList);
                                  const removeStr = `[${item.code}] ${item.description}`;
                                  const remaining = formData.diagnosis
                                    .split(',')
                                    .map(s => s.trim())
                                    .filter(s => s && s !== removeStr);
                                  setFormData({ ...formData, diagnosis: remaining.join(', ') });
                                }}
                                className="text-purple-500 hover:text-rose-600 cursor-pointer ml-0.5"
                                title="Remove ICD-10"
                              >
                                <X size={11} />
                              </button>
                            )}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Row 2, Col 2: Order Passed By / Doctor's Notes */}
                  {(!isDoctor || isAdmin) ? (
                    <div>
                      <div className="h-6 flex items-center justify-between mb-1">
                        <label className="text-xs font-semibold text-slate-700 flex items-center gap-1">
                          {isOrderLocked && <Lock size={11} className="text-amber-600" />}
                          <span>Order Passed By</span>
                        </label>
                        {!isOrderLocked && doctors.length > 0 && (
                          <span className="text-[10px] text-teal-700 font-medium">
                            Auto-suggests or type custom name
                          </span>
                        )}
                      </div>
                      <div className="relative">
                        <input
                          type="text"
                          disabled={isOrderLocked}
                          list={isOrderLocked ? undefined : "orderPassedByDoctorList"}
                          placeholder="e.g. Dr. Murali M, Dr. Nithish Kumar S, or Casualty MO..."
                          className={`w-full border border-slate-300 rounded px-2.5 py-1.5 text-xs font-medium shadow-2xs h-8.5 ${
                            isOrderLocked ? 'bg-slate-100 text-slate-700 cursor-not-allowed' : 'bg-white text-slate-800 focus:outline-none focus:border-teal-500'
                          }`}
                          value={formData.orderPassedBy}
                          onChange={e => setFormData({ ...formData, orderPassedBy: e.target.value })}
                        />
                        <datalist id="orderPassedByDoctorList">
                          <option value="Hospital Administrator" />
                          <option value="Hospital Admin" />
                          {currentUser?.fullName && <option value={`${currentUser.fullName} (Admin)`} />}
                          <option value="Chief Medical Officer (CMO)" />
                          <option value="Casualty Medical Officer (Casualty MO)" />
                          <option value="Emergency Duty Doctor" />
                          {doctors.map(d => (
                            <option key={d.id} value={`Dr. ${d.firstName} ${d.lastName} (${d.specialization || 'Consultant'})`} />
                          ))}
                        </datalist>
                      </div>
                    </div>
                  ) : (
                    <div>
                      <div className="h-6 flex items-center justify-between mb-1">
                        <label className="text-xs font-semibold text-slate-700">
                          Doctor's Clinical Notes & Special Orders
                        </label>
                      </div>
                      <input
                        type="text"
                        placeholder="e.g. Keep NPO post-midnight, start IV Fluids, shift to ICU..."
                        className="w-full border border-slate-300 rounded px-2.5 py-1.5 text-xs bg-white text-slate-800 focus:outline-none focus:border-teal-500 font-medium shadow-2xs h-8.5"
                        value={formData.notes}
                        onChange={e => setFormData({ ...formData, notes: e.target.value })}
                      />
                    </div>
                  )}
                </div>
              </div>

              {/* ── Section: Clinical History & Alerts (Unified OP & IP Patient Medical Records - Removed for OP Transfer) ── */}
              {selectedPatient && pathway !== 'OP_TRANSFER' && (
                <div className="shrink-0">
                  <OPPatientMedicalRecordSection
                    patientId={selectedPatient.id}
                    patientName={`${selectedPatient.firstName} ${selectedPatient.lastName}`}
                    medicalHistory={medicalHistory}
                    setMedicalHistory={setMedicalHistory}
                    medications={medications}
                    setMedications={setMedications}
                    allergies={allergies}
                    setAllergies={setAllergies}
                    isLoading={loadingOpTransfer}
                  />
                </div>
              )}

              {/* Accident / MLC Dossier (Conditional) */}
              {pathway === 'ACCIDENT_MLC' && (
                <div className="bg-rose-50 border border-rose-300 rounded p-2.5 space-y-2 shrink-0">
                  <div className="flex items-center justify-between border-b border-rose-200 pb-1">
                    <span className="font-bold text-xs text-rose-900 uppercase flex items-center gap-1">
                      <AlertTriangle size={12} className="text-rose-600" />
                      <span>Accident & Medico-Legal Case (MLC) Dossier (RH/039)</span>
                    </span>
                    <span className="text-[10px] font-bold text-rose-800">AR/2026/XXXX auto-generated</span>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                    <div>
                      <label className="block text-[10px] font-bold text-rose-900 uppercase mb-0.5">Police Station</label>
                      <input
                        type="text"
                        className="w-full p-1 bg-white border border-rose-300 rounded text-xs font-semibold"
                        value={mlcData.policeStation}
                        onChange={e => setMlcData({ ...mlcData, policeStation: e.target.value })}
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] font-bold text-rose-900 uppercase mb-0.5">Brought By</label>
                      <input
                        type="text"
                        className="w-full p-1 bg-white border border-rose-300 rounded text-xs font-semibold"
                        value={mlcData.broughtBy}
                        onChange={e => setMlcData({ ...mlcData, broughtBy: e.target.value })}
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] font-bold text-rose-900 uppercase mb-0.5">Emergency Type</label>
                      <select
                        className="w-full p-1 bg-white border border-rose-300 rounded text-xs font-semibold"
                        value={mlcData.emergencyType}
                        onChange={e => setMlcData({ ...mlcData, emergencyType: e.target.value })}
                      >
                        <option value="RTA / Road Traffic Accident">RTA / Road Traffic Accident</option>
                        <option value="Accidental Fall">Accidental Fall</option>
                        <option value="Physical Assault">Physical Assault</option>
                        <option value="Burns">Burns</option>
                        <option value="Poisoning">Poisoning</option>
                      </select>
                    </div>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <div>
                      <label className="block text-[10px] font-bold text-rose-900 uppercase mb-0.5">Identification Mark 1</label>
                      <input
                        type="text"
                        placeholder="e.g. Mole on right cheek..."
                        className="w-full p-1 bg-white border border-rose-300 rounded text-xs font-semibold"
                        value={mlcData.mark1}
                        onChange={e => setMlcData({ ...mlcData, mark1: e.target.value })}
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] font-bold text-rose-900 uppercase mb-0.5">Identification Mark 2</label>
                      <input
                        type="text"
                        placeholder="e.g. Scar on left knee..."
                        className="w-full p-1 bg-white border border-rose-300 rounded text-xs font-semibold"
                        value={mlcData.mark2}
                        onChange={e => setMlcData({ ...mlcData, mark2: e.target.value })}
                      />
                    </div>
                  </div>
                </div>
              )}

              {/* Step 1 Action Buttons */}
              {isDoctor ? (
                /* Doctor Action Buttons (Advice Submission) */
                <div className="pt-2 flex items-center gap-2.5 flex-wrap shrink-0 border-t border-slate-200 mt-2">
                  {(selectedIPOrder || patientPendingOrder) ? (
                    <div className="bg-amber-50 border border-amber-300 text-amber-800 px-3.5 py-2 rounded text-xs font-semibold flex items-center gap-2 shadow-2xs">
                      <CheckCircle size={15} className="text-amber-600 shrink-0" />
                      <div>
                        <div>IP Admission Advice #{(selectedIPOrder || patientPendingOrder)?.orderNumber} already submitted to Front Desk.</div>
                        <div className="text-[11px] font-normal text-amber-700">Awaiting receptionist bed allocation &amp; admission. Duplicate advice not allowed.</div>
                      </div>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={handleDoctorSubmitOrder}
                      disabled={loading || !selectedPatient || !!existingActiveAdmission}
                      title={existingActiveAdmission ? "Patient is already admitted in Inpatient care." : undefined}
                      className="bg-[#ea580c] hover:bg-[#c2410c] text-white px-5 py-2.5 rounded text-xs font-bold shadow-xs flex items-center gap-2 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed transition"
                    >
                      {loading ? (
                        <>
                          <Loader2 className="animate-spin" size={14} />
                          <span>Submitting IP Admission Advice...</span>
                        </>
                      ) : (
                        <>
                          <Send size={14} />
                          <span>Send Advice to Front Desk Queue</span>
                        </>
                      )}
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={handleBack}
                    className="border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 px-4 py-2.5 rounded text-xs font-semibold cursor-pointer transition shadow-2xs"
                  >
                    Cancel
                  </button>
                </div>
              ) : (
                /* Receptionist / Admin Step 1 Action Bar: Cancel & Proceed to Step 2 */
                <div className="pt-3 border-t border-slate-200 flex items-center justify-between gap-3 flex-wrap shrink-0">
                  <button
                    type="button"
                    onClick={handleBack}
                    className="border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 px-4 py-2 rounded text-xs font-semibold cursor-pointer transition shadow-2xs"
                  >
                    Cancel
                  </button>

                  <div className="flex items-center gap-2 ml-auto">
                    {isAdmin && !selectedIPOrder && !patientPendingOrder && (
                      <button
                        type="button"
                        onClick={handleDoctorSubmitOrder}
                        disabled={loading || !selectedPatient || !!existingActiveAdmission}
                        className="bg-teal-700 hover:bg-teal-800 text-white px-4 py-2 rounded text-xs font-semibold shadow-xs flex items-center gap-1.5 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed transition"
                        title={existingActiveAdmission ? "Patient is already admitted in IP stay" : "Send IP admission advice to Receptionist / Front Desk for bed allocation"}
                      >
                        {loading ? (
                          <>
                            <Loader2 className="animate-spin" size={13} />
                            <span>Sending Advice...</span>
                          </>
                        ) : (
                          <>
                            <Send size={13} />
                            <span>Send Advice to Front Desk Queue</span>
                          </>
                        )}
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => {
                        if (!selectedPatient) {
                          toast.error('Please search and select a patient before proceeding to bed allocation');
                          return;
                        }
                        setCurrentStep(2);
                        window.scrollTo({ top: 0, behavior: 'smooth' });
                      }}
                      className="bg-[#ea580c] hover:bg-[#c2410c] text-white px-6 py-2.5 rounded text-xs font-bold shadow-xs flex items-center gap-2 cursor-pointer transition"
                    >
                      <span>Next: Allocate Ward &amp; Bed</span>
                      <ArrowRight size={14} />
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* ══════════════════════════════════════════════════════════════════════════════ */}
          {/* Step 2: Ward Allocation, Estimate & Final Admission (Receptionist / Admin) */}
          {/* ══════════════════════════════════════════════════════════════════════════════ */}
          {currentStep === 2 && (!isDoctor || isAdmin) && (
            <div className="w-full flex flex-col space-y-4 pt-1">
              {/* Patient & Admission Summary Header Bar */}
              <div className="bg-teal-50/80 border border-teal-200 rounded p-3 flex items-center justify-between flex-wrap gap-2 shadow-2xs">
                <div className="flex items-center gap-3">
                  <div className="w-9 h-9 rounded-full bg-teal-600 text-white font-bold flex items-center justify-center text-sm shadow-xs">
                    {selectedPatient?.firstName?.charAt(0) || 'P'}
                  </div>
                  <div>
                    <div className="text-xs font-bold text-slate-900 flex items-center gap-2">
                      <span>{selectedPatient?.firstName} {selectedPatient?.lastName}</span>
                      <span className="text-[10px] font-mono bg-teal-100 text-teal-800 px-1.5 py-0.2 rounded border border-teal-300 font-bold">{selectedPatient?.patientId}</span>
                      <span className="text-[11px] text-slate-500 font-normal">{selectedPatient?.age}Y · {selectedPatient?.gender} {selectedPatient?.phone && `· 📞 ${selectedPatient.phone}`}</span>
                    </div>
                    <div className="text-[11px] text-slate-600 font-medium mt-0.5">
                      Doctor: <span className="font-semibold text-slate-800">{doctors.find(d => d.id === formData.doctorId) ? `Dr. ${doctors.find(d => d.id === formData.doctorId)?.firstName} ${doctors.find(d => d.id === formData.doctorId)?.lastName || ''}` : (formData.orderPassedBy || 'Assigned Doctor')}</span>
                      {formData.diagnosis && <span> · Diagnosis: <span className="font-semibold text-slate-800">{formData.diagnosis}</span></span>}
                      <span> · Admission Date: <span className="font-semibold text-slate-800">{formatDate(formData.admissionDate)}</span></span>
                    </div>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    setCurrentStep(1);
                    window.scrollTo({ top: 0, behavior: 'smooth' });
                  }}
                  className="text-xs font-semibold text-teal-700 hover:text-teal-900 flex items-center gap-1.5 cursor-pointer bg-white px-3 py-1.5 rounded border border-teal-200 shadow-2xs transition"
                >
                  <ArrowLeft size={13} />
                  <span>Back to Clinical Details (Step 1)</span>
                </button>
              </div>

              {/* ── 1. Ward & Bed Allocation Box (Image 1) ── */}
              <div className="bg-white border border-slate-300 rounded p-4 space-y-3 shadow-xs">
                {/* Header matching OP Doctor Dock */}
                <div className="flex items-center justify-between pb-2 border-b border-slate-200 shrink-0">
                  <span className="text-xs font-bold text-slate-800 uppercase tracking-wide flex items-center gap-1.5">
                    <Bed size={15} className="text-teal-600" />
                    <span>Ward &amp; Bed Allocation <span className="text-rose-500">*</span></span>
                  </span>
                  <span className="text-xs font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 rounded-full">
                    {totalAvailableBeds} Beds Available
                  </span>
                </div>

                {/* Admission Plan Toggle */}
                <div className="flex items-center gap-2 shrink-0">
                  <div className="inline-flex p-0.5 bg-slate-100 border border-slate-300 rounded text-xs font-bold w-full max-w-md">
                    <button
                      type="button"
                      onClick={() => { setAdmissionPlanType('WARD'); setSelectedPackage(null); }}
                      className={`flex-1 py-1.5 rounded transition cursor-pointer text-center ${
                        admissionPlanType === 'WARD'
                          ? 'bg-slate-900 text-white shadow-2xs'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      Standard Ward Bed
                    </button>
                    <button
                      type="button"
                      onClick={() => setAdmissionPlanType('PACKAGE')}
                      className={`flex-1 py-1.5 rounded transition cursor-pointer flex items-center justify-center gap-1 ${
                        admissionPlanType === 'PACKAGE'
                          ? 'bg-rose-700 text-white shadow-2xs'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      <Scissors size={12} />
                      <span>Surgery Package ({packages.length})</span>
                    </button>
                  </div>
                </div>

                {/* Surgery Package Selector (If selected) */}
                {admissionPlanType === 'PACKAGE' && (
                  <div className="bg-rose-50/50 border border-rose-200 rounded p-2.5 space-y-1.5 shrink-0">
                    <div className="text-[11px] font-bold text-rose-900 uppercase">Select Surgery Package:</div>
                    <div className="space-y-1 max-h-40 overflow-y-auto">
                      {filteredPackages.map(pkg => {
                        const isSel = selectedPackage?.id === pkg.id;
                        return (
                          <button
                            key={pkg.id}
                            type="button"
                            onClick={() => setSelectedPackage(pkg)}
                            className={`w-full p-2 rounded text-left border transition cursor-pointer text-xs flex items-center justify-between ${
                              isSel ? 'bg-rose-100 border-rose-600 shadow-xs' : 'bg-white border-slate-300 hover:bg-slate-50'
                            }`}
                          >
                            <span className="font-bold text-slate-900 truncate">{pkg.packageName}</span>
                            <span className="text-rose-700 font-extrabold shrink-0 ml-1">{formatCurrency(parseFloat(pkg.packagePrice.toString()))}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* Ward Tabs */}
                <div className="space-y-1.5 shrink-0">
                  <div className="flex items-center justify-between text-xs text-slate-600 font-semibold">
                    <span>Wards:</span>
                    <div className="flex items-center gap-3">
                      <span className="flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-full bg-emerald-500 inline-block" /> Avail</span>
                      <span className="flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-full bg-slate-300 inline-block" /> Occupied</span>
                      <span className="flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-full bg-teal-600 inline-block" /> Selected</span>
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5 flex-wrap">
                    {wards.map(w => {
                      const isSel = selectedWard?.id === w.id;
                      const avail = w.rooms.reduce((acc, r) => acc + r.beds.filter(b => b.status === 'AVAILABLE').length, 0);
                      const total = w.rooms.reduce((acc, r) => acc + r.beds.length, 0);
                      return (
                        <button
                          key={w.id}
                          type="button"
                          onClick={() => {
                            setSelectedWard(w);
                            const bedBelongsToWard = selectedBed && w.rooms?.some(r => r.beds?.some(b => b.id === selectedBed.id));
                            if (!selectedBed || !bedBelongsToWard) {
                              let found = false;
                              for (const r of w.rooms || []) {
                                const availBed = r.beds?.find(b => b.status === 'AVAILABLE');
                                if (availBed) {
                                  setSelectedRoom(r);
                                  setSelectedBed(availBed);
                                  found = true;
                                  break;
                                }
                              }
                              if (!found) {
                                setSelectedRoom(null);
                                setSelectedBed(null);
                              }
                            }
                          }}
                          className={`px-3 py-1.5 rounded text-xs font-bold border transition cursor-pointer flex items-center gap-1.5 ${
                            isSel
                              ? 'bg-teal-700 text-white border-teal-700 shadow-2xs'
                              : 'bg-white border-slate-300 text-slate-700 hover:bg-slate-100'
                          }`}
                        >
                          <span>{w.wardName}</span>
                          <span className={`text-[10px] px-1.5 py-0.2 rounded-full font-extrabold ${
                            isSel ? 'bg-white text-teal-800' : 'bg-slate-100 text-slate-700'
                          }`}>
                            {avail}/{total}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Room & Beds Grid */}
                <div className="bg-slate-50 border border-slate-200 rounded p-3 space-y-2.5 max-h-[360px] overflow-y-auto">
                  {selectedWard ? (
                    <div className="space-y-2.5">
                      {selectedWard.rooms.map(room => (
                        <div key={room.id} className="bg-white border border-slate-300 rounded p-2.5 shadow-2xs space-y-2">
                          <div className="flex items-center justify-between border-b border-slate-200 pb-1.5">
                            <span className="font-bold text-xs text-slate-900">Room {room.roomNumber}</span>
                            <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wide">{room.roomType}</span>
                          </div>

                          <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-6 lg:grid-cols-8 gap-2">
                            {room.beds.map(bed => {
                              const isAvailable = bed.status === 'AVAILABLE';
                              const isSelected = selectedBed?.id === bed.id;

                              return (
                                <button
                                  key={bed.id}
                                  type="button"
                                  disabled={!isAvailable}
                                  onClick={() => {
                                    setSelectedRoom(room);
                                    setSelectedBed(bed);
                                  }}
                                  className={`py-2 px-2 rounded text-xs font-bold flex flex-col items-center justify-center border transition cursor-pointer ${
                                    isSelected
                                      ? 'bg-teal-700 text-white border-teal-700 ring-2 ring-teal-300 shadow-xs'
                                      : isAvailable
                                        ? 'bg-emerald-50 hover:bg-emerald-100 text-emerald-900 border-emerald-300'
                                        : 'bg-slate-100 text-slate-400 border-slate-200 cursor-not-allowed opacity-60'
                                  }`}
                                >
                                  <Bed size={13} className="mb-0.5" />
                                  <span>{bed.bedNumber}</span>
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div className="py-8 text-center text-xs text-slate-400 font-medium">
                      Please select a ward above to view available rooms and beds.
                    </div>
                  )}
                </div>

                {/* Selected Bed Summary Pill */}
                <div className="shrink-0 pt-1">
                  {selectedBed ? (
                    <div className="p-3 bg-teal-50 border border-teal-300 rounded flex items-center justify-between shadow-2xs">
                      <div>
                        <div className="text-xs font-extrabold text-teal-950 flex items-center gap-1.5">
                          <Bed size={14} className="text-teal-700" />
                          <span>Room {selectedRoom?.roomNumber} · Bed {selectedBed.bedNumber}</span>
                        </div>
                        <div className="text-[11px] text-teal-800 font-medium mt-0.5">
                          {selectedWard?.wardName} · {selectedPackage ? selectedPackage.packageName : `₹${selectedWard?.dailyRoomCharge || 2500}/day`}
                        </div>
                      </div>
                      <div className="text-right">
                        <span className="inline-flex items-center gap-1 px-2.5 py-1 bg-emerald-600 text-white rounded text-xs font-bold shadow-2xs">
                          <CheckCircle size={12} /> Ready to Admit
                        </span>
                      </div>
                    </div>
                  ) : (
                    <div className="p-2.5 bg-amber-50 border border-amber-200 rounded text-center text-xs text-amber-800 font-medium">
                      Please click an available bed (green) to allocate.
                    </div>
                  )}
                </div>
              </div>

              {/* ── 2. Estimated Admission Cost Breakdown Box (Image 2) ── */}
              <AdmissionCostEstimateCard
                admissionDate={formData.admissionDate}
                expectedDischargeDate={formData.expectedDischargeDate}
                wardName={selectedWard?.wardName}
                dailyRoomCharge={selectedWard?.dailyRoomCharge}
                dailyDoctorCharge={selectedDoctorDailyVisitCharge}
                dailyNursingCharge={(selectedWard as any)?.dailyNursingCharge}
                dailyBioMedicalCharge={(selectedWard as any)?.dailyBioMedicalCharge}
                doctorName={selectedDoctorObj ? `Dr. ${selectedDoctorObj.firstName} ${selectedDoctorObj.lastName}` : undefined}
                selectedBedNumber={selectedBed?.bedNumber}
                selectedPackage={selectedPackage}
                onTotalEstimateChange={setCustomTotalEstimate}
                className="shrink-0 shadow-xs"
              />

              {/* ── 3. Patient Consent & Undertaking (RH/002) Box (Image 3) ── */}
              <div className="border border-slate-300 rounded p-3.5 bg-slate-50/70 space-y-2.5 shrink-0 shadow-xs">
                <div className="flex items-center justify-between border-b border-slate-200 pb-2">
                  <span className="text-xs font-bold text-slate-700 uppercase tracking-wide flex items-center gap-1.5">
                    <ShieldCheck size={14} className="text-teal-700" />
                    <span>Patient Consent &amp; Undertaking (RH/002)</span>
                  </span>
                  <button
                    type="button"
                    onClick={() => setShowSigPad(true)}
                    className="text-xs font-bold text-teal-700 hover:text-teal-900 flex items-center gap-1 cursor-pointer bg-white px-2.5 py-1 rounded border border-teal-200 shadow-2xs"
                  >
                    <PenTool size={11} />
                    <span>{consentSignature ? '✓ Signature Saved (Edit)' : '+ Digital Signature'}</span>
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Signatory / Guardian Name <span className="text-rose-500">*</span>
                    </label>
                    <input
                      type="text"
                      className="w-full p-2 bg-white border border-slate-300 rounded text-xs font-medium focus:outline-none focus:border-teal-500 shadow-2xs"
                      placeholder="Patient / Guardian Name"
                      value={consentGuardianName}
                      onChange={e => setConsentGuardianName(e.target.value)}
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Relationship</label>
                    <select
                      className="w-full p-2 bg-white border border-slate-300 rounded text-xs font-medium cursor-pointer focus:outline-none focus:border-teal-500 shadow-2xs"
                      value={consentRelationship}
                      onChange={e => {
                        const newRel = e.target.value;
                        setConsentRelationship(newRel);
                        if (newRel === 'Self' && selectedPatient) {
                          setConsentGuardianName(`${selectedPatient.firstName} ${selectedPatient.lastName}`);
                        }
                      }}
                    >
                      <option value="Self">Self (Patient)</option>
                      <option value="Father">Father</option>
                      <option value="Mother">Mother</option>
                      <option value="Spouse">Spouse</option>
                      <option value="Son">Son</option>
                      <option value="Daughter">Daughter</option>
                      <option value="Guardian">Legal Guardian</option>
                      <option value="Relative">Relative</option>
                    </select>
                  </div>
                </div>

                <div className="pt-1.5">
                  <label className="flex items-start gap-2.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={consentAgreed}
                      onChange={e => setConsentAgreed(e.target.checked)}
                      className="mt-0.5 w-4 h-4 text-teal-600 rounded cursor-pointer"
                    />
                    <span className="text-xs text-slate-700 font-medium">
                      I confirm that the patient/guardian has reviewed and accepted the hospital admission and treatment authorization terms (RH/002). <span className="text-rose-500">*</span>
                    </span>
                  </label>
                </div>
              </div>

              {/* ── Action Buttons for Admission (Image 3) ── */}
              <div className="pt-2 flex items-center gap-2.5 flex-wrap shrink-0 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => {
                    setCurrentStep(1);
                    window.scrollTo({ top: 0, behavior: 'smooth' });
                  }}
                  className="border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 px-4 py-2.5 rounded text-xs font-semibold cursor-pointer transition shadow-2xs flex items-center gap-1.5"
                >
                  <ArrowLeft size={13} />
                  <span>Back to Clinical Info</span>
                </button>

                <button
                  type="button"
                  onClick={handleSubmit}
                  disabled={loading || !isFormValid || !!existingActiveAdmission}
                  title={existingActiveAdmission ? "Patient is already admitted. Duplicate admission cannot be created." : undefined}
                  className="bg-[#ea580c] hover:bg-[#c2410c] text-white px-6 py-2.5 rounded text-xs font-bold shadow-xs flex items-center gap-2 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed transition"
                >
                  {loading ? (
                    <>
                      <Loader2 className="animate-spin" size={14} />
                      <span>Admitting Patient...</span>
                    </>
                  ) : (
                    <>
                      <CheckCircle size={14} />
                      <span>Admit Patient &amp; Allocate Bed</span>
                    </>
                  )}
                </button>

                {(selectedIPOrder || patientPendingOrder) && (
                  <div className="bg-teal-50 border border-teal-300 text-teal-800 px-3 py-1.5 rounded text-xs font-semibold flex items-center gap-1.5 shadow-2xs">
                    <CheckCircle size={14} className="text-teal-600 shrink-0" />
                    <span>Order #{(selectedIPOrder || patientPendingOrder)?.orderNumber} Allocated to Front Desk (Allocate Bed &amp; Admit)</span>
                  </div>
                )}

                <button
                  type="button"
                  onClick={handleBack}
                  className="border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 px-4 py-2.5 rounded text-xs font-semibold cursor-pointer transition shadow-2xs"
                >
                  Cancel
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setPreviewDocType('RH002');
                    setShowPreAdmitModal(true);
                  }}
                  className="border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 px-3.5 py-2.5 rounded text-xs font-medium cursor-pointer flex items-center gap-1.5 transition shadow-2xs ml-auto"
                  title="Preview official RH/002 legal admission consent form"
                >
                  <Eye size={13} className="text-slate-500" />
                  <span>Preview RH/002</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setPreviewDocType('ESTIMATE');
                    setShowPreAdmitModal(true);
                  }}
                  className="border border-teal-300 bg-teal-50/90 hover:bg-teal-100 text-teal-800 px-3.5 py-2.5 rounded text-xs font-bold cursor-pointer flex items-center gap-1.5 transition shadow-2xs"
                  title="Preview separate Inpatient Admission Cost Estimate & Tariff Breakdown sheet"
                >
                  <Calculator size={13} className="text-teal-600" />
                  <span>Preview Estimated Bill</span>
                </button>

                <button
                  type="button"
                  onClick={handlePrintPreAdmitForm}
                  className="border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 px-3.5 py-2.5 rounded text-xs font-medium cursor-pointer flex items-center gap-1.5 transition shadow-2xs"
                  title="Print admission and consent documents"
                >
                  <Printer size={13} className="text-slate-500" />
                  <span>Print Form</span>
                </button>
              </div>
            </div>
          )}
        </div>
      </main>

      {/* Signature Pad Modal */}
      {showSigPad && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-2xs flex items-center justify-center p-3 sm:p-4 pt-[max(1rem,env(safe-area-inset-top))] pb-[max(1rem,env(safe-area-inset-bottom))] pl-[max(1rem,env(safe-area-inset-left))] pr-[max(1rem,env(safe-area-inset-right))]">
          <div className="bg-white p-5 max-w-md w-full shadow-2xl border border-slate-300 rounded">
            <div className="flex items-center justify-between pb-2 mb-3 border-b border-slate-200">
              <h4 className="text-xs font-bold text-slate-900 uppercase">
                Patient / Guardian Digital Signature
              </h4>
              <button
                type="button"
                onClick={() => setShowSigPad(false)}
                className="text-slate-400 hover:text-slate-700 font-bold text-sm cursor-pointer"
              >
                ✕
              </button>
            </div>
            <SignaturePad
              label={`Signatory: ${consentGuardianName || selectedPatient?.firstName || 'Patient'}`}
              onSave={(dataUrl) => {
                setConsentSignature(dataUrl);
                setShowSigPad(false);
              }}
              savedSignature={consentSignature}
            />
            <div className="flex justify-end pt-3">
              <button
                type="button"
                onClick={() => setShowSigPad(false)}
                className="px-3 py-1.5 text-xs font-bold text-slate-600 hover:bg-slate-100 rounded cursor-pointer"
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Quick Intake Modal for Unknown Casualty Patient */}
      {showUnknownDialog && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-2xs flex items-center justify-center p-3 sm:p-4 pt-[max(1rem,env(safe-area-inset-top))] pb-[max(1rem,env(safe-area-inset-bottom))] pl-[max(1rem,env(safe-area-inset-left))] pr-[max(1rem,env(safe-area-inset-right))]">
          <div className="bg-white rounded-lg shadow-2xl border border-slate-300 max-w-md w-full overflow-hidden animate-in fade-in zoom-in duration-150">
            <div className="bg-gradient-to-r from-rose-700 to-rose-900 text-white px-4 py-3 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Zap size={16} className="text-amber-300" />
                <h3 className="text-xs font-bold uppercase tracking-wider">
                  Quick Intake: Unknown {unknownGender === 'MALE' ? 'Male' : 'Female'} Casualty
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setShowUnknownDialog(false)}
                className="text-white/80 hover:text-white font-bold text-sm cursor-pointer"
              >
                ✕
              </button>
            </div>

            <div className="p-4 space-y-3.5 text-xs">
              <p className="text-slate-600">
                Register an unidentified casualty in seconds. Age and contact info can be estimated now or edited anytime during admission.
              </p>

              <div>
                <label className="block text-[11px] font-bold text-slate-700 uppercase mb-1">
                  Arrival Pathway / Casualty Type
                </label>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setUnknownPathway('EMERGENCY')}
                    className={`p-2 border rounded text-xs font-bold transition flex items-center justify-center gap-1.5 cursor-pointer ${
                      unknownPathway === 'EMERGENCY'
                        ? 'bg-rose-50 border-rose-600 text-rose-900 ring-1 ring-rose-600'
                        : 'bg-slate-50 border-slate-300 text-slate-700 hover:bg-slate-100'
                    }`}
                  >
                    <Zap size={13} className="text-rose-600" />
                    <span>Emergency (ER)</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setUnknownPathway('ACCIDENT_MLC')}
                    className={`p-2 border rounded text-xs font-bold transition flex items-center justify-center gap-1.5 cursor-pointer ${
                      unknownPathway === 'ACCIDENT_MLC'
                        ? 'bg-amber-50 border-amber-600 text-amber-900 ring-1 ring-amber-600'
                        : 'bg-slate-50 border-slate-300 text-slate-700 hover:bg-slate-100'
                    }`}
                  >
                    <AlertTriangle size={13} className="text-amber-600" />
                    <span>Accident / MLC (RH/039)</span>
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 uppercase mb-1">
                    Estimated Age <span className="text-slate-400 font-normal">(optional)</span>
                  </label>
                  <input
                    type="number"
                    min="1"
                    max="120"
                    placeholder="e.g. 32 (leave blank if unknown)"
                    className="w-full p-2 bg-slate-50 border border-slate-300 rounded text-xs font-bold text-slate-900"
                    value={unknownAge}
                    onChange={e => setUnknownAge(e.target.value)}
                    autoFocus
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-slate-700 uppercase mb-1">
                    Gender
                  </label>
                  <select
                    className="w-full p-2 bg-slate-50 border border-slate-300 rounded text-xs font-bold text-slate-900 cursor-pointer"
                    value={unknownGender}
                    onChange={e => setUnknownGender(e.target.value as any)}
                  >
                    <option value="MALE">Male</option>
                    <option value="FEMALE">Female</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-700 uppercase mb-1">
                  Attender / 108 Ambulance Contact <span className="text-slate-400 font-normal">(optional)</span>
                </label>
                <input
                  type="text"
                  maxLength={10}
                  placeholder="e.g. 9842712345 (leave blank if unidentified)"
                  className="w-full p-2 bg-slate-50 border border-slate-300 rounded text-xs font-mono font-semibold text-slate-900"
                  value={unknownPhone}
                  onChange={e => setUnknownPhone(e.target.value)}
                />
                <span className="text-[10px] text-slate-500 mt-0.5 block">
                  If left blank, will be recorded as Unidentified.
                </span>
              </div>

              <div className="bg-amber-50 border border-amber-200 rounded p-2.5 text-[11px] text-amber-900 flex items-start gap-1.5">
                <AlertCircle size={14} className="text-amber-600 shrink-0 mt-0.5" />
                <span>
                  Auto-allocates an ICU/ER bed immediately. You can review and print the official standard form before final admission.
                </span>
              </div>
            </div>

            <div className="bg-slate-50 border-t border-slate-200 px-4 py-2.5 flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowUnknownDialog(false)}
                className="px-3 py-1.5 bg-white hover:bg-slate-100 border border-slate-300 text-slate-700 rounded text-xs font-semibold cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmUnknownPatient}
                className="px-4 py-1.5 bg-rose-600 hover:bg-rose-700 text-white rounded text-xs font-bold shadow-xs cursor-pointer flex items-center gap-1.5"
              >
                <Zap size={13} />
                <span>Auto-Allocate Bed & Proceed</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ── Pre-Admission Official Standard Form Review Modal ──────────────── */}
      {showPreAdmitModal && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-2xs flex items-center justify-center p-2 sm:p-4 pt-[max(1rem,env(safe-area-inset-top))] pb-[max(1rem,env(safe-area-inset-bottom))] pl-[max(1rem,env(safe-area-inset-left))] pr-[max(1rem,env(safe-area-inset-right))]">
          <div className="bg-white rounded-lg shadow-2xl border border-slate-300 w-full max-w-6xl h-[90vh] max-h-[92vh] flex flex-col overflow-hidden animate-in fade-in zoom-in-95 duration-150">
            {/* Modal Header */}
            <div className="bg-gradient-to-r from-slate-900 via-indigo-950 to-slate-900 text-white px-5 py-3 flex items-center justify-between shrink-0">
              <div className="flex items-center gap-3">
                <span className="px-2.5 py-0.5 bg-indigo-500 text-white rounded text-[11px] font-bold font-mono uppercase tracking-wider">
                  {pathway === 'ACCIDENT_MLC' 
                    ? 'RH/039' 
                    : (previewDocType === 'ESTIMATE' ? 'RH/ESTIMATE' : previewDocType === 'BOTH' ? 'RH/002 + EST' : 'RH/002')}
                </span>
                <div>
                  <h3 className="text-sm font-bold text-white flex items-center gap-2">
                    <span>
                      {pathway === 'ACCIDENT_MLC' 
                        ? 'Accident Register & Police Intimation Record (RH/039)' 
                        : (previewDocType === 'ESTIMATE'
                            ? 'Inpatient Admission Cost Estimate & Tariff Breakdown (Separate Sheet)'
                            : previewDocType === 'BOTH'
                            ? 'Complete 2-Page Admission Pack: RH/002 Consent Form + Estimated Bill'
                            : 'Medical Consent Form - IP (General Consent for Admission RH/002)')}
                    </span>
                    <span className="text-[11px] font-normal text-indigo-300">
                      (Pre-Admission Standard Document Review)
                    </span>
                  </h3>
                  <p className="text-[11px] text-slate-300">
                    Hospital SOP: Official standard documentation must be verified before inpatient bed allocation.
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handlePrintPreAdmitForm}
                  className="px-3 py-1.5 bg-indigo-600 hover:bg-indigo-500 text-white rounded text-xs font-bold flex items-center gap-1.5 transition shadow-2xs cursor-pointer"
                  title="Print this official form immediately"
                >
                  <Printer size={13} />
                  <span>Print Document</span>
                </button>
                <button
                  type="button"
                  onClick={() => setShowPreAdmitModal(false)}
                  className="p-1 text-slate-400 hover:text-white font-bold text-lg cursor-pointer transition"
                >
                  ✕
                </button>
              </div>
            </div>

            {/* Document Selection Tabs Toolbar (When not MLC) */}
            {pathway !== 'ACCIDENT_MLC' && (
              <div className="bg-slate-100 border-b border-slate-300 px-5 py-2 flex items-center justify-between flex-wrap gap-2">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="text-[11px] font-extrabold text-slate-600 uppercase tracking-wide">
                    Document Page:
                  </span>
                  <button
                    type="button"
                    onClick={() => setPreviewDocType('RH002')}
                    className={`px-3 py-1 rounded text-xs font-bold transition cursor-pointer flex items-center gap-1 ${
                      previewDocType === 'RH002'
                        ? 'bg-indigo-700 text-white shadow-2xs'
                        : 'bg-white text-slate-700 border border-slate-300 hover:bg-slate-50'
                    }`}
                  >
                    <span>📄 Page 1: RH/002 Consent Form</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setPreviewDocType('ESTIMATE')}
                    className={`px-3 py-1 rounded text-xs font-bold transition cursor-pointer flex items-center gap-1 ${
                      previewDocType === 'ESTIMATE'
                        ? 'bg-teal-700 text-white shadow-2xs'
                        : 'bg-white text-slate-700 border border-slate-300 hover:bg-slate-50'
                    }`}
                  >
                    <span>💰 Page 2: Estimated Bill &amp; Tariff Sheet</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setPreviewDocType('BOTH')}
                    className={`px-3 py-1 rounded text-xs font-bold transition cursor-pointer flex items-center gap-1 ${
                      previewDocType === 'BOTH'
                        ? 'bg-slate-800 text-white shadow-2xs'
                        : 'bg-white text-slate-700 border border-slate-300 hover:bg-slate-50'
                    }`}
                  >
                    <span>📑 Complete 2-Page Pack (Both)</span>
                  </button>
                </div>

                <div className="flex items-center gap-1.5 text-[11px] text-slate-600 ml-auto">
                  <span>Language:</span>
                  <span className="font-bold text-indigo-900 bg-indigo-100/70 px-2 py-0.5 rounded">
                    {consentLanguage === 'TA' ? 'Tamil' : consentLanguage === 'BILINGUAL' ? 'Bilingual' : 'English'}
                  </span>
                </div>
              </div>
            )}

            {/* Verification Alert Banner */}
            <div className="bg-blue-50 border-b border-blue-200 px-5 py-2 flex items-center justify-between flex-wrap gap-2 text-xs">
              <div className="flex items-center gap-2 text-blue-900">
                <AlertCircle size={15} className="text-blue-700 shrink-0" />
                <span>
                  <strong>Clinical &amp; Legal Intake Verification:</strong> Patient{' '}
                  <span className="font-bold underline">
                    {selectedPatient
                      ? `${selectedPatient.firstName} ${selectedPatient.lastName || ''}`.trim() + (selectedPatient.patientId ? ` (${selectedPatient.patientId})` : '')
                      : 'Unidentified Casualty'}
                  </span>
                  {' '}· Assigned to{' '}
                  <strong>
                    {selectedWard
                      ? (selectedRoom && selectedBed
                          ? `${selectedWard.wardName} (Room ${selectedRoom.roomNumber}, Bed ${selectedBed.bedNumber})`
                          : `${selectedWard.wardName} (Bed Allocation Pending)`)
                      : 'Bed Allocation Pending'}
                  </strong>
                  {' '}under{' '}
                  <strong>
                    {(() => {
                      const doc = doctors.find(d => String(d.id) === String(formData.doctorId));
                      return doc ? `Dr. ${doc.firstName} ${doc.lastName || ''}`.trim() : 'Duty Medical Officer';
                    })()}
                  </strong>.
                </span>
              </div>
            </div>

            {/* Embedded Live Preview Iframe */}
            <div className="flex-1 min-h-0 bg-slate-200/60 p-2 sm:p-3 overflow-hidden flex flex-col">
              <div className="w-full flex-1 min-h-0 bg-white shadow-md border border-slate-300 rounded overflow-hidden flex flex-col">
                <iframe
                  srcDoc={getPreAdmitFormHtml()}
                  title="Standard Pre-Admission Hospital Form"
                  className="w-full flex-1 min-h-0 border-none block"
                />
              </div>
            </div>

            {/* Modal Bottom Actions */}
            <div className="bg-slate-50 border-t border-slate-300 px-5 py-3 flex items-center justify-between flex-wrap gap-3 shrink-0">
              <div className="flex items-center gap-2">
                <label className="flex items-center gap-2 text-xs font-bold text-slate-800 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={consentAgreed}
                    onChange={e => setConsentAgreed(e.target.checked)}
                    className="w-4 h-4 text-emerald-600 rounded"
                  />
                  <span>
                    I confirm this official standard form has been reviewed and recorded for admission.
                  </span>
                </label>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setShowPreAdmitModal(false)}
                  className="px-4 py-2 bg-white hover:bg-slate-100 text-slate-700 border border-slate-300 rounded text-xs font-bold transition cursor-pointer"
                >
                  Back to Edit Details
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setConsentAgreed(true);
                    executeAdmission();
                  }}
                  disabled={loading}
                  className="px-5 py-2 bg-[#2bb673] hover:bg-[#259b62] text-white rounded text-xs font-bold shadow-md transition cursor-pointer flex items-center gap-1.5 disabled:opacity-50"
                >
                  {loading ? (
                    <>
                      <Loader2 size={14} className="animate-spin" />
                      <span>Allocating Bed...</span>
                    </>
                  ) : (
                    <>
                      <CheckCircle size={14} />
                      <span>Confirm & Allocate Bed Now</span>
                    </>
                  )}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
      {/* Quick Patient Intake Modal */}
      {showQuickPatientModal && (
        <QuickPatientRegistrationModal
          isOpen={showQuickPatientModal}
          isIPMode={true}
          onCloseAction={() => setShowQuickPatientModal(false)}
          onPatientCreatedAction={(newPatient) => {
            const patData: any = {
              ...newPatient,
              age: newPatient.age || 0,
              bloodGroup: (newPatient as any).bloodGroup || 'N/A',
              allergies: [],
            };
            setSelectedPatient(patData);
            setIsPatientDropdownOpen(false);
            setFormData(prev => ({ ...prev, patientId: newPatient.id }));
            setSearchResults(prev => [patData, ...prev.filter(p => p.id !== newPatient.id)]);
            setPatientSearch('');
            setShowQuickPatientModal(false);
            toast.success(`Patient ${newPatient.firstName} ${newPatient.lastName} (${newPatient.patientId}) registered & selected! Registration fee will be added to IP billing ledger.`);
          }}
        />
      )}

      {/* Allocated to Receptionist Confirmation Modal */}
      {allocatedToReceptionistOrder && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-xs p-3 sm:p-4 pt-[max(1rem,env(safe-area-inset-top))] pb-[max(1rem,env(safe-area-inset-bottom))] pl-[max(1rem,env(safe-area-inset-left))] pr-[max(1rem,env(safe-area-inset-right))] animate-in fade-in duration-200">
          <div className="bg-white rounded-xl shadow-2xl max-w-md w-full p-6 text-center border-2 border-emerald-500 animate-in zoom-in-95">
            <div className="w-14 h-14 bg-emerald-100 text-emerald-600 rounded-full flex items-center justify-center mx-auto mb-3 shadow-xs">
              <CheckCircle size={32} strokeWidth={2.5} />
            </div>
            <h3 className="text-lg font-black text-slate-800 mb-1">
              Allocated to Receptionist!
            </h3>
            <p className="text-xs text-slate-600 font-medium mb-4">
              IP Admission Order <span className="font-mono font-bold text-teal-700">#{allocatedToReceptionistOrder.orderNumber}</span> has been forwarded to the Front Desk Receptionist for Ward &amp; Bed Allocation.
            </p>
            <div className="bg-slate-50 border border-slate-200 rounded-lg p-3.5 text-left text-xs mb-5 space-y-2">
              <div className="flex justify-between items-center">
                <span className="text-slate-500 font-medium">Patient:</span>
                <span className="font-bold text-slate-900">{allocatedToReceptionistOrder.patientName}</span>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-slate-500 font-medium">Attending Doctor:</span>
                <span className="font-bold text-slate-900">{allocatedToReceptionistOrder.doctorName}</span>
              </div>
              {allocatedToReceptionistOrder.diagnosisText && (
                <div className="flex justify-between items-center">
                  <span className="text-slate-500 font-medium">Diagnosis:</span>
                  <span className="font-semibold text-slate-700 max-w-[200px] truncate" title={allocatedToReceptionistOrder.diagnosisText}>
                    {allocatedToReceptionistOrder.diagnosisText}
                  </span>
                </div>
              )}
              <div className="flex justify-between items-center pt-1 border-t border-slate-200">
                <span className="text-slate-500 font-medium">Desk Action:</span>
                <span className="bg-emerald-600 text-white font-extrabold px-2 py-0.5 rounded text-[10px] uppercase tracking-wider">
                  Bed Allocation Pending
                </span>
              </div>
            </div>
            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={() => {
                  setAllocatedToReceptionistOrder(null);
                  resetAdmissionForm();
                  router.push('/dashboard');
                }}
                className="flex-1 bg-teal-700 hover:bg-teal-800 text-white font-bold py-2.5 px-4 rounded text-xs shadow-xs transition cursor-pointer"
              >
                Go to Dashboard
              </button>
              <button
                type="button"
                onClick={() => {
                  setAllocatedToReceptionistOrder(null);
                  resetAdmissionForm();
                }}
                className="flex-1 bg-white hover:bg-slate-50 text-slate-700 border border-slate-300 font-bold py-2.5 px-4 rounded text-xs transition cursor-pointer"
              >
                New Admission
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ── Patient Already Admitted Warning Popup Modal ── */}
      {showAlreadyAdmittedModal && existingActiveAdmission && selectedPatient && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-xs p-3 sm:p-4 pt-[max(1rem,env(safe-area-inset-top))] pb-[max(1rem,env(safe-area-inset-bottom))] pl-[max(1rem,env(safe-area-inset-left))] pr-[max(1rem,env(safe-area-inset-right))] animate-in fade-in duration-200">
          <div className="bg-white rounded-xl shadow-2xl max-w-lg w-full p-6 text-center border-2 border-amber-500 animate-in zoom-in-95">
            <div className="w-16 h-16 bg-amber-100 text-amber-600 rounded-full flex items-center justify-center mx-auto mb-3.5 shadow-xs border-2 border-amber-200">
              <AlertTriangle size={34} strokeWidth={2.5} />
            </div>

            <h3 className="text-xl font-black text-slate-900 mb-1">
              Patient is Already Admitted!
            </h3>
            <p className="text-xs text-slate-600 font-medium mb-4">
              This patient is currently occupying a bed in Inpatient Care. A duplicate admission cannot be created while an admission is active.
            </p>

            {/* Patient & Active Admission Details Card */}
            <div className="bg-amber-50/60 border border-amber-200 rounded-lg p-4 text-left text-xs mb-5 space-y-2.5">
              <div className="flex justify-between items-center border-b border-amber-200/60 pb-2">
                <span className="text-slate-500 font-semibold">Patient Name & UHID:</span>
                <span className="font-black text-slate-900">
                  {selectedPatient.firstName} {selectedPatient.lastName} ({selectedPatient.patientId})
                </span>
              </div>

              <div className="flex justify-between items-center">
                <span className="text-slate-500 font-medium">Current Location:</span>
                <span className="font-bold text-amber-950 bg-amber-200/70 border border-amber-400 px-2 py-0.5 rounded text-xs">
                  {existingActiveAdmission.ward?.wardName || 'Ward'} • Room {existingActiveAdmission.roomNumber || existingActiveAdmission.room?.roomNumber || '—'} • Bed {existingActiveAdmission.bedNumber || existingActiveAdmission.bed?.bedNumber || '—'}
                </span>
              </div>

              <div className="flex justify-between items-center">
                <span className="text-slate-500 font-medium">Admitted Date:</span>
                <span className="font-bold text-slate-800">
                  {existingActiveAdmission.admissionDate ? new Date(existingActiveAdmission.admissionDate).toLocaleString() : 'N/A'}
                </span>
              </div>

              <div className="flex justify-between items-center">
                <span className="text-slate-500 font-medium">Attending Doctor:</span>
                <span className="font-bold text-slate-800">
                  {existingActiveAdmission.doctor ? `Dr. ${existingActiveAdmission.doctor.firstName} ${existingActiveAdmission.doctor.lastName}` : (existingActiveAdmission.doctorId || 'Attending Physician')}
                </span>
              </div>

              {existingActiveAdmission.diagnosis && (
                <div className="flex justify-between items-start gap-2">
                  <span className="text-slate-500 font-medium shrink-0">Diagnosis:</span>
                  <span className="font-semibold text-slate-800 text-right">
                    {existingActiveAdmission.diagnosis}
                  </span>
                </div>
              )}

              <div className="flex justify-between items-center pt-2 border-t border-amber-200/60">
                <span className="text-slate-500 font-medium">Current Status:</span>
                <span className="bg-emerald-600 text-white font-extrabold px-2.5 py-0.5 rounded-full text-[10px] uppercase tracking-wider">
                  ACTIVE INPATIENT
                </span>
              </div>
            </div>

            {/* Actions */}
            <div className="flex flex-col sm:flex-row items-center gap-2.5">
              <Link
                href={`/ip/admissions/${existingActiveAdmission.id}`}
                className="w-full sm:flex-1 bg-teal-700 hover:bg-teal-800 text-white font-bold py-2.5 px-4 rounded-lg text-xs shadow-xs transition flex items-center justify-center gap-1.5"
              >
                <Eye size={13} />
                <span>Open Active IP File</span>
              </Link>
              <button
                type="button"
                onClick={() => {
                  setShowAlreadyAdmittedModal(false);
                  resetAdmissionForm();
                }}
                className="w-full sm:flex-1 bg-white hover:bg-slate-50 text-slate-700 border border-slate-300 font-bold py-2.5 px-4 rounded-lg text-xs transition cursor-pointer"
              >
                Change Patient
              </button>
              <button
                type="button"
                onClick={() => setShowAlreadyAdmittedModal(false)}
                className="w-full sm:w-auto px-3 py-2.5 text-slate-500 hover:text-slate-800 hover:bg-slate-100 rounded-lg text-xs font-semibold transition cursor-pointer"
              >
                Dismiss
              </button>
            </div>
          </div>
        </div>
      )}

      <ConfirmDialog
        isOpen={success}
        title="Admission Completed"
        message="Completed successfully! Patient admitted and bed allocated."
        onConfirm={() => setSuccess(false)}
        showCancel={false}
        isDestructive={false}
        confirmText="OK"
      />
    </div>
  );
}

export default function NewAdmissionPage() {
  return (
    <React.Suspense fallback={
      <div className="min-h-screen bg-[#f8fafc] flex items-center justify-center">
        <div className="w-10 h-10 border-4 border-teal-600 border-t-transparent rounded-full animate-spin" />
      </div>
    }>
      <NewAdmissionContent />
    </React.Suspense>
  );
}
