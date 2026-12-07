'use client';

import React, { useState, useEffect, useRef, useCallback } from 'react';
import { useRouter, usePathname } from 'next/navigation';
import {
  Search,
  Clock,
  User,
  ArrowRight,
  X,
  ExternalLink,
  ChevronRight,
  Activity
} from 'lucide-react';
import { patientHubService } from '@/lib/services/patient-hub.service';
import apiClient from '@/lib/api-client';
import PatientQuickView from './PatientQuickView';

interface GlobalSearchResult {
  id: string;
  patientId: string;
  name: string;
  age: number | null;
  gender: string;
  bloodGroup: string | null;
  phone: string;
  phoneMasked: string;
  lastVisitDate: string | null;
  todayStatus: {
    visitId: string;
    status: string;
    station: string;
    tokenNumber: number | null;
    chipColor: {
      bg: string;
      text: string;
      border: string;
      dot: string;
    };
  } | null;
}

interface PatientGlobalSearchProps {
  dark?: boolean;
  className?: string;
}

export default function PatientGlobalSearch({ dark = false, className = '' }: PatientGlobalSearchProps) {
  const router = useRouter();
  const pathname = usePathname();
  const [query, setQuery] = useState('');
  const [isOpen, setIsOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [results, setResults] = useState<GlobalSearchResult[]>([]);
  const [recentPatients, setRecentPatients] = useState<any[]>([]);
  const [selectedIndex, setSelectedIndex] = useState<number>(0);
  const [quickViewPatientId, setQuickViewPatientId] = useState<string | null>(null);

  const containerRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  // Load recent patients when focused
  const refreshRecent = useCallback(() => {
    const recents = patientHubService.getRecentPatients();
    setRecentPatients(recents);
  }, []);

  // Global keyboard shortcuts (/ and Ctrl+K / Cmd+K)
  useEffect(() => {
    function handleGlobalKeyDown(e: KeyboardEvent) {
      if ((e.key === '/' && (e.target as HTMLElement).tagName !== 'INPUT' && (e.target as HTMLElement).tagName !== 'TEXTAREA') ||
          ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k')) {
        e.preventDefault();
        inputRef.current?.focus();
        setIsOpen(true);
        refreshRecent();
      }
    }
    window.addEventListener('keydown', handleGlobalKeyDown);
    return () => window.removeEventListener('keydown', handleGlobalKeyDown);
  }, [refreshRecent]);

  // Click outside to close dropdown
  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // Debounced search
  useEffect(() => {
    const q = query.trim();
    if (q.length < 2) {
      setResults([]);
      setLoading(false);
      return;
    }

    setLoading(true);
    const timer = setTimeout(async () => {
      try {
        const res = await apiClient.get<{ success: boolean; data: GlobalSearchResult[] }>(
          `/search/global?q=${encodeURIComponent(q)}`
        );
        if (res.data?.success) {
          setResults(res.data.data || []);
          setSelectedIndex(0);
        }
      } catch (err) {
        console.error('Search error:', err);
      } finally {
        setLoading(false);
      }
    }, 250);

    return () => clearTimeout(timer);
  }, [query]);

  const handleSelectPatient = (patientId: string, openQuickView = false) => {
    setIsOpen(false);
    setQuery('');
    if (openQuickView) {
      setQuickViewPatientId(patientId);
    } else {
      const returnParam = pathname && !pathname.startsWith(`/patients/${patientId}`) 
        ? `?returnUrl=${encodeURIComponent(pathname)}` 
        : '';
      router.push(`/patients/${patientId}${returnParam}`);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    const list = query.trim().length >= 2 ? results : recentPatients;
    if (!isOpen || list.length === 0) return;

    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setSelectedIndex(prev => (prev + 1) % list.length);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setSelectedIndex(prev => (prev - 1 + list.length) % list.length);
    } else if (e.key === 'Enter') {
      e.preventDefault();
      const selected = list[selectedIndex];
      if (selected) {
        handleSelectPatient(selected.id, e.shiftKey);
      }
    } else if (e.key === 'Escape') {
      e.preventDefault();
      setIsOpen(false);
    }
  };

  return (
    <>
      <div className={`relative w-full ${className || 'max-w-md'}`} ref={containerRef}>
        <div className="relative flex items-center">
          <Search className={`w-3.5 h-3.5 absolute left-2.5 pointer-events-none ${dark ? 'text-slate-400' : 'text-slate-400'}`} />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setIsOpen(true);
            }}
            onFocus={() => {
              setIsOpen(true);
              refreshRecent();
            }}
            onKeyDown={handleKeyDown}
            placeholder="Search patient: ID, name, phone (/ or Ctrl+K)"
            className={`w-full pl-8 pr-16 py-1.5 rounded text-xs focus:outline-none transition-all shadow-2xs ${
              dark
                ? 'bg-slate-850 bg-slate-900/80 hover:bg-slate-900 text-slate-100 placeholder-slate-400 border border-slate-700 focus:border-blue-400'
                : 'bg-slate-100 hover:bg-slate-200/80 focus:bg-white text-slate-800 placeholder-slate-400 border border-slate-300 focus:border-primary-500'
            }`}
          />
          <div className="absolute right-2 flex items-center gap-1">
            {query ? (
              <button
                type="button"
                onClick={() => {
                  setQuery('');
                  setResults([]);
                }}
                className={`${dark ? 'text-slate-400 hover:text-slate-200' : 'text-slate-400 hover:text-slate-600'} p-0.5 cursor-pointer`}
              >
                <X className="w-3.5 h-3.5" />
              </button>
            ) : (
              <kbd className={`hidden sm:inline-block px-1.5 py-0.5 text-[10px] font-mono rounded border ${
                dark ? 'text-slate-400 bg-slate-800 border-slate-700' : 'text-slate-400 bg-slate-200/70 border-slate-300'
              }`}>
                /
              </kbd>
            )}
          </div>
        </div>

        {/* Dropdown Results */}
        {isOpen && (
          <div className="absolute left-0 right-0 mt-1.5 bg-white border border-slate-200 rounded-lg shadow-xl divide-y divide-slate-100 overflow-hidden z-50 animate-in fade-in zoom-in-95 duration-100">
            {query.trim().length >= 2 ? (
              /* Search Results */
              <div className="max-h-80 overflow-y-auto">
                <div className="px-3 py-1.5 bg-slate-50 text-[10px] font-bold uppercase tracking-wider text-slate-500 flex items-center justify-between">
                  <span>Patients Found ({results.length})</span>
                  <span className="text-[9px] lowercase font-normal text-slate-400">
                    enter: workspace · shift+enter: peek
                  </span>
                </div>

                {loading ? (
                  <div className="p-4 text-center text-xs text-slate-400">Searching patients...</div>
                ) : results.length === 0 ? (
                  <div className="p-4 text-center text-xs text-slate-500">
                    No matching patients found for &quot;{query}&quot;.
                  </div>
                ) : (
                  <div className="divide-y divide-slate-50">
                    {results.map((p, idx) => {
                      const isSelected = idx === selectedIndex;
                      const ageGender = [p.age ? `${p.age}Y` : null, p.gender ? p.gender.charAt(0).toUpperCase() : null].filter(Boolean).join(' / ');

                      return (
                        <div
                          key={p.id}
                          onClick={() => handleSelectPatient(p.id, false)}
                          className={`p-2.5 flex items-center justify-between cursor-pointer transition-colors ${
                            isSelected ? 'bg-primary-50 text-slate-900' : 'hover:bg-slate-50 text-slate-700'
                          }`}
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            <div className="w-7 h-7 rounded bg-primary-700 text-white font-bold flex items-center justify-center text-[11px] flex-shrink-0">
                              {p.name.charAt(0).toUpperCase()}
                            </div>
                            <div className="min-w-0">
                              <div className="flex items-center gap-1.5">
                                <span className="font-bold text-xs text-slate-900 truncate">{p.name}</span>
                                {ageGender && <span className="text-[11px] text-slate-500">· {ageGender}</span>}
                              </div>
                              <div className="text-[11px] text-slate-500 flex items-center gap-2 font-mono">
                                <span className="text-primary-700 font-semibold">{p.patientId}</span>
                                <span>· {p.phoneMasked}</span>
                              </div>
                            </div>
                          </div>

                          <div className="flex items-center gap-2 flex-shrink-0">
                            {p.todayStatus && (
                              <span className={`inline-flex items-center gap-1 px-1.5 py-0.2 rounded text-[10px] font-semibold border ${p.todayStatus.chipColor.bg} ${p.todayStatus.chipColor.text} ${p.todayStatus.chipColor.border}`}>
                                <span className={`w-1.5 h-1.5 rounded-full ${p.todayStatus.chipColor.dot}`} />
                                <span>{p.todayStatus.station}</span>
                              </span>
                            )}
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                handleSelectPatient(p.id, true);
                              }}
                              className="text-[10px] font-semibold px-2 py-0.5 rounded bg-slate-100 hover:bg-slate-200 text-slate-600 border border-slate-200"
                              title="Peek in drawer"
                            >
                              Peek
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            ) : (
              /* Recent Patients View */
              <div className="max-h-72 overflow-y-auto">
                <div className="px-3 py-1.5 bg-slate-50 text-[10px] font-bold uppercase tracking-wider text-slate-500 flex items-center gap-1">
                  <Clock className="w-3 h-3 text-slate-400" />
                  <span>Recent Patients</span>
                </div>

                {recentPatients.length === 0 ? (
                  <div className="p-4 text-center text-xs text-slate-400">
                    Type a name, patient ID, or phone number to search.
                  </div>
                ) : (
                  <div className="divide-y divide-slate-50">
                    {recentPatients.map((rp, idx) => {
                      const isSelected = idx === selectedIndex;
                      return (
                        <div
                          key={rp.id}
                          onClick={() => handleSelectPatient(rp.id, false)}
                          className={`p-2.5 flex items-center justify-between cursor-pointer transition-colors ${
                            isSelected ? 'bg-primary-50 text-slate-900' : 'hover:bg-slate-50 text-slate-700'
                          }`}
                        >
                          <div className="flex items-center gap-2 truncate">
                            <User className="w-3.5 h-3.5 text-slate-400 flex-shrink-0" />
                            <span className="font-semibold text-xs text-slate-900 truncate">{rp.name}</span>
                            <span className="text-[11px] font-mono text-slate-500">{rp.patientId}</span>
                            {rp.ageGender && <span className="text-[11px] text-slate-400">({rp.ageGender})</span>}
                          </div>
                          <ChevronRight className="w-3.5 h-3.5 text-slate-400 flex-shrink-0" />
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Quick View Drawer when peeked */}
      {quickViewPatientId && (
        <PatientQuickView
          patientId={quickViewPatientId}
          isOpen={true}
          onClose={() => setQuickViewPatientId(null)}
          onOpenWorkspace={(id) => {
            setQuickViewPatientId(null);
            const returnParam = pathname && !pathname.startsWith(`/patients/${id}`) 
              ? `?returnUrl=${encodeURIComponent(pathname)}` 
              : '';
            router.push(`/patients/${id}${returnParam}`);
          }}
        />
      )}
    </>
  );
}
