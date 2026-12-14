'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import {
    Settings, Activity, Stethoscope, Building2, Search, Plus, Edit2, Trash2,
    Save, X, Check, ArrowLeft, Loader2, Tag, DollarSign,
    UserCheck, AlertCircle, RefreshCw, Filter, Sparkles, Calendar,
    CreditCard, CheckCircle2, ShieldCheck, Pill, ShoppingCart, Clock, Globe
} from 'lucide-react';
import { toast } from 'sonner';
import StandardHeader from '@/app/components/StandardHeader';
import ConfirmDialog from '@/app/components/ConfirmDialog';
import DoctorAvailabilityForm from '@/app/components/employees/DoctorAvailabilityForm';
import OPCaseSheetConfigView from '@/app/components/settings/OPCaseSheetConfigView';
import HospitalFormsManagerView from '@/app/components/settings/HospitalFormsManagerView';
import { ClipboardList, FileText, Syringe, ListPlus, SlidersHorizontal, Layers } from 'lucide-react';
import TreatmentsMasterSettingsView from '@/app/components/settings/TreatmentsMasterSettingsView';
import ClinicalPicklistsSettingsView from '@/app/components/settings/ClinicalPicklistsSettingsView';
import { formatCurrency } from '@/lib/utils/format';
import { HOSPITAL_TIMEZONES } from '@/lib/utils/time';
import { DEFAULT_WARD_TYPES, normalizeWardTypes, WardTypeItem } from '@/lib/config/ward-types';
import BillDescriptionMasterModal from '@/app/components/diagnostics/BillDescriptionMasterModal';

const CORE_CATEGORIES = [
    'X-Ray', 'CT Scan', 'MRI Scan', 'Ultrasound', 'Blood Test', 'Urine Test', 'Eye', 'Laboratory', 'Imaging'
];


export type SettingsTab =
    | 'casesheet'
    | 'treatments'
    | 'tests'
    | 'picklists'
    | 'forms'
    | 'doctors'
    | 'registration'
    | 'pharmacy'
    | 'bedside-equipment'
    | 'ip-procedures'
    | 'branding'
    | 'regional'
    | 'workflow';

export type SettingsCluster = 'clinical' | 'tariffs' | 'operations';

export default function SettingsPricingPage() {
    const [activeTab, setActiveTab] = useState<SettingsTab>('casesheet');
    const [activeCluster, setActiveCluster] = useState<SettingsCluster>('clinical');
    const [treatmentsCount, setTreatmentsCount] = useState<number>(17);

    const fetchTreatmentsCount = async () => {
        try {
            const res = await fetch('/api/admin/treatments');
            const result = await res.json();
            if (result.success && Array.isArray(result.data)) {
                setTreatmentsCount(result.data.length);
            }
        } catch {
            // keep default fallback
        }
    };

    useEffect(() => {
        fetchTreatmentsCount();
        if (typeof window !== 'undefined') {
            const params = new URLSearchParams(window.location.search);
            const tabParam = params.get('tab') as SettingsTab;
            const validTabs: SettingsTab[] = [
                'casesheet', 'treatments', 'tests', 'picklists', 'forms',
                'doctors', 'registration', 'pharmacy', 'bedside-equipment', 'ip-procedures',
                'branding', 'regional', 'workflow'
            ];
            if (tabParam && validTabs.includes(tabParam)) {
                setActiveTab(tabParam);
                if (['casesheet', 'treatments', 'tests', 'picklists', 'forms'].includes(tabParam)) {
                    setActiveCluster('clinical');
                } else if (['doctors', 'registration', 'pharmacy', 'bedside-equipment', 'ip-procedures'].includes(tabParam)) {
                    setActiveCluster('tariffs');
                } else {
                    setActiveCluster('operations');
                }
            }
        }
    }, []);

    // ── Time & Regional State ─────────────────────────────
    const [timeSettings, setTimeSettings] = useState({
        timezone: 'Asia/Kolkata',
        timeFormat: '24H' as '24H' | '12H',
        dateFormat: 'DD/MM/YYYY'
    });
    const [loadingTimeSettings, setLoadingTimeSettings] = useState(false);
    const [savingTimeSettings, setSavingTimeSettings] = useState(false);

    // ── Pharmacy Payment Mode State ───────────────────────
    const [pharmacyMode, setPharmacyMode] = useState<'CASHIER' | 'PHARMACY'>('CASHIER');
    const [loadingPharmacy, setLoadingPharmacy] = useState(false);
    const [savingPharmacy, setSavingPharmacy] = useState(false);

    // ── Bedside Equipment Hourly Rates State ──────────────
    const [equipmentRates, setEquipmentRates] = useState<Array<{ id: string; itemName: string; hourlyRate: number; unit: string; isActive: boolean }>>([
        { id: 'equip-monitor', itemName: 'MONITOR', hourlyRate: 100, unit: 'Hour', isActive: true },
        { id: 'equip-infusion-pump', itemName: 'INFUSION PUMP / SYRINGE PUMP', hourlyRate: 50, unit: 'Hour', isActive: true },
        { id: 'equip-oxygen', itemName: 'OXYGEN', hourlyRate: 80, unit: 'Hour', isActive: true },
    ]);
    const [loadingEquipmentRates, setLoadingEquipmentRates] = useState(false);
    const [savingEquipmentRates, setSavingEquipmentRates] = useState(false);
    const [newEquipName, setNewEquipName] = useState('');
    const [newEquipRate, setNewEquipRate] = useState('');

    // ── IP Procedure Rates State (Qty & Hourly) ────────────
    const [procedureRates, setProcedureRates] = useState<Array<{ id: string; procedureName: string; billingType: 'QTY' | 'HOURLY'; rate: number; isActive: boolean }>>([
        { id: 'proc-nebulization', procedureName: 'NEBULIZATION', billingType: 'QTY', rate: 150, isActive: true },
        { id: 'proc-dressing', procedureName: 'WOUND DRESSING', billingType: 'QTY', rate: 300, isActive: true },
        { id: 'proc-catheterization', procedureName: 'FOLEYS CATHETERIZATION', billingType: 'QTY', rate: 500, isActive: true },
        { id: 'proc-ryles-tube', procedureName: 'RYLES TUBE INSERTION', billingType: 'QTY', rate: 400, isActive: true },
        { id: 'proc-phototherapy', procedureName: 'PHOTOTHERAPY', billingType: 'HOURLY', rate: 200, isActive: true },
    ]);
    const [savingProcedureRates, setSavingProcedureRates] = useState(false);
    const [newProcName, setNewProcName] = useState('');
    const [newProcType, setNewProcType] = useState<'QTY' | 'HOURLY'>('QTY');
    const [newProcRate, setNewProcRate] = useState('');

    // ── Hospital Branding State (Option B) ────────────────
    const [hospitalBranding, setHospitalBranding] = useState({
        hospitalName: 'CELERIS HOSPITAL',
        hospitalTamilName: '',
        subTitle: 'MULTI SPECIALITY HOSPITAL & EMERGENCY CARE',
        address: 'Main Road, Health City, Tamil Nadu - 600001',
        phone: '+91 98427 12345, 044-24567890',
        emergencyPhone: '044-24567890 / +91 98427 12345',
        email: 'care@celerishospital.com',
        website: 'www.celerishospital.com',
        regNo: 'TN-MED-NABH-2024-089',
        nabhStatus: 'NABH Accredited Healthcare Provider',
        logoUrl: ''
    });
    const [loadingBranding, setLoadingBranding] = useState(false);
    const [savingBranding, setSavingBranding] = useState(false);


    // ── OP & IP Workflow Mode State ─────────────────────────────
    const [workflowMode, setWorkflowMode] = useState<'INTEGRATED' | 'RECEPTIONIST_NURSE'>('INTEGRATED');
    const [ipBillingMode, setIpBillingMode] = useState<'UPFRONT_COUNTER' | 'DISCHARGE_ACCUMULATION'>('UPFRONT_COUNTER');
    const [voucherPostingEnabled, setVoucherPostingEnabled] = useState<boolean>(true);
    const [loadingWorkflow, setLoadingWorkflow] = useState(false);
    const [savingWorkflow, setSavingWorkflow] = useState(false);
    // ── Registration Fee State ───────────────────────────
    const [regSettings, setRegSettings] = useState({
        isEnabled: true,
        amount: 200,
        validityDays: 30,
        autoApply: true,
        title: 'Hospital OP Registration Fee',
        notes: 'Standard new patient registration fee'
    });
    const [loadingReg, setLoadingReg] = useState(false);
    const [savingReg, setSavingReg] = useState(false);

    // ── Tests State ──────────────────────────────────────
    const [tests, setTests] = useState<any[]>([]);
    const [loadingTests, setLoadingTests] = useState(true);

    const [searchTerm, setSearchTerm] = useState('');
    const [activeCategory, setActiveCategory] = useState('All');
    const [isTestModalOpen, setIsTestModalOpen] = useState(false);
    const [selectedTestForDescriptionMaster, setSelectedTestForDescriptionMaster] = useState<any>(null);
    const [savingTest, setSavingTest] = useState(false);
    const [editingTest, setEditingTest] = useState<any>(null);
    const [testFormData, setTestFormData] = useState({
        testName: '',
        category: 'Blood Test',
        customCategory: '',
        price: ''
    });
    const [isCustomCategory, setIsCustomCategory] = useState(false);
    const [inlineEditingTestId, setInlineEditingTestId] = useState<string | null>(null);
    const [inlineTestPrice, setInlineTestPrice] = useState('');
    const [testPage, setTestPage] = useState(1);
    const TESTS_PER_PAGE = 25;

    // Reset page to 1 whenever search term or category changes
    useEffect(() => {
        setTestPage(1);
    }, [searchTerm, activeCategory]);

    // ── Doctors State ────────────────────────────────────
    const [doctors, setDoctors] = useState<any[]>([]);
    const [loadingDoctors, setLoadingDoctors] = useState(true);
    const [doctorSearch, setDoctorSearch] = useState('');
    const [doctorFilter, setDoctorFilter] = useState<'all' | 'configured' | 'pending'>('all');
    const [isDoctorModalOpen, setIsDoctorModalOpen] = useState(false);
    const [selectedDoctor, setSelectedDoctor] = useState<any>(null);
    const [isScheduleModalOpen, setIsScheduleModalOpen] = useState(false);
    const [selectedScheduleDoctor, setSelectedScheduleDoctor] = useState<any>(null);
    const [doctorFeeInput, setDoctorFeeInput] = useState('');
    const [doctorFeeMaster, setDoctorFeeMaster] = useState<Record<string, any>>({});
    const [wardsList, setWardsList] = useState<any[]>([]);
    const [wardTypes, setWardTypes] = useState<WardTypeItem[]>(DEFAULT_WARD_TYPES);
    const [doctorModalForm, setDoctorModalForm] = useState<{
        profile: {
            fullName: string;
            degree: string;
            specialization: string;
            doctorType: string;
            phone: string;
            registerNo: string;
            email: string;
            dob: string;
            address: string;
            place: string;
        };
        regular: { firstConsFee: string; reviewDays: string; secondConsFee: string; renewalAfterDays: string };
        employee: { firstConsFee: string; reviewDays: string; secondConsFee: string; renewalAfterDays: string };
        roomVisitingCharges: Record<string, string>;
    }>({
        profile: {
            fullName: '',
            degree: '',
            specialization: 'General Physician',
            doctorType: 'Hos. Dr',
            phone: '',
            registerNo: '',
            email: '',
            dob: '',
            address: '',
            place: ''
        },
        regular: { firstConsFee: '', reviewDays: '0', secondConsFee: '', renewalAfterDays: '0' },
        employee: { firstConsFee: '0', reviewDays: '0', secondConsFee: '0', renewalAfterDays: '0' },
        roomVisitingCharges: {}
    });
    const [savingDoctorId, setSavingDoctorId] = useState<string | null>(null);
    const [inlineDoctorId, setInlineDoctorId] = useState<string | null>(null);
    const [inlineDoctorFee, setInlineDoctorFee] = useState('');
    const [doctorPage, setDoctorPage] = useState(1);
    const DOCTORS_PER_PAGE = 25;

    // Reset doctor page to 1 whenever search or filter changes
    useEffect(() => {
        setDoctorPage(1);
    }, [doctorSearch, doctorFilter]);

    // ── Confirm Dialog ───────────────────────────────────
    const [confirmDialog, setConfirmDialog] = useState<{
        isOpen: boolean;
        title: string;
        message: string;
        onConfirm: () => void;
    }>({
        isOpen: false,
        title: '',
        message: '',
        onConfirm: () => { },
    });

    // ── Fetch Diagnostic Tests ───────────────────────────
    const fetchTests = async () => {
        setLoadingTests(true);
        try {
            const res = await fetch('/api/admin/diagnostics?fresh=true');
            const result = await res.json();
            if (result.success) {
                setTests(result.data || []);
            } else {
                toast.error('Failed to load diagnostic tests');
            }
        } catch (error) {
            console.error(error);
            toast.error('Error fetching diagnostic tests');
        } finally {
            setLoadingTests(false);
        }
    };

    // ── Fetch Doctors & Wards ────────────────────────────
    const fetchDoctors = async () => {
        setLoadingDoctors(true);
        try {
            const [docRes, wardRes] = await Promise.all([
                fetch('/api/employees?type=DOCTOR&limit=100'),
                fetch('/api/wards').catch(() => null)
            ]);
            const result = await docRes.json();
            if (result.success) {
                setDoctors(result.data || []);
            } else {
                toast.error('Failed to load doctors list');
            }
            if (wardRes && wardRes.ok) {
                const wData = await wardRes.json();
                if (Array.isArray(wData)) {
                    setWardsList(wData);
                }
            }
        } catch (error) {
            console.error(error);
            toast.error('Error fetching doctors');
        } finally {
            setLoadingDoctors(false);
        }
    };

    // ── Fetch Registration Settings ──────────────────────
    const fetchRegistrationSettings = async () => {
        setLoadingReg(true);
        try {
            const res = await fetch('/api/admin/hospital-settings');
            const result = await res.json();
            if (result.success && result.data?.registration_fee) {
                setRegSettings(result.data.registration_fee);
            }
            if (result.success && Array.isArray(result.data?.bedside_equipment_rates) && result.data.bedside_equipment_rates.length > 0) {
                setEquipmentRates(result.data.bedside_equipment_rates);
            }
            if (result.success && Array.isArray(result.data?.ip_procedure_rates) && result.data.ip_procedure_rates.length > 0) {
                setProcedureRates(result.data.ip_procedure_rates);
            }
            if (result.success && result.data?.doctor_fee_master && typeof result.data.doctor_fee_master === 'object') {
                setDoctorFeeMaster(result.data.doctor_fee_master);
            }
            if (result.success && Array.isArray(result.data?.ward_types)) {
                setWardTypes(normalizeWardTypes(result.data.ward_types));
            }
        } catch (err) {
            console.error('Error fetching registration settings:', err);
        } finally {
            setLoadingReg(false);
        }
    };

    const handleSaveEquipmentRates = async (ratesToSave = equipmentRates) => {
        setSavingEquipmentRates(true);
        const loadingToast = toast.loading('Saving Bedside Equipment hourly rates...');
        try {
            const res = await fetch('/api/admin/hospital-settings', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    key: 'bedside_equipment_rates',
                    value: ratesToSave
                })
            });
            const result = await res.json();
            if (result.success) {
                toast.success('Bedside Equipment hourly rates saved!', { id: loadingToast });
            } else {
                toast.error(result.error || 'Failed to save equipment rates', { id: loadingToast });
            }
        } catch (err) {
            console.error(err);
            toast.error('Error saving equipment rates', { id: loadingToast });
        } finally {
            setSavingEquipmentRates(false);
        }
    };

    const handleSaveProcedureRates = async (ratesToSave = procedureRates) => {
        setSavingProcedureRates(true);
        const loadingToast = toast.loading('Saving IP Procedure rates...');
        try {
            const res = await fetch('/api/admin/hospital-settings', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    key: 'ip_procedure_rates',
                    value: ratesToSave
                })
            });
            const result = await res.json();
            if (result.success) {
                toast.success('IP Procedure rates saved!', { id: loadingToast });
            } else {
                toast.error(result.error || 'Failed to save procedure rates', { id: loadingToast });
            }
        } catch (err) {
            console.error(err);
            toast.error('Error saving procedure rates', { id: loadingToast });
        } finally {
            setSavingProcedureRates(false);
        }
    };

    const handleSaveRegistrationSettings = async (e?: React.FormEvent) => {
        if (e) e.preventDefault();
        setSavingReg(true);
        const loadingToast = toast.loading('Saving Registration Fee settings...');
        try {
            const res = await fetch('/api/admin/hospital-settings', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    key: 'registration_fee',
                    value: regSettings
                })
            });
            const result = await res.json();
            if (result.success) {
                toast.success('Registration Fee settings updated successfully', { id: loadingToast });
            } else {
                toast.error(result.error || 'Failed to save settings', { id: loadingToast });
            }
        } catch (err) {
            console.error(err);
            toast.error('Error saving registration settings', { id: loadingToast });
        } finally {
            setSavingReg(false);
        }
    };

    const handleToggleRegistrationFee = async (newEnabledState: boolean) => {
        const updated = { ...regSettings, isEnabled: newEnabledState };
        setRegSettings(updated);
        try {
            const res = await fetch('/api/admin/hospital-settings', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    key: 'registration_fee',
                    value: updated
                })
            });
            const result = await res.json();
            if (result.success) {
                toast.success(newEnabledState ? 'Registration Fee Enabled' : 'Registration Fee Disabled (Waived)');
            }
        } catch (err) {
            console.error(err);
        }
    };

    const fetchPharmacySettings = async () => {
        setLoadingPharmacy(true);
        try {
            const res = await fetch('/api/admin/hospital-settings');
            const result = await res.json();
            if (result.success && result.data?.pharmacy_payment_mode) {
                const mode = result.data.pharmacy_payment_mode.collectionPoint || 'CASHIER';
                setPharmacyMode(mode);
            }
        } catch (err) {
            console.error('Error fetching pharmacy settings:', err);
        } finally {
            setLoadingPharmacy(false);
        }
    };


    const fetchHospitalBranding = async () => {
        setLoadingBranding(true);
        try {
            const res = await fetch('/api/hospital/branding');
            const result = await res.json();
            if (result.success && result.data) {
                setHospitalBranding(prev => ({
                    ...prev,
                    ...result.data
                }));
            }
        } catch (err) {
            console.error('Error fetching branding:', err);
        } finally {
            setLoadingBranding(false);
        }
    };

    const handleSaveHospitalBranding = async () => {
        setSavingBranding(true);
        const loadingToast = toast.loading('Updating Hospital Branding & Report Headers...');
        try {
            const res = await fetch('/api/hospital/branding', {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(hospitalBranding)
            });
            const result = await res.json();
            if (result.success) {
                toast.success('Hospital Name & Report Header Template updated successfully!', { id: loadingToast });
            } else {
                toast.error(result.error || 'Failed to update hospital branding', { id: loadingToast });
            }
        } catch (err: any) {
            console.error(err);
            toast.error('Network error saving hospital branding: ' + err.message, { id: loadingToast });
        } finally {
            setSavingBranding(false);
        }
    };

    const handleSavePharmacySettings = async (selectedMode: 'CASHIER' | 'PHARMACY') => {
        setSavingPharmacy(true);
        const loadingToast = toast.loading('Updating Pharmacy Billing settings...');
        try {
            const res = await fetch('/api/admin/hospital-settings', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    key: 'pharmacy_payment_mode',
                    value: {
                        collectionPoint: selectedMode,
                        updatedAt: new Date().toISOString()
                    }
                })
            });
            const result = await res.json();
            if (result.success) {
                setPharmacyMode(selectedMode);
                toast.success(
                    selectedMode === 'PHARMACY'
                        ? 'Pharmacy Counter Collection Activated (Direct Bill Complete)'
                        : 'Cashier Counter Collection Activated (Send to Cashier)',
                    { id: loadingToast }
                );
            } else {
                toast.error(result.error || 'Failed to update setting', { id: loadingToast });
            }
        } catch (err) {
            console.error(err);
            toast.error('Error saving pharmacy billing setting', { id: loadingToast });
        } finally {
            setSavingPharmacy(false);
        }
    };

    const fetchWorkflowSettings = async () => {
        setLoadingWorkflow(true);
        try {
            const res = await fetch('/api/admin/hospital-settings');
            const result = await res.json();
            if (result.success) {
                if (result.data?.op_workflow_mode) {
                    const mode = result.data.op_workflow_mode.mode || 'INTEGRATED';
                    setWorkflowMode(mode);
                }
                if (result.data?.ip_billing_workflow_mode) {
                    const ipMode = result.data.ip_billing_workflow_mode.mode || 'UPFRONT_COUNTER';
                    setIpBillingMode(ipMode);
                }
                if (result.data?.billing_voucher_policy !== undefined) {
                    setVoucherPostingEnabled(result.data.billing_voucher_policy?.enabled !== false);
                }
            }
        } catch (err) {
            console.error('Error fetching workflow settings:', err);
        } finally {
            setLoadingWorkflow(false);
        }
    };

    const handleSaveWorkflowSettings = async (
        selectedOpMode: 'INTEGRATED' | 'RECEPTIONIST_NURSE',
        selectedIpMode: 'UPFRONT_COUNTER' | 'DISCHARGE_ACCUMULATION',
        selectedVoucherEnabled: boolean = voucherPostingEnabled
    ) => {
        setSavingWorkflow(true);
        const loadingToast = toast.loading('Updating Hospital Workflow & Billing Policies...');
        try {
            await Promise.all([
                fetch('/api/admin/hospital-settings', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({
                        key: 'op_workflow_mode',
                        value: {
                            mode: selectedOpMode,
                            updatedAt: new Date().toISOString()
                        }
                    })
                }),
                fetch('/api/admin/hospital-settings', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({
                        key: 'ip_billing_workflow_mode',
                        value: {
                            mode: selectedIpMode,
                            updatedAt: new Date().toISOString()
                        }
                    })
                }),
                fetch('/api/admin/hospital-settings', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({
                        key: 'billing_voucher_policy',
                        value: {
                            enabled: selectedVoucherEnabled,
                            updatedAt: new Date().toISOString()
                        }
                    })
                })
            ]);
            setWorkflowMode(selectedOpMode);
            setIpBillingMode(selectedIpMode);
            setVoucherPostingEnabled(selectedVoucherEnabled);
            toast.success('Hospital OP, IP & Voucher Policies Saved!', { id: loadingToast });
        } catch (err) {
            console.error(err);
            toast.error('Error saving workflow setting', { id: loadingToast });
        } finally {
            setSavingWorkflow(false);
        }
    };

    const fetchTimeSettings = async () => {
        setLoadingTimeSettings(true);
        try {
            const res = await fetch('/api/admin/hospital-settings');
            const result = await res.json();
            if (result.success && result.data?.time_settings) {
                setTimeSettings({
                    timezone: result.data.time_settings.timezone || 'Asia/Kolkata',
                    timeFormat: result.data.time_settings.timeFormat || '24H',
                    dateFormat: result.data.time_settings.dateFormat || 'DD/MM/YYYY'
                });
                if (typeof window !== 'undefined') {
                    localStorage.setItem('hospital_timezone', result.data.time_settings.timezone || 'Asia/Kolkata');
                    localStorage.setItem('hospital_time_format', result.data.time_settings.timeFormat || '24H');
                    localStorage.setItem('hospital_date_format', result.data.time_settings.dateFormat || 'DD/MM/YYYY');
                    window.dispatchEvent(new Event('hospital-time-config-updated'));
                }
            }
        } catch (err) {
            console.error('Error fetching time settings:', err);
        } finally {
            setLoadingTimeSettings(false);
        }
    };

    const handleSaveTimeSettings = async () => {
        setSavingTimeSettings(true);
        const loadingToast = toast.loading('Saving Timezone & Clock Standard...');
        try {
            const res = await fetch('/api/admin/hospital-settings', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    key: 'time_settings',
                    value: timeSettings
                })
            });
            const result = await res.json();
            if (result.success) {
                if (typeof window !== 'undefined') {
                    localStorage.setItem('hospital_timezone', timeSettings.timezone || 'Asia/Kolkata');
                    localStorage.setItem('hospital_time_format', timeSettings.timeFormat);
                    localStorage.setItem('hospital_date_format', timeSettings.dateFormat || 'DD/MM/YYYY');
                    window.dispatchEvent(new Event('hospital-time-config-updated'));
                }
                toast.success('Hospital Timezone & Clock Standard saved successfully!', { id: loadingToast });
            } else {
                toast.error(result.error || 'Failed to save time settings', { id: loadingToast });
            }
        } catch (err: any) {
            console.error(err);
            toast.error('Network error saving time settings: ' + err.message, { id: loadingToast });
        } finally {
            setSavingTimeSettings(false);
        }
    };

    useEffect(() => {
        fetchTests();
        fetchDoctors();
        fetchRegistrationSettings();
        fetchPharmacySettings();
        fetchWorkflowSettings();
        fetchHospitalBranding();
        fetchTimeSettings();
    }, []);

    // ── Test Handlers ────────────────────────────────────
    const handleOpenTestModal = (test: any = null) => {
        setSelectedTestForDescriptionMaster(test);
        setIsTestModalOpen(true);
    };

    const handleSaveTest = async (e: React.FormEvent) => {
        e.preventDefault();
        const category = isCustomCategory ? testFormData.customCategory.trim() : testFormData.category;

        if (!testFormData.testName.trim()) {
            toast.error('Test Name is required');
            return;
        }
        if (!category) {
            toast.error('Category is required');
            return;
        }
        if (!testFormData.price || isNaN(Number(testFormData.price)) || Number(testFormData.price) < 0) {
            toast.error('Please enter a valid price');
            return;
        }

        const loadingToast = toast.loading(editingTest ? 'Updating test...' : 'Creating test...');

        try {
            const payload = {
                testName: testFormData.testName.trim(),
                category: category,
                price: parseFloat(testFormData.price)
            };

            const url = editingTest ? `/api/admin/diagnostics/${editingTest.id}` : '/api/admin/diagnostics';
            const method = editingTest ? 'PATCH' : 'POST';

            const res = await fetch(url, {
                method,
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(payload)
            });

            const result = await res.json();

            if (result.success) {
                toast.success(editingTest ? 'Test updated successfully' : 'Test added successfully', { id: loadingToast });
                setIsTestModalOpen(false);
                fetchTests();
            } else {
                toast.error(result.error || 'Failed to save test', { id: loadingToast });
            }
        } catch (error) {
            console.error(error);
            toast.error('An error occurred', { id: loadingToast });
        }
    };

    const handleQuickUpdateTestPrice = async (testId: string) => {
        if (!inlineTestPrice || isNaN(Number(inlineTestPrice)) || Number(inlineTestPrice) < 0) {
            toast.error('Please enter a valid price');
            return;
        }

        try {
            const res = await fetch(`/api/admin/diagnostics/${testId}`, {
                method: 'PATCH',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ price: parseFloat(inlineTestPrice) })
            });
            const result = await res.json();
            if (result.success) {
                toast.success('Price updated successfully');
                setInlineEditingTestId(null);
                fetchTests();
            } else {
                toast.error(result.error || 'Failed to update price');
            }
        } catch {
            toast.error('Failed to update price');
        }
    };

    const handleDeleteTest = (id: string, name: string) => {
        setConfirmDialog({
            isOpen: true,
            title: 'Delete Test',
            message: `Are you sure you want to delete "${name}"? This action cannot be undone.`,
            onConfirm: async () => {
                const loadingToast = toast.loading('Deleting test...');
                try {
                    const res = await fetch(`/api/admin/diagnostics/${id}`, { method: 'DELETE' });
                    const result = await res.json();
                    if (result.success) {
                        toast.success('Test deleted', { id: loadingToast });
                        fetchTests();
                    } else {
                        toast.error(result.error || 'Failed to delete', { id: loadingToast });
                    }
                } catch (error) {
                    console.error(error);
                    toast.error('Error deleting test', { id: loadingToast });
                }
            }
        });
    };

    const getDoctorRoomTypes = () => {
        return wardTypes;
    };

    // ── Doctor Handlers ──────────────────────────────────
    const handleOpenDoctorModal = (doc: any | null) => {
        setSelectedDoctor(doc);
        const existingCfg = doc ? (doctorFeeMaster[doc.id] || {}) : {};
        const baseFee = doc?.consultationFee ? String(doc.consultationFee) : '';
        setDoctorFeeInput(baseFee);

        const roomTypes = getDoctorRoomTypes();
        const roomCharges: Record<string, string> = {};
        roomTypes.forEach(rt => {
            const savedVal = existingCfg.roomVisitingCharges?.[rt.key] ?? existingCfg.roomVisitingCharges?.[rt.label];
            roomCharges[rt.key] = savedVal !== undefined && savedVal !== null ? String(savedVal) : '';
        });

        const dobVal = doc?.dateOfBirth ? String(doc.dateOfBirth).split('T')[0] : '';

        setDoctorModalForm({
            profile: {
                fullName: doc ? `${doc.firstName || ''} ${doc.lastName || ''}`.trim() : '',
                degree: doc?.qualification || '',
                specialization: doc?.specialization || 'General Physician',
                doctorType: existingCfg.doctorType || 'Hos. Dr',
                phone: doc?.phone || '',
                registerNo: doc?.licenseNumber || '',
                email: doc?.email || '',
                dob: dobVal,
                address: doc?.address || '',
                place: doc?.city || ''
            },
            regular: {
                firstConsFee: existingCfg.regular?.firstConsFee !== undefined ? String(existingCfg.regular.firstConsFee) : baseFee,
                reviewDays: existingCfg.regular?.reviewDays !== undefined ? String(existingCfg.regular.reviewDays) : '0',
                secondConsFee: existingCfg.regular?.secondConsFee !== undefined ? String(existingCfg.regular.secondConsFee) : baseFee,
                renewalAfterDays: existingCfg.regular?.renewalAfterDays !== undefined ? String(existingCfg.regular.renewalAfterDays) : '0',
            },
            employee: {
                firstConsFee: existingCfg.employee?.firstConsFee !== undefined ? String(existingCfg.employee.firstConsFee) : '0',
                reviewDays: existingCfg.employee?.reviewDays !== undefined ? String(existingCfg.employee.reviewDays) : '0',
                secondConsFee: existingCfg.employee?.secondConsFee !== undefined ? String(existingCfg.employee.secondConsFee) : '0',
                renewalAfterDays: existingCfg.employee?.renewalAfterDays !== undefined ? String(existingCfg.employee.renewalAfterDays) : '0',
            },
            roomVisitingCharges: roomCharges
        });
        setIsDoctorModalOpen(true);
    };

    const handleSaveDoctorMasterModal = async () => {
        const { profile, regular, employee, roomVisitingCharges } = doctorModalForm;
        const cleanName = profile.fullName.trim();
        if (!cleanName) {
            toast.error('Please enter Doctor Name');
            return;
        }
        const cleanPhone = profile.phone.replace(/\D/g, '').trim();
        if (cleanPhone.length !== 10) {
            toast.error('Please enter a valid 10-digit Phone No');
            return;
        }
        if (!profile.registerNo.trim()) {
            toast.error('Please enter Register No / License No');
            return;
        }
        const regFirst = regular.firstConsFee;
        if (regFirst && (isNaN(Number(regFirst)) || Number(regFirst) < 0)) {
            toast.error('Please enter a valid 1st Consultation Fee');
            return;
        }

        const nameParts = cleanName.split(/\s+/);
        const firstName = nameParts[0] || cleanName;
        const lastName = nameParts.slice(1).join(' ');

        const savingKey = selectedDoctor?.id || 'NEW_DOCTOR';
        setSavingDoctorId(savingKey);
        const loadingToast = toast.loading(selectedDoctor ? 'Updating doctor master...' : 'Adding new doctor...');

        try {
            let targetDoctorId = selectedDoctor?.id;
            const empPayload: any = {
                employeeType: 'DOCTOR',
                firstName,
                lastName,
                qualification: profile.degree.trim() || null,
                specialization: profile.specialization.trim() || 'General Physician',
                phone: cleanPhone,
                licenseNumber: profile.registerNo.trim(),
                email: profile.email.trim() || null,
                address: profile.address.trim() || null,
                city: profile.place.trim() || null,
                dateOfBirth: profile.dob || null,
                consultationFee: regFirst ? parseFloat(regFirst) : null
            };

            let empRes: Response;
            if (selectedDoctor) {
                empRes = await fetch(`/api/employees/${selectedDoctor.id}`, {
                    method: 'PUT',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify(empPayload)
                });
            } else {
                empRes = await fetch('/api/employees', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({
                        ...empPayload,
                        dateOfJoining: new Date().toISOString().split('T')[0]
                    })
                });
            }

            const empJson = await empRes.json();
            if (!empJson.success) {
                toast.error(empJson.error || 'Failed to save doctor profile', { id: loadingToast });
                return;
            }
            targetDoctorId = targetDoctorId || empJson.data?.id;

            const normalizedRoomCharges: Record<string, number> = {};
            Object.entries(roomVisitingCharges).forEach(([k, v]) => {
                const n = parseFloat(v);
                if (!isNaN(n) && n >= 0) normalizedRoomCharges[k] = n;
            });

            const nextMaster = {
                ...doctorFeeMaster,
                [targetDoctorId]: {
                    doctorType: profile.doctorType,
                    regular: {
                        firstConsFee: parseFloat(regular.firstConsFee) || 0,
                        reviewDays: parseInt(regular.reviewDays) || 0,
                        secondConsFee: parseFloat(regular.secondConsFee) || 0,
                        renewalAfterDays: parseInt(regular.renewalAfterDays) || 0,
                    },
                    employee: {
                        firstConsFee: parseFloat(employee.firstConsFee) || 0,
                        reviewDays: parseInt(employee.reviewDays) || 0,
                        secondConsFee: parseFloat(employee.secondConsFee) || 0,
                        renewalAfterDays: parseInt(employee.renewalAfterDays) || 0,
                    },
                    roomVisitingCharges: normalizedRoomCharges,
                }
            };

            const settingsRes = await fetch('/api/admin/hospital-settings', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ key: 'doctor_fee_master', value: nextMaster })
            });
            const settingsJson = await settingsRes.json();

            if (settingsJson.success) {
                setDoctorFeeMaster(nextMaster);
                toast.success(selectedDoctor ? 'Doctor master updated successfully' : 'New doctor added successfully', { id: loadingToast });
                setIsDoctorModalOpen(false);
                fetchDoctors();
            } else {
                toast.error(settingsJson.error || 'Doctor saved, but failed to save fee master', { id: loadingToast });
            }
        } catch (error) {
            console.error(error);
            toast.error('Error saving doctor master', { id: loadingToast });
        } finally {
            setSavingDoctorId(null);
        }
    };

    const handleOpenDoctorSchedule = (doc: any) => {
        setSelectedScheduleDoctor(doc);
        setIsScheduleModalOpen(true);
    };

    const handleSaveDoctorFee = async (doctorId: string, feeValue: string) => {
        if (feeValue && (isNaN(Number(feeValue)) || Number(feeValue) < 0)) {
            toast.error('Please enter a valid consultation fee');
            return;
        }

        setSavingDoctorId(doctorId);
        const loadingToast = toast.loading('Updating doctor fee...');

        try {
            const res = await fetch(`/api/employees/${doctorId}`, {
                method: 'PATCH',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    consultationFee: feeValue ? parseFloat(feeValue) : null
                })
            });

            const result = await res.json();

            if (result.success) {
                toast.success('Consultation fee updated successfully', { id: loadingToast });
                setIsDoctorModalOpen(false);
                setInlineDoctorId(null);
                fetchDoctors();
            } else {
                toast.error(result.error || 'Failed to update doctor fee', { id: loadingToast });
            }
        } catch (error) {
            console.error(error);
            toast.error('Error updating doctor fee', { id: loadingToast });
        } finally {
            setSavingDoctorId(null);
        }
    };

    // ── Filter Computations ──────────────────────────────
    const allCategories = Array.from(new Set([...CORE_CATEGORIES, ...tests.map(t => t.category)])).sort();
    const existingCategories = ['All', ...Array.from(new Set(tests.map(t => t.category))).sort()];

    const filteredTests = tests.filter(test => {
        const q = searchTerm.toLowerCase();
        const matchesSearch = test.testName.toLowerCase().includes(q) ||
            test.category.toLowerCase().includes(q) ||
            (test.subCategory && test.subCategory.toLowerCase().includes(q));
        const matchesCategory = activeCategory === 'All' || test.category === activeCategory;
        return matchesSearch && matchesCategory;
    });

    const totalTestPages = Math.ceil(filteredTests.length / TESTS_PER_PAGE) || 1;
    const safeTestPage = Math.min(Math.max(1, testPage), totalTestPages);
    const paginatedTests = filteredTests.slice((safeTestPage - 1) * TESTS_PER_PAGE, safeTestPage * TESTS_PER_PAGE);

    const filteredDoctors = doctors.filter(doc => {
        const fullName = `Dr. ${doc.firstName} ${doc.lastName}`.toLowerCase();
        const matchesSearch = fullName.includes(doctorSearch.toLowerCase()) ||
            (doc.specialization && doc.specialization.toLowerCase().includes(doctorSearch.toLowerCase())) ||
            (doc.employeeCode && doc.employeeCode.toLowerCase().includes(doctorSearch.toLowerCase()));

        if (!matchesSearch) return false;

        const hasFee = doc.consultationFee !== null && doc.consultationFee !== undefined && Number(doc.consultationFee) > 0;
        if (doctorFilter === 'configured') return hasFee;
        if (doctorFilter === 'pending') return !hasFee;
        return true;
    });

    const totalDoctorPages = Math.ceil(filteredDoctors.length / DOCTORS_PER_PAGE) || 1;
    const safeDoctorPage = Math.min(Math.max(1, doctorPage), totalDoctorPages);
    const paginatedDoctors = filteredDoctors.slice((safeDoctorPage - 1) * DOCTORS_PER_PAGE, safeDoctorPage * DOCTORS_PER_PAGE);

    return (
        <div className="min-h-screen bg-[#f8fafc] flex flex-col font-sans text-slate-800">
            <StandardHeader onSync={() => { fetchTests(); fetchDoctors(); fetchRegistrationSettings(); fetchPharmacySettings(); fetchHospitalBranding(); fetchTimeSettings(); fetchTreatmentsCount(); }} isSyncing={loadingTests || loadingDoctors || loadingReg || loadingPharmacy || loadingTimeSettings} />

            {/* ── Sub Navigation Strip matching Manage OP ── */}
            <div className="bg-[#f1f5f9] border-b border-slate-300 px-4 pt-1 flex items-center justify-between text-xs shrink-0">
                <div className="flex items-center gap-1">
                    <button
                        type="button"
                        onClick={() => {
                            setActiveCluster('clinical');
                            if (!['casesheet', 'treatments', 'tests', 'picklists', 'forms'].includes(activeTab)) {
                                setActiveTab('casesheet');
                            }
                        }}
                        className={`px-4 py-1.5 text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer ${activeCluster === 'clinical'
                            ? 'border-t-2 border-[#ea580c] bg-white text-[#ea580c] border-x border-slate-300 -mb-[1px] shadow-2xs'
                            : 'text-slate-700 hover:text-slate-900 bg-transparent hover:bg-slate-200/50'
                            }`}
                    >
                        <ClipboardList size={13} />
                        <span>Clinical Masters</span>
                        <span className={`text-[10px] px-1.5 py-0.2 rounded font-bold ${activeCluster === 'clinical' ? 'bg-orange-100 text-[#ea580c]' : 'bg-slate-200 text-slate-600'
                            }`}>
                            5
                        </span>
                    </button>

                    <button
                        type="button"
                        onClick={() => {
                            setActiveCluster('tariffs');
                            if (!['doctors', 'registration', 'pharmacy', 'bedside-equipment', 'ip-procedures'].includes(activeTab)) {
                                setActiveTab('doctors');
                            }
                        }}
                        className={`px-4 py-1.5 text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer ${activeCluster === 'tariffs'
                            ? 'border-t-2 border-[#ea580c] bg-white text-[#ea580c] border-x border-slate-300 -mb-[1px] shadow-2xs'
                            : 'text-slate-700 hover:text-slate-900 bg-transparent hover:bg-slate-200/50'
                            }`}
                    >
                        <DollarSign size={13} />
                        <span>Tariffs & Billing</span>
                        <span className={`text-[10px] px-1.5 py-0.2 rounded font-bold ${activeCluster === 'tariffs' ? 'bg-orange-100 text-[#ea580c]' : 'bg-slate-200 text-slate-600'
                            }`}>
                            4
                        </span>
                    </button>

                    <button
                        type="button"
                        onClick={() => {
                            setActiveCluster('operations');
                            if (!['workflow', 'branding', 'regional'].includes(activeTab)) {
                                setActiveTab('workflow');
                            }
                        }}
                        className={`px-4 py-1.5 text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer ${activeCluster === 'operations'
                            ? 'border-t-2 border-[#ea580c] bg-white text-[#ea580c] border-x border-slate-300 -mb-[1px] shadow-2xs'
                            : 'text-slate-700 hover:text-slate-900 bg-transparent hover:bg-slate-200/50'
                            }`}
                    >
                        <Settings size={13} />
                        <span>Operations & Setup</span>
                        <span className={`text-[10px] px-1.5 py-0.2 rounded font-bold ${activeCluster === 'operations' ? 'bg-orange-100 text-[#ea580c]' : 'bg-slate-200 text-slate-600'
                            }`}>
                            3
                        </span>
                    </button>
                </div>

                <div className="flex items-center gap-2 pb-1">
                    <button
                        onClick={() => {
                            fetchTests();
                            fetchDoctors();
                            fetchRegistrationSettings();
                            fetchPharmacySettings();
                            fetchHospitalBranding();
                            fetchTimeSettings();
                            fetchTreatmentsCount();
                        }}
                        disabled={loadingTests || loadingDoctors || loadingReg || loadingPharmacy || loadingTimeSettings}
                        className="px-2.5 py-1 bg-white hover:bg-slate-100 text-slate-700 border border-slate-300 rounded text-xs font-semibold shadow-2xs transition-colors flex items-center gap-1.5 cursor-pointer"
                        title="Sync and Refresh All Settings"
                    >
                        <RefreshCw size={12} className={loadingTests || loadingDoctors || loadingReg || loadingPharmacy || loadingTimeSettings ? 'animate-spin' : ''} />
                        <span>Refresh</span>
                    </button>
                </div>
            </div>

            <main className="flex-1 w-full max-w-[1400px] mx-auto px-4 py-3 flex flex-col space-y-3">
                {/* ── Sub-Navigation / Filter Bar matching OP Manage ── */}
                <div className="bg-white border border-slate-300 rounded p-2 flex flex-wrap items-center justify-between gap-2 shadow-2xs shrink-0">
                    <div className="flex flex-wrap items-center gap-1.5">
                        <div className="flex items-center gap-1.5 pr-2.5 mr-1 border-r border-slate-200 shrink-0">
                            <Link
                                href="/dashboard"
                                className="p-1 text-slate-500 hover:text-slate-800 hover:bg-slate-100 rounded transition-colors"
                                title="Back to Dashboard"
                            >
                                <ArrowLeft size={15} />
                            </Link>
                            <span className="text-xs font-bold text-teal-700 tracking-tight">
                                {activeCluster === 'clinical' ? 'Clinical Masters' : activeCluster === 'tariffs' ? 'Tariffs & Billing' : 'Operations & Setup'}
                            </span>
                        </div>

                        {/* ── Sub-Tabs: Never Truncated ── */}
                        {activeCluster === 'clinical' && (
                            <>
                                <button
                                    type="button"
                                    onClick={() => setActiveTab('casesheet')}
                                    className={`px-3 py-1.5 text-xs font-bold rounded shadow-2xs flex items-center gap-1.5 transition-colors cursor-pointer ${activeTab === 'casesheet'
                                        ? 'bg-teal-600 text-white'
                                        : 'bg-white hover:bg-slate-50 text-slate-700 border border-slate-300'
                                        }`}
                                >
                                    <ClipboardList size={13} />
                                    <span>Case Sheet Designer</span>
                                    <span className={`text-[10px] px-1.5 py-0.2 rounded font-bold ${activeTab === 'casesheet' ? 'bg-white/20 text-white' : 'bg-teal-50 text-teal-700 border border-teal-200'
                                        }`}>
                                        Template
                                    </span>
                                </button>

                                <button
                                    type="button"
                                    onClick={() => setActiveTab('treatments')}
                                    className={`px-3 py-1.5 text-xs font-bold rounded shadow-2xs flex items-center gap-1.5 transition-colors cursor-pointer ${activeTab === 'treatments'
                                        ? 'bg-teal-600 text-white'
                                        : 'bg-white hover:bg-slate-50 text-slate-700 border border-slate-300'
                                        }`}
                                >
                                    <Syringe size={13} />
                                    <span>Treatment Procedures</span>
                                    <span className={`text-[10px] px-1.5 py-0.2 rounded font-bold ${activeTab === 'treatments' ? 'bg-white/20 text-white' : 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                                        }`}>
                                        {treatmentsCount}
                                    </span>
                                </button>

                                <button
                                    type="button"
                                    onClick={() => setActiveTab('tests')}
                                    className={`px-3 py-1.5 text-xs font-bold rounded shadow-2xs flex items-center gap-1.5 transition-colors cursor-pointer ${activeTab === 'tests'
                                        ? 'bg-teal-600 text-white'
                                        : 'bg-white hover:bg-slate-50 text-slate-700 border border-slate-300'
                                        }`}
                                >
                                    <Activity size={13} />
                                    <span>Diagnostic Tests</span>
                                    <span className={`text-[10px] px-1.5 py-0.2 rounded font-bold ${activeTab === 'tests' ? 'bg-white/20 text-white' : 'bg-slate-100 text-slate-700 border border-slate-200'
                                        }`}>
                                        {tests.length}
                                    </span>
                                </button>

                                <button
                                    type="button"
                                    onClick={() => setActiveTab('picklists')}
                                    className={`px-3 py-1.5 text-xs font-bold rounded shadow-2xs flex items-center gap-1.5 transition-colors cursor-pointer ${activeTab === 'picklists'
                                        ? 'bg-teal-600 text-white'
                                        : 'bg-white hover:bg-slate-50 text-slate-700 border border-slate-300'
                                        }`}
                                >
                                    <ListPlus size={13} />
                                    <span>Clinical Picklists</span>
                                    <span className={`text-[10px] px-1.5 py-0.2 rounded font-bold ${activeTab === 'picklists' ? 'bg-white/20 text-white' : 'bg-purple-50 text-purple-700 border border-purple-200'
                                        }`}>
                                        Complaints & Diagnoses
                                    </span>
                                </button>

                                <button
                                    type="button"
                                    onClick={() => setActiveTab('forms')}
                                    className={`px-3 py-1.5 text-xs font-bold rounded shadow-2xs flex items-center gap-1.5 transition-colors cursor-pointer ${activeTab === 'forms'
                                        ? 'bg-teal-600 text-white'
                                        : 'bg-white hover:bg-slate-50 text-slate-700 border border-slate-300'
                                        }`}
                                >
                                    <FileText size={13} />
                                    <span>Hospital Forms</span>
                                    <span className={`text-[10px] px-1.5 py-0.2 rounded font-bold ${activeTab === 'forms' ? 'bg-white/20 text-white' : 'bg-amber-50 text-amber-700 border border-amber-200'
                                        }`}>
                                        NABH
                                    </span>
                                </button>
                            </>
                        )}

                        {activeCluster === 'tariffs' && (
                            <>
                                <button
                                    type="button"
                                    onClick={() => setActiveTab('doctors')}
                                    className={`px-3 py-1.5 text-xs font-bold rounded shadow-2xs flex items-center gap-1.5 transition-colors cursor-pointer ${activeTab === 'doctors'
                                        ? 'bg-teal-600 text-white'
                                        : 'bg-white hover:bg-slate-50 text-slate-700 border border-slate-300'
                                        }`}
                                >
                                    <Stethoscope size={13} />
                                    <span>Doctor Consultation Fees</span>
                                    <span className={`text-[10px] px-1.5 py-0.2 rounded font-bold ${activeTab === 'doctors' ? 'bg-white/20 text-white' : 'bg-slate-100 text-slate-700 border border-slate-200'
                                        }`}>
                                        {doctors.length} Doctors
                                    </span>
                                </button>

                                <button
                                    type="button"
                                    onClick={() => setActiveTab('registration')}
                                    className={`px-3 py-1.5 text-xs font-bold rounded shadow-2xs flex items-center gap-1.5 transition-colors cursor-pointer ${activeTab === 'registration'
                                        ? 'bg-teal-600 text-white'
                                        : 'bg-white hover:bg-slate-50 text-slate-700 border border-slate-300'
                                        }`}
                                >
                                    <CreditCard size={13} />
                                    <span>OP Registration Fee</span>
                                    <span className={`text-[10px] px-1.5 py-0.2 rounded font-bold ${activeTab === 'registration' ? 'bg-white/20 text-white' : 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                                        }`}>
                                        {regSettings.isEnabled ? `₹${regSettings.amount}` : 'OFF'}
                                    </span>
                                </button>

                                <button
                                    type="button"
                                    onClick={() => setActiveTab('pharmacy')}
                                    className={`px-3 py-1.5 text-xs font-bold rounded shadow-2xs flex items-center gap-1.5 transition-colors cursor-pointer ${activeTab === 'pharmacy'
                                        ? 'bg-teal-600 text-white'
                                        : 'bg-white hover:bg-slate-50 text-slate-700 border border-slate-300'
                                        }`}
                                >
                                    <Pill size={13} />
                                    <span>Pharmacy Billing Mode</span>
                                    <span className={`text-[10px] px-1.5 py-0.2 rounded font-bold ${activeTab === 'pharmacy' ? 'bg-white/20 text-white' : 'bg-indigo-50 text-indigo-700 border border-indigo-200'
                                        }`}>
                                        {pharmacyMode === 'PHARMACY' ? 'PHARMACY' : 'CASHIER'}
                                    </span>
                                </button>

                                <button
                                    type="button"
                                    onClick={() => setActiveTab('bedside-equipment')}
                                    className={`px-3 py-1.5 text-xs font-bold rounded shadow-2xs flex items-center gap-1.5 transition-colors cursor-pointer ${activeTab === 'bedside-equipment'
                                        ? 'bg-teal-600 text-white'
                                        : 'bg-white hover:bg-slate-50 text-slate-700 border border-slate-300'
                                        }`}
                                >
                                    <Activity size={13} />
                                    <span>Bedside Equipment (Hourly)</span>
                                    <span className={`text-[10px] px-1.5 py-0.2 rounded font-bold ${activeTab === 'bedside-equipment' ? 'bg-white/20 text-white' : 'bg-amber-50 text-amber-700 border border-amber-200'
                                        }`}>
                                        {equipmentRates.filter(e => e.isActive).length} Items
                                    </span>
                                </button>

                                <button
                                    type="button"
                                    onClick={() => setActiveTab('ip-procedures')}
                                    className={`px-3 py-1.5 text-xs font-bold rounded shadow-2xs flex items-center gap-1.5 transition-colors cursor-pointer ${activeTab === 'ip-procedures'
                                        ? 'bg-teal-600 text-white'
                                        : 'bg-white hover:bg-slate-50 text-slate-700 border border-slate-300'
                                        }`}
                                >
                                    <Stethoscope size={13} />
                                    <span>IP Procedures (Qty / Hourly)</span>
                                    <span className={`text-[10px] px-1.5 py-0.2 rounded font-bold ${activeTab === 'ip-procedures' ? 'bg-white/20 text-white' : 'bg-teal-50 text-teal-700 border border-teal-200'
                                        }`}>
                                        {procedureRates.filter(p => p.isActive).length} Items
                                    </span>
                                </button>
                            </>
                        )}

                        {activeCluster === 'operations' && (
                            <>
                                <button
                                    type="button"
                                    onClick={() => setActiveTab('workflow')}
                                    className={`px-3 py-1.5 text-xs font-bold rounded shadow-2xs flex items-center gap-1.5 transition-colors cursor-pointer ${activeTab === 'workflow'
                                        ? 'bg-teal-600 text-white'
                                        : 'bg-white hover:bg-slate-50 text-slate-700 border border-slate-300'
                                        }`}
                                >
                                    <Activity size={13} />
                                    <span>OP & IP Workflow Policies</span>
                                    <span className={`text-[10px] px-1.5 py-0.2 rounded font-bold ${activeTab === 'workflow' ? 'bg-white/20 text-white' : 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                                        }`}>
                                        {workflowMode === 'RECEPTIONIST_NURSE' ? 'Nurse Triage' : 'Standard OP'} • {ipBillingMode === 'UPFRONT_COUNTER' ? 'IP Upfront' : 'IP Discharge'}
                                    </span>
                                </button>

                                <button
                                    type="button"
                                    onClick={() => setActiveTab('branding')}
                                    className={`px-3 py-1.5 text-xs font-bold rounded shadow-2xs flex items-center gap-1.5 transition-colors cursor-pointer ${activeTab === 'branding'
                                        ? 'bg-teal-600 text-white'
                                        : 'bg-white hover:bg-slate-50 text-slate-700 border border-slate-300'
                                        }`}
                                >
                                    <Building2 size={13} />
                                    <span>Hospital Letterhead & Header</span>
                                    <span className={`text-[10px] px-1.5 py-0.2 rounded font-bold ${activeTab === 'branding' ? 'bg-white/20 text-white' : 'bg-teal-50 text-teal-700 border border-teal-200'
                                        }`}>
                                        NABH
                                    </span>
                                </button>

                                <button
                                    type="button"
                                    onClick={() => setActiveTab('regional')}
                                    className={`px-3 py-1.5 text-xs font-bold rounded shadow-2xs flex items-center gap-1.5 transition-colors cursor-pointer ${activeTab === 'regional'
                                        ? 'bg-teal-600 text-white'
                                        : 'bg-white hover:bg-slate-50 text-slate-700 border border-slate-300'
                                        }`}
                                >
                                    <Clock size={13} />
                                    <span>Timezone & Clock Standard</span>
                                    <span className={`text-[10px] px-1.5 py-0.2 rounded font-bold ${activeTab === 'regional' ? 'bg-white/20 text-white' : 'bg-indigo-50 text-indigo-700 border border-indigo-200'
                                        }`}>
                                        {timeSettings.timeFormat}
                                    </span>
                                </button>
                            </>
                        )}
                    </div>

                    <div className="flex items-center gap-2 pr-1">
                        <span className="text-[11px] font-semibold text-slate-500">
                            {hospitalBranding.hospitalName || 'Celeris Hospital'} &bull; Settings
                        </span>
                    </div>
                </div>

                {/* ════════════════════════════════════════════════════════════════
                    CLINICAL TAB 1: OP CASE SHEET DESIGNER
                   ════════════════════════════════════════════════════════════════ */}
                {activeTab === 'casesheet' && (
                    <OPCaseSheetConfigView />
                )}

                {/* ════════════════════════════════════════════════════════════════
                    CLINICAL TAB 2: TREATMENT PROCEDURES MASTER
                   ════════════════════════════════════════════════════════════════ */}
                {activeTab === 'treatments' && (
                    <TreatmentsMasterSettingsView />
                )}

                {/* ════════════════════════════════════════════════════════════════
                    CLINICAL TAB 3: CLINICAL PICKLISTS MASTER (COMPLAINTS & DIAGNOSES)
                   ════════════════════════════════════════════════════════════════ */}
                {activeTab === 'picklists' && (
                    <ClinicalPicklistsSettingsView />
                )}

                {/* ════════════════════════════════════════════════════════════════
                    CLINICAL TAB 4: HOSPITAL FORMS MANAGER (NABH & CUSTOM)
                   ════════════════════════════════════════════════════════════════ */}
                {activeTab === 'forms' && (
                    <HospitalFormsManagerView />
                )}

                {/* ════════════════════════════════════════════════════════════════
                    TAB 1: DIAGNOSTIC TEST FEES & NORMAL REFERENCE VALUES
                   ════════════════════════════════════════════════════════════════ */}
                {activeTab === 'tests' && (
                    <div className="space-y-3.5">
                        {/* ── Top Header Strip (Consistent with Clinical Masters) ── */}
                        <div className="bg-white rounded-lg p-3.5 border border-slate-200 shadow-2xs flex flex-wrap items-center justify-between gap-3">
                            <div>
                                <div className="flex items-center gap-2">
                                    <h2 className="text-sm font-bold text-slate-900 tracking-tight flex items-center gap-1.5">
                                        <Activity size={16} className="text-teal-700" />
                                        Diagnostic Tests &amp; Lab Master
                                    </h2>
                                    <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-teal-50 text-teal-800 border border-teal-200">
                                        {tests.length} Tests Active
                                    </span>
                                </div>
                                <p className="text-xs text-slate-500 mt-0.5">
                                    Configure pathology, radiology, and diagnostic test pricing and reference parameters
                                </p>
                            </div>

                            <button
                                onClick={() => handleOpenTestModal()}
                                className="px-3.5 py-1.5 bg-teal-700 hover:bg-teal-800 text-white rounded text-xs font-bold shadow-2xs inline-flex items-center gap-1.5 transition-colors cursor-pointer shrink-0"
                            >
                                <Plus size={14} />
                                <span>Add New Test</span>
                            </button>
                        </div>

                        {/* ── Search & Category Filter Bar ── */}
                        <div className="bg-white rounded-lg p-3 border border-slate-200 shadow-2xs flex flex-wrap items-center justify-between gap-3">
                            <div className="relative flex-1 min-w-[220px] max-w-sm">
                                <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 w-3.5 h-3.5" />
                                <input
                                    type="text"
                                    placeholder="Search test name or category..."
                                    value={searchTerm}
                                    onChange={(e) => setSearchTerm(e.target.value)}
                                    className="w-full pl-8 pr-7 py-1.5 bg-slate-50 border border-slate-300 rounded text-xs font-medium text-slate-900 focus:bg-white focus:outline-none focus:border-teal-600 placeholder:text-slate-400"
                                />
                                {searchTerm && (
                                    <button
                                        onClick={() => setSearchTerm('')}
                                        className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
                                    >
                                        <X size={13} />
                                    </button>
                                )}
                            </div>
                            <div className="flex items-center gap-1.5 flex-wrap">
                                {existingCategories.map(cat => (
                                    <button
                                        key={cat}
                                        onClick={() => setActiveCategory(cat)}
                                        className={`px-2.5 py-1 rounded text-xs font-bold whitespace-nowrap transition-all cursor-pointer border ${activeCategory === cat
                                            ? 'bg-teal-700 text-white border-teal-700 shadow-2xs'
                                            : 'bg-slate-100 text-slate-700 hover:bg-slate-200 border-slate-200'
                                            }`}
                                    >
                                        {cat}
                                    </button>
                                ))}
                            </div>
                        </div>

                        {/* Standard HMS Table */}
                        <div className="bg-white rounded-lg border border-slate-200 shadow-2xs overflow-hidden">
                            {loadingTests && tests.length === 0 ? (
                                <div className="py-20 flex flex-col items-center justify-center space-y-3">
                                    <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-teal-700"></div>
                                    <p className="text-slate-500 font-semibold animate-pulse text-xs">Loading tests...</p>
                                </div>
                            ) : filteredTests.length === 0 ? (
                                <div className="py-16 text-center text-slate-500 font-medium bg-slate-50">
                                    <div className="max-w-xs mx-auto space-y-2">
                                        <p className="text-sm font-bold text-slate-700">No Tests Found</p>
                                        <p className="text-xs text-slate-500">
                                            There are no tests matching your search query or category filter.
                                        </p>
                                    </div>
                                </div>
                            ) : (
                                <>
                                    <div className="overflow-x-auto">
                                        <table className="w-full border-collapse text-left">
                                            <thead className="bg-[#f8fafc] border-b border-slate-200">
                                                <tr className="text-[11px] font-bold text-slate-700 uppercase tracking-wider">
                                                    <th className="w-14 px-3 py-2.5 text-center">#</th>
                                                    <th className="px-4 py-2.5 text-left min-w-[220px]">Test Name</th>
                                                    <th className="w-48 px-3 py-2.5 text-center">Category</th>
                                                    <th className="w-44 px-4 py-2.5 text-right pr-6">Price (₹)</th>
                                                    <th className="w-44 px-3 py-2.5 text-center">Actions</th>
                                                </tr>
                                            </thead>
                                            <tbody className="divide-y divide-slate-200 bg-white text-xs">
                                                {paginatedTests.map((test, index) => {
                                                    const isInlineEditing = inlineEditingTestId === test.id;
                                                    return (
                                                        <tr
                                                            key={test.id}
                                                            className="transition-colors hover:bg-teal-50/40"
                                                        >
                                                            {/* SL # */}
                                                            <td className="w-14 px-3 py-2.5 text-center font-mono text-xs font-bold text-slate-500 align-middle">
                                                                {(safeTestPage - 1) * TESTS_PER_PAGE + index + 1}
                                                            </td>

                                                            {/* Test Name */}
                                                            <td className="px-4 py-2.5 whitespace-nowrap align-middle">
                                                                <div className="flex items-center gap-2">
                                                                    <span className="font-bold text-slate-900">{test.testName}</span>
                                                                    {Array.isArray(test.parameters) && test.parameters.length > 0 ? (
                                                                        <span className="text-[10px] bg-teal-50 text-teal-800 border border-teal-200 px-2 py-0.5 rounded font-bold font-mono">
                                                                            {test.parameters.length} params
                                                                        </span>
                                                                    ) : (
                                                                        <span className="text-[10px] bg-slate-100 text-slate-500 px-1.5 py-0.5 rounded font-medium">
                                                                            Single
                                                                        </span>
                                                                    )}
                                                                </div>
                                                            </td>

                                                            {/* Category & Sub Category */}
                                                            <td className="w-48 px-3 py-2.5 text-center whitespace-nowrap align-middle">
                                                                <div className="flex flex-col items-center gap-1">
                                                                    <span className="inline-block text-[10.5px] text-teal-800 bg-teal-50 border border-teal-200 px-2.5 py-0.5 rounded font-bold uppercase tracking-wider">
                                                                        {test.category}
                                                                    </span>
                                                                    {test.subCategory && (
                                                                        <span className="inline-block text-[9.5px] text-slate-600 bg-slate-100 border border-slate-200 px-2 py-0.5 rounded font-semibold">
                                                                            {test.subCategory}
                                                                        </span>
                                                                    )}
                                                                </div>
                                                            </td>

                                                            {/* Price */}
                                                            <td className="w-44 px-4 py-2.5 text-right pr-6 whitespace-nowrap align-middle">
                                                                {isInlineEditing ? (
                                                                    <div className="flex items-center justify-end gap-1.5">
                                                                        <span className="text-slate-500 font-bold">₹</span>
                                                                        <input
                                                                            type="number"
                                                                            value={inlineTestPrice}
                                                                            onChange={(e) => setInlineTestPrice(e.target.value)}
                                                                            onKeyDown={(e) => {
                                                                                if (e.key === 'Enter') handleQuickUpdateTestPrice(test.id);
                                                                                if (e.key === 'Escape') setInlineEditingTestId(null);
                                                                            }}
                                                                            className="w-24 px-2 py-1 bg-white border border-teal-600 rounded text-xs font-bold text-slate-900 focus:outline-none text-right font-mono"
                                                                            autoFocus
                                                                        />
                                                                        <button
                                                                            onClick={() => handleQuickUpdateTestPrice(test.id)}
                                                                            className="p-1 bg-emerald-600 text-white rounded hover:bg-emerald-700 shadow-2xs cursor-pointer"
                                                                            title="Save"
                                                                        >
                                                                            <Check size={13} />
                                                                        </button>
                                                                        <button
                                                                            onClick={() => setInlineEditingTestId(null)}
                                                                            className="p-1 bg-slate-200 text-slate-700 rounded hover:bg-slate-300 shadow-2xs cursor-pointer"
                                                                            title="Cancel"
                                                                        >
                                                                            <X size={13} />
                                                                        </button>
                                                                    </div>
                                                                ) : (
                                                                    <div
                                                                        onClick={() => {
                                                                            setInlineEditingTestId(test.id);
                                                                            setInlineTestPrice(test.price.toString());
                                                                        }}
                                                                        className="inline-flex items-center justify-end gap-1.5 font-mono font-bold text-slate-900 cursor-pointer hover:text-teal-700 transition-colors"
                                                                        title="Click to edit price"
                                                                    >
                                                                        <span>₹{Number(test.price).toLocaleString('en-IN', { minimumFractionDigits: 2 })}</span>
                                                                        <Edit2 size={11} className="text-slate-400 hover:text-teal-600 shrink-0" />
                                                                    </div>
                                                                )}
                                                            </td>

                                                            {/* Actions */}
                                                            <td className="w-44 px-3 py-2.5 text-center whitespace-nowrap align-middle">
                                                                <div className="flex items-center justify-center gap-1.5">
                                                                    <button
                                                                        onClick={() => handleOpenTestModal(test)}
                                                                        className="px-2.5 py-1 bg-teal-50 hover:bg-teal-100 text-teal-800 border border-teal-300 rounded text-[11px] font-bold shadow-2xs inline-flex items-center gap-1 transition-all cursor-pointer"
                                                                        title="Edit test"
                                                                    >
                                                                        <Edit2 size={12} />
                                                                        <span>Edit</span>
                                                                    </button>
                                                                    <button
                                                                        onClick={() => handleDeleteTest(test.id, test.testName)}
                                                                        className="px-2.5 py-1 bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-300 rounded text-[11px] font-bold shadow-2xs inline-flex items-center gap-1 transition-all cursor-pointer"
                                                                        title="Delete test"
                                                                    >
                                                                        <Trash2 size={12} />
                                                                        <span>Delete</span>
                                                                    </button>
                                                                </div>
                                                            </td>
                                                        </tr>
                                                    );
                                                })}
                                            </tbody>
                                        </table>
                                    </div>

                                    {/* Instant Client-side Pagination Footer */}
                                    <div className="bg-slate-200/95 border-t border-slate-300 px-4 py-2.5 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs">
                                        <div className="text-slate-600 font-medium">
                                            Showing <span className="font-bold text-slate-900">{filteredTests.length > 0 ? (safeTestPage - 1) * TESTS_PER_PAGE + 1 : 0}</span> to <span className="font-bold text-slate-900">{Math.min(safeTestPage * TESTS_PER_PAGE, filteredTests.length)}</span> of <span className="font-bold text-slate-900">{filteredTests.length}</span> Test Items
                                        </div>

                                        {totalTestPages > 1 && (
                                            <div className="flex items-center gap-1.5">
                                                <button
                                                    onClick={() => setTestPage(1)}
                                                    disabled={safeTestPage <= 1}
                                                    className="px-2.5 py-1 bg-slate-100 hover:bg-slate-300 text-slate-800 disabled:opacity-40 disabled:cursor-not-allowed rounded font-bold border border-slate-300 transition shadow-2xs cursor-pointer"
                                                    title="First Page"
                                                >
                                                    «
                                                </button>
                                                <button
                                                    onClick={() => setTestPage(prev => Math.max(1, prev - 1))}
                                                    disabled={safeTestPage <= 1}
                                                    className="px-3 py-1 bg-slate-100 hover:bg-slate-300 text-slate-800 disabled:opacity-40 disabled:cursor-not-allowed rounded font-bold border border-slate-300 transition shadow-2xs cursor-pointer"
                                                >
                                                    Previous
                                                </button>
                                                <span className="px-2.5 py-1 bg-slate-100 border border-slate-300 rounded font-bold text-slate-900 shadow-2xs">
                                                    Page {safeTestPage} of {totalTestPages}
                                                </span>
                                                <button
                                                    onClick={() => setTestPage(prev => Math.min(totalTestPages, prev + 1))}
                                                    disabled={safeTestPage >= totalTestPages}
                                                    className="px-3 py-1 bg-slate-100 hover:bg-slate-300 text-slate-800 disabled:opacity-40 disabled:cursor-not-allowed rounded font-bold border border-slate-300 transition shadow-2xs cursor-pointer"
                                                >
                                                    Next
                                                </button>
                                                <button
                                                    onClick={() => setTestPage(totalTestPages)}
                                                    disabled={safeTestPage >= totalTestPages}
                                                    className="px-2.5 py-1 bg-slate-100 hover:bg-slate-300 text-slate-800 disabled:opacity-40 disabled:cursor-not-allowed rounded font-bold border border-slate-300 transition shadow-2xs cursor-pointer"
                                                    title="Last Page"
                                                >
                                                    »
                                                </button>
                                            </div>
                                        )}
                                    </div>
                                </>
                            )}
                        </div>
                    </div>
                )}

                {/* ════════════════════════════════════════════════════════════════
                    TAB 2: DOCTORS CONSULTATION FEES
                   ════════════════════════════════════════════════════════════════ */}
                {activeTab === 'doctors' && (
                    <div className="space-y-3.5">
                        {/* Filter Bar */}
                        <div className="bg-white rounded p-3 shadow-2xs space-y-2.5">
                            <div className="flex flex-col md:flex-row justify-between items-center gap-3">
                                <div className="flex items-center gap-1 overflow-x-auto scrollbar-hide w-full md:w-auto">
                                    <button
                                        onClick={() => setDoctorFilter('all')}
                                        className={`px-3 py-1.5 rounded text-xs font-bold whitespace-nowrap transition-all cursor-pointer ${doctorFilter === 'all'
                                            ? 'bg-blue-600 text-white shadow-2xs'
                                            : 'bg-slate-100 text-slate-700 hover:bg-slate-200 border border-slate-300'
                                            }`}
                                    >
                                        All Doctors ({doctors.length})
                                    </button>
                                    <button
                                        onClick={() => setDoctorFilter('configured')}
                                        className={`px-3 py-1.5 rounded text-xs font-bold whitespace-nowrap transition-all cursor-pointer ${doctorFilter === 'configured'
                                            ? 'bg-blue-600 text-white shadow-2xs'
                                            : 'bg-slate-100 text-slate-700 hover:bg-slate-200 border border-slate-300'
                                            }`}
                                    >
                                        Fee Configured ({doctors.filter(d => d.consultationFee && Number(d.consultationFee) > 0).length})
                                    </button>
                                    <button
                                        onClick={() => setDoctorFilter('pending')}
                                        className={`px-3 py-1.5 rounded text-xs font-bold whitespace-nowrap transition-all cursor-pointer ${doctorFilter === 'pending'
                                            ? 'bg-blue-600 text-white shadow-2xs'
                                            : 'bg-slate-100 text-slate-700 hover:bg-slate-200 border border-slate-300'
                                            }`}
                                    >
                                        Fee Pending ({doctors.filter(d => !d.consultationFee || Number(d.consultationFee) <= 0).length})
                                    </button>
                                </div>

                                <div className="flex items-center gap-2 w-full md:w-auto">
                                    <div className="relative flex-1 md:w-72">
                                        <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400 w-3.5 h-3.5" />
                                        <input
                                            type="text"
                                            placeholder="Search doctor or specialization..."
                                            value={doctorSearch}
                                            onChange={(e) => setDoctorSearch(e.target.value)}
                                            className="w-full pl-8 pr-3 py-1.5 bg-slate-50 border border-slate-300 rounded text-xs font-medium text-slate-900 focus:bg-white focus:ring-2 focus:ring-blue-500 shadow-2xs placeholder:text-slate-400"
                                        />
                                        {doctorSearch && (
                                            <button
                                                onClick={() => setDoctorSearch('')}
                                                className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                                            >
                                                <X size={13} />
                                            </button>
                                        )}
                                    </div>
                                    <button
                                        type="button"
                                        onClick={() => handleOpenDoctorModal(null)}
                                        className="px-3 py-1.5 bg-teal-600 hover:bg-teal-700 text-white rounded text-xs font-bold flex items-center gap-1.5 shadow-2xs transition cursor-pointer shrink-0"
                                    >
                                        <Plus size={14} />
                                        <span>Add Doctor</span>
                                    </button>
                                </div>
                            </div>
                        </div>

                        {/* Doctors Table (Exact Diagnostics Style) */}
                        <div className="bg-white rounded shadow-2xs overflow-hidden">
                            {loadingDoctors && doctors.length === 0 ? (
                                <div className="py-20 flex flex-col items-center justify-center space-y-3">
                                    <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
                                    <p className="text-slate-500 font-semibold animate-pulse text-xs">Loading doctors...</p>
                                </div>
                            ) : filteredDoctors.length === 0 ? (
                                <div className="py-16 text-center text-slate-500 font-medium bg-slate-50">
                                    <div className="max-w-xs mx-auto space-y-2">
                                        <p className="text-sm font-bold text-slate-700">No Doctors Found</p>
                                        <p className="text-xs text-slate-500">
                                            There are no doctors matching your search query or filter.
                                        </p>
                                    </div>
                                </div>
                            ) : (
                                <>
                                    <div className="overflow-x-auto">
                                        <table className="w-full border-collapse text-left divide-x divide-slate-200">
                                            <thead className="bg-slate-200 border-b border-slate-300">
                                                <tr className="divide-x divide-slate-300 text-[12px] font-bold text-slate-700 uppercase tracking-wider">
                                                    <th className="px-2.5 py-2.5 text-center w-10 bg-slate-300/60">#</th>
                                                    <th className="px-2.5 py-2.5 min-w-[100px]">Doctor Code</th>
                                                    <th className="px-3 py-2.5 min-w-[200px]">Doctor Name</th>
                                                    <th className="px-3 py-2.5 min-w-[150px]">Specialization</th>
                                                    <th className="px-2.5 py-2.5 text-center min-w-[100px]">Status</th>
                                                    <th className="px-3 py-2.5 min-w-[140px]">Consultation Fee</th>
                                                    <th className="px-2.5 py-2.5 text-center min-w-[130px] bg-slate-300/40">Actions</th>
                                                </tr>
                                            </thead>
                                            <tbody className="divide-y divide-slate-200 bg-white text-[13px]">
                                                {paginatedDoctors.map((doc, idx) => {
                                                    const hasFee = doc.consultationFee !== null && doc.consultationFee !== undefined && Number(doc.consultationFee) > 0;
                                                    const isInline = inlineDoctorId === doc.id;
                                                    const isEven = idx % 2 === 1;
                                                    return (
                                                        <tr
                                                            key={doc.id}
                                                            className={`divide-x divide-slate-200 transition-colors ${isEven ? 'bg-slate-50/70' : 'bg-white'
                                                                } hover:bg-blue-50/80`}
                                                        >
                                                            {/* SL # */}
                                                            <td className="px-2.5 py-2.5 text-center font-mono text-[12px] font-bold text-slate-500 bg-slate-100/60 align-middle">
                                                                {(safeDoctorPage - 1) * DOCTORS_PER_PAGE + idx + 1}
                                                            </td>

                                                            {/* Doctor Code */}
                                                            <td className="px-2.5 py-2.5 whitespace-nowrap align-middle">
                                                                <span className="font-mono font-bold text-blue-900 bg-blue-100 border border-blue-300 px-2 py-0.5 rounded text-[13px] shadow-2xs">
                                                                    {doc.employeeCode}
                                                                </span>
                                                            </td>

                                                            {/* Doctor Name */}
                                                            <td className="px-3 py-2.5 whitespace-nowrap align-middle">
                                                                <div className="font-bold text-slate-900">
                                                                    Dr. {doc.firstName} {doc.lastName}
                                                                </div>
                                                                <div className="text-[11px] text-slate-500 font-mono">
                                                                    {doc.phone || doc.email || '—'}
                                                                </div>
                                                            </td>

                                                            {/* Specialization */}
                                                            <td className="px-3 py-2.5 whitespace-nowrap align-middle text-slate-800 font-medium">
                                                                {doc.specialization || 'General Physician'}
                                                            </td>

                                                            {/* Status */}
                                                            <td className="px-2.5 py-2.5 text-center whitespace-nowrap align-middle">
                                                                <span className={`px-2.5 py-1 rounded text-[11px] font-extrabold uppercase tracking-wider border shadow-2xs ${doc.employmentStatus === 'ACTIVE'
                                                                    ? 'bg-emerald-100 text-emerald-800 border-emerald-300'
                                                                    : 'bg-slate-100 text-slate-600 border-slate-300'
                                                                    }`}>
                                                                    {doc.employmentStatus || 'ACTIVE'}
                                                                </span>
                                                            </td>

                                                            {/* Consultation Fee */}
                                                            <td className="px-3 py-2.5 whitespace-nowrap align-middle">
                                                                {isInline ? (
                                                                    <div className="flex items-center gap-1.5">
                                                                        <span className="text-slate-500 font-bold">₹</span>
                                                                        <input
                                                                            type="number"
                                                                            value={inlineDoctorFee}
                                                                            onChange={(e) => setInlineDoctorFee(e.target.value)}
                                                                            onKeyDown={(e) => {
                                                                                if (e.key === 'Enter') handleSaveDoctorFee(doc.id, inlineDoctorFee);
                                                                                if (e.key === 'Escape') setInlineDoctorId(null);
                                                                            }}
                                                                            placeholder="Fee"
                                                                            className="w-24 px-2 py-1 bg-white border border-blue-500 rounded text-xs font-bold text-slate-900 focus:outline-none"
                                                                            autoFocus
                                                                        />
                                                                        <button
                                                                            onClick={() => handleSaveDoctorFee(doc.id, inlineDoctorFee)}
                                                                            disabled={savingDoctorId === doc.id}
                                                                            className="p-1 bg-emerald-600 text-white rounded hover:bg-emerald-700 shadow-2xs"
                                                                            title="Save"
                                                                        >
                                                                            <Check size={13} />
                                                                        </button>
                                                                        <button
                                                                            onClick={() => setInlineDoctorId(null)}
                                                                            className="p-1 bg-slate-200 text-slate-700 rounded hover:bg-slate-300 shadow-2xs"
                                                                            title="Cancel"
                                                                        >
                                                                            <X size={13} />
                                                                        </button>
                                                                    </div>
                                                                 ) : hasFee ? (
                                                                    <div>
                                                                        <div
                                                                            onClick={() => {
                                                                                setInlineDoctorId(doc.id);
                                                                                setInlineDoctorFee(String(doc.consultationFee));
                                                                            }}
                                                                            className="inline-flex items-center gap-1.5 font-mono font-bold text-slate-900 cursor-pointer hover:text-blue-600 transition-colors"
                                                                            title="Click to edit fee"
                                                                        >
                                                                            <span>₹{Number(doc.consultationFee).toLocaleString('en-IN', { minimumFractionDigits: 2 })}</span>
                                                                            <Edit2 size={11} className="text-slate-400 hover:text-blue-500" />
                                                                        </div>
                                                                        {doctorFeeMaster[doc.id]?.roomVisitingCharges && Object.values(doctorFeeMaster[doc.id].roomVisitingCharges).filter((v: any) => Number(v) > 0).length > 0 && (
                                                                            <div className="text-[10px] font-bold text-indigo-700 bg-indigo-50 border border-indigo-200 px-1.5 py-0.2 rounded inline-block mt-0.5 ml-1.5">
                                                                                IP: {Object.values(doctorFeeMaster[doc.id].roomVisitingCharges).filter((v: any) => Number(v) > 0).length} Rooms
                                                                            </div>
                                                                        )}
                                                                    </div>
                                                                ) : (
                                                                    <button
                                                                        onClick={() => {
                                                                            setInlineDoctorId(doc.id);
                                                                            setInlineDoctorFee('500');
                                                                        }}
                                                                        className="px-2 py-0.5 rounded text-[11px] font-extrabold uppercase tracking-wider border shadow-2xs bg-amber-100 text-amber-800 border-amber-300 hover:bg-amber-200 transition-colors"
                                                                    >
                                                                        + Set Fee
                                                                    </button>
                                                                )}
                                                            </td>

                                                            {/* Actions */}
                                                            <td className="px-2.5 py-2.5 text-center align-middle">
                                                                <div className="flex items-center justify-center gap-1.5">
                                                                    <button
                                                                        onClick={() => handleOpenDoctorModal(doc)}
                                                                        className="px-2 py-1 bg-blue-50 hover:bg-blue-100 text-blue-700 border border-blue-300 rounded text-[11px] font-bold shadow-2xs inline-flex items-center gap-1 transition-all cursor-pointer"
                                                                    >
                                                                        <Edit2 size={12} />
                                                                        <span>{hasFee ? 'Edit Fee' : 'Set Fee'}</span>
                                                                    </button>
                                                                    <button
                                                                        onClick={() => handleOpenDoctorSchedule(doc)}
                                                                        className="p-1 bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-300 rounded shadow-2xs inline-flex items-center justify-center transition-all cursor-pointer"
                                                                        title="Edit Doctor Availability & Weekly OPD Schedule (e.g. Set Tuesday Off)"
                                                                    >
                                                                        <Calendar size={13} />
                                                                    </button>
                                                                </div>
                                                            </td>
                                                        </tr>
                                                    );
                                                })}
                                            </tbody>
                                        </table>
                                    </div>

                                    {/* Instant Client-side Pagination Footer */}
                                    <div className="bg-slate-200/95 border-t border-slate-300 px-4 py-2.5 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs">
                                        <div className="text-slate-600 font-medium">
                                            Showing <span className="font-bold text-slate-900">{filteredDoctors.length > 0 ? (safeDoctorPage - 1) * DOCTORS_PER_PAGE + 1 : 0}</span> to <span className="font-bold text-slate-900">{Math.min(safeDoctorPage * DOCTORS_PER_PAGE, filteredDoctors.length)}</span> of <span className="font-bold text-slate-900">{filteredDoctors.length}</span> Doctors
                                        </div>

                                        {totalDoctorPages > 1 && (
                                            <div className="flex items-center gap-1.5">
                                                <button
                                                    onClick={() => setDoctorPage(1)}
                                                    disabled={safeDoctorPage <= 1}
                                                    className="px-2.5 py-1 bg-slate-100 hover:bg-slate-300 text-slate-800 disabled:opacity-40 disabled:cursor-not-allowed rounded font-bold border border-slate-300 transition shadow-2xs cursor-pointer"
                                                    title="First Page"
                                                >
                                                    «
                                                </button>
                                                <button
                                                    onClick={() => setDoctorPage(prev => Math.max(1, prev - 1))}
                                                    disabled={safeDoctorPage <= 1}
                                                    className="px-3 py-1 bg-slate-100 hover:bg-slate-300 text-slate-800 disabled:opacity-40 disabled:cursor-not-allowed rounded font-bold border border-slate-300 transition shadow-2xs cursor-pointer"
                                                >
                                                    Previous
                                                </button>
                                                <span className="px-2.5 py-1 bg-slate-100 border border-slate-300 rounded font-bold text-slate-900 shadow-2xs">
                                                    Page {safeDoctorPage} of {totalDoctorPages}
                                                </span>
                                                <button
                                                    onClick={() => setDoctorPage(prev => Math.min(totalDoctorPages, prev + 1))}
                                                    disabled={safeDoctorPage >= totalDoctorPages}
                                                    className="px-3 py-1 bg-slate-100 hover:bg-slate-300 text-slate-800 disabled:opacity-40 disabled:cursor-not-allowed rounded font-bold border border-slate-300 transition shadow-2xs cursor-pointer"
                                                >
                                                    Next
                                                </button>
                                                <button
                                                    onClick={() => setDoctorPage(totalDoctorPages)}
                                                    disabled={safeDoctorPage >= totalDoctorPages}
                                                    className="px-2.5 py-1 bg-slate-100 hover:bg-slate-300 text-slate-800 disabled:opacity-40 disabled:cursor-not-allowed rounded font-bold border border-slate-300 transition shadow-2xs cursor-pointer"
                                                    title="Last Page"
                                                >
                                                    »
                                                </button>
                                            </div>
                                        )}
                                    </div>
                                </>
                            )}
                        </div>
                    </div>
                )}

                {/* ════════════════════════════════════════════════════════════════
                    TAB 3: REGISTRATION FEE CONFIGURATION & TOGGLE
                   ════════════════════════════════════════════════════════════════ */}
                {activeTab === 'registration' && (
                    <div className="space-y-4 animate-in fade-in duration-150">
                        <div className="bg-white border border-slate-300 shadow-2xs p-5 space-y-6">

                            {/* Top Header & Interactive Status Bar */}
                            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-200">
                                <div className="space-y-1">
                                    <div className="flex items-center gap-2">
                                        <CreditCard className="text-blue-600" size={20} />
                                        <h2 className="text-base font-bold text-slate-900 tracking-tight">
                                            Hospital Patient Registration Fee
                                        </h2>
                                        {regSettings.isEnabled ? (
                                            <span className="bg-emerald-100 text-emerald-800 border border-emerald-300 px-2.5 py-0.5 text-[11px] font-extrabold uppercase tracking-wider">
                                                Active · Charging ₹{regSettings.amount}
                                            </span>
                                        ) : (
                                            <span className="bg-slate-100 text-slate-600 border border-slate-300 px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wider">
                                                Disabled · Waived by Hospital
                                            </span>
                                        )}
                                    </div>
                                    <p className="text-xs text-slate-500">
                                        Configure the standard registration charge, validity, and collection policy for new patients.
                                    </p>
                                </div>

                                {/* Master Toggle Switch */}
                                <div className="flex items-center gap-3 bg-slate-50 border border-slate-200 px-4 py-2.5">
                                    <div>
                                        <p className="text-xs font-bold text-slate-800">Registration Fee Status</p>
                                        <p className="text-[11px] text-slate-500 font-medium">
                                            {regSettings.isEnabled ? 'Fee will be collected' : 'Fee is waived / ₹0'}
                                        </p>
                                    </div>
                                    <button
                                        type="button"
                                        onClick={() => handleToggleRegistrationFee(!regSettings.isEnabled)}
                                        className={`w-12 h-6 flex items-center rounded-full p-1 cursor-pointer transition-colors duration-200 ease-in-out ${regSettings.isEnabled ? 'bg-emerald-600 justify-end' : 'bg-slate-300 justify-start'
                                            }`}
                                        title="Toggle Registration Fee"
                                    >
                                        <div className="w-4 h-4 rounded-full bg-white shadow-md transform transition-transform" />
                                    </button>
                                </div>
                            </div>

                            {/* Form Fields & Configuration Grid */}
                            <form onSubmit={handleSaveRegistrationSettings} className="space-y-6">
                                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">

                                    {/* Amount & Presets */}
                                    <div className="bg-slate-50/70 border border-slate-200 p-4 space-y-3">
                                        <label className="block text-xs font-bold text-slate-800 uppercase tracking-wider flex items-center justify-between">
                                            <span>Standard Registration Fee (₹) *</span>
                                            <span className="text-[10px] text-slate-400 font-normal">Charged once per patient</span>
                                        </label>
                                        <div className="relative">
                                            <span className="absolute left-3 top-1/2 -translate-y-1/2 text-base font-bold text-slate-500">₹</span>
                                            <input
                                                type="number"
                                                min="0"
                                                step="1"
                                                required
                                                disabled={!regSettings.isEnabled}
                                                value={regSettings.amount}
                                                onChange={(e) => setRegSettings(prev => ({ ...prev, amount: Number(e.target.value) || 0 }))}
                                                className="w-full pl-8 pr-3 py-2 bg-white border border-slate-300 rounded text-base font-bold text-slate-900 font-mono focus:border-blue-600 focus:outline-none disabled:bg-slate-100 disabled:text-slate-400"
                                            />
                                        </div>

                                        {/* Quick Presets */}
                                        <div>
                                            <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider block mb-1.5">
                                                Quick Preset Amounts:
                                            </span>
                                            <div className="flex flex-wrap gap-1.5">
                                                {[50, 100, 150, 200, 250, 300, 500].map(amt => (
                                                    <button
                                                        key={amt}
                                                        type="button"
                                                        disabled={!regSettings.isEnabled}
                                                        onClick={() => setRegSettings(prev => ({ ...prev, amount: amt }))}
                                                        className={`px-2.5 py-1 text-xs font-bold rounded cursor-pointer border transition-colors ${Number(regSettings.amount) === amt && regSettings.isEnabled
                                                            ? 'bg-blue-600 text-white border-blue-700'
                                                            : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-100 disabled:opacity-40 disabled:cursor-not-allowed'
                                                            }`}
                                                    >
                                                        ₹{amt}
                                                    </button>
                                                ))}
                                            </div>
                                        </div>
                                    </div>

                                    {/* Validity & Auto-Apply Policy */}
                                    <div className="bg-slate-50/70 border border-slate-200 p-4 space-y-3">
                                        <div>
                                            <label className="block text-xs font-bold text-slate-800 uppercase tracking-wider mb-1">
                                                Registration Validity
                                            </label>
                                            <select
                                                disabled={!regSettings.isEnabled}
                                                value={regSettings.validityDays}
                                                onChange={(e) => setRegSettings(prev => ({ ...prev, validityDays: Number(e.target.value) }))}
                                                className="w-full px-3 py-2 bg-white border border-slate-300 rounded text-xs font-semibold text-slate-900 focus:border-blue-600 focus:outline-none disabled:bg-slate-100"
                                            >
                                                <option value={0}>Every Visit (No Validity / Recurring)</option>
                                                <option value={15}>15 Days</option>
                                                <option value={30}>30 Days (Standard 1 Month)</option>
                                                <option value={60}>60 Days (2 Months)</option>
                                                <option value={90}>90 Days (Quarterly)</option>
                                                <option value={180}>180 Days (Half-Yearly)</option>
                                                <option value={365}>365 Days (1 Year)</option>
                                                <option value={9999}>Lifetime / One-time Only</option>
                                            </select>
                                            <p className="text-[11px] text-slate-500 mt-1">
                                                {regSettings.validityDays === 9999
                                                    ? 'Patient pays registration fee only on their first visit.'
                                                    : regSettings.validityDays === 0
                                                        ? 'Registration fee is charged on every visit.'
                                                        : `Registration card remains valid for ${regSettings.validityDays} days from date of payment.`}
                                            </p>
                                        </div>

                                        {/* Auto-apply checkbox */}
                                        <div className="pt-2 border-t border-slate-200">
                                            <label className="flex items-start gap-2 cursor-pointer">
                                                <input
                                                    type="checkbox"
                                                    disabled={!regSettings.isEnabled}
                                                    checked={regSettings.autoApply}
                                                    onChange={(e) => setRegSettings(prev => ({ ...prev, autoApply: e.target.checked }))}
                                                    className="mt-0.5 rounded text-blue-600 focus:ring-blue-500"
                                                />
                                                <div>
                                                    <span className="text-xs font-bold text-slate-800 block">
                                                        Auto-apply to New Patient Registrations
                                                    </span>
                                                    <span className="text-[11px] text-slate-500">
                                                        Pre-populates the registration fee when creating OP patients.
                                                    </span>
                                                </div>
                                            </label>
                                        </div>
                                    </div>

                                    {/* Receipt Item Name & Summary */}
                                    <div className="bg-slate-50/70 border border-slate-200 p-4 space-y-3">
                                        <div>
                                            <label className="block text-xs font-bold text-slate-800 uppercase tracking-wider mb-1">
                                                Invoice / Receipt Display Title
                                            </label>
                                            <input
                                                type="text"
                                                disabled={!regSettings.isEnabled}
                                                value={regSettings.title}
                                                onChange={(e) => setRegSettings(prev => ({ ...prev, title: e.target.value }))}
                                                placeholder="e.g. Hospital OP Registration Fee"
                                                className="w-full px-3 py-2 bg-white border border-slate-300 rounded text-xs font-medium text-slate-900 focus:border-blue-600 focus:outline-none disabled:bg-slate-100"
                                            />
                                        </div>

                                        {/* Summary / Preview Box */}
                                        <div className="bg-white border border-slate-200 p-3 space-y-1.5">
                                            <div className="flex items-center justify-between text-xs">
                                                <span className="font-semibold text-slate-600">Patient Billing Display:</span>
                                                <span className="font-mono font-bold text-slate-900">
                                                    {regSettings.isEnabled ? `₹${Number(regSettings.amount).toFixed(2)}` : '₹0.00 (Waived)'}
                                                </span>
                                            </div>
                                            <div className="flex items-center justify-between text-[11px] text-slate-500 border-t border-slate-100 pt-1">
                                                <span>Cashier Request:</span>
                                                <span className="font-semibold text-emerald-700">
                                                    {regSettings.isEnabled ? 'Automatic Ledger' : 'Skipped'}
                                                </span>
                                            </div>
                                            <div className="flex items-center justify-between text-[11px] text-slate-500 border-t border-slate-100 pt-1">
                                                <span>Validity:</span>
                                                <span className="font-semibold text-slate-700">
                                                    {regSettings.validityDays === 9999 ? 'Lifetime' : regSettings.validityDays === 0 ? 'Per-visit' : `${regSettings.validityDays} Days`}
                                                </span>
                                            </div>
                                        </div>
                                    </div>
                                </div>

                                {/* Action Buttons */}
                                <div className="flex items-center justify-between pt-4 border-t border-slate-200">
                                    <p className="text-xs text-slate-500">
                                        Changes will immediately apply to Quick Patient Registration and standard OPD registration forms.
                                    </p>
                                    <div className="flex items-center gap-2">
                                        <button
                                            type="button"
                                            onClick={fetchRegistrationSettings}
                                            disabled={loadingReg || savingReg}
                                            className="px-4 py-2 border border-slate-300 bg-white hover:bg-slate-100 text-slate-700 rounded text-xs font-bold transition-colors cursor-pointer"
                                        >
                                            Reset
                                        </button>
                                        <button
                                            type="submit"
                                            disabled={savingReg}
                                            className="px-5 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded border border-blue-700 text-xs font-bold transition-colors flex items-center gap-1.5 cursor-pointer shadow-2xs"
                                        >
                                            {savingReg ? <Loader2 size={14} className="animate-spin" /> : <Save size={14} />}
                                            <span>Save Registration Settings</span>
                                        </button>
                                    </div>
                                </div>
                            </form>
                        </div>
                    </div>
                )}

                {/* ════════════════════════════════════════════════════════════════
                    TAB 4: PHARMACY & TABLET BILLING SETTINGS
                   ════════════════════════════════════════════════════════════════ */}
                {activeTab === 'pharmacy' && (
                    <div className="space-y-4">
                        <div className="bg-white rounded p-5 shadow-2xs border border-slate-200">
                            {/* Header Banner */}
                            <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-4 border-b border-slate-200 gap-3">
                                <div className="space-y-1">
                                    <div className="flex items-center gap-2">
                                        <div className="p-1.5 bg-blue-100 text-blue-700 rounded border border-blue-200">
                                            <Pill size={16} />
                                        </div>
                                        <h2 className="text-sm font-bold text-slate-900 uppercase tracking-wider">
                                            Medicine & Pharmacy Billing Policy
                                        </h2>
                                    </div>
                                    <p className="text-xs text-slate-500">
                                        Choose whether medicine bills are paid at Cashier or collected directly at Pharmacy.
                                    </p>
                                </div>
                                <div className="flex items-center gap-2 self-start sm:self-auto">
                                    <span className="text-xs font-semibold text-slate-500">Active Workflow:</span>
                                    <span className={`px-2.5 py-1 text-xs font-bold rounded border ${pharmacyMode === 'PHARMACY'
                                        ? 'bg-emerald-50 text-emerald-800 border-emerald-300'
                                        : 'bg-indigo-50 text-indigo-800 border-indigo-300'
                                        }`}>
                                        {pharmacyMode === 'PHARMACY' ? 'DIRECT PHARMACY COLLECTION' : 'CASHIER COUNTER ROUTING'}
                                    </span>
                                </div>
                            </div>

                            {/* Workflow Option Selection Cards */}
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-5">

                                {/* Option 1: Cashier Counter */}
                                <div
                                    onClick={() => setPharmacyMode('CASHIER')}
                                    className={`relative p-4 border-2 rounded cursor-pointer transition-all ${pharmacyMode === 'CASHIER'
                                        ? 'border-indigo-600 bg-indigo-50/20 shadow-xs'
                                        : 'border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50/50'
                                        }`}
                                >
                                    <div className="flex items-start justify-between">
                                        <div className="flex items-center gap-3">
                                            <div className={`p-2 rounded border ${pharmacyMode === 'CASHIER'
                                                ? 'bg-indigo-600 text-white border-indigo-700'
                                                : 'bg-slate-100 text-slate-600 border-slate-200'
                                                }`}>
                                                <CreditCard size={18} />
                                            </div>
                                            <div>
                                                <h3 className="text-sm font-bold text-slate-900">
                                                    1. Cashier Counter Collection
                                                </h3>
                                                <span className="text-[11px] font-bold text-indigo-700 uppercase tracking-wider">
                                                    Draft Bill ➔ Cashier Payment Request
                                                </span>
                                            </div>
                                        </div>
                                        <input
                                            type="radio"
                                            name="pharmacy_collection_mode"
                                            checked={pharmacyMode === 'CASHIER'}
                                            onChange={() => setPharmacyMode('CASHIER')}
                                            className="h-4 w-4 text-indigo-600 focus:ring-indigo-500 mt-1 cursor-pointer"
                                        />
                                    </div>

                                    <div className="mt-3 pt-3 border-t border-slate-200 text-xs text-slate-600 space-y-2">
                                        <div className="flex items-start gap-2">
                                            <CheckCircle2 size={14} className="text-indigo-600 shrink-0 mt-0.5" />
                                            <span>Doctor prescriptions route to Cashier for payment collection.</span>
                                        </div>
                                        <div className="flex items-start gap-2">
                                            <CheckCircle2 size={14} className="text-indigo-600 shrink-0 mt-0.5" />
                                            <span>Pharmacy inventory stock is deducted upon Cashier confirmation.</span>
                                        </div>
                                    </div>
                                </div>

                                {/* Option 2: Pharmacy Counter */}
                                <div
                                    onClick={() => setPharmacyMode('PHARMACY')}
                                    className={`relative p-4 border-2 rounded cursor-pointer transition-all ${pharmacyMode === 'PHARMACY'
                                        ? 'border-emerald-600 bg-emerald-50/20 shadow-xs'
                                        : 'border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50/50'
                                        }`}
                                >
                                    <div className="flex items-start justify-between">
                                        <div className="flex items-center gap-3">
                                            <div className={`p-2 rounded border ${pharmacyMode === 'PHARMACY'
                                                ? 'bg-emerald-600 text-white border-emerald-700'
                                                : 'bg-slate-100 text-slate-600 border-slate-200'
                                                }`}>
                                                <Pill size={18} />
                                            </div>
                                            <div>
                                                <h3 className="text-sm font-bold text-slate-900">
                                                    2. Pharmacy Counter Direct Collection
                                                </h3>
                                                <span className="text-[11px] font-bold text-emerald-700 uppercase tracking-wider">
                                                    Direct Billing ➔ Complete & Print Bill
                                                </span>
                                            </div>
                                        </div>
                                        <input
                                            type="radio"
                                            name="pharmacy_collection_mode"
                                            checked={pharmacyMode === 'PHARMACY'}
                                            onChange={() => setPharmacyMode('PHARMACY')}
                                            className="h-4 w-4 text-emerald-600 focus:ring-emerald-500 mt-1 cursor-pointer"
                                        />
                                    </div>

                                    <div className="mt-3 pt-3 border-t border-slate-200 text-xs text-slate-600 space-y-2">
                                        <div className="flex items-start gap-2">
                                            <CheckCircle2 size={14} className="text-emerald-600 shrink-0 mt-0.5" />
                                            <span>Pharmacist collects payment directly (Cash / UPI / Card) & prints bill.</span>
                                        </div>
                                        <div className="flex items-start gap-2">
                                            <CheckCircle2 size={14} className="text-emerald-600 shrink-0 mt-0.5" />
                                            <span>Immediate stock deduction; Cashier counter is completely bypassed.</span>
                                        </div>
                                    </div>
                                </div>
                            </div>

                            {/* Action Save Bar */}
                            <div className="flex items-center justify-end pt-5 border-t border-slate-200 mt-5">
                                <button
                                    type="button"
                                    onClick={() => handleSavePharmacySettings(pharmacyMode)}
                                    disabled={savingPharmacy}
                                    className="px-5 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded border border-blue-700 text-xs font-bold transition-colors flex items-center gap-1.5 cursor-pointer shadow-2xs"
                                >
                                    {savingPharmacy ? <Loader2 size={14} className="animate-spin" /> : <Save size={14} />}
                                    <span>Save Pharmacy Billing Policy</span>
                                </button>
                            </div>
                        </div>
                    </div>
                )}

                {/* ════════════════════════════════════════════════════════════════
                    TAB: BEDSIDE EQUIPMENT HOURLY RATES (IP NURSE & BEDSIDE)
                   ════════════════════════════════════════════════════════════════ */}
                {activeTab === 'bedside-equipment' && (
                    <div className="space-y-4">
                        <div className="bg-white rounded p-5 shadow-2xs border border-slate-200 space-y-4">
                            <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-3 border-b border-slate-200 gap-3">
                                <div className="space-y-1">
                                    <div className="flex items-center gap-2">
                                        <div className="p-1.5 bg-teal-100 text-teal-700 rounded border border-teal-200">
                                            <Activity size={16} />
                                        </div>
                                        <h2 className="text-sm font-bold text-slate-900 uppercase tracking-wider">
                                            IP Bedside Equipment Hourly Tariff Master
                                        </h2>
                                    </div>
                                    <p className="text-xs text-slate-500">
                                        Configure hourly rates (₹ / Hour) for Monitor, Infusion Pump, Oxygen, etc. Used automatically in IP Nurse &amp; Bedside sheet and pushed to IP Billing.
                                    </p>
                                </div>
                                <button
                                    type="button"
                                    disabled={savingEquipmentRates}
                                    onClick={() => handleSaveEquipmentRates(equipmentRates)}
                                    className="px-4 py-2 bg-teal-700 hover:bg-teal-800 text-white text-xs font-bold rounded shadow-xs flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                                >
                                    <Save size={14} />
                                    <span>{savingEquipmentRates ? 'Saving...' : 'Save All Rates'}</span>
                                </button>
                            </div>

                            {/* Add New Equipment Row */}
                            <div className="flex flex-wrap items-end gap-2 bg-slate-50 p-3 rounded border border-slate-200">
                                <div className="flex-1 min-w-[220px]">
                                    <label className="block text-[10px] font-bold text-slate-600 uppercase mb-1">Equipment / Item Name</label>
                                    <input
                                        type="text"
                                        value={newEquipName}
                                        onChange={(e) => setNewEquipName(e.target.value)}
                                        placeholder="e.g. VENTILATOR / BIPAP / NEBULIZER"
                                        className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded text-xs font-semibold text-slate-800 focus:outline-none focus:border-teal-600"
                                    />
                                </div>
                                <div className="w-40">
                                    <label className="block text-[10px] font-bold text-slate-600 uppercase mb-1">Rate per Hour (₹)</label>
                                    <input
                                        type="number"
                                        min="0"
                                        step="1"
                                        value={newEquipRate}
                                        onChange={(e) => setNewEquipRate(e.target.value)}
                                        placeholder="e.g. 150"
                                        className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded text-xs font-mono font-bold text-slate-900 focus:outline-none focus:border-teal-600"
                                    />
                                </div>
                                <button
                                    type="button"
                                    onClick={() => {
                                        if (!newEquipName.trim()) {
                                            toast.error('Please enter equipment name');
                                            return;
                                        }
                                        const rateNum = Number(newEquipRate) || 0;
                                        const updated = [
                                            ...equipmentRates,
                                            {
                                                id: `equip-${Date.now()}`,
                                                itemName: newEquipName.trim().toUpperCase(),
                                                hourlyRate: rateNum,
                                                unit: 'Hour',
                                                isActive: true
                                            }
                                        ];
                                        setEquipmentRates(updated);
                                        setNewEquipName('');
                                        setNewEquipRate('');
                                        handleSaveEquipmentRates(updated);
                                    }}
                                    className="px-3.5 py-1.5 bg-[#ea580c] hover:bg-[#c2410c] text-white text-xs font-bold rounded flex items-center gap-1 cursor-pointer shadow-2xs"
                                >
                                    <Plus size={14} />
                                    <span>Add Equipment</span>
                                </button>
                            </div>

                            {/* Equipment Table */}
                            <div className="overflow-x-auto border border-slate-200 rounded">
                                <table className="w-full text-left border-collapse text-xs">
                                    <thead className="bg-slate-100 text-[11px] uppercase font-bold text-slate-700 border-b border-slate-200">
                                        <tr>
                                            <th className="py-2 px-3 w-12 text-center">#</th>
                                            <th className="py-2 px-3">Equipment / Bedside Item</th>
                                            <th className="py-2 px-3 w-44 text-right">1 Hour Rate (₹)</th>
                                            <th className="py-2 px-3 w-28 text-center">Status</th>
                                            <th className="py-2 px-3 w-20 text-center">Remove</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-slate-200 bg-white">
                                        {equipmentRates.map((eq, idx) => (
                                            <tr key={eq.id} className="hover:bg-slate-50">
                                                <td className="py-2 px-3 text-center font-mono text-slate-500">{idx + 1}</td>
                                                <td className="py-2 px-3">
                                                    <input
                                                        type="text"
                                                        value={eq.itemName}
                                                        onChange={(e) => {
                                                            const next = [...equipmentRates];
                                                            next[idx] = { ...next[idx], itemName: e.target.value };
                                                            setEquipmentRates(next);
                                                        }}
                                                        className="w-full px-2 py-1 border border-slate-200 rounded text-xs font-bold text-slate-900 focus:outline-none focus:border-teal-600"
                                                    />
                                                </td>
                                                <td className="py-2 px-3 text-right">
                                                    <div className="flex items-center justify-end gap-1">
                                                        <span className="text-slate-500 font-mono">₹</span>
                                                        <input
                                                            type="number"
                                                            min="0"
                                                            step="1"
                                                            value={eq.hourlyRate}
                                                            onChange={(e) => {
                                                                const next = [...equipmentRates];
                                                                next[idx] = { ...next[idx], hourlyRate: Number(e.target.value) || 0 };
                                                                setEquipmentRates(next);
                                                            }}
                                                            className="w-28 px-2 py-1 border border-slate-300 rounded text-right font-mono font-bold text-teal-900 focus:outline-none focus:border-teal-600"
                                                        />
                                                        <span className="text-[10px] text-slate-500">/ hr</span>
                                                    </div>
                                                </td>
                                                <td className="py-2 px-3 text-center">
                                                    <button
                                                        type="button"
                                                        onClick={() => {
                                                            const next = [...equipmentRates];
                                                            next[idx] = { ...next[idx], isActive: !next[idx].isActive };
                                                            setEquipmentRates(next);
                                                        }}
                                                        className={`px-2 py-0.5 rounded text-[10px] font-bold border cursor-pointer ${eq.isActive
                                                            ? 'bg-emerald-50 text-emerald-700 border-emerald-300'
                                                            : 'bg-slate-100 text-slate-500 border-slate-300'
                                                            }`}
                                                    >
                                                        {eq.isActive ? 'Active' : 'Inactive'}
                                                    </button>
                                                </td>
                                                <td className="py-2 px-3 text-center">
                                                    <button
                                                        type="button"
                                                        onClick={() => {
                                                            const next = equipmentRates.filter((_, i) => i !== idx);
                                                            setEquipmentRates(next);
                                                        }}
                                                        className="p-1 text-rose-500 hover:text-rose-700 hover:bg-rose-50 rounded cursor-pointer"
                                                        title="Remove item"
                                                    >
                                                        <Trash2 size={14} />
                                                    </button>
                                                </td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        </div>
                    </div>
                )}

                {/* ════════════════════════════════════════════════════════════════
                    TAB: IP PROCEDURES TARIFF MASTER (QTY & HOURLY)
                   ════════════════════════════════════════════════════════════════ */}
                {activeTab === 'ip-procedures' && (
                    <div className="space-y-4">
                        <div className="bg-white rounded p-5 shadow-2xs border border-slate-200 space-y-4">
                            <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-3 border-b border-slate-200 gap-3">
                                <div className="space-y-1">
                                    <div className="flex items-center gap-2">
                                        <div className="p-1.5 bg-teal-100 text-teal-700 rounded border border-teal-200">
                                            <Stethoscope size={16} />
                                        </div>
                                        <h2 className="text-sm font-bold text-slate-900 uppercase tracking-wider">
                                            IP Procedure Tariff Master (Qty &amp; Hourly)
                                        </h2>
                                    </div>
                                    <p className="text-xs text-slate-500">
                                        Configure procedure amounts for both Fixed Qty (₹ / Qty) and Hourly (₹ / Hour). Used automatically in IP Procedure Sheet and pushed to IP Billing.
                                    </p>
                                </div>
                                <button
                                    type="button"
                                    disabled={savingProcedureRates}
                                    onClick={() => handleSaveProcedureRates(procedureRates)}
                                    className="px-4 py-2 bg-teal-700 hover:bg-teal-800 text-white text-xs font-bold rounded shadow-xs flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                                >
                                    <Save size={14} />
                                    <span>{savingProcedureRates ? 'Saving...' : 'Save All Procedures'}</span>
                                </button>
                            </div>

                            {/* Add New Procedure Row */}
                            <div className="flex flex-wrap items-end gap-2 bg-slate-50 p-3 rounded border border-slate-200">
                                <div className="flex-1 min-w-[220px]">
                                    <label className="block text-[10px] font-bold text-slate-600 uppercase mb-1">Procedure Name</label>
                                    <input
                                        type="text"
                                        value={newProcName}
                                        onChange={(e) => setNewProcName(e.target.value)}
                                        placeholder="e.g. NEBULIZATION / WOUND DRESSING / SUTURING"
                                        className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded text-xs font-semibold text-slate-800 focus:outline-none focus:border-teal-600"
                                    />
                                </div>
                                <div className="w-40">
                                    <label className="block text-[10px] font-bold text-slate-600 uppercase mb-1">Default Mode</label>
                                    <select
                                        value={newProcType}
                                        onChange={(e) => setNewProcType(e.target.value as 'QTY' | 'HOURLY')}
                                        className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded text-xs font-bold text-slate-800 focus:outline-none focus:border-teal-600"
                                    >
                                        <option value="QTY">Fixed / Qty</option>
                                        <option value="HOURLY">Hourly (Start-End)</option>
                                    </select>
                                </div>
                                <div className="w-40">
                                    <label className="block text-[10px] font-bold text-slate-600 uppercase mb-1">
                                        {newProcType === 'HOURLY' ? 'Rate per Hour (₹)' : 'Rate per Qty (₹)'}
                                    </label>
                                    <input
                                        type="number"
                                        min="0"
                                        step="1"
                                        value={newProcRate}
                                        onChange={(e) => setNewProcRate(e.target.value)}
                                        placeholder="e.g. 500"
                                        className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded text-xs font-mono font-bold text-slate-900 focus:outline-none focus:border-teal-600"
                                    />
                                </div>
                                <button
                                    type="button"
                                    onClick={() => {
                                        if (!newProcName.trim()) {
                                            toast.error('Please enter procedure name');
                                            return;
                                        }
                                        const rateNum = Number(newProcRate) || 0;
                                        const updated = [
                                            ...procedureRates,
                                            {
                                                id: `proc-${Date.now()}`,
                                                procedureName: newProcName.trim().toUpperCase(),
                                                billingType: newProcType,
                                                rate: rateNum,
                                                isActive: true
                                            }
                                        ];
                                        setProcedureRates(updated);
                                        setNewProcName('');
                                        setNewProcRate('');
                                        handleSaveProcedureRates(updated);
                                    }}
                                    className="px-3.5 py-1.5 bg-[#ea580c] hover:bg-[#c2410c] text-white text-xs font-bold rounded flex items-center gap-1 cursor-pointer shadow-2xs"
                                >
                                    <Plus size={14} />
                                    <span>Add Procedure</span>
                                </button>
                            </div>

                            {/* Procedures Table */}
                            <div className="overflow-x-auto border border-slate-200 rounded">
                                <table className="w-full text-left border-collapse text-xs">
                                    <thead className="bg-slate-100 text-[11px] uppercase font-bold text-slate-700 border-b border-slate-200">
                                        <tr>
                                            <th className="py-2 px-3 w-12 text-center">#</th>
                                            <th className="py-2 px-3">Procedure Name</th>
                                            <th className="py-2 px-3 w-40 text-center">Default Mode</th>
                                            <th className="py-2 px-3 w-44 text-right">Amount (₹)</th>
                                            <th className="py-2 px-3 w-28 text-center">Status</th>
                                            <th className="py-2 px-3 w-20 text-center">Remove</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-slate-200 bg-white">
                                        {procedureRates.map((proc, idx) => (
                                            <tr key={proc.id} className="hover:bg-slate-50">
                                                <td className="py-2 px-3 text-center font-mono text-slate-500">{idx + 1}</td>
                                                <td className="py-2 px-3">
                                                    <input
                                                        type="text"
                                                        value={proc.procedureName}
                                                        onChange={(e) => {
                                                            const next = [...procedureRates];
                                                            next[idx] = { ...next[idx], procedureName: e.target.value };
                                                            setProcedureRates(next);
                                                        }}
                                                        className="w-full px-2 py-1 border border-slate-200 rounded text-xs font-bold text-slate-900 focus:outline-none focus:border-teal-600"
                                                    />
                                                </td>
                                                <td className="py-2 px-3 text-center">
                                                    <select
                                                        value={proc.billingType}
                                                        onChange={(e) => {
                                                            const next = [...procedureRates];
                                                            next[idx] = { ...next[idx], billingType: e.target.value as 'QTY' | 'HOURLY' };
                                                            setProcedureRates(next);
                                                        }}
                                                        className="px-2 py-1 border border-slate-300 rounded text-xs font-bold text-slate-800 bg-white focus:outline-none focus:border-teal-600"
                                                    >
                                                        <option value="QTY">Qty (Fixed)</option>
                                                        <option value="HOURLY">Hourly</option>
                                                    </select>
                                                </td>
                                                <td className="py-2 px-3 text-right">
                                                    <div className="flex items-center justify-end gap-1">
                                                        <span className="text-slate-500 font-mono">₹</span>
                                                        <input
                                                            type="number"
                                                            min="0"
                                                            step="1"
                                                            value={proc.rate}
                                                            onChange={(e) => {
                                                                const next = [...procedureRates];
                                                                next[idx] = { ...next[idx], rate: Number(e.target.value) || 0 };
                                                                setProcedureRates(next);
                                                            }}
                                                            className="w-28 px-2 py-1 border border-slate-300 rounded text-right font-mono font-bold text-teal-900 focus:outline-none focus:border-teal-600"
                                                        />
                                                        <span className="text-[10px] text-slate-500 w-8 text-left">
                                                            {proc.billingType === 'HOURLY' ? '/ hr' : '/ qty'}
                                                        </span>
                                                    </div>
                                                </td>
                                                <td className="py-2 px-3 text-center">
                                                    <button
                                                        type="button"
                                                        onClick={() => {
                                                            const next = [...procedureRates];
                                                            next[idx] = { ...next[idx], isActive: !next[idx].isActive };
                                                            setProcedureRates(next);
                                                        }}
                                                        className={`px-2 py-0.5 rounded text-[10px] font-bold border cursor-pointer ${proc.isActive
                                                            ? 'bg-emerald-50 text-emerald-700 border-emerald-300'
                                                            : 'bg-slate-100 text-slate-500 border-slate-300'
                                                            }`}
                                                    >
                                                        {proc.isActive ? 'Active' : 'Inactive'}
                                                    </button>
                                                </td>
                                                <td className="py-2 px-3 text-center">
                                                    <button
                                                        type="button"
                                                        onClick={() => {
                                                            const next = procedureRates.filter((_, i) => i !== idx);
                                                            setProcedureRates(next);
                                                        }}
                                                        className="p-1 text-rose-500 hover:text-rose-700 hover:bg-rose-50 rounded cursor-pointer"
                                                        title="Remove procedure"
                                                    >
                                                        <Trash2 size={14} />
                                                    </button>
                                                </td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        </div>
                    </div>
                )}

                {/* ════════════════════════════════════════════════════════════════
                    TAB: HOSPITAL OP & IP WORKFLOW & BILLING POLICIES
                   ════════════════════════════════════════════════════════════════ */}
                {activeTab === 'workflow' && (
                    <div className="space-y-6">
                        {/* OP Workflow Policy Card */}
                        <div className="bg-white p-5 rounded shadow-sm border border-slate-200">
                            <div className="flex items-center justify-between pb-4 border-b border-slate-200 mb-4">
                                <div>
                                    <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                                        <Activity className="text-blue-600" size={16} />
                                        <span>1. Outpatient (OP) Clinical Workflow Policy</span>
                                    </h2>
                                    <p className="text-xs text-slate-500 mt-1">
                                        Configure how Outpatient intake, fee collection, vitals measurement, and clinical triage are divided between Receptionist, Nurse, and Doctor stations.
                                    </p>
                                </div>
                            </div>

                            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                {/* Option 1: Standard Integrated Flow */}
                                <div
                                    onClick={() => setWorkflowMode('INTEGRATED')}
                                    className={`relative p-4 border-2 rounded cursor-pointer transition-all ${workflowMode === 'INTEGRATED'
                                        ? 'border-blue-600 bg-blue-50/20 shadow-xs'
                                        : 'border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50/50'
                                        }`}
                                >
                                    <div className="flex items-start justify-between">
                                        <div className="flex items-center gap-3">
                                            <div className={`p-2 rounded border ${workflowMode === 'INTEGRATED'
                                                ? 'bg-blue-600 text-white border-blue-700'
                                                : 'bg-slate-100 text-slate-600 border-slate-200'
                                                }`}>
                                                <CreditCard size={18} />
                                            </div>
                                            <div>
                                                <h3 className="text-sm font-bold text-slate-900">
                                                    Standard Integrated Flow
                                                </h3>
                                                <span className="text-[11px] font-bold text-blue-700 uppercase tracking-wider">
                                                    All-In-One Registration ➔ Central Cashier
                                                </span>
                                            </div>
                                        </div>
                                        <input
                                            type="radio"
                                            name="op_workflow_mode"
                                            checked={workflowMode === 'INTEGRATED'}
                                            onChange={() => setWorkflowMode('INTEGRATED')}
                                            className="h-4 w-4 text-blue-600 focus:ring-blue-500 mt-1 cursor-pointer"
                                        />
                                    </div>

                                    <div className="mt-3 pt-3 border-t border-slate-200 text-xs text-slate-600 space-y-2">
                                        <div className="flex items-start gap-2">
                                            <CheckCircle2 size={14} className="text-blue-600 shrink-0 mt-0.5" />
                                            <span><strong>Registration Desk:</strong> Inputs Patient, Doctor, Vitals (BP, Pulse, Wt) & Clinical History all on one screen.</span>
                                        </div>
                                        <div className="flex items-start gap-2">
                                            <CheckCircle2 size={14} className="text-blue-600 shrink-0 mt-0.5" />
                                            <span><strong>Billing Desk:</strong> Separate cashier collects consultation & registration fee before consultation.</span>
                                        </div>
                                        <div className="flex items-start gap-2">
                                            <CheckCircle2 size={14} className="text-slate-400 shrink-0 mt-0.5" />
                                            <span>Best suited for large multi-department hospitals with dedicated billing booths.</span>
                                        </div>
                                    </div>
                                </div>

                                {/* Option 2: Split Receptionist + Nurse Triage Flow */}
                                <div
                                    onClick={() => setWorkflowMode('RECEPTIONIST_NURSE')}
                                    className={`relative p-4 border-2 rounded cursor-pointer transition-all ${workflowMode === 'RECEPTIONIST_NURSE'
                                        ? 'border-emerald-600 bg-emerald-50/20 shadow-xs'
                                        : 'border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50/50'
                                        }`}
                                >
                                    <div className="flex items-start justify-between">
                                        <div className="flex items-center gap-3">
                                            <div className={`p-2 rounded border ${workflowMode === 'RECEPTIONIST_NURSE'
                                                ? 'bg-emerald-600 text-white border-emerald-700'
                                                : 'bg-slate-100 text-slate-600 border-slate-200'
                                                }`}>
                                                <Stethoscope size={18} />
                                            </div>
                                            <div>
                                                <h3 className="text-sm font-bold text-slate-900">
                                                    Split Receptionist & Nurse Triage Flow
                                                </h3>
                                                <span className="text-[11px] font-bold text-emerald-700 uppercase tracking-wider">
                                                    Receptionist Cashier ➔ Nurse Triage ➔ Doctor
                                                </span>
                                            </div>
                                        </div>
                                        <input
                                            type="radio"
                                            name="op_workflow_mode"
                                            checked={workflowMode === 'RECEPTIONIST_NURSE'}
                                            onChange={() => setWorkflowMode('RECEPTIONIST_NURSE')}
                                            className="h-4 w-4 text-emerald-600 focus:ring-emerald-500 mt-1 cursor-pointer"
                                        />
                                    </div>

                                    <div className="mt-3 pt-3 border-t border-slate-200 text-xs text-slate-600 space-y-2">
                                        <div className="flex items-start gap-2">
                                            <CheckCircle2 size={14} className="text-emerald-600 shrink-0 mt-0.5" />
                                            <span><strong>Receptionist Desk:</strong> Only handles Visit Date, Search Patient & Consulting Doctor + Instant Fee Collection & Token Slip. No clinical clutter.</span>
                                        </div>
                                        <div className="flex items-start gap-2">
                                            <CheckCircle2 size={14} className="text-emerald-600 shrink-0 mt-0.5" />
                                            <span><strong>Nurse Counter (Manage OP):</strong> Nurse enters Clinical Vitals (BP, SpO2, Pulse, Temp) & Clinical History (Pre-existing diseases DM/HTN, Allergies, Surgeries).</span>
                                        </div>
                                        <div className="flex items-start gap-2">
                                            <CheckCircle2 size={14} className="text-emerald-600 shrink-0 mt-0.5" />
                                            <span><strong>Auto-Fetch on Repeat Visits:</strong> Existing medical conditions & allergies are auto-recalled from Patient ID without re-entry!</span>
                                        </div>
                                        <div className="flex items-start gap-2">
                                            <CheckCircle2 size={14} className="text-emerald-600 shrink-0 mt-0.5" />
                                            <span><strong>Doctor OP Case Sheet:</strong> All nurse-recorded vitals & pre-existing disease checkboxes automatically appear on doctor's Case Sheet.</span>
                                        </div>
                                    </div>
                                </div>
                            </div>
                        </div>

                        {/* IP Billing & Admission Flow Policy Card */}
                        <div className="bg-white p-5 rounded shadow-sm border border-slate-200">
                            <div className="flex items-center justify-between pb-4 border-b border-slate-200 mb-4">
                                <div>
                                    <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                                        <Building2 className="text-indigo-600" size={16} />
                                        <span>2. Inpatient (IP) Admission & Investigation Billing Policy</span>
                                    </h2>
                                    <p className="text-xs text-slate-500 mt-1">
                                        Control how upfront admission fees and doctor-ordered initial investigations are billed. Patients can pay upfront at the counter or accumulate charges on bedside charts for discharge settlement.
                                    </p>
                                </div>
                            </div>

                            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                {/* Option 1: Upfront Counter Billing */}
                                <div
                                    onClick={() => setIpBillingMode('UPFRONT_COUNTER')}
                                    className={`relative p-4 border-2 rounded cursor-pointer transition-all ${ipBillingMode === 'UPFRONT_COUNTER'
                                        ? 'border-indigo-600 bg-indigo-50/20 shadow-xs'
                                        : 'border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50/50'
                                        }`}
                                >
                                    <div className="flex items-start justify-between">
                                        <div className="flex items-center gap-3">
                                            <div className={`p-2 rounded border ${ipBillingMode === 'UPFRONT_COUNTER'
                                                ? 'bg-indigo-600 text-white border-indigo-700'
                                                : 'bg-slate-100 text-slate-600 border-slate-200'
                                                }`}>
                                                <CreditCard size={18} />
                                            </div>
                                            <div>
                                                <h3 className="text-sm font-bold text-slate-900">
                                                    Upfront Counter Billing (Recommended)
                                                </h3>
                                                <span className="text-[11px] font-bold text-indigo-700 uppercase tracking-wider">
                                                    Selective Lab Billing & Upfront Advance Collection
                                                </span>
                                            </div>
                                        </div>
                                        <input
                                            type="radio"
                                            name="ip_billing_mode"
                                            checked={ipBillingMode === 'UPFRONT_COUNTER'}
                                            onChange={() => setIpBillingMode('UPFRONT_COUNTER')}
                                            className="h-4 w-4 text-indigo-600 focus:ring-indigo-500 mt-1 cursor-pointer"
                                        />
                                    </div>

                                    <div className="mt-3 pt-3 border-t border-slate-200 text-xs text-slate-600 space-y-2">
                                        <div className="flex items-start gap-2">
                                            <CheckCircle2 size={14} className="text-indigo-600 shrink-0 mt-0.5" />
                                            <span><strong>Initial High Upfront Collection:</strong> Admission fee and initial lab investigations are queued at the main billing counter.</span>
                                        </div>
                                        <div className="flex items-start gap-2">
                                            <CheckCircle2 size={14} className="text-indigo-600 shrink-0 mt-0.5" />
                                            <span><strong>Patient Affordability & Choice:</strong> Line-by-line test selection allows patients to decline or restore tests with instant recalculation.</span>
                                        </div>
                                        <div className="flex items-start gap-2">
                                            <CheckCircle2 size={14} className="text-indigo-600 shrink-0 mt-0.5" />
                                            <span><strong>Automatic IP Advance Credit:</strong> Payments collected at the counter automatically sync as advance credit on the IP Admission stay chart.</span>
                                        </div>
                                    </div>
                                </div>

                                {/* Option 2: Bedside Discharge Accumulation */}
                                <div
                                    onClick={() => setIpBillingMode('DISCHARGE_ACCUMULATION')}
                                    className={`relative p-4 border-2 rounded cursor-pointer transition-all ${ipBillingMode === 'DISCHARGE_ACCUMULATION'
                                        ? 'border-indigo-600 bg-indigo-50/20 shadow-xs'
                                        : 'border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50/50'
                                        }`}
                                >
                                    <div className="flex items-start justify-between">
                                        <div className="flex items-center gap-3">
                                            <div className={`p-2 rounded border ${ipBillingMode === 'DISCHARGE_ACCUMULATION'
                                                ? 'bg-indigo-600 text-white border-indigo-700'
                                                : 'bg-slate-100 text-slate-600 border-slate-200'
                                                }`}>
                                                <Building2 size={18} />
                                            </div>
                                            <div>
                                                <h3 className="text-sm font-bold text-slate-900">
                                                    Bedside Stay Accumulation Flow
                                                </h3>
                                                <span className="text-[11px] font-bold text-slate-700 uppercase tracking-wider">
                                                    Periodic Advances ➔ Final Discharge Settlement
                                                </span>
                                            </div>
                                        </div>
                                        <input
                                            type="radio"
                                            name="ip_billing_mode"
                                            checked={ipBillingMode === 'DISCHARGE_ACCUMULATION'}
                                            onChange={() => setIpBillingMode('DISCHARGE_ACCUMULATION')}
                                            className="h-4 w-4 text-indigo-600 focus:ring-indigo-500 mt-1 cursor-pointer"
                                        />
                                    </div>

                                    <div className="mt-3 pt-3 border-t border-slate-200 text-xs text-slate-600 space-y-2">
                                        <div className="flex items-start gap-2">
                                            <CheckCircle2 size={14} className="text-slate-500 shrink-0 mt-0.5" />
                                            <span><strong>Chart Accumulation:</strong> Diagnostic orders, daily room charges, and nursing fees accumulate on the bedside IP chart.</span>
                                        </div>
                                        <div className="flex items-start gap-2">
                                            <CheckCircle2 size={14} className="text-slate-500 shrink-0 mt-0.5" />
                                            <span><strong>Ward Incharge Advance Requests:</strong> Nurse / Ward Admin requests interim advances as needed during patient stay.</span>
                                        </div>
                                        <div className="flex items-start gap-2">
                                            <CheckCircle2 size={14} className="text-slate-500 shrink-0 mt-0.5" />
                                            <span><strong>Discharge Clearance:</strong> Comprehensive consolidated settlement generated on patient discharge day.</span>
                                        </div>
                                    </div>
                                </div>
                            </div>
                        </div>

                        {/* Section 3: Billing & Accounting Voucher Posting Policy */}
                        <div className="bg-white rounded p-6 shadow-2xs space-y-5 border border-slate-200">
                            <div className="flex items-center justify-between pb-4 border-b border-slate-200 flex-wrap gap-3">
                                <div>
                                    <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                                        <CreditCard className="text-teal-700" size={16} />
                                        <span>3. Billing &amp; Accounting Voucher Posting Policy</span>
                                    </h2>
                                    <p className="text-xs text-slate-500 mt-1">
                                        Control whether hospital billing, cashier, and maintenance transactions automatically generate Receipt (RV) / Payment (PV) vouchers in Billing.
                                    </p>
                                </div>
                            </div>

                            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                {/* Option 1: Enable Auto Voucher Posting */}
                                <div
                                    onClick={() => setVoucherPostingEnabled(true)}
                                    className={`relative p-4 border-2 rounded cursor-pointer transition-all ${voucherPostingEnabled
                                        ? 'border-teal-700 bg-teal-50/30 shadow-xs'
                                        : 'border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50/50'
                                        }`}
                                >
                                    <div className="flex items-start justify-between">
                                        <div className="flex items-center gap-3">
                                            <div className={`p-2 rounded border ${voucherPostingEnabled
                                                ? 'bg-teal-700 text-white border-teal-800'
                                                : 'bg-slate-100 text-slate-600 border-slate-200'
                                                }`}>
                                                <CheckCircle2 size={18} />
                                            </div>
                                            <div>
                                                <h3 className="text-sm font-bold text-slate-900">
                                                    Auto-Post Billing Vouchers (Enabled)
                                                </h3>
                                                <span className="text-[11px] font-bold text-teal-700 uppercase tracking-wider">
                                                    Sync Every Transaction To Billing Vouchers
                                                </span>
                                            </div>
                                        </div>
                                        <input
                                            type="radio"
                                            name="billing_voucher_policy"
                                            checked={voucherPostingEnabled === true}
                                            onChange={() => setVoucherPostingEnabled(true)}
                                            className="h-4 w-4 accent-teal-700 mt-1 cursor-pointer"
                                        />
                                    </div>
                                    <div className="mt-3 pt-3 border-t border-slate-200 text-xs text-slate-600 space-y-1.5">
                                        <div className="flex items-start gap-2">
                                            <CheckCircle2 size={14} className="text-teal-700 shrink-0 mt-0.5" />
                                            <span><strong>OP, IP &amp; Cashier Receipts:</strong> Automatically creates posted Receipt Vouchers (<code className="font-mono">RV-YYYY-XXXX</code>) in Billing.</span>
                                        </div>
                                        <div className="flex items-start gap-2">
                                            <CheckCircle2 size={14} className="text-teal-700 shrink-0 mt-0.5" />
                                            <span><strong>Asset / AMC Payments:</strong> Automatically creates Payment Vouchers (<code className="font-mono">PV-YYYY-XXXX</code>) in Billing.</span>
                                        </div>
                                    </div>
                                </div>

                                {/* Option 2: Disable Auto Voucher Posting */}
                                <div
                                    onClick={() => setVoucherPostingEnabled(false)}
                                    className={`relative p-4 border-2 rounded cursor-pointer transition-all ${!voucherPostingEnabled
                                        ? 'border-[#ea580c] bg-orange-50/20 shadow-xs'
                                        : 'border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50/50'
                                        }`}
                                >
                                    <div className="flex items-start justify-between">
                                        <div className="flex items-center gap-3">
                                            <div className={`p-2 rounded border ${!voucherPostingEnabled
                                                ? 'bg-[#ea580c] text-white border-[#c2410c]'
                                                : 'bg-slate-100 text-slate-600 border-slate-200'
                                                }`}>
                                                <X size={18} />
                                            </div>
                                            <div>
                                                <h3 className="text-sm font-bold text-slate-900">
                                                    Disable Auto Voucher Posting (HMS Only)
                                                </h3>
                                                <span className="text-[11px] font-bold text-[#ea580c] uppercase tracking-wider">
                                                    No Automatic Vouchers Posted To Billing
                                                </span>
                                            </div>
                                        </div>
                                        <input
                                            type="radio"
                                            name="billing_voucher_policy"
                                            checked={voucherPostingEnabled === false}
                                            onChange={() => setVoucherPostingEnabled(false)}
                                            className="h-4 w-4 accent-[#ea580c] mt-1 cursor-pointer"
                                        />
                                    </div>
                                    <div className="mt-3 pt-3 border-t border-slate-200 text-xs text-slate-600 space-y-1.5">
                                        <div className="flex items-start gap-2">
                                            <CheckCircle2 size={14} className="text-slate-500 shrink-0 mt-0.5" />
                                            <span><strong>HMS Records Unchanged:</strong> OP visits, IP bills, Cashier receipts, and Daily Collection continue to record normally inside HMS.</span>
                                        </div>
                                        <div className="flex items-start gap-2">
                                            <CheckCircle2 size={14} className="text-slate-500 shrink-0 mt-0.5" />
                                            <span><strong>Clean Accounting Ledger:</strong> Stops automatic Receipt/Payment voucher entries from being posted into Billing Vouchers.</span>
                                        </div>
                                    </div>
                                </div>
                            </div>
                        </div>

                        {/* Save Action Bar */}
                        <div className="bg-slate-50 p-4 rounded border border-slate-200 flex items-center justify-between">
                            <span className="text-xs text-slate-600">
                                Changes to OP, IP, and Voucher posting policies take effect immediately across all hospital stations.
                            </span>
                            <button
                                type="button"
                                onClick={() => handleSaveWorkflowSettings(workflowMode, ipBillingMode, voucherPostingEnabled)}
                                disabled={savingWorkflow}
                                className="px-5 py-2 bg-teal-700 hover:bg-teal-800 text-white rounded border border-teal-800 text-xs font-bold transition-colors flex items-center gap-1.5 cursor-pointer shadow-2xs"
                            >
                                {savingWorkflow ? <Loader2 size={14} className="animate-spin" /> : <Save size={14} />}
                                <span>Save Hospital Workflow &amp; Voucher Policies</span>
                            </button>
                        </div>
                    </div>
                )}

                {/* ════════════════════════════════════════════════════════════════
                    TAB 5: HOSPITAL IDENTITY & REPORT HEADER TEMPLATE (OPTION B)
                   ════════════════════════════════════════════════════════════════ */}
                {activeTab === 'branding' && (
                    <div className="bg-white rounded p-6 shadow-2xs space-y-6">
                        <div className="flex items-center justify-between pb-4 border-b border-slate-200 flex-wrap gap-3">
                            <div>
                                <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
                                    <Building2 className="text-blue-600" size={18} />
                                    <span>Hospital Name, Header & Printable Template Settings</span>
                                </h2>
                                <p className="text-xs text-slate-500 mt-1">
                                    Dynamic Hospital Branding saved directly in MySQL (`hospital_settings`). Automatically applies across all NABH forms (RH/001 - RH/040), IP Case Sheets, and Bills.
                                </p>
                            </div>

                            <button
                                type="button"
                                onClick={handleSaveHospitalBranding}
                                disabled={savingBranding}
                                className="px-5 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded border border-blue-700 text-xs font-bold transition-colors flex items-center gap-1.5 cursor-pointer shadow-2xs disabled:opacity-50"
                            >
                                {savingBranding ? <Loader2 size={14} className="animate-spin" /> : <Save size={14} />}
                                <span>Save Hospital Branding</span>
                            </button>
                        </div>

                        {/* Live Header Preview Box */}
                        <div className="bg-slate-50 border-2 border-dashed border-slate-300 p-5 rounded">
                            <div className="text-[10px] font-bold text-slate-500 uppercase tracking-widest mb-3 flex items-center gap-1.5">
                                <Sparkles size={12} className="text-amber-500" />
                                <span>Live A4 Printable Header Preview</span>
                            </div>

                            <div className="bg-white border border-slate-800 p-4 max-w-3xl mx-auto shadow-sm">
                                <div className="grid grid-cols-12 items-center gap-2 pb-3 border-b-2 border-slate-900">
                                    <div className="col-span-3 text-center border-r border-slate-300 pr-2">
                                        {hospitalBranding.logoUrl ? (
                                            <img src={hospitalBranding.logoUrl} alt="Logo" className="max-h-12 mx-auto object-contain" />
                                        ) : (
                                            <div className="text-center font-bold text-[10px] text-slate-700 leading-tight">
                                                ♥ MULTI SPECIALITY<br />HOSPITAL & EMERGENCY
                                            </div>
                                        )}
                                        <div className="text-[9px] font-bold text-slate-600 mt-1">{hospitalBranding.subTitle}</div>
                                    </div>
                                    <div className="col-span-6 text-center px-2">
                                        <div className="text-lg font-black text-slate-950 tracking-wide uppercase">{hospitalBranding.hospitalName || 'HOSPITAL NAME'}</div>
                                        {hospitalBranding.hospitalTamilName && (
                                            <div className="text-xs font-bold text-slate-800">{hospitalBranding.hospitalTamilName}</div>
                                        )}
                                        <div className="text-[10px] text-slate-600 mt-0.5">{hospitalBranding.address}</div>
                                        <div className="text-[10px] text-slate-700 font-semibold mt-0.5 font-mono">
                                            ☎ {hospitalBranding.phone} | ✉ {hospitalBranding.email}
                                        </div>
                                    </div>
                                    <div className="col-span-3 text-center border-l border-slate-300 pl-2">
                                        <div className="inline-block border border-slate-900 p-1.5 text-center">
                                            <div className="text-[11px] font-black leading-tight text-slate-900">▲ NABH</div>
                                            <div className="text-[8px] font-bold text-slate-700 leading-tight uppercase">{hospitalBranding.nabhStatus || 'PRE ACCREDITED'}</div>
                                        </div>
                                    </div>
                                </div>
                            </div>
                        </div>

                        {/* Interactive Form Fields */}
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                            <div>
                                <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                                    Hospital Name (English) *
                                </label>
                                <input
                                    type="text"
                                    value={hospitalBranding.hospitalName}
                                    onChange={e => setHospitalBranding(prev => ({ ...prev, hospitalName: e.target.value }))}
                                    placeholder="e.g. SARASWATHI HOSPITAL"
                                    className="w-full p-2.5 bg-slate-50 border border-slate-300 rounded text-xs font-bold text-slate-900 focus:bg-white focus:outline-none focus:ring-1 focus:ring-blue-600"
                                />
                                <p className="text-[10px] text-slate-500 mt-0.5">Prints in bold capital letters at the center of all headers.</p>
                            </div>

                            <div>
                                <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                                    Hospital Name (Tamil / Regional)
                                </label>
                                <input
                                    type="text"
                                    value={hospitalBranding.hospitalTamilName || ''}
                                    onChange={e => setHospitalBranding(prev => ({ ...prev, hospitalTamilName: e.target.value }))}
                                    placeholder="e.g. சரஸ்வதி மருத்துவமனை"
                                    className="w-full p-2.5 bg-slate-50 border border-slate-300 rounded text-xs font-bold text-slate-900 focus:bg-white focus:outline-none focus:ring-1 focus:ring-blue-600"
                                />
                                <p className="text-[10px] text-slate-500 mt-0.5">Used on bilingual consent forms and reports.</p>
                            </div>

                            <div>
                                <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                                    Sub-title / Tagline
                                </label>
                                <input
                                    type="text"
                                    value={hospitalBranding.subTitle || ''}
                                    onChange={e => setHospitalBranding(prev => ({ ...prev, subTitle: e.target.value }))}
                                    placeholder="e.g. MULTI SPECIALITY HOSPITAL & EMERGENCY CARE"
                                    className="w-full p-2.5 bg-slate-50 border border-slate-300 rounded text-xs font-medium text-slate-900 focus:bg-white focus:outline-none focus:ring-1 focus:ring-blue-600"
                                />
                            </div>

                            <div>
                                <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                                    Full Address & Pin Code *
                                </label>
                                <input
                                    type="text"
                                    value={hospitalBranding.address || ''}
                                    onChange={e => setHospitalBranding(prev => ({ ...prev, address: e.target.value }))}
                                    placeholder="e.g. Erode, Tamil Nadu - 638506"
                                    className="w-full p-2.5 bg-slate-50 border border-slate-300 rounded text-xs font-medium text-slate-900 focus:bg-white focus:outline-none focus:ring-1 focus:ring-blue-600"
                                />
                            </div>

                            <div>
                                <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                                    Hospital Phone Numbers
                                </label>
                                <input
                                    type="text"
                                    value={hospitalBranding.phone || ''}
                                    onChange={e => setHospitalBranding(prev => ({ ...prev, phone: e.target.value }))}
                                    placeholder="e.g. 04285-222333, 98427 12345"
                                    className="w-full p-2.5 bg-slate-50 border border-slate-300 rounded text-xs font-medium text-slate-900 focus:bg-white focus:outline-none focus:ring-1 focus:ring-blue-600"
                                />
                            </div>

                            <div>
                                <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                                    Emergency Helpline
                                </label>
                                <input
                                    type="text"
                                    value={hospitalBranding.emergencyPhone || ''}
                                    onChange={e => setHospitalBranding(prev => ({ ...prev, emergencyPhone: e.target.value }))}
                                    placeholder="e.g. 98427 12345 / 24x7"
                                    className="w-full p-2.5 bg-slate-50 border border-slate-300 rounded text-xs font-medium text-slate-900 focus:bg-white focus:outline-none focus:ring-1 focus:ring-blue-600"
                                />
                            </div>

                            <div>
                                <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                                    Official Email Address
                                </label>
                                <input
                                    type="email"
                                    value={hospitalBranding.email || ''}
                                    onChange={e => setHospitalBranding(prev => ({ ...prev, email: e.target.value }))}
                                    placeholder="e.g. info@saraswathihospital.com"
                                    className="w-full p-2.5 bg-slate-50 border border-slate-300 rounded text-xs font-medium text-slate-900 focus:bg-white focus:outline-none focus:ring-1 focus:ring-blue-600"
                                />
                            </div>

                            <div>
                                <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                                    Website URL
                                </label>
                                <input
                                    type="text"
                                    value={hospitalBranding.website || ''}
                                    onChange={e => setHospitalBranding(prev => ({ ...prev, website: e.target.value }))}
                                    placeholder="e.g. www.saraswathihospital.com"
                                    className="w-full p-2.5 bg-slate-50 border border-slate-300 rounded text-xs font-medium text-slate-900 focus:bg-white focus:outline-none focus:ring-1 focus:ring-blue-600"
                                />
                            </div>

                            <div>
                                <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                                    NABH Accreditation Text
                                </label>
                                <input
                                    type="text"
                                    value={hospitalBranding.nabhStatus || ''}
                                    onChange={e => setHospitalBranding(prev => ({ ...prev, nabhStatus: e.target.value }))}
                                    placeholder="e.g. NABH Pre-Accredited Healthcare Provider"
                                    className="w-full p-2.5 bg-slate-50 border border-slate-300 rounded text-xs font-medium text-slate-900 focus:bg-white focus:outline-none focus:ring-1 focus:ring-blue-600"
                                />
                            </div>

                            <div>
                                <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                                    Hospital Logo URL / Path
                                </label>
                                <input
                                    type="text"
                                    value={hospitalBranding.logoUrl || ''}
                                    onChange={e => setHospitalBranding(prev => ({ ...prev, logoUrl: e.target.value }))}
                                    placeholder="e.g. /images/logo.png or Base64 data:image/png..."
                                    className="w-full p-2.5 bg-slate-50 border border-slate-300 rounded text-xs font-medium text-slate-900 focus:bg-white focus:outline-none focus:ring-1 focus:ring-blue-600"
                                />
                            </div>
                        </div>

                        <div className="flex items-center justify-end pt-4 border-t border-slate-200">
                            <button
                                type="button"
                                onClick={handleSaveHospitalBranding}
                                disabled={savingBranding}
                                className="px-6 py-2.5 bg-blue-600 hover:bg-blue-700 text-white rounded border border-blue-700 text-xs font-bold transition-colors flex items-center gap-1.5 cursor-pointer shadow-2xs disabled:opacity-50"
                            >
                                {savingBranding ? <Loader2 size={14} className="animate-spin" /> : <Save size={14} />}
                                <span>Save & Apply Across All Forms</span>
                            </button>
                        </div>
                    </div>
                )}

                {/* ════════════════════════════════════════════════════════════════
                    TAB 6: REGIONAL TIMEZONE & CLINICAL CLOCK STANDARD
                   ════════════════════════════════════════════════════════════════ */}
                {activeTab === 'regional' && (
                    <div className="bg-white rounded p-6 shadow-2xs space-y-6">
                        <div className="flex items-center justify-between pb-4 border-b border-slate-200 flex-wrap gap-3">
                            <div>
                                <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
                                    <Clock className="text-blue-600" size={18} />
                                    <span>Hospital Timezone & Clinical Clock Configuration</span>
                                </h2>
                                <p className="text-xs text-slate-500 mt-1">
                                    Configure the standardized timezone and clinical time format for all NABH forms, Hourly Vitals charts, Medication Administration (MAR), Doctor Notes, and Discharge Summaries.
                                </p>
                            </div>

                            <button
                                type="button"
                                onClick={handleSaveTimeSettings}
                                disabled={savingTimeSettings}
                                className="px-5 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded border border-blue-700 text-xs font-bold transition-colors flex items-center gap-1.5 cursor-pointer shadow-2xs disabled:opacity-50"
                            >
                                {savingTimeSettings ? <Loader2 size={14} className="animate-spin" /> : <Save size={14} />}
                                <span>Save Time & Date Configuration</span>
                            </button>
                        </div>

                        {/* Live Hospital Clock Card */}
                        <div className="bg-slate-50 border border-slate-300 p-5 rounded-lg flex items-center justify-between flex-wrap gap-4">
                            <div>
                                <span className="text-[10px] font-bold text-slate-500 uppercase tracking-widest block mb-1">
                                    Live Hospital System Clock
                                </span>
                                <div className="text-2xl font-black text-slate-900 font-mono tracking-tight flex items-center gap-2">
                                    <Clock className="text-teal-700" size={24} />
                                    <span>
                                        {timeSettings.timeFormat === '24H'
                                            ? new Date().toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })
                                            : new Date().toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', hour12: true })}
                                    </span>
                                    <span className="text-xs font-bold text-slate-600 bg-slate-200 px-2 py-0.5 rounded">
                                        {timeSettings.timeFormat === '24H' ? '24-Hour (HH:mm)' : '12-Hour (hh:mm AM/PM)'}
                                    </span>
                                </div>
                                <span className="text-xs text-slate-500 mt-1 block">
                                    Timezone: <strong>{timeSettings.timezone}</strong> | Standard Date: <strong>{new Date().toLocaleDateString('en-GB')}</strong>
                                </span>
                            </div>

                            <div className="p-3 bg-teal-50 border border-teal-200 rounded text-xs max-w-md">
                                <span className="font-bold text-teal-950 flex items-center gap-1 mb-1">
                                    <ShieldCheck size={14} className="text-teal-700" />
                                    NABH COP.6 Compliance Recommendation:
                                </span>
                                <p className="text-[11px] text-teal-800 leading-relaxed">
                                    NABH standards recommend <strong>24-Hour (HH:mm)</strong> format for inpatient hourly vitals, drug administration, and fluid balance charts to avoid AM/PM dosage and observation errors.
                                </p>
                            </div>
                        </div>

                        {/* Configuration Form */}
                        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 pt-2">
                            {/* 1. Timezone */}
                            <div className="space-y-2">
                                <label className="block text-xs font-bold text-slate-700 uppercase">
                                    Hospital Timezone *
                                </label>
                                <select
                                    value={timeSettings.timezone}
                                    onChange={e => setTimeSettings(prev => ({ ...prev, timezone: e.target.value }))}
                                    className="w-full p-2.5 bg-slate-50 border border-slate-300 rounded text-xs font-semibold text-slate-900 focus:bg-white focus:outline-none focus:ring-1 focus:ring-blue-600 cursor-pointer"
                                >
                                    {HOSPITAL_TIMEZONES.map(tz => (
                                        <option key={tz.value} value={tz.value}>{tz.label}</option>
                                    ))}
                                </select>
                                <p className="text-[11px] text-slate-500">
                                    Default for India: <code>Asia/Kolkata (IST UTC+05:30)</code>.
                                </p>
                            </div>

                            {/* 2. Clinical Time Format */}
                            <div className="space-y-2">
                                <label className="block text-xs font-bold text-slate-700 uppercase">
                                    Clinical Time Format *
                                </label>
                                <select
                                    value={timeSettings.timeFormat}
                                    onChange={e => setTimeSettings(prev => ({ ...prev, timeFormat: e.target.value as any }))}
                                    className="w-full p-2.5 bg-slate-50 border border-slate-300 rounded text-xs font-bold text-slate-900 focus:bg-white focus:outline-none focus:ring-1 focus:ring-blue-600 cursor-pointer"
                                >
                                    <option value="24H">24-Hour (HH:mm, e.g. 14:46) - NABH Standard</option>
                                    <option value="12H">12-Hour (hh:mm A, e.g. 02:46 PM)</option>
                                </select>
                                <p className="text-[11px] text-slate-500">
                                    Used when clicking &quot;+ Add Hourly Reading&quot;, MAR timing, and vital sign observations.
                                </p>
                            </div>

                            {/* 3. Standard Date Format */}
                            <div className="space-y-2">
                                <label className="block text-xs font-bold text-slate-700 uppercase">
                                    Standard Date Format *
                                </label>
                                <select
                                    value={timeSettings.dateFormat}
                                    onChange={e => setTimeSettings(prev => ({ ...prev, dateFormat: e.target.value }))}
                                    className="w-full p-2.5 bg-slate-50 border border-slate-300 rounded text-xs font-semibold text-slate-900 focus:bg-white focus:outline-none focus:ring-1 focus:ring-blue-600 cursor-pointer"
                                >
                                    <option value="DD/MM/YYYY">DD/MM/YYYY (e.g. 04/11/2026) - India Standard</option>
                                    <option value="YYYY-MM-DD">YYYY-MM-DD (e.g. 2026-11-04) - ISO Format</option>
                                    <option value="MM/DD/YYYY">MM/DD/YYYY (e.g. 11/04/2026) - US Format</option>
                                </select>
                                <p className="text-[11px] text-slate-500">
                                    Standard printed date format across all hospital forms.
                                </p>
                            </div>
                        </div>

                        <div className="flex items-center justify-end pt-4 border-t border-slate-200">
                            <button
                                type="button"
                                onClick={handleSaveTimeSettings}
                                disabled={savingTimeSettings}
                                className="px-6 py-2.5 bg-blue-600 hover:bg-blue-700 text-white rounded border border-blue-700 text-xs font-bold transition-colors flex items-center gap-1.5 cursor-pointer shadow-2xs disabled:opacity-50"
                            >
                                {savingTimeSettings ? <Loader2 size={14} className="animate-spin" /> : <Save size={14} />}
                                <span>Save & Apply Across All Forms</span>
                            </button>
                        </div>
                    </div>
                )}

            </main>

            {/* ── Doctor Master Modal (Add / Edit Doctor Profile + OP Charges + IP Room Visiting Charges) ──────────────── */}
            {isDoctorModalOpen && (
                <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4 z-50 overflow-y-auto">
                    <div className="bg-white rounded max-w-4xl w-full shadow-2xl border border-slate-400 overflow-hidden my-auto">
                        <div className="flex items-center justify-between p-4 bg-slate-200 border-b border-slate-300">
                            <div className="flex items-center gap-2.5">
                                <div className="w-8 h-8 rounded border border-slate-300 bg-emerald-100 text-emerald-800 flex items-center justify-center font-bold text-xs">
                                    {selectedDoctor ? `${selectedDoctor.firstName?.[0] || ''}${selectedDoctor.lastName?.[0] || ''}` : <Stethoscope size={15} />}
                                </div>
                                <div>
                                    <h2 className="text-sm font-bold text-slate-900">
                                        {selectedDoctor
                                            ? `Doctor Master — Dr. ${selectedDoctor.firstName} ${selectedDoctor.lastName}`
                                            : 'Add New Doctor (Doctor Master)'}
                                    </h2>
                                    <p className="text-[11px] text-slate-600 font-mono">
                                        {selectedDoctor
                                            ? `${selectedDoctor.specialization || 'General Physician'} · ${selectedDoctor.employeeCode}`
                                            : 'Enter doctor details, OP consultation charges, and IP room visiting charges'}
                                    </p>
                                </div>
                            </div>
                            <button onClick={() => setIsDoctorModalOpen(false)} className="text-slate-500 hover:text-slate-800 cursor-pointer">
                                <X size={18} />
                            </button>
                        </div>

                        <div className="p-5 space-y-4 max-h-[82vh] overflow-y-auto">
                            {/* Section 0: Doctor Profile Details (Image 2 fields) */}
                            <div className="border border-slate-300 rounded overflow-hidden">
                                <div className="bg-slate-100 border-b border-slate-200 px-3 py-1.5 text-xs font-extrabold text-slate-800 uppercase tracking-wider">
                                    Doctor Details
                                </div>
                                <div className="p-3 bg-white grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 text-xs">
                                    <div>
                                        <label className="block text-[11px] font-bold text-slate-700 mb-1">Doctor Name <span className="text-rose-600">*</span></label>
                                        <input
                                            type="text"
                                            value={doctorModalForm.profile.fullName}
                                            onChange={(e) => setDoctorModalForm(prev => ({ ...prev, profile: { ...prev.profile, fullName: e.target.value } }))}
                                            placeholder="e.g. Ashwin Suuraj V"
                                            className="w-full px-2.5 py-1.5 border border-slate-300 rounded text-xs font-bold text-slate-900 focus:border-teal-500 focus:outline-none"
                                            autoFocus={!selectedDoctor}
                                        />
                                    </div>
                                    <div>
                                        <label className="block text-[11px] font-bold text-slate-700 mb-1">Degree / Qualification</label>
                                        <input
                                            type="text"
                                            value={doctorModalForm.profile.degree}
                                            onChange={(e) => setDoctorModalForm(prev => ({ ...prev, profile: { ...prev.profile, degree: e.target.value } }))}
                                            placeholder="e.g. M.B.B.S., M.D., F.DIA"
                                            className="w-full px-2.5 py-1.5 border border-slate-300 rounded text-xs font-medium text-slate-900 focus:border-teal-500 focus:outline-none"
                                        />
                                    </div>
                                    <div>
                                        <label className="block text-[11px] font-bold text-slate-700 mb-1">Specialization <span className="text-rose-600">*</span></label>
                                        <input
                                            type="text"
                                            value={doctorModalForm.profile.specialization}
                                            onChange={(e) => setDoctorModalForm(prev => ({ ...prev, profile: { ...prev.profile, specialization: e.target.value } }))}
                                            placeholder="e.g. General Physician"
                                            className="w-full px-2.5 py-1.5 border border-slate-300 rounded text-xs font-medium text-slate-900 focus:border-teal-500 focus:outline-none"
                                        />
                                    </div>
                                    <div>
                                        <label className="block text-[11px] font-bold text-slate-700 mb-1">Type</label>
                                        <select
                                            value={doctorModalForm.profile.doctorType}
                                            onChange={(e) => setDoctorModalForm(prev => ({ ...prev, profile: { ...prev.profile, doctorType: e.target.value } }))}
                                            className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded text-xs font-semibold text-slate-900 focus:border-teal-500 focus:outline-none"
                                        >
                                            <option value="Hos. Dr">Hos. Dr</option>
                                            <option value="Visiting Dr">Visiting Dr</option>
                                            <option value="Consultant">Consultant</option>
                                        </select>
                                    </div>
                                    <div>
                                        <label className="block text-[11px] font-bold text-slate-700 mb-1">Phone / Cell No <span className="text-rose-600">*</span></label>
                                        <input
                                            type="tel"
                                            maxLength={10}
                                            value={doctorModalForm.profile.phone}
                                            onChange={(e) => setDoctorModalForm(prev => ({ ...prev, profile: { ...prev.profile, phone: e.target.value.replace(/\D/g, '').slice(0, 10) } }))}
                                            placeholder="10-digit mobile number"
                                            className="w-full px-2.5 py-1.5 border border-slate-300 rounded text-xs font-mono font-bold text-slate-900 focus:border-teal-500 focus:outline-none"
                                        />
                                    </div>
                                    <div>
                                        <label className="block text-[11px] font-bold text-slate-700 mb-1">Register No <span className="text-rose-600">*</span></label>
                                        <input
                                            type="text"
                                            value={doctorModalForm.profile.registerNo}
                                            onChange={(e) => setDoctorModalForm(prev => ({ ...prev, profile: { ...prev.profile, registerNo: e.target.value } }))}
                                            placeholder="e.g. 143728"
                                            className="w-full px-2.5 py-1.5 border border-slate-300 rounded text-xs font-mono font-bold text-slate-900 focus:border-teal-500 focus:outline-none"
                                        />
                                    </div>
                                    <div>
                                        <label className="block text-[11px] font-bold text-slate-700 mb-1">E-mail</label>
                                        <input
                                            type="email"
                                            value={doctorModalForm.profile.email}
                                            onChange={(e) => setDoctorModalForm(prev => ({ ...prev, profile: { ...prev.profile, email: e.target.value } }))}
                                            placeholder="doctor@hospital.com"
                                            className="no-capitalize w-full px-2.5 py-1.5 border border-slate-300 rounded text-xs font-medium text-slate-900 focus:border-teal-500 focus:outline-none"
                                        />
                                    </div>
                                    <div>
                                        <label className="block text-[11px] font-bold text-slate-700 mb-1">D.O.B.</label>
                                        <input
                                            type="date"
                                            value={doctorModalForm.profile.dob}
                                            onChange={(e) => setDoctorModalForm(prev => ({ ...prev, profile: { ...prev.profile, dob: e.target.value } }))}
                                            className="w-full px-2.5 py-1.5 border border-slate-300 rounded text-xs font-medium text-slate-900 focus:border-teal-500 focus:outline-none"
                                        />
                                    </div>
                                    <div>
                                        <label className="block text-[11px] font-bold text-slate-700 mb-1">Place / City</label>
                                        <input
                                            type="text"
                                            value={doctorModalForm.profile.place}
                                            onChange={(e) => setDoctorModalForm(prev => ({ ...prev, profile: { ...prev.profile, place: e.target.value } }))}
                                            placeholder="e.g. Sathyamangalam"
                                            className="w-full px-2.5 py-1.5 border border-slate-300 rounded text-xs font-medium text-slate-900 focus:border-teal-500 focus:outline-none"
                                        />
                                    </div>
                                    <div className="sm:col-span-2 lg:col-span-3">
                                        <label className="block text-[11px] font-bold text-slate-700 mb-1">Address</label>
                                        <input
                                            type="text"
                                            value={doctorModalForm.profile.address}
                                            onChange={(e) => setDoctorModalForm(prev => ({ ...prev, profile: { ...prev.profile, address: e.target.value } }))}
                                            placeholder="Hospital / Clinic Address"
                                            className="w-full px-2.5 py-1.5 border border-slate-300 rounded text-xs font-medium text-slate-900 focus:border-teal-500 focus:outline-none"
                                        />
                                    </div>
                                </div>
                            </div>

                            {/* Section 1: Doctor Charges (Regular vs Employee) */}
                            <div className="border border-slate-300 rounded overflow-hidden">
                                <div className="bg-pink-50 border-b border-pink-200 px-3 py-1.5 text-xs font-extrabold text-pink-950 uppercase tracking-wider">
                                    Doctor Charges (OP Consultation)
                                </div>
                                <div className="p-3 bg-white">
                                    <div className="grid grid-cols-12 gap-2 items-center text-[11px] font-bold text-slate-600 uppercase pb-1.5 border-b border-slate-100">
                                        <div className="col-span-4">Fee Head</div>
                                        <div className="col-span-4 text-center text-teal-800">Regular</div>
                                        <div className="col-span-4 text-center text-indigo-800">Employee</div>
                                    </div>

                                    <div className="divide-y divide-slate-100 text-xs">
                                        <div className="grid grid-cols-12 gap-2 items-center py-2">
                                            <label className="col-span-4 font-bold text-slate-700">1st Cons. Fees (₹)</label>
                                            <div className="col-span-4">
                                                <input
                                                    type="number"
                                                    min="0"
                                                    step="0.01"
                                                    value={doctorModalForm.regular.firstConsFee}
                                                    onChange={(e) => setDoctorModalForm(prev => ({
                                                        ...prev,
                                                        regular: { ...prev.regular, firstConsFee: e.target.value }
                                                    }))}
                                                    placeholder="250.00"
                                                    className="w-full px-2.5 py-1.5 border border-slate-300 rounded text-xs font-mono font-bold text-slate-900 focus:border-teal-500 focus:outline-none"
                                                    autoFocus
                                                />
                                            </div>
                                            <div className="col-span-4">
                                                <input
                                                    type="number"
                                                    min="0"
                                                    step="0.01"
                                                    value={doctorModalForm.employee.firstConsFee}
                                                    onChange={(e) => setDoctorModalForm(prev => ({
                                                        ...prev,
                                                        employee: { ...prev.employee, firstConsFee: e.target.value }
                                                    }))}
                                                    placeholder="0.00"
                                                    className="w-full px-2.5 py-1.5 border border-slate-300 rounded text-xs font-mono font-bold text-slate-900 focus:border-indigo-500 focus:outline-none"
                                                />
                                            </div>
                                        </div>

                                        <div className="grid grid-cols-12 gap-2 items-center py-2">
                                            <label className="col-span-4 font-bold text-slate-700">Review (Days)</label>
                                            <div className="col-span-4">
                                                <input
                                                    type="number"
                                                    min="0"
                                                    value={doctorModalForm.regular.reviewDays}
                                                    onChange={(e) => setDoctorModalForm(prev => ({
                                                        ...prev,
                                                        regular: { ...prev.regular, reviewDays: e.target.value }
                                                    }))}
                                                    className="w-full px-2.5 py-1.5 border border-slate-300 rounded text-xs font-mono font-bold text-slate-900 focus:border-teal-500 focus:outline-none"
                                                />
                                            </div>
                                            <div className="col-span-4">
                                                <input
                                                    type="number"
                                                    min="0"
                                                    value={doctorModalForm.employee.reviewDays}
                                                    onChange={(e) => setDoctorModalForm(prev => ({
                                                        ...prev,
                                                        employee: { ...prev.employee, reviewDays: e.target.value }
                                                    }))}
                                                    className="w-full px-2.5 py-1.5 border border-slate-300 rounded text-xs font-mono font-bold text-slate-900 focus:border-indigo-500 focus:outline-none"
                                                />
                                            </div>
                                        </div>

                                        <div className="grid grid-cols-12 gap-2 items-center py-2">
                                            <label className="col-span-4 font-bold text-slate-700">2nd Cons. Fees (₹)</label>
                                            <div className="col-span-4">
                                                <input
                                                    type="number"
                                                    min="0"
                                                    step="0.01"
                                                    value={doctorModalForm.regular.secondConsFee}
                                                    onChange={(e) => setDoctorModalForm(prev => ({
                                                        ...prev,
                                                        regular: { ...prev.regular, secondConsFee: e.target.value }
                                                    }))}
                                                    placeholder="250.00"
                                                    className="w-full px-2.5 py-1.5 border border-slate-300 rounded text-xs font-mono font-bold text-slate-900 focus:border-teal-500 focus:outline-none"
                                                />
                                            </div>
                                            <div className="col-span-4">
                                                <input
                                                    type="number"
                                                    min="0"
                                                    step="0.01"
                                                    value={doctorModalForm.employee.secondConsFee}
                                                    onChange={(e) => setDoctorModalForm(prev => ({
                                                        ...prev,
                                                        employee: { ...prev.employee, secondConsFee: e.target.value }
                                                    }))}
                                                    placeholder="0.00"
                                                    className="w-full px-2.5 py-1.5 border border-slate-300 rounded text-xs font-mono font-bold text-slate-900 focus:border-indigo-500 focus:outline-none"
                                                />
                                            </div>
                                        </div>

                                        <div className="grid grid-cols-12 gap-2 items-center py-2">
                                            <label className="col-span-4 font-bold text-slate-700">Renewal After (Days)</label>
                                            <div className="col-span-4">
                                                <input
                                                    type="number"
                                                    min="0"
                                                    value={doctorModalForm.regular.renewalAfterDays}
                                                    onChange={(e) => setDoctorModalForm(prev => ({
                                                        ...prev,
                                                        regular: { ...prev.regular, renewalAfterDays: e.target.value }
                                                    }))}
                                                    className="w-full px-2.5 py-1.5 border border-slate-300 rounded text-xs font-mono font-bold text-slate-900 focus:border-teal-500 focus:outline-none"
                                                />
                                            </div>
                                            <div className="col-span-4">
                                                <input
                                                    type="number"
                                                    min="0"
                                                    value={doctorModalForm.employee.renewalAfterDays}
                                                    onChange={(e) => setDoctorModalForm(prev => ({
                                                        ...prev,
                                                        employee: { ...prev.employee, renewalAfterDays: e.target.value }
                                                    }))}
                                                    className="w-full px-2.5 py-1.5 border border-slate-300 rounded text-xs font-mono font-bold text-slate-900 focus:border-indigo-500 focus:outline-none"
                                                />
                                            </div>
                                        </div>
                                    </div>
                                </div>
                            </div>

                            {/* Section 2: Room Visiting Charges per Day (IP Billing) */}
                            <div className="border border-slate-300 rounded overflow-hidden">
                                <div className="bg-pink-50 border-b border-pink-200 px-3 py-1.5 flex items-center justify-between">
                                    <span className="text-xs font-extrabold text-pink-950 uppercase tracking-wider">
                                        Room Visiting Charges per Day (IP Consultant Visits)
                                    </span>
                                    <span className="text-[10px] font-semibold text-pink-800">
                                        Used automatically in IP Billing based on patient&apos;s Ward / Room
                                    </span>
                                </div>
                                <div className="p-3 bg-white grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                                    {getDoctorRoomTypes().map(rt => (
                                        <div key={rt.key} className="flex items-center justify-between gap-2 bg-slate-50 px-2.5 py-1.5 rounded border border-slate-200">
                                            <label className="font-bold text-slate-700 truncate">{rt.label}</label>
                                            <div className="relative w-28 shrink-0">
                                                <span className="absolute left-2 top-1/2 -translate-y-1/2 text-slate-400 font-bold text-[11px]">₹</span>
                                                <input
                                                    type="number"
                                                    min="0"
                                                    step="0.01"
                                                    placeholder="0.00"
                                                    value={doctorModalForm.roomVisitingCharges[rt.key] ?? ''}
                                                    onChange={(e) => setDoctorModalForm(prev => ({
                                                        ...prev,
                                                        roomVisitingCharges: {
                                                            ...prev.roomVisitingCharges,
                                                            [rt.key]: e.target.value
                                                        }
                                                    }))}
                                                    className="w-full pl-5 pr-2 py-1 bg-white border border-slate-300 rounded text-right font-mono font-bold text-slate-900 text-xs focus:border-teal-500 focus:outline-none"
                                                />
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            </div>

                            <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-200">
                                <button
                                    type="button"
                                    onClick={() => setIsDoctorModalOpen(false)}
                                    className="px-4 py-2 border border-slate-300 text-slate-700 rounded text-xs font-bold hover:bg-slate-100 transition-colors cursor-pointer"
                                >
                                    Cancel
                                </button>
                                <button
                                    type="button"
                                    disabled={savingDoctorId === (selectedDoctor?.id || 'NEW_DOCTOR')}
                                    onClick={handleSaveDoctorMasterModal}
                                    className="px-5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded border border-emerald-700 text-xs font-bold shadow-none transition-colors flex items-center gap-1.5 cursor-pointer"
                                >
                                    <Save size={14} />
                                    <span>{selectedDoctor ? 'Save Doctor Master' : 'Create & Save Doctor'}</span>
                                </button>
                            </div>
                        </div>
                    </div>
                </div>
            )}

            {/* Doctor Weekly OPD Availability & Timing Modal */}
            {isScheduleModalOpen && selectedScheduleDoctor && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-xs p-3 sm:p-4 overflow-y-auto animate-in fade-in duration-200">
                    <div className="bg-white border border-slate-300 shadow-2xl rounded w-full max-w-3xl overflow-hidden my-auto">
                        <div className="px-5 py-3.5 bg-slate-900 text-white flex items-center justify-between border-b border-slate-800">
                            <div>
                                <h3 className="font-bold text-sm tracking-wide">
                                    Dr. {selectedScheduleDoctor.firstName} {selectedScheduleDoctor.lastName} — OPD Availability & Timing
                                </h3>
                                <p className="text-[11px] text-slate-400 font-mono">
                                    {selectedScheduleDoctor.employeeCode} • {selectedScheduleDoctor.specialization || 'General Physician'}
                                </p>
                            </div>
                            <button
                                onClick={() => setIsScheduleModalOpen(false)}
                                className="w-7 h-7 flex items-center justify-center rounded bg-slate-800 hover:bg-slate-700 text-slate-400 hover:text-white transition cursor-pointer"
                            >
                                <X size={15} />
                            </button>
                        </div>
                        <div className="p-4 sm:p-5">
                            <DoctorAvailabilityForm
                                doctorId={selectedScheduleDoctor.id}
                                onSave={() => {
                                    setIsScheduleModalOpen(false);
                                    fetchDoctors();
                                }}
                            />
                        </div>
                    </div>
                </div>
            )}

            {/* ── Diagnostic Test & Normal Reference Ranges Modal ──────────────── */}
            <BillDescriptionMasterModal
                isOpen={isTestModalOpen}
                onClose={() => {
                    setIsTestModalOpen(false);
                    setSelectedTestForDescriptionMaster(null);
                }}
                onSaved={fetchTests}
                selectedTest={selectedTestForDescriptionMaster}
                initialCategory={activeCategory !== 'All' ? activeCategory : 'Haematology'}
            />

            {/* Confirm Dialog */}
            <ConfirmDialog
                isOpen={confirmDialog.isOpen}
                title={confirmDialog.title}
                message={confirmDialog.message}
                onConfirm={() => {
                    confirmDialog.onConfirm();
                    setConfirmDialog(prev => ({ ...prev, isOpen: false }));
                }}
                onCancel={() => setConfirmDialog(prev => ({ ...prev, isOpen: false }))}
            />
        </div>
    );
}
