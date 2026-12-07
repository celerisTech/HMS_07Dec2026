'use client';

import { UseFormReturn } from 'react-hook-form';
import { PatientRegistrationFormData } from '@/lib/validations/patient';
import { INDIAN_STATES } from '@/lib/constants/states';

interface ContactAddressStepProps {
    form: UseFormReturn<PatientRegistrationFormData>;
}

export default function ContactAddressStep({ form }: ContactAddressStepProps) {
    const {
        register,
        setValue,
        watch,
        formState: { errors },
    } = form;

    const currentState = watch('state');

    return (
        <div className="space-y-4">
            <h3 className="text-xs font-bold text-slate-800 uppercase tracking-wider pb-2 border-b border-slate-300">Contact & Address Details</h3>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {/* Phone */}
                <div className="space-y-1">
                    <label className="block text-[11px] font-bold text-slate-700 uppercase tracking-wider">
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
                        className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded-none text-slate-900 text-xs font-medium focus:ring-2 focus:ring-blue-500 shadow-2xs placeholder:text-slate-400"
                        placeholder="10-digit mobile number"
                    />
                    {errors.phone && (
                        <p className="text-[10px] text-rose-600 font-bold mt-0.5">{errors.phone.message}</p>
                    )}
                </div>

                {/* Alternate Phone */}
                <div className="space-y-1">
                    <label className="block text-[11px] font-bold text-slate-700 uppercase tracking-wider">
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
                        className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded-none text-slate-900 text-xs font-medium focus:ring-2 focus:ring-blue-500 shadow-2xs placeholder:text-slate-400"
                        placeholder="Alternate phone (optional)"
                    />
                    {errors.alternatePhone && (
                        <p className="text-[10px] text-rose-600 font-bold mt-0.5">{errors.alternatePhone.message}</p>
                    )}
                </div>

                {/* Email */}
                <div className="md:col-span-2 space-y-1">
                    <label className="block text-[11px] font-bold text-slate-700 uppercase tracking-wider">
                        Email Address
                    </label>
                    <input
                        type="email"
                        {...register('email')}
                        className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded-none text-slate-900 text-xs font-medium focus:ring-2 focus:ring-blue-500 shadow-2xs placeholder:text-slate-400"
                        placeholder="name@example.com"
                    />
                    {errors.email && (
                        <p className="text-[10px] text-rose-600 font-bold mt-0.5">{errors.email.message}</p>
                    )}
                </div>

                {/* Address */}
                <div className="md:col-span-2 space-y-1">
                    <label className="block text-[11px] font-bold text-slate-700 uppercase tracking-wider">
                        Residential Address <span className="text-rose-500">*</span>
                    </label>
                    <input
                        type="text"
                        {...register('address')}
                        className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded-none text-slate-900 text-xs font-medium focus:ring-2 focus:ring-blue-500 shadow-2xs placeholder:text-slate-400"
                        placeholder="House no., Building, Street, Area..."
                    />
                    {errors.address && (
                        <p className="text-[10px] text-rose-600 font-bold mt-0.5">{errors.address.message}</p>
                    )}
                </div>

                {/* City */}
                <div className="space-y-1">
                    <label className="block text-[11px] font-bold text-slate-700 uppercase tracking-wider">
                        City <span className="text-rose-500">*</span>
                    </label>
                    <input
                        type="text"
                        {...register('city')}
                        onInput={(e) => {
                            e.currentTarget.value = e.currentTarget.value.replace(/[^a-zA-Z\s]/g, '');
                        }}
                        className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded-none text-slate-900 text-xs font-medium focus:ring-2 focus:ring-blue-500 shadow-2xs placeholder:text-slate-400"
                        placeholder="City"
                    />
                    {errors.city && (
                        <p className="text-[10px] text-rose-600 font-bold mt-0.5">{errors.city.message}</p>
                    )}
                </div>

                {/* District */}
                <div className="space-y-1">
                    <label className="block text-[11px] font-bold text-slate-700 uppercase tracking-wider">
                        District
                    </label>
                    <input
                        type="text"
                        {...register('district')}
                        onInput={(e) => {
                            e.currentTarget.value = e.currentTarget.value.replace(/[^a-zA-Z\s]/g, '');
                        }}
                        className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded-none text-slate-900 text-xs font-medium focus:ring-2 focus:ring-blue-500 shadow-2xs placeholder:text-slate-400"
                        placeholder="District"
                    />
                    {errors.district && (
                        <p className="text-[10px] text-rose-600 font-bold mt-0.5">{errors.district.message}</p>
                    )}
                </div>

                {/* State */}
                <div className="space-y-1">
                    <label className="block text-[11px] font-bold text-slate-700 uppercase tracking-wider">
                        State <span className="text-rose-500">*</span>
                    </label>
                    <select
                        {...register('state')}
                        className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded-none text-slate-900 text-xs font-medium focus:ring-2 focus:ring-blue-500 shadow-2xs cursor-pointer"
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
                        <p className="text-[10px] text-rose-600 font-bold mt-0.5">{errors.state.message}</p>
                    )}
                </div>

                {/* Pincode */}
                <div className="space-y-1">
                    <label className="block text-[11px] font-bold text-slate-700 uppercase tracking-wider">
                        Pincode
                    </label>
                    <input
                        type="text"
                        {...register('pincode')}
                        maxLength={6}
                        onInput={(e) => {
                            e.currentTarget.value = e.currentTarget.value.replace(/\D/g, '').slice(0, 6);
                        }}
                        className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded-none text-slate-900 text-xs font-medium focus:ring-2 focus:ring-blue-500 shadow-2xs placeholder:text-slate-400"
                        placeholder="6-digit pincode"
                    />
                    {errors.pincode && (
                        <p className="text-[10px] text-rose-600 font-bold mt-0.5">{errors.pincode.message}</p>
                    )}
                </div>
            </div>

            {/* Emergency Contact */}
            <div className="pt-3 border-t border-slate-300 space-y-3">
                <h4 className="text-xs font-bold text-slate-800 uppercase tracking-wider">Emergency Contact Person</h4>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                    <div className="space-y-1">
                        <label className="block text-[11px] font-bold text-slate-700 uppercase tracking-wider">
                            Contact Name
                        </label>
                        <input
                            type="text"
                            {...register('emergencyContactName')}
                            className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded-none text-slate-900 text-xs font-medium focus:ring-2 focus:ring-blue-500 shadow-2xs placeholder:text-slate-400"
                            placeholder="Full name"
                        />
                    </div>

                    <div className="space-y-1">
                        <label className="block text-[11px] font-bold text-slate-700 uppercase tracking-wider">
                            Contact Phone
                        </label>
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
                            className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded-none text-slate-900 text-xs font-medium focus:ring-2 focus:ring-blue-500 shadow-2xs placeholder:text-slate-400"
                            placeholder="10-digit number"
                        />
                        {errors.emergencyContactPhone && (
                            <p className="text-[10px] text-rose-600 font-bold mt-0.5">{errors.emergencyContactPhone.message}</p>
                        )}
                    </div>

                    <div className="space-y-1">
                        <label className="block text-[11px] font-bold text-slate-700 uppercase tracking-wider">
                            Relationship
                        </label>
                        <select
                            {...register('emergencyContactRelation')}
                            className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded-none text-slate-900 text-xs font-medium focus:ring-2 focus:ring-blue-500 shadow-2xs"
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
    );
}
