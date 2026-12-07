'use client';

import React, { useState, useEffect, useCallback, useRef } from 'react';
import apiClient from '@/lib/api-client';
import { hmsStore } from '@/lib/services/store.service';
import { useSearchParams, useRouter } from 'next/navigation';
import {
  User,
  Stethoscope,
  Activity,
  HeartPulse,
  FlaskConical,
  Pill,
  CreditCard,
  Bed,
  CalendarClock,
  FolderOpen,
  Clock,
  ExternalLink,
  ArrowLeft,
  Printer,
  Plus,
  Home,
  Users,
  ChevronLeft,
  ChevronRight
} from 'lucide-react';
import { usePatientSummary } from '../hooks/usePatientSummary';
import PatientContextBar from '../PatientContextBar';
import PatientJourneyStepper from '../PatientJourneyStepper';
import PatientAlerts from '../PatientAlerts';
import PatientQuickActions from '../PatientQuickActions';

// Tabs
import OverviewTab from './OverviewTab';
import VisitsTab from './VisitsTab';
import BillingTab from './BillingTab';
import PharmacyTab from './PharmacyTab';
import InvestigationsTab from './InvestigationsTab';
import VitalsTab from './VitalsTab';
import AdmissionsTab from './AdmissionsTab';
import RecordVitalsModal from './RecordVitalsModal';
import {
  ClinicalTab,
  FollowUpsTab,
  DocumentsTab,
  TimelineTab
} from './TabPlaceholders';

interface PatientWorkspaceProps {
  patientId: string;
}

export type WorkspaceTabKey =
  | 'overview'
  | 'visits'
  | 'clinical'
  | 'vitals'
  | 'investigations'
  | 'pharmacy'
  | 'billing'
  | 'admissions'
  | 'followups'
  | 'documents'
  | 'timeline';

export default function PatientWorkspace({ patientId }: PatientWorkspaceProps) {
  const router = useRouter();
  const searchParams = useSearchParams();

  const tabFromQuery = (searchParams?.get('tab') as WorkspaceTabKey) || 'overview';
  const returnUrl = searchParams?.get('returnUrl');
  const [activeTab, setActiveTab] = useState<WorkspaceTabKey>(tabFromQuery);
  const [isRecordVitalsOpen, setIsRecordVitalsOpen] = useState(false);

  const navRef = useRef<HTMLElement>(null);
  const [canScrollLeft, setCanScrollLeft] = useState(false);
  const [canScrollRight, setCanScrollRight] = useState(false);

  const checkScroll = useCallback(() => {
    if (navRef.current) {
      const { scrollLeft, scrollWidth, clientWidth } = navRef.current;
      setCanScrollLeft(scrollLeft > 4);
      setCanScrollRight(scrollLeft + clientWidth < scrollWidth - 4);
    }
  }, []);

  useEffect(() => {
    checkScroll();
    window.addEventListener('resize', checkScroll);
    return () => window.removeEventListener('resize', checkScroll);
  }, [checkScroll]);

  useEffect(() => {
    const activeBtn = navRef.current?.querySelector('[data-active="true"]');
    activeBtn?.scrollIntoView({ behavior: 'smooth', inline: 'nearest', block: 'nearest' });
    checkScroll();
  }, [activeTab, checkScroll]);

  const handleScroll = (direction: 'left' | 'right') => {
    if (navRef.current) {
      const offset = direction === 'left' ? -220 : 220;
      navRef.current.scrollBy({ left: offset, behavior: 'smooth' });
      setTimeout(checkScroll, 250);
    }
  };

  const { summary, loading, error, refresh } = usePatientSummary(patientId);

  // Keep-alive tracker for instant 0ms tab switching
  const [loadedTabs, setLoadedTabs] = useState<Set<WorkspaceTabKey>>(() => new Set(['overview', activeTab]));

  const markTabLoaded = useCallback((tab: WorkspaceTabKey) => {
    setLoadedTabs(prev => {
      if (prev.has(tab)) return prev;
      const next = new Set(prev);
      next.add(tab);
      return next;
    });
  }, []);

  useEffect(() => {
    markTabLoaded(activeTab);
  }, [activeTab, markTabLoaded]);

  // Aggressive parallel prefetch of all tabs in the background into memory
  useEffect(() => {
    if (!patientId) return;

    const encId = encodeURIComponent(patientId);

    // Fire all main tab endpoints in parallel without blocking UI
    Promise.allSettled([
      // 1. Visits
      !hmsStore.has(`patient_visits_${patientId}`) &&
        apiClient.get(`/patients/${encId}/visits?limit=25`).then(res => {
          if (res.data?.success) hmsStore.set(`patient_visits_${patientId}`, res.data.data || [], 180000);
        }),
      // 2. Billing
      !hmsStore.has(`patient_billing_${patientId}`) &&
        apiClient.get(`/patients/${encId}/bills`).then(res => {
          if (res.data?.success) hmsStore.set(`patient_billing_${patientId}`, res.data.data, 180000);
        }),
      // 3. Pharmacy / Medications
      !hmsStore.has(`patient_pharmacy_${patientId}`) &&
        apiClient.get(`/patients/${encId}/prescriptions`).then(res => {
          if (res.data?.success) hmsStore.set(`patient_pharmacy_${patientId}`, res.data.data, 180000);
        }),
      // 4. Investigations
      !hmsStore.has(`patient_investigations_${patientId}`) &&
        apiClient.get(`/patients/${encId}/investigations`).then(res => {
          if (res.data?.success) hmsStore.set(`patient_investigations_${patientId}`, res.data.data || [], 180000);
        }),
      // 5. Vitals
      !hmsStore.has(`patient_vitals_${patientId}`) &&
        apiClient.get(`/patients/${encId}/vitals`).then((res: any) => {
          const payload = res?.data?.success !== undefined ? res.data : res;
          if (payload?.success && Array.isArray(payload.data)) {
            hmsStore.set(`patient_vitals_${patientId}`, payload.data, 180000);
          }
        }),
      // 6. Admissions
      !hmsStore.has(`patient_admissions_${patientId}`) &&
        apiClient.get(`/patients/${encId}/admissions`).then((res: any) => {
          if (res?.data?.success) hmsStore.set(`patient_admissions_${patientId}`, res.data.data || [], 180000);
        })
    ]).catch(() => {});
  }, [patientId]);

  // Capture the caller / entry route so Esc and Back always return to where the user came from
  const entryReferrerRef = useRef<string | null>(null);

  useEffect(() => {
    if (typeof window !== 'undefined' && !entryReferrerRef.current) {
      if (returnUrl) {
        entryReferrerRef.current = returnUrl;
      } else if (document.referrer && document.referrer.startsWith(window.location.origin)) {
        try {
          const refUrl = new URL(document.referrer);
          // Only use referrer if it is from an internal HMS route and not the same patient workspace
          if (!refUrl.pathname.startsWith(`/patients/${patientId}`)) {
            entryReferrerRef.current = `${refUrl.pathname}${refUrl.search}`;
          }
        } catch {
          // ignore parsing error
        }
      }
    }
  }, [returnUrl, patientId]);

  const handleNavigateBack = useCallback(() => {
    if (returnUrl) {
      router.push(returnUrl);
      return;
    }
    if (entryReferrerRef.current) {
      router.push(entryReferrerRef.current);
      return;
    }
    if (typeof window !== 'undefined' && window.history.length > 1) {
      router.back();
      return;
    }
    router.push('/patients');
  }, [returnUrl, router]);

  const getBackLabel = () => {
    const target = returnUrl || entryReferrerRef.current;
    if (!target) return 'Back (Esc)';
    if (target.includes('/op/visits') && !target.includes('/op/visits/')) return 'Back to OP Queue (Esc)';
    if (target.includes('/op/visits/')) return 'Back to Visit (Esc)';
    if (target.includes('/patients') && !target.includes(`/patients/${patientId}`)) return 'Back to Patients (Esc)';
    if (target.includes('/ip/admissions') || target.includes('/ip/')) return 'Back to Inpatient (Esc)';
    if (target.includes('/diagnostics')) return 'Back to Diagnostics (Esc)';
    if (target.includes('/followup')) return 'Back to Follow-ups (Esc)';
    if (target.includes('/cashier')) return 'Back to Cashier (Esc)';
    if (target.includes('/dashboard')) return 'Back to Dashboard (Esc)';
    return 'Back (Esc)';
  };

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement;
      if (['INPUT', 'TEXTAREA', 'SELECT'].includes(target?.tagName)) {
        return;
      }
      if (e.key === 'Escape') {
        if (isRecordVitalsOpen) {
          setIsRecordVitalsOpen(false);
          return;
        }
        handleNavigateBack();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isRecordVitalsOpen, handleNavigateBack]);

  // Sync tab with URL parameter
  useEffect(() => {
    if (tabFromQuery && tabFromQuery !== activeTab) {
      markTabLoaded(tabFromQuery);
      setActiveTab(tabFromQuery);
    }
  }, [tabFromQuery, activeTab, markTabLoaded]);

  const handleTabChange = useCallback((tab: WorkspaceTabKey) => {
    markTabLoaded(tab);
    setActiveTab(tab);
    if (typeof window !== 'undefined') {
      const url = new URL(window.location.href);
      url.searchParams.set('tab', tab);
      window.history.replaceState(null, '', url.toString());
    }
  }, [markTabLoaded]);

  const tabsConfig: Array<{
    key: WorkspaceTabKey;
    label: string;
    icon: any;
    badge?: string | number | null;
    badgeColor?: string;
  }> = [
    { key: 'overview', label: 'Overview', icon: User },
    {
      key: 'visits',
      label: 'OP Visits',
      icon: Stethoscope,
      badge: summary?.counts?.visits || null,
      badgeColor: 'bg-primary-100 text-primary-800'
    },
    { key: 'vitals', label: 'Vitals', icon: HeartPulse },
    {
      key: 'pharmacy',
      label: 'Medications',
      icon: Pill,
      badge: summary?.counts?.prescriptions || null,
      badgeColor: 'bg-blue-100 text-blue-800'
    },
    {
      key: 'investigations',
      label: 'Investigations',
      icon: FlaskConical,
      badge: summary?.counts?.diagnosticOrders || null,
      badgeColor: 'bg-purple-100 text-purple-800'
    },
    {
      key: 'billing',
      label: 'Billing',
      icon: CreditCard,
      badge: summary?.pending?.outstandingAmount ? `₹${summary.pending.outstandingAmount.toLocaleString()}` : null,
      badgeColor: 'bg-amber-100 text-amber-900 font-bold'
    },
    { key: 'clinical', label: 'Clinical Notes', icon: Activity },
    {
      key: 'admissions',
      label: 'IP Admissions',
      icon: Bed,
      badge: summary?.counts?.admissions || null,
      badgeColor: 'bg-indigo-100 text-indigo-800'
    },
    { key: 'followups', label: 'Follow-ups', icon: CalendarClock },
    { key: 'documents', label: 'Documents', icon: FolderOpen },
    { key: 'timeline', label: 'Timeline', icon: Clock }
  ];

  // Keep the side panel persistent across tabs so the workspace width and grid layout never shift or shake
  const showSidePanel = true;

  if (loading && !summary) {
    return (
      <div className="w-full flex-1 bg-slate-100/60 pb-12 flex flex-col animate-pulse">
        {/* 0. Top Bar Skeleton */}
        <div className="bg-slate-800 px-4 sm:px-6 py-2.5 border-b border-slate-700 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="w-28 h-6 bg-slate-700 rounded" />
            <div className="w-36 h-6 bg-slate-700/60 rounded" />
          </div>
          <div className="w-32 h-6 bg-slate-700 rounded" />
        </div>

        {/* 1. Patient Context Bar Skeleton */}
        <div className="bg-white border-b border-slate-200 px-4 sm:px-6 py-3 shadow-xs">
          <div className="w-full max-w-[1550px] mx-auto flex items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <div className="w-12 h-12 rounded-full bg-slate-200 shrink-0" />
              <div className="space-y-1.5">
                <div className="w-52 h-5 bg-slate-200 rounded" />
                <div className="flex items-center gap-2">
                  <div className="w-20 h-4 bg-slate-100 rounded" />
                  <div className="w-16 h-4 bg-slate-100 rounded" />
                  <div className="w-28 h-4 bg-slate-100 rounded" />
                </div>
              </div>
            </div>
            <div className="hidden md:flex items-center gap-3">
              <div className="w-24 h-8 bg-slate-100 rounded-lg" />
              <div className="w-24 h-8 bg-slate-100 rounded-lg" />
              <div className="w-28 h-8 bg-slate-100 rounded-lg" />
            </div>
          </div>
        </div>

        {/* 2. Quick Actions Bar Skeleton */}
        <div className="bg-white/80 border-b border-slate-200 px-4 sm:px-6 py-2">
          <div className="w-full max-w-[1550px] mx-auto flex items-center gap-2">
            <div className="w-24 h-7 bg-slate-100 rounded" />
            <div className="w-28 h-7 bg-slate-100 rounded" />
            <div className="w-28 h-7 bg-slate-100 rounded" />
            <div className="w-28 h-7 bg-slate-100 rounded" />
          </div>
        </div>

        {/* 3. Navigation Tabs Skeleton */}
        <div className="bg-white border-b border-slate-200 px-4 sm:px-6 py-2">
          <div className="w-full max-w-[1550px] mx-auto flex items-center gap-2 overflow-hidden">
            <div className="w-24 h-8 bg-blue-100 rounded-lg" />
            <div className="w-24 h-8 bg-slate-100 rounded-lg" />
            <div className="w-20 h-8 bg-slate-100 rounded-lg" />
            <div className="w-24 h-8 bg-slate-100 rounded-lg" />
            <div className="w-28 h-8 bg-slate-100 rounded-lg" />
            <div className="w-20 h-8 bg-slate-100 rounded-lg" />
          </div>
        </div>

        {/* 4. Tab Body Skeleton */}
        <div className="w-full max-w-[1550px] mx-auto p-4 sm:p-6">
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <div className="lg:col-span-2 space-y-4">
              <div className="h-44 bg-white rounded-xl border border-slate-200/80 p-4 space-y-3">
                <div className="w-40 h-4 bg-slate-200 rounded" />
                <div className="w-full h-8 bg-slate-100 rounded" />
                <div className="w-3/4 h-8 bg-slate-100 rounded" />
              </div>
              <div className="h-64 bg-white rounded-xl border border-slate-200/80 p-4 space-y-3">
                <div className="w-48 h-4 bg-slate-200 rounded" />
                <div className="w-full h-10 bg-slate-100 rounded" />
                <div className="w-full h-10 bg-slate-100 rounded" />
                <div className="w-full h-10 bg-slate-100 rounded" />
              </div>
            </div>
            <div className="space-y-4">
              <div className="h-40 bg-white rounded-xl border border-slate-200/80 p-4 space-y-2">
                <div className="w-32 h-4 bg-slate-200 rounded" />
                <div className="w-full h-16 bg-slate-100 rounded" />
              </div>
              <div className="h-56 bg-white rounded-xl border border-slate-200/80 p-4 space-y-2">
                <div className="w-36 h-4 bg-slate-200 rounded" />
                <div className="w-full h-12 bg-slate-100 rounded" />
                <div className="w-full h-12 bg-slate-100 rounded" />
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (error || !summary) {
    return (
      <div className="p-8 max-w-2xl mx-auto mt-12 bg-rose-50 border border-rose-200 rounded-lg text-center space-y-3 shadow-xs">
        <h2 className="text-sm font-bold text-rose-900">Patient Workspace Unavailable</h2>
        <p className="text-xs text-rose-700">{error || 'Patient record could not be found.'}</p>
        <div className="flex items-center justify-center gap-2 pt-2">
          <button
            type="button"
            onClick={() => refresh(true)}
            className="px-3.5 py-1.5 bg-rose-600 hover:bg-rose-700 text-white rounded text-xs font-semibold cursor-pointer shadow-xs"
          >
            Retry Loading
          </button>
          <button
            type="button"
            onClick={() => router.push('/patients')}
            className="px-3.5 py-1.5 bg-white hover:bg-slate-100 text-slate-700 border border-slate-300 rounded text-xs font-semibold cursor-pointer shadow-xs"
          >
            Return to Patients List
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-100/60 pb-12 flex flex-col">
      {/* 0. Top Navigation Breadcrumb Bar - Always visible */}
      <div className="bg-slate-800 text-white px-4 sm:px-6 py-2 border-b border-slate-700 flex items-center justify-between flex-wrap gap-2">
        <div className="flex items-center gap-2 flex-wrap">
          <button
            type="button"
            onClick={handleNavigateBack}
            className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-bold text-white bg-slate-700 hover:bg-slate-600 rounded transition-colors cursor-pointer"
            title="Return to previous desk or caller page (Esc)"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>{getBackLabel()}</span>
          </button>

          <button
            type="button"
            onClick={() => router.push('/patients')}
            className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-bold text-slate-200 hover:text-white bg-slate-700/60 hover:bg-slate-700 rounded transition-colors cursor-pointer"
            title="Return to Patient Records Directory"
          >
            <Users className="w-3.5 h-3.5" />
            <span>Patients Directory</span>
          </button>

          <button
            type="button"
            onClick={() => router.push('/dashboard')}
            className="inline-flex items-center gap-1 px-2 py-1 text-xs font-bold text-slate-300 hover:text-white hover:bg-slate-700 rounded transition-colors cursor-pointer"
            title="Return to Main Dashboard"
          >
            <Home className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Dashboard</span>
          </button>
        </div>

        <div className="flex items-center gap-2 text-xs text-slate-300">
          <span className="text-[11px] font-mono text-slate-400">Patient UHID:</span>
          <span className="font-mono font-bold text-blue-300 bg-slate-900/60 px-2 py-0.5 rounded border border-slate-700">
            {summary.patient.patientId}
          </span>
        </div>
      </div>

      {/* 1. Slim Sticky Context Bar */}
      <PatientContextBar patientId={patientId} variant="full" showWorkspaceButton={false} />

      {/* 2. Nurse & Clinician Immediate Quick Action Bar */}
      <div className="bg-white border-b border-slate-200 px-4 sm:px-6 py-2 shadow-2xs">
        <div className="w-full max-w-[1550px] mx-auto flex items-center justify-between gap-3 flex-wrap">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 mr-1 flex items-center gap-1">
              ⚡ Quick Actions:
            </span>

            {/* Record Vitals button */}
            <button
              type="button"
              onClick={() => setIsRecordVitalsOpen(true)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-300 rounded text-xs font-bold transition-all shadow-2xs cursor-pointer"
              title="Record new Blood Pressure, Pulse, SpO2, Temp, Weight"
            >
              <HeartPulse className="w-3.5 h-3.5 text-rose-600" />
              <span>Record Vitals</span>
            </button>

            {/* Doctor Consultation button */}
            {summary.today?.visitId && (
              <button
                type="button"
                onClick={() => router.push(`/op/visits/${summary.today?.visitId}?returnUrl=${encodeURIComponent(`/patients/${patientId}?tab=${activeTab}`)}`)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-blue-50 hover:bg-blue-100 text-blue-700 border border-blue-300 rounded text-xs font-bold transition-all shadow-2xs cursor-pointer"
                title="Open Outpatient Consultation Sheet"
              >
                <Stethoscope className="w-3.5 h-3.5 text-blue-600" />
                <span>Doctor Consultation</span>
              </button>
            )}

            {/* Medications tab shortcut */}
            <button
              type="button"
              onClick={() => handleTabChange('pharmacy')}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-indigo-50 hover:bg-indigo-100 text-indigo-700 border border-indigo-300 rounded text-xs font-bold transition-all shadow-2xs cursor-pointer"
              title="View prescribed medications and dosages"
            >
              <Pill className="w-3.5 h-3.5 text-indigo-600" />
              <span>Medications ({summary.counts?.prescriptions || 0})</span>
            </button>

            {/* Lab tests tab shortcut */}
            <button
              type="button"
              onClick={() => handleTabChange('investigations')}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-purple-50 hover:bg-purple-100 text-purple-700 border border-purple-300 rounded text-xs font-bold transition-all shadow-2xs cursor-pointer"
              title="View lab orders and test results"
            >
              <FlaskConical className="w-3.5 h-3.5 text-purple-600" />
              <span>Lab Tests ({summary.counts?.diagnosticOrders || 0})</span>
            </button>

            {/* Billing shortcut */}
            <button
              type="button"
              onClick={() => handleTabChange('billing')}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-300 rounded text-xs font-bold transition-all shadow-2xs cursor-pointer"
              title="Check bills, cashier payments, and receipts"
            >
              <CreditCard className="w-3.5 h-3.5 text-amber-600" />
              <span>Billing {summary.pending.outstandingAmount > 0 ? `(₹${summary.pending.outstandingAmount} due)` : '(Paid)'}</span>
            </button>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 border border-slate-300 rounded text-xs font-bold transition-all shadow-2xs cursor-pointer"
              title="Print Patient 360 Summary / OP Sheet"
            >
              <Printer className="w-3.5 h-3.5 text-slate-600" />
              <span className="hidden sm:inline">Print OP Summary</span>
            </button>
          </div>
        </div>
      </div>

      {/* 3. Top Journey Stepper (Only when patient has a visit today) */}
      {summary.today && (
        <div className="max-w-7xl w-full mx-auto px-4 sm:px-6 pt-3 pb-2">
          <PatientJourneyStepper
            currentStation={summary.today?.currentStation}
            visitStatus={summary.today?.status}
            visitId={summary.today?.visitId}
            patientId={patientId}
            onStationSelect={(st) => {
              if (st.key === 'CONSULTATION' && summary.today?.visitId) {
                router.push(`/op/visits/${summary.today.visitId}?returnUrl=${encodeURIComponent(`/patients/${patientId}?tab=${activeTab}`)}`);
              } else if (st.key === 'BILLING') {
                handleTabChange('billing');
              } else if (st.key === 'INVESTIGATION') {
                handleTabChange('investigations');
              } else if (st.key === 'REGISTRATION') {
                handleTabChange('visits');
              } else if (st.key === 'REFRACTION') {
                handleTabChange('clinical');
              } else {
                handleTabChange('overview');
              }
            }}
          />
        </div>
      )}

      {/* 4. Tab Bar (Underline style with counts / badges & smooth responsive scroll) */}
      <div className="sticky top-0 z-20 bg-white border-b border-slate-200 shadow-2xs">
        <div className="w-full max-w-[1550px] mx-auto px-2 sm:px-4 relative flex items-center">
          {canScrollLeft && (
            <button
              type="button"
              onClick={() => handleScroll('left')}
              className="absolute left-1 z-30 p-1 rounded-full bg-white/95 border border-slate-300 shadow-md text-slate-700 hover:text-primary-700 hover:bg-slate-50 transition cursor-pointer"
              title="Scroll tabs left"
            >
              <ChevronLeft size={16} />
            </button>
          )}

          <nav
            ref={navRef}
            onScroll={checkScroll}
            className="flex items-center gap-0.5 sm:gap-1.5 overflow-x-auto scrollbar-none py-1 w-full scroll-smooth"
            aria-label="Tabs"
          >
            {tabsConfig.map((tab) => {
              const Icon = tab.icon;
              const isActive = activeTab === tab.key;

              return (
                <button
                  key={tab.key}
                  data-active={isActive ? 'true' : 'false'}
                  type="button"
                  onClick={() => handleTabChange(tab.key)}
                  onMouseEnter={() => markTabLoaded(tab.key)}
                  className={`inline-flex items-center gap-1.5 py-2 px-2.5 text-xs font-semibold whitespace-nowrap border-b-2 transition-colors cursor-pointer select-none ${
                    isActive
                      ? 'border-primary-600 text-primary-700 bg-primary-50/70 rounded-t'
                      : 'border-transparent text-slate-500 hover:text-slate-800 hover:border-slate-300 hover:bg-slate-50/70 rounded-t'
                  }`}
                >
                  <Icon className={`w-3.5 h-3.5 shrink-0 ${isActive ? 'text-primary-600' : 'text-slate-400'}`} />
                  <span>{tab.label}</span>
                  {tab.badge !== null && tab.badge !== undefined && tab.badge !== 0 && (
                    <span className={`text-[10px] px-1.5 py-0.2 rounded-full font-mono ${tab.badgeColor || 'bg-slate-100 text-slate-700'}`}>
                      {tab.badge}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>

          {canScrollRight && (
            <button
              type="button"
              onClick={() => handleScroll('right')}
              className="absolute right-1 z-30 p-1 rounded-full bg-white/95 border border-slate-300 shadow-md text-slate-700 hover:text-primary-700 hover:bg-slate-50 transition cursor-pointer"
              title="Scroll tabs right"
            >
              <ChevronRight size={16} />
            </button>
          )}
        </div>
      </div>

      {/* 5. Main Body: Active Tab + Sticky Side Panel */}
      <main className="w-full max-w-[1550px] mx-auto px-4 sm:px-6 pt-4 flex-1">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
          {/* Main Tab Content with 0ms Keep-Alive */}
          <div className="lg:col-span-8 min-h-[550px]">
            <div style={{ display: activeTab === 'overview' ? 'block' : 'none' }}>
              <OverviewTab summary={summary} onSwitchTab={(tab) => handleTabChange(tab as any)} />
            </div>

            <div style={{ display: activeTab === 'visits' ? 'block' : 'none' }}>
              {loadedTabs.has('visits') && <VisitsTab patientId={patientId} />}
            </div>

            <div style={{ display: activeTab === 'vitals' ? 'block' : 'none' }}>
              {loadedTabs.has('vitals') && (
                <VitalsTab
                  patientId={patientId}
                  summary={summary}
                  onRefreshSummary={() => refresh(true)}
                />
              )}
            </div>

            <div style={{ display: activeTab === 'pharmacy' ? 'block' : 'none' }}>
              {loadedTabs.has('pharmacy') && (
                <PharmacyTab patientId={patientId} activeVisitId={summary.today?.visitId} />
              )}
            </div>

            <div style={{ display: activeTab === 'investigations' ? 'block' : 'none' }}>
              {loadedTabs.has('investigations') && (
                <InvestigationsTab
                  patientId={patientId}
                  activeVisitId={summary.today?.visitId}
                  activeAdmissionId={summary.activeAdmission?.admissionId}
                />
              )}
            </div>

            <div style={{ display: activeTab === 'billing' ? 'block' : 'none' }}>
              {loadedTabs.has('billing') && <BillingTab patientId={patientId} />}
            </div>

            <div style={{ display: activeTab === 'clinical' ? 'block' : 'none' }}>
              {loadedTabs.has('clinical') && <ClinicalTab patientId={patientId} summary={summary} />}
            </div>

            <div style={{ display: activeTab === 'admissions' ? 'block' : 'none' }}>
              {loadedTabs.has('admissions') && <AdmissionsTab patientId={patientId} summary={summary} />}
            </div>

            <div style={{ display: activeTab === 'followups' ? 'block' : 'none' }}>
              {loadedTabs.has('followups') && <FollowUpsTab patientId={patientId} summary={summary} />}
            </div>

            <div style={{ display: activeTab === 'documents' ? 'block' : 'none' }}>
              {loadedTabs.has('documents') && <DocumentsTab />}
            </div>

            <div style={{ display: activeTab === 'timeline' ? 'block' : 'none' }}>
              {loadedTabs.has('timeline') && <TimelineTab patientId={patientId} summary={summary} />}
            </div>
          </div>

          {/* Sticky Side Panel (Alerts, Pending, Next Actions) */}
          {showSidePanel && (
            <aside className="lg:col-span-4 space-y-3.5 sticky top-[60px]" aria-label="Patient side panel">
              {/* Quick Actions Card */}
              <div className="bg-white border border-slate-200 rounded-lg p-3.5 shadow-2xs space-y-2.5">
                <div className="text-xs font-bold uppercase tracking-wider text-slate-600">
                  Next Actions
                </div>
                <PatientQuickActions
                  summary={summary}
                  variant="buttons"
                  className="flex-col !items-stretch"
                />
              </div>

              {/* Side Alerts Block */}
              <PatientAlerts alerts={summary.alerts} variant="compact" className="bg-white p-3 rounded-lg border border-slate-200 shadow-2xs" />

              {/* Financial & Pending Snapshot */}
              <div className="bg-white border border-slate-200 rounded-lg p-3.5 shadow-2xs space-y-2 text-xs">
                <div className="flex items-center justify-between border-b border-slate-100 pb-1.5">
                  <span className="font-bold text-slate-700 uppercase tracking-wider text-[10px]">
                    Financial Due
                  </span>
                  <span className={`font-bold ${
                    summary.pending.outstandingAmount > 0 ? 'text-amber-800' : 'text-emerald-700'
                  }`}>
                    ₹{summary.pending.outstandingAmount.toLocaleString()}
                  </span>
                </div>

                {summary.pending.followUpDue && (
                  <div className="text-[11px] text-sky-800 bg-sky-50 p-2 rounded border border-sky-200">
                    <strong>Follow-up: </strong>
                    {new Date(summary.pending.followUpDue.scheduledDate).toLocaleDateString()}
                  </div>
                )}
              </div>
            </aside>
          )}
        </div>
      </main>

      {/* Global Record Vitals Modal */}
      <RecordVitalsModal
        isOpen={isRecordVitalsOpen}
        onClose={() => setIsRecordVitalsOpen(false)}
        patientId={patientId}
        patientName={summary.patient.name}
        activeVisitId={summary.today?.visitId}
        activeAdmissionId={summary.activeAdmission?.admissionId}
        initialVitals={summary.lastVitals}
        onSuccess={() => refresh(true)}
      />
    </div>
  );
}
