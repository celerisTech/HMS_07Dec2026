'use client';

import React, { useState, useEffect, useMemo } from 'react';
import {
  FileText, Plus, Search, Edit3, Trash2, Eye, CheckCircle2,
  AlertCircle, Upload, X, Check, RefreshCw, Layers, ShieldCheck,
  Activity, Scissors, Droplets, Image as ImageIcon, Sliders, ArrowRight
} from 'lucide-react';
import { toast } from 'sonner';
import { HOSPITAL_FORMS_REGISTRY, FormDefinition, HOSPITAL_HEADER_CONFIG, HospitalHeaderConfig } from '@/lib/reports/hospital-forms-registry';
import { generateStandardHospitalFormHtml } from '@/lib/reports/form-generator';
import {
  CustomFormDefinition,
  CustomFormField,
  CustomFormSection,
  FORM_STAGES_CONFIG,
  FIELD_TYPE_OPTIONS,
  CustomFieldType
} from '@/lib/reports/custom-forms-types';
import { generateDynamicFormA4Html } from '@/lib/reports/dynamic-form-generator';

export default function HospitalFormsManagerView() {
  const [customForms, setCustomForms] = useState<CustomFormDefinition[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedStageFilter, setSelectedStageFilter] = useState<string>('ALL');

  // Preview Modal State
  const [previewModalOpen, setPreviewModalOpen] = useState(false);
  const [previewHtml, setPreviewHtml] = useState('');
  const [previewTitle, setPreviewTitle] = useState('');

  // Form Builder Modal State
  const [builderModalOpen, setBuilderModalOpen] = useState(false);
  const [editingForm, setEditingForm] = useState<CustomFormDefinition | null>(null);

  // Dynamic Hospital Branding Config
  const [hospitalBranding, setHospitalBranding] = useState<HospitalHeaderConfig>(HOSPITAL_HEADER_CONFIG);
  const [brandingModalOpen, setBrandingModalOpen] = useState(false);
  const [editBrandingForm, setEditBrandingForm] = useState<HospitalHeaderConfig>(HOSPITAL_HEADER_CONFIG);

  const fetchBranding = async () => {
    try {
      const res = await fetch('/api/hospital/branding');
      if (res.ok) {
        const json = await res.json();
        if (json.success && json.data) {
          const b: HospitalHeaderConfig = {
            hospitalName: json.data.hospitalName || 'RITHEESH HOSPITAL',
            hospitalTamilName: json.data.hospitalTamilName || 'ரித்தீஷ் மருத்துவமனை',
            addressLine1: json.data.address || 'No. 113/28, Mysore Trunk Road, SRN Lane, VIP Nagar',
            addressLine2: json.data.addressLine2 || 'Rangasamuthiram, Sathyamangalam, Erode - 638 402',
            phone1: json.data.phone || '04295 224544',
            phone2: json.data.emergencyPhone || '94421 79699',
            email: json.data.email || 'ritheeshhospital@gmail.com',
            nabhText: json.data.nabhStatus || 'PRE-ACCREDITED',
            tagline: json.data.subTitle || 'PRE-ENTRY LEVEL NABH HOSPITAL',
            logoUrl: json.data.logoUrl || ''
          };
          setHospitalBranding(b);
          setEditBrandingForm(b);
        }
      }
    } catch (e) {
      console.warn('Failed to fetch hospital branding:', e);
    }
  };

  useEffect(() => {
    fetchBranding();
  }, []);

  // Fetch custom forms from API
  const fetchCustomForms = async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/clinical/custom-forms');
      if (res.ok) {
        const json = await res.json();
        if (json.success && Array.isArray(json.data)) {
          setCustomForms(json.data);
        }
      }
    } catch (err) {
      console.error('Failed to load custom forms:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchCustomForms();
  }, []);

  // Combined Form List (Built-in Standard + Custom Dynamic)
  const combinedForms = useMemo(() => {
    const list: Array<{
      code: string;
      title: string;
      category: string;
      stage: string;
      pageCount: number;
      description?: string;
      isCustom: boolean;
      customDef?: CustomFormDefinition;
    }> = [];

    // Built-in standard forms
    HOSPITAL_FORMS_REGISTRY.forEach(f => {
      let stage = 'STAGE_WARD_MONITORING';
      if (['RH/001', 'RH/001_CARD', 'RH/002', 'RH/015', 'RH/016', 'RH/017', 'RH/028', 'RH/040'].includes(f.code)) {
        stage = 'STAGE_ADMISSION';
      } else if (['RH/018', 'RH/019', 'RH/020', 'RH/021', 'RH/022', 'RH/023', 'RH/024', 'RH/025', 'RH/026', 'RH/032'].includes(f.code)) {
        stage = 'STAGE_OT_SURGERY';
      } else if (['RH/027', 'RH/031', 'RH/033', 'RH/034'].includes(f.code)) {
        stage = 'STAGE_TRANSFUSION_SPECIALIZED';
      } else if (['RH/036', 'RH/037', 'RH/038', 'RH/039'].includes(f.code)) {
        stage = 'STAGE_DISCHARGE_SUMMARY';
      }

      list.push({
        code: f.code,
        title: f.title,
        category: f.category,
        stage,
        pageCount: f.pageCount || 1,
        description: f.description,
        isCustom: false
      });
    });

    // Custom dynamic forms
    customForms.forEach(cf => {
      // If code overrides a built-in form, replace it; else append
      const existingIdx = list.findIndex(item => item.code.toUpperCase() === cf.code.toUpperCase());
      const item = {
        code: cf.code,
        title: cf.title,
        category: cf.category || 'INPATIENT_MONITORING',
        stage: cf.stage || 'STAGE_WARD_MONITORING',
        pageCount: cf.pageCount || 1,
        description: cf.description,
        isCustom: true,
        customDef: cf
      };

      if (existingIdx >= 0) {
        list[existingIdx] = item;
      } else {
        list.push(item);
      }
    });

    return list;
  }, [customForms]);

  // Filtered List
  const filteredForms = useMemo(() => {
    return combinedForms.filter(f => {
      const matchSearch =
        f.code.toLowerCase().includes(searchQuery.toLowerCase()) ||
        f.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
        (f.description && f.description.toLowerCase().includes(searchQuery.toLowerCase()));

      if (!matchSearch) return false;

      if (selectedStageFilter === 'ALL') return true;
      if (selectedStageFilter === 'CUSTOM_ONLY') return f.isCustom;
      return f.stage === selectedStageFilter;
    });
  }, [combinedForms, searchQuery, selectedStageFilter]);

  // Open A4 Head-Copy Preview Modal
  const handleOpenPreview = (item: (typeof combinedForms)[0]) => {
    setPreviewTitle(`${item.code} - ${item.title}`);
    if (item.isCustom && item.customDef) {
      const html = generateDynamicFormA4Html({
        formDef: item.customDef,
        context: {
          patientName: 'Kannan S',
          age: 38,
          gender: 'Male',
          uhid: 'PAT000042',
          wardRoom: 'Ward-3 / Room 101 Bed 101-1',
          consultantName: 'Dr. Murali M (Pediatrics)',
          date: new Date().toLocaleDateString('en-GB')
        },
        hospitalConfig: hospitalBranding,
        customData: {}
      });
      setPreviewHtml(html);
    } else {
      const html = generateStandardHospitalFormHtml({
        formCode: item.code,
        context: {
          patientName: 'Kannan S',
          age: 38,
          gender: 'Male',
          uhid: 'PAT000042',
          wardRoom: 'Ward-3 / Room 101 Bed 101-1',
          consultantName: 'Dr. Murali M (Pediatrics)',
          date: new Date().toLocaleDateString('en-GB')
        },
        hospitalConfig: hospitalBranding,
        customData: {}
      });
      setPreviewHtml(html);
    }
    setPreviewModalOpen(true);
  };

  // Open Form Builder (New or Edit)
  const handleCreateNewForm = () => {
    setEditingForm({
      id: `cust_${Date.now()}`,
      code: `RH/0${combinedForms.length + 1}`,
      title: '',
      category: 'INPATIENT_MONITORING',
      stage: 'STAGE_WARD_MONITORING',
      description: '',
      pageCount: 1,
      imageUrl: '',
      sections: [
        {
          id: 'sec_1',
          title: '1. Clinical Observations & Baseline Status',
          columns: 2,
          fields: [
            { id: 'chief_complaint', label: 'Chief Complaint & Duration', type: 'text', colSpan: 2 },
            { id: 'vitals_block', label: 'Vital Signs', type: 'vitals_grid', colSpan: 2 }
          ]
        },
        {
          id: 'sec_2',
          title: '2. Clinical Assessment & Notes',
          columns: 1,
          fields: [
            { id: 'clinical_notes', label: 'Detailed Clinical Notes', type: 'textarea' },
            { id: 'signatures_block', label: 'Staff Signatures', type: 'signatures' }
          ]
        }
      ]
    });
    setBuilderModalOpen(true);
  };

  const handleEditCustomForm = (cf: CustomFormDefinition) => {
    setEditingForm(JSON.parse(JSON.stringify(cf)));
    setBuilderModalOpen(true);
  };

  const handleDeleteCustomForm = async (code: string) => {
    if (!confirm(`Are you sure you want to delete custom form ${code}?`)) return;
    try {
      const res = await fetch(`/api/clinical/custom-forms?code=${encodeURIComponent(code)}`, {
        method: 'DELETE'
      });
      if (res.ok) {
        toast.success(`Form ${code} deleted successfully`);
        fetchCustomForms();
      } else {
        toast.error('Failed to delete form');
      }
    } catch {
      toast.error('Error deleting form');
    }
  };

  return (
    <div className="space-y-3.5">
      {/* Top Header Card (OP Manage Theme) */}
      <div className="bg-white border border-slate-300 rounded p-4 shadow-2xs">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <span className="px-2 py-0.5 bg-teal-50 text-teal-800 border border-teal-300 rounded text-[11px] font-bold uppercase tracking-wider">
                NABH Clinical Standard & Dynamic Form Engine
              </span>
            </div>
            <h2 className="text-base font-bold text-slate-900 mt-1.5 tracking-tight">Hospital Clinical Forms Manager</h2>
            <p className="text-slate-600 text-xs mt-0.5 max-w-2xl">
              Configure, customize, and add new hospital standard clinical forms. Upload hard-copy scanned templates, visually build digital fields, and generate official legal A4 head-copy documents.
            </p>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleCreateNewForm}
              className="px-3.5 py-2 bg-teal-600 hover:bg-teal-700 text-white rounded font-bold text-xs shadow-2xs flex items-center gap-1.5 cursor-pointer transition-colors"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>+ Add New Hospital Form</span>
            </button>
            <button
              type="button"
              onClick={fetchCustomForms}
              className="p-2 bg-white hover:bg-slate-100 text-slate-700 border border-slate-300 rounded text-xs cursor-pointer transition-colors shadow-2xs"
              title="Refresh Forms"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            </button>
          </div>
        </div>

        {/* Stats Row */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 mt-4 pt-3.5 border-t border-slate-200 text-xs">
          <div className="bg-slate-50 border border-slate-200 rounded p-2.5">
            <span className="text-slate-600 block text-[10px] font-bold uppercase">Total Forms</span>
            <span className="text-lg font-bold text-slate-900">{combinedForms.length}</span>
          </div>
          <div className="bg-slate-50 border border-slate-200 rounded p-2.5">
            <span className="text-slate-600 block text-[10px] font-bold uppercase">NABH Standard Built-in</span>
            <span className="text-lg font-bold text-teal-700">{HOSPITAL_FORMS_REGISTRY.length}</span>
          </div>
          <div className="bg-slate-50 border border-slate-200 rounded p-2.5">
            <span className="text-slate-600 block text-[10px] font-bold uppercase">Custom Dynamic Forms</span>
            <span className="text-lg font-bold text-emerald-700">{customForms.length}</span>
          </div>
          <div className="bg-slate-50 border border-slate-200 rounded p-2.5">
            <span className="text-slate-600 block text-[10px] font-bold uppercase">Ward Bedside Forms</span>
            <span className="text-lg font-bold text-indigo-700">
              {combinedForms.filter(f => f.stage === 'STAGE_WARD_MONITORING').length}
            </span>
          </div>
        </div>
      </div>

      {/* Filter and Search Bar */}
      <div className="bg-white border border-slate-300 rounded p-3 space-y-2.5 shadow-2xs">
        <div className="flex flex-wrap items-center justify-between gap-3">
          {/* Stage Filter Pills */}
          <div className="flex flex-wrap gap-1.5 text-xs font-semibold">
            {[
              { id: 'ALL', label: 'All Forms' },
              { id: 'STAGE_ADMISSION', label: '1. Admission & Consents' },
              { id: 'STAGE_OT_SURGERY', label: '2. OT & Surgery' },
              { id: 'STAGE_WARD_MONITORING', label: '3. Ward Monitoring' },
              { id: 'STAGE_TRANSFUSION_SPECIALIZED', label: '4. Transfusion' },
              { id: 'STAGE_DISCHARGE_SUMMARY', label: '5. Discharge & MRD' },
              { id: 'CUSTOM_ONLY', label: '★ Custom Forms Only' }
            ].map(pill => {
              const active = selectedStageFilter === pill.id;
              return (
                <button
                  key={pill.id}
                  type="button"
                  onClick={() => setSelectedStageFilter(pill.id)}
                  className={`px-3 py-1.5 rounded-full text-xs font-bold transition-colors cursor-pointer ${active
                    ? 'bg-teal-700 text-white shadow-xs'
                    : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                    }`}
                >
                  {pill.label}
                </button>
              );
            })}
          </div>

          {/* Search Input */}
          <div className="relative min-w-[240px]">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
            <input
              type="text"
              placeholder="Search code, title, keywords..."
              className="w-full pl-9 pr-3 py-1.5 border border-slate-300 rounded-lg text-xs font-semibold focus:ring-1 focus:ring-teal-500 focus:outline-none"
              value={searchQuery}
              onChange={e => setSearchQuery(e.target.value)}
            />
          </div>
        </div>
      </div>

      {/* Forms Table / Grid */}
      <div className="bg-white border border-slate-200 rounded-lg overflow-hidden shadow-xs">
        <div className="divide-y divide-slate-200">
          {filteredForms.length === 0 ? (
            <div className="p-8 text-center text-slate-400">
              <FileText className="w-10 h-10 mx-auto text-slate-300 mb-2" />
              <p className="text-sm font-semibold">No hospital forms match your search filter.</p>
              <button
                type="button"
                onClick={handleCreateNewForm}
                className="mt-3 px-3 py-1.5 bg-teal-700 text-white rounded text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                Create Custom Form Now
              </button>
            </div>
          ) : (
            filteredForms.map(form => (
              <div
                key={form.code}
                className="p-4 hover:bg-slate-50/80 transition-colors flex flex-wrap items-center justify-between gap-3"
              >
                <div className="flex items-start gap-3 flex-1 min-w-[280px]">
                  <span className="px-2.5 py-1 bg-slate-100 border border-slate-300 font-mono text-xs font-black text-slate-800 rounded shrink-0">
                    {form.code}
                  </span>
                  <div>
                    <div className="flex items-center gap-2">
                      <h4 className="text-xs font-bold text-slate-900">{form.title}</h4>
                      {form.isCustom ? (
                        <span className="px-2 py-0.5 bg-emerald-100 text-emerald-800 border border-emerald-300 rounded-full text-[10px] font-black">
                          Custom Dynamic
                        </span>
                      ) : (
                        <span className="px-2 py-0.5 bg-slate-100 text-slate-600 border border-slate-200 rounded-full text-[10px] font-bold">
                          NABH Standard
                        </span>
                      )}
                      <span className="px-2 py-0.5 bg-blue-50 text-blue-700 rounded text-[10px] font-semibold">
                        {form.pageCount} {form.pageCount > 1 ? 'Pages' : 'Page'}
                      </span>
                    </div>
                    {form.description && (
                      <p className="text-[11px] text-slate-500 mt-1 line-clamp-1">{form.description}</p>
                    )}
                  </div>
                </div>

                {/* Action Buttons */}
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => handleOpenPreview(form)}
                    className="px-2.5 py-1.5 bg-white hover:bg-slate-100 text-slate-700 border border-slate-300 rounded text-xs font-bold flex items-center gap-1.5 cursor-pointer transition-colors shadow-2xs"
                    title="Preview A4 Head-Copy Legal Printout"
                  >
                    <Eye className="w-3.5 h-3.5 text-teal-600" />
                    Preview A4 Copy
                  </button>

                  {form.isCustom && form.customDef && (
                    <>
                      <button
                        type="button"
                        onClick={() => handleEditCustomForm(form.customDef!)}
                        className="px-2.5 py-1.5 bg-teal-50 hover:bg-teal-100 text-teal-800 border border-teal-300 rounded text-xs font-bold flex items-center gap-1.5 cursor-pointer transition-colors"
                        title="Edit Form Schema"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                        Edit Fields
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteCustomForm(form.code)}
                        className="p-1.5 text-rose-600 hover:bg-rose-50 rounded border border-rose-200 cursor-pointer transition-colors"
                        title="Delete Form"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </>
                  )}
                </div>
              </div>
            ))
          )}
        </div>
      </div>

      {/* ───────────────────────────────────────────────────────────── */}
      {/* PREVIEW A4 HEAD-COPY MODAL                                    */}
      {/* ───────────────────────────────────────────────────────────── */}
      {previewModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-xl shadow-2xl w-full max-w-4xl max-h-[92vh] flex flex-col overflow-hidden">
            <div className="p-4 bg-slate-900 text-white flex items-center justify-between">
              <div className="flex items-center gap-2">
                <FileText className="w-4 h-4 text-teal-400" />
                <h3 className="text-sm font-bold truncate max-w-xl">{previewTitle}</h3>
                <span className="text-[10px] bg-teal-500/30 text-teal-200 px-2 py-0.5 rounded font-mono">
                  Live A4 Head-Copy Preview
                </span>
              </div>
              <button
                type="button"
                onClick={() => setPreviewModalOpen(false)}
                className="p-1 text-slate-400 hover:text-white rounded cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="flex-1 overflow-auto bg-slate-100 p-4">
              <iframe
                title="A4 Preview"
                srcDoc={previewHtml}
                className="w-full min-h-[700px] border-0 rounded bg-white shadow-md mx-auto"
              />
            </div>
          </div>
        </div>
      )}

      {/* ───────────────────────────────────────────────────────────── */}
      {/* FORM BUILDER MODAL (HEAD-COPY PHOTO UPLOAD + FIELD BUILDER)   */}
      {/* ───────────────────────────────────────────────────────────── */}
      {builderModalOpen && editingForm && (
        <FormBuilderModal
          initialForm={editingForm}
          onClose={() => setBuilderModalOpen(false)}
          onSaved={() => {
            setBuilderModalOpen(false);
            fetchCustomForms();
          }}
        />
      )}
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// SUB-COMPONENT: FULL FORM BUILDER MODAL
// ─────────────────────────────────────────────────────────────────────────────
function FormBuilderModal({
  initialForm,
  onClose,
  onSaved
}: {
  initialForm: CustomFormDefinition;
  onClose: () => void;
  onSaved: () => void;
}) {
  const [formState, setFormState] = useState<CustomFormDefinition>(initialForm);
  const [activeStep, setActiveStep] = useState<'info_photo' | 'fields' | 'preview'>('info_photo');
  const [saving, setSaving] = useState(false);

  // Field type picker modal state
  const [addingFieldToSectionId, setAddingFieldToSectionId] = useState<string | null>(null);

  // Update basic fields
  const updateMeta = (key: keyof CustomFormDefinition, val: any) => {
    setFormState(prev => ({ ...prev, [key]: val }));
  };

  // Hard-copy photo upload
  const handlePhotoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (file.size > 5 * 1024 * 1024) {
      toast.error('File size must be under 5MB');
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      updateMeta('imageUrl', reader.result as string);
      toast.success('Hard-copy form photo attached successfully!');
    };
    reader.readAsDataURL(file);
  };

  // Section Management
  const handleAddSection = () => {
    const newSec: CustomFormSection = {
      id: `sec_${Date.now()}`,
      title: `${formState.sections.length + 1}. New Clinical Section`,
      columns: 2,
      fields: []
    };
    setFormState(prev => ({
      ...prev,
      sections: [...prev.sections, newSec]
    }));
  };

  const handleUpdateSectionTitle = (secId: string, title: string) => {
    setFormState(prev => ({
      ...prev,
      sections: prev.sections.map(s => (s.id === secId ? { ...s, title } : s))
    }));
  };

  const handleUpdateSectionCols = (secId: string, cols: 1 | 2 | 3 | 4) => {
    setFormState(prev => ({
      ...prev,
      sections: prev.sections.map(s => (s.id === secId ? { ...s, columns: cols } : s))
    }));
  };

  const handleDeleteSection = (secId: string) => {
    if (!confirm('Delete this entire section and its fields?')) return;
    setFormState(prev => ({
      ...prev,
      sections: prev.sections.filter(s => s.id !== secId)
    }));
  };

  // Field Management
  const handleAddField = (secId: string, type: CustomFieldType) => {
    const fieldTypeInfo = FIELD_TYPE_OPTIONS.find(t => t.type === type);
    const newField: CustomFormField = {
      id: `field_${Date.now()}`,
      label: fieldTypeInfo?.label || 'New Field',
      type,
      placeholder: '',
      colSpan: type === 'textarea' || type === 'vitals_grid' || type === 'dynamic_table' || type === 'signatures' ? 4 : 1,
      options: type === 'options_pills' ? ['Normal', 'Abnormal', 'NA'] : type === 'checklist' ? ['Check 1', 'Check 2', 'Check 3'] : undefined,
      tableColumns: type === 'dynamic_table' ? [
        { id: 'col1', label: 'Item / Observation' },
        { id: 'col2', label: 'Dosage / Reading' },
        { id: 'col3', label: 'Timing / Remarks' }
      ] : undefined
    };

    setFormState(prev => ({
      ...prev,
      sections: prev.sections.map(s => {
        if (s.id === secId) {
          return { ...s, fields: [...s.fields, newField] };
        }
        return s;
      })
    }));
    setAddingFieldToSectionId(null);
  };

  const handleUpdateField = (secId: string, fieldId: string, updates: Partial<CustomFormField>) => {
    setFormState(prev => ({
      ...prev,
      sections: prev.sections.map(s => {
        if (s.id === secId) {
          return {
            ...s,
            fields: s.fields.map(f => (f.id === fieldId ? { ...f, ...updates } : f))
          };
        }
        return s;
      })
    }));
  };

  const handleDeleteField = (secId: string, fieldId: string) => {
    setFormState(prev => ({
      ...prev,
      sections: prev.sections.map(s => {
        if (s.id === secId) {
          return {
            ...s,
            fields: s.fields.filter(f => f.id !== fieldId)
          };
        }
        return s;
      })
    }));
  };

  // Save to API
  const handleSaveForm = async () => {
    if (!formState.code || !formState.title) {
      toast.error('Please enter both Form Code and Title');
      return;
    }

    setSaving(true);
    try {
      const res = await fetch('/api/clinical/custom-forms', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(formState)
      });
      const json = await res.json();
      if (json.success) {
        toast.success(`Form ${formState.code} saved and activated across IP Ward Monitoring!`);
        onSaved();
      } else {
        toast.error(json.error || 'Failed to save form');
      }
    } catch {
      toast.error('Error saving form to server');
    } finally {
      setSaving(false);
    }
  };

  // Generated Preview HTML for step 3
  const previewHtml = useMemo(() => {
    return generateDynamicFormA4Html({
      formDef: formState,
      context: {
        patientName: 'Kannan S',
        age: 38,
        gender: 'Male',
        uhid: 'PAT000042',
        wardRoom: 'Ward-3 / Room 101 Bed 101-1',
        consultantName: 'Dr. Murali M (Pediatrics)',
        date: new Date().toLocaleDateString('en-GB')
      },
      customData: {}
    });
  }, [formState]);

  return (
    <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-xs flex items-center justify-center p-3 sm:p-5">
      <div className="bg-white rounded-xl shadow-2xl w-full max-w-6xl max-h-[94vh] flex flex-col overflow-hidden">
        {/* Modal Top Bar */}
        <div className="p-4 bg-slate-900 text-white flex items-center justify-between border-b border-slate-800">
          <div className="flex items-center gap-3">
            <span className="px-2.5 py-1 bg-teal-600 font-mono text-xs font-black rounded">
              {formState.code || 'NEW FORM'}
            </span>
            <div>
              <h3 className="text-sm font-bold truncate">
                {formState.title || 'Create Hospital Standard Form'}
              </h3>
              <p className="text-[11px] text-teal-300">
                Visual Form Designer • Scanned Head-Copy Photo Matching • Instant A4 Generation
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {/* Steps Navigation Buttons */}
            <div className="flex bg-slate-800 p-0.5 rounded-lg text-xs font-bold mr-2">
              <button
                type="button"
                onClick={() => setActiveStep('info_photo')}
                className={`px-3 py-1 rounded cursor-pointer ${activeStep === 'info_photo' ? 'bg-teal-600 text-white' : 'text-slate-300 hover:text-white'
                  }`}
              >
                1. Info & Photo
              </button>
              <button
                type="button"
                onClick={() => setActiveStep('fields')}
                className={`px-3 py-1 rounded cursor-pointer ${activeStep === 'fields' ? 'bg-teal-600 text-white' : 'text-slate-300 hover:text-white'
                  }`}
              >
                2. Visual Fields ({formState.sections.reduce((acc, s) => acc + s.fields.length, 0)})
              </button>
              <button
                type="button"
                onClick={() => setActiveStep('preview')}
                className={`px-3 py-1 rounded cursor-pointer ${activeStep === 'preview' ? 'bg-teal-600 text-white' : 'text-slate-300 hover:text-white'
                  }`}
              >
                3. A4 Head-Copy Preview
              </button>
            </div>

            <button
              type="button"
              onClick={handleSaveForm}
              disabled={saving}
              className="px-4 py-1.5 bg-emerald-600 hover:bg-emerald-500 text-white rounded font-bold text-xs flex items-center gap-1.5 cursor-pointer shadow-sm disabled:opacity-50"
            >
              <Check className="w-3.5 h-3.5" />
              {saving ? 'Saving...' : 'Save & Activate'}
            </button>

            <button
              type="button"
              onClick={onClose}
              className="p-1 text-slate-400 hover:text-white rounded cursor-pointer ml-1"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Modal Body Area */}
        <div className="flex-1 overflow-auto p-5 bg-slate-100">
          {/* ───────────────────────────────────────────────────────── */}
          {/* STEP 1: FORM INFO & HEAD-COPY PHOTO UPLOAD                */}
          {/* ───────────────────────────────────────────────────────── */}
          {activeStep === 'info_photo' && (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 max-w-5xl mx-auto">
              {/* Form Metadata */}
              <div className="bg-white border border-slate-200 rounded-lg p-5 space-y-4 shadow-2xs">
                <h4 className="text-xs font-bold text-slate-800 uppercase tracking-wider border-b pb-2">
                  Form Identification & Categorization
                </h4>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] font-bold text-slate-700 uppercase mb-1">
                      Form Code *
                    </label>
                    <input
                      type="text"
                      placeholder="e.g., RH/041"
                      className="w-full px-3 py-2 border border-slate-300 rounded font-mono font-bold text-xs"
                      value={formState.code}
                      onChange={e => updateMeta('code', e.target.value.toUpperCase())}
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-slate-700 uppercase mb-1">
                      Page Count
                    </label>
                    <select
                      className="w-full px-3 py-2 border border-slate-300 rounded text-xs font-semibold bg-white"
                      value={formState.pageCount}
                      onChange={e => updateMeta('pageCount', Number(e.target.value))}
                    >
                      <option value={1}>1 Page Form</option>
                      <option value={2}>2 Pages Form (Front & Back)</option>
                    </select>
                  </div>
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-slate-700 uppercase mb-1">
                    Form Title *
                  </label>
                  <input
                    type="text"
                    placeholder="e.g., PHYSIOTHERAPY ASSESSMENT & REHABILITATION FORM"
                    className="w-full px-3 py-2 border border-slate-300 rounded text-xs font-bold text-slate-900"
                    value={formState.title}
                    onChange={e => updateMeta('title', e.target.value)}
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-slate-700 uppercase mb-1">
                    Care Stage (Where does this form appear?)
                  </label>
                  <select
                    className="w-full px-3 py-2 border border-slate-300 rounded text-xs font-semibold bg-white"
                    value={formState.stage}
                    onChange={e => updateMeta('stage', e.target.value)}
                  >
                    {FORM_STAGES_CONFIG.map(st => (
                      <option key={st.id} value={st.id}>
                        {st.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-slate-700 uppercase mb-1">
                    Clinical Purpose & Instructions
                  </label>
                  <textarea
                    rows={3}
                    placeholder="Brief description of when this form is filled (e.g. Daily bedside physiotherapy rehabilitation progress)..."
                    className="w-full px-3 py-2 border border-slate-300 rounded text-xs"
                    value={formState.description || ''}
                    onChange={e => updateMeta('description', e.target.value)}
                  />
                </div>
              </div>

              {/* Hard-Copy Photo Upload Card */}
              <div className="bg-white border border-slate-200 rounded-lg p-5 space-y-4 shadow-2xs">
                <div className="flex items-center justify-between border-b pb-2">
                  <h4 className="text-xs font-bold text-slate-800 uppercase tracking-wider flex items-center gap-1.5">
                    <ImageIcon className="w-4 h-4 text-teal-600" />
                    Physical Hard-Copy Form Photo
                  </h4>
                  {formState.imageUrl && (
                    <button
                      type="button"
                      onClick={() => updateMeta('imageUrl', '')}
                      className="text-rose-600 hover:text-rose-800 text-[10px] font-bold cursor-pointer"
                    >
                      Remove Photo
                    </button>
                  )}
                </div>

                <p className="text-xs text-slate-500">
                  Upload a photo or scanned copy of the hospital's physical paper form. You will be able to reference it on the screen while configuring fields in Step 2!
                </p>

                {formState.imageUrl ? (
                  <div className="border border-slate-200 rounded-lg overflow-hidden max-h-[350px] relative bg-slate-50">
                    <img
                      src={formState.imageUrl}
                      alt="Hard-Copy Reference Form"
                      className="w-full h-full object-contain mx-auto"
                    />
                  </div>
                ) : (
                  <label className="border-2 border-dashed border-slate-300 hover:border-teal-500 rounded-xl p-8 flex flex-col items-center justify-center cursor-pointer transition-colors bg-slate-50 hover:bg-teal-50/20 text-center">
                    <Upload className="w-8 h-8 text-teal-600 mb-2" />
                    <span className="text-xs font-bold text-slate-800">
                      Click to upload scanned form photo
                    </span>
                    <span className="text-[10px] text-slate-400 mt-0.5">
                      JPG, PNG, WebP up to 5MB
                    </span>
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={handlePhotoUpload}
                    />
                  </label>
                )}
              </div>
            </div>
          )}

          {/* ───────────────────────────────────────────────────────── */}
          {/* STEP 2: VISUAL SECTION & FIELD BUILDER                    */}
          {/* ───────────────────────────────────────────────────────── */}
          {activeStep === 'fields' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 max-w-7xl mx-auto">
              {/* Optional Left Sticky Column: Uploaded Form Photo Reference */}
              {formState.imageUrl && (
                <div className="lg:col-span-4 bg-white border border-slate-200 rounded-lg p-3 shadow-2xs h-fit sticky top-2">
                  <span className="text-[11px] font-bold text-slate-700 uppercase tracking-wider block mb-2">
                    Scanned Form Reference (Look & Match Fields)
                  </span>
                  <div className="border rounded overflow-hidden max-h-[550px] overflow-y-auto">
                    <img
                      src={formState.imageUrl}
                      alt="Hard-Copy Form Reference"
                      className="w-full object-contain"
                    />
                  </div>
                </div>
              )}

              {/* Main Fields Designer Column */}
              <div className={formState.imageUrl ? 'lg:col-span-8 space-y-4' : 'lg:col-span-12 space-y-4'}>
                <div className="flex items-center justify-between">
                  <h4 className="text-xs font-bold text-slate-800 uppercase tracking-wider">
                    Form Sections & Clinical Field Controls
                  </h4>
                  <button
                    type="button"
                    onClick={handleAddSection}
                    className="px-3 py-1.5 bg-teal-700 hover:bg-teal-800 text-white rounded text-xs font-bold flex items-center gap-1.5 cursor-pointer shadow-xs"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    + Add New Section
                  </button>
                </div>

                {formState.sections.map((sec, secIdx) => (
                  <div
                    key={sec.id}
                    className="bg-white border border-slate-200 rounded-xl p-4 space-y-3 shadow-xs"
                  >
                    {/* Section Header Controls */}
                    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-2.5">
                      <div className="flex items-center gap-2 flex-1">
                        <span className="h-5 w-5 rounded-full bg-slate-900 text-white font-bold text-[10px] flex items-center justify-center shrink-0">
                          {secIdx + 1}
                        </span>
                        <input
                          type="text"
                          className="font-bold text-xs text-slate-900 border-b border-transparent hover:border-slate-300 focus:border-teal-500 focus:outline-none px-1 py-0.5 w-full max-w-md"
                          value={sec.title}
                          onChange={e => handleUpdateSectionTitle(sec.id, e.target.value)}
                        />
                      </div>

                      <div className="flex items-center gap-2">
                        {/* Grid Columns Selector */}
                        <div className="flex items-center gap-1 text-[11px] text-slate-500 font-semibold mr-2">
                          <span>Columns:</span>
                          {[1, 2, 3, 4].map(c => (
                            <button
                              key={c}
                              type="button"
                              onClick={() => handleUpdateSectionCols(sec.id, c as any)}
                              className={`h-5 w-5 rounded text-[10px] font-bold cursor-pointer ${sec.columns === c
                                ? 'bg-slate-800 text-white'
                                : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                                }`}
                            >
                              {c}
                            </button>
                          ))}
                        </div>

                        <button
                          type="button"
                          onClick={() => setAddingFieldToSectionId(sec.id)}
                          className="px-2.5 py-1 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-300 rounded text-[11px] font-bold flex items-center gap-1 cursor-pointer"
                        >
                          <Plus className="w-3 h-3" />
                          Add Field
                        </button>

                        <button
                          type="button"
                          onClick={() => handleDeleteSection(sec.id)}
                          className="p-1 text-slate-400 hover:text-rose-600 cursor-pointer"
                          title="Delete Section"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>

                    {/* Section Fields List */}
                    <div className="space-y-2">
                      {sec.fields.length === 0 ? (
                        <div className="p-4 border-2 border-dashed border-slate-200 rounded-lg text-center text-slate-400 text-xs">
                          No fields in this section yet. Click "+ Add Field" above to add clinical inputs.
                        </div>
                      ) : (
                        sec.fields.map((fld, fldIdx) => (
                          <div
                            key={fld.id}
                            className="p-2.5 bg-slate-50 border border-slate-200 rounded-lg flex flex-wrap items-center justify-between gap-3 text-xs"
                          >
                            <div className="flex items-center gap-2 flex-1 min-w-[220px]">
                              <span className="font-mono text-[10px] text-slate-400 w-4">{fldIdx + 1}.</span>
                              <input
                                type="text"
                                className="font-bold text-xs text-slate-800 bg-white border border-slate-300 rounded px-2 py-1 flex-1"
                                value={fld.label}
                                onChange={e => handleUpdateField(sec.id, fld.id, { label: e.target.value })}
                                placeholder="Field Label..."
                              />
                              <span className="px-2 py-0.5 bg-slate-200 text-slate-700 font-mono text-[10px] rounded uppercase shrink-0">
                                {fld.type}
                              </span>
                            </div>

                            {/* Field Specific Customization Controls */}
                            <div className="flex items-center gap-2">
                              {(fld.type === 'options_pills' || fld.type === 'select' || fld.type === 'checklist') && (
                                <input
                                  type="text"
                                  placeholder="Options (comma separated)"
                                  className="px-2 py-1 bg-white border border-slate-300 rounded text-[10px] w-48"
                                  value={(fld.options || []).join(', ')}
                                  onChange={e =>
                                    handleUpdateField(sec.id, fld.id, {
                                      options: e.target.value.split(',').map(s => s.trim()).filter(Boolean)
                                    })
                                  }
                                />
                              )}

                              {(fld.type === 'text' || fld.type === 'number') && (
                                <input
                                  type="text"
                                  placeholder="Unit (e.g. mmHg, cm)"
                                  className="px-2 py-1 bg-white border border-slate-300 rounded text-[10px] w-20 text-center"
                                  value={fld.unit || ''}
                                  onChange={e => handleUpdateField(sec.id, fld.id, { unit: e.target.value })}
                                />
                              )}

                              <button
                                type="button"
                                onClick={() => handleDeleteField(sec.id, fld.id)}
                                className="p-1 text-slate-400 hover:text-rose-600 cursor-pointer"
                                title="Delete Field"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </div>
                        ))
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* ───────────────────────────────────────────────────────── */}
          {/* STEP 3: LIVE A4 HEAD-COPY PREVIEW                         */}
          {/* ───────────────────────────────────────────────────────── */}
          {activeStep === 'preview' && (
            <div className="max-w-4xl mx-auto space-y-4">
              <div className="p-3 bg-teal-50 border border-teal-200 rounded-lg text-xs text-teal-900 flex items-center justify-between">
                <span>
                  <strong>Official Stationary Head-Copy Replica:</strong> Shows exact layout with Hospital Header, Demographic Box, Underline Dotted Fill lines, and Page Footer.
                </span>
                <span className="font-mono font-bold text-teal-800">{formState.code}</span>
              </div>

              <div className="bg-white rounded-lg shadow-md p-2 border overflow-auto">
                <iframe
                  title="A4 Head-Copy"
                  srcDoc={previewHtml}
                  className="w-full min-h-[750px] border-0"
                />
              </div>
            </div>
          )}
        </div>

        {/* ───────────────────────────────────────────────────────── */}
        {/* ADD FIELD PICKER MODAL POPUP                              */}
        {/* ───────────────────────────────────────────────────────── */}
        {addingFieldToSectionId && (
          <div className="fixed inset-0 z-60 bg-black/50 backdrop-blur-2xs flex items-center justify-center p-4">
            <div className="bg-white rounded-xl shadow-2xl w-full max-w-lg p-5 space-y-4">
              <div className="flex items-center justify-between border-b pb-2">
                <h4 className="text-xs font-bold text-slate-800 uppercase tracking-wider">
                  Select Clinical Field Type
                </h4>
                <button
                  type="button"
                  onClick={() => setAddingFieldToSectionId(null)}
                  className="p-1 text-slate-400 hover:text-slate-700"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="grid grid-cols-2 gap-2 max-h-[420px] overflow-y-auto p-1">
                {FIELD_TYPE_OPTIONS.map(opt => (
                  <button
                    key={opt.type}
                    type="button"
                    onClick={() => handleAddField(addingFieldToSectionId, opt.type)}
                    className="p-2.5 bg-slate-50 hover:bg-teal-50 border border-slate-200 hover:border-teal-300 rounded-lg text-left cursor-pointer transition-colors"
                  >
                    <span className="block text-xs font-bold text-slate-900">{opt.label}</span>
                    <span className="block text-[10px] text-slate-500 mt-0.5 line-clamp-2">
                      {opt.description}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

