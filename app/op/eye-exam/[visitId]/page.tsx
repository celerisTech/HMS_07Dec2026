'use client';

import { useState, useEffect, Suspense } from 'react';
import { useParams, useRouter, useSearchParams } from 'next/navigation';
import { ArrowLeft, Save, Eye, Glasses, RefreshCcw } from 'lucide-react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { toast } from 'sonner';
import StandardHeader from '@/app/components/StandardHeader';
import { eyeExamService, EyeExamination, OpticalPrescription } from '@/lib/services/eye-exam.service';
import { eyeExaminationSchema, opticalPrescriptionSchema } from '@/lib/validations/eye-exam';
import { opVisitService } from '@/lib/services/op-visit.service';

function EyeExamPageContent() {
    const params = useParams();
    const router = useRouter();
    const searchParams = useSearchParams();
    const visitId = params.visitId as string;
    
    const [activeTab, setActiveTab] = useState<'EXAM' | 'PRESCRIPTION'>(
        searchParams.get('tab') === 'prescription' ? 'PRESCRIPTION' : 'EXAM'
    );
    
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const [visit, setVisit] = useState<any>(null);
    const [examId, setExamId] = useState<string | null>(null);
    const [rxId, setRxId] = useState<string | null>(null);

    const examForm = useForm({
        resolver: zodResolver(eyeExaminationSchema),
        defaultValues: {
            opVisitId: visitId,
            odSph: '', odCyl: '', odAxis: '', odVa: '', odNearVa: '',
            osSph: '', osCyl: '', osAxis: '', osVa: '', osNearVa: '',
            iop: '', slitLamp: '', fundus: '',
        }
    });

    const rxForm = useForm({
        resolver: zodResolver(opticalPrescriptionSchema),
        defaultValues: {
            opVisitId: visitId,
            prescriptionType: 'SPECTACLE',
            odSph: '', odCyl: '', odAxis: '', odAdd: '',
            osSph: '', osCyl: '', osAxis: '', osAdd: '',
            pdDistance: '', notes: '',
        }
    });

    useEffect(() => {
        if (visitId) {
            fetchData();
        }
    }, [visitId]);

    const fetchData = async () => {
        setLoading(true);
        try {
            // Fetch visit details to show patient name
            const vData = await opVisitService.getVisitById(visitId);
            setVisit(vData);

            // Fetch existing exam
            const examData = await eyeExamService.getExam(visitId);
            if (examData) {
                setExamId(examData.id);
                examForm.reset(examData as any);
            }

            // Fetch existing Rx
            const rxData = await eyeExamService.getOpticalPrescription(visitId);
            if (rxData) {
                setRxId(rxData.id);
                rxForm.reset(rxData as any);
            }
        } catch (error) {
            console.error('Error fetching data:', error);
            toast.error('Failed to load patient records');
        } finally {
            setLoading(false);
        }
    };

    const copyFromExam = () => {
        const currentExam = examForm.getValues();
        rxForm.setValue('odSph', currentExam.odSph || '');
        rxForm.setValue('odCyl', currentExam.odCyl || '');
        rxForm.setValue('odAxis', currentExam.odAxis || '');
        
        rxForm.setValue('osSph', currentExam.osSph || '');
        rxForm.setValue('osCyl', currentExam.osCyl || '');
        rxForm.setValue('osAxis', currentExam.osAxis || '');
        
        toast.success('Values copied from Refraction exam');
    };

    const onExamSubmit = async (data: any) => {
        setSaving(true);
        try {
            const res = await eyeExamService.saveExam(visitId, data);
            if (res.success) {
                toast.success('Examination findings saved');
                if (res.data?.id) setExamId(res.data.id);
            } else {
                toast.error(res.error || 'Failed to save examination');
            }
        } catch (error) {
            toast.error('Unexpected error occurred');
        } finally {
            setSaving(false);
        }
    };

    const onRxSubmit = async (data: any) => {
        setSaving(true);
        try {
            const res = await eyeExamService.saveOpticalPrescription(visitId, data);
            if (res.success) {
                toast.success('Optical prescription saved');
                if (res.data?.id) setRxId(res.data.id);
                // Optionally redirect back to visit
                setTimeout(() => {
                    router.push(`/op/visits/${visitId}`);
                }, 1000);
            } else {
                toast.error(res.error || 'Failed to save prescription');
            }
        } catch (error) {
            toast.error('Unexpected error occurred');
        } finally {
            setSaving(false);
        }
    };

    if (loading) {
        return (
            <div className="min-h-screen bg-slate-50 flex items-center justify-center">
                <p className="text-slate-500 font-medium">Loading patient records...</p>
            </div>
        );
    }

    return (
        <div className="min-h-screen bg-slate-50 pb-20">
            <StandardHeader />
            
            <main className="max-w-5xl mx-auto px-6 py-8">
                {/* Header */}
                <div className="flex items-center justify-between mb-8">
                    <div className="flex items-center gap-4">
                        <button
                            onClick={() => router.back()}
                            className="p-2 bg-white border border-slate-200 text-slate-600 rounded-lg shadow-sm hover:bg-slate-50 transition-colors"
                        >
                            <ArrowLeft size={18} />
                        </button>
                        <div>
                            <h1 className="text-2xl font-bold text-slate-900 tracking-tight flex items-center gap-2">
                                Refraction & Optical
                            </h1>
                            {visit && (
                                <p className="text-slate-500 text-sm mt-1 flex items-center gap-2">
                                    <span className="font-semibold text-indigo-600">{visit.patient.patientId}</span>
                                    <span>•</span>
                                    <span>{visit.patient.firstName} {visit.patient.lastName}</span>
                                    <span>•</span>
                                    <span>Token: {visit.tokenNumber}</span>
                                </p>
                            )}
                        </div>
                    </div>
                </div>

                {/* Tabs */}
                <div className="bg-white rounded-xl shadow-sm border border-slate-200 overflow-hidden mb-6">
                    <div className="flex border-b border-slate-200">
                        <button
                            onClick={() => setActiveTab('EXAM')}
                            className={`flex flex-col items-center justify-center gap-2 py-4 px-6 flex-1 text-sm font-bold transition-colors ${
                                activeTab === 'EXAM'
                                    ? 'bg-indigo-50/50 text-indigo-600 border-b-2 border-indigo-600'
                                    : 'bg-white text-slate-500 hover:bg-slate-50'
                            }`}
                        >
                            <Eye size={20} />
                            Eye Examination
                        </button>
                        <button
                            onClick={() => setActiveTab('PRESCRIPTION')}
                            className={`flex flex-col items-center justify-center gap-2 py-4 px-6 flex-1 text-sm font-bold transition-colors border-l border-slate-200 ${
                                activeTab === 'PRESCRIPTION'
                                    ? 'bg-emerald-50/50 text-emerald-600 border-b-2 border-emerald-600'
                                    : 'bg-white text-slate-500 hover:bg-slate-50'
                            }`}
                        >
                            <Glasses size={20} />
                            Optical Prescription
                        </button>
                    </div>
                </div>

                <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-6 md:p-8">
                    {/* EXAM FORM */}
                    {activeTab === 'EXAM' && (
                        <form onSubmit={examForm.handleSubmit(onExamSubmit)} className="space-y-8 animate-in fade-in duration-300">
                            {/* Visual Acuity & Refraction */}
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                                {/* OD */}
                                <div className="space-y-4">
                                    <h3 className="text-sm font-bold uppercase tracking-widest text-slate-400 border-b border-slate-100 pb-2 flex items-center gap-2">
                                        <span className="w-2 h-2 rounded-full bg-blue-500"></span> Right Eye (OD)
                                    </h3>
                                    <div className="grid grid-cols-2 gap-4">
                                        <div>
                                            <label className="block text-xs font-semibold text-slate-600 mb-1">Sph</label>
                                            <input {...examForm.register('odSph')} className="w-full form-input bg-slate-50 border-slate-200 rounded-lg text-sm font-bold text-slate-900 placeholder:text-slate-400" placeholder="-1.25" />
                                        </div>
                                        <div>
                                            <label className="block text-xs font-semibold text-slate-600 mb-1">Cyl</label>
                                            <input {...examForm.register('odCyl')} className="w-full form-input bg-slate-50 border-slate-200 rounded-lg text-sm font-bold text-slate-900 placeholder:text-slate-400" placeholder="-0.50" />
                                        </div>
                                        <div>
                                            <label className="block text-xs font-semibold text-slate-600 mb-1">Axis</label>
                                            <input {...examForm.register('odAxis')} className="w-full form-input bg-slate-50 border-slate-200 rounded-lg text-sm font-bold text-slate-900 placeholder:text-slate-400" placeholder="180" />
                                        </div>
                                    </div>
                                    <div className="grid grid-cols-2 gap-4 pt-2">
                                        <div>
                                            <label className="block text-xs font-semibold text-slate-600 mb-1">Distance VA</label>
                                            <input {...examForm.register('odVa')} className="w-full form-input bg-slate-50 border-slate-200 rounded-lg text-sm font-bold text-slate-900 placeholder:text-slate-400" placeholder="6/6" />
                                        </div>
                                        <div>
                                            <label className="block text-xs font-semibold text-slate-600 mb-1">Near VA</label>
                                            <input {...examForm.register('odNearVa')} className="w-full form-input bg-slate-50 border-slate-200 rounded-lg text-sm font-bold text-slate-900 placeholder:text-slate-400" placeholder="N6" />
                                        </div>
                                    </div>
                                </div>

                                {/* OS */}
                                <div className="space-y-4">
                                    <h3 className="text-sm font-bold uppercase tracking-widest text-slate-400 border-b border-slate-100 pb-2 flex items-center gap-2">
                                        <span className="w-2 h-2 rounded-full bg-emerald-500"></span> Left Eye (OS)
                                    </h3>
                                    <div className="grid grid-cols-2 gap-4">
                                        <div>
                                            <label className="block text-xs font-semibold text-slate-600 mb-1">Sph</label>
                                            <input {...examForm.register('osSph')} className="w-full form-input bg-slate-50 border-slate-200 rounded-lg text-sm font-bold text-slate-900 placeholder:text-slate-400" placeholder="-1.50" />
                                        </div>
                                        <div>
                                            <label className="block text-xs font-semibold text-slate-600 mb-1">Cyl</label>
                                            <input {...examForm.register('osCyl')} className="w-full form-input bg-slate-50 border-slate-200 rounded-lg text-sm font-bold text-slate-900 placeholder:text-slate-400" placeholder="-0.75" />
                                        </div>
                                        <div>
                                            <label className="block text-xs font-semibold text-slate-600 mb-1">Axis</label>
                                            <input {...examForm.register('osAxis')} className="w-full form-input bg-slate-50 border-slate-200 rounded-lg text-sm font-bold text-slate-900 placeholder:text-slate-400" placeholder="170" />
                                        </div>
                                    </div>
                                    <div className="grid grid-cols-2 gap-4 pt-2">
                                        <div>
                                            <label className="block text-xs font-semibold text-slate-600 mb-1">Distance VA</label>
                                            <input {...examForm.register('osVa')} className="w-full form-input bg-slate-50 border-slate-200 rounded-lg text-sm font-bold text-slate-900 placeholder:text-slate-400" placeholder="6/6" />
                                        </div>
                                        <div>
                                            <label className="block text-xs font-semibold text-slate-600 mb-1">Near VA</label>
                                            <input {...examForm.register('osNearVa')} className="w-full form-input bg-slate-50 border-slate-200 rounded-lg text-sm font-bold text-slate-900 placeholder:text-slate-400" placeholder="N6" />
                                        </div>
                                    </div>
                                </div>
                            </div>

                            {/* Additional Findings */}
                            <div className="pt-6 border-t border-slate-100">
                                <h3 className="text-sm font-bold uppercase tracking-widest text-slate-400 mb-4">Additional Clinical Findings</h3>
                                <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                                    <div>
                                        <label className="block text-xs font-semibold text-slate-600 mb-1">IOP (Intraocular Pressure)</label>
                                        <input {...examForm.register('iop')} className="w-full form-input bg-slate-50 border-slate-200 rounded-lg text-sm font-bold text-slate-900 placeholder:text-slate-400" placeholder="OD: 15 / OS: 16 mmHg" />
                                    </div>
                                    <div>
                                        <label className="block text-xs font-semibold text-slate-600 mb-1">Slit Lamp Exam</label>
                                        <input {...examForm.register('slitLamp')} className="w-full form-input bg-slate-50 border-slate-200 rounded-lg text-sm font-bold text-slate-900 placeholder:text-slate-400" placeholder="WNL" />
                                    </div>
                                    <div>
                                        <label className="block text-xs font-semibold text-slate-600 mb-1">Fundus Examination</label>
                                        <input {...examForm.register('fundus')} className="w-full form-input bg-slate-50 border-slate-200 rounded-lg text-sm font-bold text-slate-900 placeholder:text-slate-400" placeholder="Normal macula" />
                                    </div>
                                </div>
                            </div>

                            <div className="flex justify-end pt-4 gap-4">
                                <button
                                    type="submit"
                                    disabled={saving}
                                    className="px-8 py-3 bg-indigo-600 text-white rounded-xl text-sm font-semibold hover:bg-indigo-700 shadow-md transition-all active:scale-95 disabled:opacity-50 flex items-center gap-2"
                                >
                                    <Save size={18} />
                                    Save Findings
                                </button>
                                <button
                                    type="button"
                                    onClick={() => setActiveTab('PRESCRIPTION')}
                                    className="px-6 py-3 bg-emerald-50 text-emerald-700 rounded-xl text-sm font-semibold hover:bg-emerald-100 border border-emerald-200 transition-all flex items-center gap-2"
                                >
                                    Proceed to Rx <ArrowLeft size={18} className="rotate-180" />
                                </button>
                            </div>
                        </form>
                    )}

                    {/* RX FORM */}
                    {activeTab === 'PRESCRIPTION' && (
                        <form onSubmit={rxForm.handleSubmit(onRxSubmit)} className="space-y-8 animate-in fade-in duration-300">
                            
                            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-2">
                                <div className="w-full sm:w-auto">
                                    <label className="block text-xs font-semibold text-slate-600 mb-1">Lens Type</label>
                                    <select {...rxForm.register('prescriptionType')} className="w-full sm:w-64 form-select bg-slate-50 border-slate-200 rounded-lg text-sm font-medium focus:ring-emerald-500 focus:border-emerald-500">
                                        <option value="SPECTACLE">Spectacles (Glasses)</option>
                                        <option value="CONTACT_LENS">Contact Lenses</option>
                                    </select>
                                </div>

                                <button
                                    type="button"
                                    onClick={copyFromExam}
                                    className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg text-sm font-medium transition-colors flex items-center gap-2"
                                >
                                    <RefreshCcw size={14} /> Copy from Refraction
                                </button>
                            </div>

                            <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                                {/* OD */}
                                <div className="space-y-4">
                                    <h3 className="text-sm font-bold uppercase tracking-widest text-slate-400 border-b border-slate-100 pb-2 flex items-center gap-2">
                                        <span className="w-2 h-2 rounded-full bg-blue-500"></span> Right Eye (OD)
                                    </h3>
                                    <div className="grid grid-cols-2 gap-4">
                                        <div>
                                            <label className="block text-xs font-semibold text-slate-600 mb-1">Sph</label>
                                            <input {...rxForm.register('odSph')} className="w-full form-input bg-slate-50 border-slate-200 rounded-lg text-sm font-bold text-slate-900 placeholder:text-slate-400" placeholder="-1.25" />
                                        </div>
                                        <div>
                                            <label className="block text-xs font-semibold text-slate-600 mb-1">Cyl</label>
                                            <input {...rxForm.register('odCyl')} className="w-full form-input bg-slate-50 border-slate-200 rounded-lg text-sm font-bold text-slate-900 placeholder:text-slate-400" placeholder="-0.50" />
                                        </div>
                                        <div>
                                            <label className="block text-xs font-semibold text-slate-600 mb-1">Axis</label>
                                            <input {...rxForm.register('odAxis')} className="w-full form-input bg-slate-50 border-slate-200 rounded-lg text-sm font-bold text-slate-900 placeholder:text-slate-400" placeholder="180" />
                                        </div>
                                        <div>
                                            <label className="block text-xs font-semibold text-indigo-600 mb-1">Add (Reading)</label>
                                            <input {...rxForm.register('odAdd')} className="w-full form-input bg-indigo-50/50 border-indigo-200 focus:ring-indigo-500 focus:border-indigo-500 rounded-lg text-sm font-bold text-indigo-900 placeholder:text-indigo-400" placeholder="+1.00" />
                                        </div>
                                    </div>
                                </div>

                                {/* OS */}
                                <div className="space-y-4">
                                    <h3 className="text-sm font-bold uppercase tracking-widest text-slate-400 border-b border-slate-100 pb-2 flex items-center gap-2">
                                        <span className="w-2 h-2 rounded-full bg-emerald-500"></span> Left Eye (OS)
                                    </h3>
                                    <div className="grid grid-cols-2 gap-4">
                                        <div>
                                            <label className="block text-xs font-semibold text-slate-600 mb-1">Sph</label>
                                            <input {...rxForm.register('osSph')} className="w-full form-input bg-slate-50 border-slate-200 rounded-lg text-sm font-bold text-slate-900 placeholder:text-slate-400" placeholder="-1.50" />
                                        </div>
                                        <div>
                                            <label className="block text-xs font-semibold text-slate-600 mb-1">Cyl</label>
                                            <input {...rxForm.register('osCyl')} className="w-full form-input bg-slate-50 border-slate-200 rounded-lg text-sm font-bold text-slate-900 placeholder:text-slate-400" placeholder="-0.75" />
                                        </div>
                                        <div>
                                            <label className="block text-xs font-semibold text-slate-600 mb-1">Axis</label>
                                            <input {...rxForm.register('osAxis')} className="w-full form-input bg-slate-50 border-slate-200 rounded-lg text-sm font-bold text-slate-900 placeholder:text-slate-400" placeholder="170" />
                                        </div>
                                        <div>
                                            <label className="block text-xs font-semibold text-indigo-600 mb-1">Add (Reading)</label>
                                            <input {...rxForm.register('osAdd')} className="w-full form-input bg-indigo-50/50 border-indigo-200 focus:ring-indigo-500 focus:border-indigo-500 rounded-lg text-sm font-bold text-indigo-900 placeholder:text-indigo-400" placeholder="+1.00" />
                                        </div>
                                    </div>
                                </div>
                            </div>

                            <div className="pt-6 border-t border-slate-100">
                                <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                                    <div>
                                         <label className="block text-xs font-semibold text-slate-600 mb-1">Pupillary Distance (PD)</label>
                                         <div className="relative">
                                             <input {...rxForm.register('pdDistance')} className="w-full form-input bg-slate-50 border-slate-200 rounded-lg text-sm font-bold text-slate-900 placeholder:text-slate-400 pr-12" placeholder="62" />
                                             <span className="absolute right-4 top-1/2 -translate-y-1/2 text-slate-400 text-xs font-bold uppercase">mm</span>
                                         </div>
                                     </div>
                                     <div>
                                         <label className="block text-xs font-semibold text-slate-600 mb-1">Instructions / Notes</label>
                                         <textarea {...rxForm.register('notes')} className="w-full form-input bg-slate-50 border-slate-200 rounded-lg text-sm font-medium text-slate-900 placeholder:text-slate-400 resize-none h-10" placeholder="e.g. Constant wear, Anti-glare coating..." />
                                     </div>
                                 </div>
                             </div>

                            <div className="flex justify-end pt-4 border-t border-slate-200 mt-8">
                                <button
                                    type="submit"
                                    disabled={saving}
                                    className="px-8 py-3 bg-emerald-600 text-white rounded-xl text-sm font-semibold hover:bg-emerald-700 shadow-md shadow-emerald-200 transition-all active:scale-95 disabled:opacity-50 flex items-center gap-2"
                                >
                                    <Glasses size={18} />
                                    Complete & Issue Rx
                                </button>
                            </div>
                        </form>
                    )}
                </div>
            </main>
        </div>
    );
}


export default function EyeExamPage() {
    return (
        <Suspense fallback={
            <div className="min-h-screen bg-slate-50 flex items-center justify-center">
                <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-teal-600"></div>
            </div>
        }>
            <EyeExamPageContent />
        </Suspense>
    );
}
