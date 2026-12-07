'use client';

import { UseFormReturn } from 'react-hook-form';
import { EmployeeFormData } from '@/lib/validations/employee';

interface ContactInfoStepProps {
    form: UseFormReturn<EmployeeFormData>;
}

export default function ContactInfoStep({ form }: ContactInfoStepProps) {
    const {
        register,
        setValue,
        formState: { errors },
    } = form;

    return (
        <div className="space-y-4">
            <h3 className="text-[#b45309] font-bold text-xs uppercase tracking-wider pb-1.5 border-b border-slate-200">
                Contact & Address Information
            </h3>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                <div className="space-y-1">
                    <label className="block text-[11px] font-bold text-slate-600 uppercase tracking-wider">
                        Phone <span className="text-rose-500">*</span>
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
                    />
                    {errors.phone && (
                        <p className="text-[10px] text-rose-600 font-bold mt-0.5">{errors.phone.message}</p>
                    )}
                </div>

                <div className="space-y-1">
                    <label className="block text-[11px] font-bold text-slate-600 uppercase tracking-wider">
                        Email Address
                    </label>
                    <input
                        type="email"
                        {...register('email')}
                        className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded text-slate-800 text-xs font-medium focus:outline-teal-600 focus:border-teal-500 shadow-2xs placeholder:text-slate-400"
                        placeholder="name@hospital.com"
                    />
                    {errors.email && (
                        <p className="text-[10px] text-rose-600 font-bold mt-0.5">{errors.email.message}</p>
                    )}
                </div>

                <div className="md:col-span-2 space-y-1">
                    <label className="block text-[11px] font-bold text-slate-600 uppercase tracking-wider">
                        Address
                    </label>
                    <input
                        type="text"
                        {...register('address')}
                        className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded text-slate-800 text-xs font-medium focus:outline-teal-600 focus:border-teal-500 shadow-2xs placeholder:text-slate-400"
                        placeholder="Residential address..."
                    />
                </div>

                <div className="space-y-1">
                    <label className="block text-[11px] font-bold text-slate-600 uppercase tracking-wider">
                        City
                    </label>
                    <input
                        type="text"
                        {...register('city')}
                        onInput={(e) => {
                            e.currentTarget.value = e.currentTarget.value.replace(/[^a-zA-Z\s]/g, '');
                        }}
                        className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded text-slate-800 text-xs font-medium focus:outline-teal-600 focus:border-teal-500 shadow-2xs placeholder:text-slate-400"
                        placeholder="City"
                    />
                    {errors.city && (
                        <p className="text-[10px] text-rose-600 font-bold mt-0.5">{(errors.city as any).message}</p>
                    )}
                </div>

                <div className="space-y-1">
                    <label className="block text-[11px] font-bold text-slate-600 uppercase tracking-wider">
                        State
                    </label>
                    <input
                        type="text"
                        {...register('state')}
                        onInput={(e) => {
                            e.currentTarget.value = e.currentTarget.value.replace(/[^a-zA-Z\s]/g, '');
                        }}
                        className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded text-slate-800 text-xs font-medium focus:outline-teal-600 focus:border-teal-500 shadow-2xs placeholder:text-slate-400"
                        placeholder="State"
                    />
                    {errors.state && (
                        <p className="text-[10px] text-rose-600 font-bold mt-0.5">{(errors.state as any).message}</p>
                    )}
                </div>

                <div className="space-y-1">
                    <label className="block text-[11px] font-bold text-slate-600 uppercase tracking-wider">
                        Pincode
                    </label>
                    <input
                        type="text"
                        {...register('pincode')}
                        maxLength={6}
                        onInput={(e) => {
                            e.currentTarget.value = e.currentTarget.value.replace(/\D/g, '').slice(0, 6);
                        }}
                        className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded text-slate-800 text-xs font-medium focus:outline-teal-600 focus:border-teal-500 shadow-2xs placeholder:text-slate-400"
                        placeholder="6-digit pincode"
                    />
                    {errors.pincode && (
                        <p className="text-[10px] text-rose-600 font-bold mt-0.5">{(errors.pincode as any).message}</p>
                    )}
                </div>
            </div>
        </div>
    );
}

