'use client';

import { UseFormReturn } from 'react-hook-form';
import { EmployeeFormData } from '@/lib/validations/employee';
import { EmployeeType } from 'prisma-client-custom';
import { useEffect, useState } from 'react';
import { toast } from 'sonner';
import { Eye, EyeOff } from 'lucide-react';
import { ROLE_GROUPS } from '@/lib/permissions';

interface BasicInfoStepProps {
    form: UseFormReturn<EmployeeFormData>;
    employeeTypes?: Array<{ value: EmployeeType; label: string }>;
}

export default function BasicInfoStep({ form, employeeTypes }: BasicInfoStepProps) {
    const labDepartments = [
        { value: 'LAB_BLOOD_TEST', label: 'Lab: Blood Test' },
        { value: 'LAB_CT_SCAN', label: 'Lab: CT Scan' },
        { value: 'LAB_MRI', label: 'Lab: MRI' },
        { value: 'LAB_ULTRASOUND', label: 'Lab: Ultrasound' },
        { value: 'LAB_URINE_TEST', label: 'Lab: Urine Test' },
        { value: 'LAB_XRAY', label: 'Lab: X-Ray' },
    ];

    const [roleGroups, setRoleGroups] = useState(ROLE_GROUPS);
    const [showPassword, setShowPassword] = useState(false);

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

    const {
        register,
        formState: { errors },
        setValue,
        watch,
    } = form;

    const photoUrl = watch('photoUrl');
    const [preview, setPreview] = useState<string | null>(photoUrl || null);
    const [uploading, setUploading] = useState(false);

    useEffect(() => {
        setPreview(photoUrl || null);
    }, [photoUrl]);

    const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files && e.target.files[0];
        if (!file) return;

        // Very small client-side size guard (2.5MB)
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

    return (
        <div className="space-y-4">
            <h3 className="text-[#b45309] font-bold text-xs uppercase tracking-wider pb-1.5 border-b border-slate-200">
                Basic Staff Profile
            </h3>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                <div className="space-y-1">
                    <label className="block text-[11px] font-bold text-slate-600 uppercase tracking-wider">
                        Employee Code
                    </label>
                    <input
                        type="text"
                        {...register('employeeCode')}
                        className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded text-slate-800 text-xs font-medium focus:outline-teal-600 focus:border-teal-500 shadow-2xs placeholder:text-slate-400"
                        placeholder="e.g. EMP-1001"
                    />
                    {errors.employeeCode && (
                        <p className="text-[10px] text-rose-600 font-bold mt-0.5">{errors.employeeCode.message}</p>
                    )}
                </div>

                <div className="space-y-1">
                    <label className="block text-[11px] font-bold text-slate-600 uppercase tracking-wider">
                        Employee Role <span className="text-rose-500">*</span>
                    </label>
                    <select
                        {...register('employeeType')}
                        onChange={(e) => {
                            const val = e.target.value as any;
                            setValue('employeeType', val);
                        }}
                        className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded text-slate-800 text-xs font-medium focus:outline-teal-600 focus:border-teal-500 shadow-2xs"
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
                        <p className="text-[10px] text-rose-600 font-bold mt-0.5">{errors.employeeType.message}</p>
                    )}
                </div>

                <div className="space-y-1">
                    <label className="block text-[11px] font-bold text-slate-600 uppercase tracking-wider">
                        First Name <span className="text-rose-500">*</span>
                    </label>
                    <input
                        type="text"
                        {...register('firstName')}
                        onInput={(e) => {
                            e.currentTarget.value = e.currentTarget.value.replace(/[^a-zA-Z\s-]/g, '');
                        }}
                        className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded text-slate-800 text-xs font-medium focus:outline-teal-600 focus:border-teal-500 shadow-2xs placeholder:text-slate-400"
                        placeholder="First name"
                    />
                    {errors.firstName && (
                        <p className="text-[10px] text-rose-600 font-bold mt-0.5">{errors.firstName.message}</p>
                    )}
                </div>

                <div className="space-y-1">
                    <label className="block text-[11px] font-bold text-slate-600 uppercase tracking-wider">
                        Last Name <span className="text-rose-500">*</span>
                    </label>
                    <input
                        type="text"
                        {...register('lastName')}
                        onInput={(e) => {
                            e.currentTarget.value = e.currentTarget.value.replace(/[^a-zA-Z\s-]/g, '');
                        }}
                        className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded text-slate-800 text-xs font-medium focus:outline-teal-600 focus:border-teal-500 shadow-2xs placeholder:text-slate-400"
                        placeholder="Last name"
                    />
                    {errors.lastName && (
                        <p className="text-[10px] text-rose-600 font-bold mt-0.5">{errors.lastName.message}</p>
                    )}
                </div>

                <div className="space-y-1">
                    <label className="block text-[11px] font-bold text-slate-600 uppercase tracking-wider">
                        Date of Birth
                    </label>
                    <input
                        type="date"
                        {...register('dateOfBirth')}
                        max={new Date().toISOString().split('T')[0]}
                        className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded text-slate-800 text-xs font-medium focus:outline-teal-600 focus:border-teal-500 shadow-2xs"
                    />
                    {errors.dateOfBirth && (
                        <p className="text-[10px] text-rose-600 font-bold mt-0.5">{errors.dateOfBirth.message}</p>
                    )}
                </div>

                <div className="space-y-1">
                    <label className="block text-[11px] font-bold text-slate-600 uppercase tracking-wider">
                        Gender
                    </label>
                    <select
                        {...register('gender')}
                        className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded text-slate-800 text-xs font-medium focus:outline-teal-600 focus:border-teal-500 shadow-2xs"
                    >
                        <option value="">Select gender</option>
                        <option value="Male">Male</option>
                        <option value="Female">Female</option>
                        <option value="Other">Other</option>
                    </select>
                </div>

                <div className="space-y-1">
                    <label className="block text-[11px] font-bold text-slate-600 uppercase tracking-wider">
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
                        className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded text-slate-800 text-xs font-medium focus:outline-teal-600 focus:border-teal-500 shadow-2xs placeholder:text-slate-400"
                        placeholder="10-digit mobile number"
                        required
                    />
                    {errors.phone && (
                        <p className="text-[10px] text-rose-600 font-bold mt-0.5">{errors.phone.message}</p>
                    )}
                </div>

                <div className="space-y-1">
                    <label className="block text-[11px] font-bold text-slate-600 uppercase tracking-wider">
                        Login Password <span className="text-rose-500">*</span>
                    </label>
                    <div className="relative">
                        <input
                            type={showPassword ? 'text' : 'password'}
                            {...register('password')}
                            placeholder="••••••••"
                            className="w-full pl-2.5 pr-8 py-1.5 bg-white border border-slate-300 rounded text-slate-800 text-xs font-medium focus:outline-teal-600 focus:border-teal-500 shadow-2xs placeholder:text-slate-400"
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
                        <p className="text-[10px] text-rose-600 font-bold mt-0.5">{(errors.password as any).message}</p>
                    )}
                </div>

                <div className="col-span-1 md:col-span-2 space-y-1.5 pt-1">
                    <label className="block text-[11px] font-bold text-slate-600 uppercase tracking-wider">Staff Photograph</label>
                    <div className="flex items-center gap-3">
                        <div className="w-16 h-16 bg-slate-100 border border-slate-300 rounded-lg overflow-hidden flex items-center justify-center flex-shrink-0 shadow-2xs">
                            {preview ? (
                                // eslint-disable-next-line @next/next/no-img-element
                                <img src={preview} alt="Preview" className="w-full h-full object-cover" />
                            ) : (
                                <span className="text-slate-400 text-[10px] font-bold uppercase">No photo</span>
                            )}
                        </div>
                        <div className="flex-1">
                            <input type="file" accept="image/*" onChange={handleFileChange} className="text-xs text-slate-600 file:mr-2 file:py-1 file:px-2.5 file:rounded file:border file:border-slate-300 file:text-xs file:font-semibold file:bg-slate-50 file:text-slate-700 hover:file:bg-slate-100 cursor-pointer" />
                            {uploading && <p className="text-[10px] text-teal-600 font-bold mt-0.5">Uploading photograph...</p>}
                            {errors.photoUrl && (
                                <p className="text-[10px] text-rose-600 font-bold mt-0.5">{(errors.photoUrl as any).message}</p>
                            )}
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
}

