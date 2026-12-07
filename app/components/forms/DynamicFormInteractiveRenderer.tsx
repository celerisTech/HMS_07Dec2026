'use client';

import React from 'react';
import { CustomFormDefinition, CustomFormField, CustomFormSection } from '@/lib/reports/custom-forms-types';
import { Plus, Trash2, RefreshCw, Check, AlertCircle, FileText, Activity } from 'lucide-react';

interface DynamicFormInteractiveRendererProps {
  formDef: CustomFormDefinition;
  data: Record<string, any>;
  updateField: (key: string, value: any) => void;
  admission?: any;
  completedBy?: string;
}

export default function DynamicFormInteractiveRenderer({
  formDef,
  data,
  updateField,
  admission,
  completedBy
}: DynamicFormInteractiveRendererProps) {
  // Sync button to auto-fill common admission details
  const handleSyncAdmission = () => {
    const p = admission?.patient;
    const v = admission?.vitals || {};
    const dateVal = admission?.admissionDate
      ? new Date(admission.admissionDate).toISOString().split('T')[0]
      : new Date().toISOString().split('T')[0];
    const timeVal = new Date().toLocaleTimeString('en-US', { hour12: false, hour: '2-digit', minute: '2-digit' });

    updateField('date', data.date || dateVal);
    updateField('time', data.time || timeVal);
    updateField('temp', data.temp || (v.temp ? String(v.temp) : '98.6'));
    updateField('bp', data.bp || (v.bp ? String(v.bp) : '120/80'));
    updateField('spo2', data.spo2 || (v.spo2 ? String(v.spo2) : '99'));
    updateField('pulse', data.pulse || (v.pulse ? String(v.pulse) : '76'));
    updateField('rr', data.rr || (v.rr ? String(v.rr) : '18'));
    updateField('painScore', data.painScore !== undefined ? data.painScore : '0');
    updateField('height', data.height || (v.height ? String(v.height) : p?.height ? String(p.height) : ''));
    updateField('weight', data.weight || (v.weight ? String(v.weight) : p?.weight ? String(p.weight) : ''));
    updateField('staffName', data.staffName || completedBy || 'Staff Nurse');
    updateField('attenderName', data.attenderName || p?.guardianName || '');
  };

  const renderFieldInput = (field: CustomFormField) => {
    const val = data[field.id];

    switch (field.type) {
      case 'text':
      case 'number':
      case 'date':
      case 'time': {
        const inputType = field.type === 'number' ? 'number' : field.type === 'date' ? 'date' : field.type === 'time' ? 'time' : 'text';
        return (
          <div>
            <label className="block text-[11px] font-bold text-slate-700 uppercase tracking-wide mb-1">
              {field.label} {field.unit && <span className="text-slate-400 font-normal lowercase">({field.unit})</span>}
            </label>
            <input
              type={inputType}
              placeholder={field.placeholder || `Enter ${field.label.toLowerCase()}...`}
              className="w-full px-3 py-1.5 border border-slate-300 rounded text-xs font-semibold focus:ring-1 focus:ring-teal-500 focus:outline-none"
              value={val !== undefined && val !== null ? val : ''}
              onChange={e => updateField(field.id, e.target.value)}
            />
          </div>
        );
      }

      case 'textarea': {
        return (
          <div className="col-span-full">
            <label className="block text-[11px] font-bold text-slate-700 uppercase tracking-wide mb-1">
              {field.label}
            </label>
            <textarea
              rows={3}
              placeholder={field.placeholder || `Enter details for ${field.label.toLowerCase()}...`}
              className="w-full px-3 py-2 border border-slate-300 rounded text-xs font-medium text-slate-900 focus:ring-1 focus:ring-teal-500 focus:outline-none bg-slate-50/40"
              value={val || ''}
              onChange={e => updateField(field.id, e.target.value)}
            />
          </div>
        );
      }

      case 'options_pills': {
        const optionsList = field.options && field.options.length > 0 ? field.options : ['Yes', 'No', 'NA'];
        const current = (val || '').toString().toLowerCase();

        return (
          <div>
            <label className="block text-[11px] font-bold text-slate-700 uppercase tracking-wide mb-1">
              {field.label}
            </label>
            <div className="flex flex-wrap gap-1.5">
              {optionsList.map(opt => {
                const active = current === opt.toLowerCase();
                return (
                  <button
                    key={opt}
                    type="button"
                    onClick={() => updateField(field.id, opt)}
                    className={`px-3 py-1 text-xs font-bold rounded border cursor-pointer transition-colors ${
                      active
                        ? 'bg-teal-700 text-white border-teal-700 shadow-xs'
                        : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-100'
                    }`}
                  >
                    {opt}
                  </button>
                );
              })}
            </div>
          </div>
        );
      }

      case 'select': {
        const optionsList = field.options || [];
        return (
          <div>
            <label className="block text-[11px] font-bold text-slate-700 uppercase tracking-wide mb-1">
              {field.label}
            </label>
            <select
              className="w-full px-3 py-1.5 border border-slate-300 rounded text-xs font-semibold bg-white"
              value={val || ''}
              onChange={e => updateField(field.id, e.target.value)}
            >
              <option value="">Select option...</option>
              {optionsList.map(opt => (
                <option key={opt} value={opt}>
                  {opt}
                </option>
              ))}
            </select>
          </div>
        );
      }

      case 'checkbox': {
        const checked = !!val;
        return (
          <div className="flex items-center gap-2 pt-2">
            <label
              className={`p-2.5 border rounded-lg flex items-center gap-2.5 cursor-pointer w-full transition-colors ${
                checked ? 'bg-teal-50 border-teal-300 font-bold text-teal-950' : 'bg-slate-50 border-slate-200 text-slate-700'
              }`}
            >
              <input
                type="checkbox"
                checked={checked}
                onChange={e => updateField(field.id, e.target.checked)}
                className="w-4 h-4 rounded text-teal-600 focus:ring-teal-500"
              />
              <span className="text-xs">{field.label}</span>
            </label>
          </div>
        );
      }

      case 'checklist': {
        const selectedList: string[] = Array.isArray(val) ? val : [];
        const items = field.options || ['Item 1', 'Item 2', 'Item 3'];

        const toggleItem = (item: string) => {
          let next = [...selectedList];
          if (next.includes(item)) {
            next = next.filter(i => i !== item);
          } else {
            next.push(item);
          }
          updateField(field.id, next);
        };

        return (
          <div className="col-span-full">
            <label className="block text-[11px] font-bold text-slate-700 uppercase tracking-wide mb-1.5">
              {field.label}
            </label>
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2">
              {items.map(it => {
                const checked = selectedList.includes(it);
                return (
                  <label
                    key={it}
                    className={`p-2 border rounded flex items-center gap-2 cursor-pointer transition-colors ${
                      checked ? 'bg-teal-50 border-teal-300 text-teal-950 font-bold' : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => toggleItem(it)}
                      className="w-3.5 h-3.5 rounded text-teal-600"
                    />
                    <span className="text-xs">{it}</span>
                  </label>
                );
              })}
            </div>
          </div>
        );
      }

      case 'vitals_grid': {
        return (
          <div className="col-span-full bg-slate-50 border border-slate-200 rounded-lg p-3 space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-slate-800 uppercase flex items-center gap-1.5">
                <Activity className="w-3.5 h-3.5 text-teal-600" />
                {field.label || 'Vital Signs & Clinical Measurements'}
              </span>
              <span className="text-[10px] text-slate-500 font-semibold">Pre-populated from Bedside Records</span>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-2">
              {[
                { k: 'temp', lbl: 'Temp (°F)', ph: '98.6' },
                { k: 'bp', lbl: 'BP (mmHg)', ph: '120/80' },
                { k: 'spo2', lbl: 'SpO2 (%)', ph: '99' },
                { k: 'pulse', lbl: 'Pulse (/mt)', ph: '76' },
                { k: 'rr', lbl: 'RR (/mt)', ph: '18' },
                { k: 'painScore', lbl: 'Pain (0-10)', ph: '0' },
                { k: 'height', lbl: 'Height (cm)', ph: '165' },
                { k: 'weight', lbl: 'Weight (kg)', ph: '65' }
              ].map(v => (
                <div key={v.k} className="p-2 bg-white border rounded text-center">
                  <span className="block text-[9.5px] font-bold text-slate-500 uppercase">{v.lbl}</span>
                  <input
                    type="text"
                    placeholder={v.ph}
                    className="w-full text-center font-bold text-xs p-1 border rounded bg-slate-50/50 mt-1"
                    value={data[v.k] || ''}
                    onChange={e => updateField(v.k, e.target.value)}
                  />
                </div>
              ))}
            </div>
          </div>
        );
      }

      case 'dynamic_table': {
        const tableRows: any[] = Array.isArray(val) ? val : [];
        const cols = field.tableColumns || [
          { id: 'col1', label: 'Item / Medication', placeholder: 'Enter item...' },
          { id: 'col2', label: 'Dosage / Reading', placeholder: 'Enter dose...' },
          { id: 'col3', label: 'Frequency / Timing', placeholder: 'OD / BD / TDS' }
        ];

        const handleAddRow = () => {
          const newRow: any = {};
          cols.forEach(c => { newRow[c.id] = ''; });
          updateField(field.id, [...tableRows, newRow]);
        };

        const handleRemoveRow = (idx: number) => {
          updateField(field.id, tableRows.filter((_, i) => i !== idx));
        };

        const handleUpdateCell = (rowIdx: number, colId: string, cellVal: string) => {
          const next = [...tableRows];
          next[rowIdx] = { ...next[rowIdx], [colId]: cellVal };
          updateField(field.id, next);
        };

        return (
          <div className="col-span-full space-y-2">
            <div className="flex items-center justify-between">
              <label className="text-[11px] font-bold text-slate-700 uppercase tracking-wide">
                {field.label}
              </label>
              <button
                type="button"
                onClick={handleAddRow}
                className="px-2.5 py-1 bg-teal-50 hover:bg-teal-100 text-teal-800 border border-teal-300 rounded text-xs font-bold flex items-center gap-1 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                Add Row
              </button>
            </div>

            <div className="border border-slate-200 rounded overflow-hidden">
              <table className="w-full text-xs">
                <thead className="bg-slate-100 border-b border-slate-200 text-slate-700 font-bold uppercase text-[10px]">
                  <tr>
                    <th className="p-2 w-10 text-center">#</th>
                    {cols.map(c => (
                      <th key={c.id} className="p-2 text-left" style={{ width: c.width || 'auto' }}>
                        {c.label}
                      </th>
                    ))}
                    <th className="p-2 w-12 text-center">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {tableRows.length === 0 ? (
                    <tr>
                      <td colSpan={cols.length + 2} className="p-3 text-center text-slate-400 italic">
                        No rows added. Click "+ Add Row" above to record observations.
                      </td>
                    </tr>
                  ) : (
                    tableRows.map((r, rIdx) => (
                      <tr key={rIdx} className="hover:bg-slate-50">
                        <td className="p-2 text-center font-bold text-slate-400">{rIdx + 1}</td>
                        {cols.map(c => (
                          <td key={c.id} className="p-1.5">
                            <input
                              type="text"
                              placeholder={c.placeholder || ''}
                              className="w-full p-1 border rounded text-xs font-semibold"
                              value={r[c.id] || ''}
                              onChange={e => handleUpdateCell(rIdx, c.id, e.target.value)}
                            />
                          </td>
                        ))}
                        <td className="p-2 text-center">
                          <button
                            type="button"
                            onClick={() => handleRemoveRow(rIdx)}
                            className="p-1 text-rose-500 hover:text-rose-700 cursor-pointer"
                            title="Delete Row"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        );
      }

      case 'signatures': {
        return (
          <div className="col-span-full pt-3 border-t border-slate-200">
            <label className="block text-[11px] font-bold text-slate-700 uppercase tracking-wide mb-2">
              Staff, Attender & Consultant Verification
            </label>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              <div className="p-3 bg-slate-50 border rounded-lg space-y-1">
                <span className="text-[10px] font-bold text-slate-500 uppercase">Staff Nurse Name</span>
                <input
                  type="text"
                  placeholder="Staff Nurse"
                  className="w-full px-2 py-1 bg-white border border-slate-300 rounded text-xs font-bold"
                  value={data.staffName || ''}
                  onChange={e => updateField('staffName', e.target.value)}
                />
              </div>
              <div className="p-3 bg-slate-50 border rounded-lg space-y-1">
                <span className="text-[10px] font-bold text-slate-500 uppercase">Patient / Attender Name</span>
                <input
                  type="text"
                  placeholder="Attender Name"
                  className="w-full px-2 py-1 bg-white border border-slate-300 rounded text-xs font-semibold"
                  value={data.attenderName || ''}
                  onChange={e => updateField('attenderName', e.target.value)}
                />
              </div>
              <div className="p-3 bg-slate-50 border rounded-lg space-y-1">
                <span className="text-[10px] font-bold text-slate-500 uppercase">Attending Doctor</span>
                <input
                  type="text"
                  placeholder="Dr. In-Charge"
                  className="w-full px-2 py-1 bg-white border border-slate-300 rounded text-xs font-bold"
                  value={data.doctorName || ''}
                  onChange={e => updateField('doctorName', e.target.value)}
                />
              </div>
            </div>
          </div>
        );
      }

      default:
        return null;
    }
  };

  const renderSection = (sec: CustomFormSection) => {
    const colsClass =
      sec.columns === 4
        ? 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-4'
        : sec.columns === 3
        ? 'grid-cols-1 md:grid-cols-3'
        : sec.columns === 2
        ? 'grid-cols-1 md:grid-cols-2'
        : 'grid-cols-1';

    return (
      <div key={sec.id} className="bg-white border border-slate-200 rounded-lg p-4 space-y-3">
        <div className="border-b border-slate-100 pb-2">
          <h4 className="text-xs font-bold text-slate-900 uppercase tracking-wider">{sec.title}</h4>
          {sec.description && <p className="text-[10px] text-slate-500 mt-0.5">{sec.description}</p>}
        </div>

        <div className={`grid ${colsClass} gap-3`}>
          {sec.fields.map(field => (
            <div
              key={field.id}
              className={field.colSpan === 4 ? 'col-span-full' : field.colSpan === 2 ? 'md:col-span-2' : ''}
            >
              {renderFieldInput(field)}
            </div>
          ))}
        </div>
      </div>
    );
  };

  return (
    <div className="space-y-5">
      {/* Dynamic Header Banner */}
      <div className="p-3.5 bg-gradient-to-r from-teal-50 to-emerald-50 border border-teal-200 rounded-lg flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <span className="px-2 py-0.5 bg-teal-700 text-white font-mono text-[11px] font-bold rounded">
              {formDef.code}
            </span>
            <h4 className="text-sm font-bold text-teal-950 uppercase">{formDef.title}</h4>
            <span className="px-2 py-0.5 bg-emerald-100 text-emerald-800 text-[10px] font-bold rounded-full">
              Dynamic Hospital Form
            </span>
          </div>
          {formDef.description && (
            <p className="text-xs text-teal-800 mt-0.5">{formDef.description}</p>
          )}
        </div>
        <button
          type="button"
          onClick={handleSyncAdmission}
          className="px-3 py-1.5 bg-white hover:bg-teal-50 text-teal-800 border border-teal-300 rounded font-semibold text-xs shadow-xs flex items-center gap-1.5 cursor-pointer transition-colors"
        >
          <RefreshCw className="w-3.5 h-3.5 text-teal-600" />
          Sync From Admission & Vitals
        </button>
      </div>

      {/* Sections List */}
      {(formDef.sections || []).map(sec => renderSection(sec))}
    </div>
  );
}

