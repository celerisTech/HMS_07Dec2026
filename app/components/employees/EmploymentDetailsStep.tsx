'use client';

import { UseFormReturn } from 'react-hook-form';
import { EmployeeFormData } from '@/lib/validations/employee';
import { EmploymentStatus } from 'prisma-client-custom';
import { formatCurrency } from '@/lib/utils/format';

interface EmploymentDetailsStepProps {
    form: UseFormReturn<EmployeeFormData>;
    employmentStatuses: Array<{ value: EmploymentStatus; label: string }>;
}

export default function EmploymentDetailsStep({ form, employmentStatuses }: EmploymentDetailsStepProps) {
    const {
        register,
        formState: { errors },
    } = form;

    return (
        <div className="space-y-4">
            <h3 className="text-[#b45309] font-bold text-xs uppercase tracking-wider pb-1.5 border-b border-slate-200">
                Employment Terms & Status
            </h3>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                <div className="space-y-1">
                    <label className="block text-[11px] font-bold text-slate-600 uppercase tracking-wider">
                        Date of Joining <span className="text-rose-500">*</span>
                    </label>
                    <input
                        type="date"
                        {...register('dateOfJoining')}
                        className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded text-slate-800 text-xs font-medium focus:outline-teal-600 focus:border-teal-500 shadow-2xs"
                    />
                    {errors.dateOfJoining && (
                        <p className="text-[10px] text-rose-600 font-bold mt-0.5">{errors.dateOfJoining.message}</p>
                    )}
                </div>

                <div className="space-y-1">
                    <label className="block text-[11px] font-bold text-slate-600 uppercase tracking-wider">
                        Date of Leaving
                    </label>
                    <input
                        type="date"
                        {...register('dateOfLeaving')}
                        className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded text-slate-800 text-xs font-medium focus:outline-teal-600 focus:border-teal-500 shadow-2xs"
                    />
                </div>

                <div className="space-y-1">
                    <label className="block text-[11px] font-bold text-slate-600 uppercase tracking-wider">
                        Employment Status
                    </label>
                    <select
                        {...register('employmentStatus')}
                        className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded text-slate-800 text-xs font-medium focus:outline-teal-600 focus:border-teal-500 shadow-2xs"
                    >
                        {employmentStatuses.map((status) => (
                            <option key={status.value} value={status.value}>
                                {status.label}
                            </option>
                        ))}
                    </select>
                </div>

                <div className="space-y-1">
                    <label className="block text-[11px] font-bold text-slate-600 uppercase tracking-wider">
                        Salary ({formatCurrency(0).charAt(0)})
                    </label>
                    <input
                        type="number"
                        step="0.01"
                        {...register('salary')}
                        className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded text-slate-800 text-xs font-medium focus:outline-teal-600 focus:border-teal-500 shadow-2xs placeholder:text-slate-400"
                        placeholder="Monthly gross salary"
                    />
                </div>
            </div>
        </div>
    );
}

