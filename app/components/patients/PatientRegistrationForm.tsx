'use client';

import { useState, useEffect, useRef } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useRouter, useSearchParams } from 'next/navigation';
import { ArrowLeft, User, Phone, MapPin, IndianRupee, ShieldAlert, Check } from 'lucide-react';
import { toast } from 'sonner';
import { patientRegistrationSchema, PatientRegistrationFormData } from '@/lib/validations/patient';
import { patientService } from '@/lib/services/patient.service';
import { PATIENT_TYPES } from '@/lib/constants/patient-types';
import { INDIAN_STATES, getDistrictsByState } from '@/lib/constants/states';
import { formatCurrency } from '@/lib/utils/format';

export default function PatientRegistrationForm({
    patientId: propPatientId,
    onSuccess,
    onCancel,
    initialStep,
}: {
    patientId?: string;
    onSuccess?: () => void;
    onCancel?: () => void;
    initialStep?: number;
}) {
    const router = useRouter();
    const searchParams = useSearchParams();
    const patientId = propPatientId || searchParams?.get('edit') || searchParams?.get('patientId') || undefined;
    const returnUrl = searchParams?.get('returnUrl') || '/patients';

    const [isSubmitting, setIsSubmitting] = useState(false);
    const [isLoading, setIsLoading] = useState(false);
    const [hospitalRegFee, setHospitalRegFee] = useState<number>(200);
    const [regFeeEnabled, setRegFeeEnabled] = useState(true);

    const form = useForm<PatientRegistrationFormData>({
        resolver: zodResolver(patientRegistrationSchema),
        defaultValues: {
            title: '',
            firstName: '',
            lastName: '',
            dateOfBirth: '',
            age: '',
            gender: 'Male',
            bloodGroup: '',
            patientType: 'Walk-in',
            referredBy: '',
            idProofType: 'Aadhaar Card',
            idProofNumber: '',
            phone: '',
            alternatePhone: '',
            email: '',
            address: '',
            city: '',
            district: '',
            state: 'Tamil Nadu',
            pincode: '',
            emergencyContactName: '',
            emergencyContactPhone: '',
            emergencyContactRelation: '',
            registrationFee: 200,
        },
        mode: 'onChange',
    });

    const {
        register,
        handleSubmit,
        setValue,
        watch,
        reset,
        setError,
        clearErrors,
        formState: { errors },
    } = form;

    const patientType = watch('patientType') || 'Walk-in';
    const selectedIdType = watch('idProofType') || 'Aadhaar Card';
    const currentState = watch('state');
    const currentDistrict = watch('district');
    const availableDistricts = currentState ? getDistrictsByState(currentState) : [];

    const prevStateRef = useRef<string | null>(null);

    // Reset district if it doesn't belong to the newly selected state
    useEffect(() => {
        if (prevStateRef.current !== null && prevStateRef.current !== currentState) {
            const districts = currentState ? getDistrictsByState(currentState) : [];
            const currentDist = form.getValues('district');
            if (currentDist && !districts.includes(currentDist as any)) {
                setValue('district', '', { shouldValidate: true });
            }
        }
        prevStateRef.current = currentState;
    }, [currentState, setValue, form]);

    // Fetch hospital registration fee config
    useEffect(() => {
        if (!patientId) {
            fetch('/api/admin/hospital-settings', { cache: 'no-store' })
                .then(res => res.json())
                .then(res => {
                    if (res.success && res.data?.registration_fee) {
                        const cfg = res.data.registration_fee;
                        const feeAmt = Number(cfg.amount) || 0;
                        const isEnabled = Boolean(cfg.isEnabled && feeAmt > 0);
                        setHospitalRegFee(feeAmt);
                        setRegFeeEnabled(isEnabled);
                        setValue('registrationFee', isEnabled ? feeAmt : 0, { shouldValidate: true });
                    }
                })
                .catch(console.warn);
        }
    }, [patientId, setValue]);

    // Fetch patient data for edit mode
    useEffect(() => {
        if (patientId) {
            const fetchPatient = async () => {
                setIsLoading(true);
                try {
                    const result = await patientService.getPatientById(patientId);
                    if (result) {
                        const data = ((result as any).data || result) as any;
                        const sanitize = (val: any) => {
                            if (!val || val === 'null' || val === 'undefined') return '';
                            return String(val);
                        };

                        reset({
                            title: sanitize(data.title),
                            firstName: sanitize(data.firstName),
                            lastName: sanitize(data.lastName),
                            dateOfBirth: data.dateOfBirth ? new Date(data.dateOfBirth).toISOString().split('T')[0] : '',
                            age: data.age?.toString() || '',
                            gender: data.gender || 'Male',
                            bloodGroup: data.bloodGroup ? data.bloodGroup.replace('_POSITIVE', '+').replace('_NEGATIVE', '-') : '',
                            height: data.height?.toString() || '',
                            weight: data.weight?.toString() || '',
                            patientType: data.patientType || 'Walk-in',
                            referredBy: sanitize(data.referredBy),
                            idProofType: sanitize(data.idProofType) || 'Aadhaar Card',
                            idProofNumber: sanitize(data.idProofNumber),
                            phone: sanitize(data.phone),
                            alternatePhone: sanitize(data.alternatePhone),
                            email: sanitize(data.email),
                            address: sanitize(data.address),
                            city: sanitize(data.city),
                            district: sanitize(data.district),
                            state: sanitize(data.state) || 'Tamil Nadu',
                            pincode: sanitize(data.pincode),
                            emergencyContactName: sanitize(data.emergencyContactName),
                            emergencyContactPhone: sanitize(data.emergencyContactPhone),
                            emergencyContactRelation: sanitize(data.emergencyContactRelation),
                            registrationFee: 0,
                        });
                    } else {
                        toast.error('Failed to fetch patient details');
                    }
                } catch (error) {
                    console.error('Error fetching patient:', error);
                    toast.error('Error loading patient details');
                } finally {
                    setIsLoading(false);
                }
            };
            fetchPatient();
        }
    }, [patientId, reset]);

    const onSubmit = async (data: PatientRegistrationFormData) => {
        setIsSubmitting(true);
        try {
            let result;
            if (patientId) {
                result = await patientService.updatePatient(patientId, data as any);
                if (result.success) {
                    toast.success('Patient updated successfully!');
                    if (onSuccess) onSuccess();
                    else router.push(returnUrl);
                } else {
                    toast.error(result.error || 'Failed to update patient');
                }
            } else {
                result = await patientService.createPatient(data as any);
                if (result.success) {
                    const patId = result.data?.patientId || result.data?.id;
                    toast.success(
                        regFeeEnabled
                            ? `Patient registered successfully! (ID: ${patId || 'Created'}) Registration fee sent to cashier.`
                            : `Patient registered successfully! (ID: ${patId || 'Created'})`
                    );
                    if (onSuccess) onSuccess();
                    else router.push(returnUrl);
                } else {
                    toast.error(result.error || 'Failed to register patient');
                }
            }
        } catch (error: any) {
            console.error('Submission error:', error);
            toast.error(error?.message || 'An error occurred while saving patient');
        } finally {
            setIsSubmitting(false);
        }
    };

    const onError = (formErrors: any) => {
        console.warn('Form validation errors:', formErrors);
        const firstError = Object.values(formErrors)[0] as any;
        toast.error(firstError?.message || 'Please check all required fields');
    };

    if (isLoading) {
        return (
            <div className="w-full bg-white border border-slate-300 rounded p-12 text-center text-slate-500 text-xs font-semibold shadow-2xs">
                Loading patient records...
            </div>
        );
    }

    return (
        <div className="w-full space-y-2">
            {/* Toolbar strip matching Manage OP */}
            <div className="bg-white border border-slate-300 rounded p-2 flex flex-wrap items-center justify-between gap-2 shadow-2xs shrink-0">
                <div className="flex items-center gap-2">
                    <span className="text-xs font-semibold text-slate-700">
                        {patientId
                            ? 'Update health records and personal contact information'
                            : 'Complete intake details to register a new patient in the hospital directory'}
                    </span>
                </div>

                <div className="flex items-center gap-2">
                    <button
                        type="button"
                        onClick={() => {
                            if (onCancel) onCancel();
                            else router.push(returnUrl);
                        }}
                        className="px-3.5 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold rounded border border-slate-300 shadow-2xs transition-colors flex items-center gap-1.5 cursor-pointer"
                    >
                        <ArrowLeft size={13} />
                        <span>Manage Patients</span>
                    </button>
                </div>
            </div>

            {/* Main Form Container */}
            <div className="bg-white border border-slate-300 rounded p-4 shadow-2xs">
                <form onSubmit={handleSubmit(onSubmit, onError)} className="space-y-3">
                    {/* ── Section 1: Personal Identity & Demographics ── */}
                    <div className="bg-slate-50/70 p-3 rounded border border-slate-200/90 shadow-2xs space-y-2.5">
                        <div className="flex items-center justify-between border-b border-slate-200 pb-1.5">
                            <h3 className="text-xs font-semibold text-slate-700 uppercase tracking-wider flex items-center gap-1.5">
                                <User className="w-3.5 h-3.5 text-teal-600" />
                                Personal Identity & Demographics
                            </h3>
                        </div>

                        {/* Name Row: Title, First Name, Last Name */}
                        <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
                            <div className="sm:col-span-2 space-y-1">
                                <label className="block text-xs font-semibold text-slate-700">
                                    Title
                                </label>
                                <select
                                    {...register('title')}
                                    className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded text-xs font-medium text-slate-800 focus:outline-none focus:border-teal-500 shadow-2xs"
                                >
                                    <option value="">Select</option>
                                    <option value="Mr">Mr</option>
                                    <option value="Mrs">Mrs</option>
                                    <option value="Ms">Ms</option>
                                    <option value="Dr">Dr</option>
                                    <option value="Master">Master</option>
                                </select>
                            </div>

                            <div className="sm:col-span-5 space-y-1">
                                <label className="block text-xs font-semibold text-slate-700">
                                    First Name <span className="text-rose-500">*</span>
                                </label>
                                <input
                                    type="text"
                                    {...register('firstName')}
                                    placeholder="Enter first name"
                                    className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded text-xs font-medium text-slate-800 focus:outline-none focus:border-teal-500 shadow-2xs placeholder:text-slate-400"
                                />
                                {errors.firstName && (
                                    <p className="text-[10px] text-rose-600 font-semibold mt-0.5">{errors.firstName.message}</p>
                                )}
                            </div>

                            <div className="sm:col-span-5 space-y-1">
                                <label className="block text-xs font-semibold text-slate-700">
                                    Last Name <span className="text-rose-500">*</span>
                                </label>
                                <input
                                    type="text"
                                    {...register('lastName')}
                                    placeholder="Enter last name"
                                    className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded text-xs font-medium text-slate-800 focus:outline-none focus:border-teal-500 shadow-2xs placeholder:text-slate-400"
                                />
                                {errors.lastName && (
                                    <p className="text-[10px] text-rose-600 font-semibold mt-0.5">{errors.lastName.message}</p>
                                )}
                            </div>
                        </div>

                        {/* Demographics Row: DOB, Age, Gender, Blood Group, Height, Weight */}
                        <div className="grid grid-cols-2 sm:grid-cols-6 gap-2.5">
                            <div className="space-y-1">
                                <label className="block text-xs font-semibold text-slate-700">
                                    Date of Birth
                                </label>
                                <input
                                    type="date"
                                    {...register('dateOfBirth')}
                                    max={new Date().toISOString().split('T')[0]}
                                    onChange={(e) => {
                                        const dob = new Date(e.target.value);
                                        if (!isNaN(dob.getTime())) {
                                            const today = new Date();
                                            if (dob > today) {
                                                setError('dateOfBirth', { type: 'manual', message: 'Date cannot be in future' });
                                                return;
                                            }
                                            clearErrors('dateOfBirth');
                                            let age = today.getFullYear() - dob.getFullYear();
                                            const m = today.getMonth() - dob.getMonth();
                                            if (m < 0 || (m === 0 && today.getDate() < dob.getDate())) {
                                                age--;
                                            }
                                            setValue('age', age.toString(), { shouldValidate: true });
                                            setValue('dateOfBirth', e.target.value, { shouldValidate: true });
                                        }
                                    }}
                                    className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded text-xs font-medium text-slate-800 focus:outline-none focus:border-teal-500 shadow-2xs"
                                />
                                {errors.dateOfBirth && (
                                    <p className="text-[10px] text-rose-600 font-semibold mt-0.5">{errors.dateOfBirth.message}</p>
                                )}
                            </div>

                            <div className="space-y-1">
                                <label className="block text-xs font-semibold text-slate-700">
                                    Age (Years)
                                </label>
                                <input
                                    type="number"
                                    {...register('age')}
                                    placeholder="Age"
                                    className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded text-xs font-medium text-slate-800 focus:outline-none focus:border-teal-500 shadow-2xs placeholder:text-slate-400"
                                />
                                {errors.age && (
                                    <p className="text-[10px] text-rose-600 font-semibold mt-0.5">{errors.age.message}</p>
                                )}
                            </div>

                            <div className="space-y-1">
                                <label className="block text-xs font-semibold text-slate-700">
                                    Gender <span className="text-rose-500">*</span>
                                </label>
                                <select
                                    {...register('gender')}
                                    className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded text-xs font-medium text-slate-800 focus:outline-none focus:border-teal-500 shadow-2xs"
                                >
                                    <option value="Male">Male</option>
                                    <option value="Female">Female</option>
                                    <option value="Other">Other</option>
                                </select>
                                {errors.gender && (
                                    <p className="text-[10px] text-rose-600 font-semibold mt-0.5">{errors.gender.message}</p>
                                )}
                            </div>

                            <div className="space-y-1">
                                <label className="block text-xs font-semibold text-slate-700">
                                    Blood Group
                                </label>
                                <select
                                    {...register('bloodGroup')}
                                    className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded text-xs font-medium text-slate-800 focus:outline-none focus:border-teal-500 shadow-2xs"
                                >
                                    <option value="">Select</option>
                                    <option value="A+">A+</option>
                                    <option value="A-">A-</option>
                                    <option value="B+">B+</option>
                                    <option value="B-">B-</option>
                                    <option value="AB+">AB+</option>
                                    <option value="AB-">AB-</option>
                                    <option value="O+">O+</option>
                                    <option value="O-">O-</option>
                                </select>
                            </div>

                            <div className="space-y-1">
                                <label className="block text-xs font-semibold text-slate-700">
                                    Height (cm)
                                </label>
                                <input
                                    type="number"
                                    step="0.01"
                                    {...register('height')}
                                    placeholder="170"
                                    className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded text-xs font-medium text-slate-800 focus:outline-none focus:border-teal-500 shadow-2xs placeholder:text-slate-400"
                                />
                            </div>

                            <div className="space-y-1">
                                <label className="block text-xs font-semibold text-slate-700">
                                    Weight (kg)
                                </label>
                                <input
                                    type="number"
                                    step="0.01"
                                    {...register('weight')}
                                    placeholder="70"
                                    className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded text-xs font-medium text-slate-800 focus:outline-none focus:border-teal-500 shadow-2xs placeholder:text-slate-400"
                                />
                            </div>
                        </div>

                        {/* Patient Type, ID Proof Type & ID Proof Number in the SAME ROW */}
                        <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5 pt-1">
                            <div className="sm:col-span-4 space-y-1">
                                <label className="block text-xs font-semibold text-slate-700">
                                    Patient Type
                                </label>
                                <select
                                    {...register('patientType')}
                                    className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded text-xs font-medium text-slate-800 focus:outline-none focus:border-teal-500 shadow-2xs cursor-pointer"
                                >
                                    {PATIENT_TYPES.map((type) => (
                                        <option key={type} value={type}>
                                            {type}
                                        </option>
                                    ))}
                                </select>
                            </div>

                            <div className="sm:col-span-3 space-y-1">
                                <label className="block text-xs font-semibold text-slate-700 flex items-center justify-between">
                                    <span>ID Proof Type</span>
                                    <span className="text-[10px] text-slate-400 font-normal">Optional</span>
                                </label>
                                <select
                                    {...register('idProofType')}
                                    className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded text-xs font-medium text-slate-800 focus:outline-none focus:border-teal-500 shadow-2xs cursor-pointer"
                                >
                                    <option value="">Select ID Proof</option>
                                    <option value="Aadhaar Card">Aadhaar Card</option>
                                    <option value="PAN Card">PAN Card</option>
                                    <option value="Voter ID">Voter ID</option>
                                    <option value="Driving License">Driving License</option>
                                    <option value="Passport">Passport</option>
                                    <option value="Ration Card">Ration Card</option>
                                    <option value="Other">Other</option>
                                </select>
                            </div>

                            <div className="sm:col-span-5 space-y-1">
                                <label className="block text-xs font-semibold text-slate-700 flex items-center justify-between">
                                    <span>
                                        {selectedIdType && selectedIdType !== 'Other' ? `${selectedIdType} Number` : 'ID Proof Number'}
                                    </span>
                                    <span className="text-[10px] text-slate-400 font-normal">Optional</span>
                                </label>
                                <input
                                    type="text"
                                    {...register('idProofNumber')}
                                    maxLength={selectedIdType === 'Aadhaar Card' ? 14 : selectedIdType === 'PAN Card' ? 10 : 30}
                                    onChange={(e) => {
                                        let val = e.target.value;
                                        if (selectedIdType === 'Aadhaar Card') {
                                            const digits = val.replace(/\D/g, '').slice(0, 12);
                                            val = digits.replace(/(\d{4})(?=\d)/g, '$1 ');
                                        } else if (selectedIdType === 'PAN Card') {
                                            val = val.replace(/[^a-zA-Z0-9]/g, '').slice(0, 10).toUpperCase();
                                        }
                                        e.target.value = val;
                                        setValue('idProofNumber', val, { shouldValidate: true });
                                    }}
                                    placeholder={
                                        selectedIdType === 'Aadhaar Card'
                                            ? '12-digit Aadhaar number (e.g. 1234 5678 9012)'
                                            : selectedIdType === 'PAN Card'
                                                ? '10-character PAN (e.g. ABCDE1234F)'
                                                : selectedIdType === 'Voter ID'
                                                    ? 'Voter ID / EPIC number'
                                                    : selectedIdType === 'Driving License'
                                                        ? 'Driving License number'
                                                        : selectedIdType === 'Passport'
                                                            ? 'Passport number'
                                                            : selectedIdType === 'Ration Card'
                                                                ? 'Ration Card number'
                                                                : 'Enter ID number (optional)...'
                                    }
                                    className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded text-xs font-medium text-slate-800 focus:outline-none focus:border-teal-500 shadow-2xs placeholder:text-slate-400"
                                />
                                {errors.idProofNumber && (
                                    <p className="text-[10px] text-rose-600 font-semibold mt-0.5">{errors.idProofNumber.message}</p>
                                )}
                            </div>

                            {patientType !== 'Walk-in' && patientType !== 'Emergency' && (
                                <div className="sm:col-span-12 space-y-1 animate-in fade-in duration-200 pt-1">
                                    <label className="block text-xs font-semibold text-slate-700">
                                        {patientType === 'Referral'
                                            ? 'Referred By (Doctor / Clinic / Hospital)'
                                            : patientType === 'Corporate / Insurance'
                                                ? 'Company / Insurance / TPA Name'
                                                : patientType === 'Camp'
                                                    ? 'Camp Name / Location'
                                                    : 'Source / Referral Details'}
                                    </label>
                                    <input
                                        type="text"
                                        {...register('referredBy')}
                                        placeholder={
                                            patientType === 'Referral'
                                                ? 'Enter referring doctor or clinic name...'
                                                : 'Enter details...'
                                        }
                                        className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded text-xs font-medium text-slate-800 focus:outline-none focus:border-teal-500 shadow-2xs placeholder:text-slate-400"
                                    />
                                </div>
                            )}
                        </div>
                    </div>

                    {/* ── Section 2: Contact & Residential Address ── */}
                    <div className="bg-slate-50/70 p-3 rounded border border-slate-200/90 shadow-2xs space-y-2.5">
                        <div className="flex items-center justify-between border-b border-slate-200 pb-1.5">
                            <h3 className="text-xs font-semibold text-slate-700 uppercase tracking-wider flex items-center gap-1.5">
                                <Phone className="w-3.5 h-3.5 text-teal-600" />
                                Contact & Residential Address
                            </h3>
                        </div>

                        {/* Phone, Alternate Phone, Email */}
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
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
                                    placeholder="10-digit mobile number"
                                    className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded text-xs font-medium text-slate-800 focus:outline-none focus:border-teal-500 shadow-2xs placeholder:text-slate-400"
                                />
                                {errors.phone && (
                                    <p className="text-[10px] text-rose-600 font-semibold mt-0.5">{errors.phone.message}</p>
                                )}
                            </div>

                            <div className="space-y-1">
                                <label className="block text-xs font-semibold text-slate-700">
                                    Alternate Phone
                                </label>
                                <input
                                    type="tel"
                                    maxLength={10}
                                    {...register('alternatePhone', {
                                        onChange: (e) => {
                                            const val = e.target.value.replace(/\D/g, '').slice(0, 10);
                                            e.target.value = val;
                                            setValue('alternatePhone', val, { shouldValidate: true });
                                        }
                                    })}
                                    placeholder="Alternate phone (optional)"
                                    className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded text-xs font-medium text-slate-800 focus:outline-none focus:border-teal-500 shadow-2xs placeholder:text-slate-400"
                                />
                                {errors.alternatePhone && (
                                    <p className="text-[10px] text-rose-600 font-semibold mt-0.5">{errors.alternatePhone.message}</p>
                                )}
                            </div>

                            <div className="space-y-1">
                                <label className="block text-xs font-semibold text-slate-700">
                                    Email Address
                                </label>
                                <input
                                    type="email"
                                    {...register('email')}
                                    placeholder="name@example.com"
                                    className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded text-xs font-medium text-slate-800 focus:outline-none focus:border-teal-500 shadow-2xs placeholder:text-slate-400"
                                />
                                {errors.email && (
                                    <p className="text-[10px] text-rose-600 font-semibold mt-0.5">{errors.email.message}</p>
                                )}
                            </div>
                        </div>

                        {/* Residential Address */}
                        <div className="space-y-1">
                            <label className="block text-xs font-semibold text-slate-700">
                                Residential Address <span className="text-rose-500">*</span>
                            </label>
                            <input
                                type="text"
                                {...register('address')}
                                placeholder="House no., Building, Street, Area..."
                                className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded text-xs font-medium text-slate-800 focus:outline-none focus:border-teal-500 shadow-2xs placeholder:text-slate-400"
                            />
                            {errors.address && (
                                <p className="text-[10px] text-rose-600 font-semibold mt-0.5">{errors.address.message}</p>
                            )}
                        </div>

                        {/* Location: State, District, City, Pincode */}
                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                            <div className="space-y-1">
                                <label className="block text-xs font-semibold text-slate-700">
                                    State <span className="text-rose-500">*</span>
                                </label>
                                <select
                                    {...register('state')}
                                    className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded text-xs font-medium text-slate-800 focus:outline-none focus:border-teal-500 shadow-2xs cursor-pointer"
                                >
                                    <option value="">Select State</option>
                                    {currentState && !INDIAN_STATES.includes(currentState as any) && (
                                        <option value={currentState}>{currentState}</option>
                                    )}
                                    {INDIAN_STATES.map((state) => (
                                        <option key={state} value={state}>
                                            {state}
                                        </option>
                                    ))}
                                </select>
                                {errors.state && (
                                    <p className="text-[10px] text-rose-600 font-semibold mt-0.5">{errors.state.message}</p>
                                )}
                            </div>

                            <div className="space-y-1">
                                <label className="block text-xs font-semibold text-slate-700">
                                    District
                                </label>
                                {availableDistricts.length > 0 || !currentState ? (
                                    <select
                                        {...register('district')}
                                        disabled={!currentState}
                                        className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded text-xs font-medium text-slate-800 focus:outline-none focus:border-teal-500 shadow-2xs cursor-pointer disabled:bg-slate-100 disabled:text-slate-400 disabled:cursor-not-allowed"
                                    >
                                        <option value="">{currentState ? "Select District" : "Select State first"}</option>
                                        {currentDistrict && !availableDistricts.includes(currentDistrict as any) && (
                                            <option value={currentDistrict}>{currentDistrict}</option>
                                        )}
                                        {availableDistricts.map((district) => (
                                            <option key={district} value={district}>
                                                {district}
                                            </option>
                                        ))}
                                    </select>
                                ) : (
                                    <input
                                        type="text"
                                        {...register('district')}
                                        placeholder="Enter district"
                                        className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded text-xs font-medium text-slate-800 focus:outline-none focus:border-teal-500 shadow-2xs placeholder:text-slate-400"
                                    />
                                )}
                                {errors.district && (
                                    <p className="text-[10px] text-rose-600 font-semibold mt-0.5">{errors.district.message}</p>
                                )}
                            </div>

                            <div className="space-y-1">
                                <label className="block text-xs font-semibold text-slate-700">
                                    City <span className="text-rose-500">*</span>
                                </label>
                                <input
                                    type="text"
                                    {...register('city')}
                                    onInput={(e) => {
                                        e.currentTarget.value = e.currentTarget.value.replace(/[^a-zA-Z\s]/g, '');
                                    }}
                                    placeholder="City"
                                    className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded text-xs font-medium text-slate-800 focus:outline-none focus:border-teal-500 shadow-2xs placeholder:text-slate-400"
                                />
                                {errors.city && (
                                    <p className="text-[10px] text-rose-600 font-semibold mt-0.5">{errors.city.message}</p>
                                )}
                            </div>

                            <div className="space-y-1">
                                <label className="block text-xs font-semibold text-slate-700">
                                    Pincode
                                </label>
                                <input
                                    type="text"
                                    {...register('pincode')}
                                    maxLength={6}
                                    onInput={(e) => {
                                        e.currentTarget.value = e.currentTarget.value.replace(/\D/g, '').slice(0, 6);
                                    }}
                                    placeholder="6-digit pincode"
                                    className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded text-xs font-medium text-slate-800 focus:outline-none focus:border-teal-500 shadow-2xs placeholder:text-slate-400"
                                />
                                {errors.pincode && (
                                    <p className="text-[10px] text-rose-600 font-semibold mt-0.5">{errors.pincode.message}</p>
                                )}
                            </div>
                        </div>

                        {/* Emergency Contact Sub-section */}
                        <div className="pt-2 border-t border-slate-200 space-y-2">
                            <span className="text-[11px] font-bold text-slate-700 uppercase tracking-wider block">
                                Emergency Contact Person
                            </span>
                            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                                <div className="space-y-1">
                                    <label className="block text-xs font-semibold text-slate-700">Contact Name</label>
                                    <input
                                        type="text"
                                        {...register('emergencyContactName')}
                                        placeholder="Full name"
                                        className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded text-xs font-medium text-slate-800 focus:outline-none focus:border-teal-500 shadow-2xs placeholder:text-slate-400"
                                    />
                                </div>
                                <div className="space-y-1">
                                    <label className="block text-xs font-semibold text-slate-700">Contact Phone</label>
                                    <input
                                        type="tel"
                                        maxLength={10}
                                        {...register('emergencyContactPhone', {
                                            onChange: (e) => {
                                                const val = e.target.value.replace(/\D/g, '').slice(0, 10);
                                                e.target.value = val;
                                                setValue('emergencyContactPhone', val, { shouldValidate: true });
                                            }
                                        })}
                                        placeholder="10-digit number"
                                        className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded text-xs font-medium text-slate-800 focus:outline-none focus:border-teal-500 shadow-2xs placeholder:text-slate-400"
                                    />
                                </div>
                                <div className="space-y-1">
                                    <label className="block text-xs font-semibold text-slate-700">Relationship</label>
                                    <select
                                        {...register('emergencyContactRelation')}
                                        className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded text-xs font-medium text-slate-800 focus:outline-none focus:border-teal-500 shadow-2xs"
                                    >
                                        <option value="">Select Relationship</option>
                                        <option value="Father">Father</option>
                                        <option value="Mother">Mother</option>
                                        <option value="Husband">Husband</option>
                                        <option value="Wife">Wife</option>
                                        <option value="Son">Son</option>
                                        <option value="Daughter">Daughter</option>
                                        <option value="Brother">Brother</option>
                                        <option value="Sister">Sister</option>
                                        <option value="Relative">Relative</option>
                                        <option value="Friend">Friend</option>
                                        <option value="Guardian">Guardian</option>
                                        <option value="Other">Other</option>
                                    </select>
                                </div>
                            </div>
                        </div>
                    </div>

                    {/* ── Section 3: Registration Fee (New Patients Only) ── */}
                    {!patientId && (
                        <div className="bg-slate-50/70 p-3 rounded border border-slate-200/90 shadow-2xs space-y-2">
                            <div className="flex items-center justify-between">
                                <h3 className="text-xs font-semibold text-slate-700 uppercase tracking-wider flex items-center gap-1.5">
                                    <IndianRupee className="w-3.5 h-3.5 text-teal-600" />
                                    One-Time Registration Fee
                                </h3>
                                {regFeeEnabled ? (
                                    <span className="px-2.5 py-0.5 text-[11px] font-bold border rounded uppercase tracking-wider flex items-center gap-1.5 bg-emerald-100 text-emerald-800 border-emerald-300">
                                        <span className="w-1.5 h-1.5 rounded-full bg-emerald-600" />
                                        <span>Fee Active ({formatCurrency(hospitalRegFee)})</span>
                                    </span>
                                ) : (
                                    <span className="px-2.5 py-0.5 text-[11px] font-bold border rounded uppercase tracking-wider flex items-center gap-1.5 bg-slate-100 text-slate-700 border-slate-300">
                                        <span className="w-1.5 h-1.5 rounded-full bg-slate-400" />
                                        <span>Fee Waived (₹0 Free)</span>
                                    </span>
                                )}
                            </div>
                            <p className="text-slate-500 text-[11px]">
                                Configured in Hospital Settings. This creates an initial payment request sent directly to the cashier station upon registration.
                            </p>
                        </div>
                    )}

                    {/* ── Action Buttons Bar ── */}
                    <div className="flex items-center gap-2.5 pt-2">
                        <button
                            type="submit"
                            disabled={isSubmitting}
                            className="px-6 py-2 bg-[#ea580c] hover:bg-[#c2410c] text-white text-xs font-semibold rounded shadow-xs disabled:opacity-40 disabled:cursor-not-allowed transition-colors cursor-pointer flex items-center justify-center gap-2"
                        >
                            <span>
                                {isSubmitting
                                    ? 'Saving...'
                                    : patientId
                                        ? 'Update Patient Record'
                                        : 'Register Patient & Send To Cashier'}
                            </span>
                        </button>
                        <button
                            type="button"
                            onClick={() => {
                                if (onCancel) onCancel();
                                else router.push(returnUrl);
                            }}
                            className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold rounded border border-slate-300 shadow-2xs transition-colors cursor-pointer"
                        >
                            Cancel
                        </button>
                    </div>
                </form>
            </div>
        </div>
    );
}
