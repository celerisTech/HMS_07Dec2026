'use client';

import { useState } from 'react';
import { Eye, Edit2 } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { format } from 'date-fns';
import { EyeExamination } from '@/lib/services/eye-exam.service';

interface EyeExamCardProps {
    visitId: string;
    eyeExam: EyeExamination | null | undefined;
    isEditable?: boolean;
}

export default function EyeExamCard({ visitId, eyeExam, isEditable = false }: EyeExamCardProps) {
    const router = useRouter();

    if (!eyeExam) {
        return (
            <div className="bg-white rounded-lg border border-slate-200 p-6 flex flex-col items-center justify-center text-center">
                <Eye className="w-12 h-12 text-slate-300 mb-3" />
                <h3 className="text-sm font-medium text-slate-900 mb-1">No Eye Examination Record</h3>
                <p className="text-xs text-slate-500 mb-4">No refraction data has been recorded for this visit yet.</p>
                {isEditable && (
                    <button
                        onClick={() => router.push(`/op/eye-exam/${visitId}`)}
                        className="px-4 py-2 bg-indigo-50 text-indigo-600 rounded-lg text-sm font-medium hover:bg-indigo-100 transition-colors"
                    >
                        Record Eye Exam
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
                        <Eye size={18} />
                    </div>
                    <div>
                        <h3 className="text-sm font-semibold text-slate-900">Eye Examination Findings</h3>
                        <p className="text-xs text-slate-500">
                            Recorded on {format(new Date(eyeExam.createdAt), 'dd MMM yyyy, p')}
                        </p>
                    </div>
                </div>
                {isEditable && (
                    <button
                        onClick={() => router.push(`/op/eye-exam/${visitId}`)}
                        className="p-2 text-slate-400 hover:text-indigo-600 hover:bg-indigo-50 rounded-lg transition-colors"
                        title="Edit Examination"
                    >
                        <Edit2 size={16} />
                    </button>
                )}
            </div>

            <div className="p-6">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                    {/* Right Eye (OD) */}
                    <div>
                        <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-4 flex items-center gap-2">
                            <span className="w-2 h-2 rounded-full bg-blue-500"></span>
                            Right Eye (OD)
                        </h4>
                        <div className="space-y-3">
                            <div className="grid grid-cols-3 gap-2 text-sm">
                                <div className="bg-slate-50 p-2 rounded border border-slate-100">
                                    <span className="block text-[10px] text-slate-400 uppercase font-semibold">Sph</span>
                                    <span className="font-medium text-slate-800">{eyeExam.odSph || '-'}</span>
                                </div>
                                <div className="bg-slate-50 p-2 rounded border border-slate-100">
                                    <span className="block text-[10px] text-slate-400 uppercase font-semibold">Cyl</span>
                                    <span className="font-medium text-slate-800">{eyeExam.odCyl || '-'}</span>
                                </div>
                                <div className="bg-slate-50 p-2 rounded border border-slate-100">
                                    <span className="block text-[10px] text-slate-400 uppercase font-semibold">Axis</span>
                                    <span className="font-medium text-slate-800">{eyeExam.odAxis || '-'}</span>
                                </div>
                            </div>
                            <div className="flex gap-4 text-sm mt-3 border-t border-dashed pt-3">
                                <div className="flex-1">
                                    <span className="text-xs text-slate-500">Distance VA:</span>{' '}
                                    <span className="font-medium">{eyeExam.odVa || '-'}</span>
                                </div>
                                <div className="flex-1">
                                    <span className="text-xs text-slate-500">Near VA:</span>{' '}
                                    <span className="font-medium">{eyeExam.odNearVa || '-'}</span>
                                </div>
                            </div>
                        </div>
                    </div>

                    {/* Left Eye (OS) */}
                    <div>
                        <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-4 flex items-center gap-2">
                            <span className="w-2 h-2 rounded-full bg-emerald-500"></span>
                            Left Eye (OS)
                        </h4>
                        <div className="space-y-3">
                            <div className="grid grid-cols-3 gap-2 text-sm">
                                <div className="bg-slate-50 p-2 rounded border border-slate-100">
                                    <span className="block text-[10px] text-slate-400 uppercase font-semibold">Sph</span>
                                    <span className="font-medium text-slate-800">{eyeExam.osSph || '-'}</span>
                                </div>
                                <div className="bg-slate-50 p-2 rounded border border-slate-100">
                                    <span className="block text-[10px] text-slate-400 uppercase font-semibold">Cyl</span>
                                    <span className="font-medium text-slate-800">{eyeExam.osCyl || '-'}</span>
                                </div>
                                <div className="bg-slate-50 p-2 rounded border border-slate-100">
                                    <span className="block text-[10px] text-slate-400 uppercase font-semibold">Axis</span>
                                    <span className="font-medium text-slate-800">{eyeExam.osAxis || '-'}</span>
                                </div>
                            </div>
                            <div className="flex gap-4 text-sm mt-3 border-t border-dashed pt-3">
                                <div className="flex-1">
                                    <span className="text-xs text-slate-500">Distance VA:</span>{' '}
                                    <span className="font-medium">{eyeExam.osVa || '-'}</span>
                                </div>
                                <div className="flex-1">
                                    <span className="text-xs text-slate-500">Near VA:</span>{' '}
                                    <span className="font-medium">{eyeExam.osNearVa || '-'}</span>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>

                {/* Additional Clinical Findings */}
                {(eyeExam.iop || eyeExam.slitLamp || eyeExam.fundus) && (
                    <div className="mt-6 pt-4 border-t border-slate-100 grid grid-cols-1 md:grid-cols-3 gap-4">
                        {eyeExam.iop && (
                            <div>
                                <span className="block text-[10px] text-slate-400 uppercase font-bold mb-1">Intraocular Pressure (IOP)</span>
                                <p className="text-sm text-slate-800">{eyeExam.iop}</p>
                            </div>
                        )}
                        {eyeExam.slitLamp && (
                            <div>
                                <span className="block text-[10px] text-slate-400 uppercase font-bold mb-1">Slit Lamp Exam</span>
                                <p className="text-sm text-slate-800">{eyeExam.slitLamp}</p>
                            </div>
                        )}
                        {eyeExam.fundus && (
                            <div>
                                <span className="block text-[10px] text-slate-400 uppercase font-bold mb-1">Fundus Examination</span>
                                <p className="text-sm text-slate-800">{eyeExam.fundus}</p>
                            </div>
                        )}
                    </div>
                )}
            </div>
        </div>
    );
}
