'use client';

import { useState, useEffect, useImperativeHandle, forwardRef } from 'react';
import { DayOfWeek } from 'prisma-client-custom';
import { DoctorAvailabilityFormData } from '@/lib/validations/employee';
import { toast } from 'sonner';

interface DoctorAvailabilityFormProps {
    doctorId?: string;
    initialAvailability?: Array<{
        dayOfWeek: DayOfWeek;
        startTime: string;
        endTime: string;
        maxTokens: number;
        isAvailable: boolean;
    }>;
    onSave?: (availability: DoctorAvailabilityFormData[]) => void;
    readOnly?: boolean;
}

export interface DoctorAvailabilityFormRef {
    getAvailability: () => DoctorAvailabilityFormData[];
}

const daysOfWeek: DayOfWeek[] = [
    'MONDAY',
    'TUESDAY',
    'WEDNESDAY',
    'THURSDAY',
    'FRIDAY',
    'SATURDAY',
    'SUNDAY',
];

const dayLabels: Record<DayOfWeek, string> = {
    MONDAY: 'Monday',
    TUESDAY: 'Tuesday',
    WEDNESDAY: 'Wednesday',
    THURSDAY: 'Thursday',
    FRIDAY: 'Friday',
    SATURDAY: 'Saturday',
    SUNDAY: 'Sunday',
};

const DoctorAvailabilityForm = forwardRef<DoctorAvailabilityFormRef, DoctorAvailabilityFormProps>(({
    doctorId,
    initialAvailability = [],
    onSave,
    readOnly = false,
}, ref) => {
    const [availability, setAvailability] = useState<Record<DayOfWeek, DoctorAvailabilityFormData>>(() => {
        const hasExisting = initialAvailability && initialAvailability.length > 0;
        const initial: Record<DayOfWeek, DoctorAvailabilityFormData> = {} as any;
        daysOfWeek.forEach((day) => {
            const existing = initialAvailability.find((a) => a.dayOfWeek === day);
            initial[day] = {
                dayOfWeek: day,
                startTime: existing?.startTime || '09:00',
                endTime: existing?.endTime || '17:00',
                maxTokens: existing?.maxTokens || 30,
                // If doctor already has availability configured, missing day or false means NOT available
                isAvailable: hasExisting ? (existing ? Boolean(existing.isAvailable) : false) : true,
            };
        });
        return initial;
    });

    const [errors, setErrors] = useState<Record<DayOfWeek, string>>({} as any);
    const [saving, setSaving] = useState(false);

    useEffect(() => {
        if (initialAvailability && initialAvailability.length > 0) {
            const updated: Record<DayOfWeek, DoctorAvailabilityFormData> = {} as any;
            daysOfWeek.forEach((day) => {
                const existing = initialAvailability.find((a) => a.dayOfWeek === day);
                updated[day] = {
                    dayOfWeek: day,
                    startTime: existing?.startTime || '09:00',
                    endTime: existing?.endTime || '17:00',
                    maxTokens: existing?.maxTokens || 30,
                    isAvailable: existing ? Boolean(existing.isAvailable) : false,
                };
            });
            setAvailability(updated);
        } else if (doctorId) {
            // Fetch availability from API for this doctor
            const fetchDoctorAvail = async () => {
                try {
                    const res = await fetch(`/api/employees/${doctorId}/availability`);
                    const json = await res.json();
                    if (json.success && json.data && json.data.length > 0) {
                        const updated: Record<DayOfWeek, DoctorAvailabilityFormData> = {} as any;
                        daysOfWeek.forEach((day) => {
                            const existing = json.data.find((a: any) => a.dayOfWeek === day);
                            updated[day] = {
                                dayOfWeek: day,
                                startTime: existing?.startTime || '09:00',
                                endTime: existing?.endTime || '17:00',
                                maxTokens: existing?.maxTokens || 30,
                                isAvailable: existing ? Boolean(existing.isAvailable) : false,
                            };
                        });
                        setAvailability(updated);
                    }
                } catch (e) {
                    console.error('Error fetching doctor availability:', e);
                }
            };
            fetchDoctorAvail();
        }
    }, [initialAvailability, doctorId]);

    const updateDay = (day: DayOfWeek, field: keyof DoctorAvailabilityFormData, value: any) => {
        if (readOnly) return;

        setAvailability((prev) => ({
            ...prev,
            [day]: {
                ...prev[day],
                [field]: value,
            },
        }));

        // Clear error for this day
        if (errors[day]) {
            setErrors((prev) => {
                const newErrors = { ...prev };
                delete newErrors[day];
                return newErrors;
            });
        }
    };

    const validateTimes = (day: DayOfWeek): boolean => {
        const dayData = availability[day];
        if (!dayData.isAvailable) return true;

        const [startHour, startMin] = dayData.startTime.split(':').map(Number);
        const [endHour, endMin] = dayData.endTime.split(':').map(Number);
        const startMinutes = startHour * 60 + startMin;
        const endMinutes = endHour * 60 + endMin;

        if (endMinutes <= startMinutes) {
            setErrors((prev) => ({
                ...prev,
                [day]: 'End time must be after start time',
            }));
            return false;
        }

        return true;
    };

    // Expose getAvailability method to parent - return all 7 days with explicit isAvailable status
    useImperativeHandle(ref, () => ({
        getAvailability: () => {
            const result = daysOfWeek.map((day) => ({
                dayOfWeek: availability[day].dayOfWeek,
                startTime: availability[day].startTime,
                endTime: availability[day].endTime,
                maxTokens: Number(availability[day].maxTokens) || 30,
                isAvailable: Boolean(availability[day].isAvailable),
            }));
            console.log('DoctorAvailabilityForm.getAvailability() called, returning:', result);
            return result;
        },
    }), [availability]);

    const getAvailabilityArray = () => {
        return daysOfWeek.map((day) => ({
            dayOfWeek: availability[day].dayOfWeek,
            startTime: availability[day].startTime,
            endTime: availability[day].endTime,
            maxTokens: Number(availability[day].maxTokens) || 30,
            isAvailable: Boolean(availability[day].isAvailable),
        }));
    };

    const handleSave = async () => {
        // Validate all available days
        let isValid = true;
        daysOfWeek.forEach((day) => {
            if (!validateTimes(day)) {
                isValid = false;
            }
        });

        if (!isValid) {
            return;
        }

        const availabilityArray = getAvailabilityArray();

        if (doctorId) {
            setSaving(true);
            try {
                const response = await fetch(`/api/employees/${doctorId}/availability`, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ availability: availabilityArray }),
                });

                const result = await response.json();

                if (result.success) {
                    toast.success('Doctor availability schedule updated successfully!');
                    if (onSave) onSave(availabilityArray);
                } else {
                    toast.error(result.error || 'Failed to save availability');
                }
            } catch (error) {
                console.error('Error saving availability:', error);
                toast.error('An error occurred while saving availability');
            } finally {
                setSaving(false);
            }
        } else if (onSave) {
            onSave(availabilityArray);
        }
    };

    return (
        <div className="space-y-3 font-sans">
            <div className="flex justify-between items-center bg-slate-50 p-2.5 border border-slate-300">
                <div>
                    <h3 className="text-xs font-bold text-slate-800 uppercase tracking-wider">Weekly Availability Schedule</h3>
                    <p className="text-[11px] text-slate-500">Uncheck days when doctor is not available (e.g. Tuesday Off)</p>
                </div>
                {!readOnly && (
                    <button
                        type="button"
                        onClick={handleSave}
                        disabled={saving}
                        className="px-3.5 py-1.5 bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold rounded-none shadow-2xs transition cursor-pointer disabled:opacity-50"
                    >
                        {saving ? 'Saving...' : 'Save Availability'}
                    </button>
                )}
            </div>

            <div className="overflow-x-auto border border-slate-300">
                <table className="w-full border-collapse text-xs">
                    <thead>
                        <tr className="bg-slate-200/90 text-slate-800 border-b border-slate-300 uppercase tracking-wider text-[11px] font-bold">
                            <th className="px-3 py-2 text-left w-32 border-r border-slate-300">Day</th>
                            <th className="px-3 py-2 text-center w-36 border-r border-slate-300">Status</th>
                            <th className="px-3 py-2 text-left border-r border-slate-300">Start Time</th>
                            <th className="px-3 py-2 text-left border-r border-slate-300">End Time</th>
                            <th className="px-3 py-2 text-left w-28">Max Tokens</th>
                        </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200 bg-white">
                        {daysOfWeek.map((day) => {
                            const isAvail = availability[day].isAvailable;
                            return (
                                <tr key={day} className={`transition-colors ${isAvail ? 'hover:bg-blue-50/50' : 'bg-slate-100/60 text-slate-400'}`}>
                                    <td className="px-3 py-2 font-bold text-slate-800 border-r border-slate-200">
                                        {dayLabels[day]}
                                    </td>
                                    <td className="px-3 py-2 text-center border-r border-slate-200">
                                        <label className="inline-flex items-center gap-2 cursor-pointer select-none">
                                            <input
                                                type="checkbox"
                                                checked={isAvail}
                                                onChange={(e) => updateDay(day, 'isAvailable', e.target.checked)}
                                                disabled={readOnly}
                                                className="w-4 h-4 text-blue-600 rounded-none focus:ring-0 cursor-pointer"
                                            />
                                            <span className={`px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-tight border ${
                                                isAvail 
                                                    ? 'bg-emerald-100 text-emerald-800 border-emerald-300' 
                                                    : 'bg-rose-100 text-rose-800 border-rose-300'
                                            }`}>
                                                {isAvail ? 'Available' : 'Not Available'}
                                            </span>
                                        </label>
                                    </td>
                                    <td className="px-3 py-2 border-r border-slate-200">
                                        <input
                                            type="time"
                                            value={availability[day].startTime}
                                            onChange={(e) => {
                                                updateDay(day, 'startTime', e.target.value);
                                                validateTimes(day);
                                            }}
                                            disabled={readOnly || !isAvail}
                                            className={`w-full px-2 py-1 border border-slate-300 rounded-none text-xs font-mono font-medium outline-none focus:border-blue-500 ${
                                                !isAvail ? 'bg-slate-100 text-slate-400 cursor-not-allowed' : 'bg-white text-slate-900'
                                            }`}
                                        />
                                    </td>
                                    <td className="px-3 py-2 border-r border-slate-200">
                                        <input
                                            type="time"
                                            value={availability[day].endTime}
                                            onChange={(e) => {
                                                updateDay(day, 'endTime', e.target.value);
                                                validateTimes(day);
                                            }}
                                            disabled={readOnly || !isAvail}
                                            className={`w-full px-2 py-1 border border-slate-300 rounded-none text-xs font-mono font-medium outline-none focus:border-blue-500 ${
                                                !isAvail ? 'bg-slate-100 text-slate-400 cursor-not-allowed' : 'bg-white text-slate-900'
                                            }`}
                                        />
                                        {errors[day] && (
                                            <p className="text-[10px] text-rose-600 font-bold mt-0.5">{errors[day]}</p>
                                        )}
                                    </td>
                                    <td className="px-3 py-2">
                                        <input
                                            type="number"
                                            min="1"
                                            max="500"
                                            value={availability[day].maxTokens ?? ''}
                                            onChange={(e) => {
                                                const val = e.target.value;
                                                updateDay(day, 'maxTokens', val === '' ? '' : parseInt(val));
                                            }}
                                            onBlur={() => {
                                                if (!availability[day].maxTokens || isNaN(Number(availability[day].maxTokens))) {
                                                    updateDay(day, 'maxTokens', 30);
                                                }
                                            }}
                                            disabled={readOnly || !isAvail}
                                            className={`w-full px-2 py-1 border border-slate-300 rounded-none text-xs font-mono font-bold outline-none focus:border-blue-500 ${
                                                !isAvail ? 'bg-slate-100 text-slate-400 cursor-not-allowed' : 'bg-white text-slate-900'
                                            }`}
                                        />
                                    </td>
                                </tr>
                            );
                        })}
                    </tbody>
                </table>
            </div>
        </div>
    );
});

DoctorAvailabilityForm.displayName = 'DoctorAvailabilityForm';

export default DoctorAvailabilityForm;

