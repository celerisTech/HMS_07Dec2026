'use client';

import { UseFormReturn } from 'react-hook-form';
import { PatientRegistrationFormData } from '@/lib/validations/patient';
import { PATIENT_TYPES } from '@/lib/constants/patient-types';

interface PersonalDetailsStepProps {
    form: UseFormReturn<PatientRegistrationFormData>;
}

export default function PersonalDetailsStep({ form }: PersonalDetailsStepProps) {
    const {
        register,
        watch,
        formState: { errors },
    } = form;

    const patientType = watch('patientType') || 'Walk-in';

    return (
        <div className="space-y-4">
            <h3 className="text-xs font-bold text-slate-800 uppercase tracking-wider pb-2 border-b border-slate-300">Personal Identity & Vitals</h3>

            {/* Name Row: Title, First Name, Last Name */}
            <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
                {/* Title */}
                <div className="md:col-span-2 space-y-1">
                    <label className="block text-[11px] font-bold text-slate-700 uppercase tracking-wider">
                        Title
                    </label>
                    <select
                        {...register('title')}
                        className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded-none text-slate-900 text-xs font-medium focus:ring-2 focus:ring-blue-500 shadow-2xs"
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
                    <label className="block text-[11px] font-bold text-slate-700 uppercase tracking-wider">
                        First Name <span className="text-rose-500">*</span>
                    </label>
                    <input
                        type="text"
                        {...register('firstName')}
                        className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded-none text-slate-900 text-xs font-medium focus:ring-2 focus:ring-blue-500 shadow-2xs placeholder:text-slate-400"
                        placeholder="Enter first name"
                    />
                    {errors.firstName && (
                        <p className="text-[10px] text-rose-600 font-bold mt-0.5">{errors.firstName.message}</p>
                    )}
                </div>

                {/* Last Name */}
                <div className="md:col-span-5 space-y-1">
                    <label className="block text-[11px] font-bold text-slate-700 uppercase tracking-wider">
                        Last Name <span className="text-rose-500">*</span>
                    </label>
                    <input
                        type="text"
                        {...register('lastName')}
                        className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded-none text-slate-900 text-xs font-medium focus:ring-2 focus:ring-blue-500 shadow-2xs placeholder:text-slate-400"
                        placeholder="Enter last name"
                    />
                    {errors.lastName && (
                        <p className="text-[10px] text-rose-600 font-bold mt-0.5">{errors.lastName.message}</p>
                    )}
                </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
                {/* Date of Birth */}
                <div className="space-y-1">
                    <label className="block text-[11px] font-bold text-slate-700 uppercase tracking-wider">
                        Date of Birth
                    </label>
                    <input
                        type="date"
                        {...register('dateOfBirth')}
                        max={new Date().toISOString().split('T')[0]}
                        className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded-none text-slate-900 text-xs font-medium focus:ring-2 focus:ring-blue-500 shadow-2xs"
                        onChange={(e) => {
                            const dob = new Date(e.target.value);
                            if (!isNaN(dob.getTime())) {
                                const today = new Date();
                                if (dob > today) {
                                    form.setError('dateOfBirth', { type: 'manual', message: 'Date of birth cannot be in future' });
                                    return;
                                }
                                form.clearErrors('dateOfBirth');
                                let age = today.getFullYear() - dob.getFullYear();
                                const m = today.getMonth() - dob.getMonth();
                                if (m < 0 || (m === 0 && today.getDate() < dob.getDate())) {
                                    age--;
                                }
                                form.setValue('age', age.toString(), { shouldValidate: true });
                                form.setValue('dateOfBirth', e.target.value, { shouldValidate: true });
                            }
                        }}
                    />
                    {errors.dateOfBirth && (
                        <p className="text-[10px] text-rose-600 font-bold mt-0.5">{errors.dateOfBirth.message}</p>
                    )}
                </div>

                {/* Age */}
                <div className="space-y-1">
                    <label className="block text-[11px] font-bold text-slate-700 uppercase tracking-wider">
                        Age (Years)
                    </label>
                    <input
                        type="number"
                        {...register('age')}
                        className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded-none text-slate-900 text-xs font-medium focus:ring-2 focus:ring-blue-500 shadow-2xs placeholder:text-slate-400"
                        placeholder="Age"
                    />
                    {errors.age && (
                        <p className="text-[10px] text-rose-600 font-bold mt-0.5">{errors.age.message}</p>
                    )}
                </div>

                {/* Gender */}
                <div className="space-y-1">
                    <label className="block text-[11px] font-bold text-slate-700 uppercase tracking-wider">
                        Gender <span className="text-rose-500">*</span>
                    </label>
                    <select
                        {...register('gender')}
                        className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded-none text-slate-900 text-xs font-medium focus:ring-2 focus:ring-blue-500 shadow-2xs"
                    >
                        <option value="">Select gender</option>
                        <option value="Male">Male</option>
                        <option value="Female">Female</option>
                        <option value="Other">Other</option>
                    </select>
                    {errors.gender && (
                        <p className="text-[10px] text-rose-600 font-bold mt-0.5">{errors.gender.message}</p>
                    )}
                </div>

                {/* Blood Group */}
                <div className="space-y-1">
                    <label className="block text-[11px] font-bold text-slate-700 uppercase tracking-wider">
                        Blood Group
                    </label>
                    <select
                        {...register('bloodGroup')}
                        className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded-none text-slate-900 text-xs font-medium focus:ring-2 focus:ring-blue-500 shadow-2xs"
                    >
                        <option value="">Select blood group</option>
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

                {/* Height */}
                <div className="space-y-1">
                    <label className="block text-[11px] font-bold text-slate-700 uppercase tracking-wider">
                        Height (cm)
                    </label>
                    <input
                        type="number"
                        step="0.01"
                        {...register('height')}
                        className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded-none text-slate-900 text-xs font-medium focus:ring-2 focus:ring-blue-500 shadow-2xs placeholder:text-slate-400"
                        placeholder="Height in cm"
                    />
                </div>

                {/* Weight */}
                <div className="space-y-1">
                    <label className="block text-[11px] font-bold text-slate-700 uppercase tracking-wider">
                        Weight (kg)
                    </label>
                    <input
                        type="number"
                        step="0.01"
                        {...register('weight')}
                        className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded-none text-slate-900 text-xs font-medium focus:ring-2 focus:ring-blue-500 shadow-2xs placeholder:text-slate-400"
                        placeholder="Weight in kg"
                    />
                </div>

                {/* Patient Type */}
                <div className="space-y-1">
                    <label className="block text-[11px] font-bold text-slate-700 uppercase tracking-wider">
                        Patient Type
                    </label>
                    <select
                        {...register('patientType')}
                        className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded-none text-slate-900 text-xs font-medium focus:ring-2 focus:ring-blue-500 shadow-2xs cursor-pointer"
                    >
                        {PATIENT_TYPES.map((type) => (
                            <option key={type} value={type}>
                                {type}
                            </option>
                        ))}
                    </select>
                </div>

                {/* Referral Source / Details */}
                {patientType !== 'Walk-in' && patientType !== 'Emergency' && (
                    <div className="space-y-1 sm:col-span-2 md:col-span-2 animate-in fade-in duration-200">
                        <label className="block text-[11px] font-bold text-slate-700 uppercase tracking-wider">
                            {patientType === 'Referral'
                                ? 'Referred By (Doctor / Hospital / Source)'
                                : patientType === 'Corporate / Insurance'
                                    ? 'Company / Insurance / TPA Name'
                                    : patientType === 'Camp'
                                        ? 'Camp Name / Location'
                                        : 'Source / Referral Details'}
                        </label>
                        <input
                            type="text"
                            {...register('referredBy')}
                            className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded-none text-slate-900 text-xs font-medium focus:ring-2 focus:ring-blue-500 shadow-2xs placeholder:text-slate-400"
                            placeholder={
                                patientType === 'Referral'
                                    ? 'Doctor name, clinic, or hospital...'
                                    : 'Enter details...'
                            }
                        />
                    </div>
                )}
            </div>
        </div>
    );
}
