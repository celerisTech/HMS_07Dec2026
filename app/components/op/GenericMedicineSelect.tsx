'use client';

import React, { useState, useEffect, useRef, useMemo } from 'react';
import { ChevronDown, Pill, X } from 'lucide-react';
import { hmsStore } from '@/lib/services/store.service';

interface GenericMedicineSelectProps {
    value: string;
    onChange: (val: string) => void;
    placeholder?: string;
    className?: string;
}

const CACHE_KEY = 'pharmacy_generic_names_v1';

export default function GenericMedicineSelect({
    value,
    onChange,
    placeholder = 'Select generic name or type medicine...',
    className = '',
}: GenericMedicineSelectProps) {
    const [genericNames, setGenericNames] = useState<string[]>(() => hmsStore.get<string[]>(CACHE_KEY) || []);
    const [loading, setLoading] = useState(false);
    const [isOpen, setIsOpen] = useState(false);
    const [highlightedIdx, setHighlightedIdx] = useState(0);
    const containerRef = useRef<HTMLDivElement>(null);
    const inputRef = useRef<HTMLInputElement>(null);
    const optionRefs = useRef<(HTMLButtonElement | null)[]>([]);

    useEffect(() => {
        const cached = hmsStore.get<string[]>(CACHE_KEY);
        if (cached && cached.length > 0) {
            setGenericNames(cached);
            return;
        }

        let cancelled = false;
        setLoading(true);
        fetch('/api/pharmacy/medicines')
            .then((res) => res.json())
            .then((res) => {
                if (cancelled || !res?.success || !Array.isArray(res.data)) return;
                const uniqueMap = new Map<string, string>();
                for (const item of res.data) {
                    const raw = String(item.genericName || '').trim();
                    if (!raw) continue;
                    const key = raw.toLowerCase();
                    if (!uniqueMap.has(key)) {
                        uniqueMap.set(key, raw);
                    }
                }
                const sorted = Array.from(uniqueMap.values()).sort((a, b) => a.localeCompare(b));
                hmsStore.set(CACHE_KEY, sorted, 300_000);
                setGenericNames(sorted);
            })
            .catch(() => {})
            .finally(() => {
                if (!cancelled) setLoading(false);
            });

        return () => {
            cancelled = true;
        };
    }, []);

    useEffect(() => {
        const handleClickOutside = (e: MouseEvent) => {
            if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
                setIsOpen(false);
            }
        };
        document.addEventListener('mousedown', handleClickOutside);
        return () => document.removeEventListener('mousedown', handleClickOutside);
    }, []);

    const filteredOptions = useMemo(() => {
        const q = value.trim().toLowerCase();
        if (!q) return genericNames.slice(0, 60);
        return genericNames.filter((g) => g.toLowerCase().includes(q)).slice(0, 60);
    }, [genericNames, value]);

    useEffect(() => {
        setHighlightedIdx(0);
    }, [value, isOpen]);

    useEffect(() => {
        if (isOpen && optionRefs.current[highlightedIdx]) {
            optionRefs.current[highlightedIdx]?.scrollIntoView({ block: 'nearest' });
        }
    }, [highlightedIdx, isOpen]);

    const handleSelect = (name: string) => {
        onChange(name);
        setIsOpen(false);
    };

    const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
        if (!isOpen && (e.key === 'ArrowDown' || e.key === 'ArrowUp')) {
            setIsOpen(true);
            return;
        }
        if (!isOpen) return;

        if (e.key === 'ArrowDown') {
            e.preventDefault();
            setHighlightedIdx((prev) => Math.min(prev + 1, Math.max(0, filteredOptions.length - 1)));
        } else if (e.key === 'ArrowUp') {
            e.preventDefault();
            setHighlightedIdx((prev) => Math.max(prev - 1, 0));
        } else if (e.key === 'Enter' && filteredOptions.length > 0) {
            e.preventDefault();
            handleSelect(filteredOptions[highlightedIdx] || filteredOptions[0]);
        } else if (e.key === 'Escape') {
            e.stopPropagation();
            setIsOpen(false);
        }
    };

    return (
        <div ref={containerRef} className={`relative ${className}`}>
            <div className="relative flex items-center">
                <input
                    ref={inputRef}
                    type="text"
                    value={value}
                    onFocus={() => setIsOpen(true)}
                    onChange={(e) => {
                        onChange(e.target.value);
                        setIsOpen(true);
                    }}
                    onKeyDown={handleKeyDown}
                    placeholder={placeholder}
                    className={`w-full pl-2 ${value ? 'pr-12' : 'pr-7'} py-1 bg-white border border-slate-300 rounded-none text-xs text-slate-800 focus:outline-none focus:border-teal-600 shadow-2xs`}
                    autoComplete="off"
                />
                <div className="absolute right-1.5 flex items-center gap-0.5">
                    {value && (
                        <button
                            type="button"
                            tabIndex={-1}
                            onClick={() => {
                                onChange('');
                                setIsOpen(true);
                                inputRef.current?.focus();
                            }}
                            className="text-slate-400 hover:text-rose-600 p-0.5 cursor-pointer transition-colors"
                            title="Clear Medicine Name"
                        >
                            <X size={13} />
                        </button>
                    )}
                    <button
                        type="button"
                        tabIndex={-1}
                        onClick={() => setIsOpen((prev) => !prev)}
                        className="text-slate-400 hover:text-slate-700 p-0.5 cursor-pointer"
                        title="Select Generic Name from Pharmacy"
                    >
                        <ChevronDown size={13} />
                    </button>
                </div>
            </div>

            {isOpen && (
                <div className="absolute left-0 right-0 top-full mt-0.5 z-50 bg-white border border-slate-300 shadow-lg max-h-44 overflow-y-auto">
                    {loading && genericNames.length === 0 ? (
                        <div className="px-2.5 py-2 text-[11px] text-slate-500">Loading pharmacy generics...</div>
                    ) : filteredOptions.length === 0 ? (
                        <div className="px-2.5 py-2 text-[11px] text-slate-500">
                            {genericNames.length === 0
                                ? 'No generic names found in pharmacy'
                                : 'No matching generic name'}
                        </div>
                    ) : (
                        filteredOptions.map((genName, idx) => (
                            <button
                                key={genName}
                                ref={(el) => {
                                    optionRefs.current[idx] = el;
                                }}
                                type="button"
                                onMouseDown={(e) => {
                                    e.preventDefault();
                                    handleSelect(genName);
                                }}
                                onMouseEnter={() => setHighlightedIdx(idx)}
                                className={`w-full text-left px-2.5 py-1.5 text-xs flex items-center gap-1.5 cursor-pointer border-b border-slate-100 last:border-b-0 ${
                                    idx === highlightedIdx
                                        ? 'bg-teal-50 text-teal-900 font-semibold'
                                        : 'text-slate-800 hover:bg-slate-50'
                                }`}
                            >
                                <Pill size={11} className="text-teal-600 shrink-0" />
                                <span className="truncate">{genName}</span>
                            </button>
                        ))
                    )}
                </div>
            )}
        </div>
    );
}
