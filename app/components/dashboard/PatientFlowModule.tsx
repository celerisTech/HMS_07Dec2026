'use client';

import { useEffect, useState } from 'react';
import { Activity, Users, Clock, CheckCircle2, ArrowRight, RefreshCw } from 'lucide-react';
import { useRouter } from 'next/navigation';

interface StageCount {
  stage: string;
  count: number;
  color: string;
  bgColor: string;
  borderColor: string;
}

const STAGES: StageCount[] = [
  { stage: 'Registration', count: 0, color: 'text-blue-600', bgColor: 'bg-blue-50', borderColor: 'border-blue-200' },
  { stage: 'Billing', count: 0, color: 'text-amber-600', bgColor: 'bg-amber-50', borderColor: 'border-amber-200' },
  { stage: 'Consultation', count: 0, color: 'text-violet-600', bgColor: 'bg-violet-50', borderColor: 'border-violet-200' },
  { stage: 'Investigation', count: 0, color: 'text-cyan-600', bgColor: 'bg-cyan-50', borderColor: 'border-cyan-200' },
  { stage: 'Completed', count: 0, color: 'text-emerald-600', bgColor: 'bg-emerald-50', borderColor: 'border-emerald-200' },
];

export default function PatientFlowModule() {
  const router = useRouter();
  const [stages, setStages] = useState<StageCount[]>(STAGES);
  const [loading, setLoading] = useState(true);
  const [lastUpdated, setLastUpdated] = useState<Date | null>(null);

  const fetchFlow = async () => {
    try {
      const res = await fetch('/api/op/visits/stats');
      if (res.ok) {
        const json = await res.json();
        if (json?.data?.statusBreakdown) {
          const breakdown = json.data.statusBreakdown as Record<string, number>;
          setStages(STAGES.map((s) => ({
            ...s,
            count: breakdown[s.stage.toUpperCase()] ?? breakdown[s.stage] ?? 0,
          })));
        }
      }
    } catch {
      // Silently fail — this is a non-critical UI widget
    } finally {
      setLoading(false);
      setLastUpdated(new Date());
    }
  };

  useEffect(() => {
    fetchFlow();
    const interval = setInterval(() => {
      if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return;
      fetchFlow();
    }, 60_000);
    const handleVisibility = () => {
      if (document.visibilityState === 'visible') fetchFlow();
    };
    document.addEventListener('visibilitychange', handleVisibility);
    return () => {
      clearInterval(interval);
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, []);

  const total = stages.reduce((sum, s) => sum + s.count, 0);

  const handleStationClick = (stage: string) => {
    // Navigate to OP visits with station filter
    router.push(`/op/visits?station=${stage.toUpperCase()}`);
  };

  return (
    <div className="bg-white rounded-2xl border border-gray-200 p-6 transition-shadow duration-300 hover:shadow-md">
      {/* Header */}
      <div className="flex items-center justify-between mb-6">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 bg-blue-50 rounded-lg flex items-center justify-center">
            <Activity size={20} className="text-blue-600" />
          </div>
          <div>
            <h3 className="text-lg font-bold text-gray-900">Patient Flow</h3>
            <p className="text-sm text-gray-500">Live OP patient pipeline</p>
          </div>
        </div>
        <div className="flex items-center gap-3">
          {lastUpdated && (
            <span className="text-xs text-gray-400 flex items-center gap-1">
              <Clock size={12} />
              {lastUpdated.toLocaleTimeString()}
            </span>
          )}
          <button
            onClick={() => router.push('/dashboard/flow')}
            className="flex items-center gap-1.5 px-3 py-1.5 bg-blue-50 text-blue-600 rounded-lg hover:bg-blue-100 text-xs font-bold transition-colors"
            title="Maximize Flow Dashboard"
          >
            Full View
          </button>
          <button
            onClick={fetchFlow}
            className="p-2 rounded-lg hover:bg-gray-100 text-gray-500 hover:text-blue-600 transition-colors"
            title="Refresh"
          >
            <RefreshCw size={14} className={loading ? 'animate-spin' : ''} />
          </button>
        </div>
      </div>

      {/* Total badge */}
      <div className="flex items-center gap-2 mb-5">
        <div className="flex items-center gap-2 bg-blue-600 text-white text-sm font-semibold px-4 py-1.5 rounded-full">
          <Users size={14} />
          {loading ? '—' : total} Active Patients
        </div>
      </div>

      {/* Stage pipeline */}
      <div className="flex flex-wrap gap-3">
        {stages.map((s, idx) => (
          <div key={s.stage} className="flex items-center gap-2">
            <button
              onClick={() => handleStationClick(s.stage)}
              className={`flex flex-col items-center justify-center rounded-xl border px-4 py-3 min-w-[110px] ${s.bgColor} ${s.borderColor} transition-transform transition-shadow duration-300 hover:shadow-lg hover:-translate-y-1 active:scale-95 cursor-pointer text-center group`}
              title={`View ${s.stage} patients`}
            >
              <span className={`text-2xl font-bold ${s.color} group-hover:scale-110 transition-transform`}>
                {loading ? '—' : s.count}
              </span>
              <span className="text-xs font-medium text-gray-600 mt-0.5">{s.stage}</span>
            </button>
            {idx < stages.length - 1 && (
              <ArrowRight size={16} className="text-gray-300 flex-shrink-0" />
            )}
          </div>
        ))}
      </div>

      {/* All-clear state */}
      {!loading && total === 0 && (
        <div className="mt-4 flex items-center gap-2 text-emerald-600 text-sm">
          <CheckCircle2 size={16} />
          No active patients in the OP pipeline
        </div>
      )}
    </div>
  );
}
