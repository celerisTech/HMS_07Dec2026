'use client';

import { MapPin, CheckCircle, ArrowRight, Clock } from 'lucide-react';
import { format } from 'date-fns';
import { PatientFollowUp } from '@/lib/services/followup.service';

interface PatientStatusTrackerProps {
    followUps: PatientFollowUp[];
}

export default function FollowUpBanner({ followUps }: PatientStatusTrackerProps) {
    if (!followUps || followUps.length === 0) return null;

    // Filter only follow-ups tracking for today
    const todaysTrackings = followUps
        .filter(f => {
            const today = new Date().setHours(0,0,0,0);
            const scheduled = new Date(f.scheduledDate).setHours(0,0,0,0);
            return today === scheduled;
        })
        .sort((a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime());

    if (todaysTrackings.length === 0) return null;

    return (
        <div className="bg-white rounded-none border border-slate-300 p-3.5 shadow-2xs mb-3">
            <h3 className="text-xs font-bold text-slate-800 flex items-center gap-2 mb-3 border-b border-slate-200 pb-2 uppercase tracking-wider">
                <MapPin size={14} className="text-indigo-600" />
                Active Visit Routing
            </h3>
            
            <div className="flex flex-col md:flex-row items-center gap-3">
                {todaysTrackings.map((tracking, index) => {
                    const isCompleted = tracking.status === 'COMPLETED';
                    const isPending = tracking.status === 'PENDING';
                    
                    let bg = isCompleted ? 'bg-emerald-50 border-emerald-300 text-emerald-800' : 'bg-amber-50 border-amber-300 text-amber-800';
                    let iconColor = isCompleted ? 'text-emerald-600' : 'text-amber-600';
                    let Icon = isCompleted ? CheckCircle : Clock;

                    return (
                        <div key={tracking.id} className="flex items-center gap-2">
                            <div className={`px-3 py-2 rounded-none border flex flex-col min-w-[140px] ${bg} shadow-2xs`}>
                                <div className="flex items-center justify-between mb-1">
                                    <span className="text-[10px] font-extrabold uppercase tracking-widest opacity-70">
                                        Step {index + 1}
                                    </span>
                                    <Icon size={14} className={iconColor} />
                                </div>
                                <span className="text-xs font-bold">
                                    {tracking.stationToVisit === 'DOCTOR' ? 'CONSULTATION' : tracking.stationToVisit.replace('_', ' ')}
                                </span>
                                {tracking.followUpReason && (
                                    <span className="text-[10px] mt-0.5 opacity-80 truncate max-w-[120px]">
                                        {tracking.followUpReason}
                                    </span>
                                )}
                            </div>
                            
                            {index < todaysTrackings.length - 1 && (
                                <div className="hidden md:flex text-slate-300">
                                    <ArrowRight size={16} />
                                </div>
                            )}
                        </div>
                    );
                })}
            </div>
        </div>
    );
}
