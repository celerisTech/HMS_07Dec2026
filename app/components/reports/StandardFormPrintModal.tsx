'use client';

import React, { useState, useEffect } from 'react';
import {
  FileText, Printer, X, Check, ShieldCheck, Languages,
  PenTool, Eye, Sparkles, Filter, AlertCircle, Baby, Ambulance, Stethoscope
} from 'lucide-react';
import { toast } from 'sonner';
import { HOSPITAL_FORMS_REGISTRY, FormDefinition, HospitalHeaderConfig } from '@/lib/reports/hospital-forms-registry';
import { printStandardHospitalForm, FormPatientContext } from '@/lib/reports/form-generator';
import SignaturePad from '@/app/components/clinical/SignaturePad';

interface StandardFormPrintModalProps {
  isOpen: boolean;
  onClose: () => void;
  context?: FormPatientContext;
  defaultFormCode?: string;
  customData?: Record<string, any>;
  admissionId?: string;
  onOpenWorkspace?: (formCode: string) => void;
}

export default function StandardFormPrintModal({
  isOpen,
  onClose,
  context = {},
  defaultFormCode = 'RH/002',
  customData = {},
  admissionId,
  onOpenWorkspace
}: StandardFormPrintModalProps) {
  const [selectedFormCode, setSelectedFormCode] = useState<string>(defaultFormCode);
  const [categoryFilter, setCategoryFilter] = useState<string>('ALL');
  const [language, setLanguage] = useState<'EN' | 'TA' | 'BILINGUAL'>('EN');
  const [isPreFilled, setIsPreFilled] = useState<boolean>(true);
  const [showSigModal, setShowSigModal] = useState<boolean>(false);
  const [patientSignature, setPatientSignature] = useState<string>('');
  const [guardianName, setGuardianName] = useState<string>(context.guardianName || '');
  const [relationName, setRelationName] = useState<string>(context.relationship || 'Self');
  const [hospitalBranding, setHospitalBranding] = useState<HospitalHeaderConfig | undefined>(undefined);
  const [fetchedCustomData, setFetchedCustomData] = useState<Record<string, any>>({});

  // Auto-fetch saved form data for this admission & selected form if available
  useEffect(() => {
    const targetAdmId = admissionId || (context.ipNo && context.ipNo.length > 10 ? context.ipNo : undefined);
    if (!targetAdmId || !selectedFormCode) {
      setFetchedCustomData({});
      return;
    }

    fetch(`/api/clinical/standard-forms?admissionId=${targetAdmId}&formCode=${selectedFormCode}`)
      .then(r => r.json())
      .then(res => {
        if (res.success && res.data && res.data.length > 0) {
          const latest = res.data[0];
          let parsed: any = {};
          try {
            parsed = typeof latest.formData === 'string' ? JSON.parse(latest.formData) : (latest.formData || {});
          } catch (e) {
            parsed = {};
          }
          if (latest.completedBy) {
            parsed.completedBy = latest.completedBy;
          }
          setFetchedCustomData(parsed);
        } else {
          setFetchedCustomData({});
        }
      })
      .catch(() => {
        setFetchedCustomData({});
      });
  }, [admissionId, context.ipNo, selectedFormCode]);

  useEffect(() => {
    fetch('/api/hospital/branding')
      .then(r => r.json())
      .then(res => {
        if (res.success && res.data) {
          setHospitalBranding({
            hospitalName: res.data.hospitalName || 'CELERIS HOSPITAL',
            hospitalTamilName: res.data.hospitalTamilName || '',
            addressLine1: res.data.address || 'Main Road, Health City',
            addressLine2: '',
            phone1: res.data.phone || '+91 98427 12345',
            phone2: res.data.emergencyPhone || '044-24567890',
            email: res.data.email || 'care@celerishospital.com',
            nabhText: res.data.nabhStatus || 'NABH ACCREDITED',
            tagline: res.data.subTitle || 'MULTI SPECIALITY HOSPITAL & EMERGENCY CARE',
            logoUrl: res.data.logoUrl || ''
          });
        }
      })
      .catch(() => {});
  }, []);

  if (!isOpen) return null;

  const currentForm = HOSPITAL_FORMS_REGISTRY.find(f => f.code === selectedFormCode) || HOSPITAL_FORMS_REGISTRY[0];

  const filteredForms = HOSPITAL_FORMS_REGISTRY.filter(f => {
    if (categoryFilter === 'ALL') return true;
    return f.category === categoryFilter;
  });

  const handlePrint = () => {
    try {
      const activeCtx: FormPatientContext = isPreFilled
        ? {
            ...context,
            guardianName: guardianName || context.guardianName || context.patientName,
            relationship: relationName || context.relationship || 'Self',
            date: context.date || new Date().toLocaleDateString('en-GB')
          }
        : {
            patientName: '',
            age: '',
            gender: '',
            uhid: '',
            ipNo: '',
            wardRoom: '',
            consultantName: '',
            date: ''
          };

      const mergedCustomData = {
        ...fetchedCustomData,
        ...customData
      };

      printStandardHospitalForm({
        formCode: selectedFormCode,
        context: activeCtx,
        language: currentForm.bilingual ? language : 'EN',
        hospitalConfig: hospitalBranding,
        signatures: {
          patient: patientSignature || undefined
        },
        customData: mergedCustomData
      });
      toast.success(`Printing ${currentForm.code}: ${currentForm.title}`);
    } catch (err: any) {
      console.error('Print trigger error:', err);
      toast.error('Failed to launch print dialog: ' + err.message);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4 overflow-y-auto">
      <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-4xl overflow-hidden animate-in fade-in zoom-in-95 duration-150">
        {/* Header */}
        <div className="bg-gradient-to-r from-slate-900 via-indigo-950 to-slate-900 text-white px-6 py-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-indigo-500/20 border border-indigo-400/30 flex items-center justify-center text-indigo-400">
              <Printer className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-lg font-bold tracking-tight">Hospital Standard Forms & Reports Generator</h2>
              <p className="text-xs text-indigo-200">NABH Pre-Accredited Replica Printable Forms (RH/001 - RH/040)</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="text-slate-400 hover:text-white p-1 rounded-lg hover:bg-white/10 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Category Filters */}
        <div className="bg-slate-50 border-b border-slate-200 px-6 py-2.5 flex items-center gap-2 overflow-x-auto text-xs">
          <span className="font-bold text-slate-500 flex items-center gap-1 shrink-0 mr-1">
            <Filter className="w-3.5 h-3.5" /> Category:
          </span>
          {[
            { id: 'ALL', label: 'All Forms' },
            { id: 'ADMISSION_CONSENT', label: 'Consents & Pre-Admission' },
            { id: 'EMERGENCY_TRAUMA', label: 'Accident & Emergency (MLC)' },
            { id: 'PEDIATRICS_MATERNITY', label: 'Newborn & Pediatrics' },
            { id: 'PERIOPERATIVE_OT', label: 'Surgery & OT Suite' },
            { id: 'INPATIENT_MONITORING', label: 'Inpatient Monitoring' },
            { id: 'ADMIN_MRD', label: 'MRD & Certificates' },
          ].map(cat => (
            <button
              key={cat.id}
              onClick={() => setCategoryFilter(cat.id)}
              className={`px-3 py-1 rounded-full font-semibold transition-colors shrink-0 ${
                categoryFilter === cat.id
                  ? 'bg-indigo-600 text-white shadow-sm'
                  : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-100'
              }`}
            >
              {cat.label}
            </button>
          ))}
        </div>

        {/* Modal Body */}
        <div className="p-6 grid grid-cols-1 md:grid-cols-3 gap-6">
          {/* Left Column: Form Selector */}
          <div className="md:col-span-1 border-r border-slate-200 pr-4 space-y-1 max-h-[380px] overflow-y-auto">
            <div className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-2">Available Hospital Forms</div>
            {filteredForms.map(form => (
              <button
                key={form.code}
                onClick={() => setSelectedFormCode(form.code)}
                className={`w-full text-left p-2.5 rounded-xl border text-xs transition-all ${
                  selectedFormCode === form.code
                    ? 'border-indigo-600 bg-indigo-50/70 text-indigo-950 font-bold shadow-sm ring-1 ring-indigo-500'
                    : 'border-slate-100 hover:border-slate-300 hover:bg-slate-50 text-slate-700 font-medium'
                }`}
              >
                <div className="flex items-center justify-between mb-1">
                  <span className="font-mono text-[10px] px-1.5 py-0.5 rounded bg-slate-200 text-slate-800 font-bold">
                    {form.code}
                  </span>
                  {form.bilingual && (
                    <span className="text-[9px] font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200 px-1 rounded">
                      தமிழ் + EN
                    </span>
                  )}
                </div>
                <div className="line-clamp-2 leading-tight">{form.title}</div>
              </button>
            ))}
          </div>

          {/* Right Columns: Active Form Customization & Patient Context */}
          <div className="md:col-span-2 space-y-4">
            {/* Form Info Box */}
            <div className="bg-slate-50 border border-slate-200 rounded-xl p-3.5">
              <div className="flex items-start justify-between">
                <div>
                  <div className="inline-block px-2 py-0.5 bg-indigo-100 text-indigo-800 text-[10px] font-mono font-bold rounded mb-1">
                    FORM CODE: {currentForm.code}
                  </div>
                  <h3 className="text-sm font-bold text-slate-900">{currentForm.title}</h3>
                  {currentForm.tamilTitle && (
                    <div className="text-xs font-semibold text-slate-600 mt-0.5">{currentForm.tamilTitle}</div>
                  )}
                </div>
                <div className="text-[11px] text-slate-500 font-medium bg-white px-2.5 py-1 border rounded-lg">
                  Page Count: {currentForm.pageCount}
                </div>
              </div>
              <p className="text-xs text-slate-600 mt-2 leading-relaxed">{currentForm.description}</p>
            </div>

            {/* Context & Fill Mode Options */}
            <div className="grid grid-cols-2 gap-3 text-xs">
              <div className="border border-slate-200 rounded-xl p-3 bg-white">
                <label className="font-bold text-slate-700 block mb-1.5">Print Fill Mode</label>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => setIsPreFilled(true)}
                    className={`flex-1 py-1.5 px-2 rounded-lg font-semibold text-center border ${
                      isPreFilled
                        ? 'bg-blue-600 text-white border-blue-600 shadow-sm'
                        : 'bg-slate-50 text-slate-700 border-slate-200'
                    }`}
                  >
                    Auto-Fill Data
                  </button>
                  <button
                    type="button"
                    onClick={() => setIsPreFilled(false)}
                    className={`flex-1 py-1.5 px-2 rounded-lg font-semibold text-center border ${
                      !isPreFilled
                        ? 'bg-blue-600 text-white border-blue-600 shadow-sm'
                        : 'bg-slate-50 text-slate-700 border-slate-200'
                    }`}
                  >
                    Blank Form
                  </button>
                </div>
              </div>

              {currentForm.bilingual ? (
                <div className="border border-slate-200 rounded-xl p-3 bg-white">
                  <label className="font-bold text-slate-700 block mb-1.5">Consent Language</label>
                  <div className="flex gap-1.5">
                    {(['EN', 'BILINGUAL', 'TA'] as const).map(l => (
                      <button
                        key={l}
                        type="button"
                        onClick={() => setLanguage(l)}
                        className={`flex-1 py-1.5 px-1 rounded-lg font-semibold text-center text-[11px] border ${
                          language === l
                            ? 'bg-emerald-600 text-white border-emerald-600 shadow-sm'
                            : 'bg-slate-50 text-slate-700 border-slate-200'
                        }`}
                      >
                        {l === 'EN' ? 'English' : l === 'TA' ? 'தமிழ்' : 'Both'}
                      </button>
                    ))}
                  </div>
                </div>
              ) : (
                <div className="border border-slate-200 rounded-xl p-3 bg-white flex items-center justify-between">
                  <div>
                    <div className="font-bold text-slate-700">Patient Target</div>
                    <div className="text-slate-500 font-medium">{context.patientName || 'Walk-in / Inpatient'}</div>
                  </div>
                  <span className="font-mono bg-slate-100 text-slate-700 px-2 py-1 rounded text-[11px] font-bold">
                    {context.uhid || 'UHID'}
                  </span>
                </div>
              )}
            </div>

            {/* Inpatient / Attender Details for Consents */}
            {currentForm.category === 'ADMISSION_CONSENT' && (
              <div className="border border-slate-200 rounded-xl p-3 bg-slate-50 space-y-2.5 text-xs">
                <div className="font-bold text-slate-700 flex items-center gap-1.5">
                  <ShieldCheck className="w-4 h-4 text-emerald-600" />
                  Signee / Representative Information
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="text-slate-500 text-[11px] block mb-0.5">Signee / Guardian Name</label>
                    <input
                      type="text"
                      value={guardianName}
                      onChange={e => setGuardianName(e.target.value)}
                      placeholder={context.patientName || 'Signee Name'}
                      className="w-full px-2.5 py-1.5 border border-slate-300 rounded-lg text-xs font-semibold focus:outline-none focus:ring-1 focus:ring-indigo-500"
                    />
                  </div>
                  <div>
                    <label className="text-slate-500 text-[11px] block mb-0.5">Relationship to Patient</label>
                    <select
                      value={relationName}
                      onChange={e => setRelationName(e.target.value)}
                      className="w-full px-2.5 py-1.5 border border-slate-300 rounded-lg text-xs font-semibold focus:outline-none focus:ring-1 focus:ring-indigo-500"
                    >
                      <option value="Self">Self (Patient)</option>
                      <option value="Father">Father</option>
                      <option value="Mother">Mother</option>
                      <option value="Spouse">Spouse</option>
                      <option value="Son">Son</option>
                      <option value="Daughter">Daughter</option>
                      <option value="Guardian">Legal Guardian</option>
                      <option value="Relative">Other Relative</option>
                    </select>
                  </div>
                </div>

                {/* Digital Signature Trigger */}
                <div className="pt-1 flex items-center justify-between">
                  <button
                    type="button"
                    onClick={() => setShowSigModal(true)}
                    className="flex items-center gap-1.5 text-indigo-700 font-bold hover:underline"
                  >
                    <PenTool className="w-3.5 h-3.5" />
                    {patientSignature ? '✓ Digital Signature Captured (Click to Re-sign)' : '+ Add Digital Touch Signature'}
                  </button>
                  {patientSignature && (
                    <button
                      type="button"
                      onClick={() => setPatientSignature('')}
                      className="text-red-600 hover:underline text-[10px]"
                    >
                      Clear
                    </button>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Footer Actions */}
        <div className="bg-slate-50 border-t border-slate-200 px-6 py-3.5 flex items-center justify-between">
          <div className="text-xs text-slate-500 font-medium">
            Format: Standard A4 Portrait • NABH Accredited Specification
          </div>
          <div className="flex items-center gap-3">
            {onOpenWorkspace && (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenWorkspace(selectedFormCode);
                }}
                className="px-4 py-2 rounded-xl bg-indigo-50 border border-indigo-200 text-indigo-700 font-bold text-xs hover:bg-indigo-100 transition-colors flex items-center gap-1.5 cursor-pointer"
              >
                <PenTool className="w-3.5 h-3.5" />
                Fill Digital Form in IP Workspace
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl border border-slate-300 text-slate-700 font-bold text-xs hover:bg-slate-100 transition-colors"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handlePrint}
              className="px-5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs shadow-md shadow-indigo-600/20 flex items-center gap-2 transition-all hover:scale-[1.02]"
            >
              <Printer className="w-4 h-4" />
              Generate & Print {currentForm.code}
            </button>
          </div>
        </div>
      </div>

      {/* Signature Pad Modal */}
      {showSigModal && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-2xs flex items-center justify-center p-4">
          <div className="bg-white p-5 max-w-md w-full rounded-2xl shadow-2xl border border-slate-300 animate-in fade-in zoom-in-95 duration-150">
            <div className="flex items-center justify-between pb-2 mb-3 border-b">
              <h4 className="text-xs font-bold text-slate-900 uppercase">
                Digital Touch Signature
              </h4>
              <button
                type="button"
                onClick={() => setShowSigModal(false)}
                className="text-slate-400 hover:text-slate-700"
              >
                <X size={16} />
              </button>
            </div>
            <SignaturePad
              label={`Signatory: ${guardianName || context.patientName || 'Signee'}`}
              onSave={(dataUrl) => {
                setPatientSignature(dataUrl);
                setShowSigModal(false);
                toast.success('Signature captured successfully');
              }}
              savedSignature={patientSignature}
            />
            <div className="flex justify-end pt-3">
              <button
                type="button"
                onClick={() => setShowSigModal(false)}
                className="px-3 py-1.5 text-xs font-bold text-slate-600 hover:bg-slate-100 rounded-lg"
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
