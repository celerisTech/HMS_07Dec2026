'use client';

import { useState, useEffect } from 'react';
import { Eye, Glasses, Save, RefreshCcw, ArrowRight, CheckCircle2 } from 'lucide-react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { toast } from 'sonner';
import { eyeExamService } from '@/lib/services/eye-exam.service';
import { eyeExaminationSchema, opticalPrescriptionSchema } from '@/lib/validations/eye-exam';

interface EyeDiagnosticFulfillmentProps {
  visitId: string;
  testType?: string;
  onCompleteAction: (summary: string) => void;
  onCancelAction?: () => void;
}

export default function EyeDiagnosticFulfillment({ visitId, testType, onCompleteAction, onCancelAction }: EyeDiagnosticFulfillmentProps) {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  // Determine available tabs based on testType
  const scanType = testType?.toLowerCase() || '';
  // 'Eye Examination' should only show exam. 'Optical Prescription' should only show Rx.
  // 'Eye' (generic) or empty should show both.
  const isGenericEye = scanType === 'eye';
  const showExamTab = scanType.includes('refraction') || scanType.includes('examination') || isGenericEye || scanType === '';
  const showRxTab = scanType.includes('optical') || scanType.includes('prescription') || isGenericEye || scanType === '';

  const [activeTab, setActiveTab] = useState<'EXAM' | 'PRESCRIPTION'>(
    showExamTab ? 'EXAM' : 'PRESCRIPTION'
  );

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
    async function loadData() {
      setLoading(true);
      try {
        const examData = await eyeExamService.getExam(visitId);
        if (examData) examForm.reset(examData as any);

        const rxData = await eyeExamService.getOpticalPrescription(visitId);
        if (rxData) rxForm.reset(rxData as any);
      } catch (error) {
        console.error('Failed to load eye data:', error);
      } finally {
        setLoading(false);
      }
    }
    loadData();
  }, [visitId]);

  const copyFromExam = () => {
    const currentExam = examForm.getValues();
    rxForm.setValue('odSph', currentExam.odSph || '');
    rxForm.setValue('odCyl', currentExam.odCyl || '');
    rxForm.setValue('odAxis', currentExam.odAxis || '');
    rxForm.setValue('osSph', currentExam.osSph || '');
    rxForm.setValue('osCyl', currentExam.osCyl || '');
    rxForm.setValue('osAxis', currentExam.osAxis || '');
    toast.success('Values copied from Refraction');
  };

  const handleFinish = async () => {
    setSaving(true);
    try {
      // 1. Save Exam Findings
      const examValues = examForm.getValues();
      await eyeExamService.saveExam(visitId, examValues);
      
      // 2. Save Optical Prescription
      const rxValues = rxForm.getValues();
      await eyeExamService.saveOpticalPrescription(visitId, rxValues as any);
      
      // 3. Collect a summary for the diagnostic result
      // Improved summary to include VA
      const summary = `RE: ${examValues.odSph || 'Pl'} / ${examValues.odCyl || '0.00'} (VA: ${examValues.odVa || 'N/A'}). LE: ${examValues.osSph || 'Pl'} / ${examValues.osCyl || '0.00'} (VA: ${examValues.osVa || 'N/A'}). IOP: ${examValues.iop || 'N/A'}`;
      
      toast.success('Eye Assessment Workflow Completed & Saved');
      onCompleteAction(summary);
    } catch (e) {
      console.error('Finalize error:', e);
      toast.error('Failed to finalize assessments');
    } finally {
      setSaving(false);
    }
  };

  const saveExam = async () => {
    setSaving(true);
    try {
      const res = await eyeExamService.saveExam(visitId, examForm.getValues());
      if (res.success) toast.success('Eye Exam findings saved');
    } catch (e) {
      toast.error('Failed to save exam');
    } finally {
      setSaving(false);
    }
  };

  const saveRx = async () => {
    setSaving(true);
    try {
      const res = await eyeExamService.saveOpticalPrescription(visitId, rxForm.getValues() as any);
      if (res.success) toast.success('Optical Prescription saved');
    } catch (e) {
      toast.error('Failed to save Rx');
    } finally {
      setSaving(false);
    }
  };

  if (loading) return <div className="p-8 text-center text-slate-500">Loading assessments...</div>;

  return (
    <div className="space-y-6">
      {/* Tab Switcher - Only show if both tabs are available */}
      {showExamTab && showRxTab && (
        <div className="flex bg-slate-100 p-1 rounded-2xl gap-1">
          <button
            onClick={() => setActiveTab('EXAM')}
            className={`flex-1 flex items-center justify-center gap-2 py-2.5 rounded-xl text-xs font-bold transition-all ${activeTab === 'EXAM' ? 'bg-white text-indigo-600 shadow-sm' : 'text-slate-500 hover:text-slate-700'}`}
          >
            <Eye size={16} /> Refraction Exam
          </button>
          <button
            onClick={() => setActiveTab('PRESCRIPTION')}
            className={`flex-1 flex items-center justify-center gap-2 py-2.5 rounded-xl text-xs font-bold transition-all ${activeTab === 'PRESCRIPTION' ? 'bg-white text-emerald-600 shadow-sm' : 'text-slate-500 hover:text-slate-700'}`}
          >
            <Glasses size={16} /> Optical Rx
          </button>
        </div>
      )}

      <div className="bg-slate-50/50 rounded-2xl border border-slate-100 p-6">
        {activeTab === 'EXAM' ? (
          <div className="space-y-6 animate-in fade-in duration-300">
            {/* 6/6 and Clinical Fields from Image 1 */}
            <div className="grid grid-cols-2 gap-8">
              <div className="space-y-4">
                <h4 className="text-[10px] font-bold uppercase tracking-widest text-slate-600">Right Eye (OD)</h4>
                <div className="grid grid-cols-3 gap-2">
                  <div>
                    <label className="block text-[9px] text-slate-600 uppercase font-bold mb-1">Sph</label>
                    <input {...examForm.register('odSph')} placeholder="-1.25" className="w-full p-2 bg-white border border-slate-300 rounded-lg text-sm font-bold text-slate-900 placeholder:text-slate-400 focus:ring-2 focus:ring-blue-500 focus:border-blue-500 focus:outline-none shadow-2xs" />
                  </div>
                  <div>
                    <label className="block text-[9px] text-slate-600 uppercase font-bold mb-1">Cyl</label>
                    <input {...examForm.register('odCyl')} placeholder="-0.50" className="w-full p-2 bg-white border border-slate-300 rounded-lg text-sm font-bold text-slate-900 placeholder:text-slate-400 focus:ring-2 focus:ring-blue-500 focus:border-blue-500 focus:outline-none shadow-2xs" />
                  </div>
                  <div>
                    <label className="block text-[9px] text-slate-600 uppercase font-bold mb-1">Axis</label>
                    <input {...examForm.register('odAxis')} placeholder="180" className="w-full p-2 bg-white border border-slate-300 rounded-lg text-sm font-bold text-slate-900 placeholder:text-slate-400 focus:ring-2 focus:ring-blue-500 focus:border-blue-500 focus:outline-none shadow-2xs" />
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block text-[9px] text-slate-600 uppercase font-bold mb-1">Distance VA</label>
                    <input {...examForm.register('odVa')} placeholder="6/6" className="w-full p-2 bg-white border border-slate-300 rounded-lg text-sm font-bold text-slate-900 placeholder:text-slate-400 focus:ring-2 focus:ring-blue-500 focus:border-blue-500 focus:outline-none shadow-2xs" />
                  </div>
                  <div>
                    <label className="block text-[9px] text-slate-600 uppercase font-bold mb-1">Near VA</label>
                    <input {...examForm.register('odNearVa')} placeholder="N6" className="w-full p-2 bg-white border border-slate-300 rounded-lg text-sm font-bold text-slate-900 placeholder:text-slate-400 focus:ring-2 focus:ring-blue-500 focus:border-blue-500 focus:outline-none shadow-2xs" />
                  </div>
                </div>
              </div>
              <div className="space-y-4">
                <h4 className="text-[10px] font-bold uppercase tracking-widest text-slate-600">Left Eye (OS)</h4>
                <div className="grid grid-cols-3 gap-2">
                  <div>
                    <label className="block text-[9px] text-slate-600 uppercase font-bold mb-1">Sph</label>
                    <input {...examForm.register('osSph')} placeholder="-1.50" className="w-full p-2 bg-white border border-slate-300 rounded-lg text-sm font-bold text-slate-900 placeholder:text-slate-400 focus:ring-2 focus:ring-blue-500 focus:border-blue-500 focus:outline-none shadow-2xs" />
                  </div>
                  <div>
                    <label className="block text-[9px] text-slate-600 uppercase font-bold mb-1">Cyl</label>
                    <input {...examForm.register('osCyl')} placeholder="-0.75" className="w-full p-2 bg-white border border-slate-300 rounded-lg text-sm font-bold text-slate-900 placeholder:text-slate-400 focus:ring-2 focus:ring-blue-500 focus:border-blue-500 focus:outline-none shadow-2xs" />
                  </div>
                  <div>
                    <label className="block text-[9px] text-slate-600 uppercase font-bold mb-1">Axis</label>
                    <input {...examForm.register('osAxis')} placeholder="170" className="w-full p-2 bg-white border border-slate-300 rounded-lg text-sm font-bold text-slate-900 placeholder:text-slate-400 focus:ring-2 focus:ring-blue-500 focus:border-blue-500 focus:outline-none shadow-2xs" />
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block text-[9px] text-slate-600 uppercase font-bold mb-1">Distance VA</label>
                    <input {...examForm.register('osVa')} placeholder="6/6" className="w-full p-2 bg-white border border-slate-300 rounded-lg text-sm font-bold text-slate-900 placeholder:text-slate-400 focus:ring-2 focus:ring-blue-500 focus:border-blue-500 focus:outline-none shadow-2xs" />
                  </div>
                  <div>
                    <label className="block text-[9px] text-slate-600 uppercase font-bold mb-1">Near VA</label>
                    <input {...examForm.register('osNearVa')} placeholder="N6" className="w-full p-2 bg-white border border-slate-300 rounded-lg text-sm font-bold text-slate-900 placeholder:text-slate-400 focus:ring-2 focus:ring-blue-500 focus:border-blue-500 focus:outline-none shadow-2xs" />
                  </div>
                </div>
              </div>
            </div>

            {/* Additional Clinical Findings */}
            <div className="pt-6 border-t border-slate-100 space-y-4">
              <h4 className="text-xs font-bold text-slate-900 uppercase tracking-wide">Additional Clinical Findings</h4>
              <div className="grid grid-cols-3 gap-4">
                <div>
                  <label className="block text-[10px] font-bold text-slate-600 uppercase mb-1">IOP (Intraocular Pressure)</label>
                  <input {...examForm.register('iop')} placeholder="OD: 15 / OS: 16 mmHg" className="w-full p-2.5 bg-white border border-slate-300 rounded-xl text-sm font-bold text-slate-900 placeholder:text-slate-400 outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500 shadow-2xs" />
                </div>
                <div>
                  <label className="block text-[10px] font-bold text-slate-600 uppercase mb-1">Slit Lamp Exam</label>
                  <input {...examForm.register('slitLamp')} placeholder="WNL" className="w-full p-2.5 bg-white border border-slate-300 rounded-xl text-sm font-bold text-slate-900 placeholder:text-slate-400 outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500 shadow-2xs" />
                </div>
                <div>
                  <label className="block text-[10px] font-bold text-slate-600 uppercase mb-1">Fundus Examination</label>
                  <input {...examForm.register('fundus')} placeholder="Normal macula" className="w-full p-2.5 bg-white border border-slate-300 rounded-xl text-sm font-bold text-slate-900 placeholder:text-slate-400 outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500 shadow-2xs" />
                </div>
              </div>
            </div>
            
            <div className="flex justify-between items-center pt-4 border-t border-slate-100">
              <button 
                type="button"
                onClick={saveExam} 
                disabled={saving} 
                className="px-6 py-3 bg-indigo-600 text-white rounded-xl text-[13px] font-bold hover:bg-indigo-700 shadow-lg shadow-indigo-100 transition-all flex items-center gap-2"
              >
                <Save size={16} /> Save Findings
              </button>
              {showRxTab && (
                <button 
                  type="button"
                  onClick={() => setActiveTab('PRESCRIPTION')} 
                  className="px-6 py-3 bg-white border border-slate-200 text-slate-700 rounded-xl text-[13px] font-bold hover:bg-slate-50 transition-all flex items-center gap-2"
                >
                  Proceed To Rx <ArrowRight size={16} className="text-emerald-500" />
                </button>
              )}
              {!showRxTab && (
                 <button 
                    type="button"
                    onClick={handleFinish} 
                    disabled={saving}
                    className="px-6 py-3 bg-emerald-600 text-white rounded-xl text-[13px] font-bold hover:bg-emerald-700 shadow-lg shadow-emerald-100 transition-all flex items-center gap-2"
                 >
                    <CheckCircle2 size={16} /> Finalize Diagnostic Order
                 </button>
              )}
            </div>
          </div>
        ) : (
          <div className="space-y-6 animate-in fade-in duration-300">
            <div className="flex items-center justify-between">
              <select {...rxForm.register('prescriptionType')} className="bg-white border border-slate-300 rounded-lg text-xs font-bold p-2 text-slate-900 focus:ring-2 focus:ring-blue-500 focus:border-blue-500 focus:outline-none">
                <option value="SPECTACLE">Spectacles</option>
                <option value="CONTACT_LENS">Contact Lens</option>
              </select>
              <button onClick={copyFromExam} className="flex items-center gap-1.5 text-[10px] font-bold text-slate-600 hover:text-slate-900 transition-colors">
                <RefreshCcw size={12} /> Sync from Exam
              </button>
            </div>

            <div className="grid grid-cols-2 gap-8">
              <div className="space-y-4">
                <h4 className="text-[10px] font-bold uppercase tracking-widest text-slate-600">Right Eye (OD)</h4>
                <div className="grid grid-cols-4 gap-2">
                  <input {...rxForm.register('odSph')} placeholder="Sph" className="w-full p-1.5 bg-white border border-slate-300 rounded-lg text-sm font-bold text-slate-900 placeholder:text-slate-400 focus:ring-2 focus:ring-blue-500 focus:border-blue-500 focus:outline-none shadow-2xs" />
                  <input {...rxForm.register('odCyl')} placeholder="Cyl" className="w-full p-1.5 bg-white border border-slate-300 rounded-lg text-sm font-bold text-slate-900 placeholder:text-slate-400 focus:ring-2 focus:ring-blue-500 focus:border-blue-500 focus:outline-none shadow-2xs" />
                  <input {...rxForm.register('odAxis')} placeholder="Axis" className="w-full p-1.5 bg-white border border-slate-300 rounded-lg text-sm font-bold text-slate-900 placeholder:text-slate-400 focus:ring-2 focus:ring-blue-500 focus:border-blue-500 focus:outline-none shadow-2xs" />
                  <input {...rxForm.register('odAdd')} placeholder="Add" className="w-full p-1.5 bg-indigo-50 border border-indigo-200 rounded-lg text-sm font-bold text-indigo-900 placeholder:text-indigo-400 focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 focus:outline-none shadow-2xs" />
                </div>
              </div>
              <div className="space-y-4">
                <h4 className="text-[10px] font-bold uppercase tracking-widest text-slate-600">Left Eye (OS)</h4>
                <div className="grid grid-cols-4 gap-2">
                  <input {...rxForm.register('osSph')} placeholder="Sph" className="w-full p-1.5 bg-white border border-slate-300 rounded-lg text-sm font-bold text-slate-900 placeholder:text-slate-400 focus:ring-2 focus:ring-blue-500 focus:border-blue-500 focus:outline-none shadow-2xs" />
                  <input {...rxForm.register('osCyl')} placeholder="Cyl" className="w-full p-1.5 bg-white border border-slate-300 rounded-lg text-sm font-bold text-slate-900 placeholder:text-slate-400 focus:ring-2 focus:ring-blue-500 focus:border-blue-500 focus:outline-none shadow-2xs" />
                  <input {...rxForm.register('osAxis')} placeholder="Axis" className="w-full p-1.5 bg-white border border-slate-300 rounded-lg text-sm font-bold text-slate-900 placeholder:text-slate-400 focus:ring-2 focus:ring-blue-500 focus:border-blue-500 focus:outline-none shadow-2xs" />
                  <input {...rxForm.register('osAdd')} placeholder="Add" className="w-full p-1.5 bg-indigo-50 border border-indigo-200 rounded-lg text-sm font-bold text-indigo-900 placeholder:text-indigo-400 focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 focus:outline-none shadow-2xs" />
                </div>
              </div>
            </div>

            {/* PD and Notes for Rx */}
            <div className="grid grid-cols-2 gap-8 pt-4 border-t border-slate-100">
              <div>
                <label className="block text-[10px] font-bold text-slate-600 uppercase mb-1">Pupillary Distance (PD)</label>
                <div className="relative">
                  <input {...rxForm.register('pdDistance')} placeholder="62" className="w-full p-2.5 bg-white border border-slate-300 rounded-xl text-sm font-bold text-slate-900 placeholder:text-slate-400 pr-8 focus:ring-2 focus:ring-blue-500 focus:border-blue-500 focus:outline-none shadow-2xs" />
                  <span className="absolute right-3 top-1/2 -translate-y-1/2 text-[10px] font-bold text-slate-400">mm</span>
                </div>
              </div>
              <div>
                <label className="block text-[10px] font-bold text-slate-600 uppercase mb-1">Instructions / Notes</label>
                <input {...rxForm.register('notes')} placeholder="e.g. Constant wear, Anti-glare coating..." className="w-full p-2.5 bg-white border border-slate-300 rounded-xl text-[11px] font-medium text-slate-900 placeholder:text-slate-400 focus:ring-2 focus:ring-blue-500 focus:border-blue-500 focus:outline-none shadow-2xs" />
              </div>
            </div>

            <div className="flex justify-between items-center pt-4 border-t border-slate-100">
              <button type="button" onClick={saveRx} disabled={saving} className="px-4 py-2 bg-emerald-50 text-emerald-600 rounded-lg text-xs font-bold hover:bg-emerald-100 transition-colors flex items-center gap-2">
                <Save size={14} /> Update Rx
              </button>
              <button 
                type="button"
                onClick={handleFinish} 
                disabled={saving}
                className="px-8 py-3 bg-emerald-600 text-white rounded-2xl text-[13px] font-bold shadow-xl shadow-emerald-100 hover:shadow-emerald-200 hover:bg-emerald-700 transition-all flex items-center gap-2"
              >
                <CheckCircle2 size={18} /> Finalize Diagnostic Order
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
