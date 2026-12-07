//app\op\visits\[id]\page.tsx

'use client';

import { useState, useEffect, useMemo } from 'react';
import { useRouter } from 'next/navigation';
import { format } from 'date-fns';
import { ArrowLeft, MessageSquare, Stethoscope, Activity, ChevronRight, Clock, Calendar, Save } from 'lucide-react';
import { toast } from 'sonner';
import PrescriptionList from '@/app/components/prescriptions/PrescriptionList';
import GrowthChart from '@/app/components/charts/GrowthChart';
import DiagnosticOrderForm from '@/app/components/op/DiagnosticOrderForm';
import OpDepartmentSelection from '@/app/components/op/OpDepartmentSelection';
import AIAssistButton from '@/app/components/ai/AIAssistButton';
import { opVisitService } from '@/lib/services/op-visit.service';
import { authService } from '@/lib/services/auth.service';

interface OPVisitDetailsProps {
  visitId: string;
  onBack: () => void;
}

export default function OPVisitDetails({ visitId, onBack }: OPVisitDetailsProps) {
  const router = useRouter();
  const [visit, setVisit] = useState<any>(null);
  const [patientVisits, setPatientVisits] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [currentUser, setCurrentUser] = useState<any>(null);
  const [showDiagnosticForm, setShowDiagnosticForm] = useState(false);
  const [dxChoice, setDxChoice] = useState<'NONE' | 'REQUIRED' | null>(null);
  const [savingConsultation, setSavingConsultation] = useState(false);
  const [showDepartmentSelection, setShowDepartmentSelection] = useState(false);
  const [workflowCreated, setWorkflowCreated] = useState(false);



  useEffect(() => {
    fetchCurrentUser();
    fetchVisitDetails();
  }, [visitId]);


  const fetchCurrentUser = async () => {
    try {
      const user = authService.getCurrentUser();
      if (user) {
        setCurrentUser(user);
      }
    } catch (error) {
      console.error('Error fetching user:', error);
    }
  };


  const fetchVisitDetails = async () => {
    try {
      const visitData = await opVisitService.getVisitById(visitId);

      if (visitData) {
        setVisit(visitData);
        // Fetch all visits for this patient for growth chart
        // Fetch all visits for this patient for growth chart
        if (visitData.patientId) {
          fetchPatientVisits(visitData.patientId);
        }
      } else {
        toast.error('Visit not found');
      }
    } catch (error: any) {
      console.error('Error fetching visit:', error);
      toast.error('Failed to fetch visit details');
    } finally {
      setLoading(false);
    }
  };

  const fetchPatientVisits = async (patientId: string) => {
    try {
      // Fetch all patient visits for growth chart (use large limit to get complete history)
      const response = await fetch(`/api/op/visits?patientId=${patientId}&limit=1000`);
      const result = await response.json();

      if (result.success) {
        setPatientVisits(result.data || []);
      }
    } catch (error: any) {
      console.error('Error fetching patient visits:', error);
    }
  };



  const handleSaveConsultation = async () => {
    if (!visit?.id) return;
    setSavingConsultation(true);
    try {
      const result = await opVisitService.updateVisit(visit.id, {
        chiefComplaint: visit.chiefComplaint,
        diagnosis: visit.diagnosis,
        postDiagnosticSummary: visit.postDiagnosticSummary,
      });

      if (result.success) {
        toast.success('Consultation findings saved successfully');
      } else {
        toast.error(result.error || 'Failed to save findings');
      }
    } catch (error) {
      console.error('Error saving consultation:', error);
      toast.error('An error occurred');
    } finally {
      setSavingConsultation(false);
    }
  };



  // Merge current visit with patient visits for complete Growth Chart data
  const allVisits = useMemo(() => {
    if (!visit) return patientVisits;

    // Check if current visit is already in patientVisits
    const currentVisitExists = patientVisits.some(v => v.id === visit.id);

    if (currentVisitExists) {
      // Update the current visit data in case it changed
      return patientVisits.map(v => v.id === visit.id ? visit : v);
    } else {
      // Add current visit to the visits array
      return [visit, ...patientVisits];
    }
  }, [visit, patientVisits]);



  if (loading) {
    return (
      <div className="flex items-center justify-center p-8">
        <div className="text-gray-500">Loading visit details...</div>
      </div>
    );
  }

  if (!visit) {
    return (
      <div className="flex items-center justify-center p-8">
        <div className="text-red-500">Visit not found</div>
      </div>
    );
  }

  return (
    <div className="mx-auto p-6 min-h-screen bg-white min-h-auto text-gray-900 border border-gray-200 rounded-lg">
      <div className="flex items-center justify-between mb-6 text-gray-900 rounded-lg">
        <div className="flex items-center gap-4">
          <button
            onClick={onBack}
            className="p-2 hover:bg-gray-100 rounded text-gray-900"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
          <h1 className="text-2xl font-bold text-gray-900">OP Visit Details</h1>
        </div>
      </div>

      <div className="bg-white rounded-lg border p-6 space-y-6">
        {/* Patient Information */}
        <div>
          <h2 className="text-lg font-semibold mb-3">Patient Information</h2>
          <div className="grid grid-cols-2 gap-4 text-sm">
            <div>
              <span className="text-gray-600">Name:</span>{' '}
              <span className="font-medium">
                {visit.patient.firstName} {visit.patient.lastName}
              </span>
            </div>
            <div>
              <span className="text-gray-600">Patient ID:</span>{' '}
              <span className="font-medium">{visit.patient.patientId}</span>
            </div>
            <div>
              <span className="text-gray-600">Phone:</span>{' '}
              <span className="font-medium">{visit.patient.phone}</span>
            </div>
            {visit.patient.email && (
              <div>
                <span className="text-gray-600">Email:</span>{' '}
                <span className="font-medium">{visit.patient.email}</span>
              </div>
            )}
          </div>
        </div>

        {/* Patient Vitals */}
        {(visit.weight || visit.bloodPressure || visit.saturation || visit.temperature) && (
          <div>
            <h2 className="text-lg font-semibold mb-3">Patient Vitals</h2>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
              {visit.weight && (
                <div className="bg-blue-50 p-3 rounded-lg border border-blue-100">
                  <span className="block text-xs text-blue-600 uppercase font-semibold mb-1">Weight</span>
                  <span className="text-lg font-bold text-gray-900">{visit.weight} <span className="text-sm font-normal text-gray-600">kg</span></span>
                </div>
              )}
              {visit.bloodPressure && (
                <div className="bg-red-50 p-3 rounded-lg border border-red-100">
                  <span className="block text-xs text-red-600 uppercase font-semibold mb-1">BP</span>
                  <span className="text-lg font-bold text-gray-900">{visit.bloodPressure} <span className="text-sm font-normal text-gray-600">mmHg</span></span>
                </div>
              )}
              {visit.saturation && (
                <div className="bg-green-50 p-3 rounded-lg border border-green-100">
                  <span className="block text-xs text-green-600 uppercase font-semibold mb-1">Saturation</span>
                  <span className="text-lg font-bold text-gray-900">{visit.saturation} <span className="text-sm font-normal text-gray-600">%</span></span>
                </div>
              )}
              {visit.temperature && (
                <div className="bg-orange-50 p-3 rounded-lg border border-orange-100">
                  <span className="block text-xs text-orange-600 uppercase font-semibold mb-1">Temperature</span>
                  <span className="text-lg font-bold text-gray-900">{visit.temperature} <span className="text-sm font-normal text-gray-600">°F</span></span>
                </div>
              )}
            </div>
          </div>
        )}

        {/* Visit Information */}
        <div>
          <h2 className="text-lg font-semibold mb-3">Visit Information</h2>
          <div className="grid grid-cols-2 gap-4 text-sm">
            <div>
              <span className="text-gray-600">Visit Date:</span>{' '}
              <span className="font-medium">
                {format(new Date(visit.visitDate), 'dd MMM yyyy')}
              </span>
            </div>
            <div>
              <span className="text-gray-600">Token Number:</span>{' '}
              <span className="font-medium">{visit.tokenNumber}</span>
            </div>
            <div>
              <span className="text-gray-600">Doctor:</span>{' '}
              <span className="font-medium">
                Dr. {visit.doctor.firstName} {visit.doctor.lastName}
              </span>
            </div>
            {visit.doctor.specialization && (
              <div>
                <span className="text-gray-600">Specialization:</span>{' '}
                <span className="font-medium">{visit.doctor.specialization}</span>
              </div>
            )}
            {/* <div>
              <span className="text-gray-600">Visit Type:</span>{' '}
              <span className="font-medium">{visit.visitType || 'NEW'}</span>
            </div> */}
            <div>
              <span className="text-gray-600">Status:</span>{' '}
              <span
                className={`px-2 py-1 rounded text-xs font-medium ${visit.status === 'COMPLETED'
                  ? 'bg-green-100 text-green-800'
                  : visit.status === 'IN_PROGRESS'
                    ? 'bg-blue-100 text-blue-800'
                    : visit.status === 'CANCELLED'
                      ? 'bg-red-100 text-red-800'
                      : 'bg-gray-100 text-gray-800'
                  }`}
              >
                {visit.status}
              </span>
            </div>
          </div>
        </div>

        {/* Chief Complaint */}
        {/* {visit.chiefComplaint && (
          <div>
            <h2 className="text-lg font-semibold mb-3">Chief Complaint</h2>
            <p className="text-sm text-gray-700 bg-gray-50 p-3 rounded">
              {visit.chiefComplaint}
            </p>
          </div>
        )}

        {/* Notes */}
        {visit.notes && (
          <div>
            <h2 className="text-lg font-semibold mb-3">Nurse Notes</h2>
            <p className="text-sm text-gray-700 bg-gray-50 p-3 rounded italic border border-gray-100">
              "{visit.notes}"
            </p>
          </div>
        )}

        {/* Consultation Section (Universal Access) */}
        {currentUser && (
          <div className="bg-white rounded-3xl shadow-sm border border-slate-200 p-6 space-y-6 transition-all hover:shadow-md">
            <div className="flex items-center justify-between border-b border-slate-100 pb-4">
              <div className="flex items-center gap-4">
                <div className="w-10 h-10 bg-indigo-600 rounded-xl flex items-center justify-center shadow-lg shadow-indigo-200">
                  <Stethoscope className="text-white" size={20} />
                </div>
                <div>
                  <h2 className="text-lg font-semibold text-slate-900 tracking-tight leading-none">Consultation Findings</h2>
                  <p className="text-xs text-slate-500 mt-1">Patient assessment & diagnosis</p>
                </div>
              </div>
              <div className="hidden sm:flex items-center gap-1.5 bg-indigo-50 px-3 py-1.5 rounded-lg border border-indigo-100">
                <Activity size={12} className="text-indigo-500" />
                <span className="text-[10px] font-semibold text-indigo-700">Live Session</span>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="space-y-3 group">
                <div className="flex items-center justify-between ml-1">
                  <div className="flex items-center gap-2">
                    <MessageSquare size={12} className="text-slate-400 group-focus-within:text-indigo-500 transition-colors" />
                    <label className="text-xs font-semibold text-slate-500 group-focus-within:text-indigo-600 transition-colors">Chief Complaint</label>
                  </div>
                  <AIAssistButton
                    fieldName="Chief Complaint"
                    fieldType="CHIEF_COMPLAINT"
                    currentValue={visit?.chiefComplaint || ''}
                    patientContext={{
                      age: visit?.patient?.age,
                      gender: visit?.patient?.gender,
                      bloodPressure: visit?.bloodPressure,
                      saturation: visit?.saturation,
                      temperature: visit?.temperature,
                      weight: visit?.weight,
                    }}
                    onApply={(text) => setVisit({ ...visit, chiefComplaint: text })}
                    compact
                  />
                </div>
                <div className="relative">
                  <textarea
                    value={visit?.chiefComplaint || ''}
                    onChange={(e) => setVisit({ ...visit, chiefComplaint: e.target.value })}
                    className="w-full bg-slate-50 border-slate-200 rounded-2xl p-4 text-sm font-medium focus:ring-4 focus:ring-indigo-50 focus:bg-white focus:border-indigo-400 transition-all text-slate-900 placeholder:text-slate-300 min-h-[80px] resize-none"
                    placeholder="Patient's primary reason for visit..."
                  />
                  <div className="absolute bottom-3 right-3 opacity-10 pointer-events-none">
                    <MessageSquare size={32} className="text-slate-300" />
                  </div>
                </div>
              </div>

              <div className="space-y-3 group">
                <div className="flex items-center justify-between ml-1">
                  <div className="flex items-center gap-2">
                    <Activity size={12} className="text-slate-400 group-focus-within:text-emerald-500 transition-colors" />
                    <label className="text-xs font-semibold text-slate-500 group-focus-within:text-emerald-600 transition-colors">Clinical Diagnosis</label>
                  </div>
                  <AIAssistButton
                    fieldName="Clinical Diagnosis"
                    fieldType="DIAGNOSIS"
                    currentValue={visit?.diagnosis || ''}
                    patientContext={{
                      age: visit?.patient?.age,
                      gender: visit?.patient?.gender,
                      bloodPressure: visit?.bloodPressure,
                      saturation: visit?.saturation,
                      temperature: visit?.temperature,
                      weight: visit?.weight,
                    }}
                    onApply={(text) => setVisit({ ...visit, diagnosis: text })}
                    compact
                  />
                </div>
                <div className="relative">
                  <textarea
                    value={visit?.diagnosis || ''}
                    onChange={(e) => setVisit({ ...visit, diagnosis: e.target.value })}
                    className="w-full bg-slate-50 border-slate-200 rounded-2xl p-4 text-sm font-medium focus:ring-4 focus:ring-emerald-50 focus:bg-white focus:border-emerald-400 transition-all text-slate-900 placeholder:text-slate-300 min-h-[80px] resize-none"
                    placeholder="Document clinical observations & diagnosis..."
                  />
                  <div className="absolute bottom-3 right-3 opacity-10 pointer-events-none">
                    <Activity size={32} className="text-slate-300" />
                  </div>
                </div>
              </div>
            </div>

            <div className="flex justify-end pt-2">
              <button
                onClick={handleSaveConsultation}
                disabled={savingConsultation}
                className="group relative px-8 py-3 bg-slate-900 text-white rounded-xl text-sm font-semibold hover:bg-black shadow-xl shadow-slate-200 transition-all active:scale-95 disabled:opacity-50 flex items-center gap-2.5 overflow-hidden"
              >
                <div className="absolute inset-0 bg-gradient-to-r from-indigo-600/20 to-transparent opacity-0 group-hover:opacity-100 transition-opacity" />
                {savingConsultation ? (
                  <>
                    <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                    <span>Synchronizing...</span>
                  </>
                ) : (
                  <>
                    <Save size={18} className="group-hover:rotate-12 transition-transform" />
                    <span>Save Findings</span>
                    <ChevronRight size={16} className="opacity-50 group-hover:translate-x-1 transition-transform" />
                  </>
                )}
              </button>
            </div>

            {/* Diagnostic Results Section (If any) */}
            {visit.diagnosticOrders && visit.diagnosticOrders.length > 0 && (
              <div className="pt-6 border-t border-slate-100">
                <h3 className="text-lg font-semibold text-slate-900 mb-4 flex items-center gap-2">
                  <span className="bg-emerald-100 text-emerald-700 w-7 h-7 flex items-center justify-center rounded-lg text-xs font-bold">✓</span>
                  Diagnostic Findings
                </h3>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {visit.diagnosticOrders.flatMap((order: any) =>
                    order.items.map((item: any) => (
                      <div key={item.id} className={`p-4 rounded-2xl border transition-all ${item.status === 'COMPLETED' ? 'border-emerald-100 bg-emerald-50/50 shadow-sm' : 'border-slate-100 bg-slate-50 opacity-60'}`}>
                        <div className="flex justify-between items-start mb-2">
                          <div>
                            <p className="text-[10px] font-semibold uppercase tracking-widest text-slate-400 leading-none mb-1">{item.scanType}</p>
                            <h4 className="text-sm font-bold text-slate-900 leading-tight">{item.bodyPart !== 'N/A' ? item.bodyPart : 'General'}</h4>
                          </div>
                          <span className={`text-[10px] font-bold px-2 py-1 rounded-md uppercase tracking-tight ${item.status === 'COMPLETED' ? 'bg-emerald-100 text-emerald-700' : 'bg-slate-200 text-slate-500'}`}>
                            {item.status.replace('_', ' ')}
                          </span>
                        </div>
                        {item.result ? (
                          <div className="mt-3">
                            <p className="text-[10px] font-semibold uppercase tracking-wider text-emerald-600 mb-1 leading-none">Result</p>
                            {(() => {
                              try {
                                const parsed = JSON.parse(item.result);
                                if (typeof parsed === 'object' && parsed !== null) {
                                  const paramsList: any[] = Array.isArray(parsed.parameters)
                                    ? parsed.parameters
                                    : Object.entries(parsed)
                                        .filter(([k, v]) => !['findings', 'impression', 'summary', 'attachmentUrl', 'completedDate', 'scanType', 'testName', 'patientName', 'bodyPart', 'parameters'].includes(k) && !k.endsWith('_unit') && !k.endsWith('_range') && !k.endsWith('_status') && !k.endsWith('_manualStatus') && typeof v !== 'object')
                                        .map(([k, v]) => ({
                                          name: k,
                                          value: String(v),
                                          unit: parsed[`${k}_unit`] || '',
                                          range: parsed[`${k}_range`] || 'Normal Limits',
                                          status: parsed[`${k}_status`] || 'NORMAL'
                                        }));

                                  const impression = typeof parsed.impression === 'string' ? parsed.impression.trim() : typeof parsed.summary === 'string' ? parsed.summary.trim() : '';
                                  const findings = typeof parsed.findings === 'string' ? parsed.findings.trim() : typeof parsed.notes === 'string' ? parsed.notes.trim() : '';

                                  if (paramsList.length > 0 || impression || findings) {
                                    return (
                                      <div className="space-y-2 mt-1">
                                        {paramsList.length > 0 && (
                                          <div className="overflow-x-auto border border-emerald-100 rounded bg-white">
                                            <table className="w-full text-left text-xs">
                                              <thead className="bg-emerald-50 text-[10px] font-bold uppercase tracking-wider text-emerald-900 border-b border-emerald-100">
                                                <tr>
                                                  <th className="py-1 px-2">Parameter</th>
                                                  <th className="py-1 px-2">Value</th>
                                                  <th className="py-1 px-2">Range</th>
                                                  <th className="py-1 px-2 text-center">Status</th>
                                                </tr>
                                              </thead>
                                              <tbody className="divide-y divide-emerald-50 text-[11px]">
                                                {paramsList.map((p: any, pIdx: number) => {
                                                  const pName = typeof p.name === 'object' ? JSON.stringify(p.name) : String(p.name || '');
                                                  const pVal = typeof p.value === 'object' ? JSON.stringify(p.value) : String(p.value || '-');
                                                  const pUnit = typeof p.unit === 'string' ? p.unit : '';
                                                  const pRange = typeof p.range === 'object' ? '-' : String(p.range || '-');
                                                  const pStatus = typeof p.status === 'string' ? p.status : 'NORMAL';

                                                  return (
                                                    <tr key={pIdx}>
                                                      <td className="py-1 px-2 font-bold text-slate-800">{pName}</td>
                                                      <td className="py-1 px-2 font-black text-slate-900">
                                                        {pVal} {pUnit}
                                                      </td>
                                                      <td className="py-1 px-2 text-slate-500 font-mono text-[10px]">{pRange}</td>
                                                      <td className="py-1 px-2 text-center font-bold text-[10px]">
                                                        <span className={`px-1.5 py-0.5 rounded text-[9px] uppercase ${
                                                          pStatus === 'HIGH' ? 'bg-rose-100 text-rose-700' :
                                                          pStatus === 'LOW' ? 'bg-amber-100 text-amber-700' :
                                                          pStatus === 'CRITICAL' ? 'bg-purple-100 text-purple-700' :
                                                          'bg-emerald-100 text-emerald-700'
                                                        }`}>
                                                          {pStatus}
                                                        </span>
                                                      </td>
                                                    </tr>
                                                  );
                                                })}
                                              </tbody>
                                            </table>
                                          </div>
                                        )}
                                        {impression && (
                                          <p className="text-xs text-blue-900 bg-blue-50/70 p-2 rounded border border-blue-100 font-medium">
                                            <span className="font-bold uppercase text-[10px] block text-blue-800">Impression:</span>
                                            {impression}
                                          </p>
                                        )}
                                        {findings && (
                                          <p className="text-xs text-slate-600 bg-slate-50 p-2 rounded border border-slate-200 italic">
                                            <span className="font-bold not-italic text-slate-700 uppercase text-[10px] mr-1">Remarks:</span>
                                            "{findings}"
                                          </p>
                                        )}
                                      </div>
                                    );
                                  }
                                }
                              } catch (e) {
                                // Not JSON, fall back to string
                              }
                              return (
                                <p className="text-sm text-slate-700 font-medium leading-relaxed italic border-l-2 border-emerald-200 pl-3 bg-white/50 py-1 rounded-sm">
                                  "{typeof item.result === 'object' ? JSON.stringify(item.result) : String(item.result)}"
                                </p>
                              );
                            })()}
                          </div>
                        ) : item.status === 'COMPLETED' ? (
                          <p className="text-xs text-slate-400 italic mt-2">Procedure completed, awaiting detailed notes.</p>
                        ) : (
                          <p className="text-xs text-slate-400 italic mt-2">Awaiting procedure in department...</p>
                        )}
                      </div>
                    ))
                  )}
                </div>
              </div>
            )}

            <div className="pt-6 border-t border-slate-100">
              <div className="flex flex-col items-center text-center space-y-4">
                <p className="text-lg font-semibold text-slate-900 tracking-tight">Does this patient require any Diagnostic Tests (Scans/Lab)?</p>
                <div className="flex gap-4 w-full max-w-xl">
                  <button
                    onClick={() => { setDxChoice('NONE'); setShowDiagnosticForm(false); }}
                    className={`flex-1 py-4 rounded-2xl border-2 font-semibold text-sm transition-all duration-300 flex flex-col items-center gap-2 ${dxChoice === 'NONE'
                      ? 'border-red-500 bg-red-50 text-red-600 scale-[1.02] shadow-md'
                      : 'border-slate-100 text-slate-400 hover:border-slate-200 hover:bg-slate-50'
                      }`}
                  >
                    <span className="text-2xl">🚫</span>
                    No tests required
                  </button>
                  <button
                    onClick={() => { setDxChoice('REQUIRED'); setShowDiagnosticForm(true); }}
                    className={`flex-1 py-4 rounded-2xl border-2 font-semibold text-sm transition-all duration-300 flex flex-col items-center gap-2 ${dxChoice === 'REQUIRED'
                      ? 'border-indigo-600 bg-indigo-50 text-indigo-700 scale-[1.02] shadow-md'
                      : 'border-slate-100 text-slate-400 hover:border-slate-200 hover:bg-slate-50'
                      }`}
                  >
                    <span className="text-2xl">🔬</span>
                    Diagnostics
                  </button>
                </div>
              </div>

              {showDiagnosticForm && (
                <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-sm animate-in fade-in duration-300">
                  <div
                    className="absolute inset-0"
                    onClick={() => { setShowDiagnosticForm(false); setDxChoice(null); }}
                  />
                  <div className="relative w-full max-w-4xl max-h-[90vh] overflow-y-auto scrollbar-hide animate-in zoom-in-95 duration-300">
                    <DiagnosticOrderForm
                      opVisitId={visit.id}
                      onSuccess={() => { fetchVisitDetails(); setShowDiagnosticForm(false); setDxChoice('NONE'); }}
                      onCancel={() => { setShowDiagnosticForm(false); setDxChoice(null); }}
                    />
                  </div>
                </div>
              )}
            </div>

            {/* Post-Diagnostic Summary Section */}
            <div className="pt-6 border-t border-slate-100 group">
              <div className="flex items-center gap-2 mb-3 ml-1">
                <Activity size={12} className="text-slate-400 group-focus-within:text-blue-500 transition-colors" />
                <label className="text-xs font-semibold text-slate-500 group-focus-within:text-blue-600 transition-colors">Post-Diagnostic Summary</label>
              </div>
              <div className="relative">
                <textarea
                  value={visit?.postDiagnosticSummary || ''}
                  onChange={(e) => setVisit({ ...visit, postDiagnosticSummary: e.target.value })}
                  className="w-full bg-slate-50 border-slate-200 rounded-2xl p-4 text-sm font-medium focus:ring-4 focus:ring-blue-50 focus:bg-white focus:border-blue-400 transition-all text-slate-900 placeholder:text-slate-300 min-h-[100px] shadow-inner"
                  placeholder="Review results and document final assessment/treatment plan..."
                />
                <div className="absolute top-4 right-4 text-[10px] font-bold text-slate-300 tracking-widest uppercase pointer-events-none">Final Review</div>
              </div>
            </div>
          </div>
        )}


        {/* Department Selection & Workflow Creation */}
        {!workflowCreated && (
          <OpDepartmentSelection
            visitId={visit.id}
            patientId={visit.patientId}
            patientName={`${visit.patient.firstName} ${visit.patient.lastName}`}
            doctorName={`Dr. ${visit.doctor.firstName} ${visit.doctor.lastName}`}
            onSuccess={(data) => {
              toast.success('Department workflow created successfully!');
              setWorkflowCreated(true);
            }}
            onCancel={() => { /* Optional handler */ }}
          />
        )}

        {workflowCreated && (
          <div className="bg-emerald-50 border border-emerald-200 rounded-lg p-4 flex items-start gap-3">
            <div className="text-emerald-600 text-2xl">✓</div>
            <div>
              <h3 className="font-semibold text-emerald-900">Department Workflow Created</h3>
              <p className="text-sm text-emerald-700">
                Patient workflow has been created. You can now view tracking progress in the Patient Workflow section.
              </p>
            </div>
          </div>
        )}

        {/* Prescriptions */}
        <div>
          <PrescriptionList opVisitId={visit.id} visitStatus={visit.status} />
        </div>

        {/* Growth Chart */}
        {visit.patient && allVisits.length > 0 && (
          <div>
            <h2 className="text-lg font-semibold mb-3">Growth Chart</h2>
            <GrowthChart patient={visit.patient} visits={allVisits} />
          </div>
        )}






      </div>
    </div>
  );
}

