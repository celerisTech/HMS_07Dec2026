'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Clock, User, ArrowRight, X, ExternalLink, Search } from 'lucide-react';
import { patientHubService } from '@/lib/services/patient-hub.service';
import PatientQuickView from './PatientQuickView';

interface RecentPatientItem {
  id: string;
  patientId: string;
  name: string;
  ageGender: string;
  lastSeen: number;
}

export default function RecentPatientsCard({ hideWorkspace = false }: { hideWorkspace?: boolean } = {}) {
  const pathname = usePathname();
  const [recents, setRecents] = useState<RecentPatientItem[]>([]);
  const [selectedPatientId, setSelectedPatientId] = useState<string | null>(null);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
    const list = patientHubService.getRecentPatients();
    setRecents(list);
  }, []);

  if (!mounted) return null;

  const formatRelativeTime = (timestamp: number) => {
    const diff = Math.floor((Date.now() - timestamp) / 1000);
    if (diff < 60) return 'Just now';
    if (diff < 3600) return `${Math.floor(diff / 60)}m ago`;
    if (diff < 86400) return `${Math.floor(diff / 3600)}h ago`;
    return `${Math.floor(diff / 86400)}d ago`;
  };

  return (
    <>
      <div className="bg-white rounded-xl border border-slate-200 shadow-2xs p-4 sm:p-5">
        <div className="flex items-center justify-between mb-3.5">
          <div className="flex items-center gap-2">
            <span className="w-2.5 h-2.5 bg-teal-700 rounded-sm shrink-0" />
            <h2 className="text-sm sm:text-base font-black text-slate-900 tracking-tight uppercase flex items-center gap-2">
              Recent Patients
              <span className="text-[11px] font-semibold text-slate-500 lowercase normal-case tracking-normal">
                (last 8 viewed)
              </span>
            </h2>
          </div>
          <span className="text-[11px] font-semibold text-teal-700 hidden sm:inline">
            Quick 1-Click Access
          </span>
        </div>

        {recents.length === 0 ? (
          <div className="py-6 px-4 bg-slate-50 rounded-lg border border-dashed border-slate-300 text-center">
            <User size={24} className="mx-auto text-slate-400 mb-2" />
            <p className="text-xs font-bold text-slate-700">No recently accessed patients</p>
            <p className="text-[11px] text-slate-500 mt-0.5">
              Press <kbd className="px-1.5 py-0.5 bg-white border border-slate-300 rounded font-mono text-[10px] text-slate-700 font-bold">/</kbd> or <kbd className="px-1.5 py-0.5 bg-white border border-slate-300 rounded font-mono text-[10px] text-slate-700 font-bold">Ctrl+K</kbd> to search and open any patient.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-3">
            {recents.map((p) => {
              const initials = p.name
                .split(' ')
                .filter(Boolean)
                .map((n) => n[0])
                .slice(0, 2)
                .join('')
                .toUpperCase() || 'P';

              return (
                <div
                  key={p.id || p.patientId}
                  className="p-3 bg-white hover:bg-teal-50/40 rounded-lg border border-slate-200 border-t-2 border-t-teal-700 hover:border-teal-500 transition-all group flex flex-col justify-between shadow-2xs"
                >
                  <div className="flex items-start gap-2.5">
                    <div className="w-9 h-9 rounded-lg bg-teal-700 group-hover:bg-teal-800 text-white font-bold text-xs flex items-center justify-center shrink-0 shadow-2xs transition-colors">
                      {initials}
                    </div>
                    <div className="min-w-0 flex-1">
                      <button
                        type="button"
                        onClick={() => setSelectedPatientId(p.id || p.patientId)}
                        className="font-bold text-xs text-slate-900 group-hover:text-teal-700 hover:underline truncate block text-left cursor-pointer max-w-full"
                        title="Quick peek patient"
                      >
                        {p.name}
                      </button>
                      <p className="text-[10px] font-mono font-semibold text-slate-500 mt-0.5">
                        {p.patientId} • {p.ageGender || '-'}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center justify-between mt-2.5 pt-2 border-t border-slate-200/70 text-[10px]">
                    <span className="text-slate-400 flex items-center gap-1 font-medium">
                      <Clock size={10} />
                      {p.lastSeen ? formatRelativeTime(p.lastSeen) : 'Recent'}
                    </span>
                    {!hideWorkspace && (
                      <Link
                        href={`/patients/${p.id || p.patientId}?returnUrl=${encodeURIComponent(pathname || '/dashboard')}`}
                        className="font-bold text-teal-700 hover:text-[#ea580c] flex items-center gap-0.5 hover:underline transition-colors"
                        title="Open full workspace"
                      >
                        Workspace <ArrowRight size={10} />
                      </Link>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      <PatientQuickView
        patientId={selectedPatientId}
        isOpen={!!selectedPatientId}
        onClose={() => setSelectedPatientId(null)}
      />
    </>
  );
}
