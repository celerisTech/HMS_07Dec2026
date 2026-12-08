'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { format } from 'date-fns';
import { 
  Activity, Users, Clock, ArrowRight, RefreshCw, 
  Search, ChevronRight, Stethoscope, User, 
  ArrowLeft, Maximize2, MoreVertical, LayoutGrid, CreditCard
} from 'lucide-react';
import StandardHeader from '@/app/components/StandardHeader';
import { opVisitService, OPVisit } from '@/lib/services/op-visit.service';
import { toast } from 'sonner';

interface StationGroup {
  id: string;
  name: string;
  color: string;
  bgColor: string;
  borderColor: string;
  iconBg: string;
  visits: OPVisit[];
}

const STATIONS = [
  { id: 'BILLING', name: 'Cashier / Billing', color: 'text-amber-600', bgColor: 'bg-amber-50/50', iconBg: 'bg-amber-100', borderColor: 'border-amber-200' },
  { id: 'REGISTRATION', name: 'Appointments', color: 'text-blue-600', bgColor: 'bg-blue-50/50', iconBg: 'bg-blue-100', borderColor: 'border-blue-200' },
  { id: 'CONSULTATION', name: 'Consultation', color: 'text-violet-600', bgColor: 'bg-violet-50/50', iconBg: 'bg-violet-100', borderColor: 'border-violet-200' },
  { id: 'INVESTIGATION', name: 'Diagnostics', color: 'text-cyan-600', bgColor: 'bg-cyan-50/50', iconBg: 'bg-cyan-100', borderColor: 'border-cyan-200' },
  { id: 'COMPLETED', name: 'Completed', color: 'text-emerald-600', bgColor: 'bg-emerald-50/50', iconBg: 'bg-emerald-100', borderColor: 'border-emerald-200' },
];

export default function PatientFlowDashboard() {
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [stationGroups, setStationGroups] = useState<StationGroup[]>(
    STATIONS.map(s => ({ ...s, visits: [] }))
  );
  const [lastUpdated, setLastUpdated] = useState<Date>(new Date());
  const [selectedDate, setSelectedDate] = useState(format(new Date(), 'yyyy-MM-dd'));

  const fetchFlowData = async (isSilent = false) => {
    if (!isSilent) setLoading(true);
    else setRefreshing(true);

    try {
      // Fetch all visits for selected date
      const response = await opVisitService.getVisits({ 
        date: selectedDate,
        limit: 1000, // Get all visits for the day
        includeUnpaid: true
      });

      if (response.success && response.data) {
        // Group visits by currentStation
        const grouped = STATIONS.map(station => {
          const stationVisits = response.data.filter(visit => {
            let effectiveStation = (visit as any).currentStation || 'REGISTRATION';
            
            // Map legacy/intermediate stations
            if (effectiveStation === 'TRIAGE') effectiveStation = 'REGISTRATION';
            if (effectiveStation === 'TREATMENT') effectiveStation = 'CONSULTATION';

            // STRICT: Only status 'COMPLETED' patients go to the final stage
            if (visit.status === 'COMPLETED') {
              effectiveStation = 'COMPLETED';
            } else if (effectiveStation === 'COMPLETED' || effectiveStation === 'DISCHARGE') {
              // If station is completed but status isnt, keep in Consultation
              effectiveStation = 'CONSULTATION';
            }

            return effectiveStation === station.id;
          });
          return {
            ...station,
            visits: stationVisits as any
          };
        });
        setStationGroups(grouped);
        setLastUpdated(new Date());
      }
    } catch (error) {
      console.error('Failed to fetch flow data:', error);
      toast.error('Failed to update patient flow');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    fetchFlowData();
    
    // Only auto-refresh if it is today
    const isToday = selectedDate === format(new Date(), 'yyyy-MM-dd');
    let interval: any;
    
    if (isToday) {
      interval = setInterval(() => {
        if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return;
        fetchFlowData(true);
      }, 30000);
    }

    const handleVisibility = () => {
      if (isToday && document.visibilityState === 'visible') fetchFlowData(true);
    };
    if (isToday) document.addEventListener('visibilitychange', handleVisibility);

    return () => {
      if (interval) clearInterval(interval);
      if (isToday) document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, [selectedDate]);

  const filteredGroups = stationGroups.map(group => ({
    ...group,
    visits: group.visits.filter(v => 
      v.patient.firstName.toLowerCase().includes(searchQuery.toLowerCase()) ||
      v.patient.lastName.toLowerCase().includes(searchQuery.toLowerCase()) ||
      v.patient.patientId.toLowerCase().includes(searchQuery.toLowerCase()) ||
      v.tokenNumber.toString().includes(searchQuery)
    )
  }));

  const totalPatients = stationGroups.reduce((acc, g) => acc + g.visits.length, 0);

  // Financial calculations from Hospital Settings (Doctor Consultation Fees & Scan/Diagnostic Test Fees)
  const allVisits = stationGroups.flatMap(g => g.visits);
  let totalDoctorFees = 0;
  let totalDiagnosticFees = 0;
  let pendingCashierAmount = 0;
  let collectedCashierAmount = 0;

  allVisits.forEach((v: any) => {
    // 1. Doctor Consultation Fee from settings/visit
    const docFee = Number(v.doctor?.consultationFee || 0);
    totalDoctorFees += docFee;

    // 2. Scan & Diagnostic Test Fees from orders
    if (v.diagnosticOrders?.length > 0) {
      v.diagnosticOrders.forEach((order: any) => {
        if (order.items?.length > 0) {
          order.items.forEach((item: any) => {
            totalDiagnosticFees += Number(item.cost || 0);
          });
        }
      });
    }

    // 3. Payment requests status
    if (v.paymentRequests?.length > 0) {
      v.paymentRequests.forEach((req: any) => {
        const amt = Number(req.amount || 0);
        if (req.status === 'PENDING') {
          pendingCashierAmount += amt;
        } else if (req.status === 'COMPLETED' || req.status === 'PAID') {
          collectedCashierAmount += amt;
        }
      });
    }
  });

  const totalFlowAmount = totalDoctorFees + totalDiagnosticFees;

  return (
    <div className="min-h-screen bg-[#f8fafc] flex flex-col font-sans text-slate-800">
      <StandardHeader onSync={() => fetchFlowData(false)} isSyncing={refreshing} />

      {/* ── Standard Sub-Navigation & Controls Strip ── */}
      <div className="bg-[#f1f5f9] border-b border-slate-300 px-4 py-2 flex flex-wrap items-center justify-between gap-3 text-xs shrink-0">
        <div className="flex items-center gap-3 flex-wrap">
          <div className="flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-teal-700" />
            <h1 className="text-sm font-black text-slate-900 uppercase tracking-tight">
              {selectedDate === format(new Date(), 'yyyy-MM-dd') ? 'Live Patient Pipeline' : 'Historical Pipeline'}
            </h1>
            {selectedDate === format(new Date(), 'yyyy-MM-dd') && (
              <span className="text-[10px] font-bold px-2 py-0.5 bg-emerald-100 text-emerald-800 rounded border border-emerald-300 uppercase">
                LIVE
              </span>
            )}
          </div>
          <span className="text-slate-400 hidden sm:inline">|</span>
          <span className="text-[11px] font-semibold text-slate-600">
            {totalPatients} patients across {STATIONS.length} stages &bull; {format(new Date(selectedDate), 'dd MMM yyyy')}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1.5 bg-white border border-slate-300 px-2.5 py-1 rounded shadow-2xs">
            <input
              type="date"
              value={selectedDate}
              onChange={(e) => setSelectedDate(e.target.value)}
              className="bg-transparent border-none text-xs font-semibold text-slate-800 outline-none cursor-pointer"
            />
          </div>
          <div className="relative">
            <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400 w-3.5 h-3.5" />
            <input
              type="text"
              placeholder="Search patient or token..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-8 pr-3 py-1 bg-white border border-slate-300 rounded text-xs focus:outline-none focus:border-teal-600 w-44 sm:w-56 transition-all shadow-2xs"
            />
          </div>
          <div className="text-[11px] text-slate-600 flex items-center gap-1 font-mono bg-white px-2.5 py-1 rounded border border-slate-300 shadow-2xs" suppressHydrationWarning>
            <Clock size={12} className="text-teal-700" />
            <span>{lastUpdated.toLocaleTimeString()}</span>
          </div>
          <button
            type="button"
            onClick={() => fetchFlowData(false)}
            disabled={refreshing}
            className="px-2.5 py-1 bg-teal-700 hover:bg-teal-800 text-white rounded text-xs font-semibold flex items-center gap-1 cursor-pointer transition shadow-2xs disabled:opacity-50"
          >
            <RefreshCw size={12} className={refreshing ? 'animate-spin' : ''} />
            <span>Refresh</span>
          </button>
        </div>
      </div>

      <main className="w-full max-w-[1700px] mx-auto px-4 py-4 flex-1 flex flex-col gap-4">
        {/* Standard 4-Card Summary KPIs */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
          <div className="bg-white border border-slate-200 rounded p-3.5 shadow-2xs">
            <div className="flex items-center justify-between mb-1.5">
              <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wide">Doctor Consultation Fees</span>
              <span className="w-7 h-7 rounded bg-teal-50 text-teal-700 flex items-center justify-center">
                <Stethoscope size={14} />
              </span>
            </div>
            <p className="text-xl font-black text-slate-900 font-mono">
              ₹{totalDoctorFees.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
            </p>
            <p className="text-[10px] text-slate-500 mt-0.5">Configured in Hospital Settings</p>
          </div>

          <div className="bg-white border border-slate-200 rounded p-3.5 shadow-2xs">
            <div className="flex items-center justify-between mb-1.5">
              <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wide">Scans &amp; Diagnostic Fees</span>
              <span className="w-7 h-7 rounded bg-sky-50 text-sky-600 flex items-center justify-center">
                <Activity size={14} />
              </span>
            </div>
            <p className="text-xl font-black text-slate-900 font-mono">
              ₹{totalDiagnosticFees.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
            </p>
            <p className="text-[10px] text-slate-500 mt-0.5">Test Fees from Settings</p>
          </div>

          <div className="bg-white border border-slate-200 rounded p-3.5 shadow-2xs">
            <div className="flex items-center justify-between mb-1.5">
              <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wide">Pending at Cashier</span>
              <span className="w-7 h-7 rounded bg-amber-50 text-amber-600 flex items-center justify-center">
                <CreditCard size={14} />
              </span>
            </div>
            <p className="text-xl font-black text-amber-700 font-mono">
              ₹{pendingCashierAmount.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
            </p>
            <p className="text-[10px] text-slate-500 mt-0.5">Awaiting Billing Clearance</p>
          </div>

          <div className="bg-white border border-slate-200 rounded p-3.5 shadow-2xs">
            <div className="flex items-center justify-between mb-1.5">
              <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wide">Total Pipeline Value</span>
              <span className="w-7 h-7 rounded bg-emerald-50 text-emerald-700 flex items-center justify-center">
                <Users size={14} />
              </span>
            </div>
            <p className="text-xl font-black text-emerald-700 font-mono">
              ₹{totalFlowAmount.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
            </p>
            <p className="text-[10px] text-slate-500 mt-0.5">{allVisits.length} Registered Patients</p>
          </div>
        </div>

        {/* Kanban Board */}
        <div className="flex-1 overflow-x-auto pb-2">
          <div className="grid grid-cols-1 md:grid-cols-3 lg:grid-cols-5 gap-3.5 min-w-[900px] lg:min-w-0 h-full text-slate-900">
            {filteredGroups.map((group) => (
              <div
                key={group.id}
                className="flex flex-col rounded-lg border border-slate-200 bg-white shadow-2xs overflow-hidden min-h-[480px]"
              >
                {/* Column Header */}
                <div className="p-3 flex items-center justify-between border-b border-slate-200 bg-slate-50">
                  <div className="flex items-center gap-2.5">
                    <div className={`w-7 h-7 ${group.iconBg} rounded border border-slate-200 flex items-center justify-center`}>
                      {group.id === 'BILLING' ? <CreditCard size={14} className={group.color} /> : <Activity size={14} className={group.color} />}
                    </div>
                    <div>
                      <h3 className="font-bold text-slate-900 text-xs leading-tight">{group.name}</h3>
                      <p className="text-[10px] text-slate-500 font-semibold uppercase tracking-wider">
                        Stage {filteredGroups.indexOf(group) + 1}
                      </p>
                    </div>
                  </div>
                  <span className="text-xs font-bold font-mono px-2 py-0.5 rounded bg-white border border-slate-200 text-slate-800">
                    {group.visits.length}
                  </span>
                </div>

                {/* Patient Cards List */}
                <div className="flex-1 overflow-y-auto p-2.5 space-y-2.5 bg-slate-50/50 custom-scrollbar">
                  {loading ? (
                    <div className="flex flex-col gap-2.5">
                      {[1, 2, 3].map(i => (
                        <div key={i} className="h-24 bg-white animate-pulse rounded border border-slate-200 shadow-2xs" />
                      ))}
                    </div>
                  ) : group.visits.length === 0 ? (
                    <div className="h-64 flex flex-col items-center justify-center text-center p-4">
                      <div className="w-11 h-11 rounded-lg bg-white flex items-center justify-center mb-2.5 border border-slate-200 shadow-2xs">
                        <LayoutGrid size={18} className="text-slate-400" />
                      </div>
                      <p className="text-xs font-bold text-slate-700">No Patients</p>
                      <p className="text-[10px] text-slate-400 mt-0.5 font-medium">Stage is currently clear</p>
                    </div>
                  ) : (
                    group.visits.map((visit) => (
                      <div
                        key={visit.id}
                        onClick={() => {
                          if (group.id === 'REGISTRATION') {
                            router.push(`/op/visits?highlight=${visit.id}`);
                          } else if (group.id === 'INVESTIGATION') {
                            router.push(`/diagnostics?patientId=${visit.patient.patientId}`);
                          } else {
                            router.push(`/op/visits/${visit.id}`);
                          }
                        }}
                        className="bg-white p-3 rounded border border-slate-200 shadow-2xs hover:shadow-sm hover:border-teal-500 transition-all cursor-pointer group"
                      >
                        <div className="flex justify-between items-start mb-1.5">
                          <span className="text-[10px] font-bold px-2 py-0.5 bg-teal-50 text-teal-800 border border-teal-200 rounded uppercase tracking-tight font-mono">
                            Token #{visit.tokenNumber}
                          </span>
                          <span className="text-[10px] text-slate-500 font-medium flex items-center gap-1">
                            <Clock size={10} />
                            {format(new Date(visit.createdAt), 'HH:mm')}
                          </span>
                        </div>

                        <h4 className="font-bold text-slate-900 text-xs sm:text-sm group-hover:text-teal-700 transition-colors">
                          {visit.patient.firstName} {visit.patient.lastName}
                        </h4>
                        <div className="flex flex-wrap gap-1 mt-1 mb-2">
                          <p className="text-xs text-slate-500 mr-2 font-mono font-medium">{visit.patient.patientId}</p>

                          {/* Fees & Billing Breakdown for BILLING stage */}
                          {group.id === 'BILLING' && (
                            <div className="flex flex-col gap-1 w-full my-1">
                              {(visit as any).paymentRequests?.length > 0 ? (
                                (visit as any).paymentRequests.map((req: any) => (
                                  <div 
                                    key={req.id}
                                    className={`flex items-center justify-between text-[9px] font-bold px-2 py-1 rounded-none border uppercase tracking-tight ${
                                      req.status === 'COMPLETED' || req.status === 'PAID'
                                        ? 'bg-emerald-50 text-emerald-800 border-emerald-300'
                                        : req.requestType === 'CONSULTATION' 
                                          ? 'bg-amber-50 text-amber-900 border-amber-300' 
                                          : 'bg-cyan-50 text-cyan-900 border-cyan-300'
                                    }`}
                                  >
                                    <span className="flex items-center gap-1">
                                      <span className={`w-1.5 h-1.5 rounded-full ${req.status === 'COMPLETED' || req.status === 'PAID' ? 'bg-emerald-500' : 'bg-amber-500'}`} />
                                      {req.requestType === 'CONSULTATION' ? 'Doctor Consultation' : 
                                       req.requestType === 'DIAGNOSTIC' ? 'Diagnostic Scan' :
                                       req.requestType.replace('_', ' ')}
                                    </span>
                                    <span className="font-mono font-black">₹{Number(req.amount || 0).toLocaleString('en-IN')}</span>
                                  </div>
                                ))
                              ) : (
                                <span className="text-[9px] font-bold px-1.5 py-0.5 bg-slate-100 text-slate-600 border border-slate-300 rounded-none uppercase tracking-tight">
                                  Billing Pending
                                </span>
                              )}
                            </div>
                          )}

                          {/* Ordered Scans & Tests with Settings Price for INVESTIGATION stage */}
                          {group.id === 'INVESTIGATION' && (
                            <div className="flex flex-col gap-1 w-full my-1">
                              {(visit as any).diagnosticOrders?.length > 0 ? (
                                (visit as any).diagnosticOrders.flatMap((order: any) => order.items || []).slice(0, 3).map((item: any) => (
                                  <div 
                                    key={item.id}
                                    className="flex items-center justify-between text-[9px] font-semibold px-2 py-1 bg-cyan-50 text-cyan-900 border border-cyan-200 rounded-none"
                                  >
                                    <span className="truncate max-w-[120px]">{item.scanType} {item.bodyPart ? `(${item.bodyPart})` : ''}</span>
                                    <span className="font-mono font-bold text-cyan-800 ml-1">₹{Number(item.cost || 0).toLocaleString('en-IN')}</span>
                                  </div>
                                ))
                              ) : (
                                <span className="text-[9px] font-bold px-1.5 py-0.5 bg-cyan-50 text-cyan-700 border border-cyan-200 rounded-none uppercase tracking-tight">
                                  Lab / Radiology Queue
                                </span>
                              )}
                            </div>
                          )}

                          {/* Scans Pending Indicator for other columns */}
                          {group.id !== 'BILLING' && group.id !== 'INVESTIGATION' && (visit as any).diagnosticOrders?.some((order: any) => order.items?.some((item: any) => item.status !== 'COMPLETED')) && (
                            <span className="text-[8px] font-black px-1.5 py-0.5 bg-cyan-100 text-cyan-800 border border-cyan-300 rounded-none uppercase tracking-tighter">
                              Scans Ordered ({(visit as any).diagnosticOrders.flatMap((o: any) => o.items || []).length})
                            </span>
                          )}
                        </div>

                        <div className="pt-2 border-t border-slate-200 flex items-center justify-between">
                          <div className="flex items-center gap-1.5 min-w-0">
                            <div className="w-5 h-5 bg-blue-50 border border-blue-200 rounded-none flex items-center justify-center shrink-0">
                              <Stethoscope size={10} className="text-blue-600" />
                            </div>
                            <div className="min-w-0 flex flex-col">
                              <span className="text-[10px] font-semibold text-slate-700 truncate max-w-[120px]">
                                Dr. {visit.doctor.firstName} {visit.doctor.lastName}
                              </span>
                              {Number((visit as any).doctor?.consultationFee || 0) > 0 && (
                                <span className="text-[9px] font-bold text-blue-700 font-mono">
                                  Fee: ₹{Number((visit as any).doctor.consultationFee).toLocaleString('en-IN')}
                                </span>
                              )}
                            </div>
                          </div>
                          <ChevronRight size={14} className="text-slate-400 group-hover:text-blue-600 group-hover:translate-x-0.5 transition-all shrink-0" />
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Bottom Footer Bar matching OP Consultations */}
        <div className="mt-4 bg-slate-200/95 border border-slate-300 px-4 py-2.5 flex items-center justify-between text-xs text-slate-600 font-medium rounded-none shadow-[0_2px_10px_rgba(0,0,0,0.04)]">
          <span>Active Pipeline Stages: <strong className="text-slate-900 font-bold">{STATIONS.length}</strong> | Total Flow Patients: <strong className="text-slate-900 font-bold">{totalPatients} Records</strong></span>
          <span className="text-slate-600 font-semibold text-[11px]">Outpatient Department Clinical Queue & Routing Flow</span>
        </div>
      </main>

      <style jsx global>{`
        .custom-scrollbar::-webkit-scrollbar {
          width: 5px;
          height: 5px;
        }
        .custom-scrollbar::-webkit-scrollbar-track {
          background: transparent;
        }
        .custom-scrollbar::-webkit-scrollbar-thumb {
          background: #e2e8f0;
          border-radius: 10px;
        }
        .custom-scrollbar::-webkit-scrollbar-thumb:hover {
          background: #cbd5e1;
        }
      `}</style>
    </div>
  );
}
