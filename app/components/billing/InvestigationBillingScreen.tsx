'use client';

import React, { useState, useEffect, useMemo, useRef } from 'react';
import {
    Search, Trash2, Plus, Printer, Save, X, RotateCcw,
    CheckCircle, AlertCircle, FileText, User, Stethoscope, ChevronRight, ChevronDown,
    IndianRupee, Building, Clock, ArrowLeft, Check, Calendar, Wallet, History,
    Loader2, UserPlus
} from 'lucide-react';
import { toast } from 'sonner';
import { format } from 'date-fns';
import { authService } from '@/lib/services/auth.service';
import OPBillReceiptModal, { BillReceiptItem } from '@/app/components/op/OPBillReceiptModal';
import IPBillReportModal, { IPBillReportLine } from '@/app/components/billing/IPBillReportModal';

interface BilledTestItem {
    id: string;
    testName: string;
    category?: string;
    billSection?: IPBillReportLine['section'];
    subLabel?: string;
    daysQty?: number;
    rate?: number;
    remarks?: string;
    cost: number;
    isDoctorPrescribed?: boolean;
    isEditableAmount?: boolean;
    isAlreadyPaid?: boolean;
    orderId?: string;
    subItems?: Array<{
        id?: string;
        doctorName: string;
        specialization?: string;
        visitDate?: string;
        visitTime?: string;
        dayNumber?: number;
        fee: number;
    }>;
    doctorSummary?: Array<{
        doctorName: string;
        specialization?: string;
        visitsCount: number;
        feePerVisit: number;
        totalFee: number;
    }>;
}

interface PaymentSplitLine {
    id: string;
    paymentMode: 'Cash' | 'UPI' | 'Card' | 'Credit' | 'Insurance' | 'Net Banking' | 'Cheque';
    amount: string;
    transactionId?: string;
}

interface QueuePatient {
    id: string;
    orderId?: string;
    orderIds?: string[];
    opVisitId?: string;
    admissionId?: string;
    patientId: string;
    patientName: string;
    opNumber: string;
    mrdNumber: string;
    doctorName: string;
    itemsCount: number;
    totalCost: number;
    testNames?: string[];
    createdAt: string;
    type: 'OP' | 'IP';
    category?: string;
    status: string;
}

interface InvestigationBillingScreenProps {
    initialVisitId?: string;
    initialAdmissionId?: string;
    initialPatientId?: string;
    initialPatientType?: 'OP' | 'IP';
    lockPatientType?: boolean;
    initialSection?: 'ALL' | 'INVESTIGATION' | 'TREATMENT';
    isModal?: boolean;
    onClose?: () => void;
    onSuccess?: (billData: any) => void;
}

export default function InvestigationBillingScreen({
    initialVisitId,
    initialAdmissionId,
    initialPatientId,
    initialPatientType,
    lockPatientType = false,
    initialSection,
    isModal = false,
    onClose,
    onSuccess
}: InvestigationBillingScreenProps) {
    const [currentUser, setCurrentUser] = useState<any>(() => authService.getCurrentUser());

    // Queue list state
    const [queue, setQueue] = useState<QueuePatient[]>([]);
    const [loadingQueue, setLoadingQueue] = useState(false);
    const [queueSearch, setQueueSearch] = useState('');
    const [opQueueSearch, setOpQueueSearch] = useState('');
    const [ipQueueSearch, setIpQueueSearch] = useState('');
    const [queueTypeFilter, setQueueTypeFilter] = useState<'ALL' | 'OP' | 'IP'>(initialPatientType === 'IP' ? 'IP' : 'ALL');
    const [loadingPatient, setLoadingPatient] = useState(false);
    const [activeSelectingId, setActiveSelectingId] = useState<string | null>(null);

    // Selected Patient details
    const [selectedVisitId, setSelectedVisitId] = useState<string | null>(initialVisitId || null);
    const [selectedAdmissionId, setSelectedAdmissionId] = useState<string | null>(initialAdmissionId || null);
    const [selectedPatientId, setSelectedPatientId] = useState<string | null>(initialPatientId || null);
    const [selectedOrderId, setSelectedOrderId] = useState<string | null>(null);
    const [selectedOrderIds, setSelectedOrderIds] = useState<string[]>([]);
    const [selectedVisit, setSelectedVisit] = useState<any | null>(null);

    // Form fields
    const [patientType, setPatientType] = useState<'OP' | 'IP'>(initialPatientType || (initialAdmissionId ? 'IP' : 'OP'));
    const [section, setSection] = useState<'ALL' | 'INVESTIGATION' | 'TREATMENT'>(initialSection || 'ALL');
    const [billNo, setBillNo] = useState<string>('');
    const [billDate, setBillDate] = useState<string>(format(new Date(), 'dd-MM-yyyy'));
    const [billTime, setBillTime] = useState<string>(format(new Date(), 'HH:mm'));
    const lastCalcEndRef = useRef<string>('');
    const [patientName, setPatientName] = useState<string>('');
    const [mrdNo, setMrdNo] = useState<string>('');
    const [opIpNo, setOpIpNo] = useState<string>('');
    const [place, setPlace] = useState<string>('');
    const [ageSex, setAgeSex] = useState<string>('');
    const [referredDr, setReferredDr] = useState<string>('');

    // Items list (The doctor prescribed tests)
    const [items, setItems] = useState<BilledTestItem[]>([]);
    // Track tests removed/declined by the patient due to cost/preference
    const [removedItems, setRemovedItems] = useState<BilledTestItem[]>([]);

    // Discount calculations
    const [discountPercent, setDiscountPercent] = useState<number>(0);
    const [discountAmount, setDiscountAmount] = useState<number>(0);
    const [discountRemarks, setDiscountRemarks] = useState<string>('');

    // Payment Mode & Splits (Image 2 OP Registration style)
    const [paymentModeOption, setPaymentModeOption] = useState<'Single' | 'Multiple'>('Single');
    const [splits, setSplits] = useState<PaymentSplitLine[]>([
        { id: '1', paymentMode: 'Cash', amount: '', transactionId: '' },
        { id: '2', paymentMode: 'UPI', amount: '', transactionId: '' }
    ]);
    const [amountReceivedInput, setAmountReceivedInput] = useState<string>('');
    const [additionalNote, setAdditionalNote] = useState<string>('');

    // Quick add master tests & IP charges state
    const [masterCatalog, setMasterCatalog] = useState<any[]>([]);
    const [addTestSearch, setAddTestSearch] = useState('');
    const [showCatalogDropdown, setShowCatalogDropdown] = useState(false);
    const [ipCatalogFilter, setIpCatalogFilter] = useState<'ALL' | 'EQUIPMENTS' | 'NURSING CHARGE' | 'PROFESSIONAL CHARGES' | 'PROCEDURE CHARGES' | 'INVESTIGATIONS' | 'ROOM CHARGES' | 'Others'>('ALL');
    const [ipRoomRates, setIpRoomRates] = useState<{
        days: number;
        roomRatePerDay: number;
        nursingRatePerDay: number;
        bioMedicalRatePerDay: number;
        primaryDoctorRoomFee: number;
        doctorRoomFees: Record<string, number>;
    } | null>(null);

    // Non-queue / Walk-in patient search & quick registration state
    const [patientSearchResults, setPatientSearchResults] = useState<any[]>([]);
    const [showPatientDropdown, setShowPatientDropdown] = useState(false);
    const [isSearchingPatients, setIsSearchingPatients] = useState(false);
    const [showQuickWalkinForm, setShowQuickWalkinForm] = useState(false);
    const [isRegisteringWalkin, setIsRegisteringWalkin] = useState(false);
    const [walkinPhone, setWalkinPhone] = useState('');
    const [walkinAge, setWalkinAge] = useState('');
    const [walkinGender, setWalkinGender] = useState<'Male' | 'Female' | 'Other'>('Male');
    const patientSearchTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

    // Saving & OP Bill Receipt Modal state (Image 3)
    const [isSaving, setIsSaving] = useState(false);
    const [showReceiptModal, setShowReceiptModal] = useState(false);
    const [showIpBillReportModal, setShowIpBillReportModal] = useState(false);
    const [ipReportTitle, setIpReportTitle] = useState<'IN PATIENT BILL' | 'PRELIMINARY BILL'>('IN PATIENT BILL');
    const [ipAdmissionMeta, setIpAdmissionMeta] = useState<{
        ipNo?: string;
        wardType?: string;
        doa?: string;
        dod?: string;
    }>({});
    const [completedBillForReceipt, setCompletedBillForReceipt] = useState<{
        visit: any;
        billData: any;
    } | null>(null);

    // Billing / Reports Tab State
    const [activeScreenTab, setActiveScreenTab] = useState<'billing' | 'reports'>('billing');
    const [reportFromDate, setReportFromDate] = useState<string>(format(new Date(), 'yyyy-MM-dd'));
    const [reportToDate, setReportToDate] = useState<string>(format(new Date(), 'yyyy-MM-dd'));
    const [reportTypeFilter, setReportTypeFilter] = useState<'ALL' | 'OP' | 'IP'>(initialPatientType === 'IP' ? 'IP' : 'ALL');
    const [reportSearch, setReportSearch] = useState<string>('');
    const [reportBills, setReportBills] = useState<any[]>([]);
    const [loadingReports, setLoadingReports] = useState<boolean>(false);

    const fetchBillingReports = async (
        from = reportFromDate,
        to = reportToDate,
        pType = reportTypeFilter
    ) => {
        setLoadingReports(true);
        try {
            const params = new URLSearchParams({
                report: 'true',
                fromDate: from,
                toDate: to,
                patientType: pType,
            });
            const res = await fetch(`/api/billing/investigations?${params.toString()}`);
            const json = await res.json();
            if (json.success && Array.isArray(json.data)) {
                setReportBills(json.data);
            } else {
                setReportBills([]);
            }
        } catch (err) {
            console.error('Error loading billing reports:', err);
            toast.error('Failed to load billing report');
        } finally {
            setLoadingReports(false);
        }
    };

    useEffect(() => {
        if (activeScreenTab === 'reports') {
            fetchBillingReports(reportFromDate, reportToDate, reportTypeFilter);
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [activeScreenTab, reportFromDate, reportToDate, reportTypeFilter]);

    const filteredReportBills = useMemo(() => {
        const q = reportSearch.trim().toLowerCase();
        if (!q) return reportBills;
        return reportBills.filter((b) => {
            const pName = `${b.patient?.firstName || ''} ${b.patient?.lastName || ''}`.toLowerCase();
            const uhid = (b.patient?.patientId || '').toLowerCase();
            const billNoStr = (b.billNumber || '').toLowerCase();
            const dispNoStr = (b.displayBillNo || '').toLowerCase();
            const itemsMatch = (b.items || []).some((it: any) =>
                (it.description || '').toLowerCase().includes(q)
            );
            return pName.includes(q) || uhid.includes(q) || billNoStr.includes(q) || dispNoStr.includes(q) || itemsMatch;
        });
    }, [reportBills, reportSearch]);

    const reportStats = useMemo(() => {
        let totalTests = 0;
        let gross = 0;
        let discount = 0;
        let net = 0;
        for (const b of filteredReportBills) {
            totalTests += (b.items || []).length;
            gross += Number(b.subtotal || 0);
            discount += Number(b.discountAmount || 0);
            net += Number(b.netAmount || 0);
        }
        return {
            totalBills: filteredReportBills.length,
            totalTests,
            gross,
            discount,
            net,
        };
    }, [filteredReportBills]);

    // IP Advance Tracking & Action State (Directly above payment mode, no popup!)
    const [totalAdvancePaid, setTotalAdvancePaid] = useState<number>(0);
    const [advanceRequests, setAdvanceRequests] = useState<any[]>([]);
    const [showAdvanceHistoryModal, setShowAdvanceHistoryModal] = useState<boolean>(false);
    const [ipBillingAction, setIpBillingAction] = useState<'PRESCRIBED_TESTS' | 'ADVANCE' | 'SETTLEMENT'>(
        initialPatientType === 'IP' && lockPatientType ? 'SETTLEMENT' : 'PRESCRIBED_TESTS'
    );
    const [ipPrescribedItems, setIpPrescribedItems] = useState<BilledTestItem[]>([]);
    const [ipStayBreakdownItems, setIpStayBreakdownItems] = useState<BilledTestItem[]>([]);
    const [expandedBreakdownIds, setExpandedBreakdownIds] = useState<Set<string>>(new Set());
    const [totalStayCost, setTotalStayCost] = useState<number>(0);
    const [advanceDepositInput, setAdvanceDepositInput] = useState<string>('0');
    const [advanceDepositNote, setAdvanceDepositNote] = useState<string>('Interim Inpatient Advance Deposit');
    const [settlementSelectedIds, setSettlementSelectedIds] = useState<Set<string>>(new Set());

    // Recalculate IP stay room rent whenever Bill Date or Bill Time changes
    useEffect(() => {
        if (patientType !== 'IP' || !selectedAdmissionId) return;
        const key = `${selectedAdmissionId}|${billDate}|${billTime}`;
        if (lastCalcEndRef.current === key) return;
        const timer = setTimeout(() => {
            loadAdmissionData(selectedAdmissionId, undefined, billDate, billTime);
        }, 350);
        return () => clearTimeout(timer);
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [billDate, billTime, patientType, selectedAdmissionId]);

    // Fetch user
    useEffect(() => {
        fetch('/api/auth/me')
            .then(r => r.json())
            .then(d => { if (d.success && d.user) setCurrentUser(d.user); })
            .catch(() => { });
    }, []);

    // Load master diagnostics + treatments + IP charges (equipments, procedures, doctors, nursing/room/other heads)
    useEffect(() => {
        Promise.allSettled([
            fetch('/api/admin/diagnostics').then(r => r.json()),
            fetch('/api/admin/treatments').then(r => r.json()),
            fetch('/api/ip/bedside-equipment').then(r => r.json()),
            fetch('/api/ip/procedures').then(r => r.json()),
            fetch('/api/doctors/available').then(r => r.json())
        ]).then(([diagRes, txRes, equipRes, procRes, docRes]) => {
            const combined: any[] = [
                // Standard IP Fee & Billing Heads
                { id: 'ip-head-nurse', testName: 'NURSING CHARGE / NURSE FEE', category: 'Nursing Charge', billSection: 'NURSING CHARGE', code: 'IP-NURSE', price: 0, catalogType: 'IP_CHARGE' },
                { id: 'ip-head-doctor', testName: 'DOCTOR VISIT / CONSULTATION FEE', category: 'Professional Fee', billSection: 'PROFESSIONAL CHARGES', code: 'IP-DOC', price: 0, catalogType: 'IP_CHARGE' },
                { id: 'ip-head-room', testName: 'ROOM STAY CHARGE', category: 'Room Stay', billSection: 'ROOM CHARGES', code: 'IP-ROOM', price: 0, catalogType: 'IP_CHARGE' },
                { id: 'ip-head-proc', testName: 'PROCEDURE FEE', category: 'Procedure', billSection: 'PROCEDURE CHARGES', code: 'IP-PROC', price: 0, catalogType: 'IP_CHARGE' },
                { id: 'ip-head-equip', testName: 'MONITOR / EQUIPMENT CHARGE', category: 'Equipment', billSection: 'EQUIPMENTS', code: 'IP-EQUIP', price: 0, catalogType: 'IP_CHARGE' },
                { id: 'ip-head-adm', testName: 'ADMISSION CHARGES', category: 'Admission Fee', billSection: 'Others', code: 'IP-ADM', price: 250, catalogType: 'IP_CHARGE' },
                { id: 'ip-head-bio', testName: 'BIOMEDICAL CHARGES', category: 'Bio Medical', billSection: 'Others', code: 'IP-BIO', price: 0, catalogType: 'IP_CHARGE' },
                { id: 'ip-head-cons', testName: 'CONSUMABLES & SURGICAL ITEMS', category: 'Consumables', billSection: 'Others', code: 'IP-CONS', price: 0, catalogType: 'IP_CHARGE' },
                { id: 'ip-head-other', testName: 'OTHER / MISCELLANEOUS CHARGE', category: 'Other Charge', billSection: 'Others', code: 'IP-OTHER', price: 0, catalogType: 'IP_CHARGE' },
            ];

            if (equipRes.status === 'fulfilled' && equipRes.value?.success && Array.isArray(equipRes.value.rates)) {
                for (const eq of equipRes.value.rates) {
                    if (eq.isActive === false) continue;
                    combined.push({
                        id: `equip-cat-${eq.id}`,
                        testName: eq.itemName,
                        category: `Equipment (${eq.unit || 'Hour'})`,
                        billSection: 'EQUIPMENTS',
                        code: 'EQUIP',
                        price: Number(eq.hourlyRate || 0),
                        catalogType: 'IP_CHARGE'
                    });
                }
            }

            if (procRes.status === 'fulfilled' && procRes.value?.success && Array.isArray(procRes.value.rates)) {
                for (const pr of procRes.value.rates) {
                    if (pr.isActive === false) continue;
                    combined.push({
                        id: `proc-cat-${pr.id}`,
                        testName: pr.procedureName,
                        category: `IP Procedure (${pr.billingType || 'QTY'})`,
                        billSection: 'PROCEDURE CHARGES',
                        code: 'PROC',
                        price: Number(pr.rate || 0),
                        catalogType: 'IP_CHARGE'
                    });
                }
            }

            if (docRes.status === 'fulfilled' && docRes.value?.success && Array.isArray(docRes.value.data)) {
                for (const doc of docRes.value.data) {
                    const docName = `Doctor Fee - Dr. ${doc.firstName || ''} ${doc.lastName || ''}`.trim();
                    combined.push({
                        id: `doc-cat-${doc.id}`,
                        testName: docName,
                        category: doc.specialization || 'Professional Fee',
                        billSection: 'PROFESSIONAL CHARGES',
                        code: doc.employeeCode || 'DOC',
                        price: Number(doc.consultationFee || 0),
                        catalogType: 'IP_CHARGE'
                    });
                }
            }

            if (diagRes.status === 'fulfilled' && diagRes.value?.success && Array.isArray(diagRes.value.data)) {
                for (const d of diagRes.value.data) {
                    combined.push({
                        id: d.id,
                        testName: d.testName,
                        category: d.category || 'Investigation',
                        billSection: 'INVESTIGATIONS',
                        code: d.code || '',
                        price: Number(d.price || 0),
                        catalogType: 'INVESTIGATION'
                    });
                }
            }

            if (txRes.status === 'fulfilled' && txRes.value?.success && Array.isArray(txRes.value.data)) {
                for (const t of txRes.value.data) {
                    combined.push({
                        id: `tx-cat-${t.id}`,
                        testName: t.name,
                        category: t.category || 'Treatment',
                        billSection: 'PROCEDURE CHARGES',
                        code: '',
                        price: Number(t.defaultRate || 0),
                        catalogType: 'TREATMENT'
                    });
                }
            }

            setMasterCatalog(combined);
        }).catch(() => { });
    }, []);

    const getQueueApiUrl = () =>
        (lockPatientType && (initialPatientType === 'IP' || patientType === 'IP'))
            ? '/api/billing/investigations?includeAllActiveIP=true&billSeries=IP'
            : '/api/billing/investigations?billSeries=INV';

    // Load Queue of patients with investigations (or all active inpatients in pure IP Billing mode)
    const fetchQueue = async (silent?: boolean | unknown) => {
        const isSilent = silent === true;
        if (!isSilent) setLoadingQueue(true);
        try {
            const baseUrl = getQueueApiUrl();
            const sep = baseUrl.includes('?') ? '&' : '?';
            const res = await fetch(`${baseUrl}${sep}fresh=true`, { cache: 'no-store' });
            const data = await res.json();
            if (data.success && data.data?.queue) {
                setQueue(data.data.queue);
                if (data.data?.nextBillNo && !billNo) {
                    setBillNo(data.data.nextBillNo);
                }
            }
        } catch (e) {
            console.error('Error fetching queue:', e);
        } finally {
            if (!isSilent) setLoadingQueue(false);
        }
    };

    useEffect(() => {
        fetchQueue();
        const interval = setInterval(() => {
            if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return;
            fetchQueue(true);
        }, 5000);
        const onFocus = () => fetchQueue(true);
        const onVisibility = () => {
            if (document.visibilityState === 'visible') fetchQueue(true);
        };
        window.addEventListener('focus', onFocus);
        document.addEventListener('visibilitychange', onVisibility);
        return () => {
            clearInterval(interval);
            window.removeEventListener('focus', onFocus);
            document.removeEventListener('visibilitychange', onVisibility);
        };
    }, []);

    // Check URL parameters for ?type=IP or OP filter on mount
    useEffect(() => {
        if (initialPatientType) {
            setPatientType(initialPatientType);
            setQueueTypeFilter(initialPatientType === 'IP' ? 'IP' : 'ALL');
        } else if (typeof window !== 'undefined') {
            const params = new URLSearchParams(window.location.search);
            const typeParam = params.get('type')?.toUpperCase();
            if (typeParam === 'IP') {
                setPatientType('IP');
                setQueueTypeFilter('IP');
            } else if (typeParam === 'OP') {
                setPatientType('OP');
                setQueueTypeFilter('ALL');
            }
        }
    }, [initialPatientType]);

    useEffect(() => {
        if (initialSection) {
            setSection(initialSection);
        }
    }, [initialSection]);

    const buildBillEndIso = (dStr: string, tStr: string): string | null => {
        const cleanDate = (dStr || '').trim().replace(/\//g, '-');
        const dParts = cleanDate.split('-');
        if (dParts.length !== 3) return null;
        const [dd, mm, yyyy] = dParts.map(Number);
        if (!dd || !mm || !yyyy || yyyy < 2000) return null;
        const tParts = (tStr || '00:00').split(':').map(Number);
        const hh = !isNaN(tParts[0]) ? tParts[0] : 0;
        const min = !isNaN(tParts[1]) ? tParts[1] : 0;
        const dt = new Date(yyyy, mm - 1, dd, hh, min, 0);
        return isNaN(dt.getTime()) ? null : dt.toISOString();
    };

    // Load specific IP admission details, 7 clinical heads running breakdown & investigations
    const loadAdmissionData = async (aId: string, previewItem?: any, overrideBillDate?: string, overrideBillTime?: string) => {
        setLoadingPatient(true);
        setActiveSelectingId(aId);
        setSelectedAdmissionId(aId);
        setSelectedVisitId(null);
        setSelectedVisit(null);
        setPatientType('IP');
        setIpBillingAction(lockPatientType ? 'SETTLEMENT' : 'PRESCRIBED_TESTS');
        if (previewItem) {
            if (previewItem.patientId) setSelectedPatientId(previewItem.patientId);
            if (previewItem.patientName) setPatientName(previewItem.patientName);
            if (previewItem.opNumber) setOpIpNo(previewItem.opNumber);
            if (previewItem.mrdNumber) setMrdNo(previewItem.mrdNumber);
            if (previewItem.doctorName) setReferredDr(previewItem.doctorName);
            if (previewItem.testNames && previewItem.testNames.length > 0) {
                const fallbackCost = Math.round(Number(previewItem.totalCost || 0) / (previewItem.testNames.length || 1));
                setItems(previewItem.testNames.map((name: string, idx: number) => ({
                    id: `preview-${idx}`,
                    testName: name,
                    category: previewItem.category || 'Investigation',
                    remarks: 'Prescribed by Doctor',
                    cost: fallbackCost,
                    isDoctorPrescribed: true,
                    isEditableAmount: fallbackCost === 0 || String(previewItem.category || '').toLowerCase() === 'outsourced',
                    orderId: previewItem.orderId
                })));
            } else {
                setItems([]);
            }
        } else {
            setItems([]);
        }
        try {
            const effDate = overrideBillDate ?? billDate;
            const effTime = overrideBillTime ?? billTime;
            const billEndIso = buildBillEndIso(effDate, effTime);
            lastCalcEndRef.current = `${aId}|${effDate}|${effTime}`;
            const calcUrl = `/api/billing/ip/${aId}/calculate?refresh=true${billEndIso ? `&billEndAt=${encodeURIComponent(billEndIso)}` : ''}`;
            const [res, calcRes] = await Promise.all([
                fetch(`/api/billing/investigations?admissionId=${aId}&billSeries=${lockPatientType ? 'IP' : 'INV'}`),
                fetch(calcUrl).catch(() => null)
            ]);

            const json = await res.json();
            if (json.success && json.data) {
                const {
                    admission,
                    patient,
                    doctor,
                    orders,
                    treatmentItems,
                    nextBillNo,
                    totalAdvancePaid: apiAdvancePaid,
                    totalSettledAmount = 0,
                    alreadyBilledItemDescriptions = [],
                    advanceRequests: apiAdvanceRequests
                } = json.data;

                const isAlreadyBilled = (desc: string) => {
                    if (!desc || !Array.isArray(alreadyBilledItemDescriptions) || alreadyBilledItemDescriptions.length === 0) return false;
                    const lower = desc.trim().toLowerCase();
                    return alreadyBilledItemDescriptions.some((b: string) =>
                        lower.includes(b) || b.includes(lower) ||
                        (b.includes('room') && lower.includes('room')) ||
                        (b.includes('registration') && lower.includes('registration'))
                    );
                };

                let calcData: any = null;
                if (calcRes && calcRes.ok) {
                    try {
                        const cJson = await calcRes.json();
                        if (cJson.success && cJson.data) {
                            calcData = cJson.data;
                        }
                    } catch { }
                }

                const paidAdvances: any[] = Array.isArray(apiAdvanceRequests) ? [...apiAdvanceRequests] : [];
                const totalAdv = paidAdvances.reduce((sum, r) => sum + Number(r.amount || 0), 0) || Number(apiAdvancePaid || 0);

                if (nextBillNo) setBillNo(nextBillNo);
                setSelectedAdmissionId(admission.id);
                setSelectedVisitId(null);
                setSelectedVisit(null);
                setSelectedPatientId(patient.id);
                setPatientType('IP');
                setTotalAdvancePaid(totalAdv);
                setAdvanceRequests(paidAdvances);
                setPatientName(`${patient.firstName} ${patient.lastName || ''}`.trim());
                setMrdNo(patient.patientId || 'N/A');
                setOpIpNo(admission.admissionNumber || (admission.bedNumber ? `Bed ${admission.bedNumber}` : `IP-${admission.id.slice(-4)}`));
                setPlace(patient.city || patient.district || patient.address || '');
                const fmtDate = (d: any) => {
                    if (!d) return '';
                    try { return format(new Date(d), 'dd-MMM-yyyy'); } catch { return String(d); }
                };
                const wardLabel = calcData?.admission?.ward?.type || calcData?.admission?.ward?.name || admission?.ward?.wardType || admission?.ward?.wardName || 'WARD';
                setIpAdmissionMeta({
                    ipNo: admission.admissionNumber || admission.id.slice(-6).toUpperCase(),
                    wardType: wardLabel,
                    doa: fmtDate(admission.admissionDate),
                    dod: admission.dischargeDate ? fmtDate(admission.dischargeDate) : fmtDate(new Date()),
                });

                const ageStr = patient.dateOfBirth
                    ? `${Math.floor((new Date().getTime() - new Date(patient.dateOfBirth).getTime()) / (365.25 * 24 * 60 * 60 * 1000))} Y`
                    : (patient.age ? `${patient.age} Y` : '--');
                setAgeSex(`${ageStr} / ${patient.gender || 'M'}`);

                setReferredDr(doctor ? `Dr. ${doctor.firstName} ${doctor.lastName || ''}`.trim() : 'Hospital');

                const activeOrderIds: string[] = [];
                const prescribedList: BilledTestItem[] = [];
                const paidDiagnosticItems: BilledTestItem[] = [];
                const stayBreakdownList: BilledTestItem[] = [];

                // ── 1. Doctor-Prescribed Diagnostic Investigations (Unbilled + Already Paid in OP/Cashier) ──
                (orders || []).forEach((order: any) => {
                    const unbilled = (order.items || []).filter((i: any) => i.status !== 'CANCELLED' && i.status !== 'BILLED');
                    const billed = (order.items || []).filter((i: any) => i.status === 'BILLED');
                    if (unbilled.length > 0) {
                        if (!activeOrderIds.includes(order.id)) {
                            activeOrderIds.push(order.id);
                        }
                        unbilled.forEach((i: any) => {
                            const itemCost = Number(i.cost || 0);
                            const isOutsourcedOrZero = itemCost === 0 || String(i.scanType || '').toLowerCase() === 'outsourced';
                            prescribedList.push({
                                id: i.id,
                                testName: i.bodyPart || i.scanType || 'Diagnostic Investigation',
                                category: i.scanType || 'Investigation',
                                remarks: i.notes || order.notes || '',
                                cost: itemCost,
                                isDoctorPrescribed: true,
                                isEditableAmount: isOutsourcedOrZero,
                                orderId: order.id
                            });
                        });
                    }
                    if (billed.length > 0) {
                        billed.forEach((i: any) => {
                            paidDiagnosticItems.push({
                                id: `paid-${i.id}`,
                                testName: i.bodyPart || i.scanType || 'Diagnostic Investigation',
                                category: i.scanType || 'Investigation',
                                remarks: 'Already Paid in OP / Investigation Billing',
                                cost: Number(i.cost || 0),
                                isDoctorPrescribed: true,
                                isAlreadyPaid: true,
                                orderId: order.id
                            });
                        });
                    }
                });

                // ── 2. Doctor-Advised Clinical Treatments & Procedures ──
                if (Array.isArray(treatmentItems) && treatmentItems.length > 0) {
                    treatmentItems.forEach((t: any) => {
                        prescribedList.push({
                            id: t.id,
                            testName: t.bodyPart || t.treatmentName || 'Clinical Treatment / Procedure',
                            category: 'Treatment',
                            remarks: t.notes || '',
                            cost: Number(t.cost || 0),
                            isDoctorPrescribed: true,
                            orderId: t.paymentRequestId || t.id
                        });
                        if (t.paymentRequestId && !activeOrderIds.includes(t.paymentRequestId)) {
                            activeOrderIds.push(t.paymentRequestId);
                        }
                    });
                }

                // Save room-based rates (days, room, nursing, biomedical, doctor fees) for auto-calculation when adding charges
                if (calcData?.admission?.roomRates) {
                    setIpRoomRates(calcData.admission.roomRates);
                } else {
                    setIpRoomRates(null);
                }

                // ── 3. Populate 7 Clinical Heads from IP Stay Live Calculation (Excluding already settled heads) ──
                if (calcData && calcData.breakdown) {
                    const bd = calcData.breakdown;

                    const billEndDateObj = effDate ? (() => {
                        const p = effDate.replace(/\//g, '-').split('-').map(Number);
                        return p.length === 3 && p[2] > 2000 ? new Date(p[2], p[1] - 1, p[0]) : new Date();
                    })() : new Date();
                    const stayRange = `${fmtDate(admission.admissionDate)} to ${admission.dischargeDate ? fmtDate(admission.dischargeDate) : fmtDate(billEndDateObj)}`;

                    // Head 1: Room Stay Allowance (ROOM CHARGES)
                    if (bd.roomCharges && Number(bd.roomCharges.amount) > 0 && !isAlreadyBilled(bd.roomCharges.description || 'room charges')) {
                        const qty = Number(bd.roomCharges.quantity || calcData.admission?.days || 1);
                        const rate = Number(bd.roomCharges.unitPrice || (qty > 0 ? Number(bd.roomCharges.amount) / qty : bd.roomCharges.amount));
                        stayBreakdownList.push({
                            id: `head-room-${aId}`,
                            testName: `Room Charge1: ${stayRange}`,
                            subLabel: wardLabel.toUpperCase(),
                            category: 'Room Stay',
                            billSection: 'ROOM CHARGES',
                            daysQty: qty,
                            rate,
                            cost: Number(bd.roomCharges.amount),
                            remarks: `${qty} Days @ ₹${rate.toFixed(2)}`,
                            isDoctorPrescribed: false
                        });
                    }

                    // Head 2: Professional Charges (Doctor Visits split per doctor)
                    if (
                        bd.consultantVisits &&
                        (Number(bd.consultantVisits.amount) > 0 || (Array.isArray(bd.consultantVisits.items) && bd.consultantVisits.items.length > 0)) &&
                        !isAlreadyBilled('doctor fee') &&
                        !isAlreadyBilled(bd.consultantVisits.description || 'consultant')
                    ) {
                        const docSummary = Array.isArray(bd.consultantVisits.doctorSummary) ? bd.consultantVisits.doctorSummary : [];
                        if (docSummary.length > 0) {
                            docSummary.forEach((ds: any, dIdx: number) => {
                                const visits = Number(ds.visitsCount || 1);
                                const total = Number(ds.totalFee || 0);
                                const perVisit = Number(ds.feePerVisit || (visits > 0 ? total / visits : total));
                                stayBreakdownList.push({
                                    id: `head-doc-${aId}-${dIdx}`,
                                    testName: `${ds.doctorName || 'Consultant'}`,
                                    subLabel: wardLabel.toUpperCase(),
                                    category: 'Consultation',
                                    billSection: 'PROFESSIONAL CHARGES',
                                    daysQty: visits,
                                    rate: perVisit,
                                    cost: total,
                                    remarks: `${visits} Visit(s)`,
                                    isDoctorPrescribed: false
                                });
                            });
                        } else {
                            const visitItems = Array.isArray(bd.consultantVisits.items) ? bd.consultantVisits.items : [];
                            const qty = visitItems.length || Number(bd.consultantVisits.quantity || 1);
                            const amt = Number(bd.consultantVisits.amount || 0);
                            stayBreakdownList.push({
                                id: `head-visits-${aId}`,
                                testName: 'Doctor Visiting Charges',
                                subLabel: wardLabel.toUpperCase(),
                                category: 'Consultation',
                                billSection: 'PROFESSIONAL CHARGES',
                                daysQty: qty,
                                rate: qty > 0 ? amt / qty : amt,
                                cost: amt,
                                remarks: `${qty} Consultant Visit(s)`,
                                isDoctorPrescribed: false,
                                subItems: visitItems,
                                doctorSummary: docSummary
                            });
                        }
                    }

                    // Head 3: Nursing Charge
                    if (bd.nursingCharges && Number(bd.nursingCharges.amount) > 0 && !isAlreadyBilled(bd.nursingCharges.description || 'nursing')) {
                        const qty = Number(bd.nursingCharges.quantity || calcData.admission?.days || 1);
                        const rate = Number(bd.nursingCharges.unitPrice || (qty > 0 ? Number(bd.nursingCharges.amount) / qty : bd.nursingCharges.amount));
                        stayBreakdownList.push({
                            id: `head-nursing-${aId}`,
                            testName: `Nursing Charge1: ${stayRange}`,
                            subLabel: wardLabel.toUpperCase(),
                            category: 'Nursing',
                            billSection: 'NURSING CHARGE',
                            daysQty: qty,
                            rate,
                            cost: Number(bd.nursingCharges.amount),
                            remarks: `${qty} Days @ ₹${rate.toFixed(2)}`,
                            isDoctorPrescribed: false
                        });
                    }

                    // Head 4: Equipments (Bedside Equipment Usage split per item)
                    if (bd.bedsideEquipment && Number(bd.bedsideEquipment.amount) > 0 && !isAlreadyBilled('bedside equipment')) {
                        const eqItems = Array.isArray(bd.bedsideEquipment.itemSummary) ? bd.bedsideEquipment.itemSummary : [];
                        if (eqItems.length > 0) {
                            eqItems.forEach((s: any, eIdx: number) => {
                                const hrs = Number(s.totalHours || 1);
                                const total = Number(s.totalAmount || 0);
                                const rate = Number(s.hourlyRate || (hrs > 0 ? total / hrs : total));
                                stayBreakdownList.push({
                                    id: `head-equip-${aId}-${eIdx}`,
                                    testName: s.itemName || 'Equipment Charges',
                                    subLabel: 'AS PER ACTIVITY CARD',
                                    category: 'Equipment',
                                    billSection: 'EQUIPMENTS',
                                    daysQty: hrs,
                                    rate,
                                    cost: total,
                                    remarks: `${hrs.toFixed(1)} hrs`,
                                    isDoctorPrescribed: false
                                });
                            });
                        } else {
                            const hrs = Number(bd.bedsideEquipment.quantity || 1);
                            const amt = Number(bd.bedsideEquipment.amount);
                            stayBreakdownList.push({
                                id: `head-equip-${aId}`,
                                testName: 'Bedside Equipment Usage (Hourly)',
                                category: 'Equipment',
                                billSection: 'EQUIPMENTS',
                                daysQty: hrs,
                                rate: hrs > 0 ? amt / hrs : amt,
                                cost: amt,
                                remarks: `${hrs.toFixed(1)} hrs`,
                                isDoctorPrescribed: false
                            });
                        }
                    }

                    // Head 5: Procedure Charges (IP Procedures split per item + Standard Procedures)
                    if (bd.ipProcedures && Number(bd.ipProcedures.amount) > 0 && !isAlreadyBilled('ip procedures')) {
                        const pItems = Array.isArray(bd.ipProcedures.itemSummary) ? bd.ipProcedures.itemSummary : [];
                        if (pItems.length > 0) {
                            pItems.forEach((s: any, pIdx: number) => {
                                const qty = s.billingType === 'HOURLY' ? Number(s.totalHours || 1) : Number(s.totalQty || 1);
                                const total = Number(s.totalAmount || 0);
                                const rate = qty > 0 ? total / qty : total;
                                stayBreakdownList.push({
                                    id: `head-ip-proc-${aId}-${pIdx}`,
                                    testName: s.procedureName || 'Procedure Charges',
                                    category: 'Procedures',
                                    billSection: 'PROCEDURE CHARGES',
                                    daysQty: qty,
                                    rate,
                                    cost: total,
                                    remarks: s.billingType === 'HOURLY' ? `${qty.toFixed(1)} hrs` : `${qty} Qty`,
                                    isDoctorPrescribed: false
                                });
                            });
                        } else {
                            const qty = Number(bd.ipProcedures.quantity || 1);
                            const amt = Number(bd.ipProcedures.amount);
                            stayBreakdownList.push({
                                id: `head-ip-proc-${aId}`,
                                testName: 'IP Procedures (Qty / Hourly)',
                                category: 'Procedures',
                                billSection: 'PROCEDURE CHARGES',
                                daysQty: qty,
                                rate: qty > 0 ? amt / qty : amt,
                                cost: amt,
                                remarks: `${qty} log(s)`,
                                isDoctorPrescribed: false
                            });
                        }
                    }

                    if (bd.procedures && Number(bd.procedures.amount) > 0 && !isAlreadyBilled(bd.procedures.description || 'procedures')) {
                        const hasProcsInPrescribed = prescribedList.some(p => p.category === 'Treatment' || p.category === 'Procedure');
                        if (!hasProcsInPrescribed) {
                            const qty = Number(bd.procedures.quantity || 1);
                            const amt = Number(bd.procedures.amount);
                            stayBreakdownList.push({
                                id: `head-proc-${aId}`,
                                testName: bd.procedures.description || 'PROCEDURE CHARGES',
                                category: 'Procedure',
                                billSection: 'PROCEDURE CHARGES',
                                daysQty: qty,
                                rate: qty > 0 ? amt / qty : amt,
                                cost: amt,
                                remarks: qty ? `${qty} procedure(s)` : '',
                                isDoctorPrescribed: false
                            });
                        }
                    }

                    // Head 6: Investigations (Prescribed, Queued & Already-Paid Diagnostic Tests)
                    prescribedList.forEach(p => {
                        const sec: IPBillReportLine['section'] =
                            (p.category === 'Treatment' || p.category === 'Procedure') ? 'PROCEDURE CHARGES' : 'INVESTIGATIONS';
                        stayBreakdownList.push({
                            ...p,
                            billSection: sec,
                            daysQty: p.daysQty || 1,
                            rate: p.rate ?? p.cost,
                        });
                    });
                    paidDiagnosticItems.forEach(p => {
                        stayBreakdownList.push({
                            ...p,
                            billSection: (p.category === 'Treatment' || p.category === 'Procedure') ? 'PROCEDURE CHARGES' : 'INVESTIGATIONS',
                            daysQty: p.daysQty || 1,
                            rate: p.rate ?? p.cost,
                        });
                    });

                    // Head 7: Others (Admission Fee, Biomedical, Consumables, Missing Items)
                    if (bd.registrationFee && Number(bd.registrationFee.amount) > 0 && !isAlreadyBilled(bd.registrationFee.description || 'registration')) {
                        stayBreakdownList.push({
                            id: `head-reg-${aId}`,
                            testName: 'ADMISSION CHARGES',
                            category: 'Admission Fee',
                            billSection: 'Others',
                            daysQty: 1,
                            rate: Number(bd.registrationFee.amount),
                            cost: Number(bd.registrationFee.amount),
                            remarks: 'Standard Tariff',
                            isDoctorPrescribed: false
                        });
                    }

                    if (bd.bioMedicalCharges && Number(bd.bioMedicalCharges.amount) > 0 && !isAlreadyBilled(bd.bioMedicalCharges.description || 'bio medical')) {
                        const qty = Number(bd.bioMedicalCharges.quantity || calcData.admission?.days || 1);
                        const rate = Number(bd.bioMedicalCharges.unitPrice || (qty > 0 ? Number(bd.bioMedicalCharges.amount) / qty : bd.bioMedicalCharges.amount));
                        stayBreakdownList.push({
                            id: `head-biomedical-${aId}`,
                            testName: 'BIOMEDICAL CHARGES',
                            category: 'Bio Medical',
                            billSection: 'Others',
                            daysQty: qty,
                            rate,
                            cost: Number(bd.bioMedicalCharges.amount),
                            remarks: `${qty} Days @ ₹${rate.toFixed(2)}`,
                            isDoctorPrescribed: false
                        });
                    }

                    if (bd.consumables && Number(bd.consumables.amount) > 0 && !isAlreadyBilled(bd.consumables.description || 'consumables')) {
                        const qty = Number(bd.consumables.quantity || 1);
                        const amt = Number(bd.consumables.amount);
                        stayBreakdownList.push({
                            id: `head-cons-${aId}`,
                            testName: bd.consumables.description || 'Consumables & Surgical Items',
                            category: 'Consumables',
                            billSection: 'Others',
                            daysQty: qty,
                            rate: qty > 0 ? amt / qty : amt,
                            cost: amt,
                            remarks: qty ? `${qty} item(s)` : '',
                            isDoctorPrescribed: false
                        });
                    }

                    if (bd.missingItems && Number(bd.missingItems.amount) > 0 && !isAlreadyBilled(bd.missingItems.description || 'missing')) {
                        stayBreakdownList.push({
                            id: `head-missing-${aId}`,
                            testName: bd.missingItems.description || 'Missing/Damaged Items Charges',
                            category: 'Damaged / Missing',
                            billSection: 'Others',
                            daysQty: 1,
                            rate: Number(bd.missingItems.amount),
                            cost: Number(bd.missingItems.amount),
                            remarks: '',
                            isDoctorPrescribed: false
                        });
                    }
                } else {
                    prescribedList.forEach(p => {
                        stayBreakdownList.push({
                            ...p,
                            billSection: (p.category === 'Treatment' || p.category === 'Procedure') ? 'PROCEDURE CHARGES' : 'INVESTIGATIONS',
                            daysQty: p.daysQty || 1,
                            rate: p.rate ?? p.cost,
                        });
                    });
                    paidDiagnosticItems.forEach(p => {
                        stayBreakdownList.push({
                            ...p,
                            billSection: (p.category === 'Treatment' || p.category === 'Procedure') ? 'PROCEDURE CHARGES' : 'INVESTIGATIONS',
                            daysQty: p.daysQty || 1,
                            rate: p.rate ?? p.cost,
                        });
                    });
                }

                // Calculate total running stay cost (excluding already-paid OP/Cashier investigations)
                const calcStayTotal = stayBreakdownList
                    .filter(it => !it.isAlreadyPaid)
                    .reduce((s, it) => s + (Number(it.cost) || 0), 0);
                const remBal = Math.max(0, calcStayTotal - totalAdv);

                setTotalStayCost(calcStayTotal);
                setIpPrescribedItems(prescribedList);
                setIpStayBreakdownItems(stayBreakdownList);
                setSettlementSelectedIds(new Set(stayBreakdownList.filter(it => !it.isAlreadyPaid).map(it => it.id)));
                setSelectedOrderId(activeOrderIds[0] || null);
                setSelectedOrderIds(activeOrderIds);
                setRemovedItems([]);

                // TALLY LOGIC: In pure IP Billing (lockPatientType) or when no prescribed orders exist, default to Full Stay Settlement
                if (!lockPatientType && prescribedList.length > 0) {
                    setIpBillingAction('PRESCRIBED_TESTS');
                    setItems(prescribedList);
                    const prescTotal = prescribedList.reduce((s, it) => s + (Number(it.cost) || 0), 0);
                    const advCover = Math.max(0, totalAdv - calcStayTotal);
                    const toCollect = totalAdv > 0 ? Math.max(0, prescTotal - (advCover > 0 ? advCover : totalAdv)) : prescTotal;
                    setAmountReceivedInput(toCollect.toFixed(2));
                    setSplits([{ id: '1', paymentMode: 'Cash', amount: toCollect.toFixed(2), transactionId: toCollect === 0 ? 'IP-ADVANCE-ADJUSTMENT' : '' }]);
                } else {
                    setIpBillingAction('SETTLEMENT');
                    setItems(stayBreakdownList);
                    setAmountReceivedInput(remBal.toFixed(2));
                    setSplits([{ id: '1', paymentMode: 'Cash', amount: remBal.toFixed(2), transactionId: remBal === 0 && totalAdv > 0 ? 'IP-ADVANCE-ADJUSTMENT' : '' }]);
                }
            }
        } catch (e) {
            console.error('Error loading admission investigations:', e);
            toast.error('Failed to load admission billing details');
        } finally {
            setLoadingPatient(false);
            setActiveSelectingId(null);
        }
    };

    // Load specific patient visit details
    const loadVisitData = async (vId: string, previewItem?: any) => {
        setLoadingPatient(true);
        setActiveSelectingId(vId);
        setSelectedVisitId(vId);
        setSelectedAdmissionId(null);
        setPatientType('OP');
        if (previewItem) {
            if (previewItem.patientId) setSelectedPatientId(previewItem.patientId);
            if (previewItem.patientName) setPatientName(previewItem.patientName);
            if (previewItem.opNumber) setOpIpNo(previewItem.opNumber);
            if (previewItem.mrdNumber) setMrdNo(previewItem.mrdNumber);
            if (previewItem.doctorName) setReferredDr(previewItem.doctorName);
            if (previewItem.testNames && previewItem.testNames.length > 0) {
                const fallbackCost = Math.round(Number(previewItem.totalCost || 0) / (previewItem.testNames.length || 1));
                setItems(previewItem.testNames.map((name: string, idx: number) => ({
                    id: `preview-${idx}`,
                    testName: name,
                    category: previewItem.category || 'Investigation',
                    remarks: 'Prescribed by Doctor',
                    cost: fallbackCost,
                    isDoctorPrescribed: true,
                    isEditableAmount: fallbackCost === 0 || String(previewItem.category || '').toLowerCase() === 'outsourced',
                    orderId: previewItem.orderId
                })));
            } else {
                setItems([]);
            }
        } else {
            setItems([]);
        }
        try {
            const res = await fetch(`/api/billing/investigations?visitId=${vId}`);
            const json = await res.json();
            if (json.success && json.data) {
                const { visit, patient, doctor, orders, nextBillNo } = json.data;
                if (nextBillNo) setBillNo(nextBillNo);
                setSelectedVisit(visit);
                setSelectedVisitId(visit.id);
                setSelectedPatientId(patient.id);
                setPatientName(`${patient.firstName} ${patient.lastName || ''}`.trim());
                setMrdNo(patient.patientId || 'N/A');
                setOpIpNo(visit.tokenNumber ? `T-${visit.tokenNumber}` : (patient.patientId || ''));
                setPlace(patient.city || patient.district || patient.address || '');

                // Age & Sex calculation
                const ageStr = patient.dateOfBirth
                    ? `${Math.floor((new Date().getTime() - new Date(patient.dateOfBirth).getTime()) / (365.25 * 24 * 60 * 60 * 1000))} Y`
                    : (patient.age ? `${patient.age} Y` : '--');
                setAgeSex(`${ageStr} / ${patient.gender || 'M'}`);

                setReferredDr(doctor ? `Dr. ${doctor.firstName} ${doctor.lastName || ''}`.trim() : 'Hospital');

                // Load all ordered items cumulatively from doctor's pending diagnostic orders only
                const activeOrders = (orders || []).filter((o: any) =>
                    !['CANCELLED', 'BILLED'].includes(o.status) || (o.items || []).some((i: any) => i.status !== 'CANCELLED' && i.status !== 'BILLED')
                );

                const activeOrderIds: string[] = [];
                const loadedItems: BilledTestItem[] = [];

                activeOrders.forEach((order: any) => {
                    if (!activeOrderIds.includes(order.id)) {
                        activeOrderIds.push(order.id);
                    }
                    (order.items || [])
                        .filter((i: any) => i.status !== 'CANCELLED' && i.status !== 'BILLED')
                        .forEach((i: any) => {
                            const opItemCost = Number(i.cost || 0);
                            loadedItems.push({
                                id: i.id,
                                testName: i.bodyPart || i.scanType,
                                category: i.scanType || 'Investigation',
                                remarks: i.notes || order.notes || '',
                                cost: opItemCost,
                                isDoctorPrescribed: true,
                                isEditableAmount: opItemCost === 0 || String(i.scanType || '').toLowerCase() === 'outsourced',
                                orderId: order.id
                            });
                        });
                });

                // Also load treatment items if present (from Doctor's Advised Treatments)
                if (Array.isArray(json.data.treatmentItems) && json.data.treatmentItems.length > 0) {
                    json.data.treatmentItems.forEach((t: any) => {
                        loadedItems.push({
                            id: t.id,
                            testName: t.bodyPart || t.treatmentName || 'Treatment Procedure',
                            category: 'Treatment',
                            remarks: t.notes || '',
                            cost: Number(t.cost || 0),
                            isDoctorPrescribed: true,
                            orderId: t.paymentRequestId || t.id
                        });
                        if (t.paymentRequestId && !activeOrderIds.includes(t.paymentRequestId)) {
                            activeOrderIds.push(t.paymentRequestId);
                        }
                    });
                }

                setSelectedOrderId(activeOrderIds[0] || null);
                setSelectedOrderIds(activeOrderIds);
                setItems(loadedItems);
                setRemovedItems([]);
            }
        } catch (e) {
            console.error('Error loading visit investigations:', e);
            toast.error('Failed to load patient investigation details');
        } finally {
            setLoadingPatient(false);
            setActiveSelectingId(null);
        }
    };

    // Auto-load if initialVisitId or initialAdmissionId passed
    useEffect(() => {
        if (initialVisitId) {
            loadVisitData(initialVisitId);
        } else if (initialAdmissionId) {
            loadAdmissionData(initialAdmissionId);
        }
    }, [initialVisitId, initialAdmissionId]);

    // Live Math Calculations
    const grossAmount = useMemo(() => {
        if (patientType === 'IP' && ipBillingAction === 'SETTLEMENT') {
            return items
                .filter(item => !item.isAlreadyPaid && settlementSelectedIds.has(item.id))
                .reduce((sum, item) => sum + (Number(item.cost) || 0), 0);
        }
        return items.filter(item => !item.isAlreadyPaid).reduce((sum, item) => sum + (Number(item.cost) || 0), 0);
    }, [items, patientType, ipBillingAction, settlementSelectedIds]);

    const calculatedDiscountAmount = useMemo(() => {
        if (discountPercent > 0) {
            return (grossAmount * discountPercent) / 100;
        }
        return discountAmount;
    }, [grossAmount, discountPercent, discountAmount]);

    const netAmount = useMemo(() => {
        return Math.max(0, grossAmount - calculatedDiscountAmount);
    }, [grossAmount, calculatedDiscountAmount]);

    // Inpatient Advance Auto-Adjust & Refund Calculations (Real-Time Hospital Wallet Flow)
    const { advanceAdjusted, effectiveReceivable, refundAmount } = useMemo(() => {
        if (patientType !== 'IP') {
            return { advanceAdjusted: 0, effectiveReceivable: netAmount, refundAmount: 0 };
        }

        if (ipBillingAction === 'ADVANCE') {
            const advIn = Number(advanceDepositInput) || 0;
            return { advanceAdjusted: 0, effectiveReceivable: advIn, refundAmount: 0 };
        }

        if (ipBillingAction === 'PRESCRIBED_TESTS') {
            // Intermediate Tests / Meds (In-Between Stay):
            // Auto-deduct from patient's advance wallet balance up to netAmount
            const adjusted = Math.min(netAmount, totalAdvancePaid);
            const receivable = Math.max(0, netAmount - adjusted);
            return { advanceAdjusted: adjusted, effectiveReceivable: receivable, refundAmount: 0 };
        }

        // SETTLEMENT (Discharge / Final Settlement):
        if (netAmount >= totalAdvancePaid) {
            // Case A: Bill >= Advance (Collect remaining balance from patient)
            const adjusted = totalAdvancePaid;
            const receivable = netAmount - totalAdvancePaid;
            return { advanceAdjusted: adjusted, effectiveReceivable: receivable, refundAmount: 0 };
        } else {
            // Case B: Bill < Advance (Excess Advance - Return / Refund to patient)
            const adjusted = netAmount;
            const refund = totalAdvancePaid - netAmount;
            return { advanceAdjusted: adjusted, effectiveReceivable: 0, refundAmount: refund };
        }
    }, [patientType, ipBillingAction, advanceDepositInput, netAmount, totalAdvancePaid]);

    // Keep payment splits and amount received synced with effectiveReceivable or refundAmount
    useEffect(() => {
        if (refundAmount > 0) {
            setAmountReceivedInput(refundAmount.toFixed(2));
            setSplits([
                { id: '1', paymentMode: 'Cash', amount: refundAmount.toFixed(2), transactionId: 'REFUND-TO-PATIENT' }
            ]);
        } else if (paymentModeOption === 'Single') {
            setAmountReceivedInput(effectiveReceivable > 0 ? effectiveReceivable.toFixed(2) : '0.00');
            setSplits(prev => [
                { id: '1', paymentMode: prev[0]?.paymentMode || 'Cash', amount: effectiveReceivable > 0 ? effectiveReceivable.toFixed(2) : '0.00', transactionId: prev[0]?.transactionId || '' }
            ]);
        }
    }, [effectiveReceivable, refundAmount, paymentModeOption]);

    // Handle switching between Single and Multiple
    const handlePaymentModeOptionChange = (option: 'Single' | 'Multiple') => {
        setPaymentModeOption(option);
        if (option === 'Single') {
            setSplits([
                { id: '1', paymentMode: splits[0]?.paymentMode || 'Cash', amount: effectiveReceivable.toFixed(2), transactionId: splits[0]?.transactionId || '' }
            ]);
            setAmountReceivedInput(effectiveReceivable.toFixed(2));
        } else {
            // Multiple mode: initialize 2 lines (Cash + UPI)
            const half = Math.round((effectiveReceivable / 2) * 100) / 100;
            const otherHalf = Math.round((effectiveReceivable - half) * 100) / 100;
            setSplits([
                { id: '1', paymentMode: 'Cash', amount: half.toFixed(2), transactionId: '' },
                { id: '2', paymentMode: 'UPI', amount: otherHalf.toFixed(2), transactionId: '' }
            ]);
            setAmountReceivedInput(effectiveReceivable.toFixed(2));
        }
    };

    // Total of splits in Multiple mode
    const splitSum = useMemo(() => {
        return splits.reduce((acc, s) => acc + (Number(s.amount) || 0), 0);
    }, [splits]);

    // Update specific split
    const updateSplit = (index: number, field: keyof PaymentSplitLine, value: string) => {
        if (
            field === 'paymentMode' &&
            (value === 'Credit' || value === 'Insurance') &&
            selectedAdmissionId &&
            patientType === 'OP'
        ) {
            toast.info('Credit / Insurance patients are billed under IP. Switching Patient Type to IP.');
            setPatientType('IP');
            setIpBillingAction('PRESCRIBED_TESTS');
        }
        setSplits(prev => {
            const next = [...prev];
            const updated = { ...next[index], [field]: value };
            if (field === 'paymentMode' && value === 'Cash') {
                updated.transactionId = '';
            }
            next[index] = updated;
            if (field === 'amount') {
                const total = next.reduce((sum, s) => sum + (Number(s.amount) || 0), 0);
                setAmountReceivedInput(total.toFixed(2));
            }
            return next;
        });
    };

    // Add another split line
    const addAnotherSplit = () => {
        setSplits(prev => [
            ...prev,
            { id: String(Date.now()), paymentMode: 'UPI', amount: '0.00', transactionId: '' }
        ]);
    };

    // Remove a split line
    const removeSplitLine = (index: number) => {
        if (splits.length <= 1) return;
        setSplits(prev => {
            const next = prev.filter((_, i) => i !== index);
            const total = next.reduce((sum, s) => sum + (Number(s.amount) || 0), 0);
            setAmountReceivedInput(total.toFixed(2));
            return next;
        });
    };

    // Inline IP Advance & Billing Action Helpers (Directly above Payment Mode, no popup!)
    const handleAdvanceAmountChange = (newVal: string) => {
        setAdvanceDepositInput(newVal);
        const valNum = Number(newVal) || 0;
        if (patientType === 'IP' && ipBillingAction === 'ADVANCE') {
            const advItem: BilledTestItem = {
                id: `adv-${Date.now()}`,
                testName: `Inpatient Advance Deposit (₹${valNum.toLocaleString('en-IN')})`,
                category: 'Interim Advance',
                remarks: advanceDepositNote || 'Counter advance receipt',
                cost: valNum,
                isDoctorPrescribed: false
            };
            setItems([advItem]);

            if (paymentModeOption === 'Single') {
                setAmountReceivedInput(valNum.toFixed(2));
                setSplits(prev => [
                    { id: '1', paymentMode: prev[0]?.paymentMode || 'Cash', amount: valNum.toFixed(2), transactionId: prev[0]?.transactionId || '' }
                ]);
            } else {
                const half = Math.round((valNum / 2) * 100) / 100;
                const otherHalf = Math.round((valNum - half) * 100) / 100;
                setSplits([
                    { id: '1', paymentMode: splits[0]?.paymentMode || 'Cash', amount: half.toFixed(2), transactionId: splits[0]?.transactionId || '' },
                    { id: '2', paymentMode: splits[1]?.paymentMode || 'UPI', amount: otherHalf.toFixed(2), transactionId: splits[1]?.transactionId || '' }
                ]);
                setAmountReceivedInput(valNum.toFixed(2));
            }
        }
    };

    const handleIpBillingActionChange = (action: 'PRESCRIBED_TESTS' | 'ADVANCE' | 'SETTLEMENT') => {
        setIpBillingAction(action);
        let targetAmt = 0;

        if (action === 'PRESCRIBED_TESTS') {
            setItems(ipPrescribedItems);
            const prescGross = ipPrescribedItems.reduce((s, it) => s + (Number(it.cost) || 0), 0);
            const autoAdj = Math.min(prescGross, totalAdvancePaid);
            targetAmt = Math.max(0, prescGross - autoAdj);
        } else if (action === 'ADVANCE') {
            const defAdvance = Number(advanceDepositInput) || 0;
            const advanceItem: BilledTestItem = {
                id: `adv-${Date.now()}`,
                testName: defAdvance > 0 ? `Inpatient Advance Deposit (₹${defAdvance.toLocaleString('en-IN')})` : `Inpatient Advance Deposit`,
                category: 'Interim Advance',
                remarks: advanceDepositNote || 'Counter advance receipt',
                cost: defAdvance,
                isDoctorPrescribed: false
            };
            setItems([advanceItem]);
            targetAmt = defAdvance;
        } else { // SETTLEMENT
            setItems(ipStayBreakdownItems);
            const allIds = new Set(ipStayBreakdownItems.map(it => it.id));
            setSettlementSelectedIds(allIds);
            const stayGross = ipStayBreakdownItems.reduce((s, it) => s + (Number(it.cost) || 0), 0);
            targetAmt = Math.max(0, stayGross - totalAdvancePaid);
        }

        if (paymentModeOption === 'Single') {
            setAmountReceivedInput(targetAmt.toFixed(2));
            setSplits(prev => [
                { id: '1', paymentMode: prev[0]?.paymentMode || 'Cash', amount: targetAmt.toFixed(2), transactionId: prev[0]?.transactionId || '' }
            ]);
        } else {
            const half = Math.round((targetAmt / 2) * 100) / 100;
            const otherHalf = Math.round((targetAmt - half) * 100) / 100;
            setSplits([
                { id: '1', paymentMode: splits[0]?.paymentMode || 'Cash', amount: half.toFixed(2), transactionId: splits[0]?.transactionId || '' },
                { id: '2', paymentMode: splits[1]?.paymentMode || 'UPI', amount: otherHalf.toFixed(2), transactionId: splits[1]?.transactionId || '' }
            ]);
            setAmountReceivedInput(targetAmt.toFixed(2));
        }
    };

    // Handle removing a test (only doctor-prescribed tests go to "Tests Removed by Patient")
    const handleRemoveTest = (indexToRemove: number) => {
        const itemToRemove = items[indexToRemove];
        if (!itemToRemove) return;
        if (itemToRemove.isDoctorPrescribed) {
            setRemovedItems(prev => [...prev, itemToRemove]);
        }
        setItems(prev => prev.filter((_, idx) => idx !== indexToRemove));
        toast.info(`Removed "${itemToRemove.testName}" from current bill`, {
            action: {
                label: 'Undo',
                onClick: () => {
                    setItems(prev => [...prev, itemToRemove]);
                    if (itemToRemove.isDoctorPrescribed) {
                        setRemovedItems(prev => prev.filter(i => i.id !== itemToRemove.id));
                    }
                }
            }
        });
    };

    // Restore a removed test
    const handleRestoreTest = (itemToRestore: BilledTestItem) => {
        setRemovedItems(prev => prev.filter(i => i.id !== itemToRestore.id));
        setItems(prev => [...prev, itemToRestore]);
        toast.success(`Restored "${itemToRestore.testName}" to bill`);
    };

    // Search registered patients (for walk-in / non-queue patients)
    const searchRegisteredPatients = async (query: string) => {
        setIsSearchingPatients(true);
        try {
            const url = query.trim()
                ? `/api/patients?search=${encodeURIComponent(query.trim())}&limit=15&skipCount=true`
                : `/api/patients?limit=15&skipCount=true`;
            const res = await fetch(url);
            const json = await res.json();
            if (json.success && Array.isArray(json.data)) {
                setPatientSearchResults(json.data);
            } else {
                setPatientSearchResults([]);
            }
        } catch {
            setPatientSearchResults([]);
        } finally {
            setIsSearchingPatients(false);
        }
    };

    const handlePatientNameChange = (val: string) => {
        setPatientName(val);
        // Clear any previously locked queue/patient link when manually editing the name
        if (selectedPatientId || selectedVisitId || selectedAdmissionId) {
            setSelectedPatientId(null);
            setSelectedVisitId(null);
            setSelectedAdmissionId(null);
            setSelectedOrderId(null);
            setSelectedOrderIds([]);
            setSelectedVisit(null);
            setMrdNo('');
            setOpIpNo('');
        }
        setShowQuickWalkinForm(false);
        setShowPatientDropdown(true);
        if (patientSearchTimerRef.current) clearTimeout(patientSearchTimerRef.current);
        patientSearchTimerRef.current = setTimeout(() => {
            searchRegisteredPatients(val);
        }, 250);
    };

    const handleSelectSearchedPatient = (p: any) => {
        const fullName = `${p.firstName || ''} ${p.lastName || ''}`.trim();
        setSelectedPatientId(p.id);
        setSelectedVisitId(null);
        setSelectedAdmissionId(null);
        setSelectedOrderId(null);
        setSelectedOrderIds([]);
        setSelectedVisit(null);
        setPatientType('OP');
        setPatientName(fullName);
        setMrdNo(p.patientId || '');
        setOpIpNo('');
        setAgeSex(`${p.age || '-'} Y / ${p.gender || '-'}`);
        setPlace(p.address || p.city || '');
        if (!referredDr) setReferredDr('Self / Walk-in');
        setShowPatientDropdown(false);
        setShowQuickWalkinForm(false);
        toast.success(`Selected patient: ${fullName} (${p.patientId || 'Walk-in'})`);
    };

    const handleClearPatientSelection = () => {
        setSelectedPatientId(null);
        setSelectedVisitId(null);
        setSelectedAdmissionId(null);
        setSelectedOrderId(null);
        setSelectedOrderIds([]);
        setSelectedVisit(null);
        setPatientName('');
        setMrdNo('');
        setOpIpNo('');
        setAgeSex('');
        setPlace('');
        setReferredDr('');
        setShowQuickWalkinForm(false);
        setPatientSearchResults([]);
    };

    const handleQuickRegisterWalkin = async () => {
        const trimmedName = patientName.trim();
        if (!trimmedName) {
            toast.error('Please enter patient name');
            return;
        }
        const cleanPhone = walkinPhone.replace(/\D/g, '');
        if (cleanPhone.length !== 10) {
            toast.error('Please enter a valid 10-digit phone number');
            return;
        }
        const parsedAge = parseInt(walkinAge, 10);
        if (isNaN(parsedAge) || parsedAge <= 0 || parsedAge > 150) {
            toast.error('Please enter a valid age (1-150)');
            return;
        }

        const nameParts = trimmedName.split(/\s+/);
        const firstName = nameParts[0];
        const lastName = nameParts.length > 1 ? nameParts.slice(1).join(' ') : '-';

        setIsRegisteringWalkin(true);
        try {
            const res = await fetch('/api/patients/quick', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    firstName,
                    lastName,
                    age: parsedAge,
                    gender: walkinGender,
                    phone: cleanPhone,
                    address: place.trim(),
                    registrationFee: '0'
                })
            });
            const json = await res.json();
            if (json.success && json.data) {
                const created = json.data;
                setSelectedPatientId(created.id);
                setSelectedVisitId(null);
                setSelectedAdmissionId(null);
                setSelectedOrderId(null);
                setSelectedOrderIds([]);
                setSelectedVisit(null);
                setPatientType('OP');
                setPatientName(`${created.firstName || ''} ${created.lastName === '-' ? '' : created.lastName || ''}`.trim());
                setMrdNo(created.patientId || '');
                setOpIpNo('');
                setAgeSex(`${created.age || parsedAge} Y / ${created.gender || walkinGender}`);
                if (created.address) setPlace(created.address);
                if (!referredDr) setReferredDr('Self / Walk-in');
                setShowQuickWalkinForm(false);
                setShowPatientDropdown(false);
                setWalkinPhone('');
                setWalkinAge('');
                toast.success(`Walk-in patient registered (${created.patientId})`);
            } else {
                toast.error(json.error || 'Failed to register walk-in patient');
            }
        } catch (err: any) {
            toast.error(err?.message || 'Error registering walk-in patient');
        } finally {
            setIsRegisteringWalkin(false);
        }
    };

    // Resolve room-based rate & stay days for IP charges (Nurse Fee, Doctor Fee, Room, BioMedical)
    const resolveCatalogItemPricing = (test: any): { rate: number; qty: number; total: number; isRoomBased: boolean } => {
        const basePrice = Number(test.price || 0);
        if (patientType === 'IP' && ipRoomRates) {
            const stayDays = Math.max(1, Number(ipRoomRates.days || 1));
            if (test.id === 'ip-head-nurse') {
                const rate = Number(ipRoomRates.nursingRatePerDay || 0);
                return { rate, qty: stayDays, total: Math.round(rate * stayDays * 100) / 100, isRoomBased: true };
            }
            if (test.id === 'ip-head-bio') {
                const rate = Number(ipRoomRates.bioMedicalRatePerDay || 0);
                return { rate, qty: stayDays, total: Math.round(rate * stayDays * 100) / 100, isRoomBased: true };
            }
            if (test.id === 'ip-head-room') {
                const rate = Number(ipRoomRates.roomRatePerDay || 0);
                return { rate, qty: stayDays, total: Math.round(rate * stayDays * 100) / 100, isRoomBased: true };
            }
            if (test.id === 'ip-head-doctor') {
                const rate = Number(ipRoomRates.primaryDoctorRoomFee || 0);
                return { rate, qty: stayDays, total: Math.round(rate * stayDays * 100) / 100, isRoomBased: true };
            }
            if (typeof test.id === 'string' && test.id.startsWith('doc-cat-')) {
                const docId = test.id.replace('doc-cat-', '');
                const rate = Number(ipRoomRates.doctorRoomFees?.[docId] ?? basePrice);
                return { rate, qty: stayDays, total: Math.round(rate * stayDays * 100) / 100, isRoomBased: true };
            }
        }
        return { rate: basePrice, qty: 1, total: basePrice, isRoomBased: false };
    };

    // Toggle or add extra test / IP charge from catalog (keeps dropdown open for multi-select)
    const handleAddCatalogTest = (test: any, keepOpen = true) => {
        const existingItem = items.find(
            (it) => (it.testName || '').toLowerCase() === (test.testName || '').toLowerCase() && !it.isAlreadyPaid
        );
        if (existingItem && keepOpen) {
            setItems(prev => prev.filter(it => it.id !== existingItem.id));
            if (patientType === 'IP' && ipBillingAction === 'SETTLEMENT') {
                setSettlementSelectedIds(prev => {
                    const next = new Set(prev);
                    next.delete(existingItem.id);
                    return next;
                });
            }
            return;
        }

        const { rate, qty, total } = resolveCatalogItemPricing(test);
        const resolvedSection: IPBillReportLine['section'] =
            test.billSection ||
            (test.catalogType === 'TREATMENT' ? 'PROCEDURE CHARGES' : 'INVESTIGATIONS');
        const newId = `new-${Date.now()}-${Math.random()}`;
        const newItem: BilledTestItem = {
            id: newId,
            testName: test.testName,
            category: test.category || section,
            billSection: resolvedSection,
            daysQty: qty,
            rate,
            cost: total,
            remarks: '',
            isDoctorPrescribed: false,
            isEditableAmount: total === 0 || (lockPatientType && patientType === 'IP')
        };
        setItems(prev => [...prev, newItem]);
        if (patientType === 'IP' && ipBillingAction === 'SETTLEMENT') {
            setSettlementSelectedIds(prev => new Set([...prev, newId]));
        }
        if (!keepOpen) {
            setAddTestSearch('');
            setShowCatalogDropdown(false);
        }
        toast.success(`Added "${test.testName}"${total > 0 ? ` (${qty > 1 ? `${qty}d × ₹${rate} = ` : ''}₹${total})` : ' — enter amount'}`);
    };

    // Add custom test or IP charge typed directly into the field
    const handleAddCustomTest = (customName: string, overrideSection?: IPBillReportLine['section']) => {
        const trimmed = customName.trim();
        if (!trimmed) return;
        const resolvedSection: IPBillReportLine['section'] =
            overrideSection ||
            (lockPatientType && patientType === 'IP'
                ? (ipCatalogFilter !== 'ALL' ? ipCatalogFilter : 'Others')
                : (section === 'TREATMENT' ? 'PROCEDURE CHARGES' : 'INVESTIGATIONS'));
        const newId = `new-${Date.now()}-${Math.random()}`;
        const newItem: BilledTestItem = {
            id: newId,
            testName: trimmed,
            category: lockPatientType && patientType === 'IP' ? resolvedSection : (section === 'TREATMENT' ? 'Treatment' : 'Investigation'),
            billSection: resolvedSection,
            daysQty: 1,
            rate: 0,
            cost: 0,
            remarks: '',
            isDoctorPrescribed: false,
            isEditableAmount: true
        };
        setItems(prev => [...prev, newItem]);
        if (patientType === 'IP' && ipBillingAction === 'SETTLEMENT') {
            setSettlementSelectedIds(prev => new Set([...prev, newId]));
        }
        setAddTestSearch('');
        setShowCatalogDropdown(false);
        toast.success(`Added "${trimmed}" under ${resolvedSection} — enter amount`);
    };

    // Filter master tests / IP charges for dropdown & search (shows all items on click, filters on type)
    const filteredMasterTests = useMemo(() => {
        const isPureIpMode = lockPatientType && patientType === 'IP';
        const sectionFiltered = isPureIpMode
            ? (ipCatalogFilter === 'ALL'
                ? masterCatalog
                : masterCatalog.filter(t => t.billSection === ipCatalogFilter))
            : (section === 'ALL'
                ? masterCatalog.filter(t => t.catalogType === 'INVESTIGATION' || t.catalogType === 'TREATMENT')
                : masterCatalog.filter(t => t.catalogType === section));
        const q = addTestSearch.trim().toLowerCase();
        if (!q) return sectionFiltered;
        return sectionFiltered.filter(t =>
            (t.testName || '').toLowerCase().includes(q) ||
            (t.category || '').toLowerCase().includes(q) ||
            (t.code || '').toLowerCase().includes(q) ||
            (t.billSection || '').toLowerCase().includes(q)
        );
    }, [masterCatalog, addTestSearch, section, lockPatientType, patientType, ipCatalogFilter]);

    // Save & Confirm Investigation Bill (Matching Image 2 Confirm Received Action)
    const handleConfirmPayment = async () => {
        if (!selectedPatientId) {
            toast.error('Please select a patient from the queue or search');
            return;
        }

        if (patientType === 'OP' && items.length === 0) {
            toast.error('No tests selected for billing. Please add at least one test.');
            return;
        }

        // Guard: IP investigations billed as OP are only for immediate Cash/UPI/Card payments, not Credit/Insurance
        if (selectedAdmissionId && patientType === 'OP') {
            const hasCreditOrInsurance = paymentModeOption === 'Single'
                ? (splits[0]?.paymentMode === 'Credit' || splits[0]?.paymentMode === 'Insurance')
                : splits.some(s => Number(s.amount) > 0 && (s.paymentMode === 'Credit' || s.paymentMode === 'Insurance'));
            if (hasCreditOrInsurance) {
                toast.error('Credit / Insurance patients must be billed under IP. Use Cash, UPI, or Card for OP billing.');
                return;
            }
        }

        // Handle when bill is fully covered by IP Advance deposit
        let validSplits = splits.filter(s => Number(s.amount) > 0);
        if (patientType === 'IP' && effectiveReceivable === 0) {
            validSplits = [{
                id: '1',
                paymentMode: 'Cash',
                amount: '0.00',
                transactionId: 'IP-ADVANCE-ADJUSTMENT'
            }];
        } else if (paymentModeOption === 'Multiple') {
            if (validSplits.length === 0) {
                toast.error('Please enter payment split amounts');
                return;
            }
            if (Math.abs(splitSum - effectiveReceivable) > 0.05) {
                toast.error(`Total split amount (₹${splitSum.toFixed(2)}) must equal Amount Receivable (₹${effectiveReceivable.toFixed(2)})`);
                return;
            }
        } else {
            validSplits = [{
                id: '1',
                paymentMode: splits[0]?.paymentMode || 'Cash',
                amount: String(effectiveReceivable),
                transactionId: splits[0]?.transactionId || ''
            }];
        }

        const missingTxnSplit = validSplits.find(
            s => Number(s.amount) > 0 && s.paymentMode !== 'Cash' && !(s.transactionId || '').trim()
        );
        if (missingTxnSplit) {
            toast.error(`Txn ID is compulsory for ${missingTxnSplit.paymentMode} payment`);
            return;
        }

        // ── Direct Inpatient Advance Collection (Inline above Payment Mode, no popup!) ──
        if (patientType === 'IP' && ipBillingAction === 'ADVANCE') {
            const amt = Number(advanceDepositInput) || 0;
            if (amt <= 0) {
                toast.error('Please enter a valid advance amount');
                return;
            }

            setIsSaving(true);
            try {
                const primaryMode = (validSplits[0]?.paymentMode || 'Cash').toUpperCase();
                const newId = `adv-${Date.now()}`;
                const advanceItem: BilledTestItem = {
                    id: newId,
                    testName: `Inpatient Advance Deposit (₹${amt.toLocaleString('en-IN')})`,
                    category: 'Interim Advance',
                    remarks: advanceDepositNote || 'Counter advance receipt',
                    cost: amt,
                    isDoctorPrescribed: false
                };

                const payload = {
                    admissionId: selectedAdmissionId,
                    patientId: selectedPatientId,
                    patientType: 'IP',
                    billSeries: (lockPatientType && patientType === 'IP') ? 'IP' : 'INV',
                    section: 'ALL',
                    paymentMode: primaryMode,
                    splits: validSplits,
                    billedItems: [advanceItem],
                    removedItems: [],
                    grossAmount: amt,
                    discountPercent: 0,
                    discountAmount: 0,
                    discountRemarks: '',
                    netAmount: amt,
                    remarks: advanceDepositNote || 'Inpatient Interim Advance Deposit',
                    referringDoctor: referredDr
                };

                const res = await fetch('/api/billing/investigations', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify(payload)
                });

                const result = await res.json();
                if (result.success) {
                    toast.success(`Inpatient Advance of ₹${amt.toLocaleString('en-IN')} collected successfully via ${primaryMode}!`);

                    const receiptItems: BillReceiptItem[] = [{
                        name: `Inpatient Advance Deposit (${advanceDepositNote || 'Interim Advance'})`,
                        quantity: 1,
                        price: amt,
                        taxPercent: 0,
                        discountPercent: 0,
                        discountAmount: 0,
                        total: amt
                    }];

                    const billData = {
                        billNo: result.data.displayBillNo || result.data.fullBillNumber || billNo,
                        billTitle: 'Inpatient Advance Deposit Receipt',
                        amountReceivable: amt,
                        amountReceived: amt,
                        discountPercent: 0,
                        discountAmount: 0,
                        discountRemark: '',
                        refBy: referredDr || 'self',
                        cashierName: currentUser?.username || 'Cashier',
                        splits: validSplits.map(s => ({
                            paymentMode: s.paymentMode,
                            amount: Number(s.amount) || amt,
                            reference: s.transactionId || null
                        })),
                        items: receiptItems
                    };

                    const activeVisit = selectedVisit || {
                        id: selectedVisitId || `ip-${selectedAdmissionId}`,
                        tokenNumber: opIpNo.replace(/^T-/, ''),
                        visitDate: new Date(),
                        patient: {
                            id: selectedPatientId,
                            patientId: mrdNo,
                            firstName: patientName,
                            lastName: '',
                            phone: selectedVisit?.patient?.phone || '',
                            gender: ageSex.split('/')[1]?.trim() || 'M',
                            age: ageSex.split('/')[0]?.trim() || ''
                        },
                        doctor: {
                            firstName: referredDr.replace(/^Dr\.\s*/, ''),
                            specialization: ''
                        }
                    };

                    setCompletedBillForReceipt({
                        visit: activeVisit,
                        billData
                    });
                    setShowReceiptModal(true);

                    // Reload admission data so Advance Paid & Balance Due update immediately
                    if (selectedAdmissionId) {
                        loadAdmissionData(selectedAdmissionId);
                    }
                } else {
                    toast.error(result.error || 'Failed to collect advance deposit');
                }
            } catch (err: any) {
                console.error('Error collecting advance:', err);
                toast.error(err.message || 'Error collecting advance payment');
            } finally {
                setIsSaving(false);
            }
            return;
        }

        const itemsToBill = (patientType === 'IP' && ipBillingAction === 'SETTLEMENT')
            ? items.filter(it => settlementSelectedIds.has(it.id))
            : items;

        if (patientType === 'IP' && ipBillingAction === 'SETTLEMENT' && itemsToBill.length === 0) {
            toast.error('Please select at least one item to settle');
            return;
        }

        setIsSaving(true);
        try {
            const isAdvanceCovered = patientType === 'IP' && effectiveReceivable === 0;
            const primaryMode = isAdvanceCovered ? 'CASH' : (validSplits[0]?.paymentMode || 'Cash').toUpperCase();

            const payload = {
                admissionId: selectedAdmissionId,
                opVisitId: selectedVisitId,
                patientId: selectedPatientId,
                diagnosticOrderId: selectedOrderId,
                diagnosticOrderIds: selectedOrderIds,
                patientType,
                billSeries: (lockPatientType && patientType === 'IP') ? 'IP' : 'INV',
                section,
                paymentMode: primaryMode,
                splits: validSplits,
                billedItems: itemsToBill,
                removedItems: removedItems,
                grossAmount,
                discountPercent,
                discountAmount: calculatedDiscountAmount,
                discountRemarks,
                netAmount: isAdvanceCovered ? 0 : effectiveReceivable,
                advanceDeducted: advanceAdjusted,
                refundAmount: refundAmount,
                remarks: refundAmount > 0
                    ? `Settled against Advance Deposit. Excess Advance of ₹${refundAmount.toFixed(2)} refunded to patient via ${primaryMode}.`
                    : (isAdvanceCovered
                        ? `Auto-deducted ₹${advanceAdjusted.toFixed(2)} from IP Advance Deposit.`
                        : (advanceAdjusted > 0 ? `Auto-deducted ₹${advanceAdjusted.toFixed(2)} from IP Advance Deposit. Balance ₹${effectiveReceivable.toFixed(2)} collected` : additionalNote)),
                referringDoctor: referredDr
            };

            const res = await fetch('/api/billing/investigations', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(payload)
            });

            const result = await res.json();
            if (result.success) {
                if (refundAmount > 0) {
                    toast.success(`Bill #${result.data.displayBillNo} settled! ₹${advanceAdjusted.toFixed(2)} adjusted from Advance. Please Refund ₹${refundAmount.toFixed(2)} excess advance to patient.`);
                } else if (isAdvanceCovered) {
                    toast.success(`Bill #${result.data.displayBillNo} generated successfully! ₹${advanceAdjusted.toFixed(2)} auto-deducted from IP Advance Deposit.`);
                } else {
                    toast.success(`Bill #${result.data.displayBillNo} generated successfully! ₹${effectiveReceivable.toFixed(2)} collected.`);
                }

                // Construct receipt data for OPBillReceiptModal (Image 3)
                const receiptItems: BillReceiptItem[] = itemsToBill.map(item => {
                    const itemDisAmt = discountPercent > 0 ? (Number(item.cost) * discountPercent) / 100 : 0;
                    return {
                        name: item.testName,
                        quantity: 1,
                        price: Number(item.cost),
                        taxPercent: 0,
                        discountPercent: discountPercent,
                        discountAmount: itemDisAmt,
                        total: Number(item.cost) - itemDisAmt
                    };
                });

                const billData = {
                    billNo: result.data.displayBillNo || result.data.fullBillNumber || billNo,
                    billTitle: patientType === 'IP'
                        ? (refundAmount > 0
                            ? 'IP Final Settlement & Excess Advance Refund'
                            : (isAdvanceCovered
                                ? 'IP Prescribed Diagnostics Bill (Deducted from Advance)'
                                : (ipBillingAction === 'PRESCRIBED_TESTS' ? 'IP Prescribed Diagnostics Bill' : 'Inpatient Final Settlement Bill')))
                        : 'LABORATORY BILL - OP',
                    amountReceivable: effectiveReceivable,
                    amountReceived: refundAmount > 0 ? refundAmount : (Number(amountReceivedInput) || effectiveReceivable),
                    discountPercent,
                    discountAmount: calculatedDiscountAmount,
                    discountRemark: discountRemarks,
                    refBy: referredDr || 'self',
                    cashierName: currentUser?.username || 'Cashier',
                    splits: refundAmount > 0 ? [{
                        paymentMode: `Advance Refund (${validSplits[0]?.paymentMode || 'Cash'})`,
                        amount: refundAmount,
                        reference: 'EXCESS-ADVANCE-REFUND'
                    }] : (isAdvanceCovered ? [{
                        paymentMode: 'IP Advance Deposit (Adjusted)',
                        amount: advanceAdjusted,
                        reference: 'IP Advance'
                    }] : validSplits.map(s => ({
                        paymentMode: s.paymentMode,
                        amount: Number(s.amount) || effectiveReceivable,
                        reference: s.transactionId || null
                    }))),
                    items: receiptItems
                };

                const activeVisit = selectedVisit || {
                    id: selectedVisitId,
                    tokenNumber: opIpNo.replace(/^T-/, ''),
                    visitDate: new Date(),
                    patient: {
                        id: selectedPatientId,
                        patientId: mrdNo,
                        firstName: patientName,
                        lastName: '',
                        phone: selectedVisit?.patient?.phone || '',
                        gender: ageSex.split('/')[1]?.trim() || 'M',
                        age: ageSex.split('/')[0]?.trim() || ''
                    },
                    doctor: {
                        firstName: referredDr.replace(/^Dr\.\s*/, ''),
                        specialization: ''
                    }
                };

                setCompletedBillForReceipt({
                    visit: activeVisit,
                    billData
                });

                setShowReceiptModal(true);
                fetchQueue();
                if (selectedAdmissionId) {
                    loadAdmissionData(selectedAdmissionId);
                }
            } else {
                toast.error(result.error || 'Failed to generate bill');
            }
        } catch (e: any) {
            console.error('Error saving investigation bill:', e);
            toast.error(e.message || 'Error saving bill');
        } finally {
            setIsSaving(false);
        }
    };

    // Clean reset of billing form for next patient
    const resetBillingForm = async () => {
        setSelectedVisit(null);
        setSelectedVisitId(null);
        setSelectedAdmissionId(null);
        setSelectedPatientId(null);
        setSelectedOrderId(null);
        setSelectedOrderIds([]);
        setPatientName('');
        setMrdNo('');
        setOpIpNo('');
        setPlace('');
        setAgeSex('');
        setReferredDr('');
        setBillDate(format(new Date(), 'dd-MM-yyyy'));
        setBillTime(format(new Date(), 'HH:mm'));
        lastCalcEndRef.current = '';
        setTotalAdvancePaid(0);
        setAdvanceRequests([]);
        setItems([]);
        setRemovedItems([]);
        setDiscountPercent(0);
        setDiscountAmount(0);
        setDiscountRemarks('');
        setAdditionalNote('');
        setPaymentModeOption('Single');
        setSplits([{ id: '1', paymentMode: 'Cash', amount: '0.00', transactionId: '' }]);
        setAmountReceivedInput('0.00');
        setShowPatientDropdown(false);
        setShowQuickWalkinForm(false);
        setPatientSearchResults([]);
        setAddTestSearch('');
        setShowCatalogDropdown(false);
        setIpRoomRates(null);

        // Fetch fresh queue & next bill number
        try {
            const res = await fetch(getQueueApiUrl());
            const json = await res.json();
            if (json.success && json.data) {
                if (json.data.nextBillNo) setBillNo(json.data.nextBillNo);
                if (Array.isArray(json.data.queue)) setQueue(json.data.queue);
            }
        } catch (e) {
            console.error('Error refreshing queue after bill reset:', e);
        }
    };

    // Search finished/completed bill by bill number to view report/reprint (Image 3)
    const [isSearchingBill, setIsSearchingBill] = useState(false);
    const handleSearchFinishedBill = async (searchedBillNo: string) => {
        const query = searchedBillNo.trim();
        if (!query) {
            toast.error('Please enter a bill number to search');
            return;
        }

        setIsSearchingBill(true);
        try {
            const res = await fetch(`/api/billing/investigations?billNo=${encodeURIComponent(query)}`);
            const json = await res.json();
            if (json.success && json.data) {
                setCompletedBillForReceipt({
                    visit: json.data.visit,
                    billData: json.data.billData
                });
                setShowReceiptModal(true);
                toast.success(`Loaded finished Bill #${json.data.displayBillNo}`);
            } else {
                toast.error(json.error || `Bill #${query} not found. Please check bill number.`);
            }
        } catch (e) {
            console.error('Error searching bill:', e);
            toast.error('Failed to search bill');
        } finally {
            setIsSearchingBill(false);
        }
    };

    const filterQueueList = (type: 'OP' | 'IP', search: string) => {
        let list = queue.filter(p => p.type === type);
        if (section === 'TREATMENT') {
            list = list.filter(p => p.category === 'TREATMENT');
        } else if (section === 'INVESTIGATION') {
            list = list.filter(p => p.category !== 'TREATMENT');
        }
        if (!search.trim()) return list;
        const q = search.toLowerCase();
        return list.filter(p =>
            p.patientName.toLowerCase().includes(q) ||
            p.opNumber.toLowerCase().includes(q) ||
            p.mrdNumber.toLowerCase().includes(q) ||
            (p.testNames && p.testNames.some((t: any) => String(t).toLowerCase().includes(q)))
        );
    };

    const opFilteredQueue = useMemo(() => filterQueueList('OP', opQueueSearch), [queue, opQueueSearch, section]);
    const ipFilteredQueue = useMemo(() => filterQueueList('IP', ipQueueSearch), [queue, ipQueueSearch, section]);

    // Filter queue list for pure IP Billing mode
    const filteredQueue = useMemo(() => {
        let list = queueTypeFilter === 'ALL' ? queue : queue.filter(p => p.type === queueTypeFilter);
        if (section === 'TREATMENT') {
            list = list.filter(p => p.category === 'TREATMENT');
        } else if (section === 'INVESTIGATION') {
            list = list.filter(p => p.category !== 'TREATMENT');
        }
        if (!queueSearch.trim()) return list;
        const q = queueSearch.toLowerCase();
        return list.filter(p =>
            p.patientName.toLowerCase().includes(q) ||
            p.opNumber.toLowerCase().includes(q) ||
            p.mrdNumber.toLowerCase().includes(q) ||
            (p.testNames && p.testNames.some((t: any) => String(t).toLowerCase().includes(q)))
        );
    }, [queue, queueSearch, section, queueTypeFilter]);

    const renderQueueItem = (item: QueuePatient) => {
        const isSelected = (selectedPatientId && selectedPatientId === item.patientId) ||
            (selectedVisitId && selectedVisitId === item.opVisitId) ||
            (selectedAdmissionId && selectedAdmissionId === item.admissionId);
        const isCurrentlyActive = isSelected ||
            (activeSelectingId && (activeSelectingId === item.admissionId || activeSelectingId === item.opVisitId || activeSelectingId === item.id));
        const isItemLoading = loadingPatient && isCurrentlyActive;

        return (
            <div
                key={item.id}
                onClick={() => {
                    if (item.admissionId) {
                        loadAdmissionData(item.admissionId, item);
                    } else if (item.opVisitId) {
                        loadVisitData(item.opVisitId, item);
                    }
                }}
                title={`${item.patientName} (${item.opNumber} • ${item.mrdNumber}) - ${item.itemsCount} ${item.category === 'TREATMENT' ? 'Treatments' : 'Items'}`}
                className={`px-2 py-1.5 rounded cursor-pointer transition-all flex items-center justify-between gap-1 text-xs border ${isCurrentlyActive
                    ? 'bg-teal-50 border-teal-500 shadow-xs ring-1 ring-teal-500/30 font-bold text-teal-950'
                    : 'hover:bg-slate-50 border-transparent text-slate-800'
                    }`}
            >
                <div className="flex items-center gap-1 min-w-0 truncate flex-1">
                    <span className="font-bold text-slate-900 truncate">{item.patientName}</span>
                    <span className="text-[10px] font-mono text-slate-500 shrink-0">({item.opNumber})</span>
                    {item.itemsCount > 0 ? (
                        <span className="text-[10px] font-medium text-emerald-700 bg-emerald-50 px-1 py-0.5 rounded border border-emerald-100 shrink-0">
                            {item.itemsCount} {item.category === 'TREATMENT' ? (item.itemsCount === 1 ? 'Tx' : 'Tx') : (item.itemsCount === 1 ? 'Item' : 'Items')}
                        </span>
                    ) : (
                        <span className="text-[10px] font-medium text-indigo-700 bg-indigo-50 px-1 py-0.5 rounded border border-indigo-100 shrink-0">
                            Admitted
                        </span>
                    )}
                    {item.createdAt && (
                        <span className="text-[10px] text-slate-400 shrink-0 hidden xl:flex items-center gap-0.5">
                            <Calendar size={10} className="text-teal-600 shrink-0" />
                            {(() => {
                                try {
                                    return format(new Date(item.createdAt), 'dd MMM, hh:mm a');
                                } catch {
                                    return String(item.createdAt);
                                }
                            })()}
                        </span>
                    )}
                </div>
                {isItemLoading && (
                    <span className="flex items-center gap-1 text-[10px] text-teal-700 bg-teal-100/90 px-1.5 py-0.5 rounded font-bold shrink-0 animate-pulse">
                        <Loader2 size={11} className="animate-spin text-teal-700 shrink-0" />
                    </span>
                )}
            </div>
        );
    };

    // Keyboard Hotkey Listener: F2 to Save/Confirm, Escape to Exit
    useEffect(() => {
        const handleKeyDown = (e: KeyboardEvent) => {
            if (e.key === 'F2') {
                e.preventDefault();
                handleConfirmPayment();
            } else if (e.key === 'Escape') {
                if (showReceiptModal) {
                    setShowReceiptModal(false);
                    return;
                }
                if (onClose) {
                    e.preventDefault();
                    onClose();
                }
            }
        };
        window.addEventListener('keydown', handleKeyDown);
        return () => window.removeEventListener('keydown', handleKeyDown);
    }, [items, selectedPatientId, grossAmount, calculatedDiscountAmount, netAmount, onClose, showReceiptModal, splits, paymentModeOption]);

    return (
        <div className={`w-full space-y-2 font-sans text-slate-800 ${isModal ? 'bg-white p-4 max-w-5xl mx-auto rounded-lg shadow-2xl border border-slate-300' : ''}`}>

            {/* ── Toolbar strip (Exact match to OP Registration theme) ── */}
            <div className="bg-white border border-slate-300 rounded p-2 flex flex-wrap items-center justify-between gap-2 shadow-2xs shrink-0">
                <div className="flex items-center gap-3 flex-wrap">
                    <div className="inline-flex rounded-md border border-slate-300 bg-slate-100 p-0.5">
                        <button
                            type="button"
                            onClick={() => setActiveScreenTab('billing')}
                            className={`px-3 py-1 rounded text-xs font-bold transition-colors cursor-pointer flex items-center gap-1.5 ${
                                activeScreenTab === 'billing'
                                    ? 'bg-teal-700 text-white shadow-2xs'
                                    : 'text-slate-700 hover:bg-white/70'
                            }`}
                        >
                            <IndianRupee size={13} />
                            <span>Billing</span>
                        </button>
                        <button
                            type="button"
                            onClick={() => setActiveScreenTab('reports')}
                            className={`px-3 py-1 rounded text-xs font-bold transition-colors cursor-pointer flex items-center gap-1.5 ${
                                activeScreenTab === 'reports'
                                    ? 'bg-teal-700 text-white shadow-2xs'
                                    : 'text-slate-700 hover:bg-white/70'
                            }`}
                        >
                            <FileText size={13} />
                            <span>Reports</span>
                        </button>
                    </div>
                    <span className="text-xs font-semibold text-slate-600 hidden md:inline">
                        {activeScreenTab === 'reports'
                            ? 'Date-wise report of billed investigations, treatments & receipts'
                            : lockPatientType && patientType === 'IP'
                                ? 'Review inpatient admission stay charges, collect advance deposits, and settle final bills'
                                : section === 'TREATMENT'
                                    ? 'Review doctor advised clinical procedures, physiotherapy & treatments, and collect payment'
                                    : section === 'INVESTIGATION'
                                        ? 'Review doctor prescribed investigations, remove patient-declined tests, and collect payment'
                                        : 'Review doctor prescribed investigations, treatments & procedures, and collect payment'}
                    </span>
                </div>

                <div className="flex items-center gap-3">
                    <span className="text-[11px] font-mono text-slate-600 font-semibold hidden sm:inline" suppressHydrationWarning>
                        {format(new Date(), 'dd MMM yyyy, hh:mm a')}
                    </span>
                    <span className="text-[11px] text-slate-500" suppressHydrationWarning>
                        Cashier: <strong className="text-slate-800 uppercase">{currentUser?.username || 'ADMIN'}</strong>
                    </span>
                    {onClose && isModal && (
                        <button
                            type="button"
                            onClick={onClose}
                            className="p-1 text-slate-400 hover:text-slate-700 hover:bg-slate-100 rounded cursor-pointer transition-colors"
                            title="Close (Esc)"
                        >
                            <X size={16} />
                        </button>
                    )}
                </div>
            </div>

            {activeScreenTab === 'reports' ? (
                <div className="bg-white border border-slate-300 rounded-lg shadow-sm p-4 space-y-4">
                    {/* Date & Filter Controls */}
                    <div className="flex flex-wrap items-end justify-between gap-3 bg-slate-50 border border-slate-200 rounded-lg p-3">
                        <div className="flex flex-wrap items-end gap-3">
                            <div>
                                <label className="block text-[10px] font-bold text-slate-600 uppercase mb-1">From Date</label>
                                <input
                                    type="date"
                                    value={reportFromDate}
                                    onChange={(e) => setReportFromDate(e.target.value)}
                                    className="px-2.5 py-1.5 bg-white border border-slate-300 rounded text-xs font-semibold text-slate-800"
                                />
                            </div>
                            <div>
                                <label className="block text-[10px] font-bold text-slate-600 uppercase mb-1">To Date</label>
                                <input
                                    type="date"
                                    value={reportToDate}
                                    onChange={(e) => setReportToDate(e.target.value)}
                                    className="px-2.5 py-1.5 bg-white border border-slate-300 rounded text-xs font-semibold text-slate-800"
                                />
                            </div>
                            <div className="flex items-center gap-1.5">
                                <button
                                    type="button"
                                    onClick={() => {
                                        const t = format(new Date(), 'yyyy-MM-dd');
                                        setReportFromDate(t);
                                        setReportToDate(t);
                                    }}
                                    className="px-2.5 py-1.5 bg-white hover:bg-teal-50 border border-slate-300 rounded text-[11px] font-semibold text-slate-700 cursor-pointer"
                                >
                                    Today
                                </button>
                                <button
                                    type="button"
                                    onClick={() => {
                                        const d = new Date();
                                        d.setDate(d.getDate() - 1);
                                        const y = format(d, 'yyyy-MM-dd');
                                        setReportFromDate(y);
                                        setReportToDate(y);
                                    }}
                                    className="px-2.5 py-1.5 bg-white hover:bg-teal-50 border border-slate-300 rounded text-[11px] font-semibold text-slate-700 cursor-pointer"
                                >
                                    Yesterday
                                </button>
                                <button
                                    type="button"
                                    onClick={() => {
                                        const end = new Date();
                                        const start = new Date();
                                        start.setDate(start.getDate() - 6);
                                        setReportFromDate(format(start, 'yyyy-MM-dd'));
                                        setReportToDate(format(end, 'yyyy-MM-dd'));
                                    }}
                                    className="px-2.5 py-1.5 bg-white hover:bg-teal-50 border border-slate-300 rounded text-[11px] font-semibold text-slate-700 cursor-pointer"
                                >
                                    Last 7 Days
                                </button>
                            </div>
                            <div>
                                <label className="block text-[10px] font-bold text-slate-600 uppercase mb-1">Type</label>
                                <select
                                    value={reportTypeFilter}
                                    onChange={(e) => setReportTypeFilter(e.target.value as 'ALL' | 'OP' | 'IP')}
                                    className="px-2.5 py-1.5 bg-white border border-slate-300 rounded text-xs font-semibold text-slate-800"
                                >
                                    <option value="ALL">All (OP + IP)</option>
                                    <option value="OP">OP Only</option>
                                    <option value="IP">IP Only</option>
                                </select>
                            </div>
                            <div className="min-w-[220px]">
                                <label className="block text-[10px] font-bold text-slate-600 uppercase mb-1">Search</label>
                                <div className="relative">
                                    <Search size={13} className="absolute left-2.5 top-2 text-slate-400" />
                                    <input
                                        type="text"
                                        placeholder="Patient, UHID, Bill No, Test..."
                                        value={reportSearch}
                                        onChange={(e) => setReportSearch(e.target.value)}
                                        className="w-full pl-8 pr-2.5 py-1.5 bg-white border border-slate-300 rounded text-xs text-slate-800"
                                    />
                                </div>
                            </div>
                        </div>

                        <button
                            type="button"
                            onClick={() => fetchBillingReports(reportFromDate, reportToDate, reportTypeFilter)}
                            disabled={loadingReports}
                            className="px-3 py-1.5 bg-teal-700 hover:bg-teal-800 text-white rounded text-xs font-bold flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                        >
                            {loadingReports ? <Loader2 size={13} className="animate-spin" /> : <RotateCcw size={13} />}
                            <span>Refresh</span>
                        </button>
                    </div>

                    {/* Summary Strip */}
                    <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5 text-xs">
                        <div className="bg-slate-50 border border-slate-200 rounded p-2.5">
                            <div className="text-[10px] font-bold text-slate-500 uppercase">Total Bills</div>
                            <div className="text-base font-black text-slate-900 mt-0.5">{reportStats.totalBills}</div>
                        </div>
                        <div className="bg-slate-50 border border-slate-200 rounded p-2.5">
                            <div className="text-[10px] font-bold text-slate-500 uppercase">Total Tests Billed</div>
                            <div className="text-base font-black text-teal-700 mt-0.5">{reportStats.totalTests}</div>
                        </div>
                        <div className="bg-slate-50 border border-slate-200 rounded p-2.5">
                            <div className="text-[10px] font-bold text-slate-500 uppercase">Gross Amount</div>
                            <div className="text-base font-black text-slate-800 font-mono mt-0.5">₹{reportStats.gross.toFixed(2)}</div>
                        </div>
                        <div className="bg-slate-50 border border-slate-200 rounded p-2.5">
                            <div className="text-[10px] font-bold text-slate-500 uppercase">Discount</div>
                            <div className="text-base font-black text-amber-700 font-mono mt-0.5">₹{reportStats.discount.toFixed(2)}</div>
                        </div>
                        <div className="bg-emerald-50 border border-emerald-200 rounded p-2.5">
                            <div className="text-[10px] font-bold text-emerald-700 uppercase">Net Collected</div>
                            <div className="text-base font-black text-emerald-800 font-mono mt-0.5">₹{reportStats.net.toFixed(2)}</div>
                        </div>
                    </div>

                    {/* Billed Tests Table */}
                    <div className="border border-slate-200 rounded-lg overflow-hidden">
                        <div className="overflow-x-auto">
                            <table className="w-full text-xs border-collapse">
                                <thead>
                                    <tr className="bg-slate-100 border-b border-slate-200 text-slate-700 text-left">
                                        <th className="py-2 px-2.5 font-bold w-10 text-center">S.No</th>
                                        <th className="py-2 px-2.5 font-bold whitespace-nowrap">Date &amp; Time</th>
                                        <th className="py-2 px-2.5 font-bold whitespace-nowrap">Bill No</th>
                                        <th className="py-2 px-2.5 font-bold w-14 text-center">Type</th>
                                        <th className="py-2 px-2.5 font-bold whitespace-nowrap">UHID</th>
                                        <th className="py-2 px-2.5 font-bold">Patient Name</th>
                                        <th className="py-2 px-2.5 font-bold">Billed Tests</th>
                                        <th className="py-2 px-2.5 font-bold text-center">Mode</th>
                                        <th className="py-2 px-2.5 font-bold text-right">Net Amount</th>
                                        <th className="py-2 px-2.5 font-bold text-center w-24">Action</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {loadingReports ? (
                                        <tr>
                                            <td colSpan={10} className="py-10 text-center text-slate-500">
                                                <Loader2 size={18} className="animate-spin inline mr-2 text-teal-600" />
                                                Loading billed tests...
                                            </td>
                                        </tr>
                                    ) : filteredReportBills.length === 0 ? (
                                        <tr>
                                            <td colSpan={10} className="py-10 text-center text-slate-500">
                                                No billed tests found for the selected date range.
                                            </td>
                                        </tr>
                                    ) : (
                                        filteredReportBills.map((b, idx) => {
                                            const pName = `${b.patient?.firstName || ''} ${b.patient?.lastName || ''}`.trim() || 'Patient';
                                            const modes = (b.payments && b.payments.length > 0)
                                                ? Array.from(new Set(b.payments.map((p: any) => p.paymentMode))).join(', ')
                                                : (b.paymentMode || 'Cash');

                                            return (
                                                <tr key={b.id} className="border-b border-slate-100 hover:bg-slate-50/80">
                                                    <td className="py-2 px-2.5 text-center font-semibold text-slate-500">{idx + 1}</td>
                                                    <td className="py-2 px-2.5 whitespace-nowrap font-mono text-[11px] text-slate-600">
                                                        {format(new Date(b.billDate), 'dd-MM-yyyy hh:mm a')}
                                                    </td>
                                                    <td className="py-2 px-2.5 whitespace-nowrap font-mono font-bold text-slate-800">
                                                        {b.billNumber}
                                                    </td>
                                                    <td className="py-2 px-2.5 text-center">
                                                        <span className={`px-1.5 py-0.5 rounded text-[10px] font-bold ${
                                                            b.billType === 'IP'
                                                                ? 'bg-indigo-50 text-indigo-700 border border-indigo-200'
                                                                : 'bg-teal-50 text-teal-700 border border-teal-200'
                                                        }`}>
                                                            {b.billType}
                                                        </span>
                                                    </td>
                                                    <td className="py-2 px-2.5 whitespace-nowrap font-mono text-slate-700">
                                                        {b.patient?.patientId || '—'}
                                                    </td>
                                                    <td className="py-2 px-2.5 font-semibold text-slate-900">{pName}</td>
                                                    <td className="py-2 px-2.5">
                                                        <div className="flex flex-wrap gap-1">
                                                            {(b.items || []).map((it: any) => (
                                                                <span
                                                                    key={it.id}
                                                                    className="inline-flex items-center gap-1 px-1.5 py-0.5 bg-slate-100 border border-slate-200 rounded text-[10.5px] text-slate-800"
                                                                >
                                                                    <span>{it.description}</span>
                                                                    <span className="font-mono font-bold text-slate-600">₹{Number(it.amount).toFixed(0)}</span>
                                                                </span>
                                                            ))}
                                                        </div>
                                                    </td>
                                                    <td className="py-2 px-2.5 text-center font-semibold text-slate-700">{modes}</td>
                                                    <td className="py-2 px-2.5 text-right font-mono font-bold text-slate-900">
                                                        ₹{Number(b.netAmount).toFixed(2)}
                                                    </td>
                                                    <td className="py-2 px-2.5 text-center">
                                                        <button
                                                            type="button"
                                                            onClick={() => {
                                                                const doc = b.opVisit?.doctor || b.admission?.doctor || {};
                                                                const mappedItems: BillReceiptItem[] = (b.items || []).map((it: any) => ({
                                                                    name: it.description,
                                                                    quantity: it.quantity || 1,
                                                                    price: Number(it.unitPrice || it.amount || 0),
                                                                    taxPercent: 0,
                                                                    discountPercent: 0,
                                                                    discountAmount: 0,
                                                                    total: Number(it.amount || 0),
                                                                }));
                                                                setCompletedBillForReceipt({
                                                                    visit: {
                                                                        id: b.opVisit?.id || b.admission?.id || b.id,
                                                                        tokenNumber: b.opVisit?.tokenNumber || b.admission?.admissionNumber || 1,
                                                                        visitDate: b.billDate,
                                                                        patient: b.patient || {},
                                                                        doctor: doc,
                                                                        paymentMode: modes,
                                                                    },
                                                                    billData: {
                                                                        billNo: b.displayBillNo || b.billNumber,
                                                                        billTitle: b.billType === 'IP' ? 'IP Prescribed Diagnostics Bill' : 'LABORATORY BILL - OP',
                                                                        amountReceivable: Number(b.netAmount),
                                                                        amountReceived: Number(b.netAmount),
                                                                        discountPercent: Number(b.discountPercent || 0),
                                                                        discountAmount: Number(b.discountAmount || 0),
                                                                        refBy: doc.firstName ? `Dr. ${doc.firstName} ${doc.lastName || ''}`.trim() : 'self',
                                                                        cashierName: currentUser?.username || 'Cashier',
                                                                        items: mappedItems,
                                                                        splits: (b.payments && b.payments.length > 0)
                                                                            ? b.payments.map((p: any) => ({
                                                                                paymentMode: p.paymentMode,
                                                                                amount: Number(p.amount),
                                                                                reference: p.transactionRef,
                                                                            }))
                                                                            : [{ paymentMode: modes, amount: Number(b.netAmount) }],
                                                                    },
                                                                });
                                                                setShowReceiptModal(true);
                                                            }}
                                                            className="px-2 py-1 bg-teal-50 hover:bg-teal-100 text-teal-800 border border-teal-300 rounded text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer"
                                                        >
                                                            <Printer size={11} />
                                                            <span>Print</span>
                                                        </button>
                                                    </td>
                                                </tr>
                                            );
                                        })
                                    )}
                                </tbody>
                            </table>
                        </div>
                    </div>
                </div>
            ) : (
            <div className={`bg-white rounded-lg shadow-sm p-3.5 sm:p-4 space-y-3.5 ${patientType === 'IP' ? 'border-2 border-teal-600' : 'border border-slate-300'
                }`}>

                {/* IP Header Bar matching Consultant Bedside Rounds Entry */}
                {patientType === 'IP' && (
                    <div className="flex items-center justify-between pb-2 mb-1 border-b border-slate-200">
                        <div className="flex items-center gap-2 text-xs font-black text-teal-900 uppercase tracking-wide">
                            <div className="w-5 h-5 rounded-full bg-teal-100 text-teal-800 flex items-center justify-center font-bold">
                                <Plus size={13} strokeWidth={3} />
                            </div>
                            <span className="text-xs font-black text-slate-900">Inpatient Admission &amp; Billing Details</span>
                            <span className="text-[11px] font-normal text-slate-500 normal-case hidden sm:inline">
                                (Pick admitted patient from queue to review orders, tally clinical heads &amp; collect payment)
                            </span>
                        </div>

                        <div className="flex items-center gap-2 text-[10px]">
                            {selectedAdmissionId && (
                                <span className="font-extrabold text-amber-900 bg-amber-50 border border-amber-300 px-2 py-0.5 rounded">
                                    Ward / Bed: {opIpNo || 'Admitted'}
                                </span>
                            )}
                            <span className="font-extrabold text-teal-900 bg-teal-50 border border-teal-200 px-2 py-0.5 rounded">
                                {queue.length} Queue Orders
                            </span>
                        </div>
                    </div>
                )}

                {/* ── Section 1: Patient Information & Pending Queue Grid ── */}
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 items-start">

                    {/* Left: Patient Details */}
                    <div className={`${lockPatientType && patientType === 'IP' ? 'lg:col-span-8' : 'lg:col-span-7'} bg-slate-50/70 p-3 rounded-lg border border-slate-200 shadow-2xs space-y-2.5`}>
                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-xs">

                            {/* Patient Type */}
                            <div>
                                <label className="block text-[10px] font-bold text-slate-700 uppercase tracking-wider mb-1">Patient Type</label>
                                <select
                                    value={patientType}
                                    onChange={(e) => {
                                        const val = e.target.value as 'OP' | 'IP';
                                        if (val === patientType) return;

                                        // If an IP admission is loaded, allow switching IP -> OP (for Cash/UPI/Card upfront billing) without clearing tests
                                        if (selectedAdmissionId) {
                                            if (val === 'OP') {
                                                const hasCreditOrInsurance = paymentModeOption === 'Single'
                                                    ? (splits[0]?.paymentMode === 'Credit' || splits[0]?.paymentMode === 'Insurance')
                                                    : splits.some(s => Number(s.amount) > 0 && (s.paymentMode === 'Credit' || s.paymentMode === 'Insurance'));
                                                if (hasCreditOrInsurance) {
                                                    toast.error('OP billing for IP investigations is only for Cash / UPI / Card. Credit / Insurance must be billed under IP.');
                                                    return;
                                                }
                                                setPatientType('OP');
                                                const testsToBill = ipPrescribedItems.length > 0 ? ipPrescribedItems : items;
                                                setItems(testsToBill);
                                                const gross = testsToBill.reduce((s, it) => s + (Number(it.cost) || 0), 0);
                                                const net = Math.max(0, gross - (discountPercent > 0 ? (gross * discountPercent) / 100 : discountAmount));
                                                setAmountReceivedInput(net.toFixed(2));
                                                setSplits([{ id: '1', paymentMode: splits[0]?.paymentMode || 'Cash', amount: net.toFixed(2), transactionId: '' }]);
                                            } else {
                                                setPatientType('IP');
                                                setIpBillingAction('PRESCRIBED_TESTS');
                                                if (ipPrescribedItems.length > 0) {
                                                    setItems(ipPrescribedItems);
                                                }
                                            }
                                            return;
                                        }

                                        setPatientType(val);
                                        if (!selectedVisitId) {
                                            resetBillingForm();
                                        }
                                    }}
                                    disabled={lockPatientType}
                                    className={`w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded text-xs font-semibold text-slate-800 focus:outline-none focus:border-teal-500 shadow-2xs ${lockPatientType ? 'bg-slate-100 cursor-not-allowed opacity-90' : ''}`}
                                    title={lockPatientType ? `${patientType} mode (locked)` : 'Select Patient Type (OP or IP)'}
                                >
                                    <option value="OP">OP</option>
                                    <option value="IP">IP</option>
                                </select>
                            </div>

                            {/* Section (Only shown in Investigation & Treatment Billing, not pure IP Billing) */}
                            {!(lockPatientType && patientType === 'IP') && (
                                <div>
                                    <label className="block text-[10px] font-bold text-slate-700 uppercase tracking-wider mb-1">Section</label>
                                    <select
                                        value={section}
                                        onChange={(e) => setSection(e.target.value as any)}
                                        className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded text-xs font-semibold text-slate-800 focus:outline-none focus:border-teal-500 shadow-2xs"
                                    >
                                        <option value="ALL">INVESTIGATION & TREATMENT</option>
                                        <option value="INVESTIGATION">INVESTIGATION</option>
                                        <option value="TREATMENT">TREATMENT & PROCEDURES</option>
                                    </select>
                                </div>
                            )}

                            {/* Bill No (Input to type finished bill number to view report/reprint, or shows auto-generated bill no) */}
                            <div>
                                <div className="flex items-center justify-between mb-1">
                                    <label className="block text-[10px] font-bold text-slate-700 uppercase tracking-wider">Bill No</label>
                                    <span className="text-[10px] text-teal-700 font-medium hidden sm:inline">Type & Enter</span>
                                </div>
                                <div className="relative">
                                    <input
                                        type="text"
                                        value={billNo}
                                        onChange={(e) => setBillNo(e.target.value)}
                                        onKeyDown={(e) => {
                                            if (e.key === 'Enter') {
                                                e.preventDefault();
                                                handleSearchFinishedBill(billNo);
                                            }
                                        }}
                                        placeholder="e.g. 117"
                                        className="w-full pl-2.5 pr-8 py-1.5 bg-white border border-teal-300 rounded text-xs font-mono font-bold text-teal-900 focus:outline-none focus:border-teal-600 shadow-2xs"
                                        title="Type finished bill number and press Enter to view/reprint"
                                    />
                                    <button
                                        type="button"
                                        onClick={() => handleSearchFinishedBill(billNo)}
                                        disabled={isSearchingBill}
                                        className="absolute right-1 top-1 bottom-1 px-1.5 text-teal-700 hover:text-teal-900 hover:bg-teal-50 rounded flex items-center justify-center cursor-pointer transition"
                                        title="Search and reprint finished bill (Image 3)"
                                    >
                                        <Search size={13} className={isSearchingBill ? 'animate-spin' : ''} />
                                    </button>
                                </div>
                            </div>

                            {/* Bill Date & Bill Time */}
                            <div>
                                <label className="block text-[10px] font-bold text-slate-700 uppercase tracking-wider mb-1">
                                    {patientType === 'IP' || lockPatientType ? 'Bill Date & Time' : 'Bill Date'}
                                </label>
                                <div className="flex items-center gap-1.5">
                                    <input
                                        type="date"
                                        value={(() => {
                                            const parts = (billDate || '').replace(/\//g, '-').split('-');
                                            if (parts.length === 3 && parts[2].length === 4) {
                                                return `${parts[2]}-${parts[1].padStart(2, '0')}-${parts[0].padStart(2, '0')}`;
                                            }
                                            return format(new Date(), 'yyyy-MM-dd');
                                        })()}
                                        onChange={(e) => {
                                            const val = e.target.value;
                                            if (!val) return;
                                            const [yyyy, mm, dd] = val.split('-');
                                            if (yyyy && mm && dd) {
                                                setBillDate(`${dd}-${mm}-${yyyy}`);
                                            }
                                        }}
                                        className="w-full min-w-0 px-1.5 py-1.5 bg-white border border-slate-300 rounded text-xs font-medium text-slate-800 focus:outline-none focus:border-teal-500 shadow-2xs cursor-pointer"
                                        title="Select Bill Date from calendar"
                                    />
                                    {(patientType === 'IP' || lockPatientType) && (
                                        <input
                                            type="time"
                                            value={billTime}
                                            onChange={(e) => setBillTime(e.target.value)}
                                            className="w-[95px] shrink-0 px-1.5 py-1.5 bg-white border border-teal-300 rounded text-xs font-mono font-bold text-teal-900 focus:outline-none focus:border-teal-600 shadow-2xs cursor-pointer"
                                            title="Expected Discharge / Bill Time (used for 24h room rent calculation)"
                                        />
                                    )}
                                </div>
                            </div>

                            {/* IP / OP No */}
                            <div>
                                <label className="block text-[10px] font-bold text-slate-700 uppercase tracking-wider mb-1">
                                    {patientType === 'IP' ? 'IP / Bed No.' : 'OP No.'}
                                </label>
                                <input
                                    type="text"
                                    value={opIpNo}
                                    placeholder={patientType === 'IP' ? 'e.g. Bed 102-1' : 'e.g. T-1'}
                                    onChange={(e) => setOpIpNo(e.target.value)}
                                    className={`w-full px-2.5 py-1.5 rounded text-xs font-bold focus:outline-none shadow-2xs ${patientType === 'IP'
                                            ? 'bg-amber-50/40 border border-amber-400 text-slate-900 focus:border-amber-500'
                                            : 'bg-white border border-slate-300 text-slate-800 focus:border-teal-500'
                                        }`}
                                />
                            </div>

                            {/* MRD / UHID */}
                            <div>
                                <label className="block text-[10px] font-bold text-slate-700 uppercase tracking-wider mb-1">MRD / UHID No</label>
                                <input
                                    type="text"
                                    value={mrdNo}
                                    readOnly
                                    placeholder="MRD No"
                                    className="w-full px-2.5 py-1.5 bg-slate-100 border border-slate-300 rounded text-xs font-mono font-bold text-slate-700 shadow-2xs"
                                />
                            </div>

                            {/* Age & Sex */}
                            <div>
                                <label className="block text-[10px] font-bold text-slate-700 uppercase tracking-wider mb-1">Age / Sex</label>
                                <input
                                    type="text"
                                    value={ageSex}
                                    placeholder="e.g. 25 Y / M"
                                    onChange={(e) => setAgeSex(e.target.value)}
                                    className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded text-xs font-medium text-slate-800 focus:outline-none focus:border-teal-500 shadow-2xs"
                                />
                            </div>

                            {/* Consulting Doctor */}
                            <div>
                                <label className="block text-[10px] font-bold text-slate-700 uppercase tracking-wider mb-1">Consultant Doctor</label>
                                <input
                                    type="text"
                                    value={referredDr}
                                    onChange={(e) => setReferredDr(e.target.value)}
                                    placeholder="Doctor Name"
                                    className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded text-xs font-medium text-slate-800 focus:outline-none focus:border-teal-500 shadow-2xs"
                                />
                            </div>
                        </div>

                        {/* Patient Name & Place Full Width Row */}
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-2 border-t border-slate-200">
                            <div className="relative">
                                <div className="flex items-center justify-between mb-1">
                                    <label className="block text-[10px] font-bold text-slate-700 uppercase tracking-wider">Patient Name</label>
                                    {selectedPatientId && !selectedVisitId && !selectedAdmissionId && (
                                        <span className="text-[10px] font-bold px-1.5 py-0.2 rounded bg-teal-100 text-teal-800">
                                            Walk-in / Direct
                                        </span>
                                    )}
                                </div>
                                <div className="relative">
                                    <input
                                        type="text"
                                        value={patientName}
                                        placeholder="Select from queue, search name/phone/MRD, or register walk-in"
                                        onChange={(e) => handlePatientNameChange(e.target.value)}
                                        onFocus={() => {
                                            setShowPatientDropdown(true);
                                            if (patientSearchResults.length === 0) {
                                                searchRegisteredPatients(patientName);
                                            }
                                        }}
                                        onBlur={() => {
                                            setTimeout(() => {
                                                if (!showQuickWalkinForm) {
                                                    setShowPatientDropdown(false);
                                                }
                                            }, 180);
                                        }}
                                        className="w-full pl-2.5 pr-8 py-1.5 bg-amber-50/40 border border-amber-400 rounded text-xs font-bold text-slate-900 uppercase focus:outline-none focus:border-amber-500 shadow-2xs"
                                    />
                                    {(patientName || selectedPatientId) && (
                                        <button
                                            type="button"
                                            onMouseDown={(e) => {
                                                e.preventDefault();
                                                handleClearPatientSelection();
                                            }}
                                            className="absolute right-2 top-1/2 -translate-y-1/2 w-5 h-5 flex items-center justify-center rounded-full text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-colors cursor-pointer"
                                            title="Clear selected patient"
                                        >
                                            <X size={13} />
                                        </button>
                                    )}
                                </div>

                                {/* Patient Search & Walk-in Registration Dropdown */}
                                {showPatientDropdown && (
                                    <div
                                        onMouseDown={(e) => e.preventDefault()}
                                        className="absolute top-full left-0 right-0 z-50 mt-1 max-h-72 overflow-y-auto bg-white border border-slate-300 rounded-md shadow-xl divide-y divide-slate-100 text-xs"
                                    >
                                        {isSearchingPatients ? (
                                            <div className="p-3 flex items-center justify-center gap-2 text-slate-500">
                                                <Loader2 size={13} className="animate-spin text-teal-600" />
                                                <span>Searching patients...</span>
                                            </div>
                                        ) : patientSearchResults.length > 0 ? (
                                            patientSearchResults.map((p) => (
                                                <div
                                                    key={p.id}
                                                    onClick={() => handleSelectSearchedPatient(p)}
                                                    className="p-2 hover:bg-teal-50 cursor-pointer flex items-center justify-between gap-2 transition-colors"
                                                >
                                                    <div className="min-w-0">
                                                        <p className="font-bold text-slate-900 truncate uppercase">
                                                            {`${p.firstName || ''} ${p.lastName || ''}`.trim()}
                                                        </p>
                                                        <p className="text-[10px] text-slate-500 truncate">
                                                            {p.phone ? `Ph: ${p.phone}` : 'No phone'}
                                                            {p.age || p.gender ? ` • ${p.age || '-'}Y / ${p.gender || '-'}` : ''}
                                                            {p.address ? ` • ${p.address}` : ''}
                                                        </p>
                                                    </div>
                                                    <span className="shrink-0 font-mono text-[10px] font-bold px-1.5 py-0.5 bg-slate-100 text-slate-700 rounded border border-slate-200">
                                                        {p.patientId}
                                                    </span>
                                                </div>
                                            ))
                                        ) : (
                                            <div className="p-2.5 text-center text-slate-500 text-[11px]">
                                                No existing patient matched{patientName.trim() ? ` "${patientName.trim()}"` : ''}.
                                            </div>
                                        )}

                                        {/* Quick Walk-in Patient Registration */}
                                        {!showQuickWalkinForm ? (
                                            <div className="p-1.5 bg-teal-50/70 flex items-center justify-between gap-2">
                                                <button
                                                    type="button"
                                                    onClick={() => setShowQuickWalkinForm(true)}
                                                    className="w-full py-1.5 px-2.5 bg-teal-700 hover:bg-teal-800 text-white rounded font-semibold flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
                                                >
                                                    <UserPlus size={13} />
                                                    <span>
                                                        {patientName.trim()
                                                            ? `Register "${patientName.trim()}" as Walk-in Patient`
                                                            : 'Register New Walk-in Patient'}
                                                    </span>
                                                </button>
                                            </div>
                                        ) : (
                                            <div className="p-2.5 bg-teal-50/60 space-y-2">
                                                <div className="flex items-center justify-between">
                                                    <span className="font-bold text-teal-900 text-[11px] flex items-center gap-1">
                                                        <UserPlus size={12} />
                                                        Quick Walk-in Registration
                                                    </span>
                                                    <button
                                                        type="button"
                                                        onClick={() => setShowQuickWalkinForm(false)}
                                                        className="text-slate-400 hover:text-rose-600 cursor-pointer"
                                                        title="Close walk-in form"
                                                    >
                                                        <X size={13} />
                                                    </button>
                                                </div>
                                                <div className="grid grid-cols-3 gap-1.5">
                                                    <input
                                                        type="tel"
                                                        maxLength={10}
                                                        value={walkinPhone}
                                                        onChange={(e) => setWalkinPhone(e.target.value.replace(/\D/g, ''))}
                                                        placeholder="10-digit Phone*"
                                                        className="px-2 py-1 bg-white border border-slate-300 rounded text-[11px] focus:outline-none focus:border-teal-600"
                                                    />
                                                    <input
                                                        type="number"
                                                        min={1}
                                                        max={150}
                                                        value={walkinAge}
                                                        onChange={(e) => setWalkinAge(e.target.value)}
                                                        placeholder="Age*"
                                                        className="px-2 py-1 bg-white border border-slate-300 rounded text-[11px] focus:outline-none focus:border-teal-600"
                                                    />
                                                    <select
                                                        value={walkinGender}
                                                        onChange={(e) => setWalkinGender(e.target.value as 'Male' | 'Female' | 'Other')}
                                                        className="px-1.5 py-1 bg-white border border-slate-300 rounded text-[11px] focus:outline-none focus:border-teal-600"
                                                    >
                                                        <option value="Male">Male</option>
                                                        <option value="Female">Female</option>
                                                        <option value="Other">Other</option>
                                                    </select>
                                                </div>
                                                <button
                                                    type="button"
                                                    disabled={isRegisteringWalkin}
                                                    onClick={handleQuickRegisterWalkin}
                                                    className="w-full py-1.5 bg-teal-700 hover:bg-teal-800 disabled:opacity-60 text-white rounded font-bold text-[11px] flex items-center justify-center gap-1.5 cursor-pointer"
                                                >
                                                    {isRegisteringWalkin ? <Loader2 size={12} className="animate-spin" /> : <Check size={12} />}
                                                    <span>Save & Select Walk-in Patient</span>
                                                </button>
                                            </div>
                                        )}
                                    </div>
                                )}
                            </div>

                            <div>
                                <label className="block text-[10px] font-bold text-slate-700 uppercase tracking-wider mb-1">Place / Address</label>
                                <input
                                    type="text"
                                    value={place}
                                    placeholder="Patient City / Address"
                                    onChange={(e) => setPlace(e.target.value)}
                                    className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded text-xs font-medium text-slate-800 focus:outline-none focus:border-teal-500 shadow-2xs"
                                />
                            </div>
                        </div>
                    </div>

                    {/* Right: Split OP Queue & IP Queue (or Single IP Queue in Pure IP Billing Mode) */}
                    {lockPatientType && patientType === 'IP' ? (
                        <div className="lg:col-span-4 bg-slate-50/70 p-2.5 rounded border border-slate-200/90 shadow-2xs flex flex-col h-[185px]">
                            <div className="flex items-center justify-between pb-1.5 border-b border-slate-200 gap-1">
                                <span className="text-xs font-bold text-slate-700 flex items-center gap-1.5 shrink-0">
                                    <Clock size={13} className="text-teal-700" />
                                    <span>IP Queue</span>
                                    <span className="text-[10px] font-bold px-1.5 py-0.2 rounded-full bg-indigo-100 text-indigo-800">
                                        {filteredQueue.length}
                                    </span>
                                </span>
                                <button
                                    type="button"
                                    onClick={fetchQueue}
                                    className="text-[11px] text-teal-700 hover:text-teal-900 font-semibold cursor-pointer shrink-0"
                                    title="Refresh pending queue"
                                >
                                    🔄
                                </button>
                            </div>
                            <div className="py-1">
                                <input
                                    type="text"
                                    value={queueSearch}
                                    onChange={(e) => setQueueSearch(e.target.value)}
                                    placeholder="Search Name / IP No / Test..."
                                    className="w-full border border-slate-200 rounded px-2 py-1 text-xs bg-white focus:outline-none focus:border-teal-500 shadow-2xs"
                                />
                            </div>
                            <div className="flex-1 overflow-y-auto divide-y divide-slate-100 text-xs">
                                {loadingQueue ? (
                                    <p className="text-xs text-slate-400 p-2 text-center">Loading queue...</p>
                                ) : filteredQueue.length === 0 ? (
                                    <p className="text-xs text-slate-400 p-2 text-center italic">No pending IP orders</p>
                                ) : (
                                    filteredQueue.map(renderQueueItem)
                                )}
                            </div>
                        </div>
                    ) : (
                        <div className="lg:col-span-5 grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                            {/* Box 1: OP Queue */}
                            <div className="bg-slate-50/70 p-2.5 rounded border border-emerald-200 shadow-2xs flex flex-col h-[185px]">
                                <div className="flex items-center justify-between pb-1.5 border-b border-emerald-200/80 gap-1">
                                    <span className="text-xs font-bold text-emerald-900 flex items-center gap-1.5 shrink-0">
                                        <Clock size={13} className="text-emerald-700" />
                                        <span>OP Queue</span>
                                        <span className="text-[10px] font-bold px-1.5 py-0.2 rounded-full bg-emerald-100 text-emerald-800">
                                            {opFilteredQueue.length}
                                        </span>
                                    </span>
                                    <button
                                        type="button"
                                        onClick={fetchQueue}
                                        className="text-[11px] text-teal-700 hover:text-teal-900 font-semibold cursor-pointer shrink-0"
                                        title="Refresh pending OP queue"
                                    >
                                        🔄
                                    </button>
                                </div>
                                <div className="py-1">
                                    <input
                                        type="text"
                                        value={opQueueSearch}
                                        onChange={(e) => setOpQueueSearch(e.target.value)}
                                        placeholder="Search OP Name / Token..."
                                        className="w-full border border-slate-200 rounded px-2 py-1 text-xs bg-white focus:outline-none focus:border-emerald-500 shadow-2xs"
                                    />
                                </div>
                                <div className="flex-1 overflow-y-auto divide-y divide-slate-100 text-xs">
                                    {loadingQueue ? (
                                        <p className="text-xs text-slate-400 p-2 text-center">Loading...</p>
                                    ) : opFilteredQueue.length === 0 ? (
                                        <p className="text-xs text-slate-400 p-2 text-center italic">No pending OP orders</p>
                                    ) : (
                                        opFilteredQueue.map(renderQueueItem)
                                    )}
                                </div>
                            </div>

                            {/* Box 2: IP Queue */}
                            <div className="bg-slate-50/70 p-2.5 rounded border border-indigo-200 shadow-2xs flex flex-col h-[185px]">
                                <div className="flex items-center justify-between pb-1.5 border-b border-indigo-200/80 gap-1">
                                    <span className="text-xs font-bold text-indigo-900 flex items-center gap-1.5 shrink-0">
                                        <Clock size={13} className="text-indigo-700" />
                                        <span>IP Queue</span>
                                        <span className="text-[10px] font-bold px-1.5 py-0.2 rounded-full bg-indigo-100 text-indigo-800">
                                            {ipFilteredQueue.length}
                                        </span>
                                    </span>
                                    <button
                                        type="button"
                                        onClick={fetchQueue}
                                        className="text-[11px] text-indigo-700 hover:text-indigo-900 font-semibold cursor-pointer shrink-0"
                                        title="Refresh pending IP queue"
                                    >
                                        🔄
                                    </button>
                                </div>
                                <div className="py-1">
                                    <input
                                        type="text"
                                        value={ipQueueSearch}
                                        onChange={(e) => setIpQueueSearch(e.target.value)}
                                        placeholder="Search IP Name / Bed..."
                                        className="w-full border border-slate-200 rounded px-2 py-1 text-xs bg-white focus:outline-none focus:border-indigo-500 shadow-2xs"
                                    />
                                </div>
                                <div className="flex-1 overflow-y-auto divide-y divide-slate-100 text-xs">
                                    {loadingQueue ? (
                                        <p className="text-xs text-slate-400 p-2 text-center">Loading...</p>
                                    ) : ipFilteredQueue.length === 0 ? (
                                        <p className="text-xs text-slate-400 p-2 text-center italic">No pending IP orders</p>
                                    ) : (
                                        ipFilteredQueue.map(renderQueueItem)
                                    )}
                                </div>
                            </div>
                        </div>
                    )}
                </div>

                {/* ── Section 1.5: IP Stay Financial Summary Cards (Clean Theme) ── */}
                {patientType === 'IP' && selectedAdmissionId && (
                    <div className="space-y-2">
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                            {/* Card 1: Total Running Stay Costs */}
                            <div className="bg-white border border-slate-200 rounded p-2.5 shadow-2xs flex items-center justify-between">
                                <div>
                                    <span className="text-xs font-semibold text-slate-700 flex items-center gap-1.5">
                                        <Building size={13} className="text-slate-500" /> Total IP Stay Costs
                                    </span>
                                    <div className="text-lg font-bold font-mono text-slate-900 mt-0.5">
                                        ₹{(totalStayCost > 0 ? totalStayCost : grossAmount).toLocaleString('en-IN')}
                                    </div>
                                    <p className="text-[11px] text-slate-500 mt-0.5 font-medium">Room + Meds + Lab + Procedures</p>
                                </div>
                                <div className="w-8 h-8 rounded bg-slate-100 border border-slate-200 text-slate-600 flex items-center justify-center shrink-0">
                                    <Building size={16} />
                                </div>
                            </div>

                            {/* Card 2: Advance Paid */}
                            <div className="bg-white border border-slate-200 rounded p-2.5 shadow-2xs flex items-center justify-between">
                                <div>
                                    <span className="text-xs font-semibold text-slate-700 flex items-center gap-1.5">
                                        <Wallet size={13} className="text-teal-600" /> Advance Paid
                                    </span>
                                    <div className="text-lg font-bold font-mono text-teal-700 mt-0.5">
                                        ₹{totalAdvancePaid.toLocaleString('en-IN')}
                                    </div>
                                    <div className="flex items-center gap-2 mt-0.5">
                                        <span className="text-[11px] text-slate-500 font-medium">
                                            {advanceRequests.length} receipt{advanceRequests.length !== 1 ? 's' : ''} logged
                                        </span>
                                        {advanceRequests.length > 0 && (
                                            <button
                                                type="button"
                                                onClick={() => setShowAdvanceHistoryModal(true)}
                                                className="text-[11px] text-teal-700 hover:text-teal-800 font-semibold underline cursor-pointer flex items-center gap-0.5"
                                            >
                                                <History size={10} /> View History
                                            </button>
                                        )}
                                    </div>
                                </div>
                                <div className="w-8 h-8 rounded bg-teal-50 border border-teal-200 text-teal-700 flex items-center justify-center shrink-0">
                                    <Wallet size={16} />
                                </div>
                            </div>

                            {/* Card 3: Balance Due */}
                            <div className={`bg-white border rounded p-2.5 shadow-2xs flex items-center justify-between ${((totalStayCost > 0 ? totalStayCost : grossAmount) - totalAdvancePaid) > 0 ? 'border-amber-200 bg-amber-50/10' : 'border-emerald-200 bg-emerald-50/10'
                                }`}>
                                <div>
                                    <span className={`text-xs font-semibold flex items-center gap-1.5 ${((totalStayCost > 0 ? totalStayCost : grossAmount) - totalAdvancePaid) > 0 ? 'text-amber-800' : 'text-emerald-800'
                                        }`}>
                                        <IndianRupee size={13} className={((totalStayCost > 0 ? totalStayCost : grossAmount) - totalAdvancePaid) > 0 ? 'text-amber-600' : 'text-emerald-600'} /> Balance Due
                                    </span>
                                    <div className={`text-lg font-bold font-mono mt-0.5 ${((totalStayCost > 0 ? totalStayCost : grossAmount) - totalAdvancePaid) > 0 ? 'text-amber-700' : 'text-emerald-700'
                                        }`}>
                                        ₹{Math.max(0, (totalStayCost > 0 ? totalStayCost : grossAmount) - totalAdvancePaid).toLocaleString('en-IN')}
                                    </div>
                                    <p className="text-[11px] text-slate-500 mt-0.5 font-medium">
                                        {((totalStayCost > 0 ? totalStayCost : grossAmount) - totalAdvancePaid) > 0 ? 'Pending to collect at discharge' : 'Fully settled / Nil balance'}
                                    </p>
                                </div>
                                <div className={`w-8 h-8 rounded border flex items-center justify-center shrink-0 ${((totalStayCost > 0 ? totalStayCost : grossAmount) - totalAdvancePaid) > 0 ? 'bg-amber-50 border-amber-200 text-amber-700' : 'bg-emerald-50 border-emerald-200 text-emerald-700'
                                    }`}>
                                    <IndianRupee size={16} />
                                </div>
                            </div>
                        </div>

                        {/* Active Billing Mode & Tally Banner */}
                        <div className="bg-slate-50 border border-slate-200 px-3 py-1.5 rounded text-xs flex flex-wrap items-center justify-between gap-2 shadow-2xs">
                            <div className="flex items-center gap-2 flex-wrap">
                                <span className="font-bold text-slate-700">Currently Billing:</span>
                                <span className="font-extrabold px-2 py-0.5 rounded text-xs bg-teal-100 text-teal-900 border border-teal-300">
                                    {ipBillingAction === 'PRESCRIBED_TESTS'
                                        ? `Doctor Prescribed Tests & Treatments (${items.length} items)`
                                        : ipBillingAction === 'ADVANCE'
                                            ? `Inpatient Advance Deposit`
                                            : `Full Stay Settlement (${items.filter(it => settlementSelectedIds.has(it.id)).length} of ${items.length} Items Selected)`}
                                </span>
                                <span className="text-slate-500 text-[11px]">
                                    {ipBillingAction === 'PRESCRIBED_TESTS'
                                        ? '• Tallied with Queued Tests'
                                        : ipBillingAction === 'ADVANCE'
                                            ? '• Credited towards total stay charges'
                                            : '• Tick items below to choose what to pay now'}
                                </span>
                            </div>
                            <div className="flex items-center gap-4 text-xs flex-wrap">
                                <div>
                                    <span className="text-slate-500 mr-1.5 font-medium">Selected Total:</span>
                                    <span className="font-mono font-bold text-slate-900">₹{grossAmount.toLocaleString('en-IN')}</span>
                                </div>
                                {(ipBillingAction === 'PRESCRIBED_TESTS' || ipBillingAction === 'SETTLEMENT') && totalAdvancePaid > 0 && (
                                    refundAmount > 0 ? (
                                        <div className="flex items-center gap-1.5 font-bold text-xs bg-amber-100 text-amber-950 border border-amber-400 px-3 py-1 rounded shadow-2xs">
                                            <span className="text-amber-800">★ Excess Advance:</span>
                                            <span className="font-extrabold text-amber-950">Refund ₹{refundAmount.toLocaleString('en-IN')} to Patient</span>
                                        </div>
                                    ) : (
                                        <div className="flex items-center gap-2 font-bold text-xs bg-emerald-50 text-emerald-900 border border-emerald-300 px-2.5 py-1 rounded shadow-2xs">
                                            <span>Auto-Deducted from Advance: -₹{advanceAdjusted.toLocaleString('en-IN')}</span>
                                            {effectiveReceivable === 0 && (
                                                <span className="text-emerald-700 text-[11px] font-semibold">(100% Covered • Wallet Bal: ₹{(totalAdvancePaid - advanceAdjusted).toLocaleString('en-IN')})</span>
                                            )}
                                        </div>
                                    )
                                )}
                                <div className="border-l border-slate-300 pl-3">
                                    {refundAmount > 0 ? (
                                        <>
                                            <span className="text-amber-800 font-bold mr-1.5">Refund to Patient:</span>
                                            <span className="font-mono font-black text-sm text-amber-700">₹{refundAmount.toFixed(2)}</span>
                                        </>
                                    ) : (
                                        <>
                                            <span className="text-slate-700 font-bold mr-1.5">Amount To Collect:</span>
                                            <span className="font-mono font-black text-sm text-teal-800">₹{effectiveReceivable.toFixed(2)}</span>
                                        </>
                                    )}
                                </div>
                            </div>
                        </div>
                    </div>
                )}

                {/* ── Section 2: Prescribed Tests Table with Remove Feature ── */}
                <div className="border border-slate-200 rounded shadow-2xs">
                    {patientType === 'IP' && (
                        <div className="bg-slate-100/90 border-b border-slate-200 px-3 py-1.5 flex flex-wrap items-center justify-between gap-1 text-xs">
                            <span className="font-bold text-slate-800 flex items-center gap-1.5 flex-wrap">
                                <FileText size={14} className="text-slate-600" />
                                <span>
                                    {ipBillingAction === 'PRESCRIBED_TESTS'
                                        ? `Prescribed Tests & Treatments to Bill (${items.length} items)`
                                        : ipBillingAction === 'SETTLEMENT'
                                            ? `Inpatient Stay Running Bill Breakdown • 7 Clinical Heads`
                                            : `Advance Deposit Collection`}
                                </span>
                                {ipBillingAction === 'SETTLEMENT' && (
                                    <span className="text-[11px] font-bold text-teal-800 bg-teal-50 px-2 py-0.5 rounded border border-teal-200">
                                        {items.filter(it => !it.isAlreadyPaid && settlementSelectedIds.has(it.id)).length} of {items.filter(it => !it.isAlreadyPaid).length} Selected (₹{grossAmount.toLocaleString('en-IN')})
                                    </span>
                                )}
                            </span>
                            {loadingPatient && (
                                <span className="flex items-center gap-1.5 text-[11px] font-bold text-teal-800 bg-teal-100/90 px-2.5 py-0.5 rounded-full border border-teal-300 animate-pulse">
                                    <Loader2 size={12} className="animate-spin text-teal-700 shrink-0" />
                                    Loading live orders for {patientName || 'patient'}...
                                </span>
                            )}
                        </div>
                    )}
                    {patientType === 'OP' && loadingPatient && (
                        <div className="bg-teal-50 border-b border-teal-200 px-3 py-1.5 flex items-center justify-between text-xs text-teal-800 font-bold animate-pulse">
                            <span className="flex items-center gap-1.5">
                                <Loader2 size={13} className="animate-spin text-teal-700 shrink-0" />
                                Loading prescribed tests & treatments for {patientName || 'patient'}...
                            </span>
                        </div>
                    )}
                    {/* Table Header & Rows */}
                    <div className="overflow-visible">
                        <table className="w-full border-collapse text-xs">
                            <thead>
                                <tr className="bg-slate-100/90 border-b border-slate-200 text-slate-700 font-bold uppercase text-[11px] text-left">
                                    {patientType === 'IP' && ipBillingAction === 'SETTLEMENT' && (
                                        <th className="py-2 px-2 w-10 text-center">
                                            <input
                                                type="checkbox"
                                                checked={items.filter(it => !it.isAlreadyPaid).length > 0 && items.filter(it => !it.isAlreadyPaid).every(it => settlementSelectedIds.has(it.id))}
                                                onChange={(e) => {
                                                    if (e.target.checked) {
                                                        setSettlementSelectedIds(new Set(items.filter(it => !it.isAlreadyPaid).map(it => it.id)));
                                                    } else {
                                                        setSettlementSelectedIds(new Set());
                                                    }
                                                }}
                                                className="w-4 h-4 accent-teal-700 cursor-pointer rounded"
                                                title="Select all / Unselect all"
                                            />
                                        </th>
                                    )}
                                    <th className="py-2 px-3 w-12 text-center">S.No</th>
                                    <th className="py-2 px-3">Description</th>
                                    {patientType === 'IP' && selectedAdmissionId ? (
                                        <>
                                            <th className="py-2 px-3 w-24 text-right">Days/Qty</th>
                                            <th className="py-2 px-3 w-28 text-right">Rate (₹)</th>
                                        </>
                                    ) : (
                                        <th className="py-2 px-3 w-64">Remarks</th>
                                    )}
                                    <th className="py-2 px-3 w-32 text-right">Amount (₹)</th>
                                    <th className="py-2 px-3 w-16 text-center">Action</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-200 font-medium text-slate-800">
                                {loadingPatient ? (
                                    <tr>
                                        <td colSpan={patientType === 'IP' && ipBillingAction === 'SETTLEMENT' ? 6 : 5} className="py-10 text-center bg-teal-50/20">
                                            <div className="flex flex-col items-center justify-center gap-2 py-3">
                                                <Loader2 size={24} className="animate-spin text-teal-600" />
                                                <span className="text-xs font-bold text-teal-900">
                                                    Loading Prescribed Tests & Treatments for {patientName || 'selected patient'}...
                                                </span>
                                                <span className="text-[11px] text-slate-400">Fetching diagnostic orders and doctor prescriptions</span>
                                            </div>
                                        </td>
                                    </tr>
                                ) : items.length === 0 ? (
                                    <tr>
                                        <td colSpan={patientType === 'IP' && ipBillingAction === 'SETTLEMENT' ? 6 : 5} className="py-6 text-center text-slate-400 italic">
                                            {patientType === 'IP' && selectedAdmissionId
                                                ? 'No itemized charges or pending tests logged for this inpatient stay.'
                                                : 'No tests in current bill. Select a patient from the queue or search catalog below.'}
                                        </td>
                                    </tr>
                                ) : (
                                    items.map((item, index) => {
                                        const isSettlement = patientType === 'IP' && ipBillingAction === 'SETTLEMENT';
                                        const isIpGrouped = patientType === 'IP' && Boolean(selectedAdmissionId);
                                        const isSelected = settlementSelectedIds.has(item.id);
                                        const hasSubItems = Array.isArray(item.subItems) && item.subItems.length > 0;
                                        const isExpanded = hasSubItems && expandedBreakdownIds.has(item.id);
                                        const colCount = isSettlement ? (isIpGrouped ? 7 : 6) : (isIpGrouped ? 6 : 5);
                                        const currentSection = item.billSection || (item.category === 'Treatment' || item.category === 'Procedure' ? 'PROCEDURE CHARGES' : item.category === 'Investigation' ? 'INVESTIGATIONS' : 'Others');
                                        const prevItem = index > 0 ? items[index - 1] : null;
                                        const prevSection = prevItem ? (prevItem.billSection || (prevItem.category === 'Treatment' || prevItem.category === 'Procedure' ? 'PROCEDURE CHARGES' : prevItem.category === 'Investigation' ? 'INVESTIGATIONS' : 'Others')) : null;
                                        const showSectionHeader = isIpGrouped && currentSection !== prevSection;
                                        return (
                                            <React.Fragment key={item.id}>
                                                {showSectionHeader && (
                                                    <tr className="bg-slate-100/90 border-y border-slate-300">
                                                        {isSettlement && <td className="py-1 px-2"></td>}
                                                        <td className="py-1 px-3"></td>
                                                        <td colSpan={isIpGrouped ? 5 : 4} className="py-1 px-3 font-extrabold text-[11px] uppercase tracking-wider text-slate-900 underline">
                                                            {currentSection}
                                                        </td>
                                                    </tr>
                                                )}
                                                <tr
                                                    className={`transition-colors ${isSettlement && !isSelected
                                                            ? 'opacity-40 bg-slate-50'
                                                            : 'hover:bg-slate-50'
                                                        }`}
                                                >
                                                    {isSettlement && (
                                                        <td className="py-2 px-2 text-center" onClick={(e) => e.stopPropagation()}>
                                                            <input
                                                                type="checkbox"
                                                                disabled={Boolean(item.isAlreadyPaid)}
                                                                checked={!item.isAlreadyPaid && isSelected}
                                                                onChange={() => {
                                                                    if (item.isAlreadyPaid) return;
                                                                    setSettlementSelectedIds(prev => {
                                                                        const next = new Set(prev);
                                                                        if (next.has(item.id)) {
                                                                            next.delete(item.id);
                                                                        } else {
                                                                            next.add(item.id);
                                                                        }
                                                                        return next;
                                                                    });
                                                                }}
                                                                className={`w-4 h-4 accent-teal-700 rounded ${item.isAlreadyPaid ? 'cursor-not-allowed opacity-50' : 'cursor-pointer'}`}
                                                                title={item.isAlreadyPaid ? 'Already paid in OP / Investigation Billing (excluded from total)' : (isSelected ? 'Selected for payment' : 'Excluded from payment')}
                                                            />
                                                        </td>
                                                    )}
                                                    <td className="py-2 px-3 text-center font-bold text-slate-400">
                                                        {index + 1}
                                                    </td>
                                                    <td
                                                        className={`py-2 px-3 font-bold text-slate-900 ${hasSubItems ? 'cursor-pointer hover:text-teal-800 select-none' : ''}`}
                                                        onClick={() => {
                                                            if (!hasSubItems) return;
                                                            setExpandedBreakdownIds(prev => {
                                                                const next = new Set(prev);
                                                                if (next.has(item.id)) {
                                                                    next.delete(item.id);
                                                                } else {
                                                                    next.add(item.id);
                                                                }
                                                                return next;
                                                            });
                                                        }}
                                                    >
                                                        <div className="flex items-center gap-1.5 flex-wrap">
                                                            {hasSubItems && (
                                                                isExpanded ? <ChevronDown size={14} className="text-teal-700 shrink-0" /> : <ChevronRight size={14} className="text-teal-700 shrink-0" />
                                                            )}
                                                            <span>{item.testName}</span>
                                                            {item.subLabel && (
                                                                <span className="text-[10px] font-bold uppercase text-slate-600 ml-auto pr-2">
                                                                    {item.subLabel}
                                                                </span>
                                                            )}

                                                            {item.category && item.category !== 'Investigation' && item.category !== 'Treatment' && (
                                                                <span className="text-[9px] font-extrabold uppercase px-1.5 py-0.2 bg-indigo-50 text-indigo-700 border border-indigo-200 rounded shrink-0">
                                                                    {item.category}
                                                                </span>
                                                            )}
                                                            {hasSubItems && (
                                                                <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded border flex items-center gap-1 transition-colors ${isExpanded ? 'bg-teal-100 text-teal-900 border-teal-300' : 'bg-slate-100 text-slate-600 border-slate-300 hover:bg-teal-50 hover:text-teal-800'
                                                                    }`}>
                                                                    {isExpanded ? 'Hide Doctor Breakdown' : 'Click for Doctor Details'}
                                                                </span>
                                                            )}
                                                        </div>
                                                    </td>
                                                    {patientType === 'IP' && selectedAdmissionId ? (
                                                        <>
                                                            <td className="py-1.5 px-3 text-right font-mono text-slate-700 font-semibold">
                                                                {item.id.startsWith('new-') ? (
                                                                    <input
                                                                        type="number"
                                                                        min="0.5"
                                                                        step="0.5"
                                                                        value={item.daysQty ?? 1}
                                                                        onChange={(e) => {
                                                                            const qty = Math.max(0.5, parseFloat(e.target.value) || 1);
                                                                            const updated = [...items];
                                                                            updated[index].daysQty = qty;
                                                                            const unitRate = Number(updated[index].rate ?? 0);
                                                                            if (unitRate > 0) {
                                                                                updated[index].cost = Math.round(qty * unitRate * 100) / 100;
                                                                            }
                                                                            setItems(updated);
                                                                        }}
                                                                        className="w-16 px-1.5 py-0.5 border border-teal-300 focus:border-teal-600 rounded text-right font-mono font-bold text-slate-900 bg-white text-xs focus:outline-none"
                                                                        title="Edit Days / Qty / Hours"
                                                                    />
                                                                ) : (
                                                                    Number(item.daysQty || 1).toFixed(1)
                                                                )}
                                                            </td>
                                                            <td className="py-1.5 px-3 text-right font-mono text-slate-700 font-semibold">
                                                                {Number(item.rate ?? item.cost ?? 0).toFixed(2)}
                                                            </td>
                                                        </>
                                                    ) : (
                                                        <td className="py-1 px-2">
                                                            <input
                                                                type="text"
                                                                value={item.remarks || ''}
                                                                placeholder="Remarks..."
                                                                onChange={(e) => {
                                                                    const updated = [...items];
                                                                    updated[index].remarks = e.target.value;
                                                                    setItems(updated);
                                                                }}
                                                                className="w-full px-2 py-1 border border-slate-200 hover:border-slate-300 focus:border-teal-500 rounded text-xs focus:outline-none bg-white"
                                                            />
                                                        </td>
                                                    )}
                                                    <td className="py-1.5 px-2 text-right">
                                                        {item.category === 'Interim Advance' || item.id.startsWith('adv-') || !item.isDoctorPrescribed || item.isEditableAmount || String(item.category || '').toLowerCase() === 'outsourced' ? (
                                                            <div className="flex items-center justify-end gap-1">
                                                                <span className="text-slate-400 font-mono text-[11px]">₹</span>
                                                                <input
                                                                    type="number"
                                                                    min="0"
                                                                    step="10"
                                                                    value={item.cost === 0 ? '' : item.cost}
                                                                    placeholder="Enter ₹"
                                                                    onChange={(e) => {
                                                                        const val = parseFloat(e.target.value) || 0;
                                                                        const updated = [...items];
                                                                        updated[index].cost = val;
                                                                        setItems(updated);
                                                                    }}
                                                                    className="w-24 px-2 py-1 border-2 border-teal-500 focus:border-teal-700 rounded text-right font-mono font-bold text-slate-900 bg-teal-50/40 text-xs focus:outline-none shadow-2xs"
                                                                    title="Enter test / advance amount"
                                                                />
                                                            </div>
                                                        ) : (
                                                            <span className={`font-mono font-bold pr-1 ${item.isAlreadyPaid ? 'text-slate-400 line-through' : 'text-slate-900'}`}>
                                                                {Number(item.cost).toFixed(2)}
                                                            </span>
                                                        )}
                                                    </td>
                                                    <td className="py-1 px-2 text-center">
                                                        {item.isAlreadyPaid ? (
                                                            <span className="text-[10px] font-bold text-emerald-700">Paid</span>
                                                        ) : (
                                                            <button
                                                                type="button"
                                                                onClick={() => handleRemoveTest(index)}
                                                                className="w-7 h-7 mx-auto flex items-center justify-center text-rose-500 hover:text-white hover:bg-rose-500 rounded-full transition-colors cursor-pointer border border-rose-200 hover:border-rose-500 shadow-2xs"
                                                                title="Patient declined this test. Click ✕ to remove"
                                                            >
                                                                <X size={14} className="stroke-[2.5]" />
                                                            </button>
                                                        )}
                                                    </td>
                                                </tr>
                                                {isExpanded && item.subItems && (
                                                    <tr>
                                                        <td colSpan={colCount} className="bg-teal-50/30 px-4 py-2 border-y border-teal-200">
                                                            <div className="flex flex-wrap items-center gap-2 text-[11px]">
                                                                <span className="font-bold text-slate-700 flex items-center gap-1">
                                                                    <Stethoscope size={12} className="text-teal-700" />
                                                                    Doctor-wise Total:
                                                                </span>
                                                                {(Array.isArray(item.doctorSummary) && item.doctorSummary.length > 0
                                                                    ? item.doctorSummary
                                                                    : item.subItems.map((v: any) => ({
                                                                        doctorName: v.doctorName,
                                                                        visitsCount: 1,
                                                                        totalFee: v.fee
                                                                    }))
                                                                ).map((ds: any, dIdx: number) => (
                                                                    <span key={dIdx} className="px-2 py-0.5 bg-white border border-teal-200 rounded font-semibold text-slate-800 shadow-2xs">
                                                                        {ds.doctorName} ({ds.visitsCount}×): <strong className="font-mono text-teal-800">₹{Number(ds.totalFee || 0).toFixed(2)}</strong>
                                                                    </span>
                                                                ))}
                                                            </div>
                                                        </td>
                                                    </tr>
                                                )}
                                            </React.Fragment>
                                        );
                                    })
                                )}

                                {/* Quick Add row */}
                                <tr className="bg-teal-50/40 border-t border-teal-200">
                                    <td className="py-2 px-3 text-center font-bold text-teal-800">
                                        {items.length + 1}
                                    </td>
                                    <td colSpan={patientType === 'IP' && ipBillingAction === 'SETTLEMENT' ? 5 : 4} className="p-1 relative">
                                        <div className="relative">
                                            <input
                                                type="text"
                                                value={addTestSearch}
                                                onChange={(e) => {
                                                    setAddTestSearch(e.target.value);
                                                    setShowCatalogDropdown(true);
                                                }}
                                                onFocus={() => setShowCatalogDropdown(true)}
                                                onClick={() => setShowCatalogDropdown(true)}
                                                onBlur={() => setTimeout(() => setShowCatalogDropdown(false), 150)}
                                                onKeyDown={(e) => {
                                                    if (e.key === 'Escape') {
                                                        setAddTestSearch('');
                                                        setShowCatalogDropdown(false);
                                                    } else if (e.key === 'Enter' && addTestSearch.trim()) {
                                                        e.preventDefault();
                                                        if (filteredMasterTests.length > 0) {
                                                            handleAddCatalogTest(filteredMasterTests[0]);
                                                        } else {
                                                            handleAddCustomTest(addTestSearch);
                                                        }
                                                    }
                                                }}
                                                placeholder={
                                                    lockPatientType && patientType === 'IP'
                                                        ? '+ Click or type to add Monitor, Nurse Fee, Doctor Fee, Procedure, Test, Room, or any Charge...'
                                                        : '+ Click or type here to add another diagnostic test...'
                                                }
                                                className="w-full bg-white border border-teal-300 rounded pl-3 pr-8 py-1.5 text-xs font-medium text-slate-900 focus:outline-none focus:ring-1 focus:ring-teal-600"
                                            />

                                            {/* Clear / Cancel (X) button inside field box */}
                                            {(addTestSearch || showCatalogDropdown) && (
                                                <button
                                                    type="button"
                                                    onMouseDown={(e) => {
                                                        e.preventDefault();
                                                        setAddTestSearch('');
                                                        setShowCatalogDropdown(false);
                                                    }}
                                                    className="absolute right-2 top-1/2 -translate-y-1/2 w-5 h-5 flex items-center justify-center rounded-full text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-colors cursor-pointer"
                                                    title="Clear & close"
                                                >
                                                    <X size={13} />
                                                </button>
                                            )}

                                            {/* Full Catalog Dropdown + IP Category Tabs + Type-to-Filter + Custom Add */}
                                            {showCatalogDropdown && (filteredMasterTests.length > 0 || addTestSearch.trim() || (lockPatientType && patientType === 'IP')) && (
                                                <div className="absolute top-full left-0 right-0 z-50 mt-1 max-h-72 overflow-y-auto bg-white border border-slate-300 rounded shadow-xl divide-y divide-slate-100">
                                                    {/* Multi-select header bar */}
                                                    <div
                                                        onMouseDown={(e) => e.preventDefault()}
                                                        className="sticky top-0 z-20 bg-slate-50 border-b border-slate-200 px-3 py-1.5 flex items-center justify-between text-[11px]"
                                                    >
                                                        <span className="font-semibold text-slate-600">
                                                            Click tests to select multiple ({items.length} added)
                                                        </span>
                                                        <button
                                                            type="button"
                                                            onMouseDown={(e) => {
                                                                e.preventDefault();
                                                                setAddTestSearch('');
                                                                setShowCatalogDropdown(false);
                                                            }}
                                                            className="px-2.5 py-0.5 bg-teal-700 hover:bg-teal-800 text-white font-bold rounded text-[10px] cursor-pointer transition-colors"
                                                        >
                                                            Done
                                                        </button>
                                                    </div>
                                                    {lockPatientType && patientType === 'IP' && (
                                                        <div
                                                            onMouseDown={(e) => e.preventDefault()}
                                                            className="sticky top-[29px] z-10 bg-slate-50 border-b border-slate-200 px-2 py-1.5 flex flex-wrap gap-1"
                                                        >
                                                            {([
                                                                { key: 'ALL', label: 'All' },
                                                                { key: 'EQUIPMENTS', label: 'Equipments (Monitor)' },
                                                                { key: 'NURSING CHARGE', label: 'Nurse Fee' },
                                                                { key: 'PROFESSIONAL CHARGES', label: 'Doctor Fee' },
                                                                { key: 'PROCEDURE CHARGES', label: 'Procedures' },
                                                                { key: 'INVESTIGATIONS', label: 'Tests' },
                                                                { key: 'ROOM CHARGES', label: 'Room' },
                                                                { key: 'Others', label: 'Others' }
                                                            ] as const).map(tab => (
                                                                <button
                                                                    key={tab.key}
                                                                    type="button"
                                                                    onClick={() => setIpCatalogFilter(tab.key)}
                                                                    className={`px-2 py-0.5 rounded text-[10px] font-bold transition-colors cursor-pointer ${ipCatalogFilter === tab.key
                                                                        ? 'bg-teal-700 text-white'
                                                                        : 'bg-white text-slate-600 border border-slate-300 hover:bg-teal-50 hover:text-teal-800'
                                                                    }`}
                                                                >
                                                                    {tab.label}
                                                                </button>
                                                            ))}
                                                        </div>
                                                    )}
                                                    {filteredMasterTests.map((test) => {
                                                        const pricing = resolveCatalogItemPricing(test);
                                                        const isSelected = items.some(
                                                            (it) => (it.testName || '').toLowerCase() === (test.testName || '').toLowerCase() && !it.isAlreadyPaid
                                                        );
                                                        return (
                                                            <div
                                                                key={test.id}
                                                                onMouseDown={(e) => {
                                                                    e.preventDefault();
                                                                    handleAddCatalogTest(test, true);
                                                                }}
                                                                className={`p-2 cursor-pointer flex items-center justify-between text-xs transition-colors ${
                                                                    isSelected
                                                                        ? 'bg-teal-50/80 hover:bg-teal-100/70'
                                                                        : 'hover:bg-teal-50'
                                                                }`}
                                                            >
                                                                <div className="flex items-center gap-2.5 min-w-0">
                                                                    <input
                                                                        type="checkbox"
                                                                        checked={isSelected}
                                                                        readOnly
                                                                        className="w-3.5 h-3.5 rounded border-slate-300 text-teal-700 accent-teal-700 pointer-events-none shrink-0"
                                                                    />
                                                                    <div className="min-w-0">
                                                                        <p className={`font-bold truncate ${isSelected ? 'text-teal-900' : 'text-slate-900'}`}>{test.testName}</p>
                                                                        <span className="text-[10px] text-slate-500">
                                                                            {test.category}{test.billSection ? ` • ${test.billSection}` : ''}{test.code ? ` • ${test.code}` : ''}
                                                                        </span>
                                                                    </div>
                                                                </div>
                                                                <span className="font-mono font-bold text-teal-900 text-right shrink-0 ml-2">
                                                                    {pricing.total > 0
                                                                        ? (pricing.isRoomBased && pricing.qty > 1
                                                                            ? `₹${pricing.rate}/d × ${pricing.qty}d = ₹${pricing.total}`
                                                                            : `₹${pricing.total}`)
                                                                        : 'Enter ₹'}
                                                                </span>
                                                            </div>
                                                        );
                                                    })}
                                                    {addTestSearch.trim() && !filteredMasterTests.some(
                                                        t => (t.testName || '').toLowerCase() === addTestSearch.trim().toLowerCase()
                                                    ) && (
                                                        <div
                                                            onMouseDown={(e) => {
                                                                e.preventDefault();
                                                                handleAddCustomTest(addTestSearch);
                                                            }}
                                                            className="p-2 bg-teal-50/70 hover:bg-teal-100 cursor-pointer flex items-center justify-between text-xs text-teal-900 font-semibold transition-colors"
                                                        >
                                                            <span className="flex items-center gap-1.5">
                                                                <Plus size={13} />
                                                                Add &quot;{addTestSearch.trim()}&quot; as custom test / procedure
                                                            </span>
                                                            <span className="text-[10px] font-normal text-teal-700">Enter ₹ manually</span>
                                                        </div>
                                                    )}
                                                </div>
                                            )}
                                        </div>
                                    </td>
                                </tr>
                            </tbody>
                        </table>
                    </div>

                    {/* Declined / Removed by Patient Pills */}
                    {removedItems.length > 0 && (
                        <div className="bg-slate-50 border-t border-slate-200 p-2 space-y-1 text-xs">
                            <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider block">
                                Tests Removed by Patient ({removedItems.length}) — Click to Re-add:
                            </span>
                            <div className="flex flex-wrap gap-2">
                                {removedItems.map((rItem) => (
                                    <button
                                        key={rItem.id}
                                        type="button"
                                        onClick={() => handleRestoreTest(rItem)}
                                        className="px-2 py-0.5 bg-white hover:bg-emerald-50 text-slate-700 hover:text-emerald-800 border border-slate-300 hover:border-emerald-400 rounded text-xs font-medium transition cursor-pointer flex items-center gap-1.5 shadow-2xs"
                                        title="Click to restore to bill"
                                    >
                                        <span className="line-through text-slate-400">{rItem.testName}</span>
                                        <span className="font-mono font-bold text-slate-500">₹{rItem.cost}</span>
                                        <span className="text-emerald-700 font-bold text-[11px]">+ Restore</span>
                                    </button>
                                ))}
                            </div>
                        </div>
                    )}
                </div>

                {/* ── Section 3: Split Payments (Exact match to Image 2 OP Registration Theme) ── */}
                <div className="bg-slate-50/70 p-3.5 rounded border border-slate-200/90 shadow-2xs space-y-3">

                    {/* Top Row: Discount, Amount Receivable & Amount Received */}
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-2.5 border-b border-slate-200">
                        {/* Discount Fields (Amount ₹) */}
                        <div className="flex items-center gap-2.5 text-xs">
                            <div className="flex items-center gap-1.5">
                                <span className="font-semibold text-slate-700">Discount (₹):</span>
                                <input
                                    type="number"
                                    min="0"
                                    value={discountAmount || ''}
                                    placeholder="0"
                                    onChange={(e) => {
                                        const raw = Math.max(0, Number(e.target.value) || 0);
                                        const val = grossAmount > 0 ? Math.min(grossAmount, raw) : raw;
                                        setDiscountPercent(0);
                                        setDiscountAmount(val);
                                    }}
                                    className="w-24 bg-white border border-slate-300 rounded px-2 py-1 text-xs font-mono font-bold text-right focus:outline-none focus:border-teal-500 shadow-2xs"
                                />
                            </div>
                            {discountAmount > 0 && (
                                <span className="font-mono font-bold text-rose-600">
                                    - ₹{calculatedDiscountAmount.toFixed(2)}
                                </span>
                            )}
                            <input
                                type="text"
                                value={discountRemarks}
                                onChange={(e) => setDiscountRemarks(e.target.value)}
                                placeholder="Discount remarks (optional)"
                                className="bg-white border border-slate-300 rounded px-2.5 py-1 text-xs text-slate-700 w-48 focus:outline-none focus:border-teal-500 shadow-2xs"
                            />
                        </div>

                        {/* Amount Receivable and Amount Received (Right-aligned, Image 2 style) */}
                        <div className="flex items-center gap-4 text-xs flex-wrap">
                            <div className="flex items-center gap-2">
                                {refundAmount > 0 ? (
                                    <>
                                        <span className="font-bold text-amber-800">Refund to Patient:</span>
                                        <span className="font-mono font-black text-amber-700 text-sm">
                                            ₹{refundAmount.toFixed(2)}
                                        </span>
                                    </>
                                ) : (
                                    <>
                                        <span className="font-bold text-slate-800">Amount Receivable</span>
                                        <span className="font-mono font-bold text-slate-900 text-sm">
                                            {effectiveReceivable.toFixed(2)}
                                        </span>
                                        {patientType === 'IP' && totalAdvancePaid > 0 && effectiveReceivable === 0 && (
                                            <span className="text-emerald-700 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded text-[11px] font-bold">
                                                ✓ Covered 100% by Advance (Wallet Bal: ₹{(totalAdvancePaid - advanceAdjusted).toLocaleString('en-IN')})
                                            </span>
                                        )}
                                    </>
                                )}
                            </div>
                            <div className="flex items-center gap-2">
                                <span className="font-bold text-slate-800">{refundAmount > 0 ? 'Refund Amount' : 'Amount Received'}</span>
                                <input
                                    type="text"
                                    value={refundAmount > 0 ? refundAmount.toFixed(2) : amountReceivedInput}
                                    readOnly={paymentModeOption === 'Single' || (patientType === 'IP' && effectiveReceivable === 0) || refundAmount > 0}
                                    onChange={(e) => setAmountReceivedInput(e.target.value)}
                                    className={`w-28 bg-white border rounded px-2 py-1 text-xs font-mono font-bold text-right focus:outline-none shadow-2xs ${refundAmount > 0 ? 'text-amber-800 border-amber-300 bg-amber-50/60' : 'text-slate-900 border-slate-300'
                                        }`}
                                />
                            </div>
                        </div>
                    </div>

                    {/* ── IP Billing Action (only shown in dedicated IP Billing mode, not Investigation & Treatment Billing) ── */}
                    {patientType === 'IP' && lockPatientType && (
                        <>
                            {/* Row: IP Billing Action */}
                            <div className="flex flex-wrap items-center gap-6 text-xs">
                                <span className="font-bold text-slate-800 w-28 shrink-0">IP Billing Action :</span>
                                <div className="flex flex-wrap items-center gap-4">
                                    <label className="flex items-center gap-1.5 cursor-pointer font-semibold text-slate-700">
                                        <input
                                            type="radio"
                                            name="ipBillingAction"
                                            checked={ipBillingAction === 'SETTLEMENT'}
                                            onChange={() => handleIpBillingActionChange('SETTLEMENT')}
                                            className="accent-teal-700"
                                        />
                                        <span>Full Stay Settlement (Select Items to Pay)</span>
                                    </label>

                                    <label className="flex items-center gap-1.5 cursor-pointer font-semibold text-slate-700">
                                        <input
                                            type="radio"
                                            name="ipBillingAction"
                                            checked={ipBillingAction === 'ADVANCE'}
                                            onChange={() => handleIpBillingActionChange('ADVANCE')}
                                            className="accent-teal-700"
                                        />
                                        <span>Collect Advance Deposit</span>
                                    </label>

                                    {ipPrescribedItems.length > 0 && (
                                        <label className="flex items-center gap-1.5 cursor-pointer font-semibold text-slate-700">
                                            <input
                                                type="radio"
                                                name="ipBillingAction"
                                                checked={ipBillingAction === 'PRESCRIBED_TESTS'}
                                                onChange={() => handleIpBillingActionChange('PRESCRIBED_TESTS')}
                                                className="accent-teal-700"
                                            />
                                            <span className="text-teal-900 font-bold">
                                                Bill Prescribed Tests & Treatments ({ipPrescribedItems.length} items • ₹{ipPrescribedItems.reduce((acc, it) => acc + (Number(it.cost) || 0), 0).toLocaleString('en-IN')})
                                            </span>
                                        </label>
                                    )}
                                </div>
                            </div>

                            {/* Row: Advance Amount, Presets & Note when Advance mode is active */}
                            {ipBillingAction === 'ADVANCE' && (
                                <div className="flex flex-wrap items-center gap-3 text-xs">
                                    <span className="font-bold text-slate-800 w-28 shrink-0">Advance Amount* :</span>
                                    <div className="relative">
                                        <span className="absolute left-2.5 top-1.5 text-slate-400 font-bold">₹</span>
                                        <input
                                            type="number"
                                            min="0"
                                            step="100"
                                            value={advanceDepositInput}
                                            onChange={(e) => handleAdvanceAmountChange(e.target.value)}
                                            placeholder="0"
                                            className="w-28 pl-6 pr-2 py-1.5 bg-white border border-slate-300 rounded text-xs font-mono font-bold text-slate-900 text-right focus:outline-none focus:border-teal-500 shadow-2xs"
                                        />
                                    </div>

                                    {/* Clean Presets in same theme */}
                                    <div className="flex flex-wrap items-center gap-1">
                                        <span className="text-[10px] uppercase font-bold text-slate-400 mr-0.5">Presets:</span>
                                        {Math.max(0, grossAmount - totalAdvancePaid) > 0 && (
                                            <button
                                                type="button"
                                                onClick={() => handleAdvanceAmountChange(String(Math.max(0, grossAmount - totalAdvancePaid)))}
                                                className="px-2 py-1 bg-amber-50 hover:bg-amber-100 text-amber-900 border border-amber-300 rounded text-xs font-semibold transition cursor-pointer"
                                            >
                                                Full Balance (₹{Math.max(0, grossAmount - totalAdvancePaid).toLocaleString('en-IN')})
                                            </button>
                                        )}
                                        {[5000, 10000, 20000, 25000, 50000].map(amt => (
                                            <button
                                                key={amt}
                                                type="button"
                                                onClick={() => handleAdvanceAmountChange(String(amt))}
                                                className={`px-2 py-1 rounded text-xs font-semibold border transition cursor-pointer ${Number(advanceDepositInput) === amt
                                                        ? 'bg-teal-700 text-white border-teal-800 shadow-2xs'
                                                        : 'bg-white hover:bg-slate-100 text-slate-700 border-slate-300'
                                                    }`}
                                            >
                                                ₹{amt.toLocaleString('en-IN')}
                                            </button>
                                        ))}
                                    </div>

                                    {/* Note */}
                                    <div className="flex items-center gap-1.5 flex-1 min-w-[200px] max-w-sm">
                                        <span className="text-slate-500 text-[11px] shrink-0">Note:</span>
                                        <input
                                            type="text"
                                            value={advanceDepositNote}
                                            onChange={(e) => setAdvanceDepositNote(e.target.value)}
                                            placeholder="e.g. Interim Inpatient Advance Deposit"
                                            className="w-full bg-white border border-slate-300 rounded px-2.5 py-1.5 text-xs text-slate-800 focus:outline-none focus:border-teal-500 shadow-2xs"
                                        />
                                    </div>
                                </div>
                            )}
                        </>
                    )}

                    {/* Payment Mode Radio (Single / Multiple - Image 2) */}
                    <div className="flex items-center gap-6 text-xs">
                        <span className="font-bold text-slate-800 w-28 shrink-0">Payment Mode :</span>
                        <div className="flex items-center gap-4">
                            <label className="flex items-center gap-1.5 cursor-pointer font-semibold text-slate-700">
                                <input
                                    type="radio"
                                    name="paymentModeOption"
                                    checked={paymentModeOption === 'Single'}
                                    onChange={() => handlePaymentModeOptionChange('Single')}
                                    className="accent-teal-700"
                                />
                                <span>Single</span>
                            </label>

                            <label className="flex items-center gap-1.5 cursor-pointer font-semibold text-slate-700">
                                <input
                                    type="radio"
                                    name="paymentModeOption"
                                    checked={paymentModeOption === 'Multiple'}
                                    onChange={() => handlePaymentModeOptionChange('Multiple')}
                                    className="accent-teal-700"
                                />
                                <span>Multiple</span>
                            </label>
                        </div>
                    </div>

                    {/* Split Lines Rows (Image 2 style) */}
                    <div className="space-y-2 text-xs">
                        {splits.map((split, index) => (
                            <div key={split.id} className="flex flex-wrap items-center gap-3">
                                <span className="font-bold text-slate-800 w-28 shrink-0">Payment Type* :</span>

                                <select
                                    value={split.paymentMode}
                                    onChange={(e) => updateSplit(index, 'paymentMode', e.target.value as any)}
                                    className="w-32 bg-white border border-slate-300 rounded px-2.5 py-1.5 text-xs font-semibold text-slate-800 focus:outline-none focus:border-teal-500 shadow-2xs"
                                >
                                    <option value="Cash">Cash</option>
                                    <option value="UPI">UPI / GPay</option>
                                    <option value="Card">Card</option>
                                    <option value="Credit">Credit</option>
                                    <option value="Insurance">Insurance</option>
                                </select>

                                <div className="flex items-center gap-1.5">
                                    <span className="text-slate-600 font-semibold">Amount* :</span>
                                    <input
                                        type="number"
                                        step="0.01"
                                        value={split.amount}
                                        readOnly={paymentModeOption === 'Single'}
                                        onChange={(e) => updateSplit(index, 'amount', e.target.value)}
                                        className="w-28 bg-white border border-slate-300 rounded px-2.5 py-1.5 text-xs font-mono font-bold text-slate-900 text-right focus:outline-none focus:border-teal-500 shadow-2xs"
                                    />
                                </div>

                                {split.paymentMode !== 'Cash' && (() => {
                                    const isTxnActive = paymentModeOption === 'Single'
                                        ? effectiveReceivable > 0
                                        : Number(split.amount) > 0;
                                    const isTxnMissing = isTxnActive && !(split.transactionId || '').trim();
                                    return (
                                        <div className="flex items-center gap-1.5">
                                            <span className="text-slate-800 text-[11px] font-bold">
                                                Txn ID<span className="text-rose-500">*</span> :
                                            </span>
                                            <input
                                                type="text"
                                                required={isTxnActive}
                                                value={split.transactionId || ''}
                                                placeholder="Required (e.g. 56481321654)"
                                                onChange={(e) => updateSplit(index, 'transactionId', e.target.value)}
                                                className={`w-40 bg-white border rounded px-2.5 py-1.5 text-xs font-mono text-slate-800 focus:outline-none shadow-2xs ${
                                                    isTxnMissing
                                                        ? 'border-rose-400 focus:border-rose-600 ring-1 ring-rose-300 bg-rose-50/30'
                                                        : 'border-slate-300 focus:border-teal-500'
                                                }`}
                                            />
                                        </div>
                                    );
                                })()}

                                {paymentModeOption === 'Multiple' && splits.length > 2 && (
                                    <button
                                        type="button"
                                        onClick={() => removeSplitLine(index)}
                                        className="text-rose-500 hover:text-rose-700 p-1 cursor-pointer"
                                        title="Remove split"
                                    >
                                        ✕
                                    </button>
                                )}
                            </div>
                        ))}

                        {/* Multiple Mode Extra Actions: + Add Another Payment Split & Split Total */}
                        {paymentModeOption === 'Multiple' && (
                            <div className="pl-28 flex flex-wrap items-center justify-between gap-3 pt-1">
                                <button
                                    type="button"
                                    onClick={addAnotherSplit}
                                    className="text-xs font-semibold text-teal-700 hover:text-teal-900 hover:underline cursor-pointer flex items-center gap-1"
                                >
                                    <Plus size={13} /> Add Another Payment Split
                                </button>

                                <div className="text-[11px] font-semibold text-slate-600 flex items-center gap-1.5">
                                    <span>Split Total:</span>
                                    <span className={`font-mono font-bold ${Math.abs(splitSum - netAmount) < 0.05 ? 'text-emerald-700' : 'text-amber-700'}`}>
                                        ₹{splitSum.toFixed(2)}
                                    </span>
                                    <span className="text-slate-400">/ ₹{netAmount.toFixed(2)}</span>
                                </div>
                            </div>
                        )}
                    </div>

                    {/* Additional Note (Image 2) */}
                    <div className="flex flex-col sm:flex-row sm:items-center gap-2 text-xs pt-1">
                        <span className="font-bold text-slate-800 w-28 shrink-0">Additional Note:</span>
                        <input
                            type="text"
                            value={additionalNote}
                            onChange={(e) => setAdditionalNote(e.target.value)}
                            placeholder="Enter additional payment notes (optional)"
                            className="flex-1 max-w-xl bg-white border border-slate-300 rounded px-3 py-1.5 text-xs text-slate-800 focus:outline-none focus:border-teal-500 shadow-2xs"
                        />
                    </div>

                    {/* Action Buttons: Confirm Received & Cancel */}
                    {(() => {
                        const isAdvanceCovered = patientType === 'IP' && effectiveReceivable === 0;
                        const missingTxnId = !isAdvanceCovered && (
                            paymentModeOption === 'Single'
                                ? (effectiveReceivable > 0 && splits[0]?.paymentMode !== 'Cash' && !(splits[0]?.transactionId || '').trim())
                                : splits.some(s => Number(s.amount) > 0 && s.paymentMode !== 'Cash' && !(s.transactionId || '').trim())
                        );
                        return (
                            <div className="pt-3 border-t border-slate-200 flex flex-wrap items-center justify-start gap-3">
                                <button
                                    type="button"
                                    onClick={handleConfirmPayment}
                                    disabled={isSaving || missingTxnId || (patientType === 'OP' && items.length === 0) || !selectedPatientId || (patientType === 'IP' && ipBillingAction === 'SETTLEMENT' && items.filter(it => settlementSelectedIds.has(it.id)).length === 0)}
                                    className={`px-8 py-2.5 text-white text-xs font-bold rounded-lg shadow-xs transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed flex items-center justify-center gap-2 ${refundAmount > 0
                                            ? 'bg-amber-600 hover:bg-amber-700'
                                            : (patientType === 'IP'
                                                ? 'bg-teal-700 hover:bg-teal-800'
                                                : 'bg-[#ea580c] hover:bg-[#c2410c]')
                                        }`}
                                >
                                    <span>
                                        {isSaving
                                            ? 'Processing...'
                                            : (patientType === 'IP'
                                                ? (ipBillingAction === 'PRESCRIBED_TESTS'
                                                    ? (effectiveReceivable === 0
                                                        ? `Confirm & Deduct from Advance (₹0.00) (F2)`
                                                        : `Collect ₹${effectiveReceivable.toFixed(2)} & Bill Tests (F2)`)
                                                    : ipBillingAction === 'ADVANCE'
                                                        ? `Collect Advance Deposit (₹${Number(advanceDepositInput || 0).toLocaleString('en-IN')}) (F2)`
                                                        : (refundAmount > 0
                                                            ? `Refund ₹${refundAmount.toFixed(2)} to Patient & Settle Stay (F2)`
                                                            : (effectiveReceivable === 0
                                                                ? `Confirm & Settle against Advance (₹${grossAmount.toFixed(2)}) (F2)`
                                                                : `Collect ₹${effectiveReceivable.toFixed(2)} & Settle Stay (F2)`)))
                                                : `Confirm Received (₹${effectiveReceivable.toFixed(2)}) (F2)`)}
                                    </span>
                                </button>

                                {missingTxnId && (
                                    <span className="text-[11px] font-semibold text-rose-600">
                                        * Txn ID is compulsory for non-cash payment types
                                    </span>
                                )}

                        {patientType === 'IP' && selectedAdmissionId && items.length > 0 && (
                            <>
                                <button
                                    type="button"
                                    onClick={() => {
                                        setIpReportTitle('PRELIMINARY BILL');
                                        setShowIpBillReportModal(true);
                                    }}
                                    className="px-5 py-2.5 bg-amber-600 hover:bg-amber-700 text-white rounded-lg text-xs font-bold shadow-xs transition-colors cursor-pointer flex items-center gap-1.5"
                                    title="Print Preliminary Bill (without settling)"
                                >
                                    <Printer size={14} />
                                    <span>Preliminary Bill</span>
                                </button>
                                <button
                                    type="button"
                                    onClick={() => {
                                        setIpReportTitle('IN PATIENT BILL');
                                        setShowIpBillReportModal(true);
                                    }}
                                    className="px-5 py-2.5 bg-slate-800 hover:bg-slate-900 text-white rounded-lg text-xs font-bold shadow-xs transition-colors cursor-pointer flex items-center gap-1.5"
                                >
                                    <Printer size={14} />
                                    <span>Print IP Bill</span>
                                </button>
                            </>
                        )}

                        {onClose && (
                            <button
                                type="button"
                                onClick={onClose}
                                className="px-4 py-2 bg-white hover:bg-slate-100 text-slate-700 rounded-lg text-xs font-semibold border border-slate-300 transition-colors cursor-pointer"
                            >
                                Cancel
                            </button>
                        )}
                            </div>
                        );
                    })()}
                </div>
            </div>
            )}

            {/* ── Official OP/IP Bill Receipt Modal (Matching Image 3) ── */}
            {showReceiptModal && completedBillForReceipt && (
                <OPBillReceiptModal
                    isOpen={showReceiptModal}
                    onClose={() => {
                        setShowReceiptModal(false);
                        resetBillingForm();
                        if (onSuccess) onSuccess(completedBillForReceipt.billData);
                        if (onClose && isModal) onClose();
                    }}
                    visit={completedBillForReceipt.visit}
                    billData={completedBillForReceipt.billData}
                />
            )}

            {/* ── IN PATIENT BILL Report Modal (Grouped Format) ── */}
            {showIpBillReportModal && selectedAdmissionId && (() => {
                const cashReceivedAmt = items
                    .filter(it => it.isAlreadyPaid)
                    .reduce((s, it) => s + Number(it.cost || 0), 0);
                const unpaidGrossAmt = items
                    .filter(it => !it.isAlreadyPaid)
                    .reduce((s, it) => s + Number(it.cost || 0), 0);
                const grossTotalAmt = unpaidGrossAmt + cashReceivedAmt;
                const subTotalAmt = Math.max(0, grossTotalAmt - cashReceivedAmt);
                const discountAmt = Number(calculatedDiscountAmount || 0);
                const netAmt = Math.max(0, subTotalAmt - discountAmt);
                const advAmt = Number(totalAdvancePaid || 0);
                const balAmt = Math.max(0, netAmt - advAmt);

                const reportItems: IPBillReportLine[] = items.map(it => ({
                    section: it.billSection || (it.category === 'Treatment' || it.category === 'Procedure' ? 'PROCEDURE CHARGES' : it.category === 'Investigation' ? 'INVESTIGATIONS' : 'Others'),
                    description: it.testName,
                    subLabel: it.subLabel,
                    daysQty: Number(it.daysQty || 1),
                    rate: Number(it.rate ?? it.cost ?? 0),
                    amount: Number(it.cost || 0),
                }));

                return (
                    <IPBillReportModal
                        isOpen={showIpBillReportModal}
                        onClose={() => setShowIpBillReportModal(false)}
                        reportTitle={ipReportTitle}
                        patient={{
                            ipNo: ipAdmissionMeta.ipNo || opIpNo,
                            patName: patientName,
                            sexAge: ageSex,
                            address: place,
                            uhidNo: mrdNo,
                            billNo: billNo || 'PREVIEW',
                            date: format(new Date(), 'dd-MMM-yyyy'),
                            time: format(new Date(), 'hh:mm a'),
                            doa: ipAdmissionMeta.doa,
                            dod: ipAdmissionMeta.dod,
                        }}
                        items={reportItems}
                        summary={{
                            grossTotal: grossTotalAmt,
                            cashReceived: cashReceivedAmt,
                            subTotal: subTotalAmt,
                            discountRs: discountAmt,
                            netAmount: netAmt,
                            advanceRecd: advAmt,
                            balanceAmount: balAmt,
                        }}
                    />
                );
            })()}

            {/* ── Inpatient Payment & Advance History Modal (Matching Image 1) ── */}
            {showAdvanceHistoryModal && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4">
                    <div className="bg-white rounded-lg shadow-2xl border border-slate-300 w-full max-w-2xl overflow-hidden animate-in fade-in zoom-in-95 duration-150">
                        <div className="px-4 py-3 bg-indigo-700 text-white flex items-center justify-between">
                            <div className="flex items-center gap-2">
                                <History size={16} />
                                <h3 className="font-bold text-sm">Payment & Advance History — {patientName} ({opIpNo})</h3>
                            </div>
                            <button
                                type="button"
                                onClick={() => setShowAdvanceHistoryModal(false)}
                                className="text-white/80 hover:text-white p-1 rounded hover:bg-indigo-600 transition cursor-pointer"
                            >
                                <X size={16} />
                            </button>
                        </div>

                        <div className="p-4 max-h-[70vh] overflow-y-auto space-y-3">
                            <div className="flex items-center justify-between bg-indigo-50 border border-indigo-200 p-2.5 rounded text-xs">
                                <div>
                                    <span className="font-semibold text-indigo-950">Total Advance Collected</span>
                                    <p className="text-[11px] text-indigo-700">Credited towards inpatient stay charges</p>
                                </div>
                                <span className="font-mono text-base font-black text-indigo-900">
                                    ₹{totalAdvancePaid.toLocaleString('en-IN')}
                                </span>
                            </div>

                            {advanceRequests.length === 0 ? (
                                <p className="text-center py-6 text-slate-400 text-xs italic">
                                    No advance receipts logged yet for this admission.
                                </p>
                            ) : (
                                <table className="w-full text-left border-collapse text-xs">
                                    <thead className="bg-slate-100 text-slate-700 font-bold uppercase text-[10px] border-b border-slate-200">
                                        <tr>
                                            <th className="py-2 px-3">Date</th>
                                            <th className="py-2 px-3">Receipt / Ref No</th>
                                            <th className="py-2 px-3">Payment Mode</th>
                                            <th className="py-2 px-3 text-right">Amount (₹)</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-slate-200">
                                        {advanceRequests.map((req: any, idx: number) => (
                                            <tr key={req.id || idx} className="hover:bg-slate-50">
                                                <td className="py-2 px-3 font-mono text-[11px] text-slate-600">
                                                    {(() => {
                                                        try {
                                                            return format(new Date(req.createdAt), 'dd MMM yyyy, hh:mm a');
                                                        } catch {
                                                            return String(req.createdAt);
                                                        }
                                                    })()}
                                                </td>
                                                <td className="py-2 px-3 font-bold text-slate-900">
                                                    {req.requestNumber || `ADV-${req.id.slice(-6)}`}
                                                </td>
                                                <td className="py-2 px-3">
                                                    <span className="text-[10px] font-bold px-1.5 py-0.5 bg-slate-100 text-slate-700 rounded border border-slate-200">
                                                        {req.paymentMode || 'Cash'}
                                                    </span>
                                                </td>
                                                <td className="py-2 px-3 text-right font-mono font-bold text-indigo-900">
                                                    ₹{Number(req.amount || 0).toLocaleString('en-IN')}
                                                </td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            )}
                        </div>

                        <div className="px-4 py-2.5 bg-slate-50 border-t border-slate-200 flex justify-end">
                            <button
                                type="button"
                                onClick={() => setShowAdvanceHistoryModal(false)}
                                className="px-4 py-1.5 bg-slate-200 hover:bg-slate-300 text-slate-800 text-xs font-semibold rounded transition cursor-pointer"
                            >
                                Close
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}
