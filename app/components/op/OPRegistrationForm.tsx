'use client';

import { useState, useEffect } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { toast } from 'sonner';
import { format } from 'date-fns';
import { CheckCircle, Clock, IndianRupee, ArrowRight, ArrowLeft, X, UserPlus } from 'lucide-react';
import PatientSearch from './PatientSearch';
import DoctorSelection from './DoctorSelection';
import FollowUpBanner from '@/app/components/followup/FollowUpBanner';
import PatientContextBar from '@/app/components/patient-hub/PatientContextBar';
import TokenSlip from './TokenSlip';
import OPBillReceiptModal from './OPBillReceiptModal';
import { Banknote, QrCode } from 'lucide-react';
import OPPatientMedicalRecordSection, {
    type MedicalHistoryData,
    type MedicationItem,
    type AllergyItem
} from './OPPatientMedicalRecordSection';
import { createOPVisitSchema, type CreateOPVisitInput } from '@/lib/validations/op-visit';
import { authService } from '@/lib/services/auth.service';
import { hmsStore } from '@/lib/services/store.service';
import { hasModulePermission } from '@/lib/permissions';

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
    consultationFee?: number;
    availability: {
        startTime: string;
        endTime: string;
        maxTokens: number;
        availableTokens: number;
        isAvailable: boolean;
    };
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

export default function OPRegistrationForm() {
    const router = useRouter();
    const [currentUser, setCurrentUser] = useState<any | null>(() => authService.getCurrentUser());

    // Fetch hospital op workflow policy and check user role privileges
    useEffect(() => {
        // 1. Fetch Hospital Settings
        fetch('/api/admin/hospital-settings')
            .then(res => res.json())
            .then(res => {
                if (res.success && res.data?.op_workflow_mode) {
                    setWorkflowMode(res.data.op_workflow_mode.mode || 'INTEGRATED');
                }
            })
            .catch(err => console.error('Error fetching op workflow settings:', err));

        // 2. Role Privilege check: If user is FRONT_DESK / RECEPTIONIST, enforce clean Receptionist Quick Billing
        fetch('/api/auth/me')
            .then(res => res.json())
            .then(res => {
                if (res.success && res.user) {
                    setCurrentUser(res.user);
                    try {
                        localStorage.setItem('hms_user', JSON.stringify(res.user));
                    } catch {}
                    const priv = (res.user.privilege || res.user.role || '').toUpperCase();
                    if (priv === 'RECEPTIONIST' || priv === 'FRONT_DESK') {
                        setWorkflowMode('RECEPTIONIST_NURSE');
                    }
                }
            })
            .catch(err => console.error('Error fetching user privilege:', err));
    }, []);

    const userPriv = (currentUser?.privilege || currentUser?.role || '').toUpperCase();
    const isAdmin = userPriv === 'ADMIN';
    const canManageOP = isAdmin || (currentUser ? hasModulePermission(currentUser, 'op_management', 'view') : false);

    const searchParams = useSearchParams();
    const appointmentId = searchParams.get('appointmentId');
    const returnUrl = searchParams.get('returnUrl') || (canManageOP ? '/op/visits' : '/dashboard');
    const [appointmentContext, setAppointmentContext] = useState<any | null>(null);
    const [selectedPatient, setSelectedPatient] = useState<Patient | null>(null);
    const [selectedDoctor, setSelectedDoctor] = useState<Doctor | null>(null);
    const [availableDoctors, setAvailableDoctors] = useState<Doctor[]>([]);
    const [loadingDoctors, setLoadingDoctors] = useState(false);
    const [visitDate, setVisitDate] = useState(format(new Date(), 'yyyy-MM-dd'));
    const [nextToken, setNextToken] = useState<number | null>(null);
    const [loading, setLoading] = useState(false);
    const [fetchingToken, setFetchingToken] = useState(false);
    const [refreshKey, setRefreshKey] = useState(0);
    // Pending payment request (shown after form submit, before cashier payment)
    const [pendingRequest, setPendingRequest] = useState<{ requestNumber: string; patientName: string; doctorName: string; amount: number; registrationFee?: number; isRefund?: boolean; isAdjustment?: boolean } | null>(null);
    const [existingVisitContext, setExistingVisitContext] = useState<{
        visit: any;
        paidConsultAmount: number;
        pendingAdjustmentReq: any | null;
        pendingInitialConsultReq: any | null;
        oldDoctorName?: string;
        oldFee?: number;
    } | null>(null);
    const [registrationMode, setRegistrationMode] = useState<'NEW_VISIT' | 'DOCTOR_CHANGE'>('NEW_VISIT');
    const [refundMode, setRefundMode] = useState<'Cash' | 'UPI' | 'Card' | 'Neft'>('Cash');
    const [refundTxnId, setRefundTxnId] = useState<string>('');
    const [previousVisit, setPreviousVisit] = useState<{
        weight?: string;
        height?: string;
        visitDate?: string;
    } | null>(null);
    const [patientFollowUps, setPatientFollowUps] = useState<any[]>([]);
    const [medicalHistory, setMedicalHistory] = useState<MedicalHistoryData>({
        preExistingDiseases: '',
        chronicConditions: '',
        hasPastSurgeries: false,
        pastSurgeries: '',
        familyMedicalHistory: '',
    });
    const [medications, setMedications] = useState<MedicationItem[]>([]);
    const [allergies, setAllergies] = useState<AllergyItem[]>([]);
    const [loadingClinicalData, setLoadingClinicalData] = useState(false);
    // Hospital OP Workflow Policy Mode ('INTEGRATED' | 'RECEPTIONIST_NURSE')
    const [workflowMode, setWorkflowMode] = useState<'INTEGRATED' | 'RECEPTIONIST_NURSE'>('INTEGRATED');
    const [receptionistPaymentMode, setReceptionistPaymentMode] = useState<'CASH' | 'UPI' | 'CARD'>('CASH');
    const [completedVisitForToken, setCompletedVisitForToken] = useState<any | null>(null);
    const [completedBillForPrint, setCompletedBillForPrint] = useState<{ visit: any; billData: any } | null>(null);
    const [pendingRegFee, setPendingRegFee] = useState<number>(0);
    // Image 1: Split Payment and Checkin Status State
    const [paymentModeOption, setPaymentModeOption] = useState<'Single' | 'Multiple'>('Multiple');
    const [amountReceivedInput, setAmountReceivedInput] = useState<string>('');
    const [splits, setSplits] = useState<{ id: string; paymentMode: string; amount: string; transactionId?: string }[]>([
        { id: '1', paymentMode: 'Cash', amount: '', transactionId: '' },
        { id: '2', paymentMode: 'Cash', amount: '', transactionId: '' },
    ]);
    const [additionalNote, setAdditionalNote] = useState<string>('');



    // ESC key: return to returnUrl (e.g. /dashboard or /op/visits)
    useEffect(() => {
        const handleKeyDown = (e: KeyboardEvent) => {
            if (e.key === "Escape" || e.key === "Esc") {
                if (completedBillForPrint) {
                    setCompletedBillForPrint(null);
                    return;
                }
                e.preventDefault();
                e.stopPropagation();
                if (searchParams.get('returnUrl')) {
                    router.push(searchParams.get('returnUrl')!);
                } else if (typeof window !== 'undefined' && window.history.length > 1) {
                    router.back();
                } else {
                    router.push(canManageOP ? '/op/visits' : '/dashboard');
                }
            } else if (e.key === "Enter" && pendingRequest) {
                e.preventDefault();
                router.push(returnUrl);
            }
        };
        window.addEventListener("keydown", handleKeyDown, true);
        return () => window.removeEventListener("keydown", handleKeyDown, true);
    }, [pendingRequest, completedBillForPrint, returnUrl, router, searchParams, canManageOP]);

    const {
        register,
        handleSubmit,
        formState: { errors },
        setValue,
        watch,
    } = useForm<CreateOPVisitInput>({
        resolver: zodResolver(createOPVisitSchema),
        defaultValues: {
            visitDate: format(new Date(), 'yyyy-MM-dd'),
            visitType: 'NEW',
        },
    });

    const visitType = watch('visitType');

    // Auto-select patient from ?patientId= query parameter
    useEffect(() => {
        const patientIdParam = searchParams.get('patientId');
        if (patientIdParam && (!selectedPatient || selectedPatient.id !== patientIdParam)) {
            fetch(`/api/patients/${patientIdParam}`)
                .then(res => res.json())
                .then(result => {
                    if (result.success && result.data) {
                        const p = result.data;
                        setSelectedPatient({
                            id: p.id,
                            patientId: p.patientId,
                            firstName: p.firstName,
                            lastName: p.lastName,
                            phone: p.phone,
                            gender: p.gender,
                            dateOfBirth: p.dateOfBirth,
                        });
                        setValue('patientId', p.id);
                    }
                })
                .catch(() => {});
        }
    }, [searchParams]);

    // Pre-fill OP Registration when arriving from Appointment Calendar (+ Register)
    useEffect(() => {
        if (!appointmentId) return;
        let cancelled = false;
        (async () => {
            try {
                const res = await fetch(`/api/appointments/${appointmentId}`);
                const json = await res.json();
                if (cancelled || !json.success || !json.data) return;
                const appt = json.data;
                setAppointmentContext(appt);

                if (appt.appointmentDate) {
                    setVisitDate(appt.appointmentDate);
                    setValue('visitDate', appt.appointmentDate);
                }
                if (appt.purpose) {
                    setValue('chiefComplaint', appt.purpose);
                    if (String(appt.purpose).toLowerCase().includes('follow')) {
                        setValue('visitType', 'FOLLOW_UP');
                    }
                }
                if (appt.notes) {
                    setValue('notes', appt.notes);
                }

                // Resolve or create Patient record for this appointment
                if (appt.patientId) {
                    const pRes = await fetch(`/api/patients/${appt.patientId}`);
                    const pJson = await pRes.json();
                    if (!cancelled && pJson.success && pJson.data) {
                        const p = pJson.data;
                        setSelectedPatient({
                            id: p.id,
                            patientId: p.patientId,
                            firstName: p.firstName,
                            lastName: p.lastName,
                            phone: p.phone,
                            gender: p.gender,
                            dateOfBirth: p.dateOfBirth,
                        });
                        setValue('patientId', p.id);
                    }
                } else if (appt.visitorName && appt.visitorMobile) {
                    // Check if patient exists by mobile, otherwise create a Patient record
                    const searchRes = await fetch(`/api/patients?search=${encodeURIComponent(appt.visitorMobile)}&limit=5`);
                    const searchJson = await searchRes.json();
                    const list = Array.isArray(searchJson.data) ? searchJson.data : (Array.isArray(searchJson) ? searchJson : []);
                    const matched = list.find((p: any) => p.phone === appt.visitorMobile);
                    if (matched && !cancelled) {
                        setSelectedPatient({
                            id: matched.id,
                            patientId: matched.patientId,
                            firstName: matched.firstName,
                            lastName: matched.lastName,
                            phone: matched.phone,
                            gender: matched.gender,
                            dateOfBirth: matched.dateOfBirth,
                        });
                        setValue('patientId', matched.id);
                    } else if (!cancelled) {
                        // Fetch configured OP Registration Fee so new appointment visitors include it
                        let regFeeAmount = 0;
                        try {
                            const settingsRes = await fetch('/api/admin/hospital-settings');
                            const settingsJson = await settingsRes.json();
                            if (settingsJson.success && settingsJson.data?.registration_fee?.isEnabled) {
                                regFeeAmount = Number(settingsJson.data.registration_fee.amount || 0);
                            }
                        } catch { }

                        const nameParts = String(appt.visitorName).trim().split(/\s+/);
                        const firstName = nameParts[0] || appt.visitorName;
                        const lastName = nameParts.slice(1).join(' ') || '';
                        const createRes = await fetch('/api/patients', {
                            method: 'POST',
                            headers: { 'Content-Type': 'application/json' },
                            body: JSON.stringify({
                                firstName,
                                lastName,
                                phone: appt.visitorMobile,
                                email: appt.visitorEmail || undefined,
                                gender: (appt.visitorGender || 'MALE').toUpperCase(),
                                age: appt.visitorAge ? Number(appt.visitorAge) || undefined : undefined,
                                registrationFee: regFeeAmount > 0 ? regFeeAmount : undefined,
                            }),
                        });
                        const createJson = await createRes.json();
                        if (!cancelled && createJson.success && createJson.data) {
                            const p = createJson.data;
                            if (regFeeAmount > 0) setPendingRegFee(regFeeAmount);
                            setSelectedPatient({
                                id: p.id,
                                patientId: p.patientId,
                                firstName: p.firstName,
                                lastName: p.lastName,
                                phone: p.phone,
                                gender: p.gender,
                                dateOfBirth: p.dateOfBirth,
                            });
                            setValue('patientId', p.id);
                        }
                    }
                }
            } catch (err) {
                console.error('Error loading appointment for registration:', err);
            }
        })();
        return () => { cancelled = true; };
    }, [appointmentId, setValue]);

    // Auto-select doctor when appointmentContext and availableDoctors are loaded
    useEffect(() => {
        if (appointmentContext?.doctorId && availableDoctors.length > 0 && !selectedDoctor) {
            const doc = availableDoctors.find((d) => d.id === appointmentContext.doctorId);
            if (doc) {
                setSelectedDoctor(doc);
                setValue('doctorId', doc.id);
            }
        }
    }, [appointmentContext, availableDoctors, selectedDoctor, setValue]);

    // Immediately fetch pending registration fee when patient is selected (independent of vitals/follow-ups)
    useEffect(() => {
        if (!selectedPatient?.id) {
            setPendingRegFee(0);
            return;
        }
        let cancelled = false;
        (async () => {
            try {
                const regReqRes = await fetch(`/api/cashier/payment-requests?patientId=${encodeURIComponent(selectedPatient.id)}&status=ALL`);
                const regReqData = await regReqRes.json();
                const allReqs = (regReqData.success && Array.isArray(regReqData.data)) ? regReqData.data : [];
                const pendingReq = allReqs.find((r: any) => r.requestType === 'NEW_PATIENT' && r.status === 'PENDING');
                if (pendingReq) {
                    if (!cancelled) setPendingRegFee(Number(pendingReq.amount) || 0);
                    return;
                }

                // If arriving via Appointment for a newly-added patient with no prior OP visits & no paid reg fee yet, apply configured registration fee
                const hasPaidReg = allReqs.some((r: any) => r.requestType === 'NEW_PATIENT' && r.status === 'PAID');
                if (appointmentId && !hasPaidReg) {
                    const [visitsRes, settingsRes] = await Promise.all([
                        fetch(`/api/op/visits?patientId=${encodeURIComponent(selectedPatient.id)}`),
                        fetch('/api/admin/hospital-settings'),
                    ]);
                    const [visitsJson, settingsJson] = await Promise.all([visitsRes.json(), settingsRes.json()]);
                    const priorVisits = Array.isArray(visitsJson?.data) ? visitsJson.data : [];
                    const regCfg = settingsJson?.success ? settingsJson.data?.registration_fee : null;
                    const feeAmt = regCfg?.isEnabled ? Number(regCfg.amount || 0) : 0;

                    if (!cancelled && priorVisits.length === 0 && feeAmt > 0) {
                        await fetch('/api/cashier/payment-requests', {
                            method: 'POST',
                            headers: { 'Content-Type': 'application/json' },
                            body: JSON.stringify({
                                requestType: 'NEW_PATIENT',
                                patientId: selectedPatient.id,
                                patientName: `${selectedPatient.firstName} ${selectedPatient.lastName || ''}`.trim(),
                                amount: feeAmt,
                                notes: 'OP Registration Fee (Appointment Check-In)',
                            }),
                        }).catch(() => {});
                        if (!cancelled) setPendingRegFee(feeAmt);
                        return;
                    }
                }

                if (!cancelled) setPendingRegFee(0);
            } catch {
                if (!cancelled) setPendingRegFee(0);
            }
        })();
        return () => { cancelled = true; };
    }, [selectedPatient?.id, appointmentId]);

    // Fetch previous vitals and follow-ups when patient is selected
    useEffect(() => {
        if (!selectedPatient) {
            setPreviousVisit(null);
            setPatientFollowUps([]);
            setMedicalHistory({ preExistingDiseases: '', chronicConditions: '', hasPastSurgeries: false, pastSurgeries: '', familyMedicalHistory: '' });
            setMedications([]);
            setAllergies([]);
            return;
        }

        const fetchPatientData = async () => {
            try {
                // Fetch previous vitals
                const vitalsRes = await fetch(`/api/patients/${selectedPatient.id}/vitals`);
                const vitalsData = await vitalsRes.json();
                if (vitalsData.success && vitalsData.data) {
                    setPreviousVisit({
                        weight: vitalsData.data.weight,
                        height: vitalsData.data.height,
                        visitDate: vitalsData.data.visitDate,
                    });
                } else {
                    setPreviousVisit(null);
                }

                // Fetch active follow-ups for this patient
                const followUpsRes = await fetch(`/api/patients/${selectedPatient.id}/follow-ups`);
                const followUpsData = await followUpsRes.json();
                if (followUpsData.success && Array.isArray(followUpsData.data)) {
                    setPatientFollowUps(followUpsData.data);
                } else {
                    setPatientFollowUps([]);
                }

                setLoadingClinicalData(true);
                try {
                    const patDetailsRes = await fetch(`/api/patients/${selectedPatient.id}`);
                    const patDetailsData = await patDetailsRes.json();
                    if (patDetailsData.success && patDetailsData.data) {
                        const p = patDetailsData.data;
                        const hist = Array.isArray(p.medicalHistory) ? (p.medicalHistory[0] || {}) : (p.medicalHistory || {});
                        setMedicalHistory({
                            preExistingDiseases: hist.preExistingDiseases || '',
                            chronicConditions: hist.chronicConditions || '',
                            hasPastSurgeries: !!(hist.pastSurgeries && hist.pastSurgeries.trim()),
                            pastSurgeries: hist.pastSurgeries || '',
                            familyMedicalHistory: hist.familyMedicalHistory || '',
                        });

                        if (Array.isArray(p.regularMedications)) {
                            setMedications(p.regularMedications.map((m: any) => ({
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

                        if (Array.isArray(p.allergies)) {
                            setAllergies(p.allergies.map((a: any) => ({
                                id: a.id,
                                allergyType: a.allergyType || 'Medicine',
                                allergenName: a.allergenName || a.allergyName || '',
                                reaction: a.reaction || '',
                                severity: a.severity || 'Moderate',
                            })));
                        } else {
                            setAllergies([]);
                        }
                    }
                } catch (clinErr) {
                    console.error('Error fetching clinical details:', clinErr);
                } finally {
                    setLoadingClinicalData(false);
                }
            } catch (error) {
                console.error('Error fetching patient data:', error);
                setPreviousVisit(null);
                setPatientFollowUps([]);
            }
        };

        fetchPatientData();
    }, [selectedPatient]);

    // Detect existing OP visit / token or pending Doctor Change adjustment for selected patient
    useEffect(() => {
        if (!selectedPatient?.id || appointmentId) {
            setExistingVisitContext(null);
            setRegistrationMode('NEW_VISIT');
            return;
        }
        let cancelled = false;

        const computePaidConsult = (v: any) => {
            if (!v) return 0;
            const reqs = Array.isArray(v.paymentRequests) ? v.paymentRequests : [];
            const paidReqs = reqs.filter((r: any) => (r.status || '').toUpperCase() === 'PAID');
            let paid = 0;
            if (paidReqs.length > 0) {
                for (const r of paidReqs) {
                    const rt = (r.requestType || '').toUpperCase();
                    if (rt === 'CONSULTATION') paid += Math.max(0, Number(r.amount || 0) - Number(r.registrationFee || 0));
                    else if (rt === 'DOCTOR_CHANGE_EXTRA') paid += Number(r.amount || 0);
                    else if (rt === 'DOCTOR_CHANGE_REFUND') paid -= Number(r.amount || 0);
                }
                return Math.round(paid * 100) / 100;
            }
            const bills = Array.isArray(v.bills) ? v.bills : [];
            for (const b of bills) {
                if ((b.paymentStatus || '').toUpperCase() === 'PAID' && Array.isArray(b.items)) {
                    for (const it of b.items) {
                        const d = (it.description || '').toLowerCase();
                        if (d.includes('consultation') || d.includes('doctor change')) paid += Number(it.amount || 0);
                    }
                }
            }
            if (paid > 0) return Math.round(paid * 100) / 100;
            if (v.status !== 'REGISTERED' || v.currentStation !== 'BILLING') {
                return Number(v.doctor?.consultationFee || 0);
            }
            return 0;
        };

        const applyVisitDoctor = (v: any) => {
            if (!v?.doctorId) return;
            const matched = availableDoctors.find((d) => d.id === v.doctorId);
            if (matched) {
                setSelectedDoctor(matched);
                setValue('doctorId', matched.id, { shouldValidate: true });
                setValue('consultationFee', Number(matched.consultationFee || 0));
            } else if (v.doctor) {
                const fallbackDoc: any = {
                    id: v.doctor.id,
                    employeeCode: v.doctor.employeeCode || '',
                    firstName: v.doctor.firstName,
                    lastName: v.doctor.lastName || '',
                    specialization: v.doctor.specialization || '',
                    consultationFee: Number(v.doctor.consultationFee || 0),
                    availability: { startTime: '', endTime: '', maxTokens: 30, availableTokens: '-', isAvailable: true },
                    _fromExistingVisit: true,
                };
                setSelectedDoctor(fallbackDoc);
                setValue('doctorId', fallbackDoc.id, { shouldValidate: true });
                setValue('consultationFee', Number(fallbackDoc.consultationFee || 0));
            }
        };

        (async () => {
            try {
                const [visitsRes, pendingReqsRes] = await Promise.all([
                    fetch(`/api/op/visits?patientId=${encodeURIComponent(selectedPatient.id)}&date=${encodeURIComponent(visitDate)}&includeUnpaid=true&fresh=true`),
                    fetch(`/api/cashier/payment-requests?patientId=${encodeURIComponent(selectedPatient.id)}&status=PENDING`),
                ]);
                const [visitsJson, pendingJson] = await Promise.all([visitsRes.json(), pendingReqsRes.json()]);
                if (cancelled) return;

                const pendingReqs: any[] = (pendingJson.success && Array.isArray(pendingJson.data)) ? pendingJson.data : [];
                const pendingAdj = pendingReqs.find((r: any) =>
                    r.requestType === 'DOCTOR_CHANGE_EXTRA' || r.requestType === 'DOCTOR_CHANGE_REFUND'
                );

                // Priority 1: Pending Doctor Change adjustment (even from a prior visit date)
                if (pendingAdj && pendingAdj.opVisitId) {
                    const vRes = await fetch(`/api/op/visits/${pendingAdj.opVisitId}?fresh=true`);
                    const vJson = await vRes.json();
                    if (!cancelled && vJson.success && vJson.data) {
                        const v = vJson.data;
                        let meta: any = {};
                        try {
                            if (pendingAdj.opVisitData) meta = JSON.parse(pendingAdj.opVisitData);
                        } catch {}
                        const paidConsult = typeof meta.netPaidConsultAmount === 'number'
                            ? meta.netPaidConsultAmount
                            : computePaidConsult(v);

                        setExistingVisitContext({
                            visit: v,
                            paidConsultAmount: paidConsult,
                            pendingAdjustmentReq: pendingAdj,
                            pendingInitialConsultReq: null,
                            oldDoctorName: meta.oldDoctorName,
                            oldFee: typeof meta.oldFee === 'number' ? meta.oldFee : undefined,
                        });
                        setRegistrationMode('DOCTOR_CHANGE');
                        applyVisitDoctor(v);
                        return;
                    }
                }

                // Priority 2: Active visit on the selected visitDate
                const visitsList: any[] = (visitsJson.success && Array.isArray(visitsJson.data)) ? visitsJson.data : [];
                const activeVisit = visitsList.find((v: any) => (v.status || '').toUpperCase() !== 'CANCELLED');
                if (activeVisit) {
                    const visitReqs = Array.isArray(activeVisit.paymentRequests) ? activeVisit.paymentRequests : [];
                    const pendingInit = visitReqs.find((r: any) => (r.status || '').toUpperCase() === 'PENDING' && (r.requestType || '').toUpperCase() === 'CONSULTATION') || null;
                    const paidConsult = computePaidConsult(activeVisit);

                    setExistingVisitContext({
                        visit: activeVisit,
                        paidConsultAmount: paidConsult,
                        pendingAdjustmentReq: null,
                        pendingInitialConsultReq: pendingInit,
                    });
                    setRegistrationMode('DOCTOR_CHANGE');
                    applyVisitDoctor(activeVisit);
                    return;
                }

                setExistingVisitContext(null);
                setRegistrationMode('NEW_VISIT');
            } catch (err) {
                console.error('Error checking existing OP visit:', err);
                if (!cancelled) {
                    setExistingVisitContext(null);
                    setRegistrationMode('NEW_VISIT');
                }
            }
        })();

        return () => { cancelled = true; };
    }, [selectedPatient?.id, visitDate, appointmentId, availableDoctors.length]);

    // Fetch next token when doctor and date change
    useEffect(() => {
        if (selectedDoctor && visitDate) {
            // Immediate warm token from selected doctor availability if available
            if ((selectedDoctor.availability as any)?.nextToken) {
                setNextToken((selectedDoctor.availability as any).nextToken);
            }
            fetchNextToken(selectedDoctor.id, visitDate);
        } else {
            setNextToken(null);
        }
    }, [selectedDoctor, visitDate]);

    const fetchNextToken = async (doctorId: string, date: string) => {
        setFetchingToken(true);
        try {
            const response = await fetch(
                `/api/op/visits/next-token?doctorId=${doctorId}&date=${date}`
            );
            const result = await response.json();

            if (result.success) {
                setNextToken(result.data.nextToken);
            } else {
                toast.error(result.error || 'Failed to fetch next token');
                setNextToken(null);
            }
        } catch (error) {
            console.error('Error fetching next token:', error);
            toast.error('Failed to fetch next token');
            setNextToken(null);
        } finally {
            setFetchingToken(false);
        }
    };

    // Fetch available doctors on visit date change
    useEffect(() => {
        if (!visitDate) {
            setAvailableDoctors([]);
            setSelectedDoctor(null);
            return;
        }

        const fetchDoctors = async () => {
            setLoadingDoctors(true);
            try {
                const response = await fetch(`/api/employees/available-doctors?date=${visitDate}`);
                const result = await response.json();
                if (result.success && Array.isArray(result.data)) {
                    setAvailableDoctors(result.data);
                    setSelectedDoctor(prev => {
                        if (!prev) return null;
                        const matched = result.data.find((d: any) => d.id === prev.id);
                        return matched || ((prev as any)._fromExistingVisit ? prev : null);
                    });
                } else {
                    setAvailableDoctors([]);
                }
            } catch (err) {
                console.error('Error fetching available doctors:', err);
                setAvailableDoctors([]);
            } finally {
                setLoadingDoctors(false);
            }
        };

        fetchDoctors();
    }, [visitDate, refreshKey]);

    const handleDateChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const newDate = e.target.value;
        setVisitDate(newDate);
        setValue('visitDate', newDate);
        setSelectedDoctor(null);
        setValue('doctorId', '');
        setValue('consultationFee', 0);
        setNextToken(null);
        setRefreshKey(prev => prev + 1);
    };

    const handleDoctorChange = (doctorId: string) => {
        if (!doctorId) {
            setSelectedDoctor(null);
            setValue('doctorId', '');
            setValue('consultationFee', 0);
            setNextToken(null);
            return;
        }

        const doctor = availableDoctors.find(d => d.id === doctorId);
        if (!doctor) return;

        if (!doctor.availability?.isAvailable) {
            toast.error('This doctor has no available tokens');
            return;
        }

        setSelectedDoctor(doctor);
        setValue('doctorId', doctor.id, { shouldValidate: true });
        if (doctor.consultationFee !== undefined) {
            setValue('consultationFee', Number(doctor.consultationFee));
        }
    };


    const doctorFee = selectedDoctor?.consultationFee ? Number(selectedDoctor.consultationFee) : 0;
    const isDoctorChangeMode = Boolean(existingVisitContext && registrationMode === 'DOCTOR_CHANGE');
    const rawAdjustmentBalance = isDoctorChangeMode && existingVisitContext
        ? (existingVisitContext.pendingAdjustmentReq && selectedDoctor?.id === existingVisitContext.visit.doctorId
            ? (existingVisitContext.pendingAdjustmentReq.requestType === 'DOCTOR_CHANGE_REFUND'
                ? -Number(existingVisitContext.pendingAdjustmentReq.amount || 0)
                : Number(existingVisitContext.pendingAdjustmentReq.amount || 0))
            : (selectedDoctor
                ? Math.round((doctorFee - existingVisitContext.paidConsultAmount) * 100) / 100
                : 0))
        : 0;
    const isRefundDue = isDoctorChangeMode && rawAdjustmentBalance < -0.01;
    const refundDue = isRefundDue ? Math.abs(rawAdjustmentBalance) : 0;
    const extraBalancePayable = isDoctorChangeMode ? (rawAdjustmentBalance > 0.01 ? rawAdjustmentBalance : 0) : doctorFee;
    const totalPayable = extraBalancePayable + pendingRegFee;

    // Auto-fill amount received when payable fee changes
    useEffect(() => {
        if (totalPayable > 0) {
            setAmountReceivedInput(totalPayable.toFixed(2));
            setSplits(prev => {
                if (paymentModeOption === 'Single') {
                    return [{ id: '1', paymentMode: prev[0]?.paymentMode || 'Cash', amount: totalPayable.toFixed(2), transactionId: '' }];
                }
                return prev;
            });
        } else {
            setAmountReceivedInput('0.00');
            setSplits(prev => {
                if (paymentModeOption === 'Single') {
                    return [{ id: '1', paymentMode: prev[0]?.paymentMode || 'Cash', amount: '0.00', transactionId: '' }];
                }
                return prev;
            });
        }
    }, [totalPayable, paymentModeOption]);

    // Handle Split Amount changes with remaining auto-fill and Receivable cap
    const handleSplitAmountChange = (index: number, rawVal: string) => {
        const cleanVal = rawVal.replace(/[^0-9.]/g, '');
        const parts = cleanVal.split('.');
        const sanitizedVal = parts.length > 2 ? `${parts[0]}.${parts.slice(1).join('')}` : cleanVal;

        if (sanitizedVal === '') {
            setSplits(prev => {
                const next = prev.map((s, i) => i === index ? { ...s, amount: '' } : s);
                const sum = next.reduce((acc, it) => acc + (Number(it.amount) || 0), 0);
                setAmountReceivedInput(sum > 0 ? sum.toFixed(2) : '');
                return next;
            });
            return;
        }

        const numVal = parseFloat(sanitizedVal);
        if (isNaN(numVal)) return;

        // Constraint 1: Split amount cannot exceed Amount Receivable (totalPayable)
        if (numVal > totalPayable) {
            toast.warning(`Amount cannot exceed Amount Receivable (₹${totalPayable.toFixed(2)})`);
            const cappedVal = totalPayable.toFixed(2);
            setSplits(prev => {
                const next = prev.map((s, i) => {
                    if (i === index) return { ...s, amount: cappedVal };
                    if (prev.length === 2 && i !== index) return { ...s, amount: '0.00' };
                    return s;
                });
                setAmountReceivedInput(totalPayable.toFixed(2));
                return next;
            });
            return;
        }

        setSplits(prev => {
            const next = [...prev];
            next[index] = { ...next[index], amount: sanitizedVal };

            // Constraint 2: If 2 splits (e.g. Split 1 and Split 2):
            // When user enters 400 in Split 1, Split 2 automatically gets remaining 400!
            if (next.length === 2) {
                const otherIndex = index === 0 ? 1 : 0;
                const remaining = Math.max(0, Math.round((totalPayable - numVal) * 100) / 100);
                next[otherIndex] = {
                    ...next[otherIndex],
                    amount: remaining > 0 ? remaining.toFixed(2) : '0.00',
                };
            } else if (next.length > 2) {
                // If more than 2 splits, adjust the last split if editing an earlier split
                if (index < next.length - 1) {
                    const lastIdx = next.length - 1;
                    const otherSum = next
                        .filter((_, i) => i !== lastIdx)
                        .reduce((acc, it) => acc + (Number(it.amount) || 0), 0);
                    const remaining = Math.max(0, Math.round((totalPayable - otherSum) * 100) / 100);
                    next[lastIdx] = {
                        ...next[lastIdx],
                        amount: remaining > 0 ? remaining.toFixed(2) : '0.00',
                    };
                }
            }

            const totalSplitSum = next.reduce((acc, it) => acc + (Number(it.amount) || 0), 0);
            setAmountReceivedInput(totalSplitSum.toFixed(2));
            return next;
        });
    };

    const handleDoctorChangeSubmit = async (instantPay: boolean) => {
        if (!selectedPatient || !selectedDoctor || !existingVisitContext) {
            toast.error('Patient, doctor, and existing visit are required');
            return;
        }

        const visit = existingVisitContext.visit;
        const doctorChanged = selectedDoctor.id !== visit.doctorId;

        // Validate payment/refund inputs when instantPay
        let validSplits = splits.filter(s => Number(s.amount) > 0);
        const effectiveReceived = Number(amountReceivedInput) || totalPayable;

        if (instantPay && !isRefundDue && totalPayable > 0) {
            if (effectiveReceived > totalPayable) {
                toast.error(`Amount received (₹${effectiveReceived.toFixed(2)}) cannot exceed Amount Receivable (₹${totalPayable.toFixed(2)})`);
                return;
            }
            if (paymentModeOption === 'Multiple') {
                const splitSum = splits.reduce((acc, s) => acc + (Number(s.amount) || 0), 0);
                if (splitSum > totalPayable || Math.abs(splitSum - totalPayable) > 0.01) {
                    toast.error(`Total split amount (₹${splitSum.toFixed(2)}) must equal Amount Receivable (₹${totalPayable.toFixed(2)})`);
                    return;
                }
            } else {
                validSplits = [{
                    id: '1',
                    paymentMode: splits[0]?.paymentMode || 'Cash',
                    amount: String(effectiveReceived),
                    transactionId: splits[0]?.transactionId || ''
                }];
            }
            const missingTxn = validSplits.find(s => Number(s.amount) > 0 && s.paymentMode !== 'Cash' && !(s.transactionId || '').trim());
            if (missingTxn) {
                toast.error(`Txn ID is compulsory for ${missingTxn.paymentMode} payment`);
                return;
            }
        }

        if (instantPay && isRefundDue && refundMode !== 'Cash' && !refundTxnId.trim()) {
            toast.error(`Txn / Reference ID is required for ${refundMode} refund`);
            return;
        }

        setLoading(true);
        const toastId = toast.loading(
            isRefundDue
                ? `Processing refund of ₹${refundDue.toFixed(2)}...`
                : totalPayable > 0
                    ? `Processing balance of ₹${totalPayable.toFixed(2)}...`
                    : 'Updating doctor for existing token...'
        );

        try {
            let updatedVisitData = visit;
            let targetReq = existingVisitContext.pendingAdjustmentReq || existingVisitContext.pendingInitialConsultReq;

            if (doctorChanged) {
                const patchRes = await fetch(`/api/op/visits/${visit.id}`, {
                    method: 'PATCH',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ doctorId: selectedDoctor.id }),
                });
                const patchJson = await patchRes.json();
                if (!patchJson.success) {
                    toast.error(patchJson.error || 'Failed to update doctor', { id: toastId });
                    setLoading(false);
                    return;
                }
                updatedVisitData = patchJson.data || visit;
                const adj = patchJson.doctorChangeAdjustment;
                if (adj?.paymentRequest) {
                    targetReq = adj.paymentRequest;
                } else {
                    const reqs = Array.isArray(updatedVisitData.paymentRequests) ? updatedVisitData.paymentRequests : [];
                    targetReq = reqs.find((r: any) =>
                        (r.status || '').toUpperCase() === 'PENDING' &&
                        ['DOCTOR_CHANGE_EXTRA', 'DOCTOR_CHANGE_REFUND', 'CONSULTATION'].includes((r.requestType || '').toUpperCase())
                    ) || null;
                }
            }

            hmsStore.clearStartsWith('opVisits_');

            if (instantPay && targetReq && targetReq.id && (totalPayable > 0 || refundDue > 0)) {
                const payAmount = isRefundDue ? refundDue : effectiveReceived;
                const payMode = isRefundDue
                    ? (refundMode.toUpperCase() === 'NEFT' ? 'NET_BANKING' : refundMode.toUpperCase())
                    : ((validSplits[0]?.paymentMode || 'Cash').toUpperCase() === 'NEFT' ? 'NET_BANKING' : (validSplits[0]?.paymentMode || 'Cash').toUpperCase());

                const confirmSplits = isRefundDue
                    ? [{ paymentMode: payMode, amount: refundDue, reference: refundTxnId || null }]
                    : validSplits.map(s => ({
                        paymentMode: s.paymentMode.toUpperCase() === 'NEFT' ? 'NET_BANKING' : s.paymentMode.toUpperCase(),
                        amount: Number(s.amount),
                        reference: s.transactionId || null,
                    }));

                const confirmRes = await fetch(`/api/cashier/payment-requests/${targetReq.id}/confirm`, {
                    method: 'PATCH',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({
                        paymentMode: payMode,
                        amount: payAmount,
                        splits: confirmSplits,
                    }),
                });
                const confirmJson = await confirmRes.json();
                if (!confirmJson.success) {
                    toast.warning('Doctor updated, but settlement failed: ' + (confirmJson.error || 'Unknown error'), { id: toastId });
                    setPendingRequest({
                        requestNumber: targetReq.requestNumber,
                        patientName: `${selectedPatient.firstName} ${selectedPatient.lastName || ''}`.trim(),
                        doctorName: `Dr. ${selectedDoctor.firstName} ${selectedDoctor.lastName || ''}`.trim(),
                        amount: Number(targetReq.amount || payAmount),
                        isRefund: isRefundDue,
                        isAdjustment: true,
                    });
                    setLoading(false);
                    return;
                }

                const finalVisit = confirmJson.visit || updatedVisitData;
                const docLabel = `Dr. ${selectedDoctor.firstName} ${selectedDoctor.lastName || ''}`.trim();
                const receiptTitle = isRefundDue ? 'OP Refund Receipt' : 'OP Balance Receipt';
                const itemDesc = isRefundDue
                    ? `Consultation Fee Refund (Doctor Change) - ${docLabel}`
                    : `Consultation Fee Balance (Doctor Change) - ${docLabel}`;

                toast.success(
                    isRefundDue
                        ? `Refund of ₹${refundDue.toFixed(2)} confirmed! Token #${finalVisit.tokenNumber} active for ${docLabel}.`
                        : `Balance of ₹${effectiveReceived.toFixed(2)} confirmed! Token #${finalVisit.tokenNumber} active for ${docLabel}.`,
                    { id: toastId }
                );

                setCompletedBillForPrint({
                    visit: finalVisit,
                    billData: {
                        billNo: confirmJson.invoice?.invoiceNumber || confirmJson.data?.invoiceNumber || `OPC${format(new Date(), 'yyMM')}-${finalVisit.tokenNumber || 1}`,
                        billTitle: receiptTitle,
                        amountReceivable: isRefundDue ? -refundDue : effectiveReceived,
                        amountReceived: isRefundDue ? -refundDue : effectiveReceived,
                        items: [{
                            name: itemDesc,
                            quantity: 1,
                            price: isRefundDue ? -refundDue : effectiveReceived,
                            taxPercent: 0,
                            discountPercent: 0,
                            discountAmount: 0,
                            total: isRefundDue ? -refundDue : effectiveReceived,
                        }],
                        splits: confirmSplits.map(s => ({ paymentMode: s.paymentMode, amount: s.amount, reference: s.reference })),
                        refBy: 'self'
                    }
                });
            } else if (!instantPay && targetReq && targetReq.id && (totalPayable > 0 || refundDue > 0)) {
                toast.success('Doctor change adjustment sent to Cashier!', { id: toastId });
                setPendingRequest({
                    requestNumber: targetReq.requestNumber,
                    patientName: `${selectedPatient.firstName} ${selectedPatient.lastName || ''}`.trim(),
                    doctorName: `Dr. ${selectedDoctor.firstName} ${selectedDoctor.lastName || ''}`.trim(),
                    amount: Number(targetReq.amount || (isRefundDue ? refundDue : totalPayable)),
                    isRefund: isRefundDue,
                    isAdjustment: true,
                });
            } else {
                const docLabel = `Dr. ${selectedDoctor.firstName} ${selectedDoctor.lastName || ''}`.trim();
                toast.success(`Doctor updated to ${docLabel} (Token #${updatedVisitData.tokenNumber}). No fee adjustment needed.`, { id: toastId });
                if (canManageOP) {
                    router.push(returnUrl);
                } else {
                    handleNewRegistration();
                }
            }
        } catch (err: any) {
            console.error('Error in doctor change settlement:', err);
            toast.error(err?.message || 'Failed to process doctor change', { id: toastId });
        } finally {
            setLoading(false);
        }
    };

    const handleReceptionistSubmit = async (instantPay: boolean) => {
        if (isDoctorChangeMode) {
            await handleDoctorChangeSubmit(instantPay);
            return;
        }
        if (!selectedPatient) {
            toast.error('Please select a patient');
            return;
        }
        if (!selectedDoctor) {
            toast.error('Please select a doctor');
            return;
        }
        if (!nextToken) {
            toast.error('Token number not available');
            return;
        }

        const effectiveReceived = Number(amountReceivedInput) || totalPayable;

        // Validation: Amount Received cannot exceed totalPayable (Amount Receivable)
        if (effectiveReceived > totalPayable) {
            toast.error(`Amount received (₹${effectiveReceived.toFixed(2)}) cannot exceed Amount Receivable (₹${totalPayable.toFixed(2)})`);
            return;
        }

        // In Multiple mode, calculate split sum
        let validSplits = splits.filter(s => Number(s.amount) > 0);
        if (instantPay && paymentModeOption === 'Multiple') {
            const splitSum = splits.reduce((acc, s) => acc + (Number(s.amount) || 0), 0);
            if (splitSum > totalPayable) {
                toast.error(`Total split amount (₹${splitSum.toFixed(2)}) cannot exceed Amount Receivable (₹${totalPayable.toFixed(2)})`);
                return;
            }
            if (validSplits.length === 0) {
                toast.error('Please enter payment split amounts');
                return;
            }
            if (Math.abs(splitSum - totalPayable) > 0.01) {
                toast.error(`Total split amount (₹${splitSum.toFixed(2)}) must equal Amount Receivable (₹${totalPayable.toFixed(2)})`);
                return;
            }
        } else if (instantPay && paymentModeOption === 'Single') {
            validSplits = [{
                id: '1',
                paymentMode: splits[0]?.paymentMode || 'Cash',
                amount: String(effectiveReceived),
                transactionId: splits[0]?.transactionId || ''
            }];
        }

        if (instantPay) {
            const missingTxnSplit = validSplits.find(
                s => Number(s.amount) > 0 && s.paymentMode !== 'Cash' && !(s.transactionId || '').trim()
            );
            if (missingTxnSplit) {
                toast.error(`Txn ID is compulsory for ${missingTxnSplit.paymentMode} payment`);
                return;
            }
        }

        setLoading(true);
        const toastId = instantPay ? toast.loading(`Registering visit & confirming payment of ₹${effectiveReceived.toFixed(2)}...`) : null;

        try {
            const payload = {
                patientId: selectedPatient.id,
                doctorId: selectedDoctor.id,
                visitDate,
                visitType: watch('visitType') || 'NEW',
                chiefComplaint: watch('chiefComplaint') || '',
                notes: [
                    watch('notes') || '',
                    additionalNote ? `Payment Note: ${additionalNote}` : ''
                ].filter(Boolean).join(' | '),
                consultationFee: doctorFee,
                appointmentId: appointmentId || undefined,
                weight: undefined,
                height: undefined,
                bloodPressure: undefined,
                saturation: undefined,
                pulseRate: undefined,
                medicalHistory: undefined,
                medications: undefined,
                allergies: undefined,
            };

            const response = await fetch('/api/op/visits', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(payload),
            });

            const result = await response.json();

            if (!result.success) {
                if (toastId) toast.error(result.error || 'Failed to register OP visit', { id: toastId });
                else toast.error(result.error || 'Failed to register OP visit');
                setLoading(false);
                return;
            }

            const visitData = result.data;
            hmsStore.clearStartsWith('opVisits_');
            const paymentRequest = visitData.paymentRequest;

            if (instantPay && paymentRequest && paymentRequest.id) {
                const formattedMode = validSplits.map(s => `${s.paymentMode}: ₹${Number(s.amount).toFixed(2)}`).join(' + ');
                const primaryMode = (validSplits[0]?.paymentMode || 'Cash').toUpperCase() === 'NEFT'
                    ? 'NET_BANKING'
                    : (validSplits[0]?.paymentMode || 'Cash').toUpperCase();
                const confirmRes = await fetch(`/api/cashier/payment-requests/${paymentRequest.id}/confirm`, {
                    method: 'PATCH',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({
                        paymentMode: primaryMode,
                        amount: effectiveReceived,
                        splits: validSplits.map(s => ({
                            paymentMode: s.paymentMode.toUpperCase() === 'NEFT' ? 'NET_BANKING' : s.paymentMode.toUpperCase(),
                            amount: Number(s.amount),
                            reference: s.transactionId || null,
                        }))
                    })
                });

                const confirmResult = await confirmRes.json();
                if (confirmResult.success) {
                    hmsStore.clearStartsWith('opVisits_');
                    if (toastId) toast.success(`Payment of ₹${effectiveReceived.toFixed(2)} confirmed! Token #${visitData.tokenNumber} ready.`, { id: toastId });
                    const regFeeForBill = Number(paymentRequest.registrationFee ?? pendingRegFee ?? 0);
                    const consultFeeForBill = Math.max(0, effectiveReceived - regFeeForBill);
                    const docLabel = `Dr. ${selectedDoctor.firstName} ${selectedDoctor.lastName || ''}`.trim();
                    const receiptItems = [];
                    if (consultFeeForBill > 0) {
                        receiptItems.push({
                            name: `Consultation Fee - ${docLabel}`,
                            quantity: 1,
                            price: consultFeeForBill,
                            taxPercent: 0,
                            discountPercent: 0,
                            discountAmount: 0,
                            total: consultFeeForBill,
                        });
                    }
                    if (regFeeForBill > 0) {
                        receiptItems.push({
                            name: 'New Patient Registration Fee',
                            quantity: 1,
                            price: regFeeForBill,
                            taxPercent: 0,
                            discountPercent: 0,
                            discountAmount: 0,
                            total: regFeeForBill,
                        });
                    }
                    setCompletedBillForPrint({
                        visit: confirmResult.visit || visitData,
                        billData: {
                            billNo: (confirmResult.data && confirmResult.data.invoiceNumber) || paymentRequest.invoiceNumber || `OPC${format(new Date(), 'yyMM')}-${visitData.tokenNumber || 1}`,
                            amountReceivable: effectiveReceived,
                            amountReceived: effectiveReceived,
                            items: receiptItems.length > 0 ? receiptItems : undefined,
                            splits: validSplits.map(s => ({ paymentMode: s.paymentMode, amount: Number(s.amount) || effectiveReceived, reference: s.transactionId || null })),
                            refBy: 'self'
                        }
                    });
                } else {
                    if (toastId) toast.warning('Visit registered, but cashier confirmation failed: ' + confirmResult.error, { id: toastId });
                    setPendingRequest({
                        requestNumber: paymentRequest.requestNumber,
                        patientName: `${selectedPatient.firstName} ${selectedPatient.lastName}`,
                        doctorName: `Dr. ${selectedDoctor.firstName} ${selectedDoctor.lastName}`,
                        amount: Number(paymentRequest.amount),
                        registrationFee: paymentRequest.registrationFee ? Number(paymentRequest.registrationFee) : undefined,
                    });
                }
            } else if (instantPay && !paymentRequest) {
                if (toastId) toast.success(`OP Visit registered! Token #${visitData.tokenNumber} issued.`, { id: toastId });
                setCompletedBillForPrint({
                    visit: visitData,
                    billData: {
                        billNo: `OPC${format(new Date(), 'yyMM')}-${visitData.tokenNumber || 1}`,
                        amountReceivable: 0,
                        amountReceived: 0,
                        splits: [{ paymentMode: 'Free', amount: 0 }],
                        refBy: 'self'
                    }
                });
            } else if (paymentRequest) {
                setPendingRequest({
                    requestNumber: paymentRequest.requestNumber,
                    patientName: `${selectedPatient.firstName} ${selectedPatient.lastName}`,
                    doctorName: `Dr. ${selectedDoctor.firstName} ${selectedDoctor.lastName}`,
                    amount: Number(paymentRequest.amount),
                    registrationFee: paymentRequest.registrationFee ? Number(paymentRequest.registrationFee) : undefined,
                });
            } else {
                toast.success('OP Visit registered successfully!');
                if (canManageOP) {
                    router.push(returnUrl);
                } else {
                    handleNewRegistration();
                }
            }
        } catch (error: any) {
            console.error('Error in receptionist registration:', error);
            if (toastId) toast.error(error.message || 'Error registering visit', { id: toastId });
            else toast.error(error.message || 'Error registering visit');
        } finally {
            setLoading(false);
        }
    };


    const onSubmit = async (data: CreateOPVisitInput) => {
        if (isDoctorChangeMode) {
            await handleDoctorChangeSubmit(false);
            return;
        }
        if (!selectedPatient) {
            toast.error('Please select a patient');
            return;
        }

        if (!selectedDoctor) {
            toast.error('Please select a doctor');
            return;
        }

        if (!nextToken) {
            toast.error('Token number not available');
            return;
        }

        setLoading(true);

        try {
            const payload = {
                patientId: selectedPatient.id,
                doctorId: selectedDoctor.id,
                visitDate: data.visitDate,
                visitType: data.visitType || 'NEW',
                chiefComplaint: data.chiefComplaint || '',
                notes: data.notes || '',
                consultationFee: selectedDoctor.consultationFee ? Number(selectedDoctor.consultationFee) : 0,
                appointmentId: appointmentId || undefined,
                weight: data.weight || undefined,
                height: data.height || undefined,
                bloodPressure: data.bloodPressure || undefined,
                saturation: data.saturation || undefined,
                pulseRate: data.pulseRate || undefined,
                medicalHistory,
                medications,
                allergies,
            };

            const response = await fetch('/api/op/visits', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify(payload),
            });

            const result = await response.json();

            if (result.success) {
                hmsStore.clearStartsWith('opVisits_');
                const paymentRequest = result.data.paymentRequest;
                if (paymentRequest) {
                    setPendingRequest({
                        requestNumber: paymentRequest.requestNumber,
                        patientName: `${selectedPatient.firstName} ${selectedPatient.lastName}`,
                        doctorName: `Dr. ${selectedDoctor.firstName} ${selectedDoctor.lastName}`,
                        amount: Number(paymentRequest.amount),
                        registrationFee: paymentRequest.registrationFee ? Number(paymentRequest.registrationFee) : undefined,
                    });
                } else {
                    toast.success('OP Visit registered successfully!');
                    if (canManageOP) {
                        router.push(returnUrl);
                    } else {
                        handleNewRegistration();
                    }
                }
            } else {
                toast.error(result.error || 'Failed to register OP visit');
            }
        } catch (error: any) {
            console.error('Error submitting form:', error);
            toast.error(error.message || 'An error occurred while registering the visit');
        } finally {
            setLoading(false);
        }
    };

    const ComparisonIndicator = ({
        current,
        previous,
        unit,
    }: {
        current: string;
        previous?: string;
        unit: string;
    }) => {
        if (!previous || !current) return null;

        const currentNum = parseFloat(current);
        const previousNum = parseFloat(previous);

        if (isNaN(currentNum) || isNaN(previousNum)) return null;

        const difference = currentNum - previousNum;

        if (Math.abs(difference) < 0.1) {
            return (
                <p className="text-[11px] text-slate-500 mt-0.5">
                    Prev: {previous} {unit} (No change)
                </p>
            );
        }

        const isIncrease = difference > 0;
        const colorClass = isIncrease ? 'text-emerald-600' : 'text-rose-600';
        const arrow = isIncrease ? '↑' : '↓';
        const sign = isIncrease ? '+' : '';

        return (
            <p className={`text-[11px] ${colorClass} font-semibold mt-0.5`}>
                Prev: {previous} {unit} ({arrow} {sign}{difference.toFixed(1)} {unit})
            </p>
        );
    };

    const handleNewRegistration = () => {
        setPendingRequest(null);
        setSelectedPatient(null);
        setSelectedDoctor(null);
        setNextToken(null);
        setAmountReceivedInput('');
        setSplits([
            { id: '1', paymentMode: 'Cash', amount: '', transactionId: '' },
            { id: '2', paymentMode: 'Cash', amount: '', transactionId: '' },
        ]);
        setPaymentModeOption('Single');
        setAdditionalNote('');
        setPendingRegFee(0);
        setExistingVisitContext(null);
        setRegistrationMode('NEW_VISIT');
        setRefundMode('Cash');
        setRefundTxnId('');
        setPreviousVisit(null);
        setPatientFollowUps([]);
        setMedicalHistory({
            preExistingDiseases: '',
            chronicConditions: '',
            hasPastSurgeries: false,
            pastSurgeries: '',
            familyMedicalHistory: '',
        });
        setMedications([]);
        setAllergies([]);
        setRefreshKey(prev => prev + 1);
        setVisitDate(format(new Date(), 'yyyy-MM-dd'));
        setValue('visitDate', format(new Date(), 'yyyy-MM-dd'));
        setValue('patientId', '');
        setValue('doctorId', '');
        setValue('consultationFee', 0);
        setValue('visitType', 'NEW');
        setValue('chiefComplaint', '');
        setValue('notes', '');
        setValue('weight', '');
        setValue('height', '');
        setValue('bloodPressure', '');
        setValue('saturation', '');
        setValue('pulseRate', '');
    };

    // Pending payment screen — shown after form submit, patient sent to cashier
    if (pendingRequest) {
        return (
            <div className="max-w-md mx-auto my-6 animate-in fade-in duration-200">
                <div className="bg-white rounded border border-slate-300 shadow-2xs overflow-hidden">
                    {/* Status Banner */}
                    <div className="bg-slate-50 border-b border-slate-200 px-5 py-3 flex items-center justify-between">
                        <div className="flex items-center gap-3">
                            <div className="w-8 h-8 rounded bg-amber-100 border border-amber-300 flex items-center justify-center flex-shrink-0">
                                <Clock className="w-4 h-4 text-amber-700" />
                            </div>
                            <div>
                                <p className="font-bold text-xs text-slate-900">Awaiting Payment at Cashier</p>
                                <p className="text-[10px] text-slate-500 font-medium">Token will be issued after payment is confirmed</p>
                            </div>
                        </div>
                        <button type="button" onClick={() => router.push(returnUrl)} className="text-slate-400 hover:text-slate-700 p-1 cursor-pointer" title="Back to Manage OP (Esc)">
                            <X className="w-4 h-4" />
                        </button>
                    </div>

                    <div className="p-4 space-y-3 bg-white">
                        {/* Request Number & Summary */}
                        <div className="bg-slate-50 rounded p-3 border border-slate-200 shadow-2xs space-y-2">
                            <div className="flex items-center justify-between pb-2 border-b border-slate-200 text-xs">
                                <span className="text-slate-600 font-medium">Payment Request No.</span>
                                <span className="font-bold text-slate-900 bg-white border border-slate-300 px-2 py-0.5 rounded text-[11px]">
                                    {pendingRequest.requestNumber}
                                </span>
                            </div>

                            <div className="space-y-1.5 text-xs">
                                <div className="flex justify-between">
                                    <span className="text-slate-600">Patient:</span>
                                    <span className="font-bold text-slate-900">{pendingRequest.patientName}</span>
                                </div>
                                <div className="flex justify-between">
                                    <span className="text-slate-600">Doctor:</span>
                                    <span className="font-bold text-slate-900">{pendingRequest.doctorName}</span>
                                </div>
                                {pendingRequest.isRefund ? (
                                    <div className="flex justify-between pt-1 border-t border-slate-200">
                                        <span className="text-emerald-800 font-bold">Refund Due to Patient:</span>
                                        <span className="font-bold text-emerald-700 flex items-center gap-0.5">
                                            <IndianRupee className="w-3 h-3" />
                                            {Number(pendingRequest.amount).toFixed(2)}
                                        </span>
                                    </div>
                                ) : pendingRequest.registrationFee && pendingRequest.registrationFee > 0 ? (
                                    <>
                                        <div className="flex justify-between">
                                            <span className="text-slate-600">Doctor Consultation Fee:</span>
                                            <span className="font-semibold text-slate-800">
                                                ₹{(pendingRequest.amount - pendingRequest.registrationFee).toFixed(2)}
                                            </span>
                                        </div>
                                        <div className="flex justify-between">
                                            <span className="text-slate-600">New Registration Fee:</span>
                                            <span className="font-semibold text-slate-800">
                                                ₹{pendingRequest.registrationFee.toFixed(2)}
                                            </span>
                                        </div>
                                        <div className="flex justify-between pt-1 border-t border-slate-200">
                                            <span className="text-slate-700 font-bold">Total Due at Cashier:</span>
                                            <span className="font-bold text-blue-700 flex items-center gap-0.5">
                                                <IndianRupee className="w-3 h-3" />
                                                {Number(pendingRequest.amount).toFixed(2)}
                                            </span>
                                        </div>
                                    </>
                                ) : (
                                    <div className="flex justify-between pt-1 border-t border-slate-200">
                                        <span className="text-slate-700 font-bold">
                                            {pendingRequest.isAdjustment ? 'Doctor Change Balance Due:' : 'Consultation Fee:'}
                                        </span>
                                        <span className="font-bold text-blue-700 flex items-center gap-0.5">
                                            <IndianRupee className="w-3 h-3" />
                                            {Number(pendingRequest.amount).toFixed(2)}
                                        </span>
                                    </div>
                                )}
                            </div>
                        </div>

                        {/* Flow Steps */}
                        <div className="bg-slate-50 rounded p-3 border border-slate-200 shadow-2xs">
                            <p className="text-[10px] font-bold text-slate-600 uppercase tracking-wider mb-2">Next Steps</p>
                            <div className="flex items-center justify-between text-xs">
                                <div className="flex items-center gap-1">
                                    <CheckCircle className="w-3.5 h-3.5 text-emerald-600" />
                                    <span className="text-slate-800 font-bold text-[11px]">Registered</span>
                                </div>
                                <ArrowRight className="w-3 h-3 text-slate-400" />
                                <div className="flex items-center gap-1">
                                    <div className="w-3.5 h-3.5 rounded border-2 border-amber-600 flex items-center justify-center">
                                        <div className="w-1 h-1 rounded-full bg-amber-600 animate-pulse" />
                                    </div>
                                    <span className="text-amber-800 font-bold text-[11px]">Pay at Cashier</span>
                                </div>
                                <ArrowRight className="w-3 h-3 text-slate-400" />
                                <div className="flex items-center gap-1">
                                    <div className="w-3.5 h-3.5 rounded border border-slate-300" />
                                    <span className="text-slate-500 font-medium text-[11px]">Get Token</span>
                                </div>
                            </div>
                        </div>

                        {/* Actions */}
                        <div className="pt-2 flex flex-col sm:flex-row gap-2">
                            {canManageOP ? (
                                <button
                                    autoFocus
                                    onClick={() => router.push(returnUrl)}
                                    className="flex-1 py-2 bg-teal-600 hover:bg-teal-700 text-white rounded text-xs font-bold shadow-xs transition-colors cursor-pointer flex items-center justify-center gap-1.5"
                                >
                                    <ArrowLeft className="w-3.5 h-3.5" />
                                    Go to Manage OP (Enter)
                                </button>
                            ) : (
                                <button
                                    autoFocus
                                    onClick={handleNewRegistration}
                                    className="flex-1 py-2 bg-teal-600 hover:bg-teal-700 text-white rounded text-xs font-bold shadow-xs transition-colors cursor-pointer flex items-center justify-center gap-1.5"
                                >
                                    <UserPlus className="w-3.5 h-3.5" />
                                    Register Another Visit (Enter)
                                </button>
                            )}
                            <button
                                type="button"
                                onClick={handleNewRegistration}
                                className="py-2 px-3 bg-slate-100 hover:bg-slate-200 text-slate-700 border border-slate-300 rounded text-xs font-semibold shadow-2xs transition-colors cursor-pointer"
                            >
                                Register Another Visit
                            </button>
                        </div>
                    </div>
                </div>
            </div>
        );
    }

    return (
        <div className="w-full space-y-2">
            {/* Toolbar strip matching Manage OP */}
            <div className="bg-white border border-slate-300 rounded p-2 flex flex-wrap items-center justify-between gap-2 shadow-2xs shrink-0">
                <div className="flex items-center gap-2">
                    <span className="text-xs font-semibold text-slate-700">
                        Issue token and register patient for doctor consultation
                    </span>
                </div>

                {canManageOP && (
                    <div className="flex items-center gap-2">
                        <button
                            type="button"
                            onClick={() => router.push(returnUrl)}
                            className="px-3.5 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold rounded border border-slate-300 shadow-2xs transition-colors flex items-center gap-1.5 cursor-pointer"
                        >
                            <ArrowLeft size={13} />
                            <span>Manage OP</span>
                        </button>
                    </div>
                )}
            </div>

            {/* Main Form Container */}
            <div className="bg-white border border-slate-300 rounded p-4 shadow-2xs">
                <form onSubmit={handleSubmit(onSubmit)} className="space-y-3">
                    {/* ── Section 1: Visit Date, Patient Search & Consulting Doctor ── */}
                    <div className="bg-slate-50/70 p-3 rounded border border-slate-200/90 shadow-2xs space-y-2.5">
                        <div className="flex flex-wrap items-start gap-3">
                            {/* Visit Date */}
                            <div className="w-36 space-y-1 shrink-0">
                                <label className="block text-xs font-semibold text-slate-700">
                                    Visit Date <span className="text-rose-500">*</span>
                                </label>
                                <input
                                    type="date"
                                    {...register('visitDate')}
                                    value={visitDate}
                                    onChange={handleDateChange}
                                    min={format(new Date(), 'yyyy-MM-dd')}
                                    className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded text-xs font-medium text-slate-800 focus:outline-none focus:border-teal-500 shadow-2xs"
                                />
                                {errors.visitDate && (
                                    <p className="text-[10px] text-rose-600 font-semibold mt-0.5">{errors.visitDate.message}</p>
                                )}
                            </div>

                            {/* Patient Search */}
                            <div className="w-72 sm:w-80 shrink-0">
                                <PatientSearch
                                    key={`patient-search-${refreshKey}`}
                                    onSelectAction={(patient) => {
                                        setSelectedPatient(patient as any);
                                        if (patient) {
                                            setValue('patientId', patient.id, { shouldValidate: true });
                                        } else {
                                            setValue('patientId', '');
                                        }
                                    }}
                                    selectedPatient={(selectedPatient as any) || null}
                                />
                            </div>

                            {/* Consulting Doctor Dropdown (Reduced Width) */}
                            <div className="w-60 shrink-0 space-y-1">
                                <div className="flex justify-between items-center mb-0.5">
                                    <label className="block text-xs font-semibold text-slate-700">
                                        Consulting Doctor <span className="text-rose-500">*</span>
                                    </label>
                                    {availableDoctors.length > 0 && (
                                        <span className="text-[10px] text-teal-700 font-bold bg-teal-50 border border-teal-200 px-1 py-0.2 rounded">
                                            {availableDoctors.filter(d => d.availability?.isAvailable).length} Available
                                        </span>
                                    )}
                                </div>
                                <select
                                    value={selectedDoctor?.id || ''}
                                    onChange={(e) => handleDoctorChange(e.target.value)}
                                    className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded text-xs font-medium text-slate-800 focus:outline-none focus:border-teal-500 shadow-2xs cursor-pointer truncate"
                                >
                                    <option value="">
                                        {loadingDoctors ? 'Loading...' : '-- Select Doctor --'}
                                    </option>
                                    {selectedDoctor && !availableDoctors.some(d => d.id === selectedDoctor.id) && (
                                        <option value={selectedDoctor.id}>
                                            Dr. {selectedDoctor.firstName} {selectedDoctor.lastName} {selectedDoctor.specialization ? `(${selectedDoctor.specialization})` : ''}
                                        </option>
                                    )}
                                    {availableDoctors.map((doc) => {
                                        const isAvail = doc.availability?.isAvailable;
                                        return (
                                            <option key={doc.id} value={doc.id} disabled={!isAvail}>
                                                Dr. {doc.firstName} {doc.lastName} {doc.specialization ? `(${doc.specialization})` : ''}
                                            </option>
                                        );
                                    })}
                                </select>
                                {errors.doctorId && (
                                    <p className="text-[10px] text-rose-600 font-semibold mt-0.5">{errors.doctorId.message}</p>
                                )}
                            </div>

                            {/* Right side of Consulting Doctor: Doctor details & Allocated Token Pill */}
                            {selectedDoctor && (
                                <div className="flex-1 min-w-[320px] sm:mt-[22px] bg-teal-50 border border-teal-200 rounded px-3 py-1.5 flex flex-wrap items-center justify-between gap-2 shadow-2xs text-xs animate-in fade-in duration-150">
                                    <div className="flex items-center gap-2">
                                        <div className="w-2 h-2 rounded-full bg-teal-600 animate-pulse shrink-0" />
                                        <span className="font-bold text-slate-900">
                                            Dr. {selectedDoctor.firstName} {selectedDoctor.lastName}
                                        </span>
                                        <span className="text-[11px] text-slate-600">
                                            Timing: {selectedDoctor.availability?.startTime} - {selectedDoctor.availability?.endTime}
                                        </span>
                                        <span className="text-[11px] font-bold text-emerald-800 bg-emerald-100 border border-emerald-300 px-2 py-0.2 rounded">
                                            Fee: ₹{selectedDoctor.consultationFee ?? 0}
                                        </span>
                                    </div>

                                    <div className="flex items-center gap-2 shrink-0">
                                        {fetchingToken && (
                                            <div className="animate-spin rounded-full h-3.5 w-3.5 border-b-2 border-teal-600" />
                                        )}
                                        <span className="text-[11px] font-semibold text-slate-600 bg-white border border-slate-300 px-2 py-0.5 rounded shadow-2xs">
                                            Tokens: <strong className="text-emerald-700">{selectedDoctor.availability?.availableTokens ?? '-'}</strong> / {selectedDoctor.availability?.maxTokens ?? 30} Left
                                        </span>
                                        {isDoctorChangeMode && existingVisitContext ? (
                                            <span className="text-xs font-extrabold text-amber-900 bg-amber-100 border border-amber-300 px-2.5 py-0.5 rounded shadow-2xs">
                                                {selectedDoctor.id === existingVisitContext.visit.doctorId
                                                    ? `Existing Token #${existingVisitContext.visit.tokenNumber}`
                                                    : `New Token #${nextToken ?? 'Auto'} (Switching from #${existingVisitContext.visit.tokenNumber})`}
                                            </span>
                                        ) : nextToken !== null && (
                                            <span className="text-xs font-extrabold text-teal-800 bg-teal-100 border border-teal-300 px-2.5 py-0.5 rounded shadow-2xs">
                                                Allocated Token #{nextToken}
                                            </span>
                                        )}
                                    </div>
                                </div>
                            )}
                        </div>

                        {/* Existing Token / Doctor Change Adjustment Banner */}
                        {existingVisitContext && (
                            <div className={`mt-2.5 rounded border p-3 shadow-2xs ${
                                registrationMode === 'DOCTOR_CHANGE'
                                    ? isRefundDue
                                        ? 'bg-emerald-50/80 border-emerald-300'
                                        : extraBalancePayable > 0
                                            ? 'bg-amber-50/80 border-amber-300'
                                            : 'bg-sky-50/80 border-sky-300'
                                    : 'bg-slate-50 border-slate-300'
                            }`}>
                                <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-slate-200/80">
                                    <div className="flex flex-wrap items-center gap-2 text-xs">
                                        <span className="px-2 py-0.5 rounded font-extrabold bg-slate-900 text-white text-[11px]">
                                            Token #{existingVisitContext.visit.tokenNumber}
                                        </span>
                                        <span className="font-bold text-slate-900">
                                            Already Registered ({existingVisitContext.visit.visitDate ? format(new Date(existingVisitContext.visit.visitDate), 'dd-MM-yyyy') : visitDate})
                                        </span>
                                        <span className="text-slate-600">
                                            • Current Doctor: <strong className="text-slate-900">
                                                Dr. {existingVisitContext.visit.doctor?.firstName} {existingVisitContext.visit.doctor?.lastName || ''}
                                            </strong> (₹{Number(existingVisitContext.visit.doctor?.consultationFee || 0).toFixed(2)})
                                        </span>
                                        {existingVisitContext.oldDoctorName && (
                                            <span className="px-2 py-0.5 rounded bg-white border border-slate-300 text-[11px] font-semibold text-slate-700">
                                                Changed from {existingVisitContext.oldDoctorName} (₹{Number(existingVisitContext.oldFee || 0).toFixed(2)})
                                            </span>
                                        )}
                                    </div>

                                    <div className="flex items-center gap-1.5 text-[11px]">
                                        <button
                                            type="button"
                                            onClick={() => setRegistrationMode('DOCTOR_CHANGE')}
                                            className={`px-2.5 py-1 rounded font-bold border transition cursor-pointer ${
                                                registrationMode === 'DOCTOR_CHANGE'
                                                    ? 'bg-teal-700 text-white border-teal-800 shadow-2xs'
                                                    : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-100'
                                            }`}
                                        >
                                            Doctor Change &amp; Balance (±)
                                        </button>
                                        <button
                                            type="button"
                                            onClick={() => setRegistrationMode('NEW_VISIT')}
                                            className={`px-2.5 py-1 rounded font-bold border transition cursor-pointer ${
                                                registrationMode === 'NEW_VISIT'
                                                    ? 'bg-slate-800 text-white border-slate-900 shadow-2xs'
                                                    : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-100'
                                            }`}
                                        >
                                            + New Separate Visit
                                        </button>
                                    </div>
                                </div>

                                {registrationMode === 'DOCTOR_CHANGE' && (
                                    <div className="mt-2.5 grid grid-cols-1 sm:grid-cols-4 gap-2 text-xs">
                                        <div className="bg-white/90 border border-slate-200 rounded px-3 py-2">
                                            <p className="text-[10px] font-bold text-slate-500 uppercase">Already Paid (Consult)</p>
                                            <p className="text-sm font-black font-mono text-slate-900 mt-0.5">
                                                ₹{existingVisitContext.paidConsultAmount.toFixed(2)}
                                            </p>
                                        </div>
                                        <div className="bg-white/90 border border-slate-200 rounded px-3 py-2">
                                            <p className="text-[10px] font-bold text-slate-500 uppercase">Selected Doctor Fee</p>
                                            <p className="text-sm font-black font-mono text-slate-900 mt-0.5">
                                                ₹{doctorFee.toFixed(2)}
                                            </p>
                                        </div>
                                        <div className={`sm:col-span-2 rounded px-3 py-2 border flex items-center justify-between ${
                                            isRefundDue
                                                ? 'bg-emerald-100/80 border-emerald-300 text-emerald-900'
                                                : extraBalancePayable > 0
                                                    ? 'bg-amber-100/80 border-amber-300 text-amber-900'
                                                    : 'bg-white/90 border-slate-200 text-slate-800'
                                        }`}>
                                            <div>
                                                <p className="text-[10px] font-bold uppercase">
                                                    {isRefundDue
                                                        ? 'Balance Refundable to Patient (-)'
                                                        : extraBalancePayable > 0
                                                            ? 'Balance Payable by Patient (+)'
                                                            : 'Fee Balance Status'}
                                                </p>
                                                <p className="text-[11px] font-medium mt-0.5">
                                                    {isRefundDue
                                                        ? `Paid ₹${existingVisitContext.paidConsultAmount.toFixed(2)} − New Fee ₹${doctorFee.toFixed(2)} → Hospital returns ₹${refundDue.toFixed(2)}`
                                                        : extraBalancePayable > 0
                                                            ? `New Fee ₹${doctorFee.toFixed(2)} − Paid ₹${existingVisitContext.paidConsultAmount.toFixed(2)} → Collect ₹${extraBalancePayable.toFixed(2)}`
                                                            : 'Paid amount matches selected doctor fee. Select another doctor above to switch.'}
                                                </p>
                                            </div>
                                            <span className={`text-base font-black font-mono shrink-0 ml-2 ${
                                                isRefundDue ? 'text-emerald-700' : extraBalancePayable > 0 ? 'text-amber-800' : 'text-teal-700'
                                            }`}>
                                                {isRefundDue
                                                    ? `-₹${refundDue.toFixed(2)}`
                                                    : extraBalancePayable > 0
                                                        ? `+₹${extraBalancePayable.toFixed(2)}`
                                                        : '₹0.00'}
                                            </span>
                                        </div>
                                    </div>
                                )}
                            </div>
                        )}

                        {/* Patient 360 Context Bar */}
                        {selectedPatient && (
                            <div className="mt-2.5">
                                <PatientContextBar
                                    patientId={selectedPatient.id}
                                    variant="compact"
                                    showActions={false}
                                    showWorkspaceButton={false}
                                    disablePatientClick={true}
                                    showDueAmount={false}
                                />
                            </div>
                        )}

                        {/* Follow-Up Banner */}
                        {patientFollowUps.length > 0 && (
                            <div className="mt-2">
                                <FollowUpBanner followUps={patientFollowUps} />
                            </div>
                        )}
                    </div>

                    {/* ── Section 2: Clinical Vitals & Measurements (Integrated Mode Only) ── */}
                    {workflowMode === 'INTEGRATED' && (
                    <div className="bg-slate-50/70 p-3 rounded border border-slate-200/90 shadow-2xs space-y-2">
                        <div className="flex items-center justify-between">
                            <h3 className="text-xs font-semibold text-slate-700 uppercase tracking-wider">Clinical Vitals & Measurements</h3>
                            {previousVisit && (previousVisit.weight || previousVisit.height) && (
                                <button
                                    type="button"
                                    onClick={() => {
                                        if (previousVisit.weight) setValue('weight', previousVisit.weight);
                                        if (previousVisit.height) setValue('height', previousVisit.height);
                                        toast.info('Copied previous vitals');
                                    }}
                                    className="text-[11px] font-semibold text-blue-600 hover:text-blue-800 hover:underline cursor-pointer"
                                >
                                    Repeat last vitals
                                </button>
                            )}
                        </div>
                        <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
                            <div>
                                <label className="block text-xs font-medium text-slate-600 uppercase mb-1">
                                    Weight (kg)
                                </label>
                                <input
                                    type="text"
                                    {...register('weight')}
                                    placeholder="70"
                                    className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded text-xs font-semibold text-slate-800 focus:outline-none focus:border-teal-500 shadow-2xs placeholder:text-slate-400"
                                />
                                {previousVisit?.weight && (
                                    <ComparisonIndicator
                                        current={watch('weight') || ''}
                                        previous={previousVisit.weight}
                                        unit="kg"
                                    />
                                )}
                            </div>
                            <div>
                                <label className="block text-xs font-medium text-slate-600 uppercase mb-1">
                                    Height (cm)
                                </label>
                                <input
                                    type="text"
                                    {...register('height')}
                                    placeholder="170"
                                    className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded text-xs font-semibold text-slate-800 focus:outline-none focus:border-teal-500 shadow-2xs placeholder:text-slate-400"
                                />
                                {previousVisit?.height && (
                                    <ComparisonIndicator
                                        current={watch('height') || ''}
                                        previous={previousVisit.height}
                                        unit="cm"
                                    />
                                )}
                            </div>
                            <div>
                                <label className="block text-xs font-medium text-slate-600 uppercase mb-1">
                                    BP (mmHg)
                                </label>
                                <input
                                    type="text"
                                    {...register('bloodPressure')}
                                    placeholder="120/80"
                                    onChange={(e) => {
                                        let value = e.target.value.replace(/[^0-9]/g, '');
                                        if (value.length > 3) {
                                            value = value.slice(0, 3) + '/' + value.slice(3, 6);
                                        }
                                        setValue('bloodPressure', value);
                                    }}
                                    maxLength={7}
                                    className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded text-xs font-semibold text-slate-800 focus:outline-none focus:border-teal-500 shadow-2xs placeholder:text-slate-400"
                                />
                            </div>
                            <div>
                                <label className="block text-xs font-medium text-slate-600 uppercase mb-1">
                                    SpO2 (%)
                                </label>
                                <input
                                    type="text"
                                    {...register('saturation')}
                                    placeholder="98"
                                    className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded text-xs font-semibold text-slate-800 focus:outline-none focus:border-teal-500 shadow-2xs placeholder:text-slate-400"
                                />
                            </div>
                            <div>
                                <label className="block text-xs font-medium text-slate-600 uppercase mb-1">
                                    Pulse (bpm)
                                </label>
                                <input
                                    type="text"
                                    {...register('pulseRate')}
                                    placeholder="72"
                                    className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded text-xs font-semibold text-slate-800 focus:outline-none focus:border-teal-500 shadow-2xs placeholder:text-slate-400"
                                />
                            </div>
                        </div>
                    </div>
                    )}

                    {/* ── Section 3: Clinical History & Alerts (Integrated Mode Only) ── */}
                    {workflowMode === 'INTEGRATED' && selectedPatient && (
                        <OPPatientMedicalRecordSection
                            patientId={selectedPatient.id}
                            patientName={`${selectedPatient.firstName} ${selectedPatient.lastName}`}
                            medicalHistory={medicalHistory}
                            setMedicalHistory={setMedicalHistory}
                            medications={medications}
                            setMedications={setMedications}
                            allergies={allergies}
                            setAllergies={setAllergies}
                            isLoading={loadingClinicalData}
                        />
                    )}

                    {/* ── Section 4: Submit & Cancel Buttons Bar ── */}
                                        {/* ── Section 4: Billing & Submission Bar ── */}
                                        {/* ── Section 4: Billing & Submission Bar (Image 1 Exact Layout) ── */}
                    {workflowMode === 'RECEPTIONIST_NURSE' ? (
                        isDoctorChangeMode && isRefundDue ? (
                            <div className="bg-emerald-50/70 p-5 rounded border border-emerald-300 shadow-sm space-y-4">
                                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-emerald-200">
                                    <div>
                                        <p className="text-xs font-extrabold text-emerald-900 uppercase tracking-wide">
                                            Doctor Change Refund — Return Balance to Patient
                                        </p>
                                        <p className="text-[11px] text-emerald-800 mt-0.5">
                                            Already Paid: ₹{existingVisitContext!.paidConsultAmount.toFixed(2)} − New Doctor Fee: ₹{doctorFee.toFixed(2)}
                                        </p>
                                    </div>
                                    <div className="flex items-center gap-2 text-xs">
                                        <span className="font-bold text-emerald-900">Amount to Refund:</span>
                                        <span className="font-black font-mono text-base text-emerald-800 bg-white border border-emerald-300 px-3 py-1 rounded">
                                            ₹{refundDue.toFixed(2)}
                                        </span>
                                    </div>
                                </div>

                                <div className="flex flex-wrap items-center gap-3 text-xs">
                                    <div className="flex items-center gap-2 w-72">
                                        <span className="font-bold text-slate-800 w-36 shrink-0">
                                            Refund Mode<span className="text-rose-500">*</span> :
                                        </span>
                                        <select
                                            value={refundMode}
                                            onChange={(e) => {
                                                const val = e.target.value as any;
                                                setRefundMode(val);
                                                if (val === 'Cash') setRefundTxnId('');
                                            }}
                                            className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded text-xs font-medium text-slate-800 focus:outline-none focus:border-emerald-500 shadow-2xs cursor-pointer"
                                        >
                                            <option value="Cash">Cash</option>
                                            <option value="UPI">UPI / QR</option>
                                            <option value="Card">Card</option>
                                            <option value="Neft">Neft / Net Banking</option>
                                        </select>
                                    </div>

                                    {refundMode !== 'Cash' && (
                                        <div className="flex items-center gap-2 w-64">
                                            <span className="text-[11px] font-bold text-slate-800 shrink-0">
                                                Txn ID<span className="text-rose-500">*</span> :
                                            </span>
                                            <input
                                                type="text"
                                                value={refundTxnId}
                                                onChange={(e) => setRefundTxnId(e.target.value)}
                                                placeholder="Refund Txn / Ref No."
                                                className="w-full px-2 py-1 text-xs font-mono bg-white border border-slate-300 rounded text-slate-800 focus:outline-none focus:border-emerald-500"
                                            />
                                        </div>
                                    )}
                                </div>

                                <div className="flex flex-col sm:flex-row sm:items-center gap-2 text-xs">
                                    <span className="font-bold text-slate-800 w-36 shrink-0">Additional Note:</span>
                                    <input
                                        type="text"
                                        value={additionalNote}
                                        onChange={(e) => setAdditionalNote(e.target.value)}
                                        placeholder="Enter refund note (optional)"
                                        className="flex-1 max-w-lg px-2.5 py-1.5 bg-white border border-slate-300 rounded text-xs text-slate-800 focus:outline-none focus:border-emerald-500 shadow-2xs"
                                    />
                                </div>

                                <div className="pt-3 border-t border-emerald-200 flex flex-wrap items-center gap-3">
                                    <button
                                        type="button"
                                        onClick={() => handleReceptionistSubmit(true)}
                                        disabled={loading || !selectedPatient || !selectedDoctor || (refundMode !== 'Cash' && !refundTxnId.trim())}
                                        className="px-8 py-2.5 bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-bold rounded shadow-xs transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed flex items-center justify-center gap-2"
                                    >
                                        <span>{loading ? 'Processing...' : `Confirm Refund Paid (₹${refundDue.toFixed(2)})`}</span>
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => router.push(returnUrl)}
                                        className="px-4 py-2 bg-white hover:bg-slate-100 text-slate-700 rounded text-xs font-semibold border border-slate-300 transition-colors cursor-pointer"
                                    >
                                        Cancel
                                    </button>
                                </div>
                            </div>
                        ) : isDoctorChangeMode && totalPayable <= 0 ? (
                            <div className="bg-white p-5 rounded border border-slate-300 shadow-sm flex flex-wrap items-center justify-between gap-3">
                                <div className="text-xs text-slate-700">
                                    <p className="font-bold text-slate-900">
                                        {selectedDoctor && existingVisitContext && selectedDoctor.id !== existingVisitContext.visit.doctorId
                                            ? `Switch Token #${existingVisitContext.visit.tokenNumber} to Dr. ${selectedDoctor.firstName} ${selectedDoctor.lastName || ''} (No Balance Due)`
                                            : `Consultation Fee Already Paid (₹${existingVisitContext?.paidConsultAmount.toFixed(2) || '0.00'})`}
                                    </p>
                                    <p className="text-[11px] text-slate-500 mt-0.5">
                                        {selectedDoctor && existingVisitContext && selectedDoctor.id !== existingVisitContext.visit.doctorId
                                            ? 'Both doctors have the same consultation fee. No extra collection or refund required.'
                                            : 'Select a different doctor above to switch doctor and calculate ± balance, or click "+ New Separate Visit".'}
                                    </p>
                                </div>
                                <div className="flex items-center gap-2">
                                    {selectedDoctor && existingVisitContext && selectedDoctor.id !== existingVisitContext.visit.doctorId && (
                                        <button
                                            type="button"
                                            onClick={() => handleReceptionistSubmit(true)}
                                            disabled={loading}
                                            className="px-6 py-2 bg-teal-600 hover:bg-teal-700 text-white text-xs font-bold rounded shadow-xs transition-colors cursor-pointer disabled:opacity-40"
                                        >
                                            {loading ? 'Updating...' : 'Update Doctor (₹0 Balance)'}
                                        </button>
                                    )}
                                    <button
                                        type="button"
                                        onClick={() => router.push(returnUrl)}
                                        className="px-4 py-2 bg-white hover:bg-slate-100 text-slate-700 rounded text-xs font-semibold border border-slate-300 transition-colors cursor-pointer"
                                    >
                                        Cancel
                                    </button>
                                </div>
                            </div>
                        ) : (
                        <div className="bg-white p-5 rounded border border-slate-300 shadow-sm space-y-4">
                            {/* Top Right: Amount Receivable & Amount Received */}
                            <div className="flex flex-col sm:flex-row sm:items-center justify-end gap-3 pb-3 border-b border-slate-200">
                                <div className="flex items-center gap-6 text-xs">
                                    <div className="flex items-center gap-2 flex-wrap">
                                        <span className="font-bold text-slate-800">Amount Receivable</span>
                                        <span className="font-bold text-slate-900 font-mono text-sm">
                                            {totalPayable.toFixed(2)}
                                        </span>
                                        {isDoctorChangeMode && existingVisitContext && (
                                            <span className="text-[11px] font-semibold text-amber-800 bg-amber-50 border border-amber-200 px-2 py-0.5 rounded">
                                                New Fee: ₹{doctorFee.toFixed(2)} − Paid: ₹{existingVisitContext.paidConsultAmount.toFixed(2)} = Balance: ₹{extraBalancePayable.toFixed(2)}
                                            </span>
                                        )}
                                        {pendingRegFee > 0 && (
                                            <span className="text-[11px] font-semibold text-amber-800 bg-amber-50 border border-amber-200 px-2 py-0.5 rounded">
                                                Consult: ₹{extraBalancePayable.toFixed(2)} + Reg Fee: ₹{pendingRegFee.toFixed(2)}
                                            </span>
                                        )}
                                    </div>
                                    <div className="flex items-center gap-2">
                                        <span className="font-bold text-slate-800">Amount Received</span>
                                        <input
                                            type="text"
                                            value={amountReceivedInput}
                                            readOnly={paymentModeOption === 'Multiple'}
                                            onChange={(e) => {
                                                if (paymentModeOption === 'Multiple') return;
                                                const raw = e.target.value.replace(/[^0-9.]/g, '');
                                                const num = parseFloat(raw);
                                                if (!isNaN(num) && num > totalPayable) {
                                                    toast.warning(`Amount Received cannot exceed Amount Receivable (₹${totalPayable.toFixed(2)})`);
                                                    setAmountReceivedInput(totalPayable.toFixed(2));
                                                    setSplits([{ id: '1', paymentMode: splits[0]?.paymentMode || 'Cash', amount: totalPayable.toFixed(2), transactionId: splits[0]?.transactionId || '' }]);
                                                    return;
                                                }
                                                setAmountReceivedInput(raw);
                                                setSplits([{ id: '1', paymentMode: splits[0]?.paymentMode || 'Cash', amount: raw, transactionId: splits[0]?.transactionId || '' }]);
                                            }}
                                            placeholder="0.00"
                                            className={`w-32 px-2.5 py-1 text-right font-mono font-bold text-slate-900 border border-slate-300 rounded focus:outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500 text-xs shadow-2xs ${paymentModeOption === 'Multiple' ? 'bg-slate-100 cursor-not-allowed' : 'bg-white'}`}
                                            title={paymentModeOption === 'Multiple' ? 'Calculated automatically from payment splits' : 'Enter amount received'}
                                        />
                                    </div>
                                </div>
                            </div>

                            {/* Payment Mode Radio: Single | Multiple (Image 1) */}
                            <div className="flex items-center gap-6 text-xs">
                                <span className="font-bold text-slate-800 w-36">Payment Mode :</span>
                                <div className="flex items-center gap-6">
                                    <label className="inline-flex items-center gap-1.5 cursor-pointer select-none">
                                        <input
                                            type="radio"
                                            name="payment_mode_option"
                                            checked={paymentModeOption === 'Single'}
                                            onChange={() => {
                                                setPaymentModeOption('Single');
                                                setSplits([{ id: '1', paymentMode: 'Cash', amount: amountReceivedInput || totalPayable.toFixed(2), transactionId: '' }]);
                                            }}
                                            className="h-3.5 w-3.5 text-blue-600 focus:ring-blue-500 cursor-pointer"
                                        />
                                        <span className="text-slate-800 font-medium">Single</span>
                                    </label>

                                    <label className="inline-flex items-center gap-1.5 cursor-pointer select-none">
                                        <input
                                            type="radio"
                                            name="payment_mode_option"
                                            checked={paymentModeOption === 'Multiple'}
                                            onChange={() => {
                                                setPaymentModeOption('Multiple');
                                                setSplits([
                                                    { id: '1', paymentMode: 'Cash', amount: '', transactionId: '' },
                                                    { id: '2', paymentMode: 'UPI', amount: '', transactionId: '' }
                                                ]);
                                                setAmountReceivedInput(totalPayable.toFixed(2));
                                            }}
                                            className="h-3.5 w-3.5 text-blue-600 focus:ring-blue-500 cursor-pointer"
                                        />
                                        <span className="text-slate-800 font-medium">Multiple</span>
                                    </label>
                                </div>
                            </div>

                            {/* Split Payment Rows (Image 1: Payment Type* & Amount*) */}
                            <div className="space-y-2.5">
                                {splits.map((split, index) => (
                                    <div key={split.id} className="flex flex-wrap items-center gap-3 text-xs">
                                        <div className="flex items-center gap-2 w-72">
                                            <span className="font-bold text-slate-800 w-36 shrink-0">
                                                Payment Type<span className="text-rose-500">*</span> :
                                            </span>
                                            <select
                                                value={split.paymentMode}
                                                onChange={(e) => {
                                                    const val = e.target.value;
                                                    setSplits(prev => prev.map((s, i) => i === index ? { ...s, paymentMode: val, transactionId: val === 'Cash' ? '' : (s.transactionId || '') } : s));
                                                }}
                                                className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded text-xs font-medium text-slate-800 focus:outline-none focus:border-blue-500 shadow-2xs cursor-pointer"
                                            >
                                                <option value="Cash">Cash</option>
                                                <option value="UPI">UPI / QR</option>
                                                <option value="Card">Card</option>
                                                <option value="Neft">Neft / Net Banking</option>
                                                <option value="Cheque">Cheque</option>
                                            </select>
                                        </div>

                                        <div className="flex items-center gap-2 w-64">
                                            <span className="font-bold text-slate-800 shrink-0">
                                                Amount<span className="text-rose-500">*</span> :
                                            </span>
                                            <input
                                                type="text"
                                                value={split.amount}
                                                onChange={(e) => handleSplitAmountChange(index, e.target.value)}
                                                placeholder="0.00"
                                                className="w-full px-2.5 py-1.5 text-right font-mono font-semibold bg-white border border-blue-400 rounded text-xs text-slate-900 focus:outline-none focus:border-blue-600 focus:ring-1 focus:ring-blue-600 shadow-2xs"
                                            />
                                        </div>

                                        {split.paymentMode !== 'Cash' && (() => {
                                            const isTxnActive = paymentModeOption === 'Single'
                                                ? (Number(amountReceivedInput) || totalPayable) > 0
                                                : Number(split.amount) > 0;
                                            const isTxnMissing = isTxnActive && !(split.transactionId || '').trim();
                                            return (
                                                <div className="flex items-center gap-2 w-64">
                                                    <span className="text-[11px] font-bold text-slate-800 shrink-0">
                                                        Txn ID<span className="text-rose-500">*</span> :
                                                    </span>
                                                    <input
                                                        type="text"
                                                        required={isTxnActive}
                                                        value={split.transactionId || ''}
                                                        onChange={(e) => {
                                                            const val = e.target.value;
                                                            setSplits(prev => prev.map((s, i) => i === index ? { ...s, transactionId: val } : s));
                                                        }}
                                                        placeholder="Required (e.g. 56481321654)"
                                                        className={`w-full px-2 py-1 text-xs font-mono bg-white border rounded text-slate-800 focus:outline-none ${
                                                            isTxnMissing
                                                                ? 'border-rose-400 focus:border-rose-600 ring-1 ring-rose-300 bg-rose-50/30'
                                                                : 'border-slate-300 focus:border-blue-500'
                                                        }`}
                                                    />
                                                </div>
                                            );
                                        })()}

                                        {paymentModeOption === 'Multiple' && splits.length > 2 && (
                                            <button
                                                type="button"
                                                onClick={() => setSplits(prev => prev.filter((_, i) => i !== index))}
                                                className="text-rose-500 hover:text-rose-700 text-xs px-1"
                                                title="Remove this split"
                                            >
                                                ✕
                                            </button>
                                        )}
                                    </div>
                                ))}

                                {paymentModeOption === 'Multiple' && (
                                    <div className="pl-36 flex items-center justify-between max-w-lg">
                                        <button
                                            type="button"
                                            onClick={() => setSplits(prev => [...prev, { id: String(Date.now()), paymentMode: 'UPI', amount: '', transactionId: '' }])}
                                            className="text-xs font-semibold text-teal-700 hover:text-teal-900 hover:underline cursor-pointer"
                                        >
                                            + Add Another Payment Split
                                        </button>
                                        <div className="text-[11px] font-semibold text-slate-600 flex items-center gap-1.5">
                                            <span>Split Total:</span>
                                            <span className={`font-mono font-bold ${Math.abs(splits.reduce((acc, s) => acc + (Number(s.amount) || 0), 0) - totalPayable) < 0.01 ? 'text-emerald-700' : 'text-amber-700'}`}>
                                                ₹{splits.reduce((acc, s) => acc + (Number(s.amount) || 0), 0).toFixed(2)}
                                            </span>
                                            <span className="text-slate-400">/ ₹{totalPayable.toFixed(2)}</span>
                                        </div>
                                    </div>
                                )}
                            </div>

                            {/* Additional Note (Image 1) */}
                            <div className="flex flex-col sm:flex-row sm:items-center gap-2 text-xs">
                                <span className="font-bold text-slate-800 w-36 shrink-0">Additional Note:</span>
                                <input
                                    type="text"
                                    value={additionalNote}
                                    onChange={(e) => setAdditionalNote(e.target.value)}
                                    placeholder="Enter additional payment notes (optional)"
                                    className="flex-1 max-w-lg px-2.5 py-1.5 bg-white border border-slate-300 rounded text-xs text-slate-800 focus:outline-none focus:border-blue-500 shadow-2xs"
                                />
                            </div>



                            {/* Action Buttons: Confirm Received (Orange Button matching Image 1) & Cancel */}
                            {(() => {
                                const effectiveRecv = Number(amountReceivedInput) || totalPayable;
                                const missingTxnId = paymentModeOption === 'Single'
                                    ? (effectiveRecv > 0 && splits[0]?.paymentMode !== 'Cash' && !(splits[0]?.transactionId || '').trim())
                                    : splits.some(s => Number(s.amount) > 0 && s.paymentMode !== 'Cash' && !(s.transactionId || '').trim());
                                return (
                                    <div className="pt-4 border-t border-slate-200 flex flex-wrap items-center justify-center sm:justify-start gap-3">
                                        <button
                                            type="button"
                                            onClick={() => handleReceptionistSubmit(true)}
                                            disabled={loading || !selectedPatient || !selectedDoctor || (!isDoctorChangeMode && !nextToken) || missingTxnId}
                                            className="px-8 py-2.5 bg-[#ea580c] hover:bg-[#c2410c] text-white text-xs font-bold rounded shadow-xs transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed flex items-center justify-center gap-2"
                                        >
                                            <span>{loading ? 'Processing...' : (isDoctorChangeMode ? `Confirm Balance Received (₹${totalPayable.toFixed(2)})` : 'Confirm Received')}</span>
                                        </button>
                                        <button
                                            type="button"
                                            onClick={() => router.push(returnUrl)}
                                            className="px-4 py-2 bg-white hover:bg-slate-100 text-slate-700 rounded text-xs font-semibold border border-slate-300 transition-colors cursor-pointer"
                                        >
                                            Cancel
                                        </button>
                                        {missingTxnId && (
                                            <span className="text-[11px] font-semibold text-rose-600">
                                                * Txn ID is compulsory for non-cash payment types
                                            </span>
                                        )}
                                    </div>
                                );
                            })()}
                        </div>
                        )
                    ) : (
                        <div className="flex items-center gap-2.5 pt-1">
                            <button
                                type="submit"
                                disabled={loading || !selectedPatient || !selectedDoctor || (!isDoctorChangeMode && !nextToken)}
                                className="px-6 py-2 bg-[#ea580c] hover:bg-[#c2410c] text-white text-xs font-semibold rounded shadow-xs disabled:opacity-40 disabled:cursor-not-allowed transition-colors cursor-pointer flex items-center justify-center gap-2"
                            >
                                <span>
                                    {loading
                                        ? 'Processing...'
                                        : isDoctorChangeMode
                                            ? isRefundDue
                                                ? `Update Doctor & Send Refund (₹${refundDue.toFixed(2)}) to Cashier`
                                                : extraBalancePayable > 0
                                                    ? `Update Doctor & Send Balance (₹${extraBalancePayable.toFixed(2)}) to Cashier`
                                                    : 'Update Doctor (No Balance Due)'
                                            : 'Register OP Visit & Send To Cashier'}
                                </span>
                            </button>
                            <button
                                type="button"
                                onClick={() => router.push(returnUrl)}
                                className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded text-xs font-semibold border border-slate-300 transition-colors cursor-pointer"
                            >
                                Cancel
                            </button>
                        </div>
                    )}
                </form>
            </div>

            
            {/* OP Bill Receipt Modal matching user screenshot */}
            {completedBillForPrint && (
                <OPBillReceiptModal
                    isOpen={!!completedBillForPrint}
                    visit={completedBillForPrint.visit}
                    billData={completedBillForPrint.billData}
                    onClose={() => {
                        setCompletedBillForPrint(null);
                        handleNewRegistration();
                    }}
                    onNavigateToManage={canManageOP ? () => {
                        setCompletedBillForPrint(null);
                        handleNewRegistration();
                        router.push(returnUrl);
                    } : undefined}
                />
            )}

            {/* Direct Token Slip Print Modal for Receptionist */}
            {completedVisitForToken && (
                <TokenSlip
                    visit={completedVisitForToken}
                    onClose={() => {
                        setCompletedVisitForToken(null);
                        handleNewRegistration();
                    }}
                />
            )}
        </div>
    );
}
