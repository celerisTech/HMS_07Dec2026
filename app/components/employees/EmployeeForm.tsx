'use client';

import { useState, useEffect, useRef } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useRouter } from 'next/navigation';
import { ArrowLeft, User, Stethoscope, MapPin, Briefcase, Clock, Eye, EyeOff } from 'lucide-react';
import { toast } from 'sonner';
import { EmployeeType, EmploymentStatus } from 'prisma-client-custom';
import { employeeSchema, EmployeeFormData } from '@/lib/validations/employee';
import { ALL_ROLE_OPTIONS, ROLE_GROUPS } from '@/lib/permissions';
import { formatCurrency } from '@/lib/utils/format';
import DoctorAvailabilityForm, { DoctorAvailabilityFormRef } from './DoctorAvailabilityForm';

interface EmployeeFormProps {
    employeeId?: string;
    initialData?: any;
    initialStep?: number;
    onSuccess?: () => void;
    onCancel?: () => void;
}

const employmentStatuses: Array<{ value: EmploymentStatus; label: string }> = [
    { value: 'ACTIVE', label: 'Active' },
    { value: 'INACTIVE', label: 'Inactive' },
    { value: 'ON_LEAVE', label: 'On Leave' },
    { value: 'TERMINATED', label: 'Terminated' },
];

export default function EmployeeForm({ employeeId, initialData, onSuccess, onCancel }: EmployeeFormProps) {
    const router = useRouter();
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [loading, setLoading] = useState(!!employeeId);
    const [availability, setAvailability] = useState<any[]>([]);
    const [roleGroups, setRoleGroups] = useState(ROLE_GROUPS);
    const [showPassword, setShowPassword] = useState(false);
    const [uploading, setUploading] = useState(false);
    const availabilityFormRef = useRef<DoctorAvailabilityFormRef>(null);

    useEffect(() => {
        fetch('/api/roles')
            .then(res => res.json())
            .then(data => {
                if (data.success && data.roleGroups) {
                    setRoleGroups(data.roleGroups);
                }
            })
            .catch(() => {});
    }, []);

    const form = useForm<EmployeeFormData>({
        resolver: zodResolver(employeeSchema),
        mode: 'onChange',
        defaultValues: {
            employeeCode: '',
            firstName: '',
            lastName: '',
            employeeType: 'DOCTOR',
            gender: 'Male',
            employmentStatus: 'ACTIVE',
            dateOfJoining: new Date().toISOString().split('T')[0],
            password: 'hms123',
            phone: '',
            email: '',
            address: '',
            city: '',
            state: 'Tamil Nadu',
            pincode: '',
            specialization: '',
            qualification: '',
            licenseNumber: '',
            consultationFee: 500,
            salary: '',
            photoUrl: '',
        },
    });

    const {
        register,
        handleSubmit,
        setValue,
        watch,
        formState: { errors },
    } = form;

    const selectedEmployeeType = watch('employeeType');
    const photoUrl = watch('photoUrl');
    const [preview, setPreview] = useState<string | null>(photoUrl || null);

    useEffect(() => {
        setPreview(photoUrl || null);
    }, [photoUrl]);

    // Pre-fill form when editing
    useEffect(() => {
        if (employeeId && !initialData) {
            fetchEmployee();
        } else if (initialData) {
            Object.keys(initialData).forEach((key) => {
                if (key === 'dateOfBirth' || key === 'dateOfJoining' || key === 'dateOfLeaving') {
                    if (initialData[key]) {
                        const date = new Date(initialData[key]);
                        setValue(key as any, date.toISOString().split('T')[0]);
                    }
                } else if (key === 'salary') {
                    setValue('salary' as any, initialData[key]?.toString() || '');
                } else if (key !== 'availability' && key !== 'id' && key !== 'createdAt' && key !== 'updatedAt') {
                    setValue(key as any, initialData[key] || '');
                }
            });
            if (initialData.availability) {
                setAvailability(initialData.availability);
            }
            if (initialData.password) {
                setValue('password' as any, initialData.password);
            }
            if (initialData.photoUrl) {
                setPreview(initialData.photoUrl);
            }
            setLoading(false);
        }
    }, [employeeId, initialData, setValue]);

    const fetchEmployee = async () => {
        try {
            setLoading(true);
            const response = await fetch(`/api/employees/${employeeId}`);
            const result = await response.json();

            if (result.success) {
                const employee = result.data;
                Object.keys(employee).forEach((key) => {
                    if (key === 'dateOfBirth' || key === 'dateOfJoining' || key === 'dateOfLeaving') {
                        if (employee[key]) {
                            const date = new Date(employee[key]);
                            setValue(key as any, date.toISOString().split('T')[0]);
                        }
                    } else if (key === 'salary') {
                        setValue('salary' as any, employee[key]?.toString() || '');
                    } else if (key !== 'availability' && key !== 'id' && key !== 'createdAt' && key !== 'updatedAt') {
                        setValue(key as any, employee[key] || '');
                    }
                });
                if (employee.password) {
                    setValue('password' as any, employee.password);
                }
                if (employee.availability) {
                    setAvailability(employee.availability);
                }
                if (employee.photoUrl) {
                    setPreview(employee.photoUrl);
                }
            } else {
                toast.error(result.error || 'Failed to load employee profile');
                if (onCancel) onCancel(); else router.push('/employees');
            }
        } catch (error) {
            console.error('Error fetching employee:', error);
            toast.error('Failed to load employee profile');
            if (onCancel) onCancel(); else router.push('/employees');
        } finally {
            setLoading(false);
        }
    };

    const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files && e.target.files[0];
        if (!file) return;

        const maxSize = 2.5 * 1024 * 1024;
        if (file.size > maxSize) {
            toast.error('Please choose an image smaller than 2.5MB');
            return;
        }

        const reader = new FileReader();
        reader.onload = async () => {
            const result = reader.result as string;
            try {
                setUploading(true);
                const res = await fetch('/api/employees/upload', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ fileName: file.name, data: result }),
                });

                if (!res.ok) {
                    const err = await res.json().catch(() => ({ error: 'Upload failed' }));
                    toast.error(err.error || 'Failed to upload image');
                    return;
                }

                const body = await res.json();
                if (body.success && body.url) {
                    setValue('photoUrl' as any, body.url);
                    setPreview(body.url);
                    toast.success('Photo uploaded successfully');
                } else {
                    toast.error(body.error || 'Failed to upload image');
                }
            } catch (error) {
                console.error('Upload error:', error);
                toast.error('Failed to upload image');
            } finally {
                setUploading(false);
            }
        };
        reader.readAsDataURL(file);
    };

    const onSubmit = async (data: EmployeeFormData) => {
        setIsSubmitting(true);
        try {
            let availabilityData: any[] = [];
            if (data.employeeType === 'DOCTOR') {
                if (availabilityFormRef.current) {
                    availabilityData = availabilityFormRef.current.getAvailability();
                } else {
                    availabilityData = availability;
                }
                setAvailability(availabilityData);
            }

            const url = employeeId ? `/api/employees/${employeeId}` : '/api/employees';
            const method = employeeId ? 'PUT' : 'POST';

            const response = await fetch(url, {
                method,
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    ...data,
                    availability: availabilityData,
                }),
            });

            if (!response.ok) {
                const errorData = await response.json().catch(() => ({ error: 'Failed to save employee' }));
                toast.error(errorData.error || 'Failed to save employee');
                return;
            }

            const result = await response.json();

            if (result.success) {
                const empId = employeeId || result.data?.id;
                if (employeeId && data.employeeType === 'DOCTOR' && availabilityData.length > 0) {
                    await saveAvailability(empId, availabilityData);
                } else {
                    toast.success(employeeId ? 'Employee profile updated successfully!' : 'Employee registered successfully!');
                    if (onSuccess) onSuccess(); else router.push('/employees');
                }
            } else {
                toast.error(result.error || 'Failed to save employee profile');
            }
        } catch (error: any) {
            console.error('Error saving employee:', error);
            toast.error(error.message || 'An error occurred while saving employee');
        } finally {
            setIsSubmitting(false);
        }
    };

    const saveAvailability = async (empId: string, availabilityData: any[]) => {
        try {
            const availResponse = await fetch(`/api/doctors/${empId}/availability`, {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ availability: availabilityData }),
            });
            if (availResponse.ok) {
                toast.success('Employee profile and OPD availability schedule saved successfully!');
            } else {
                toast.warning('Employee profile saved, but OPD schedule could not be updated.');
            }
            if (onSuccess) onSuccess(); else router.push('/employees');
        } catch {
            toast.success('Employee profile saved successfully!');
            if (onSuccess) onSuccess(); else router.push('/employees');
        }
    };

    const onError = (fieldErrors: any) => {
        const firstErrKey = Object.keys(fieldErrors)[0];
        if (firstErrKey && fieldErrors[firstErrKey]?.message) {
            toast.error(fieldErrors[firstErrKey].message);
        } else {
            toast.error('Please fill in all required fields correctly (marked with *)');
        }
    };

    if (loading) {
        return (
            <div className="flex justify-center items-center py-16">
                <div className="flex items-center gap-2 text-xs font-bold text-slate-500 uppercase tracking-wider">
                    <div className="w-4 h-4 border-2 border-teal-600 border-t-transparent rounded-full animate-spin" />
                    <span>Loading employee profile...</span>
                </div>
            </div>
        );
    }

    return (
        <div className="w-full space-y-2">
            {/* Toolbar strip matching Manage OP & Patient Registration */}
            <div className="bg-white border border-slate-300 rounded p-2 flex flex-wrap items-center justify-between gap-2 shadow-2xs shrink-0">
                <div className="flex items-center gap-2">
                    <span className="text-xs font-semibold text-slate-700">
                        {employeeId
                            ? 'Update employee profile, professional credentials, and employment terms'
                            : 'Complete intake details to register a new employee into the hospital directory'}
                    </span>
                </div>

                <div className="flex items-center gap-2">
                    <button
                        type="button"
                        onClick={() => {
                            if (onCancel) onCancel();
                            else router.push('/employees');
                        }}
                        className="px-3.5 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold rounded border border-slate-300 shadow-2xs transition-colors flex items-center gap-1.5 cursor-pointer"
                    >
                        <ArrowLeft size={13} />
                        <span>Staff Directory</span>
                    </button>
                </div>
            </div>

            {/* Main Form Container matching Patient Registration */}
            <div className="bg-white border border-slate-300 rounded p-4 shadow-2xs">
                <form onSubmit={handleSubmit(onSubmit, onError)} className="space-y-3">
                    {/* ── Section 1: Personal Identity & Staff Role ── */}
                    <div className="bg-slate-50/70 p-3 rounded border border-slate-200/90 shadow-2xs space-y-2.5">
                        <div className="flex items-center justify-between border-b border-slate-200 pb-1.5">
                            <h3 className="text-xs font-semibold text-slate-700 uppercase tracking-wider flex items-center gap-1.5">
                                <User className="w-3.5 h-3.5 text-teal-600" />
                                Personal Identity & Staff Role
                            </h3>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
                            {/* Employee Code */}
                            <div className="sm:col-span-3 space-y-1">
                                <label className="block text-xs font-semibold text-slate-700">
                                    Employee Code
                                </label>
                                <input
                                    type="text"
                                    {...register('employeeCode')}
                                    placeholder="e.g. EMP-1001"
                                    className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded text-xs font-medium text-slate-800 focus:outline-none focus:border-teal-500 shadow-2xs placeholder:text-slate-400"
                                />
                                {errors.employeeCode && (
                                    <p className="text-[10px] text-rose-600 font-semibold mt-0.5">{errors.employeeCode.message}</p>
                                )}
                            </div>

                            {/* Employee Role */}
                            <div className="sm:col-span-5 space-y-1">
                                <label className="block text-xs font-semibold text-slate-700">
                                    Employee Role <span className="text-rose-500">*</span>
                                </label>
                                <select
                                    {...register('employeeType')}
                                    className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded text-xs font-medium text-slate-800 focus:outline-none focus:border-teal-500 shadow-2xs"
                                >
                                    {roleGroups.map((group) => (
                                        <optgroup key={group.category} label={group.category}>
                                            {group.options.map((opt) => (
                                                <option key={opt.value} value={opt.value}>
                                                    {opt.label}
                                                </option>
                                            ))}
                                        </optgroup>
                                    ))}
                                </select>
                                {errors.employeeType && (
                                    <p className="text-[10px] text-rose-600 font-semibold mt-0.5">{errors.employeeType.message}</p>
                                )}
                            </div>

                            {/* Mobile Number */}
                            <div className="sm:col-span-4 space-y-1">
                                <label className="block text-xs font-semibold text-slate-700">
                                    Mobile Number <span className="text-rose-500">*</span>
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
                                    className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded text-xs font-medium text-slate-800 focus:outline-none focus:border-teal-500 shadow-2xs placeholder:text-slate-400 font-mono"
                                />
                                {errors.phone && (
                                    <p className="text-[10px] text-rose-600 font-semibold mt-0.5">{errors.phone.message}</p>
                                )}
                            </div>

                            {/* First Name */}
                            <div className="sm:col-span-4 space-y-1">
                                <label className="block text-xs font-semibold text-slate-700">
                                    First Name <span className="text-rose-500">*</span>
                                </label>
                                <input
                                    type="text"
                                    {...register('firstName')}
                                    onInput={(e) => {
                                        e.currentTarget.value = e.currentTarget.value.replace(/[^a-zA-Z\s-]/g, '');
                                    }}
                                    placeholder="First name"
                                    className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded text-xs font-medium text-slate-800 focus:outline-none focus:border-teal-500 shadow-2xs placeholder:text-slate-400"
                                />
                                {errors.firstName && (
                                    <p className="text-[10px] text-rose-600 font-semibold mt-0.5">{errors.firstName.message}</p>
                                )}
                            </div>

                            {/* Last Name */}
                            <div className="sm:col-span-4 space-y-1">
                                <label className="block text-xs font-semibold text-slate-700">
                                    Last Name <span className="text-rose-500">*</span>
                                </label>
                                <input
                                    type="text"
                                    {...register('lastName')}
                                    onInput={(e) => {
                                        e.currentTarget.value = e.currentTarget.value.replace(/[^a-zA-Z\s-]/g, '');
                                    }}
                                    placeholder="Last name"
                                    className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded text-xs font-medium text-slate-800 focus:outline-none focus:border-teal-500 shadow-2xs placeholder:text-slate-400"
                                />
                                {errors.lastName && (
                                    <p className="text-[10px] text-rose-600 font-semibold mt-0.5">{errors.lastName.message}</p>
                                )}
                            </div>

                            {/* Gender */}
                            <div className="sm:col-span-4 space-y-1">
                                <label className="block text-xs font-semibold text-slate-700">
                                    Gender
                                </label>
                                <select
                                    {...register('gender')}
                                    className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded text-xs font-medium text-slate-800 focus:outline-none focus:border-teal-500 shadow-2xs"
                                >
                                    <option value="Male">Male</option>
                                    <option value="Female">Female</option>
                                    <option value="Other">Other</option>
                                </select>
                            </div>

                            {/* Date of Birth */}
                            <div className="sm:col-span-4 space-y-1">
                                <label className="block text-xs font-semibold text-slate-700">
                                    Date of Birth
                                </label>
                                <input
                                    type="date"
                                    {...register('dateOfBirth')}
                                    max={new Date().toISOString().split('T')[0]}
                                    className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded text-xs font-medium text-slate-800 focus:outline-none focus:border-teal-500 shadow-2xs"
                                />
                                {errors.dateOfBirth && (
                                    <p className="text-[10px] text-rose-600 font-semibold mt-0.5">{errors.dateOfBirth.message}</p>
                                )}
                            </div>

                            {/* Login Password */}
                            <div className="sm:col-span-4 space-y-1">
                                <label className="block text-xs font-semibold text-slate-700">
                                    Login Password <span className="text-rose-500">*</span>
                                </label>
                                <div className="relative">
                                    <input
                                        type={showPassword ? 'text' : 'password'}
                                        {...register('password')}
                                        placeholder="••••••••"
                                        className="w-full pl-2.5 pr-8 py-1.5 bg-white border border-slate-300 rounded text-xs font-medium text-slate-800 focus:outline-none focus:border-teal-500 shadow-2xs placeholder:text-slate-400 font-mono"
                                    />
                                    <button
                                        type="button"
                                        onClick={() => setShowPassword(!showPassword)}
                                        className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
                                    >
                                        {showPassword ? <EyeOff size={14} /> : <Eye size={14} />}
                                    </button>
                                </div>
                                {errors.password && (
                                    <p className="text-[10px] text-rose-600 font-semibold mt-0.5">{(errors.password as any).message}</p>
                                )}
                            </div>

                            {/* Staff Photograph */}
                            <div className="sm:col-span-4 space-y-1">
                                <label className="block text-xs font-semibold text-slate-700">Staff Photograph</label>
                                <div className="flex items-center gap-2">
                                    <div className="w-9 h-9 bg-slate-100 border border-slate-300 rounded overflow-hidden flex items-center justify-center shrink-0 shadow-2xs">
                                        {preview ? (
                                            // eslint-disable-next-line @next/next/no-img-element
                                            <img src={preview} alt="Preview" className="w-full h-full object-cover" />
                                        ) : (
                                            <span className="text-slate-400 text-[9px] font-bold uppercase">Photo</span>
                                        )}
                                    </div>
                                    <div className="flex-1 min-w-0">
                                        <input
                                            type="file"
                                            accept="image/*"
                                            onChange={handleFileChange}
                                            className="text-xs text-slate-600 file:mr-2 file:py-1 file:px-2.5 file:rounded file:border file:border-slate-300 file:text-[11px] file:font-semibold file:bg-slate-50 file:text-slate-700 hover:file:bg-slate-100 cursor-pointer w-full"
                                        />
                                        {uploading && <p className="text-[10px] text-teal-600 font-bold mt-0.5">Uploading...</p>}
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>

                    {/* ── Section 2: Professional Credentials & Practice ── */}
                    <div className="bg-slate-50/70 p-3 rounded border border-slate-200/90 shadow-2xs space-y-2.5">
                        <div className="flex items-center justify-between border-b border-slate-200 pb-1.5">
                            <h3 className="text-xs font-semibold text-slate-700 uppercase tracking-wider flex items-center gap-1.5">
                                <Stethoscope className="w-3.5 h-3.5 text-teal-600" />
                                Professional Credentials & Medical Practice
                            </h3>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
                            {selectedEmployeeType === 'DOCTOR' && (
                                <div className="sm:col-span-4 space-y-1">
                                    <label className="block text-xs font-semibold text-slate-700">
                                        Specialization <span className="text-rose-500">*</span>
                                    </label>
                                    <input
                                        type="text"
                                        {...register('specialization')}
                                        placeholder="e.g. Cardiology, Pediatrics"
                                        className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded text-xs font-medium text-slate-800 focus:outline-none focus:border-teal-500 shadow-2xs placeholder:text-slate-400"
                                    />
                                    {errors.specialization && (
                                        <p className="text-[10px] text-rose-600 font-semibold mt-0.5">{errors.specialization.message}</p>
                                    )}
                                </div>
                            )}

                            {selectedEmployeeType === 'DOCTOR' && (
                                <div className="sm:col-span-2 space-y-1">
                                    <label className="block text-xs font-semibold text-slate-700">
                                        Consultation Fee ({formatCurrency(0).charAt(0)})
                                    </label>
                                    <input
                                        type="number"
                                        {...register('consultationFee', { valueAsNumber: true })}
                                        placeholder="500"
                                        className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded text-xs font-medium text-slate-800 focus:outline-none focus:border-teal-500 shadow-2xs font-mono"
                                    />
                                    {errors.consultationFee && (
                                        <p className="text-[10px] text-rose-600 font-semibold mt-0.5">{errors.consultationFee.message}</p>
                                    )}
                                </div>
                            )}

                            <div className={`${selectedEmployeeType === 'DOCTOR' ? 'sm:col-span-3' : 'sm:col-span-6'} space-y-1`}>
                                <label className="block text-xs font-semibold text-slate-700">
                                    Qualification
                                </label>
                                <input
                                    type="text"
                                    {...register('qualification')}
                                    placeholder="e.g. MBBS, MD, B.Sc Nursing"
                                    className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded text-xs font-medium text-slate-800 focus:outline-none focus:border-teal-500 shadow-2xs placeholder:text-slate-400"
                                />
                            </div>

                            <div className={`${selectedEmployeeType === 'DOCTOR' ? 'sm:col-span-3' : 'sm:col-span-6'} space-y-1`}>
                                <label className="block text-xs font-semibold text-slate-700">
                                    Registration / License Number {(selectedEmployeeType === 'DOCTOR' || selectedEmployeeType === 'NURSE') && <span className="text-rose-500">*</span>}
                                </label>
                                <input
                                    type="text"
                                    {...register('licenseNumber')}
                                    placeholder="State Medical Council No."
                                    className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded text-xs font-medium text-slate-800 focus:outline-none focus:border-teal-500 shadow-2xs placeholder:text-slate-400 font-mono"
                                />
                                {errors.licenseNumber && (
                                    <p className="text-[10px] text-rose-600 font-semibold mt-0.5">{errors.licenseNumber.message}</p>
                                )}
                            </div>
                        </div>
                    </div>

                    {/* ── Section 3: Contact & Residential Address ── */}
                    <div className="bg-slate-50/70 p-3 rounded border border-slate-200/90 shadow-2xs space-y-2.5">
                        <div className="flex items-center justify-between border-b border-slate-200 pb-1.5">
                            <h3 className="text-xs font-semibold text-slate-700 uppercase tracking-wider flex items-center gap-1.5">
                                <MapPin className="w-3.5 h-3.5 text-teal-600" />
                                Contact & Residential Address
                            </h3>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
                            {/* Email Address */}
                            <div className="sm:col-span-4 space-y-1">
                                <label className="block text-xs font-semibold text-slate-700">
                                    Email Address
                                </label>
                                <input
                                    type="email"
                                    {...register('email')}
                                    placeholder="name@hospital.com"
                                    className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded text-xs font-medium text-slate-800 focus:outline-none focus:border-teal-500 shadow-2xs placeholder:text-slate-400"
                                />
                                {errors.email && (
                                    <p className="text-[10px] text-rose-600 font-semibold mt-0.5">{errors.email.message}</p>
                                )}
                            </div>

                            {/* Residential Address */}
                            <div className="sm:col-span-8 space-y-1">
                                <label className="block text-xs font-semibold text-slate-700">
                                    Residential Address
                                </label>
                                <input
                                    type="text"
                                    {...register('address')}
                                    placeholder="Door no., street, area..."
                                    className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded text-xs font-medium text-slate-800 focus:outline-none focus:border-teal-500 shadow-2xs placeholder:text-slate-400"
                                />
                            </div>

                            {/* City */}
                            <div className="sm:col-span-4 space-y-1">
                                <label className="block text-xs font-semibold text-slate-700">
                                    City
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
                                    <p className="text-[10px] text-rose-600 font-semibold mt-0.5">{(errors.city as any).message}</p>
                                )}
                            </div>

                            {/* State */}
                            <div className="sm:col-span-4 space-y-1">
                                <label className="block text-xs font-semibold text-slate-700">
                                    State
                                </label>
                                <input
                                    type="text"
                                    {...register('state')}
                                    onInput={(e) => {
                                        e.currentTarget.value = e.currentTarget.value.replace(/[^a-zA-Z\s]/g, '');
                                    }}
                                    placeholder="State"
                                    className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded text-xs font-medium text-slate-800 focus:outline-none focus:border-teal-500 shadow-2xs placeholder:text-slate-400"
                                />
                                {errors.state && (
                                    <p className="text-[10px] text-rose-600 font-semibold mt-0.5">{(errors.state as any).message}</p>
                                )}
                            </div>

                            {/* Pincode */}
                            <div className="sm:col-span-4 space-y-1">
                                <label className="block text-xs font-semibold text-slate-700">
                                    Pincode
                                </label>
                                <input
                                    type="text"
                                    maxLength={6}
                                    {...register('pincode')}
                                    onInput={(e) => {
                                        e.currentTarget.value = e.currentTarget.value.replace(/\D/g, '').slice(0, 6);
                                    }}
                                    placeholder="6-digit pincode"
                                    className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded text-xs font-medium text-slate-800 focus:outline-none focus:border-teal-500 shadow-2xs placeholder:text-slate-400 font-mono"
                                />
                                {errors.pincode && (
                                    <p className="text-[10px] text-rose-600 font-semibold mt-0.5">{(errors.pincode as any).message}</p>
                                )}
                            </div>
                        </div>
                    </div>

                    {/* ── Section 4: Employment Terms & Status ── */}
                    <div className="bg-slate-50/70 p-3 rounded border border-slate-200/90 shadow-2xs space-y-2.5">
                        <div className="flex items-center justify-between border-b border-slate-200 pb-1.5">
                            <h3 className="text-xs font-semibold text-slate-700 uppercase tracking-wider flex items-center gap-1.5">
                                <Briefcase className="w-3.5 h-3.5 text-teal-600" />
                                Employment Terms & Status
                            </h3>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
                            {/* Date of Joining */}
                            <div className="sm:col-span-3 space-y-1">
                                <label className="block text-xs font-semibold text-slate-700">
                                    Date of Joining <span className="text-rose-500">*</span>
                                </label>
                                <input
                                    type="date"
                                    {...register('dateOfJoining')}
                                    className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded text-xs font-medium text-slate-800 focus:outline-none focus:border-teal-500 shadow-2xs"
                                />
                                {errors.dateOfJoining && (
                                    <p className="text-[10px] text-rose-600 font-semibold mt-0.5">{errors.dateOfJoining.message}</p>
                                )}
                            </div>

                            {/* Date of Leaving */}
                            <div className="sm:col-span-3 space-y-1">
                                <label className="block text-xs font-semibold text-slate-700">
                                    Date of Leaving
                                </label>
                                <input
                                    type="date"
                                    {...register('dateOfLeaving')}
                                    className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded text-xs font-medium text-slate-800 focus:outline-none focus:border-teal-500 shadow-2xs"
                                />
                            </div>

                            {/* Employment Status */}
                            <div className="sm:col-span-3 space-y-1">
                                <label className="block text-xs font-semibold text-slate-700">
                                    Employment Status
                                </label>
                                <select
                                    {...register('employmentStatus')}
                                    className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded text-xs font-medium text-slate-800 focus:outline-none focus:border-teal-500 shadow-2xs"
                                >
                                    {employmentStatuses.map((status) => (
                                        <option key={status.value} value={status.value}>
                                            {status.label}
                                        </option>
                                    ))}
                                </select>
                            </div>

                            {/* Monthly Gross Salary */}
                            <div className="sm:col-span-3 space-y-1">
                                <label className="block text-xs font-semibold text-slate-700">
                                    Gross Salary ({formatCurrency(0).charAt(0)})
                                </label>
                                <input
                                    type="number"
                                    step="0.01"
                                    {...register('salary')}
                                    placeholder="e.g. 25000"
                                    className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded text-xs font-medium text-slate-800 focus:outline-none focus:border-teal-500 shadow-2xs placeholder:text-slate-400 font-mono"
                                />
                            </div>
                        </div>
                    </div>

                    {/* ── Section 5: Doctor OPD Availability Schedule ── */}
                    {selectedEmployeeType === 'DOCTOR' && (
                        <div className="bg-slate-50/70 p-3 rounded border border-slate-200/90 shadow-2xs space-y-2.5">
                            <div className="flex items-center justify-between border-b border-slate-200 pb-1.5">
                                <h3 className="text-xs font-semibold text-slate-700 uppercase tracking-wider flex items-center gap-1.5">
                                    <Clock className="w-3.5 h-3.5 text-teal-600" />
                                    Weekly OPD Availability Schedule
                                </h3>
                            </div>
                            <p className="text-slate-500 text-[11px]">
                                Configure working days and appointment consultation hours for this doctor.
                            </p>
                            <DoctorAvailabilityForm
                                key={`availability-${employeeId || 'new'}-${availability.length}`}
                                ref={availabilityFormRef}
                                doctorId={employeeId}
                                initialAvailability={availability}
                                readOnly={false}
                            />
                        </div>
                    )}

                    {/* ── Action Buttons Bar matching Patient Registration ── */}
                    <div className="flex items-center gap-2.5 pt-2">
                        <button
                            type="submit"
                            disabled={isSubmitting}
                            className="px-6 py-2 bg-[#ea580c] hover:bg-[#c2410c] text-white text-xs font-semibold rounded shadow-xs disabled:opacity-40 disabled:cursor-not-allowed transition-colors cursor-pointer flex items-center justify-center gap-2"
                        >
                            <span>
                                {isSubmitting
                                    ? 'Saving Employee...'
                                    : employeeId
                                        ? 'Update Employee Record'
                                        : 'Register Employee'}
                            </span>
                        </button>
                        <button
                            type="button"
                            onClick={() => {
                                if (onCancel) onCancel();
                                else router.push('/employees');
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
