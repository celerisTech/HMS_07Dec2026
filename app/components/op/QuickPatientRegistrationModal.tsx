'use client';

import { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { toast } from 'sonner';
import { quickPatientSchema, type QuickPatientFormData } from '@/lib/validations/quick-patient';
import { patientService } from '@/lib/services/patient.service';
import { formatCurrency } from '@/lib/utils/format';
import { Lock, UserPlus, X } from 'lucide-react';

interface Patient {
    id: string;
    patientId: string;
    firstName: string;
    lastName: string;
    dateOfBirth: string;
    age?: number;
    gender: string;
    phone: string;
    email?: string;
}

interface QuickPatientRegistrationModalProps {
    isOpen: boolean;
    onCloseAction: () => void;
    onPatientCreatedAction: (patient: Patient) => void;
    isIPMode?: boolean;
}

export default function QuickPatientRegistrationModal({
    isOpen,
    onCloseAction,
    onPatientCreatedAction,
    isIPMode = false,
}: QuickPatientRegistrationModalProps) {
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [mounted, setMounted] = useState(false);

    const [regFeeEnabled, setRegFeeEnabled] = useState(true);
    const [hospitalRegFee, setHospitalRegFee] = useState<number>(200);

    const loadRegistrationSettings = async () => {
        try {
            const res = await fetch('/api/admin/hospital-settings', { cache: 'no-store' });
            const data = await res.json();
            if (data.success && data.data?.registration_fee) {
                const cfg = data.data.registration_fee;
                const feeAmt = Number(cfg.amount) || 0;
                const isEnabled = Boolean(cfg.isEnabled && feeAmt > 0);
                setHospitalRegFee(feeAmt);
                setRegFeeEnabled(isEnabled);
                setValue('registrationFee', isEnabled ? String(feeAmt) : '0', { shouldValidate: true });
            }
        } catch (err) {
            console.warn('Could not load hospital registration settings:', err);
        }
    };

    useEffect(() => {
        setMounted(true);
        if (isOpen) {
            loadRegistrationSettings();
        }
        return () => setMounted(false);
    }, [isOpen]);

    // Handle Escape key to close modal
    useEffect(() => {
        if (!isOpen) return;
        const handleKeyDown = (e: KeyboardEvent) => {
            if (e.key === 'Escape') {
                e.stopPropagation();
                handleClose();
            }
        };
        window.addEventListener('keydown', handleKeyDown);
        return () => window.removeEventListener('keydown', handleKeyDown);
    }, [isOpen]);

    const {
        register,
        handleSubmit,
        formState: { errors },
        reset,
        setValue,
    } = useForm<QuickPatientFormData>({
        resolver: zodResolver(quickPatientSchema),
        defaultValues: {
            title: '',
            firstName: '',
            lastName: '',
            age: '',
            gender: 'Male',
            phone: '',
            address: '',
            registrationFee: '0',
        },
    });

    const onError = (formErrors: any) => {
        console.warn('[Quick Patient Modal] Form errors:', formErrors);
        const firstErrorKey = Object.keys(formErrors)[0];
        const firstError = formErrors[firstErrorKey];
        if (firstError?.message) {
            toast.error(firstError.message);
        } else {
            toast.error('Please check all required fields');
        }
    };

    const onSubmit = async (data: QuickPatientFormData) => {
        setIsSubmitting(true);
        try {
            // Calculate approximate date of birth from age
            const age = parseInt(String(data.age));
            const currentYear = new Date().getFullYear();
            const birthYear = currentYear - age;
            const approximateDOB = new Date(birthYear, 0, 1).toISOString().split('T')[0];

            // Prepare patient data - only include defined fields
            const patientData: any = {
                firstName: data.firstName.trim(),
                lastName: data.lastName.trim(),
                dateOfBirth: approximateDOB,
                age: age,
                gender: data.gender,
                phone: data.phone.trim(),
                address: data.address ? data.address.trim() : '',
                registrationFee: data.registrationFee ? String(data.registrationFee) : '0',
                isIPMode: isIPMode,
                deferToIPBilling: isIPMode,
            };

            // Only add title if it exists
            if (data.title && data.title !== '') {
                patientData.title = data.title;
            }

            // Use patientService to create patient
            const result = await patientService.createPatient(patientData);

            if (result.success && result.data) {
                if (isIPMode) {
                    toast.success('Patient registered & selected! Registration fee will be added to IP billing ledger upon admission.');
                } else {
                    toast.success(
                        data.registrationFee && Number(data.registrationFee) > 0
                            ? 'Patient registered & Billing Ledger created! Fee sent to cashier.'
                            : 'Patient registered & Billing Ledger created successfully!'
                    );
                }
                onPatientCreatedAction(result.data as Patient);
                reset({
                    title: '',
                    firstName: '',
                    lastName: '',
                    age: '',
                    gender: 'Male',
                    phone: '',
                    address: '',
                    registrationFee: regFeeEnabled ? String(hospitalRegFee) : '0',
                });
                onCloseAction();
            } else {
                console.error('[Quick Patient Modal] Error:', result.error);
                toast.error(result.error || 'Failed to register patient');
            }
        } catch (error: any) {
            console.error('[Quick Patient Modal] Exception:', error);
            toast.error(error?.message || 'Failed to register patient');
        } finally {
            setIsSubmitting(false);
        }
    };

    const handleClose = () => {
        reset({
            title: '',
            firstName: '',
            lastName: '',
            age: '',
            gender: 'Male',
            phone: '',
            address: '',
            registrationFee: regFeeEnabled ? String(hospitalRegFee) : '0',
        });
        onCloseAction();
    };

    if (!isOpen || !mounted) return null;

    const modalContent = (
        <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-xs p-2 sm:p-4 animate-in fade-in duration-200"
            onClick={(e) => {
                if (e.target === e.currentTarget) {
                    handleClose();
                }
            }}
        >
            <div
                className="bg-white rounded border border-slate-300 shadow-xl max-w-xl w-full max-h-[92vh] overflow-hidden flex flex-col my-auto"
                onClick={(e) => e.stopPropagation()}
            >
                {/* Header matching OP Manage style */}
                <div className="bg-slate-50 border-b border-slate-200 px-5 py-3 flex justify-between items-center shrink-0">
                    <div className="flex items-center gap-2">
                        <div className="p-1.5 bg-teal-50 border border-teal-200 rounded text-teal-700">
                            <UserPlus size={15} />
                        </div>
                        <div>
                            <h2 className="text-xs font-bold text-slate-800 uppercase tracking-wider">
                                {isIPMode ? 'Quick Patient Intake (IP Admission)' : 'Quick Patient Intake'}
                            </h2>
                            <p className="text-[11px] text-slate-500">
                                {isIPMode
                                    ? 'Create new inpatient record & assign immediate hospital ID (Fee billed on IP admission)'
                                    : 'Create new patient record and assign immediate hospital ID'}
                            </p>
                        </div>
                    </div>
                    <button
                        onClick={handleClose}
                        className="w-7 h-7 rounded hover:bg-slate-200 text-slate-500 hover:text-slate-800 transition flex items-center justify-center cursor-pointer"
                        type="button"
                        title="Close (Esc)"
                    >
                        <X size={15} />
                    </button>
                </div>

                <form onSubmit={handleSubmit(onSubmit, onError)} className="p-4 bg-white space-y-3.5 overflow-y-auto flex-1 min-h-0">
                    <div className="bg-slate-50/70 p-3.5 rounded border border-slate-200/90 shadow-2xs space-y-3">
                        {/* Name Row: Title, First Name, Last Name */}
                        <div className="grid grid-cols-1 md:grid-cols-12 gap-2.5">
                            {/* Title */}
                            <div className="md:col-span-3 space-y-1">
                                <label className="block text-xs font-semibold text-slate-700">
                                    Title
                                </label>
                                <select
                                    {...register('title')}
                                    className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded text-xs font-medium text-slate-800 focus:outline-none focus:border-teal-500 shadow-2xs cursor-pointer"
                                >
                                    <option value="">Select</option>
                                    <option value="Mr">Mr</option>
                                    <option value="Mrs">Mrs</option>
                                    <option value="Ms">Ms</option>
                                    <option value="Dr">Dr</option>
                                    <option value="Master">Master</option>
                                </select>
                            </div>

                            {/* First Name */}
                            <div className="md:col-span-5 space-y-1">
                                <label className="block text-xs font-semibold text-slate-700">
                                    First Name <span className="text-rose-500">*</span>
                                </label>
                                <input
                                    type="text"
                                    {...register('firstName')}
                                    className="w-full px-3 py-1.5 bg-white border border-slate-300 rounded text-xs font-medium text-slate-800 focus:outline-none focus:border-teal-500 shadow-2xs placeholder:text-slate-400"
                                    placeholder="First name"
                                />
                                {errors.firstName && (
                                    <p className="text-[10px] text-rose-600 font-semibold mt-0.5">{errors.firstName.message}</p>
                                )}
                            </div>

                            {/* Last Name */}
                            <div className="md:col-span-4 space-y-1">
                                <label className="block text-xs font-semibold text-slate-700">
                                    Last Name <span className="text-rose-500">*</span>
                                </label>
                                <input
                                    type="text"
                                    {...register('lastName')}
                                    className="w-full px-3 py-1.5 bg-white border border-slate-300 rounded text-xs font-medium text-slate-800 focus:outline-none focus:border-teal-500 shadow-2xs placeholder:text-slate-400"
                                    placeholder="Last name"
                                />
                                {errors.lastName && (
                                    <p className="text-[10px] text-rose-600 font-semibold mt-0.5">{errors.lastName.message}</p>
                                )}
                            </div>
                        </div>

                        {/* Row 2: Age, Gender, Phone */}
                        <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5">
                            {/* Age */}
                            <div className="space-y-1">
                                <label className="block text-xs font-semibold text-slate-700">
                                    Age <span className="text-rose-500">*</span>
                                </label>
                                <input
                                    type="number"
                                    {...register('age')}
                                    className="w-full px-3 py-1.5 bg-white border border-slate-300 rounded text-xs font-medium text-slate-800 focus:outline-none focus:border-teal-500 shadow-2xs placeholder:text-slate-400"
                                    placeholder="Age in years"
                                    min="1"
                                    max="150"
                                />
                                {errors.age && (
                                    <p className="text-[10px] text-rose-600 font-semibold mt-0.5">{errors.age.message}</p>
                                )}
                            </div>

                            {/* Gender */}
                            <div className="space-y-1">
                                <label className="block text-xs font-semibold text-slate-700">
                                    Gender <span className="text-rose-500">*</span>
                                </label>
                                <select
                                    {...register('gender')}
                                    className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded text-xs font-medium text-slate-800 focus:outline-none focus:border-teal-500 shadow-2xs cursor-pointer"
                                >
                                    <option value="">Select Gender</option>
                                    <option value="Male">Male</option>
                                    <option value="Female">Female</option>
                                    <option value="Other">Other</option>
                                </select>
                                {errors.gender && (
                                    <p className="text-[10px] text-rose-600 font-semibold mt-0.5">{errors.gender.message}</p>
                                )}
                            </div>

                            {/* Phone Number */}
                            <div className="space-y-1">
                                <label className="block text-xs font-semibold text-slate-700">
                                    Phone Number <span className="text-rose-500">*</span>
                                </label>
                                <input
                                    type="tel"
                                    maxLength={10}
                                    {...register('phone', {
                                        onChange: (e) => {
                                            const val = e.target.value.replace(/\D/g, '').slice(0, 10);
                                            e.target.value = val;
                                            setValue('phone', val, { shouldValidate: true });
                                        }
                                    })}
                                    className="w-full px-3 py-1.5 bg-white border border-slate-300 rounded text-xs font-medium text-slate-800 focus:outline-none focus:border-teal-500 shadow-2xs placeholder:text-slate-400"
                                    placeholder="10-digit mobile number"
                                />
                                {errors.phone && (
                                    <p className="text-[10px] text-rose-600 font-semibold mt-0.5">{errors.phone.message}</p>
                                )}
                            </div>
                        </div>

                        {/* Row 3: Address & Registration Fee */}
                        <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5 items-start">
                            {/* Address */}
                            <div className="md:col-span-2 space-y-1">
                                <label className="block text-xs font-semibold text-slate-700 flex items-center">
                                    Address <span className="text-slate-400 font-normal ml-1">(Optional)</span>
                                </label>
                                <input
                                    type="text"
                                    {...register('address')}
                                    className="w-full px-3 py-1.5 bg-white border border-slate-300 rounded text-xs font-medium text-slate-800 focus:outline-none focus:border-teal-500 shadow-2xs placeholder:text-slate-400"
                                    placeholder="Residential address"
                                />
                                {errors.address && (
                                    <p className="text-[10px] text-rose-600 font-semibold mt-0.5">{errors.address.message}</p>
                                )}
                            </div>

                            {/* Registration Fee */}
                            <div className="space-y-1">
                                <div className="flex items-center justify-between">
                                    <label className="text-xs font-semibold text-slate-700 whitespace-nowrap truncate flex items-center gap-1">
                                        <span>Reg. Fee ({formatCurrency(0).charAt(0)})</span>
                                    </label>
                                    {isIPMode ? (
                                        <span
                                            className="text-[9px] font-bold px-1.5 py-0.5 rounded uppercase tracking-wider flex items-center gap-1 shrink-0 bg-blue-50 text-blue-700 border border-blue-200 select-none"
                                            title="Registration fee will be added to IP billing ledger upon admission (No upfront counter payment)"
                                        >
                                            <span className="w-1.5 h-1.5 rounded-full bg-blue-600 animate-pulse" />
                                            <span>Add to IP Bill</span>
                                        </span>
                                    ) : regFeeEnabled ? (
                                        <span
                                            className="text-[9px] font-bold px-1.5 py-0.5 rounded uppercase tracking-wider flex items-center gap-1 shrink-0 bg-emerald-50 text-emerald-700 border border-emerald-200 select-none"
                                            title="Registration fee configured in Hospital Settings"
                                        >
                                            <span className="w-1.5 h-1.5 rounded-full bg-emerald-600" />
                                            <span>Charged</span>
                                        </span>
                                    ) : (
                                        <span
                                            className="text-[9px] font-bold px-1.5 py-0.5 rounded uppercase tracking-wider flex items-center gap-1 shrink-0 bg-slate-100 text-slate-600 border border-slate-300 select-none"
                                            title="Registration fee disabled/waived in Hospital Settings"
                                        >
                                            <span className="w-1.5 h-1.5 rounded-full bg-slate-400" />
                                            <span>Waived</span>
                                        </span>
                                    )}
                                </div>
                                <div className="relative">
                                    <input
                                        type="number"
                                        readOnly
                                        tabIndex={-1}
                                        {...register('registrationFee')}
                                        className="w-full pl-3 pr-24 py-1.5 border border-slate-300 rounded text-xs font-bold shadow-2xs bg-slate-100 text-slate-800 cursor-not-allowed select-none focus:outline-none"
                                        placeholder="0.00"
                                        title={isIPMode ? "Deferred to IP Billing Ledger upon admission" : "Fixed amount from Hospital Settings (Non-editable)"}
                                    />
                                    <div className="absolute right-2 top-1/2 -translate-y-1/2 flex items-center gap-1 pointer-events-none text-slate-400">
                                        <Lock size={10} className="text-slate-400" />
                                        <span className="text-[9px] font-semibold uppercase tracking-wider text-slate-500">
                                            {isIPMode ? 'Billed on Admit' : (regFeeEnabled ? 'From Settings' : 'Waived (₹0)')}
                                        </span>
                                    </div>
                                </div>
                                {isIPMode ? (
                                    <p className="text-[10px] text-blue-600 font-medium mt-0.5 flex items-center gap-1">
                                        <span className="w-1 h-1 rounded-full bg-blue-500 shrink-0" />
                                        <span>Added to IP Bill upon admission (No upfront counter token)</span>
                                    </p>
                                ) : errors.registrationFee ? (
                                    <p className="text-[10px] text-rose-600 font-semibold mt-0.5">{errors.registrationFee.message}</p>
                                ) : null}
                            </div>
                        </div>
                    </div>

                    {/* Footer Actions */}
                    <div className="flex gap-2 justify-end pt-1">
                        <button
                            type="button"
                            onClick={handleClose}
                            className="px-4 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded text-xs font-semibold border border-slate-300 transition-colors cursor-pointer"
                        >
                            Cancel
                        </button>
                        <button
                            type="submit"
                            disabled={isSubmitting}
                            className="px-5 py-1.5 bg-[#ea580c] hover:bg-[#c2410c] text-white rounded text-xs font-semibold shadow-xs disabled:opacity-50 disabled:cursor-not-allowed transition-colors cursor-pointer flex items-center gap-1.5"
                        >
                            {isSubmitting ? (
                                <>
                                    <div className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                                    <span>Registering...</span>
                                </>
                            ) : (
                                <span>{isIPMode ? 'Register & Select for IP' : 'Register Patient'}</span>
                            )}
                        </button>
                    </div>
                </form>
            </div>
        </div>
    );

    // Use portal to render modal outside the parent form
    return createPortal(modalContent, document.body);
}
