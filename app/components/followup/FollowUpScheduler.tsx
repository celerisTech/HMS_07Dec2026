'use client';

import { useState } from 'react';
import { MapPin, ArrowRight, CheckCircle2, RotateCw } from 'lucide-react';
import { toast } from 'sonner';
import { followupService, FollowUpStation } from '@/lib/services/followup.service';

interface PatientRoutingProps {
    patientId: string;
    opVisitId?: string;
    onSuccess?: () => void;
}

export default function FollowUpScheduler({ patientId, opVisitId, onSuccess }: PatientRoutingProps) {
    const [stationToVisit, setStationToVisit] = useState<FollowUpStation>('DOCTOR');
    const [followUpReason, setFollowUpReason] = useState('');
    const [notes, setNotes] = useState('');
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [showSuccess, setShowSuccess] = useState(false);

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        
        setIsSubmitting(true);
        try {
            // Patient tracking routes patient for TODAY's visit automatically
            const res = await followupService.createFollowUp({
                patientId,
                opVisitId,
                scheduledDate: new Date().toISOString(), // Tracked for today
                stationToVisit,
                followUpReason,
                notes
            });

            if (res.success) {
                toast.success(`Patient routed to ${stationToVisit.replace('_', ' ')}`);
                setShowSuccess(true);
                if (onSuccess) onSuccess();
                
                // Clear form after 2 seconds
                setTimeout(() => {
                    setShowSuccess(false);
                    setFollowUpReason('');
                    setNotes('');
                }, 2000);
            } else {
                toast.error(res.error || 'Failed to route patient');
            }
        } catch (error) {
            toast.error('An unexpected error occurred');
        } finally {
            setIsSubmitting(false);
        }
    };

    return (
        <div className="bg-white rounded-xl border border-indigo-100 shadow-sm overflow-hidden mb-6">
            <div className="bg-indigo-50/50 px-6 py-4 border-b border-indigo-100 flex items-center gap-3">
                <div className="p-2 bg-indigo-100 text-indigo-600 rounded-lg">
                    <MapPin size={20} />
                </div>
                <div>
                    <h3 className="text-sm font-bold text-slate-800">Route Patient</h3>
                    <p className="text-xs text-slate-500">Send patient to the next station for this visit</p>
                </div>
            </div>

            <div className="p-6">
                {showSuccess ? (
                    <div className="flex flex-col items-center justify-center py-6 text-center animate-in fade-in zoom-in duration-300">
                        <CheckCircle2 size={40} className="text-emerald-500 mb-3" />
                        <h4 className="text-lg font-bold text-slate-900 mb-1">Patient Routed successfully</h4>
                        <p className="text-sm text-slate-500">The assigned station has been notified.</p>
                    </div>
                ) : (
                    <form onSubmit={handleSubmit} className="space-y-4 animate-in fade-in duration-300">
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                            <div>
                                <label className="block text-xs font-semibold text-slate-600 uppercase tracking-wide mb-1.5">
                                    Next Station <span className="text-red-500">*</span>
                                </label>
                                <select
                                    value={stationToVisit}
                                    onChange={(e) => setStationToVisit(e.target.value as FollowUpStation)}
                                    className="w-full bg-slate-50 border border-slate-200 rounded-lg p-2.5 text-sm font-medium focus:ring-2 focus:ring-indigo-100 focus:border-indigo-400 outline-none transition-all"
                                    required
                                >
                                    <option value="RECEPTION">Reception / Front Desk</option>
                                    <option value="REFRACTION">Refraction (Optometrist)</option>
                                    <option value="DOCTOR">Consultation (Doctor)</option>
                                    <option value="OPTICAL_STORE">Optical Store / Dispensary</option>
                                    <option value="PHARMACY">Pharmacy</option>
                                    <option value="DIAGNOSTICS">Diagnostics / Scans</option>
                                    <option value="PROCEDURE">Minor Procedure</option>
                                </select>
                            </div>
                            
                            <div>
                                <label className="block text-xs font-semibold text-slate-600 uppercase tracking-wide mb-1.5">
                                    Task / Reason
                                </label>
                                <input
                                    type="text"
                                    value={followUpReason}
                                    onChange={(e) => setFollowUpReason(e.target.value)}
                                    placeholder="e.g. Needs AR Check, Pick up glasses..."
                                    className="w-full bg-slate-50 border border-slate-200 rounded-lg p-2.5 text-sm focus:ring-2 focus:ring-indigo-100 focus:border-indigo-400 outline-none transition-all"
                                />
                            </div>
                        </div>

                        <div>
                            <label className="block text-xs font-semibold text-slate-600 uppercase tracking-wide mb-1.5">
                                Instructions for Station (Optional)
                            </label>
                            <textarea
                                value={notes}
                                onChange={(e) => setNotes(e.target.value)}
                                placeholder="Any clinical instructions to pass along..."
                                rows={2}
                                className="w-full bg-slate-50 border border-slate-200 rounded-lg p-2.5 text-sm focus:ring-2 focus:ring-indigo-100 focus:border-indigo-400 outline-none transition-all resize-none"
                            ></textarea>
                        </div>

                        <div className="pt-1 flex justify-end">
                            <button
                                type="submit"
                                disabled={isSubmitting}
                                className="px-6 py-2.5 bg-indigo-600 text-white rounded-lg text-sm font-semibold hover:bg-indigo-700 active:scale-95 transition-all flex items-center gap-2 disabled:opacity-70 disabled:pointer-events-none"
                            >
                                {isSubmitting ? (
                                    <RotateCw size={16} className="animate-spin" />
                                ) : (
                                    <ArrowRight size={16} />
                                )}
                                Send to Station
                            </button>
                        </div>
                    </form>
                )}
            </div>
        </div>
    );
}
