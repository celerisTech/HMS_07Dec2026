'use client';

import { useState, useEffect } from 'react';

export type DurationUnit = 'yrs' | 'months';

function parseDuration(raw: string): { num: string; unit: DurationUnit | null } {
    const trimmed = (raw || '').trim();
    if (!trimmed) return { num: '', unit: null };
    const match = trimmed.match(/^(\d+(?:\.\d+)?)\s*(.*)$/);
    if (!match) return { num: trimmed, unit: null };
    const unitStr = (match[2] || '').toLowerCase().trim();
    const unit: DurationUnit | null = unitStr.startsWith('m')
        ? 'months'
        : unitStr.startsWith('y')
            ? 'yrs'
            : null;
    return { num: match[1], unit };
}

interface ComorbidityDurationInputProps {
    value: string;
    onChange: (val: string) => void;
    placeholder?: string;
}

/**
 * Compact numeric duration input paired with a years/months unit selector.
 */
export default function ComorbidityDurationInput({
    value,
    onChange,
    placeholder = 'e.g. 5',
}: ComorbidityDurationInputProps) {
    const parsed = parseDuration(value);
    const [unit, setUnit] = useState<DurationUnit>(parsed.unit || 'yrs');

    useEffect(() => {
        if (parsed.unit) {
            setUnit(parsed.unit);
        }
    }, [parsed.unit]);

    const handleNumChange = (rawNum: string) => {
        const cleaned = rawNum.replace(/[^0-9.]/g, '');
        if (!cleaned) {
            onChange('');
            return;
        }
        onChange(`${cleaned} ${unit}`);
    };

    const handleUnitChange = (newUnit: DurationUnit) => {
        setUnit(newUnit);
        if (parsed.num) {
            onChange(`${parsed.num} ${newUnit}`);
        }
    };

    return (
        <div className="inline-flex items-center border border-slate-300 bg-slate-50 focus-within:border-teal-600 focus-within:bg-white">
            <input
                type="text"
                inputMode="decimal"
                value={parsed.num}
                onChange={(e) => handleNumChange(e.target.value)}
                placeholder={placeholder}
                className="w-12 px-1.5 py-0.5 bg-transparent text-xs font-semibold text-slate-900 focus:outline-none text-center"
            />
            <select
                value={unit}
                onChange={(e) => handleUnitChange(e.target.value as DurationUnit)}
                className="px-1 py-0.5 bg-slate-100 border-l border-slate-300 text-[11px] font-semibold text-slate-700 focus:outline-none cursor-pointer"
                aria-label="Duration unit"
            >
                <option value="yrs">yrs</option>
                <option value="months">months</option>
            </select>
        </div>
    );
}
