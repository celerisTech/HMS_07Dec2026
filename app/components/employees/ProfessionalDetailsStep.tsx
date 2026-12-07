'use client';

import { UseFormReturn } from 'react-hook-form';
import { EmployeeFormData } from '@/lib/validations/employee';
import { formatCurrency } from '@/lib/utils/format';

interface ProfessionalDetailsStepProps {
    form: UseFormReturn<EmployeeFormData>;
    selectedEmployeeType: string;
}

export default function ProfessionalDetailsStep({ form, selectedEmployeeType }: ProfessionalDetailsStepProps) {
    const {
        register,
        formState: { errors },
    } = form;

    return (
        <div className="space-y-4">
            <h3 className="text-[#b45309] font-bold text-xs uppercase tracking-wider pb-1.5 border-b border-slate-200">
                Professional Credentials & Practice
            </h3>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                {selectedEmployeeType === 'DOCTOR' && (
                    <div className="space-y-1">
                        <label className="block text-[11px] font-bold text-slate-600 uppercase tracking-wider">
                            Specialization <span className="text-rose-500">*</span>
                        </label>
                        <input
                            type="text"
                            {...register('specialization')}
                            className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded text-slate-800 text-xs font-medium focus:outline-teal-600 focus:border-teal-500 shadow-2xs placeholder:text-slate-400"
                            placeholder="e.g., Cardiology, Pediatrics"
                        />
                        {errors.specialization && (
                            <p className="text-[10px] text-rose-600 font-bold mt-0.5">{errors.specialization.message}</p>
                        )}
                    </div>
                )}

                {selectedEmployeeType === 'DOCTOR' && (
                    <div className="space-y-1">
                        <label className="block text-[11px] font-bold text-slate-600 uppercase tracking-wider">
                            Consultation Fee ({formatCurrency(0).charAt(0)})
                        </label>
                        <input
                            type="number"
                            {...register('consultationFee', { valueAsNumber: true })}
                            className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded text-slate-800 text-xs font-medium focus:outline-teal-600 focus:border-teal-500 shadow-2xs placeholder:text-slate-400"
                            placeholder="e.g., 500"
                        />
                        {errors.consultationFee && (
                            <p className="text-[10px] text-rose-600 font-bold mt-0.5">{errors.consultationFee.message}</p>
                        )}
                    </div>
                )}

                <div className="space-y-1">
                    <label className="block text-[11px] font-bold text-slate-600 uppercase tracking-wider">
                        Qualification
                    </label>
                    <input
                        type="text"
                        {...register('qualification')}
                        className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded text-slate-800 text-xs font-medium focus:outline-teal-600 focus:border-teal-500 shadow-2xs placeholder:text-slate-400"
                        placeholder="e.g., MBBS, MD, B.Sc Nursing"
                    />
                </div>

                {(selectedEmployeeType === 'DOCTOR' || selectedEmployeeType === 'NURSE') && (
                    <div className="space-y-1">
                        <label className="block text-[11px] font-bold text-slate-600 uppercase tracking-wider">
                            Registration / License Number <span className="text-rose-500">*</span>
                        </label>
                        <input
                            type="text"
                            {...register('licenseNumber')}
                            className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded text-slate-800 text-xs font-medium focus:outline-teal-600 focus:border-teal-500 shadow-2xs placeholder:text-slate-400"
                            placeholder="State Medical Council No."
                        />
                        {errors.licenseNumber && (
                            <p className="text-[10px] text-rose-600 font-bold mt-0.5">{errors.licenseNumber.message}</p>
                        )}
                    </div>
                )}
            </div>
        </div>
    );
}

