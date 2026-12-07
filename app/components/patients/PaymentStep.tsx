'use client';

import { useState, useEffect } from 'react';
import { UseFormReturn } from 'react-hook-form';
import { IndianRupee, Lock } from 'lucide-react';
import { PatientRegistrationFormData } from '@/lib/validations/patient';
import { formatCurrency } from '@/lib/utils/format';

interface PaymentStepProps {
    form: UseFormReturn<PatientRegistrationFormData>;
}

export default function PaymentStep({ form }: PaymentStepProps) {
    const { register, setValue, formState: { errors } } = form;
    const [hospitalRegFee, setHospitalRegFee] = useState<number>(200);
    const [regFeeEnabled, setRegFeeEnabled] = useState(true);

    useEffect(() => {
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
    }, [setValue]);

    return (
        <div className="space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                    <h3 className="text-lg font-bold text-gray-900 mb-1">Registration Fee</h3>
                    <p className="text-sm text-gray-500">
                        Registration fee configured in Hospital Settings. This will create a pending payment request for the cashier.
                    </p>
                </div>
                <div className="shrink-0">
                    {regFeeEnabled ? (
                        <span className="px-3 py-1.5 text-xs font-bold border rounded-none uppercase tracking-wider flex items-center gap-1.5 bg-emerald-100 text-emerald-800 border-emerald-300 select-none">
                            <span className="w-2 h-2 rounded-full bg-emerald-600" />
                            <span>Fee Active (Charging {formatCurrency(hospitalRegFee)})</span>
                        </span>
                    ) : (
                        <span className="px-3 py-1.5 text-xs font-bold border rounded-none uppercase tracking-wider flex items-center gap-1.5 bg-slate-100 text-slate-700 border-slate-300 select-none">
                            <span className="w-2 h-2 rounded-full bg-slate-400" />
                            <span>Fee Waived (₹0 Free)</span>
                        </span>
                    )}
                </div>
            </div>

            <div className="max-w-md">
                <label className="block text-sm font-medium text-gray-700 mb-2 flex items-center justify-between">
                    <span>Amount ({formatCurrency(0).charAt(0)}) <span className="text-red-500">*</span></span>
                    {regFeeEnabled ? (
                        <span className="text-[10px] font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 border border-emerald-200 flex items-center gap-1">
                            <Lock size={10} />
                            CONFIGURED IN SETTINGS (FIXED)
                        </span>
                    ) : (
                        <span className="text-[10px] font-bold text-slate-500 bg-slate-100 px-2 py-0.5 border border-slate-200">
                            FEE WAIVED
                        </span>
                    )}
                </label>
                <div className="relative">
                    <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                        <IndianRupee size={18} className="text-gray-400" />
                    </div>
                    <input
                        type="number"
                        readOnly
                        tabIndex={-1}
                        {...register('registrationFee', { valueAsNumber: true })}
                        className="w-full pl-10 pr-28 py-3 border border-gray-300 rounded-none font-bold font-mono bg-gray-100 text-gray-900 cursor-not-allowed select-none focus:outline-none"
                        placeholder="0.00"
                        title="Fixed amount from Hospital Settings (Non-editable)"
                    />
                    <div className="absolute right-3 top-1/2 -translate-y-1/2 flex items-center gap-1 text-slate-400 pointer-events-none">
                        <Lock size={13} className="text-slate-400" />
                        <span className="text-xs font-semibold uppercase tracking-wider text-slate-400">Fixed</span>
                    </div>
                </div>
                {errors.registrationFee && (
                    <p className="mt-1 text-sm text-red-600">{errors.registrationFee?.message}</p>
                )}
                <p className="mt-1.5 text-xs text-gray-400">
                    Registration fee cannot be edited manually. You can update the standard amount in Hospital Settings.
                </p>
            </div>
        </div>
    );
}
