'use client';

import React, { useState, useEffect } from 'react';
import {
  Scissors, Calendar, Clock, Plus, Save, Trash2,
  User, FileText, Activity, Printer, Sparkles, CheckCircle2,
  ChevronRight, RefreshCw, X, Lock
} from 'lucide-react';
import { toast } from 'sonner';
import { formatDate } from '@/lib/utils/format';
import AIAssistButton from '@/app/components/ai/AIAssistButton';

interface SurgicalNoteItem {
  id: string;
  admissionId: string;
  surgeryName: string;
  procedureDate: string;
  surgeryTime: string | null;
  surgeonName: string;
  assistantSurgeon: string | null;
  anesthesiologist: string | null;
  anesthesiaType: string | null;
  preOpDiagnosis: string | null;
  postOpDiagnosis: string | null;
  operativeFindings: string | null;
  surgicalTechnique: string | null;
  implants: string | null;
  bloodLoss: string | null;
  specimensSent: string | null;
  postOpInstructions: string | null;
  status: string;
  createdAt: string;
}

export default function SurgicalNotesTab({
  admissionId,
  admission,
  readOnly = false,
}: {
  admissionId: string;
  admission?: any;
  readOnly?: boolean;
}) {
  const [notes, setNotes] = useState<SurgicalNoteItem[]>([]);
  const [doctors, setDoctors] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [selectedNoteId, setSelectedNoteId] = useState<string | null>(null);

  // Form State
  const [formSurgeryName, setFormSurgeryName] = useState('');
  const [formProcedureDate, setFormProcedureDate] = useState(new Date().toISOString().split('T')[0]);
  const [formSurgeryTime, setFormSurgeryTime] = useState(
    new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: true })
  );
  const [formSurgeonName, setFormSurgeonName] = useState(
    admission?.doctor ? `Dr. ${admission.doctor.firstName} ${admission.doctor.lastName}` : ''
  );
  const [formAssistantSurgeon, setFormAssistantSurgeon] = useState('');
  const [formAnesthesiologist, setFormAnesthesiologist] = useState('');
  const [formAnesthesiaType, setFormAnesthesiaType] = useState('General Anesthesia');
  const [formPreOpDiagnosis, setFormPreOpDiagnosis] = useState(admission?.diagnosis || '');
  const [formPostOpDiagnosis, setFormPostOpDiagnosis] = useState(admission?.diagnosis || '');
  const [formOperativeFindings, setFormOperativeFindings] = useState('');
  const [formSurgicalTechnique, setFormSurgicalTechnique] = useState('');
  const [formImplants, setFormImplants] = useState('');
  const [formBloodLoss, setFormBloodLoss] = useState('Minimal (< 50 mL)');
  const [formSpecimensSent, setFormSpecimensSent] = useState('');
  const [formPostOpInstructions, setFormPostOpInstructions] = useState(
    '1. NPO until fully conscious & bowel sounds return.\n2. Monitor vitals q30min x 2 hrs, then q1h.\n3. Adequate IV analgesia as prescribed.\n4. Strict asepsis dressing check.'
  );

  const [surgeryPackages, setSurgeryPackages] = useState<any[]>([]);
  const [selectedPackageId, setSelectedPackageId] = useState<string | null>(null);
  const [syncToBilling, setSyncToBilling] = useState(true);

  useEffect(() => {
    fetchNotes();
    fetchDoctors();
    fetchSurgeryPackages();
  }, [admissionId]);

  const fetchSurgeryPackages = async () => {
    try {
      const res = await fetch('/api/surgery-packages?activeOnly=true');
      if (res.ok) {
        const data = await res.json();
        setSurgeryPackages(data.data || []);
      }
    } catch (e) {
      console.error('Error fetching surgery packages:', e);
    }
  };

  const fetchNotes = async (selectLatest = false) => {
    setLoading(true);
    try {
      const res = await fetch(`/api/ip/admissions/${admissionId}/surgical-notes?fresh=true`);
      if (res.ok) {
        const data = await res.json();
        const arr = Array.isArray(data) ? data : [];
        setNotes(arr);
        if (selectLatest && arr.length > 0) {
          loadNoteIntoForm(arr[arr.length - 1]);
        }
      }
    } catch (e) {
      console.error('Error fetching surgical notes:', e);
      toast.error('Failed to load surgical notes');
    } finally {
      setLoading(false);
    }
  };

  const fetchDoctors = async () => {
    try {
      const res = await fetch('/api/employees?type=DOCTOR&status=ACTIVE&limit=100');
      if (res.ok) {
        const data = await res.json();
        const docs = Array.isArray(data) ? data : data.employees || data.data || [];
        setDoctors(docs);
      }
    } catch (e) {
      console.error('Error fetching doctors:', e);
    }
  };

  const loadNoteIntoForm = (note: SurgicalNoteItem) => {
    setSelectedNoteId(note.id);
    setFormSurgeryName(note.surgeryName || '');
    setFormProcedureDate(
      note.procedureDate ? new Date(note.procedureDate).toISOString().split('T')[0] : new Date().toISOString().split('T')[0]
    );
    setFormSurgeryTime(note.surgeryTime || '');
    setFormSurgeonName(note.surgeonName || '');
    setFormAssistantSurgeon(note.assistantSurgeon || '');
    setFormAnesthesiologist(note.anesthesiologist || '');
    setFormAnesthesiaType(note.anesthesiaType || 'General Anesthesia');
    setFormPreOpDiagnosis(note.preOpDiagnosis || '');
    setFormPostOpDiagnosis(note.postOpDiagnosis || '');
    setFormOperativeFindings(note.operativeFindings || '');
    setFormSurgicalTechnique(note.surgicalTechnique || '');
    setFormImplants(note.implants || '');
    setFormBloodLoss(note.bloodLoss || 'Minimal (< 50 mL)');
    setFormSpecimensSent(note.specimensSent || '');
    setFormPostOpInstructions(note.postOpInstructions || '');
    setSelectedPackageId(null);
  };

  const startNewNote = () => {
    setSelectedNoteId(null);
    setFormSurgeryName('');
    setFormProcedureDate(new Date().toISOString().split('T')[0]);
    setFormSurgeryTime(new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: true }));
    setFormSurgeonName(
      admission?.doctor ? `Dr. ${admission.doctor.firstName} ${admission.doctor.lastName}` : ''
    );
    setFormAssistantSurgeon('');
    setFormAnesthesiologist('');
    setFormAnesthesiaType('General Anesthesia');
    setFormPreOpDiagnosis(admission?.diagnosis || '');
    setFormPostOpDiagnosis(admission?.diagnosis || '');
    setFormOperativeFindings('');
    setFormSurgicalTechnique('');
    setFormImplants('');
    setFormBloodLoss('Minimal (< 50 mL)');
    setFormSpecimensSent('');
    setFormPostOpInstructions(
      '1. NPO until fully conscious & bowel sounds return.\n2. Monitor vitals q30min x 2 hrs, then q1h.\n3. Adequate IV analgesia as prescribed.\n4. Strict asepsis dressing check.'
    );
    setSelectedPackageId(null);
  };

  const handleSaveNote = async (e: React.FormEvent) => {
    e.preventDefault();
    if (readOnly) return;
    if (!formSurgeryName.trim()) {
      toast.error('Please enter the Surgery / Procedure Name');
      return;
    }
    if (!formSurgeonName.trim()) {
      toast.error('Please specify the Lead Surgeon');
      return;
    }

    setSaving(true);
    try {
      const payload = {
        id: selectedNoteId || undefined,
        surgeryName: formSurgeryName,
        procedureDate: formProcedureDate,
        surgeryTime: formSurgeryTime,
        surgeonName: formSurgeonName,
        assistantSurgeon: formAssistantSurgeon,
        anesthesiologist: formAnesthesiologist,
        anesthesiaType: formAnesthesiaType,
        preOpDiagnosis: formPreOpDiagnosis,
        postOpDiagnosis: formPostOpDiagnosis,
        operativeFindings: formOperativeFindings,
        surgicalTechnique: formSurgicalTechnique,
        implants: formImplants,
        bloodLoss: formBloodLoss,
        specimensSent: formSpecimensSent,
        postOpInstructions: formPostOpInstructions,
        status: 'COMPLETED'
      };

      const res = await fetch(`/api/ip/admissions/${admissionId}/surgical-notes`, {
        method: selectedNoteId ? 'PUT' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });

      if (!res.ok) throw new Error('Failed to save surgical note');

      if (!selectedNoteId && selectedPackageId && syncToBilling) {
        try {
          await fetch(`/api/ip/admissions/${admissionId}/surgery-package`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ surgeryPackageId: selectedPackageId })
          });
        } catch (e) {
          console.warn('Could not sync surgery package to billing:', e);
        }
      }

      toast.success(selectedNoteId ? 'Surgical note updated successfully!' : 'Surgical note recorded successfully!');
      fetchNotes();
    } catch (e) {
      console.error(e);
      toast.error('Failed to save surgical note');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (noteId: string) => {
    if (readOnly) return;
    if (!confirm('Are you sure you want to delete this surgical note?')) return;
    try {
      const res = await fetch(`/api/ip/admissions/${admissionId}/surgical-notes?noteId=${noteId}`, {
        method: 'DELETE'
      });
      if (res.ok) {
        toast.success('Surgical note deleted');
        if (selectedNoteId === noteId) {
          startNewNote();
        }
        fetchNotes();
      } else {
        toast.error('Failed to delete surgical note');
      }
    } catch {
      toast.error('Error deleting note');
    }
  };

  // Sync to Discharge Summary
  const handleSyncToDischargeSummary = async () => {
    if (notes.length === 0) {
      toast.info('No surgical notes recorded to sync');
      return;
    }

    const compiledSurgeries = notes.map(n => {
      const dateStr = formatDate(n.procedureDate);
      return `${n.surgeryName} performed on ${dateStr}${n.surgeryTime ? ` at ${n.surgeryTime}` : ''} by ${n.surgeonName}${n.anesthesiologist ? ` (Anesthesia: ${n.anesthesiaType || 'GA'} by ${n.anesthesiologist})` : ''}.${n.operativeFindings ? ` Findings: ${n.operativeFindings}` : ''}${n.implants ? ` Implants: ${n.implants}` : ''}`;
    }).join('\n\n');

    try {
      const summaryRes = await fetch(`/api/ip/admissions/${admissionId}/discharge`);
      const existing = summaryRes.ok ? await summaryRes.json() : {};

      const currentTreatment = existing?.treatmentGiven || existing?.treatmentSummary || '';
      const updatedTreatment = currentTreatment
        ? `${currentTreatment}\n\n[Surgical Procedures]:\n${compiledSurgeries}`
        : `[Surgical Procedures]:\n${compiledSurgeries}`;

      const saveRes = await fetch(`/api/ip/admissions/${admissionId}/discharge`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...existing,
          treatmentGiven: updatedTreatment
        })
      });

      if (saveRes.ok) {
        toast.success('Surgical notes synced to Discharge Summary!');
      } else {
        toast.error('Failed to sync to discharge summary');
      }
    } catch (e) {
      console.error(e);
      toast.error('Error syncing surgical notes to discharge summary');
    }
  };

  // Print OT Record
  const handlePrintNote = (note?: SurgicalNoteItem) => {
    const target = note || (selectedNoteId ? notes.find(n => n.id === selectedNoteId) : notes[0]);
    if (!target && !formSurgeryName) {
      toast.error('No surgical details to print');
      return;
    }

    const p = admission?.patient || {};
    const win = window.open('', '_blank', 'width=800,height=900');
    if (!win) return;

    const opName = target ? target.surgeryName : formSurgeryName;
    const opDate = target ? formatDate(target.procedureDate) : formProcedureDate;
    const opTime = target ? target.surgeryTime : formSurgeryTime;
    const surgeon = target ? target.surgeonName : formSurgeonName;
    const asst = target ? target.assistantSurgeon : formAssistantSurgeon;
    const anesth = target ? target.anesthesiologist : formAnesthesiologist;
    const anesthType = target ? target.anesthesiaType : formAnesthesiaType;
    const preOp = target ? target.preOpDiagnosis : formPreOpDiagnosis;
    const postOp = target ? target.postOpDiagnosis : formPostOpDiagnosis;
    const findings = target ? target.operativeFindings : formOperativeFindings;
    const technique = target ? target.surgicalTechnique : formSurgicalTechnique;
    const implants = target ? target.implants : formImplants;
    const bloodLoss = target ? target.bloodLoss : formBloodLoss;
    const specimens = target ? target.specimensSent : formSpecimensSent;
    const instructions = target ? target.postOpInstructions : formPostOpInstructions;

    win.document.write(`
      <!DOCTYPE html>
      <html>
      <head>
        <title>OT Record - ${opName}</title>
        <style>
          body { font-family: 'Segoe UI', Tahoma, sans-serif; font-size: 12px; margin: 24px; color: #1e293b; }
          .hdr { border-bottom: 2px solid #0d9488; padding-bottom: 8px; margin-bottom: 12px; }
          .hospital { font-size: 16px; font-weight: bold; color: #0f172a; }
          .sub { font-size: 11px; color: #64748b; }
          .title { font-size: 14px; font-weight: bold; text-align: center; margin: 10px 0; text-transform: uppercase; letter-spacing: 0.5px; }
          table { width: 100%; border-collapse: collapse; margin-bottom: 10px; }
          td, th { border: 1px solid #cbd5e1; padding: 5px 8px; font-size: 11.5px; }
          th { background: #f8fafc; text-align: left; font-weight: 600; width: 22%; }
          .section { background: #f1f5f9; font-weight: bold; color: #0f172a; padding: 4px 8px; border: 1px solid #cbd5e1; margin-top: 8px; }
          .content-box { border: 1px solid #cbd5e1; border-top: none; padding: 8px; min-height: 40px; font-size: 11.5px; white-space: pre-wrap; line-height: 1.4; }
          .sign-row { margin-top: 40px; display: flex; justify-content: space-between; }
          .sign-col { text-align: center; border-top: 1px dashed #64748b; width: 200px; padding-top: 4px; font-size: 11px; }
          @media print { body { margin: 10mm; } }
        </style>
      </head>
      <body>
        <div class="hdr">
          <div class="hospital">SARASWATHI HOSPITAL</div>
          <div class="sub">OPERATION THEATRE & SURGICAL SERVICES RECORD</div>
        </div>
        <div class="title">Surgical / Operative Record</div>
        
        <table>
          <tr>
            <th>Patient Name</th>
            <td><strong>${p.firstName || ''} ${p.lastName || ''}</strong></td>
            <th>UHID / IP No</th>
            <td>${p.patientId || '—'} / ${admission?.admissionNumber || admissionId}</td>
          </tr>
          <tr>
            <th>Age / Gender</th>
            <td>${p.age || '—'} Y / ${p.gender || '—'}</td>
            <th>Ward / Bed</th>
            <td>${admission?.ward?.wardName || 'Ward'} - Bed ${admission?.bedNumber || '—'}</td>
          </tr>
          <tr>
            <th>Procedure Name</th>
            <td colspan="3"><strong style="color: #0f766e;">${opName}</strong></td>
          </tr>
          <tr>
            <th>Date & Time</th>
            <td>${opDate} ${opTime || ''}</td>
            <th>Anesthesia</th>
            <td>${anesthType || 'GA'} ${anesth ? `(Dr. ${anesth})` : ''}</td>
          </tr>
          <tr>
            <th>Operating Surgeon</th>
            <td><strong>${surgeon}</strong></td>
            <th>Assistant Surgeon</th>
            <td>${asst || '—'}</td>
          </tr>
          <tr>
            <th>Pre-Op Diagnosis</th>
            <td>${preOp || '—'}</td>
            <th>Post-Op Diagnosis</th>
            <td>${postOp || '—'}</td>
          </tr>
          <tr>
            <th>Blood Loss</th>
            <td>${bloodLoss || 'Minimal'}</td>
            <th>Implants / Hardware</th>
            <td>${implants || 'None'}</td>
          </tr>
        </table>

        <div class="section">OPERATIVE FINDINGS</div>
        <div class="content-box">${findings || 'None recorded.'}</div>

        <div class="section">SURGICAL TECHNIQUE & STEPS</div>
        <div class="content-box">${technique || 'Standard operative technique followed.'}</div>

        <div class="section">SPECIMENS SENT FOR HISTOPATHOLOGY</div>
        <div class="content-box">${specimens || 'No specimen sent.'}</div>

        <div class="section">POST-OPERATIVE RECOVERY ORDERS</div>
        <div class="content-box">${instructions || 'Standard PACU and ward care.'}</div>

        <div class="sign-row">
          <div class="sign-col">Anaesthesiologist Signature</div>
          <div class="sign-col">Operating Surgeon Signature</div>
        </div>
      </body>
      </html>
    `);
    win.document.close();
    setTimeout(() => {
      win.focus();
      win.print();
    }, 300);
  };

  return (
    <div className="space-y-2 text-slate-800 font-sans">
      {/* ── Top Clinical Bar matching OP Theme ──────────────────────── */}
      <div className="bg-white border border-slate-300 rounded px-3 py-1.5 flex items-center justify-between gap-2 shadow-2xs">
        <div className="flex items-center gap-2">
          <div className="p-1.5 bg-teal-50 text-teal-700 border border-teal-200 rounded">
            <Scissors size={15} />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h3 className="text-xs font-bold text-slate-900 uppercase tracking-wide">
                Surgical Notes & Operative Records
              </h3>
              <span className="text-[11px] font-bold text-teal-800 bg-teal-50 border border-teal-200 px-2 py-0.2 rounded font-mono">
                {notes.length} Procedure{notes.length !== 1 ? 's' : ''}
              </span>
              {selectedNoteId && (
                <span className="text-[10px] font-bold text-amber-700 bg-amber-50 border border-amber-200 px-1.5 py-0.2 rounded">
                  Editing Record
                </span>
              )}
            </div>
            <p className="text-[10.5px] text-slate-500 hidden sm:block">
              Single-screen OT workspace: Record surgical procedure, operative team, findings, and recovery orders
            </p>
          </div>
        </div>

        {/* Action Buttons styled in OP Theme */}
        <div className="flex items-center gap-1.5">
          {readOnly ? (
            <span className="inline-flex items-center gap-1 px-2.5 py-1 bg-amber-50 text-amber-800 border border-amber-300 rounded text-xs font-bold">
              <Lock size={11} />
              <span>View Only</span>
            </span>
          ) : (
            <button
              type="button"
              onClick={handleSyncToDischargeSummary}
              className="px-2.5 py-1 bg-[#581c87] hover:bg-[#4a148c] text-white rounded text-xs font-semibold transition flex items-center gap-1 cursor-pointer shadow-2xs"
              title="Sync all surgical notes to Discharge Summary"
            >
              <Sparkles size={12} className="text-amber-300" />
              <span className="hidden sm:inline">Sync Discharge</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => handlePrintNote()}
            className="px-2.5 py-1 bg-[#475569] hover:bg-[#334155] text-white rounded text-xs font-semibold transition flex items-center gap-1 cursor-pointer shadow-2xs"
            title="Print Current OT Note"
          >
            <Printer size={12} />
            <span className="hidden sm:inline">Print OT</span>
          </button>

          {!readOnly && (
            <button
              type="button"
              onClick={startNewNote}
              className="px-3 py-1 bg-[#ea580c] hover:bg-[#c2410c] text-white rounded text-xs font-semibold transition flex items-center gap-1 cursor-pointer shadow-2xs"
              title="Start documenting a new surgery"
            >
              <Plus size={13} />
              <span>New Surgery</span>
            </button>
          )}
        </div>
      </div>

      {/* ── Single-Screen 2-Column Split Workspace ─────────────────── */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-2.5 items-start">
        {/* Left Column (4 cols): Recorded Surgeries List */}
        <div className="lg:col-span-4 bg-white border border-slate-300 rounded p-2.5 space-y-2 shadow-2xs">
          <div className="flex items-center justify-between border-b border-slate-200 pb-1.5">
            <span className="text-xs font-bold text-slate-900 uppercase tracking-wide flex items-center gap-1.5">
              <Scissors size={13} className="text-teal-700" />
              <span>Procedures Recorded</span>
            </span>
            <span className="text-[10px] text-slate-500 font-mono">
              {notes.length} total
            </span>
          </div>

          {loading ? (
            <div className="py-8 text-center text-xs text-slate-500">
              <RefreshCw size={18} className="animate-spin mx-auto mb-1 text-teal-700" />
              Loading records...
            </div>
          ) : notes.length === 0 ? (
            <div className="py-6 text-center border border-dashed border-slate-200 rounded p-3">
              <Scissors className="mx-auto mb-1 text-slate-300" size={24} />
              <p className="text-xs font-semibold text-slate-700">No Surgeries Recorded</p>
              <p className="text-[10.5px] text-slate-400 mt-0.5">
                Fill the operative details on the right to record this admission's first surgery.
              </p>
            </div>
          ) : (
            <div className="space-y-1.5 max-h-[500px] overflow-y-auto pr-0.5">
              {notes.map((note) => {
                const isSelected = selectedNoteId === note.id;
                return (
                  <div
                    key={note.id}
                    onClick={() => loadNoteIntoForm(note)}
                    className={`p-2 rounded border transition cursor-pointer text-left relative ${
                      isSelected
                        ? 'border-teal-600 bg-teal-50/60 shadow-2xs ring-1 ring-teal-600'
                        : 'border-slate-200 bg-slate-50/50 hover:bg-slate-100/70 hover:border-slate-300'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-1.5">
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span className="text-xs font-bold text-slate-900 truncate">
                            {note.surgeryName}
                          </span>
                          <span className="text-[9.5px] px-1.5 py-0.2 rounded font-bold bg-emerald-100 text-emerald-800 border border-emerald-300">
                            {note.status}
                          </span>
                        </div>
                        <div className="text-[10.5px] text-slate-500 font-mono flex items-center gap-1 mt-0.5">
                          <Calendar size={10} className="text-slate-400" />
                          <span>{formatDate(note.procedureDate)}</span>
                          {note.surgeryTime && <span>· {note.surgeryTime}</span>}
                        </div>
                      </div>

                      <div className="flex items-center gap-1 shrink-0" onClick={e => e.stopPropagation()}>
                        <button
                          type="button"
                          onClick={() => handlePrintNote(note)}
                          className="text-slate-400 hover:text-slate-700 p-0.5 rounded cursor-pointer transition"
                          title="Print this OT note"
                        >
                          <Printer size={12} />
                        </button>
                        {!readOnly && (
                          <button
                            type="button"
                            onClick={() => handleDelete(note.id)}
                            className="text-slate-400 hover:text-red-600 p-0.5 rounded cursor-pointer transition"
                            title="Delete note"
                          >
                            <Trash2 size={12} />
                          </button>
                        )}
                      </div>
                    </div>

                    <div className="mt-1 text-[11px] text-slate-600 flex items-center justify-between border-t border-slate-200/60 pt-1">
                      <span className="truncate max-w-[170px]">
                        <strong>Surgeon:</strong> {note.surgeonName}
                      </span>
                      <span className="text-[10px] text-teal-800 font-medium bg-white border border-slate-200 px-1 py-0.2 rounded truncate">
                        {note.anesthesiaType || 'GA'}
                      </span>
                    </div>

                    {note.operativeFindings && (
                      <p className="text-[10px] text-slate-500 line-clamp-1 mt-1 italic">
                        "{note.operativeFindings}"
                      </p>
                    )}
                  </div>
                );
              })}
            </div>
          )}

          {/* Quick Summary Pill at bottom of left column */}
          {notes.length > 0 && (
            <div className="bg-slate-50 p-1.5 rounded border border-slate-200 text-[10.5px] flex items-center justify-between text-slate-600">
              <span>Latest: <strong className="text-slate-900">{notes[notes.length - 1]?.surgeryName}</strong></span>
              <span className="text-emerald-700 font-bold flex items-center gap-1">
                <CheckCircle2 size={11} /> Ready
              </span>
            </div>
          )}
        </div>

        {/* Right Column (8 cols): Dense Single-Screen OT Record Form */}
        <div className="lg:col-span-8 bg-white border border-slate-300 rounded p-2.5 shadow-2xs space-y-2">
          {/* Header of Form */}
          <div className="flex items-center justify-between border-b border-slate-200 pb-1.5">
            <div className="flex items-center gap-1.5">
              <span className="text-xs font-bold text-slate-900 uppercase tracking-wide">
                {selectedNoteId ? 'Edit Operative Record' : 'Record Operative / Surgical Details'}
              </span>
              <span className="text-[10px] bg-teal-50 text-teal-800 border border-teal-200 px-1.5 py-0.2 rounded font-semibold">
                Operating Theatre (OT)
              </span>
            </div>

            <div className="flex items-center gap-1.5 text-xs">
              {selectedNoteId && (
                <button
                  type="button"
                  onClick={startNewNote}
                  className="text-xs text-slate-500 hover:text-slate-800 font-semibold px-2 py-0.5 border border-slate-200 rounded hover:bg-slate-50 transition cursor-pointer"
                >
                  Cancel Edit
                </button>
              )}
            </div>
          </div>

          {/* Predefined Surgery Packages Quick-Bar (OP Theme) */}
          {!readOnly && surgeryPackages.length > 0 && !selectedNoteId && (
            <div className="bg-slate-50 p-1.5 border border-slate-200 rounded flex flex-wrap items-center justify-between gap-1 text-xs">
              <div className="flex items-center gap-1 flex-wrap">
                <span className="text-[10px] font-bold text-teal-900 uppercase flex items-center gap-1 mr-1">
                  <Scissors size={10} className="text-teal-700" /> Packages:
                </span>
                {surgeryPackages.map((pkg: any) => {
                  const isChosen = formSurgeryName === pkg.packageName;
                  return (
                    <button
                      key={pkg.id}
                      type="button"
                      onClick={() => {
                        setFormSurgeryName(pkg.packageName);
                        setSelectedPackageId(pkg.id);
                        if (pkg.packageName.includes('Phaco')) {
                          setFormImplants('Foldable Monofocal Intraocular Lens (IOL)');
                        } else if (pkg.packageName.includes('SICS')) {
                          setFormImplants('PMMA Rigid Intraocular Lens');
                        } else if (pkg.packageName.includes('Mesh')) {
                          setFormImplants('Polypropylene (Prolene) Mesh 15x15cm');
                        }
                      }}
                      className={`text-[10.5px] px-2 py-0.5 rounded border transition font-medium flex items-center gap-1 cursor-pointer ${
                        isChosen
                          ? 'bg-teal-700 text-white border-teal-800 font-bold shadow-2xs'
                          : 'bg-white border-slate-300 text-slate-800 hover:bg-teal-50 hover:text-teal-900'
                      }`}
                    >
                      <span>{pkg.packageName}</span>
                      <span className={`text-[9.5px] font-mono px-1 py-0.2 rounded ${
                        isChosen ? 'bg-teal-900 text-teal-100' : 'bg-slate-100 text-slate-600'
                      }`}>
                        ₹{Number(pkg.packagePrice).toLocaleString('en-IN')}
                      </span>
                    </button>
                  );
                })}
              </div>

              {selectedPackageId && (
                <div className="flex items-center gap-1.5 ml-auto">
                  <input
                    type="checkbox"
                    id="syncToBillingCheck"
                    checked={syncToBilling}
                    onChange={(e) => setSyncToBilling(e.target.checked)}
                    className="w-3.5 h-3.5 text-teal-600 border-slate-300 rounded cursor-pointer"
                  />
                  <label htmlFor="syncToBillingCheck" className="text-[10px] font-semibold text-teal-900 cursor-pointer">
                    Apply to IP Bill
                  </label>
                </div>
              )}
            </div>
          )}

          {/* Form Content */}
          <form onSubmit={handleSaveNote} className="space-y-2">
            <fieldset disabled={readOnly} className="contents">
            {/* Row 1: Surgery Name & Date/Time */}
            <div className="grid grid-cols-1 sm:grid-cols-12 gap-2">
              <div className="sm:col-span-7">
                <label className="text-[10.5px] font-bold text-slate-700 block mb-0.5">
                  Surgery / Operation Name <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  placeholder="e.g. Laparoscopic Appendectomy"
                  className="w-full border border-slate-300 rounded px-2.5 py-1 text-xs font-semibold bg-white text-slate-900 focus:outline-none focus:border-teal-600"
                  value={formSurgeryName}
                  onChange={e => setFormSurgeryName(e.target.value)}
                  required
                />
              </div>

              <div className="sm:col-span-5">
                <label className="text-[10.5px] font-bold text-slate-700 block mb-0.5">
                  Procedure Date & Time
                </label>
                <div className="grid grid-cols-2 gap-1">
                  <input
                    type="date"
                    className="w-full border border-slate-300 rounded px-1.5 py-1 text-xs bg-white text-slate-800 focus:outline-none focus:border-teal-600"
                    value={formProcedureDate}
                    onChange={e => setFormProcedureDate(e.target.value)}
                    required
                  />
                  <input
                    type="text"
                    placeholder="11:00 AM"
                    className="w-full border border-slate-300 rounded px-1.5 py-1 text-xs bg-white text-slate-800 text-center font-mono focus:outline-none focus:border-teal-600"
                    value={formSurgeryTime}
                    onChange={e => setFormSurgeryTime(e.target.value)}
                  />
                </div>
              </div>
            </div>

            {/* Row 2: Surgical Team & Anesthesia */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              <div>
                <label className="text-[10.5px] font-bold text-slate-700 block mb-0.5">
                  Lead Surgeon <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  placeholder="Dr. Surgeon Name"
                  className="w-full border border-slate-300 rounded px-2 py-1 text-xs font-semibold bg-white text-slate-900 focus:outline-none focus:border-teal-600"
                  value={formSurgeonName}
                  onChange={e => setFormSurgeonName(e.target.value)}
                  required
                />
                {doctors.length > 0 && (
                  <select
                    className="w-full border border-slate-200 rounded px-1 py-0.5 text-[10px] bg-white text-slate-600 mt-1"
                    onChange={e => {
                      const doc = doctors.find((d: any) => d.id === e.target.value);
                      if (doc) setFormSurgeonName(`Dr. ${doc.firstName} ${doc.lastName}`);
                    }}
                    defaultValue=""
                  >
                    <option value="" disabled>Select registered doctor...</option>
                    {doctors.map((d: any) => (
                      <option key={d.id} value={d.id}>Dr. {d.firstName} {d.lastName}</option>
                    ))}
                  </select>
                )}
              </div>

              <div>
                <label className="text-[10.5px] font-bold text-slate-700 block mb-0.5">
                  Assistant Surgeon(s)
                </label>
                <input
                  type="text"
                  placeholder="Dr. Assistant Name"
                  className="w-full border border-slate-300 rounded px-2 py-1 text-xs bg-white text-slate-800 focus:outline-none focus:border-teal-600"
                  value={formAssistantSurgeon}
                  onChange={e => setFormAssistantSurgeon(e.target.value)}
                />
              </div>

              <div>
                <label className="text-[10.5px] font-bold text-slate-700 block mb-0.5">
                  Anesthesiologist & Type
                </label>
                <input
                  type="text"
                  placeholder="Dr. Anesthetist Name"
                  className="w-full border border-slate-300 rounded px-2 py-1 text-xs bg-white text-slate-800 focus:outline-none focus:border-teal-600 mb-1"
                  value={formAnesthesiologist}
                  onChange={e => setFormAnesthesiologist(e.target.value)}
                />
                <select
                  className="w-full border border-slate-300 rounded px-1.5 py-0.5 text-[10.5px] bg-white text-slate-800 font-medium focus:outline-none focus:border-teal-600"
                  value={formAnesthesiaType}
                  onChange={e => setFormAnesthesiaType(e.target.value)}
                >
                  <option value="General Anesthesia">General Anesthesia (GA)</option>
                  <option value="Spinal Anesthesia">Spinal Anesthesia (SAB)</option>
                  <option value="Epidural Anesthesia">Epidural Anesthesia</option>
                  <option value="Regional Nerve Block">Regional Nerve Block</option>
                  <option value="Local with Sedation">Local + IV Sedation (MAC)</option>
                  <option value="Local Anesthesia">Local Anesthesia (LA)</option>
                </select>
              </div>
            </div>

            {/* Row 3: Pre/Post Diagnoses & Implants */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              <div>
                <label className="text-[10px] font-bold text-slate-600 block mb-0.5">
                  Pre-Operative Diagnosis
                </label>
                <input
                  type="text"
                  placeholder="e.g. Acute Appendicitis"
                  className="w-full border border-slate-300 rounded px-2 py-1 text-xs bg-white text-slate-800 focus:outline-none focus:border-teal-600"
                  value={formPreOpDiagnosis}
                  onChange={e => setFormPreOpDiagnosis(e.target.value)}
                />
              </div>

              <div>
                <label className="text-[10px] font-bold text-slate-600 block mb-0.5">
                  Post-Operative Diagnosis
                </label>
                <input
                  type="text"
                  placeholder="e.g. Gangrenous Appendicitis"
                  className="w-full border border-slate-300 rounded px-2 py-1 text-xs bg-white text-slate-800 focus:outline-none focus:border-teal-600"
                  value={formPostOpDiagnosis}
                  onChange={e => setFormPostOpDiagnosis(e.target.value)}
                />
              </div>

              <div className="grid grid-cols-2 gap-1.5">
                <div>
                  <label className="text-[10px] font-bold text-slate-600 block mb-0.5 truncate">
                    Implants / Hardware
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. Prolene Mesh"
                    className="w-full border border-slate-300 rounded px-1.5 py-1 text-xs bg-white text-slate-800 focus:outline-none focus:border-teal-600"
                    value={formImplants}
                    onChange={e => setFormImplants(e.target.value)}
                  />
                </div>
                <div>
                  <label className="text-[10px] font-bold text-slate-600 block mb-0.5 truncate">
                    Blood Loss
                  </label>
                  <input
                    type="text"
                    placeholder="< 50 mL"
                    className="w-full border border-slate-300 rounded px-1.5 py-1 text-xs bg-white text-slate-800 focus:outline-none focus:border-teal-600"
                    value={formBloodLoss}
                    onChange={e => setFormBloodLoss(e.target.value)}
                  />
                </div>
              </div>
            </div>

            {/* Row 4: Side-by-Side Clinical Notes & Orders */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {/* Column A: Findings & Technique */}
              <div className="space-y-1.5">
                <div>
                  <div className="flex items-center justify-between mb-0.5">
                    <label className="text-[10.5px] font-bold text-slate-700">
                      Operative Findings
                    </label>
                    <AIAssistButton
                      fieldName="Operative Findings"
                      fieldType="SUMMARY"
                      currentValue={formOperativeFindings}
                      patientContext={{
                        age: admission?.patient?.age,
                        gender: admission?.patient?.gender,
                      }}
                      onApply={(text) => setFormOperativeFindings(text)}
                    />
                  </div>
                  <textarea
                    className="w-full border border-slate-300 rounded p-1.5 text-xs bg-white text-slate-800 focus:outline-none focus:border-teal-600 h-14 resize-none leading-tight"
                    placeholder="e.g. Retrocecal inflamed appendix, minimal exudate..."
                    value={formOperativeFindings}
                    onChange={e => setFormOperativeFindings(e.target.value)}
                  />
                </div>

                <div>
                  <div className="flex items-center justify-between mb-0.5">
                    <label className="text-[10.5px] font-bold text-slate-700">
                      Surgical Technique / Procedure Steps
                    </label>
                    <AIAssistButton
                      fieldName="Surgical Technique"
                      fieldType="GENERAL"
                      currentValue={formSurgicalTechnique}
                      patientContext={{
                        age: admission?.patient?.age,
                        gender: admission?.patient?.gender,
                      }}
                      onApply={(text) => setFormSurgicalTechnique(text)}
                    />
                  </div>
                  <textarea
                    className="w-full border border-slate-300 rounded p-1.5 text-xs bg-white text-slate-800 focus:outline-none focus:border-teal-600 h-14 resize-none leading-tight"
                    placeholder="e.g. 3-port laparoscopy, mesoappendix clipped and divided..."
                    value={formSurgicalTechnique}
                    onChange={e => setFormSurgicalTechnique(e.target.value)}
                  />
                </div>
              </div>

              {/* Column B: Specimens & Post-Op Orders */}
              <div className="space-y-1.5">
                <div>
                  <label className="text-[10.5px] font-bold text-slate-700 block mb-0.5">
                    Specimens Sent for Histopathology
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. Appendix in Formalin for HPE"
                    className="w-full border border-slate-300 rounded px-2 py-1 text-xs bg-white text-slate-800 focus:outline-none focus:border-teal-600"
                    value={formSpecimensSent}
                    onChange={e => setFormSpecimensSent(e.target.value)}
                  />
                </div>

                <div>
                  <label className="text-[10.5px] font-bold text-slate-700 block mb-0.5">
                    Immediate Post-Op Orders / Recovery Instructions
                  </label>
                  <textarea
                    className="w-full border border-slate-300 rounded p-1.5 text-xs bg-white text-slate-800 focus:outline-none focus:border-teal-600 h-[88px] resize-none leading-tight"
                    value={formPostOpInstructions}
                    onChange={e => setFormPostOpInstructions(e.target.value)}
                  />
                </div>
              </div>
            </div>

            {/* Bottom Actions Bar */}
            {!readOnly && (
              <div className="flex items-center justify-between pt-1.5 border-t border-slate-200">
                <div className="text-[10.5px] text-slate-500 font-mono">
                  {selectedNoteId ? (
                    <span className="text-amber-700 font-bold">Modifying existing record</span>
                  ) : (
                    <span>New procedure record</span>
                  )}
                </div>

                <div className="flex items-center gap-1.5">
                  {selectedNoteId && (
                    <button
                      type="button"
                      onClick={startNewNote}
                      className="px-3 py-1 border border-slate-300 rounded text-xs font-semibold text-slate-700 hover:bg-slate-50 transition cursor-pointer"
                    >
                      Cancel
                    </button>
                  )}
                  <button
                    type="submit"
                    disabled={saving}
                    className="px-4 py-1 bg-[#16a34a] hover:bg-[#15803d] text-white rounded text-xs font-bold transition flex items-center gap-1.5 shadow-xs cursor-pointer disabled:opacity-50"
                  >
                    <Save size={13} />
                    <span>{saving ? 'Saving...' : selectedNoteId ? 'Update Record' : 'Save Surgical Note'}</span>
                  </button>
                </div>
              </div>
            )}
            </fieldset>
          </form>
        </div>
      </div>
    </div>
  );
}
