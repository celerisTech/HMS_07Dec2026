'use client';

import React, { useState, useEffect, useMemo } from 'react';
import { validateVital } from './validateVital';

export interface QuickActionVitalInputProps {
  label: string;
  value: string;
  placeholder?: string;
  storageKey: string;
  defaultPresets: string[];
  onChange: (val: string) => void;
  validatorType?: 'temp' | 'pulse' | 'bp' | 'spo2' | 'rr';
  textCenter?: boolean;
  className?: string;
}

export default function QuickActionVitalInput({
  label,
  value,
  placeholder,
  storageKey,
  defaultPresets,
  onChange,
  validatorType,
  textCenter = false,
  className = '',
}: QuickActionVitalInputProps) {
  const [recentPills, setRecentPills] = useState<string[]>([]);

  useEffect(() => {
    try {
      if (typeof window !== 'undefined') {
        const stored = localStorage.getItem(`rh_quick_pills_${storageKey}`);
        if (stored) {
          const parsed = JSON.parse(stored);
          if (Array.isArray(parsed)) {
            setRecentPills(parsed);
          }
        }
      }
    } catch {
      // ignore
    }
  }, [storageKey]);

  const saveRecent = (val: string) => {
    const trimmed = (val || '').trim();
    if (!trimmed) return;
    try {
      if (typeof window !== 'undefined') {
        const stored = localStorage.getItem(`rh_quick_pills_${storageKey}`);
        const existing: string[] = stored ? JSON.parse(stored) : [];
        if (!existing.includes(trimmed)) {
          const updated = [trimmed, ...existing.filter(x => x !== trimmed)].slice(0, 8);
          localStorage.setItem(`rh_quick_pills_${storageKey}`, JSON.stringify(updated));
          setRecentPills(updated);
        }
      }
    } catch {
      // ignore
    }
  };

  const allPills = useMemo(() => {
    const set = new Set<string>();
    defaultPresets.forEach(p => p && set.add(p.trim()));
    recentPills.forEach(p => p && set.add(p.trim()));
    if (value && value.trim()) {
      set.add(value.trim());
    }
    return Array.from(set).slice(0, 8);
  }, [defaultPresets, recentPills, value]);

  const validation = validatorType && value ? validateVital(validatorType, value) : { isValid: true };

  return (
    <div className={className}>
      <label className="block text-[10px] font-bold text-slate-600 mb-0.5">{label}</label>
      <input
        type="text"
        placeholder={placeholder}
        className={`w-full px-2 py-1.5 bg-white border rounded text-xs font-bold transition ${
          textCenter ? 'text-center' : ''
        } ${
          !validation.isValid
            ? 'border-red-500 bg-red-50 text-red-900 ring-1 ring-red-400'
            : 'border-slate-300 text-slate-900 focus:border-teal-600 focus:ring-1 focus:ring-teal-500'
        }`}
        value={value || ''}
        onChange={e => onChange(e.target.value)}
        onBlur={e => saveRecent(e.target.value)}
        onKeyDown={e => {
          if (e.key === 'Enter') {
            saveRecent((e.target as HTMLInputElement).value);
          }
        }}
      />
      {/* Quick Action Pills Under Field */}
      <div className="flex flex-wrap gap-1 mt-1.5">
        {allPills.map(p => {
          const isSelected = (value || '').trim() === p;
          return (
            <button
              key={p}
              type="button"
              onClick={() => {
                onChange(p);
                saveRecent(p);
              }}
              className={`text-[10px] font-bold px-2 py-0.5 rounded border transition cursor-pointer ${
                isSelected
                  ? 'bg-teal-700 text-white border-teal-800 shadow-2xs'
                  : 'bg-slate-100 hover:bg-teal-50 hover:text-teal-800 hover:border-teal-300 text-slate-700 border-slate-300'
              }`}
              title={`Click to set ${label} = ${p}`}
            >
              {p}
            </button>
          );
        })}
      </div>
    </div>
  );
}

