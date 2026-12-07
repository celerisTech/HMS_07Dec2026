'use client';

import React, { useState, useEffect } from 'react';
import {
  ClipboardList, Plus, Trash2, Edit2, Check, X, RotateCcw, Save,
  Activity, Search, FlaskConical, Stethoscope, AlertCircle, Tag,
  Sliders, ChevronRight, CheckCircle2, ShieldAlert, Sparkles,
  Info, Eye, Layout, Heart
} from 'lucide-react';
import { toast } from 'sonner';
import {
  OPCaseSheetConfig,
  DEFAULT_OP_CASESHEET_CONFIG,
  ComorbidityConfigItem,
  ExaminationConfigItem,
  VitalConfigItem,
  SystemicConfigItem,
  InvestigationConfigItem
} from '@/lib/config/op-casesheet-config';

export default function OPCaseSheetConfigView() {
  // ═════════════════════════════════════════════════════════════════════════
  // OP CASE SHEET CONFIG STATE
  // ═════════════════════════════════════════════════════════════════════════
  const [config, setConfig] = useState<OPCaseSheetConfig>(DEFAULT_OP_CASESHEET_CONFIG);
  const [loadingConfig, setLoadingConfig] = useState(true);
  const [savingConfig, setSavingConfig] = useState(false);

  // Inline "Then and There" Add Form States
  const [newComorbidityInput, setNewComorbidityInput] = useState('');
  const [showAddComorbidity, setShowAddComorbidity] = useState(false);

  const [newExamInput, setNewExamInput] = useState('');
  const [showAddExam, setShowAddExam] = useState(false);

  const [newVitalLabel, setNewVitalLabel] = useState('');
  const [newVitalUnit, setNewVitalUnit] = useState('');
  const [newVitalOptions, setNewVitalOptions] = useState('');
  const [showAddVital, setShowAddVital] = useState(false);

  const [newSystemicInput, setNewSystemicInput] = useState('');
  const [showAddSystemic, setShowAddSystemic] = useState(false);

  const [newInvLabel, setNewInvLabel] = useState('');
  const [newInvUnit, setNewInvUnit] = useState('');
  const [showAddInv, setShowAddInv] = useState(false);

  // Sub-option adding state for vitals (e.g. R, L, UL, LL, Sitting, Supine)
  const [addingOptionVitalId, setAddingOptionVitalId] = useState<string | null>(null);
  const [newOptionInput, setNewOptionInput] = useState('');

  // ═════════════════════════════════════════════════════════════════════════
  // INLINE EDIT (RENAME) STATE FOR ALREADY CREATED FIELDS
  // ═════════════════════════════════════════════════════════════════════════
  const [editingField, setEditingField] = useState<{
    type: 'comorbidity' | 'exam' | 'vital' | 'systemic' | 'investigation';
    id: string;
    label: string;
    code?: string;
    unit?: string;
  } | null>(null);

  useEffect(() => {
    fetchCaseSheetConfig();
  }, []);

  const fetchCaseSheetConfig = async () => {
    setLoadingConfig(true);
    try {
      const res = await fetch('/api/admin/hospital-settings');
      const json = await res.json();
      if (json.success && json.data?.op_casesheet_config) {
        const loaded = json.data.op_casesheet_config;
        if (!loaded.vitalsParameters || loaded.vitalsParameters.length === 0) {
          loaded.vitalsParameters = DEFAULT_OP_CASESHEET_CONFIG.vitalsParameters;
        } else {
          // Ensure default options exist for BP and SpO2 if not set
          loaded.vitalsParameters = loaded.vitalsParameters.map((v: VitalConfigItem) => {
            if (v.key === 'bloodPressure' && (!v.options || v.options.length === 0)) {
              return { ...v, options: ['R', 'L', 'UL', 'LL', 'Sitting', 'Supine'] };
            }
            if (v.key === 'saturation' && (!v.options || v.options.length === 0)) {
              return { ...v, options: ['RA', 'O2 L/min'] };
            }
            return v;
          });
        }
        setConfig(loaded);
      } else {
        setConfig(DEFAULT_OP_CASESHEET_CONFIG);
      }
    } catch (e) {
      console.error('Failed to load OP case sheet config:', e);
      setConfig(DEFAULT_OP_CASESHEET_CONFIG);
    } finally {
      setLoadingConfig(false);
    }
  };

  const handleSaveConfig = async (updatedConfig: OPCaseSheetConfig, silent = false) => {
    setConfig(updatedConfig);
    setSavingConfig(true);
    try {
      const res = await fetch('/api/admin/hospital-settings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          key: 'op_casesheet_config',
          value: updatedConfig,
        }),
      });
      const json = await res.json();
      if (json.success) {
        if (!silent) {
          toast.success('Case sheet updated & saved');
        }
      } else {
        toast.error(json.error || 'Failed to save');
      }
    } catch (e: any) {
      toast.error('Network error saving changes');
    } finally {
      setSavingConfig(false);
    }
  };

  const handleResetDefaults = () => {
    if (confirm('Reset OP Case Sheet fields to standard defaults?')) {
      handleSaveConfig(DEFAULT_OP_CASESHEET_CONFIG);
    }
  };

  // ─────────────────────────────────────────────────────────────────────────
  // INLINE EDIT (RENAME) SAVE HANDLER
  // ─────────────────────────────────────────────────────────────────────────
  const handleSaveInlineEdit = () => {
    if (!editingField || !editingField.label.trim()) {
      setEditingField(null);
      return;
    }
    const val = editingField.label.trim();
    let updated: OPCaseSheetConfig = { ...config };

    if (editingField.type === 'comorbidity') {
      updated.comorbidities = (config.comorbidities || []).map((c) =>
        c.id === editingField.id
          ? { ...c, label: val, code: (editingField.code?.trim() || val).toUpperCase() }
          : c
      );
    } else if (editingField.type === 'exam') {
      updated.examinationItems = (config.examinationItems || []).map((e) =>
        e.id === editingField.id ? { ...e, label: val } : e
      );
    } else if (editingField.type === 'vital') {
      const currentVitals = config.vitalsParameters || DEFAULT_OP_CASESHEET_CONFIG.vitalsParameters || [];
      updated.vitalsParameters = currentVitals.map((v) =>
        v.id === editingField.id ? { ...v, label: val, unit: editingField.unit !== undefined ? editingField.unit.trim() : v.unit } : v
      );
    } else if (editingField.type === 'systemic') {
      updated.systemicSections = (config.systemicSections || []).map((s) =>
        s.id === editingField.id ? { ...s, label: val } : s
      );
    } else if (editingField.type === 'investigation') {
      updated.investigationParameters = (config.investigationParameters || []).map((i) =>
        i.id === editingField.id ? { ...i, label: val, unit: editingField.unit?.trim() } : i
      );
    }

    setEditingField(null);
    toast.success('Field updated successfully');
    handleSaveConfig(updated, true);
  };

  // ─────────────────────────────────────────────────────────────────────────
  // INLINE "THEN AND THERE" ADD & DELETE HANDLERS
  // ─────────────────────────────────────────────────────────────────────────

  // 1. CO-MORBIDITIES
  const handleInlineAddComorbidity = () => {
    const val = newComorbidityInput.trim();
    if (!val) return;
    const code = val.toUpperCase().replace(/\s+/g, '_');
    const newItem: ComorbidityConfigItem = {
      id: `cm_${Date.now()}`,
      code,
      label: val,
      active: true,
    };
    const updated: OPCaseSheetConfig = {
      ...config,
      comorbidities: [...(config.comorbidities || []), newItem],
    };
    setNewComorbidityInput('');
    setShowAddComorbidity(false);
    toast.success(`Added "${val}"`);
    handleSaveConfig(updated, true);
  };

  const handleInlineDeleteComorbidity = (id: string, label: string) => {
    const updated: OPCaseSheetConfig = {
      ...config,
      comorbidities: (config.comorbidities || []).filter((c) => c.id !== id),
    };
    toast.info(`Removed "${label}"`);
    handleSaveConfig(updated, true);
  };

  // 2. ON EXAMINATION
  const handleInlineAddExam = () => {
    const val = newExamInput.trim();
    if (!val) return;
    const key = val.toLowerCase().replace(/[^a-z0-9]/g, '_');
    const newItem: ExaminationConfigItem = {
      id: `ex_${Date.now()}`,
      key,
      label: val,
      active: true,
    };
    const updated: OPCaseSheetConfig = {
      ...config,
      examinationItems: [...(config.examinationItems || []), newItem],
    };
    setNewExamInput('');
    setShowAddExam(false);
    toast.success(`Added "${val}"`);
    handleSaveConfig(updated, true);
  };

  const handleInlineDeleteExam = (id: string, label: string) => {
    const updated: OPCaseSheetConfig = {
      ...config,
      examinationItems: (config.examinationItems || []).filter((e) => e.id !== id),
    };
    toast.info(`Removed "${label}"`);
    handleSaveConfig(updated, true);
  };

  // 3. VITALS (WITH SUB-OPTIONS LIKE R, L, UL, LL, SITTING, SUPINE)
  const handleInlineAddVital = () => {
    const label = newVitalLabel.trim();
    if (!label) return;
    const key = label.toLowerCase().replace(/[^a-z0-9]/g, '_');
    const options = newVitalOptions
      .split(',')
      .map(o => o.trim())
      .filter(Boolean);

    const newItem: VitalConfigItem = {
      id: `vt_${Date.now()}`,
      key,
      label,
      unit: newVitalUnit.trim(),
      placeholder: '',
      active: true,
      options: options.length > 0 ? options : undefined,
    };
    const currentVitals = config.vitalsParameters || DEFAULT_OP_CASESHEET_CONFIG.vitalsParameters || [];
    const updated: OPCaseSheetConfig = {
      ...config,
      vitalsParameters: [...currentVitals, newItem],
    };
    setNewVitalLabel('');
    setNewVitalUnit('');
    setNewVitalOptions('');
    setShowAddVital(false);
    toast.success(`Added vital "${label}"`);
    handleSaveConfig(updated, true);
  };

  const handleInlineDeleteVital = (id: string, label: string) => {
    const currentVitals = config.vitalsParameters || DEFAULT_OP_CASESHEET_CONFIG.vitalsParameters || [];
    const updated: OPCaseSheetConfig = {
      ...config,
      vitalsParameters: currentVitals.filter((v) => v.id !== id),
    };
    toast.info(`Removed vital "${label}"`);
    handleSaveConfig(updated, true);
  };

  // Add sub-modifier option to a vital (e.g. adding 'Standing' or 'L' to BP)
  const handleAddVitalOption = (vitalId: string) => {
    const opt = newOptionInput.trim();
    if (!opt) return;
    const currentVitals = config.vitalsParameters || DEFAULT_OP_CASESHEET_CONFIG.vitalsParameters || [];
    const updated: OPCaseSheetConfig = {
      ...config,
      vitalsParameters: currentVitals.map((v) => {
        if (v.id === vitalId) {
          const currentOpts = v.options || [];
          return { ...v, options: [...currentOpts, opt] };
        }
        return v;
      }),
    };
    setNewOptionInput('');
    setAddingOptionVitalId(null);
    toast.success(`Added option "${opt}"`);
    handleSaveConfig(updated, true);
  };

  // Remove sub-modifier option from a vital
  const handleRemoveVitalOption = (vitalId: string, optionToRemove: string) => {
    const currentVitals = config.vitalsParameters || DEFAULT_OP_CASESHEET_CONFIG.vitalsParameters || [];
    const updated: OPCaseSheetConfig = {
      ...config,
      vitalsParameters: currentVitals.map((v) => {
        if (v.id === vitalId) {
          return { ...v, options: (v.options || []).filter(o => o !== optionToRemove) };
        }
        return v;
      }),
    };
    toast.info(`Removed "${optionToRemove}"`);
    handleSaveConfig(updated, true);
  };

  // 4. SYSTEMIC EXAMINATION
  const handleInlineAddSystemic = () => {
    const val = newSystemicInput.trim();
    if (!val) return;
    const key = val.toLowerCase().replace(/[^a-z0-9]/g, '_');
    const newItem: SystemicConfigItem = {
      id: `sys_${Date.now()}`,
      key,
      label: val,
      placeholder: 'Clinical findings...',
      active: true,
    };
    const updated: OPCaseSheetConfig = {
      ...config,
      systemicSections: [...(config.systemicSections || []), newItem],
    };
    setNewSystemicInput('');
    setShowAddSystemic(false);
    toast.success(`Added "${val}"`);
    handleSaveConfig(updated, true);
  };

  const handleInlineDeleteSystemic = (id: string, label: string) => {
    const updated: OPCaseSheetConfig = {
      ...config,
      systemicSections: (config.systemicSections || []).filter((s) => s.id !== id),
    };
    toast.info(`Removed "${label}"`);
    handleSaveConfig(updated, true);
  };

  // 5. RAPID LAB INVESTIGATIONS GRID
  const handleInlineAddInvestigation = () => {
    const label = newInvLabel.trim();
    if (!label) return;
    const key = label.toLowerCase().replace(/[^a-z0-9]/g, '_');
    const newItem: InvestigationConfigItem = {
      id: `inv_${Date.now()}`,
      key,
      label,
      unit: newInvUnit.trim(),
      placeholder: '',
      active: true,
    };
    const updated: OPCaseSheetConfig = {
      ...config,
      investigationParameters: [...(config.investigationParameters || []), newItem],
    };
    setNewInvLabel('');
    setNewInvUnit('');
    setShowAddInv(false);
    toast.success(`Added "${label}"`);
    handleSaveConfig(updated, true);
  };

  const handleInlineDeleteInvestigation = (id: string, label: string) => {
    const updated: OPCaseSheetConfig = {
      ...config,
      investigationParameters: (config.investigationParameters || []).filter((i) => i.id !== id),
    };
    toast.info(`Removed "${label}"`);
    handleSaveConfig(updated, true);
  };

  const vitalsList = config.vitalsParameters || DEFAULT_OP_CASESHEET_CONFIG.vitalsParameters || [];

  return (
    <div className="space-y-3.5">
      {/* Top Header Card (OP Manage Theme) */}
      <div className="bg-white rounded border border-slate-300 p-3.5 shadow-2xs">
        <div className="flex items-center justify-between gap-3 flex-wrap">
          <div>
            <div className="flex items-center gap-2">
              <ClipboardList className="w-4 h-4 text-teal-600" />
              <h2 className="text-sm font-bold text-slate-900 tracking-tight">
                OP Case Sheet Template Designer
              </h2>
              <span className="text-[11px] font-bold px-2 py-0.5 rounded bg-teal-50 text-teal-800 border border-teal-200">
                Live Template Editor
              </span>
            </div>
            <p className="text-xs text-slate-500 mt-1">
              Direct Inline Editing: Click <span className="font-bold text-teal-700">✏️</span> to edit / rename, <span className="font-bold text-red-600">✕</span> to delete, or <span className="font-bold text-teal-700">+ Add</span> to create new fields and sub-options then and there.
            </p>
          </div>
        </div>
      </div>

      <div className="space-y-4">

          {/* Action Toolbar */}
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 bg-gradient-to-r from-teal-50 via-emerald-50 to-white p-3.5 rounded-xl border border-teal-200/80 shadow-xs">
            <div className="flex items-center gap-2 text-xs font-semibold text-teal-900">
              <span className="flex h-2.5 w-2.5 rounded-full bg-emerald-500 animate-pulse" />
              <span>
                Live Template Editor: Click <span className="font-bold text-teal-700">✏️</span> to edit/rename, <span className="font-bold text-red-600">✕</span> to delete, or <span className="font-bold text-teal-700">+ Add</span> right inside that section. Auto-saved immediately.
              </span>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleResetDefaults}
                className="px-3 py-1.5 bg-white hover:bg-slate-50 text-slate-700 border border-slate-300 rounded-lg text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer"
              >
                <RotateCcw size={13} />
                Reset Defaults
              </button>

              <button
                type="button"
                onClick={() => handleSaveConfig(config)}
                disabled={savingConfig}
                className="px-4 py-1.5 bg-teal-600 hover:bg-teal-700 disabled:opacity-50 text-white rounded-lg text-xs font-bold flex items-center gap-1.5 shadow-xs transition-colors cursor-pointer"
              >
                <Save size={14} />
                {savingConfig ? 'Saving...' : 'Saved'}
              </button>
            </div>
          </div>

          {/* ── Case Sheet Form Preview Layout (Matches Image 1 & 2) ── */}
          <div className="bg-white rounded-lg border border-slate-300 shadow-2xs overflow-hidden text-xs text-slate-800">

            {/* Row 1: Patient Header Info */}
            <div className="grid grid-cols-1 sm:grid-cols-12 divide-y sm:divide-y-0 sm:divide-x divide-slate-200 border-b border-slate-200 bg-slate-50/50 py-1.5 px-2.5 items-center">
              <div className="sm:col-span-5 font-bold flex items-center gap-2">
                <span className="text-slate-500">UHID :</span>
                <span className="font-mono text-teal-800">PAT000045</span>
              </div>
              <div className="sm:col-span-3 sm:px-2 flex items-center gap-2">
                <span className="text-slate-500 font-bold">Wt :</span>
                <span className="px-2 py-0.5 bg-white border border-slate-300 rounded text-slate-700">70 kg</span>
              </div>
              <div className="sm:col-span-4 sm:px-2 flex items-center gap-2 font-bold">
                <span className="text-slate-500">Date :</span>
                <span className="text-slate-700">05/11/2026</span>
              </div>
            </div>

            {/* Row 2: Name | Ht | Smoking */}
            <div className="grid grid-cols-1 sm:grid-cols-12 divide-y sm:divide-y-0 sm:divide-x divide-slate-200 border-b border-slate-200 py-1.5 px-2.5 items-center">
              <div className="sm:col-span-5 font-bold flex items-center gap-2">
                <span className="text-slate-500">Name :</span>
                <span className="text-slate-900 font-extrabold">Sathish V</span>
              </div>
              <div className="sm:col-span-3 sm:px-2 flex items-center gap-2">
                <span className="text-slate-500 font-bold">Ht :</span>
                <span className="px-2 py-0.5 bg-white border border-slate-300 rounded text-slate-700">170 cm</span>
              </div>
              <div className="sm:col-span-4 sm:px-2 flex items-center gap-3 font-semibold">
                <span className="text-slate-500 font-bold">Smoking :</span>
                <span className="text-slate-700">○ YES &nbsp; ◉ NO</span>
              </div>
            </div>

            {/* Row 3: Age/Sex | BMI | Alcohol */}
            <div className="grid grid-cols-1 sm:grid-cols-12 divide-y sm:divide-y-0 sm:divide-x divide-slate-200 border-b border-slate-200 py-1.5 px-2.5 items-center">
              <div className="sm:col-span-5 font-bold flex items-center gap-2">
                <span className="text-slate-500">Age / Sex :</span>
                <span className="text-slate-800">32 Y / Male</span>
              </div>
              <div className="sm:col-span-3 sm:px-2 flex items-center gap-2">
                <span className="text-slate-500 font-bold">BMI :</span>
                <span className="font-bold text-teal-700">24.22</span>
              </div>
              <div className="sm:col-span-4 sm:px-2 flex items-center gap-3 font-semibold">
                <span className="text-slate-500 font-bold">Alcohol :</span>
                <span className="text-slate-700">○ YES &nbsp; ◉ NO</span>
              </div>
            </div>

            {/* Row 4: Past Surgeries, Family History & Allergy (Co-Morbidities & Duration auto-populate from Triage) */}
            <div className="grid grid-cols-1 sm:grid-cols-3 divide-y sm:divide-y-0 sm:divide-x divide-slate-200 border-b border-slate-200 py-1.5 px-2.5">
              <div className="flex items-center gap-2">
                <span className="font-bold text-slate-700">Past Surgeries :</span>
                <span className="text-slate-500">Appendectomy (2018)</span>
              </div>
              <div className="sm:px-2 flex items-center gap-2">
                <span className="font-bold text-slate-700">Family History :</span>
                <span className="text-slate-500">Father - DM, Mother - HTN</span>
              </div>
              <div className="sm:px-2 flex items-center gap-2 font-semibold">
                <span className="text-slate-500 font-bold">Allergy :</span>
                <span className="text-slate-700">○ YES &nbsp; ◉ NO</span>
              </div>
            </div>

            {/* Row 7: Current Medications */}
            <div className="border-b border-slate-200 py-1.5 px-2.5 flex items-center gap-2">
              <span className="font-bold text-slate-700">Current Medications :</span>
              <span className="text-slate-400 italic">Tab Metformin 500mg 1-0-1</span>
            </div>

            {/* ── Two Column Middle Layout ── */}
            <div className="grid grid-cols-1 lg:grid-cols-12 divide-y lg:divide-y-0 lg:divide-x divide-slate-200 border-b border-slate-200">

              {/* Left Column: COMPLAINTS */}
              <div className="lg:col-span-6 p-3 space-y-2 bg-slate-50/20">
                <div className="flex items-center justify-between">
                  <h3 className="font-black text-slate-900 uppercase tracking-wide text-xs">
                    COMPLAINTS :
                  </h3>
                  <span className="px-2 py-0.5 bg-purple-50 text-purple-700 border border-purple-200 rounded text-[11px] font-bold">
                    ✨ Make Sentence
                  </span>
                </div>
                <div className="h-28 p-2 bg-white border border-slate-200 rounded text-slate-400 italic">
                  Patient complaints and clinical history text area...
                </div>
              </div>

              {/* Right Column: ON EXAMINATION & VITALS */}
              <div className="lg:col-span-6 p-3 space-y-3 bg-teal-50/10">

                {/* ── ON EXAMINATION SECTION ── */}
                <div>
                  <div className="flex items-center justify-between border-b border-slate-200 pb-1.5 mb-2">
                    <div className="flex items-center gap-2">
                      <h3 className="font-black text-slate-900 uppercase tracking-wide text-xs">
                        ON EXAMINATION :
                      </h3>
                      <span className="text-[10px] text-teal-700 font-semibold">
                        ({(config.examinationItems || []).length} signs)
                      </span>
                    </div>

                    {!showAddExam && (
                      <button
                        type="button"
                        onClick={() => setShowAddExam(true)}
                        className="inline-flex items-center gap-1 px-2 py-0.5 bg-teal-50 hover:bg-teal-100 text-teal-800 border border-teal-300 rounded font-bold text-[11px] cursor-pointer"
                      >
                        <Plus size={11} /> Add Sign
                      </button>
                    )}
                  </div>

                  {/* Inline Add Sign Input Row */}
                  {showAddExam && (
                    <div className="flex items-center gap-1.5 p-1.5 mb-2 bg-teal-50 border border-teal-300 rounded-md">
                      <input
                        type="text"
                        autoFocus
                        placeholder="Sign name (e.g. Pedal Edema, Jaundice)"
                        value={newExamInput}
                        onChange={(e) => setNewExamInput(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') handleInlineAddExam();
                          if (e.key === 'Escape') setShowAddExam(false);
                        }}
                        className="flex-1 px-2 py-1 bg-white border border-teal-400 rounded text-xs font-semibold outline-hidden"
                      />
                      <button
                        type="button"
                        onClick={handleInlineAddExam}
                        className="px-2.5 py-1 bg-teal-600 hover:bg-teal-700 text-white rounded text-xs font-bold cursor-pointer"
                      >
                        Add
                      </button>
                      <button
                        type="button"
                        onClick={() => setShowAddExam(false)}
                        className="p-1 text-slate-400 hover:text-slate-600 cursor-pointer"
                      >
                        <X size={14} />
                      </button>
                    </div>
                  )}

                  {/* Dynamic Examination Checkboxes Grid with inline ✏️ edit and ✕ delete */}
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-y-2 gap-x-2 text-xs">
                    {(config.examinationItems || []).map((item) => {
                      const isEditing = editingField?.type === 'exam' && editingField.id === item.id;
                      return (
                        <div
                          key={item.id}
                          className="group flex items-center justify-between gap-1 p-1 rounded hover:bg-white/80 border border-transparent hover:border-slate-200 transition-all"
                        >
                          {isEditing ? (
                            <span className="flex items-center gap-1 flex-1">
                              <input
                                type="text"
                                autoFocus
                                value={editingField.label}
                                onChange={(e) => setEditingField({ ...editingField, label: e.target.value })}
                                onKeyDown={(e) => {
                                  if (e.key === 'Enter') handleSaveInlineEdit();
                                  if (e.key === 'Escape') setEditingField(null);
                                }}
                                className="w-full px-1 py-0.2 bg-teal-50 border border-teal-500 rounded text-xs font-semibold outline-hidden"
                              />
                              <button
                                type="button"
                                onClick={handleSaveInlineEdit}
                                className="p-0.5 text-teal-700 hover:text-teal-900 cursor-pointer"
                              >
                                <Check size={11} />
                              </button>
                              <button
                                type="button"
                                onClick={() => setEditingField(null)}
                                className="p-0.5 text-slate-400 hover:text-slate-600 cursor-pointer"
                              >
                                <X size={11} />
                              </button>
                            </span>
                          ) : (
                            <>
                              <div className="flex items-center gap-1.5 truncate">
                                <span className="text-slate-400">☐</span>
                                <span className="text-slate-800 font-medium truncate">{item.label}</span>
                              </div>
                              <div className="flex items-center gap-0.5 shrink-0">
                                <button
                                  type="button"
                                  onClick={() => setEditingField({ type: 'exam', id: item.id, label: item.label })}
                                  className="opacity-40 group-hover:opacity-100 p-0.5 text-slate-400 hover:text-teal-600 hover:bg-teal-50 rounded cursor-pointer"
                                  title={`Edit ${item.label}`}
                                >
                                  <Edit2 size={10} />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleInlineDeleteExam(item.id, item.label)}
                                  className="opacity-40 group-hover:opacity-100 p-0.5 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded cursor-pointer"
                                  title={`Delete ${item.label}`}
                                >
                                  <X size={11} />
                                </button>
                              </div>
                            </>
                          )}
                        </div>
                      );
                    })}
                  </div>

                  <div className="pt-2 text-[11px] text-slate-600 flex items-center gap-2">
                    <span className="font-bold text-slate-700">Hydration :</span>
                    <span>○ Fair &nbsp; ○ Poor</span>
                  </div>
                </div>

                {/* ── SUBHEADING 3: VITALS (NOW WITH WORKING EDIT & CUSTOMIZABLE SUB-OPTIONS LIKE R, L, UL, LL) ── */}
                <div className="pt-2 border-t-2 border-dashed border-slate-200 space-y-2">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <span className="font-black text-slate-900 uppercase text-xs flex items-center gap-1">
                        <Heart size={13} className="text-red-600" />
                        VITALS :
                      </span>
                      <span className="text-[10px] text-slate-500 font-semibold">
                        ({vitalsList.length} parameters)
                      </span>
                    </div>

                    {!showAddVital && (
                      <button
                        type="button"
                        onClick={() => setShowAddVital(true)}
                        className="inline-flex items-center gap-1 px-2 py-0.5 bg-rose-50 hover:bg-rose-100 text-rose-800 border border-rose-300 rounded font-bold text-[11px] cursor-pointer"
                        title="Add Vital Parameter"
                      >
                        <Plus size={11} /> Add Vital
                      </button>
                    )}
                  </div>

                  {/* Inline Add Vital Input Row */}
                  {showAddVital && (
                    <div className="flex flex-col gap-2 p-2.5 bg-rose-50 border border-rose-300 rounded-md">
                      <div className="flex flex-col sm:flex-row items-center gap-1.5">
                        <input
                          type="text"
                          autoFocus
                          placeholder="Vital Name (e.g. Temperature, Pain Score, GRBS)"
                          value={newVitalLabel}
                          onChange={(e) => setNewVitalLabel(e.target.value)}
                          className="flex-1 px-2 py-1 bg-white border border-rose-400 rounded text-xs font-semibold outline-hidden"
                        />
                        <input
                          type="text"
                          placeholder="Unit (e.g. °F, /10, mg/dL)"
                          value={newVitalUnit}
                          onChange={(e) => setNewVitalUnit(e.target.value)}
                          className="w-full sm:w-28 px-2 py-1 bg-white border border-rose-400 rounded text-xs font-semibold outline-hidden"
                        />
                      </div>
                      <div className="flex flex-col sm:flex-row items-center gap-1.5">
                        <input
                          type="text"
                          placeholder="Optional Sub-Options (comma separated: e.g. R, L, Standing, Supine)"
                          value={newVitalOptions}
                          onChange={(e) => setNewVitalOptions(e.target.value)}
                          className="flex-1 px-2 py-1 bg-white border border-rose-400 rounded text-xs outline-hidden"
                        />
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={handleInlineAddVital}
                            className="px-3 py-1 bg-rose-600 hover:bg-rose-700 text-white rounded text-xs font-bold cursor-pointer"
                          >
                            Add Vital
                          </button>
                          <button
                            type="button"
                            onClick={() => setShowAddVital(false)}
                            className="p-1 text-slate-400 hover:text-slate-600 cursor-pointer"
                          >
                            <X size={14} />
                          </button>
                        </div>
                      </div>
                    </div>
                  )}

                  {/* Fully Dynamic Vitals List with WORKING EDIT and SUB-OPTIONS (R, L, UL, LL, Sitting, Supine) */}
                  <div className="space-y-2 text-xs">
                    {vitalsList.map((vt) => {
                      const isEditing = editingField?.type === 'vital' && editingField.id === vt.id;
                      const hasOptions = (vt.options && vt.options.length > 0) || addingOptionVitalId === vt.id;

                      return (
                        <div key={vt.id} className="group border-t first:border-t-0 border-slate-200/60 pt-1.5">
                          
                          {/* Row 1: Vital Label, Value, Unit, Edit & Delete */}
                          {isEditing ? (
                            <div className="flex flex-col sm:flex-row items-center gap-1.5 p-1.5 bg-rose-50 border border-rose-400 rounded-md">
                              <input
                                type="text"
                                autoFocus
                                value={editingField.label}
                                onChange={(e) => setEditingField({ ...editingField, label: e.target.value })}
                                onKeyDown={(e) => {
                                  if (e.key === 'Enter') handleSaveInlineEdit();
                                  if (e.key === 'Escape') setEditingField(null);
                                }}
                                className="flex-1 px-2 py-0.5 bg-white border border-rose-500 rounded text-xs font-bold outline-hidden"
                                placeholder="Vital Label"
                              />
                              <input
                                type="text"
                                value={editingField.unit || ''}
                                onChange={(e) => setEditingField({ ...editingField, unit: e.target.value })}
                                className="w-24 px-2 py-0.5 bg-white border border-rose-500 rounded text-xs outline-hidden"
                                placeholder="Unit"
                              />
                              <button
                                type="button"
                                onClick={handleSaveInlineEdit}
                                className="px-2 py-0.5 bg-rose-600 hover:bg-rose-700 text-white rounded text-xs font-bold flex items-center gap-1 cursor-pointer"
                              >
                                <Check size={12} /> Save
                              </button>
                              <button
                                type="button"
                                onClick={() => setEditingField(null)}
                                className="p-1 text-slate-400 hover:text-slate-600 cursor-pointer"
                              >
                                <X size={13} />
                              </button>
                            </div>
                          ) : (
                            <div className="flex items-center justify-between">
                              <div className="flex items-center gap-2">
                                <span className="w-32 font-bold text-slate-800">{vt.label} :</span>
                                <span className="px-2 py-0.5 bg-white border border-slate-300 rounded font-semibold text-slate-700">
                                  {vt.placeholder || '--'}
                                </span>
                                {vt.unit && (
                                  <span className="text-slate-600 font-medium">{vt.unit}</span>
                                )}
                              </div>
                              <div className="flex items-center gap-1">
                                <button
                                  type="button"
                                  onClick={() => setEditingField({ type: 'vital', id: vt.id, label: vt.label, unit: vt.unit })}
                                  className="opacity-40 group-hover:opacity-100 p-0.5 text-slate-400 hover:text-teal-600 rounded cursor-pointer transition-colors"
                                  title={`Edit ${vt.label}`}
                                >
                                  <Edit2 size={11} />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleInlineDeleteVital(vt.id, vt.label)}
                                  className="opacity-40 group-hover:opacity-100 p-0.5 text-slate-400 hover:text-red-600 rounded cursor-pointer transition-colors"
                                  title={`Delete ${vt.label}`}
                                >
                                  <X size={12} />
                                </button>
                              </div>
                            </div>
                          )}

                          {/* Row 2: Sub-options / Letters (like R, L, UL, LL, Sitting, Supine, RA, O2) */}
                          <div className="ml-32 mt-1 flex flex-wrap items-center gap-1.5 text-[11px] text-slate-700">
                            {(vt.options || []).map((opt, optIdx) => (
                              <span
                                key={optIdx}
                                className="group/opt inline-flex items-center gap-1 px-1.5 py-0.5 bg-slate-50 border border-slate-200 rounded text-slate-700 font-medium hover:border-slate-300 transition-all"
                              >
                                <span>○ {opt}</span>
                                <button
                                  type="button"
                                  onClick={() => handleRemoveVitalOption(vt.id, opt)}
                                  className="opacity-40 group-hover/opt:opacity-100 text-slate-400 hover:text-red-600 rounded cursor-pointer"
                                  title={`Delete ${opt}`}
                                >
                                  <X size={10} />
                                </button>
                              </span>
                            ))}

                            {/* Inline Add Option input (e.g. adding R, L, UL, LL, Standing, etc.) */}
                            {addingOptionVitalId === vt.id ? (
                              <span className="inline-flex items-center gap-1 p-0.5 bg-white border border-rose-400 rounded">
                                <input
                                  type="text"
                                  autoFocus
                                  placeholder="Option (e.g. Standing, L, R)"
                                  value={newOptionInput}
                                  onChange={(e) => setNewOptionInput(e.target.value)}
                                  onKeyDown={(e) => {
                                    if (e.key === 'Enter') handleAddVitalOption(vt.id);
                                    if (e.key === 'Escape') setAddingOptionVitalId(null);
                                  }}
                                  className="w-24 px-1 py-0.5 text-[11px] outline-hidden font-medium"
                                />
                                <button
                                  type="button"
                                  onClick={() => handleAddVitalOption(vt.id)}
                                  className="p-0.5 text-rose-700 hover:text-rose-900 cursor-pointer"
                                >
                                  <Check size={11} />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setAddingOptionVitalId(null)}
                                  className="p-0.5 text-slate-400 hover:text-slate-600 cursor-pointer"
                                >
                                  <X size={11} />
                                </button>
                              </span>
                            ) : (
                              <button
                                type="button"
                                onClick={() => {
                                  setAddingOptionVitalId(vt.id);
                                  setNewOptionInput('');
                                }}
                                className="inline-flex items-center gap-0.5 px-1.5 py-0.5 text-[10px] font-bold text-rose-700 hover:text-rose-900 hover:bg-rose-50 border border-dashed border-rose-300 rounded cursor-pointer"
                                title="Add sub-option (like R, L, UL, LL, Sitting, Supine)"
                              >
                                <Plus size={10} /> Add Option
                              </button>
                            )}
                          </div>

                        </div>
                      );
                    })}
                  </div>
                </div>

              </div>

            </div>

            {/* ── Two Column Bottom Layout ── */}
            <div className="grid grid-cols-1 lg:grid-cols-12 divide-y lg:divide-y-0 lg:divide-x divide-slate-200">

              {/* Left Column: SUBHEADING 4: SYSTEMIC EXAMINATION (MATCHES IMAGE 2 WITH CNS SUB-SECTION & INLINE EDIT) */}
              <div className="lg:col-span-6 p-3 space-y-2 bg-blue-50/10">
                <div className="flex items-center justify-between border-b border-slate-200 pb-1.5">
                  <div className="flex items-center gap-2">
                    <h3 className="font-black text-slate-900 uppercase tracking-wide text-xs">
                      SYSTEMIC EXAMINATION :
                    </h3>
                    <span className="text-[10px] text-blue-700 font-semibold">
                      ({(config.systemicSections || []).length} sections)
                    </span>
                  </div>

                  {!showAddSystemic && (
                    <button
                      type="button"
                      onClick={() => setShowAddSystemic(true)}
                      className="inline-flex items-center gap-1 px-2 py-0.5 bg-blue-50 hover:bg-blue-100 text-blue-800 border border-blue-300 rounded font-bold text-[11px] cursor-pointer"
                    >
                      <Plus size={11} /> Add Section
                    </button>
                  )}
                </div>

                {/* Inline Add Systemic Input Row */}
                {showAddSystemic && (
                  <div className="flex items-center gap-1.5 p-1.5 bg-blue-50 border border-blue-300 rounded-md">
                    <input
                      type="text"
                      autoFocus
                      placeholder="Section Name (e.g. Musculoskeletal System, ENT)"
                      value={newSystemicInput}
                      onChange={(e) => setNewSystemicInput(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') handleInlineAddSystemic();
                        if (e.key === 'Escape') setShowAddSystemic(false);
                      }}
                      className="flex-1 px-2 py-1 bg-white border border-blue-400 rounded text-xs font-semibold outline-hidden"
                    />
                    <button
                      type="button"
                      onClick={handleInlineAddSystemic}
                      className="px-2.5 py-1 bg-blue-600 hover:bg-blue-700 text-white rounded text-xs font-bold cursor-pointer"
                    >
                      Add
                    </button>
                    <button
                      type="button"
                      onClick={() => setShowAddSystemic(false)}
                      className="p-1 text-slate-400 hover:text-slate-600 cursor-pointer"
                    >
                      <X size={14} />
                    </button>
                  </div>
                )}

                {/* Configured Systemic Sections with ✏️ edit and ✕ delete */}
                <div className="space-y-1.5">
                  {(config.systemicSections || []).map((item) => {
                    const isEditing = editingField?.type === 'systemic' && editingField.id === item.id;
                    return (
                      <div
                        key={item.id}
                        className="group flex items-center gap-2 p-1 rounded hover:bg-white border border-transparent hover:border-slate-200 transition-all"
                      >
                        {isEditing ? (
                          <span className="flex items-center gap-1 flex-1">
                            <input
                              type="text"
                              autoFocus
                              value={editingField.label}
                              onChange={(e) => setEditingField({ ...editingField, label: e.target.value })}
                              onKeyDown={(e) => {
                                if (e.key === 'Enter') handleSaveInlineEdit();
                                if (e.key === 'Escape') setEditingField(null);
                              }}
                              className="w-48 px-1.5 py-0.5 bg-blue-50 border border-blue-500 rounded text-xs font-bold outline-hidden"
                            />
                            <button
                              type="button"
                              onClick={handleSaveInlineEdit}
                              className="p-1 bg-blue-600 text-white rounded hover:bg-blue-700 cursor-pointer"
                            >
                              <Check size={11} />
                            </button>
                            <button
                              type="button"
                              onClick={() => setEditingField(null)}
                              className="p-1 text-slate-400 hover:text-slate-600 cursor-pointer"
                            >
                              <X size={11} />
                            </button>
                          </span>
                        ) : (
                          <>
                            <span className="w-40 font-bold text-slate-800 shrink-0 truncate">
                              {item.label} :
                            </span>
                            <div className="flex-1 px-2 py-1 bg-slate-50 border border-slate-200 rounded text-slate-400 italic text-[11px] truncate">
                              {item.placeholder || 'Clinical findings...'}
                            </div>
                            <button
                              type="button"
                              onClick={() => setEditingField({ type: 'systemic', id: item.id, label: item.label })}
                              className="opacity-40 group-hover:opacity-100 p-0.5 text-slate-400 hover:text-teal-600 rounded cursor-pointer"
                              title={`Edit ${item.label}`}
                            >
                              <Edit2 size={11} />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleInlineDeleteSystemic(item.id, item.label)}
                              className="opacity-40 group-hover:opacity-100 p-0.5 text-slate-400 hover:text-red-600 rounded cursor-pointer"
                              title={`Delete ${item.label}`}
                            >
                              <X size={12} />
                            </button>
                          </>
                        )}
                      </div>
                    );
                  })}

                  {/* Complete Central Nervous System Sub-fields matching Image 2 */}
                  <div className="pt-2 text-xs text-slate-700 space-y-2 border-t border-slate-200">
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-slate-900">Central Nervous System :</span>
                      <span className="font-semibold text-slate-700">GCS :</span>
                      <span className="font-medium">E</span>
                      <span className="px-2 py-0.5 bg-white border border-slate-300 rounded font-mono">4</span>
                      <span className="font-medium">V</span>
                      <span className="px-2 py-0.5 bg-white border border-slate-300 rounded font-mono">5</span>
                      <span className="font-medium">M</span>
                      <span className="px-2 py-0.5 bg-white border border-slate-300 rounded font-mono">6</span>
                      <span>=</span>
                      <span className="px-2 py-0.5 bg-red-50 text-red-700 border border-red-200 rounded font-bold font-mono">15</span>
                      <span className="text-slate-500 font-semibold">/15</span>
                    </div>

                    <div className="flex items-center gap-1.5 font-medium">
                      <span className="text-slate-400">☑</span>
                      <span>Moving All 4 Limbs</span>
                    </div>

                    <div className="flex items-center gap-3">
                      <span className="font-bold">Pupils :</span>
                      <div className="flex items-center gap-1 p-1 bg-white border border-slate-200 rounded">
                        <span className="px-1.5 py-0.2 bg-slate-100 rounded font-bold text-[10px]">R</span>
                        <span className="w-8 text-center bg-slate-50 border border-slate-200 rounded font-mono">3</span>
                        <span className="text-[10px]">mm</span>
                        <span className="ml-1 text-[10px] font-semibold">☑ RTL</span>
                      </div>
                      <div className="flex items-center gap-1 p-1 bg-white border border-slate-200 rounded">
                        <span className="px-1.5 py-0.2 bg-slate-100 rounded font-bold text-[10px]">L</span>
                        <span className="w-8 text-center bg-slate-50 border border-slate-200 rounded font-mono">3</span>
                        <span className="text-[10px]">mm</span>
                        <span className="ml-1 text-[10px] font-semibold">☑ RTL</span>
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              {/* Right Column: SUBHEADING 5: INVESTIGATIONS (INLINE EDIT, ADD & DELETE) */}
              <div className="lg:col-span-6 p-3 space-y-2 bg-rose-50/10">
                <div className="flex items-center justify-between border-b border-slate-200 pb-1.5">
                  <div className="flex items-center gap-2">
                    <h3 className="font-black text-slate-900 uppercase tracking-wide text-xs">
                      INVESTIGATIONS :
                    </h3>
                    <span className="text-[10px] text-rose-700 font-semibold">
                      ({(config.investigationParameters || []).length} parameters)
                    </span>
                  </div>

                  {!showAddInv && (
                    <button
                      type="button"
                      onClick={() => setShowAddInv(true)}
                      className="inline-flex items-center gap-1 px-2 py-0.5 bg-rose-50 hover:bg-rose-100 text-rose-800 border border-rose-300 rounded font-bold text-[11px] cursor-pointer"
                    >
                      <Plus size={11} /> Add Parameter
                    </button>
                  )}
                </div>

                {/* Inline Add Parameter Input Row */}
                {showAddInv && (
                  <div className="flex flex-col sm:flex-row items-center gap-1.5 p-2 bg-rose-50 border border-rose-300 rounded-md">
                    <input
                      type="text"
                      autoFocus
                      placeholder="Parameter Name (e.g. Troponin-I, CRP)"
                      value={newInvLabel}
                      onChange={(e) => setNewInvLabel(e.target.value)}
                      className="flex-1 px-2 py-1 bg-white border border-rose-400 rounded text-xs font-semibold outline-hidden"
                    />
                    <input
                      type="text"
                      placeholder="Unit (e.g. ng/mL)"
                      value={newInvUnit}
                      onChange={(e) => setNewInvUnit(e.target.value)}
                      className="w-full sm:w-24 px-2 py-1 bg-white border border-rose-400 rounded text-xs font-semibold outline-hidden"
                    />
                    <div className="flex items-center gap-1 w-full sm:w-auto justify-end">
                      <button
                        type="button"
                        onClick={handleInlineAddInvestigation}
                        className="px-2.5 py-1 bg-rose-600 hover:bg-rose-700 text-white rounded text-xs font-bold cursor-pointer"
                      >
                        Add
                      </button>
                      <button
                        type="button"
                        onClick={() => setShowAddInv(false)}
                        className="p-1 text-slate-400 hover:text-slate-600 cursor-pointer"
                      >
                        <X size={14} />
                      </button>
                    </div>
                  </div>
                )}

                {/* Configured Rapid Lab Investigation Grid with ✏️ edit and ✕ delete */}
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                  {(config.investigationParameters || []).map((item) => {
                    const isWide = item.key === 'others' || item.key === 'ecg';
                    const isEditing = editingField?.type === 'investigation' && editingField.id === item.id;
                    return (
                      <div
                        key={item.id}
                        className={`group flex items-center justify-between gap-1 p-1 bg-white border border-slate-200 rounded hover:border-rose-300 transition-all ${
                          isWide ? 'col-span-2 sm:col-span-3' : ''
                        }`}
                      >
                        {isEditing ? (
                          <span className="flex items-center gap-1 flex-1">
                            <input
                              type="text"
                              autoFocus
                              value={editingField.label}
                              onChange={(e) => setEditingField({ ...editingField, label: e.target.value })}
                              onKeyDown={(e) => {
                                if (e.key === 'Enter') handleSaveInlineEdit();
                                if (e.key === 'Escape') setEditingField(null);
                              }}
                              className="w-16 px-1 py-0.2 bg-rose-50 border border-rose-500 rounded text-[11px] font-bold outline-hidden"
                            />
                            <input
                              type="text"
                              placeholder="unit"
                              value={editingField.unit || ''}
                              onChange={(e) => setEditingField({ ...editingField, unit: e.target.value })}
                              className="w-12 px-1 py-0.2 bg-rose-50 border border-rose-500 rounded text-[10px] outline-hidden"
                            />
                            <button
                              type="button"
                              onClick={handleSaveInlineEdit}
                              className="p-0.5 text-rose-700 hover:text-rose-900 cursor-pointer"
                            >
                              <Check size={11} />
                            </button>
                            <button
                              type="button"
                              onClick={() => setEditingField(null)}
                              className="p-0.5 text-slate-400 hover:text-slate-600 cursor-pointer"
                            >
                              <X size={11} />
                            </button>
                          </span>
                        ) : (
                          <>
                            <div className="flex items-center gap-1 truncate flex-1 min-w-0">
                              <span className="font-bold text-slate-800 shrink-0 text-[11px]">
                                {item.label} :
                              </span>
                              <span className="text-slate-400 text-[10px] truncate">
                                {item.unit ? `(${item.unit})` : ''}
                              </span>
                            </div>
                            <div className="flex items-center gap-0.5 shrink-0">
                              <button
                                type="button"
                                onClick={() => setEditingField({ type: 'investigation', id: item.id, label: item.label, unit: item.unit })}
                                className="opacity-40 group-hover:opacity-100 p-0.5 text-slate-400 hover:text-teal-600 rounded cursor-pointer"
                                title={`Edit ${item.label}`}
                              >
                                <Edit2 size={10} />
                              </button>
                              <button
                                type="button"
                                onClick={() => handleInlineDeleteInvestigation(item.id, item.label)}
                                className="opacity-40 group-hover:opacity-100 p-0.5 text-slate-400 hover:text-red-600 rounded cursor-pointer"
                                title={`Delete ${item.label}`}
                              >
                                <X size={11} />
                              </button>
                            </div>
                          </>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>

            </div>

          </div>

        </div>
      </div>
  );
}
