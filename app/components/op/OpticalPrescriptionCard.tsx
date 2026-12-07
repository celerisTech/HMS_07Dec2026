'use client';

import { useState } from 'react';
import { Glasses, Edit2 } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { format } from 'date-fns';
import { OpticalPrescription } from '@/lib/services/eye-exam.service';

interface OpticalPrescriptionCardProps {
    visitId: string;
    opticalRx: OpticalPrescription | null | undefined;
    isEditable?: boolean;
}

export default function OpticalPrescriptionCard({ visitId, opticalRx, isEditable = false }: OpticalPrescriptionCardProps) {
    const router = useRouter();

    if (!opticalRx) {
        return (
            <div className="bg-white rounded-lg border border-slate-200 p-6 flex flex-col items-center justify-center text-center">
                <Glasses className="w-12 h-12 text-slate-300 mb-3" />
                <h3 className="text-sm font-medium text-slate-900 mb-1">No Optical Prescription</h3>
                <p className="text-xs text-slate-500 mb-4">No glasses or contact lens prescription issued.</p>
                {isEditable && (
                    <button
                        onClick={() => router.push(`/op/eye-exam/${visitId}?tab=prescription`)}
                        className="px-4 py-2 bg-indigo-50 text-indigo-600 rounded-lg text-sm font-medium hover:bg-indigo-100 transition-colors"
                    >
                        Issue Prescription
                    </button>
                )}
            </div>
        );
    }

    return (
        <div className="bg-white rounded-lg border border-slate-200 overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-100 flex justify-between items-center bg-slate-50">
                <div className="flex items-center gap-3">
                    <div className="p-2 bg-indigo-100 text-indigo-600 rounded-lg">
                        <Glasses size={18} />
                    </div>
                    <div>
                        <h3 className="text-sm font-semibold text-slate-900">
                            Optical Prescription 
                            <span className="ml-2 inline-flex items-center px-2 py-0.5 rounded text-[10px] font-medium bg-slate-200 text-slate-800 uppercase tracking-wide">
                                {opticalRx.prescriptionType.replace('_', ' ')}
                            </span>
                        </h3>
                        <p className="text-xs text-slate-500">
                            Issued on {format(new Date(opticalRx.createdAt), 'dd MMM yyyy')}
                        </p>
                    </div>
                </div>
                {isEditable && (
                    <button
                        onClick={() => router.push(`/op/eye-exam/${visitId}?tab=prescription`)}
                        className="p-2 text-slate-400 hover:text-indigo-600 hover:bg-indigo-50 rounded-lg transition-colors"
                        title="Edit Prescription"
                    >
                        <Edit2 size={16} />
                    </button>
                )}
            </div>

            <div className="p-6">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                    {/* Right Eye (OD) */}
                    <div>
                        <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-3 border-b border-slate-100 pb-2 flex justify-between">
                            <span>Right Eye (OD)</span>
                        </h4>
                        <div className="grid grid-cols-4 gap-2 text-sm">
                            <div>
                                <span className="block text-[10px] text-slate-400 uppercase font-bold mb-1">Sph</span>
                                <span className="font-medium text-slate-800">{opticalRx.odSph || '-'}</span>
                            </div>
                            <div>
                                <span className="block text-[10px] text-slate-400 uppercase font-bold mb-1">Cyl</span>
                                <span className="font-medium text-slate-800">{opticalRx.odCyl || '-'}</span>
                            </div>
                            <div>
                                <span className="block text-[10px] text-slate-400 uppercase font-bold mb-1">Axis</span>
                                <span className="font-medium text-slate-800">{opticalRx.odAxis || '-'}</span>
                            </div>
                            <div>
                                <span className="block text-[10px] text-slate-400 uppercase font-bold mb-1">Add</span>
                                <span className="font-medium text-indigo-600">{opticalRx.odAdd || '-'}</span>
                            </div>
                        </div>
                    </div>

                    {/* Left Eye (OS) */}
                    <div>
                        <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-3 border-b border-slate-100 pb-2 flex justify-between">
                            <span>Left Eye (OS)</span>
                        </h4>
                        <div className="grid grid-cols-4 gap-2 text-sm">
                            <div>
                                <span className="block text-[10px] text-slate-400 uppercase font-bold mb-1">Sph</span>
                                <span className="font-medium text-slate-800">{opticalRx.osSph || '-'}</span>
                            </div>
                            <div>
                                <span className="block text-[10px] text-slate-400 uppercase font-bold mb-1">Cyl</span>
                                <span className="font-medium text-slate-800">{opticalRx.osCyl || '-'}</span>
                            </div>
                            <div>
                                <span className="block text-[10px] text-slate-400 uppercase font-bold mb-1">Axis</span>
                                <span className="font-medium text-slate-800">{opticalRx.osAxis || '-'}</span>
                            </div>
                            <div>
                                <span className="block text-[10px] text-slate-400 uppercase font-bold mb-1">Add</span>
                                <span className="font-medium text-indigo-600">{opticalRx.osAdd || '-'}</span>
                            </div>
                        </div>
                    </div>
                </div>

                {/* Additional Settings */}
                {(opticalRx.pdDistance || opticalRx.notes) && (
                    <div className="mt-6 pt-4 border-t border-slate-100 grid grid-cols-1 md:grid-cols-2 gap-4">
                        {opticalRx.pdDistance && (
                            <div>
                                <span className="block text-[10px] text-slate-400 uppercase font-bold mb-1">Pupillary Distance (PD)</span>
                                <p className="text-sm font-medium text-slate-800">{opticalRx.pdDistance} mm</p>
                            </div>
                        )}
                        {opticalRx.notes && (
                            <div>
                                <span className="block text-[10px] text-slate-400 uppercase font-bold mb-1">Special Instructions/Notes</span>
                                <p className="text-sm text-slate-600 italic bg-slate-50 p-2 rounded">{opticalRx.notes}</p>
                            </div>
                        )}
                    </div>
                )}
            </div>
        </div>
    );
}
