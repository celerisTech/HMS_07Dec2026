'use client';

import { useState, useEffect, useMemo, useRef, Suspense } from 'react';
import dynamic from 'next/dynamic';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { format } from 'date-fns';
import {
  Search, Eye, Printer, Edit, Trash2, Plus, X, RefreshCw,
  ChevronDown, Check, MoreHorizontal, ArrowUpDown, ChevronLeft, ChevronRight,
  UserCheck, CreditCard, Stethoscope, FileText, Pencil, Clock
} from 'lucide-react';
import { formatDate } from '@/lib/utils/format';
import { toast } from 'sonner';
const TokenSlip = dynamic(() => import('@/app/components/op/TokenSlip'), { ssr: false });
const OPBillReceiptModal = dynamic(() => import('@/app/components/op/OPBillReceiptModal'), { ssr: false });
const NurseTriageModal = dynamic(() => import('@/app/components/op/NurseTriageModal'), { ssr: false });
import { HeartPulse } from 'lucide-react';
const OPCaseSheetPrintModal = dynamic(() => import('@/app/components/op/OPCaseSheetPrintModal'), { ssr: false });
import type { OPCaseSheetData } from '@/lib/reports/op-case-sheet-generator';
const OverallBillModal = dynamic(() => import('@/app/components/op/OverallBillModal'), { ssr: false });
const InvestigationBillingScreen = dynamic(() => import('@/app/components/billing/InvestigationBillingScreen'), { ssr: false });
import { computeOverallBill } from '@/lib/utils/overall-bill';
import StandardHeader from '@/app/components/StandardHeader';
import ConfirmDialog from '@/app/components/ConfirmDialog';
const PatientQuickView = dynamic(() => import('@/app/components/patient-hub/PatientQuickView'), { ssr: false });
import { opVisitService } from '@/lib/services/op-visit.service';
import { hmsStore } from '@/lib/services/store.service';
import { authService } from '@/lib/services/auth.service';
import { canPerformNurseTriage, canAccessOPRegistration, canAccessDoctorCaseSheet, canEditDoctorCaseSheet, hasModulePermission } from '@/lib/permissions';

interface DetailedStatus {
  label: string;
  sublabel?: string;
  badgeClass: string;
  dotClass: string;
}

/**
 * Returns exact live journey stage (In Lab Test, In Pharmacy, At Billing, With Doctor, etc.)
 * so users can see at a glance where the patient is without opening the visit.
 */
function getDetailedVisitStatus(visit: any): DetailedStatus {
  if (visit.status === 'COMPLETED') {
    return {
      label: 'Completed',
      sublabel: 'Consultation Done',
      badgeClass: 'bg-emerald-50 text-emerald-800 border-emerald-300',
      dotClass: 'bg-emerald-500',
    };
  }

  if (visit.status === 'CANCELLED') {
    return {
      label: 'Cancelled',
      badgeClass: 'bg-rose-50 text-rose-800 border-rose-300',
      dotClass: 'bg-rose-500',
    };
  }

  // 1. Billing / Cashier check
  if (visit.currentStation === 'BILLING') {
    return {
      label: 'At Billing',
      sublabel: 'Payment Pending',
      badgeClass: 'bg-amber-50 text-amber-800 border-amber-300',
      dotClass: 'bg-amber-500 animate-pulse',
    };
  }

  // 2. Diagnostics / Lab Check
  const allDiagnosticItems = visit.diagnosticOrders?.flatMap((o: any) => o.items || []) || [];
  const pendingLabItems = allDiagnosticItems.filter((i: any) => i.status === 'PENDING' || i.status === 'IN_PROGRESS');
  const completedLabItems = allDiagnosticItems.filter((i: any) => i.status === 'COMPLETED');

  if (visit.currentStation === 'INVESTIGATION' || pendingLabItems.length > 0) {
    const testNames = pendingLabItems
      .map((i: any) => (i.bodyPart && i.bodyPart !== 'N/A' ? i.bodyPart : i.scanType))
      .filter(Boolean)
      .slice(0, 2)
      .join(', ');

    return {
      label: 'In Lab Test',
      sublabel: testNames ? `${testNames}${pendingLabItems.length > 2 ? ` +${pendingLabItems.length - 2}` : ''}` : `${pendingLabItems.length} test pending`,
      badgeClass: 'bg-purple-50 text-purple-800 border-purple-300',
      dotClass: 'bg-purple-500 animate-pulse',
    };
  }

  // If lab tests were ordered and ALL are completed, but visit is still active
  if (allDiagnosticItems.length > 0 && completedLabItems.length === allDiagnosticItems.length && (!visit.prescriptions || visit.prescriptions.length === 0)) {
    return {
      label: 'Lab Done',
      sublabel: 'Ready for Review',
      badgeClass: 'bg-indigo-50 text-indigo-800 border-indigo-300',
      dotClass: 'bg-indigo-500',
    };
  }

  // 3. Pharmacy check
  const activePrescriptions = visit.prescriptions?.filter((p: any) => p.status === 'ACTIVE' || p.sentAt || (p.items && p.items.length > 0)) || [];
  if (visit.currentStation === 'PHARMACY' || (activePrescriptions.length > 0 && visit.status !== 'COMPLETED')) {
    const medCount = activePrescriptions.reduce((acc: number, p: any) => acc + (p.items?.length || 0), 0);
    return {
      label: 'In Pharmacy',
      sublabel: medCount > 0 ? `${medCount} meds dispensing` : 'Dispensing Meds',
      badgeClass: 'bg-teal-50 text-teal-800 border-teal-300',
      dotClass: 'bg-teal-500 animate-pulse',
    };
  }

  // 4. Consultation / With Doctor
  if (visit.currentStation === 'CONSULTATION' || visit.status === 'IN_PROGRESS') {
    return {
      label: 'With Doctor',
      sublabel: visit.doctor ? `Dr. ${visit.doctor.firstName || ''}`.trim() : 'In Consultation',
      badgeClass: 'bg-blue-50 text-blue-800 border-blue-300',
      dotClass: 'bg-blue-500 animate-pulse',
    };
  }

  // 5. Waiting / Registration
  if (visit.status === 'REGISTERED' || visit.currentStation === 'REGISTRATION' || visit.currentStation === 'TRIAGE') {
    return {
      label: 'Waiting',
      sublabel: 'Doctor Queue',
      badgeClass: 'bg-slate-100 text-slate-700 border-slate-300',
      dotClass: 'bg-slate-400',
    };
  }

  return {
    label: visit.status?.replace('_', ' ') || 'Waiting',
    badgeClass: 'bg-slate-100 text-slate-700 border-slate-300',
    dotClass: 'bg-slate-400',
  };
}

function OPVisitsPageContent() {
  const router = useRouter();
  const searchParams = useSearchParams();

  const [visits, setVisits] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [filters, setFilters] = useState(() => {
    const today = format(new Date(), 'yyyy-MM-dd');
    return {
      date: today,
      startDate: '',
      endDate: '',
      doctorId: '',
      status: '',
      station: '',
      search: '',
    };
  });

  // Date Filter Mode: SINGLE, RANGE, ALL
  const [dateFilterMode, setDateFilterMode] = useState<'SINGLE' | 'RANGE' | 'ALL'>('SINGLE');

  const handleDateModeChange = (mode: string) => {
    setDateFilterMode(mode as any);
    const todayStr = format(new Date(), 'yyyy-MM-dd');
    if (mode === 'ALL') {
      setFilters(prev => ({ ...prev, date: '', startDate: '', endDate: '' }));
    } else if (mode === 'SINGLE') {
      setFilters(prev => ({ ...prev, date: prev.date || todayStr, startDate: '', endDate: '' }));
    } else if (mode === 'RANGE') {
      let baseDate = new Date();
      if (filters.date) {
        const parsed = new Date(filters.date);
        if (!isNaN(parsed.getTime())) baseDate = parsed;
      }
      const past = new Date(baseDate);
      past.setDate(past.getDate() - 7);
      setFilters(prev => ({
        ...prev,
        date: '',
        startDate: prev.startDate || format(past, 'yyyy-MM-dd'),
        endDate: prev.endDate || format(baseDate, 'yyyy-MM-dd'),
      }));
    }
  };

  // Table pagination
  const [pageSize, setPageSize] = useState<number>(25);
  const [currentPage, setCurrentPage] = useState<number>(1);

  // Visit edit, print, and overall bill states
  const [triageVisit, setTriageVisit] = useState<any | null>(null);
  const [opWorkflowMode, setOpWorkflowMode] = useState<'INTEGRATED' | 'RECEPTIONIST_NURSE'>('INTEGRATED');
  const [editingVisit, setEditingVisit] = useState<any | null>(null);
  const [updatingVisit, setUpdatingVisit] = useState(false);
  const [printingVisit, setPrintingVisit] = useState<any | null>(null);
  const [printingOpBillVisit, setPrintingOpBillVisit] = useState<any | null>(null);
  const [printingCaseSheetVisit, setPrintingCaseSheetVisit] = useState<any | null>(null);
  const [viewingBillVisit, setViewingBillVisit] = useState<any | null>(null);
  const [investigationBillingVisit, setInvestigationBillingVisit] = useState<any | null>(null);
  const [doctors, setDoctors] = useState<any[]>([]);

  // Inline field edit state: { visitId, field, value, top, left }
  const [inlineEdit, setInlineEdit] = useState<{ visitId: string; field: string; value: string; top: number; left: number } | null>(null);

  // Action Menu dropdown state
  const [activeActionMenuId, setActiveActionMenuId] = useState<string | null>(null);
  const [actionMenuPos, setActionMenuPos] = useState<{ top?: number; bottom?: number; left: number } | null>(null);

  // Delete confirm state
  const [visitToDelete, setVisitToDelete] = useState<any | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  // Patient QuickView drawer state
  const [quickViewPatientId, setQuickViewPatientId] = useState<string | null>(null);

  // Notification state
  const [notification, setNotification] = useState<string | null>(null);

  const [isMounted, setIsMounted] = useState(false);
  const [currentUser, setCurrentUser] = useState<any | null>(null);

  useEffect(() => {
    setIsMounted(true);
    const user = authService.getCurrentUser();
    if (user) {
      setCurrentUser(user);
    }
    fetch('/api/auth/me')
      .then(res => res.json())
      .then(res => {
        if (res.success && res.user) {
          setCurrentUser(res.user);
          try {
            localStorage.setItem('hms_user', JSON.stringify(res.user));
          } catch {}
        }
      })
      .catch(() => {});
  }, []);

  const userPriv = (currentUser?.privilege || currentUser?.role || '').toUpperCase();
  const isAdmin = userPriv === 'ADMIN' || String(currentUser?.role || '').toUpperCase() === 'ADMIN';
  const isReceptionist = userPriv === 'FRONT_DESK' || userPriv === 'RECEPTIONIST';
  const isNurse = userPriv === 'NURSE' || String(currentUser?.role || '').toUpperCase() === 'NURSE';
  const canShowInlineEditPencil = !isNurse && !isReceptionist;
  const isDoctor = !isAdmin && (userPriv === 'DOCTOR' || userPriv === 'CONSULTANT' || String(currentUser?.role || '').toUpperCase() === 'DOCTOR');
  const loggedInDoctorId = currentUser?.doctorInfo?.id || currentUser?.employeeId || '';
  const hasInitializedDoctorFilterRef = useRef(false);

  useEffect(() => {
    if (!hasInitializedDoctorFilterRef.current && isDoctor && loggedInDoctorId) {
      hasInitializedDoctorFilterRef.current = true;
      setFilters(prev => (prev.doctorId ? prev : { ...prev, doctorId: loggedInDoctorId }));
    }
  }, [isDoctor, loggedInDoctorId]);
  const canViewAppointmentsTab = !isDoctor && (isAdmin || isReceptionist || (currentUser ? hasModulePermission(currentUser, 'appointments', 'view') : false));
  const canManageOP = isAdmin || isReceptionist || (currentUser ? hasModulePermission(currentUser, 'op_management', 'view') : false);
  const isNurseOrClinical = !isReceptionist && canPerformNurseTriage(currentUser, userPriv);
  const canRegisterOP = canAccessOPRegistration(currentUser);
  const canInvestigationBilling = isAdmin || (currentUser ? hasModulePermission(currentUser, 'investigation_billing', 'view') : false);
  const canAccessCaseSheet = !isReceptionist && canAccessDoctorCaseSheet(currentUser, userPriv);
  const canEditCaseSheet = !isReceptionist && canEditDoctorCaseSheet(currentUser, userPriv);

  useEffect(() => {
    if (isMounted && currentUser && !canManageOP) {
      if (canRegisterOP) {
        router.replace('/op/register');
      }
    }
  }, [currentUser, canManageOP, canRegisterOP, router]);

  useEffect(() => {
    fetchDoctors();
  }, []);
  useEffect(() => {
    fetch('/api/admin/hospital-settings')
      .then(res => res.json())
      .then(res => {
        if (res.success && res.data?.op_workflow_mode) {
          setOpWorkflowMode(res.data.op_workflow_mode.mode || 'INTEGRATED');
        }
      })
      .catch(err => console.error('Error fetching op workflow settings:', err));
  }, []);


  useEffect(() => {
    const stationParam = searchParams.get('station');
    if (stationParam) {
      setFilters(prev => ({ ...prev, station: stationParam }));
    }
  }, [searchParams]);

  // ESC key: close modals or navigate back
  useEffect(() => {
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      e.stopImmediatePropagation();
      if (inlineEdit) {
        setInlineEdit(null);
      } else if (activeActionMenuId) {
        setActiveActionMenuId(null);
        setActionMenuPos(null);
      } else if (quickViewPatientId) {
        setQuickViewPatientId(null);
      } else if (triageVisit) {
        setTriageVisit(null);
      } else if (editingVisit) {
        setEditingVisit(null);
      } else if (visitToDelete) {
        setVisitToDelete(null);
      } else if (printingOpBillVisit) {
        setPrintingOpBillVisit(null);
      } else if (printingVisit) {
        setPrintingVisit(null);
      } else if (viewingBillVisit) {
        setViewingBillVisit(null);
      } else {
        const ret = searchParams.get('returnUrl');
        if (ret) {
          router.push(ret);
        }
      }
    };
    window.addEventListener('keydown', handleEsc, true);
    return () => window.removeEventListener('keydown', handleEsc, true);
  }, [inlineEdit, activeActionMenuId, quickViewPatientId, triageVisit, editingVisit, visitToDelete, printingOpBillVisit, printingVisit, viewingBillVisit, searchParams, router]);

  // Click outside to close action menu and inline edit
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      const target = e.target as HTMLElement;
      if (!target.closest('.action-menu-container')) {
        setActiveActionMenuId(null);
        setActionMenuPos(null);
      }
      if (!target.closest('.inline-edit-popover') && !target.closest('.inline-edit-trigger')) {
        setInlineEdit(null);
      }
    };
    document.addEventListener('click', handleClickOutside);
    return () => document.removeEventListener('click', handleClickOutside);
  }, []);

  const highlightId = searchParams.get('highlight');

  // Auto-scroll to highlighted visit
  useEffect(() => {
    if (highlightId && visits.length > 0) {
      const timer = setTimeout(() => {
        const element = document.getElementById(`visit-${highlightId}`);
        if (element) {
          element.scrollIntoView({ behavior: 'smooth', block: 'center' });
        }
      }, 600);
      return () => clearTimeout(timer);
    }
  }, [highlightId, visits]);

  const [debouncedSearch, setDebouncedSearch] = useState<string>(filters.search || '');

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(filters.search);
    }, filters.search === '' ? 0 : 300);
    return () => clearTimeout(timer);
  }, [filters.search]);

  useEffect(() => {
    const controller = new AbortController();
    const effectiveFilters = { ...filters, search: debouncedSearch };
    const cacheKey = `opVisits_${JSON.stringify({ ...effectiveFilters, dateFilterMode, pageSize, currentPage })}`;
    const cachedVisits = hmsStore.get<any[]>(cacheKey);
    if (cachedVisits) {
      setVisits(cachedVisits);
      setLoading(false);
    }
    fetchVisits(debouncedSearch, controller.signal, false);
    return () => controller.abort();
  }, [filters.date, filters.startDate, filters.endDate, filters.doctorId, filters.status, filters.station, debouncedSearch, dateFilterMode, pageSize, currentPage]);

  // Live auto-sync every 5s & on tab focus/visibility so cross-device entries (Desktop <-> Vercel) appear without manual refresh
  useEffect(() => {
    const pollController = new AbortController();
    const syncFresh = () => {
      if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return;
      fetchVisits(debouncedSearch, pollController.signal, true, true);
    };
    const interval = setInterval(syncFresh, 5000);
    const handleVisibility = () => {
      if (document.visibilityState === 'visible') syncFresh();
    };
    document.addEventListener('visibilitychange', handleVisibility);
    window.addEventListener('focus', syncFresh);
    return () => {
      pollController.abort();
      clearInterval(interval);
      document.removeEventListener('visibilitychange', handleVisibility);
      window.removeEventListener('focus', syncFresh);
    };
  }, [filters.date, filters.startDate, filters.endDate, filters.doctorId, filters.status, filters.station, debouncedSearch, dateFilterMode, pageSize, currentPage]);

  const fetchVisits = async (searchQuery = filters.search, signal?: AbortSignal, forceFresh = false, silent = false) => {
    const effectiveFilters = { ...filters, search: searchQuery };
    const cacheKey = `opVisits_${JSON.stringify({ ...effectiveFilters, dateFilterMode, pageSize, currentPage })}`;
    const hasCache = !forceFresh && !!hmsStore.get(cacheKey);

    if (!hasCache && !silent) setLoading(true);

    try {
      const params: any = {
        search: searchQuery?.trim() || undefined,
        status: filters.status || undefined,
        station: filters.station || undefined,
        doctorId: filters.doctorId || undefined,
        includeUnpaid: filters.station === 'BILLING',
        limit: pageSize,
        page: currentPage,
        fresh: forceFresh || undefined,
        signal,
      };

      if (dateFilterMode === 'RANGE') {
        if (filters.startDate) params.startDate = filters.startDate;
        if (filters.endDate) params.endDate = filters.endDate;
      } else if (dateFilterMode === 'SINGLE' && filters.date) {
        params.date = filters.date;
      }

      const result = await opVisitService.getVisits(params);

      if (result.cancelled) return;

      if (result.success) {
        setVisits(result.data || []);
        hmsStore.set(cacheKey, result.data || [], 10000);
      } else if (!silent) {
        toast.error('Failed to fetch visits');
      }
    } catch (error: any) {
      if (signal?.aborted) return;
      console.error('Error fetching visits:', error);
      if (!silent) {
        toast.error('Failed to fetch visits');
      }
    } finally {
      if (!signal?.aborted && !silent) {
        setLoading(false);
      }
    }
  };

  const fetchDoctors = async (dateStr?: string) => {
    try {
      const targetDate = dateStr || filters.date || format(new Date(), 'yyyy-MM-dd');
      const [allDocsRes, availDocsRes] = await Promise.all([
        fetch('/api/employees?type=DOCTOR&status=ACTIVE'),
        fetch(`/api/employees/available-doctors?date=${targetDate}`)
      ]);
      const [allDocsJson, availDocsJson] = await Promise.all([
        allDocsRes.json(),
        availDocsRes.json()
      ]);

      if (allDocsJson.success && Array.isArray(allDocsJson.data)) {
        const availMap = new Map<string, any>();
        if (availDocsJson.success && Array.isArray(availDocsJson.data)) {
          availDocsJson.data.forEach((d: any) => {
            availMap.set(d.id, d);
          });
        }
        const enriched = allDocsJson.data.map((doc: any) => {
          const avail = availMap.get(doc.id);
          return {
            ...doc,
            isAvailable: !!avail,
            nextToken: avail?.availability?.nextToken ?? null,
            availableTokens: avail?.availability?.availableTokens ?? null,
            maxTokens: avail?.availability?.maxTokens ?? null,
          };
        });
        setDoctors(enriched);
      }
    } catch (error) {
      console.error('Error fetching doctors:', error);
    }
  };

  const handleEditVisit = async (visit: any) => {
    setEditingVisit(visit);
    const visitDateStr = visit.visitDate ? format(new Date(visit.visitDate), 'yyyy-MM-dd') : filters.date;
    await fetchDoctors(visitDateStr);
  };

  const getPaidConsultFee = (visit: any) => {
    if (!visit) return 0;
    const reqs = Array.isArray(visit.paymentRequests) ? visit.paymentRequests : [];
    const paidReqs = reqs.filter((r: any) => (r.status || '').toUpperCase() === 'PAID');
    let paid = 0;
    if (paidReqs.length > 0) {
      for (const r of paidReqs) {
        const rt = (r.requestType || '').toUpperCase();
        if (rt === 'CONSULTATION') paid += Math.max(0, Number(r.amount || 0) - Number(r.registrationFee || 0));
        else if (rt === 'DOCTOR_CHANGE_EXTRA') paid += Number(r.amount || 0);
        else if (rt === 'DOCTOR_CHANGE_REFUND') paid -= Number(r.amount || 0);
      }
      return Math.round(paid * 100) / 100;
    }
    const bills = Array.isArray(visit.bills) ? visit.bills : [];
    for (const b of bills) {
      if ((b.paymentStatus || '').toUpperCase() === 'PAID' && Array.isArray(b.items)) {
        for (const it of b.items) {
          const d = (it.description || '').toLowerCase();
          if (d.includes('consultation') || d.includes('doctor change')) paid += Number(it.amount || 0);
        }
      }
    }
    if (paid > 0) return Math.round(paid * 100) / 100;
    if (visit.status !== 'REGISTERED' || visit.currentStation !== 'BILLING') {
      return Number(visit.doctor?.consultationFee || 0);
    }
    return 0;
  };

  // Save a single inline-edited field
  const handleInlineSave = async (visitId: string, field: string, value: string) => {
    setUpdatingVisit(true);
    try {
      const payload: any = { [field]: value };
      const result: any = await opVisitService.updateVisit(visitId, payload as any);
      if (result.success) {
        const adj = result.doctorChangeAdjustment;
        if (adj) {
          if (adj.balance > 0) {
            toast.info(
              `Doctor changed to ${adj.newDoctorName} (Token #${adj.newTokenNumber}). Patient needs to pay balance ₹${adj.balance.toFixed(2)} in OP Registration or Cashier.`,
              { duration: 6000 }
            );
          } else if (adj.balance < 0) {
            toast.info(
              `Doctor changed to ${adj.newDoctorName} (Token #${adj.newTokenNumber}). Refund of ₹${Math.abs(adj.balance).toFixed(2)} due to patient (settle in OP Registration or Cashier).`,
              { duration: 6000 }
            );
          } else {
            toast.success(`Doctor changed to ${adj.newDoctorName} (Token #${adj.newTokenNumber}). No fee adjustment needed.`);
          }
        } else {
          toast.success('Updated successfully');
        }
        if (result.data) {
          setVisits(prev => prev.map(v => v.id === visitId ? { ...v, ...result.data } : v));
        } else {
          setVisits(prev => prev.map(v => v.id === visitId ? { ...v, [field]: value } : v));
        }
        hmsStore.clearStartsWith('avail_doctors');
        hmsStore.clearStartsWith('opVisits');
        fetchDoctors();
      } else {
        toast.error(result.error || 'Failed to update');
      }
    } catch {
      toast.error('Network error');
    } finally {
      setUpdatingVisit(false);
      setInlineEdit(null);
    }
  };

  const handleUpdateVisit = async () => {
    if (!editingVisit) return;

    setUpdatingVisit(true);
    try {
      const result: any = await opVisitService.updateVisit(editingVisit.id, {
        doctorId: editingVisit.doctorId,
        status: editingVisit.status,
        visitType: editingVisit.visitType,
        weight: editingVisit.weight ? editingVisit.weight.toString() : undefined,
        height: editingVisit.height ? editingVisit.height.toString() : undefined,
        bloodPressure: editingVisit.bloodPressure,
        saturation: editingVisit.saturation,
        pulseRate: editingVisit.pulseRate,
      } as any);

      if (result.success) {
        const adj = result.doctorChangeAdjustment;
        if (adj) {
          if (adj.balance > 0) {
            setNotification(`Doctor changed to ${adj.newDoctorName} (Token #${adj.newTokenNumber}) — Balance Due: ₹${adj.balance.toFixed(2)}`);
            toast.info(
              `Doctor changed to ${adj.newDoctorName} (Token #${adj.newTokenNumber}). Balance ₹${adj.balance.toFixed(2)} payable in OP Registration or Cashier.`,
              { duration: 6000 }
            );
          } else if (adj.balance < 0) {
            setNotification(`Doctor changed to ${adj.newDoctorName} (Token #${adj.newTokenNumber}) — Refund Due: ₹${Math.abs(adj.balance).toFixed(2)}`);
            toast.info(
              `Doctor changed to ${adj.newDoctorName} (Token #${adj.newTokenNumber}). Refund ₹${Math.abs(adj.balance).toFixed(2)} due to patient in OP Registration or Cashier.`,
              { duration: 6000 }
            );
          } else {
            setNotification(`Doctor changed to ${adj.newDoctorName} (Token #${adj.newTokenNumber})`);
            toast.success(`Doctor changed to ${adj.newDoctorName} (Token #${adj.newTokenNumber}).`);
          }
        } else {
          setNotification('Visit updated successfully');
          toast.success('Visit details updated successfully');
        }
        setTimeout(() => setNotification(null), 5000);
        if (result.data) {
          setVisits(prev => prev.map(v => v.id === editingVisit.id ? { ...v, ...result.data } : v));
        } else {
          fetchVisits();
        }
        hmsStore.clearStartsWith('avail_doctors');
        hmsStore.clearStartsWith('opVisits');
        setEditingVisit(null);
        fetchDoctors();
      } else {
        toast.error(result.error || 'Failed to update visit');
      }
    } catch (error) {
      console.error('Error updating visit:', error);
      toast.error('Failed to update visit');
    } finally {
      setUpdatingVisit(false);
    }
  };

  const handleDeleteVisit = async () => {
    if (!visitToDelete) return;
    setIsDeleting(true);
    try {
      const res = await fetch(`/api/op/visits/${visitToDelete.id}`, { method: 'DELETE' });
      const data = await res.json();
      if (data.success) {
        toast.success('Visit cancelled successfully');
        setVisitToDelete(null);
        fetchVisits();
      } else {
        toast.error(data.error || 'Failed to cancel visit');
      }
    } catch (err) {
      console.error('Error deleting visit:', err);
      toast.error('Failed to delete visit');
    } finally {
      setIsDeleting(false);
    }
  };

  // Filtered & Paginated records (give 1st preference to logged-in doctor's patients)
  const filteredVisits = useMemo(() => {
    const list = visits.filter((v) => {
      if (filters.search) {
        const q = filters.search.toLowerCase();
        const pName = `${v.patient?.firstName || ''} ${v.patient?.lastName || ''}`.toLowerCase();
        const pId = (v.patient?.patientId || '').toLowerCase();
        const dName = `${v.doctor?.firstName || ''} ${v.doctor?.lastName || ''}`.toLowerCase();
        const token = String(v.tokenNumber);
        if (!pName.includes(q) && !pId.includes(q) && !dName.includes(q) && !token.includes(q)) {
          return false;
        }
      }
      return true;
    });

    if (isDoctor && loggedInDoctorId) {
      return [...list].sort((a, b) => {
        const aMine = (a.doctorId || a.doctor?.id) === loggedInDoctorId ? 0 : 1;
        const bMine = (b.doctorId || b.doctor?.id) === loggedInDoctorId ? 0 : 1;
        return aMine - bMine;
      });
    }
    return list;
  }, [visits, filters.search, isDoctor, loggedInDoctorId]);

  const paginatedVisits = useMemo(() => {
    const start = (currentPage - 1) * pageSize;
    return filteredVisits.slice(start, start + pageSize);
  }, [filteredVisits, currentPage, pageSize]);

  const totalPages = Math.max(1, Math.ceil(filteredVisits.length / pageSize));

  const formatCaseSheetData = (v: any): OPCaseSheetData => {
    if (!v) return {};
    const p = v.patient || {};
    let notesData: any = {};
    if (v.notes) {
      try {
        if (typeof v.notes === 'string' && v.notes.trim().startsWith('{')) {
          notesData = JSON.parse(v.notes);
        }
      } catch (e) {}
    }

    const pPreExisting = p.medicalHistory?.[0]?.preExistingDiseases || '';
    const parsedPreExisting = pPreExisting ? pPreExisting.split(',').map((s: string) => s.trim()) : [];
    const comorbidities = notesData.comorbidities || parsedPreExisting;

    const hasSmoking = notesData.smoking !== undefined ? notesData.smoking : (parsedPreExisting.includes('Smoking') ? true : null);
    const hasAlcohol = notesData.alcohol !== undefined ? notesData.alcohol : (parsedPreExisting.includes('Alcoholic') ? true : null);
    const hasAllergy = notesData.allergy !== undefined ? notesData.allergy : ((p.allergies && p.allergies.length > 0) ? true : null);
    const allergyDetails = notesData.allergyDetails || (p.allergies?.map((a: any) => a.allergenName).join(', ') || '');

    const wt = v.weight || p.weight || '';
    const ht = v.height || p.height || '';
    let bmi = notesData.bmi || '';
    if (!bmi && wt && ht) {
      const wNum = parseFloat(wt);
      const hNum = parseFloat(ht) / 100;
      if (wNum > 0 && hNum > 0) {
        bmi = (wNum / (hNum * hNum)).toFixed(2);
      }
    }

    const vDate = v.visitDate ? format(new Date(v.visitDate), 'dd/MM/yyyy') : format(new Date(), 'dd/MM/yyyy');

    return {
      uhid: p.patientId || v.patientId || '',
      patientName: `${p.firstName || ''} ${p.lastName || ''}`.trim() || 'Patient',
      age: p.age ? `${p.age}` : '',
      gender: p.gender || '',
      weight: wt,
      height: ht,
      bmi: bmi,
      date: vDate,
      smoking: hasSmoking,
      alcohol: hasAlcohol,
      allergy: hasAllergy,
      allergyDetails: allergyDetails,
      comorbidities: comorbidities,
      conditionDurations: notesData.conditionDurations || {},
      duration: notesData.duration || '',
      complaints: v.chiefComplaint || notesData.complaints || '',
      examination: notesData.examination || {
        conscious: false,
        oriented: false,
        afebrile: false,
        hydration: ''
      },
      vitals: {
        pulseRate: v.pulseRate || notesData.vitals?.pulseRate || '',
        bloodPressure: v.bloodPressure || notesData.vitals?.bloodPressure || '',
        bpArm: notesData.vitals?.bpArm || '',
        bpExtremity: notesData.vitals?.bpExtremity || '',
        bpPosition: notesData.vitals?.bpPosition || '',
        saturation: v.saturation || notesData.vitals?.saturation || '',
        spo2Source: notesData.vitals?.spo2Source || '',
        spo2FlowRate: notesData.vitals?.spo2FlowRate || '',
        respiratoryRate: v.respiratoryRate || notesData.vitals?.respiratoryRate || notesData.respiratoryRate || ''
      },
      systemicExam: notesData.systemicExam || {
        cvs: '',
        rs: '',
        pa: '',
        cns: {
          gcsE: '',
          gcsV: '',
          gcsM: '',
          gcsTotal: '',
          movingAll4Limbs: false,
          pupilsR: '',
          pupilsL: '',
          pupilsRRtl: false,
          pupilsLRtl: false
        }
      },
      pastSurgeries: notesData.pastSurgeries || p.medicalHistory?.[0]?.pastSurgeries || '',
      familyHistory: notesData.familyHistory || p.medicalHistory?.[0]?.familyMedicalHistory || '',
      regularMedications: notesData.regularMedications || (p.regularMedications?.map((m: any) => `${m.medicationName}${m.dosage ? ` ${m.dosage}` : ''}`).join(', ') || ''),
      investigations: notesData.investigations || {},
      provisionalDiagnosis: v.diagnosis || notesData.provisionalDiagnosis || '',
      orderedInvestigations: (v.diagnosticOrders || [])
        .flatMap((o: any) => o.items || [])
        .map((i: any) => i.bodyPart || i.scanType)
        .filter(Boolean),
      prescriptions: (v.prescriptions || []).flatMap((pr: any) => pr.items || []).map((m: any, idx: number) => {
        let r = (m.route || 'PO').toUpperCase();
        let ft = (m.beforeAfterFood || '').toUpperCase();
        let freq = (m.frequency || '').trim();
        let mVal = '-', aVal = '-', eVal = '-', nVal = '-';
        if (freq.includes('-')) {
          const parts = freq.split('-');
          mVal = parts[0] || '0'; aVal = parts[1] || '0'; eVal = parts[2] || '0'; nVal = parts[3] || '-';
        }
        return {
          sNo: idx + 1,
          drugName: m.medicineName || m.name || '',
          dose: m.dosage || '',
          route: r,
          m: mVal, a: aVal, e: eVal, n: nVal,
          foodTiming: ft.includes('AFTER') ? 'A/F' : (ft.includes('BEFORE') ? 'B/F' : ''),
          duration: m.duration || ''
        };
      }),
      treatments: notesData.advisedTreatments || notesData.treatments || [],
      treatmentNotes: v.postDiagnosticSummary || '',
      consultantName: v.doctor ? `${v.doctor.firstName} ${v.doctor.lastName || ''}`.trim() : ''
    };
  };

  if (isMounted && currentUser && !canManageOP) {
    return (
      <div className="min-h-screen bg-[#f8fafc] flex flex-col font-sans text-slate-800">
        <StandardHeader />
        <div className="bg-[#f1f5f9] border-b border-slate-300 px-4 pt-1 flex items-center justify-between text-xs shrink-0">
          <div className="flex items-center gap-1">
            {canRegisterOP && (
              <Link
                href="/op/register"
                className="px-4 py-1.5 border-t-2 border-[#ea580c] bg-white text-[#ea580c] border-x border-slate-300 -mb-[1px] font-semibold shadow-2xs"
              >
                OP Registration
              </Link>
            )}
          </div>
        </div>
        <main className="flex-1 max-w-[1400px] w-full mx-auto px-4 py-12 flex flex-col items-center justify-center">
          <div className="bg-white border border-slate-300 p-8 max-w-md w-full text-center shadow-xs">
            <h3 className="text-base font-bold text-slate-900 mb-2">Access Restricted</h3>
            <p className="text-xs text-slate-600 mb-6">
              You do not have permission to view the OP Live Queue & Token Tracker (Manage OP).
            </p>
            {canRegisterOP ? (
              <Link
                href="/op/register"
                className="inline-block px-4 py-2 bg-teal-600 hover:bg-teal-700 text-white text-xs font-bold transition-colors"
              >
                Go to OP Registration
              </Link>
            ) : (
              <Link
                href="/dashboard"
                className="inline-block px-4 py-2 bg-slate-800 hover:bg-slate-900 text-white text-xs font-bold transition-colors"
              >
                Return to Dashboard
              </Link>
            )}
          </div>
        </main>
      </div>
    );
  }

  return (
    <div className="h-screen max-h-screen bg-[#f8fafc] flex flex-col font-sans overflow-hidden">
      <StandardHeader />

      {/* Floating Top Banner if notification exists */}
      {notification && (
        <div className="fixed top-14 right-6 z-50 bg-[#22c55e] text-white px-4 py-2 rounded shadow-lg flex items-center gap-2 text-xs font-bold animate-in fade-in slide-in-from-top duration-300">
          <Check size={16} /> {notification}
        </div>
      )}

      {/* ── Sub Navigation ── */}
      <div className="bg-[#f1f5f9] border-b border-slate-300 px-4 pt-1 flex items-center justify-between text-xs shrink-0">
        <div className="flex items-center gap-1">
          {isMounted && canRegisterOP && (
            <Link
              href="/op/register?returnUrl=/op/visits"
              className="px-4 py-1.5 text-slate-700 hover:text-slate-900 bg-transparent hover:bg-slate-200/50 font-medium transition-colors"
            >
              OP Registration
            </Link>
          )}
          <span className="px-4 py-1.5 border-t-2 border-[#ea580c] bg-white text-[#ea580c] border-x border-slate-300 -mb-[1px] font-semibold shadow-2xs">
             OP Visits
          </span>
          {isMounted && canViewAppointmentsTab && (
            <Link
              href="/appointments"
              className="px-4 py-1.5 text-slate-700 hover:text-slate-900 bg-transparent hover:bg-slate-200/50 font-medium transition-colors"
            >
              Appointments
            </Link>
          )}
        </div>
      </div>

      <main className="flex-1 w-full mx-auto px-4 py-2 flex flex-col min-h-0 space-y-2 overflow-hidden">
        {/* Filter and Action Bar */}
        <div className="bg-white border border-slate-300 rounded p-2 flex flex-wrap items-center justify-between gap-2 shadow-2xs shrink-0">
          {/* Doctor & Date Filter Controls */}
          <div className="flex flex-wrap items-center gap-3">
            {/* Doctor Filter */}
            <div className="flex items-center gap-1.5">
              <span className="text-xs font-semibold text-slate-700">Doctor:</span>
              <select
                value={filters.doctorId}
                onChange={(e) => setFilters({ ...filters, doctorId: e.target.value })}
                className="px-3 py-1.5 bg-white border border-slate-300 text-xs text-slate-800 rounded min-w-[170px] font-medium focus:outline-none focus:border-teal-500"
              >
                <option value="">Show All</option>
                {(isDoctor && loggedInDoctorId
                  ? [...doctors].sort((a, b) => (a.id === loggedInDoctorId ? -1 : b.id === loggedInDoctorId ? 1 : 0))
                  : doctors
                ).map((d) => (
                  <option key={d.id} value={d.id}>
                    Dr. {d.firstName} {d.lastName}
                  </option>
                ))}
              </select>
            </div>

            {/* Date-wise & Range-wise Filter Selector */}
            <div className="flex flex-wrap items-center gap-1.5 bg-slate-50 border border-slate-300 px-2 py-1 rounded">
              <span className="text-xs font-semibold text-slate-700">Date:</span>
              <select
                value={dateFilterMode}
                onChange={(e) => handleDateModeChange(e.target.value)}
                className="px-2 py-1 bg-white border border-slate-300 text-xs text-slate-800 rounded font-semibold focus:outline-none focus:border-teal-500 cursor-pointer"
              >
                <option value="SINGLE">Single Day</option>
                <option value="RANGE">Date Range</option>
                <option value="ALL">All Dates</option>
              </select>

              {/* Single Day Picker matching Image 3 (< May 30, 2026 >) */}
              {dateFilterMode === 'SINGLE' && (
                <div className="flex items-center bg-white border border-slate-300 rounded shadow-2xs overflow-hidden">
                  <button
                    type="button"
                    onClick={() => {
                      const current = filters.date ? new Date(filters.date) : new Date();
                      current.setDate(current.getDate() - 1);
                      const prevStr = format(current, 'yyyy-MM-dd');
                      setFilters(prev => ({ ...prev, date: prevStr, startDate: '', endDate: '' }));
                    }}
                    className="px-2 py-0.5 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold border-r border-slate-300 transition-colors cursor-pointer text-xs"
                    title="Previous Day"
                  >
                    &lt;
                  </button>
                  <label className="relative px-3 py-0.5 cursor-pointer flex items-center gap-1 hover:bg-slate-50 m-0">
                    <span className="text-xs font-semibold text-slate-800 select-none" suppressHydrationWarning>
                      {filters.date ? format(new Date(filters.date), 'MMM dd, yyyy') : format(new Date(), 'MMM dd, yyyy')}
                    </span>
                    <input
                      type="date"
                      value={filters.date || format(new Date(), 'yyyy-MM-dd')}
                      onChange={(e) => {
                        const val = e.target.value;
                        setFilters(prev => ({ ...prev, date: val, startDate: '', endDate: '' }));
                      }}
                      className="absolute inset-0 opacity-0 cursor-pointer w-full h-full"
                      title="Click to select specific date"
                    />
                  </label>
                  <button
                    type="button"
                    onClick={() => {
                      const current = filters.date ? new Date(filters.date) : new Date();
                      current.setDate(current.getDate() + 1);
                      const nextStr = format(current, 'yyyy-MM-dd');
                      setFilters(prev => ({ ...prev, date: nextStr, startDate: '', endDate: '' }));
                    }}
                    className="px-2 py-0.5 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold border-l border-slate-300 transition-colors cursor-pointer text-xs"
                    title="Next Day"
                  >
                    &gt;
                  </button>
                </div>
              )}

              {/* Date Range: Two Fields (From Date to To Date) */}
              {dateFilterMode === 'RANGE' && (
                <div className="flex items-center gap-1.5 bg-white border border-slate-300 rounded px-2 py-0.5 text-xs shadow-2xs">
                  <span className="text-slate-500 font-medium text-[11px]">From:</span>
                  <input
                    type="date"
                    value={filters.startDate}
                    onChange={(e) => {
                      const val = e.target.value;
                      setFilters((prev) => ({ ...prev, startDate: val, date: '' }));
                    }}
                    className="text-xs text-slate-800 bg-transparent focus:outline-none"
                  />
                  <span className="text-slate-400 font-medium text-[11px]">to</span>
                  <input
                    type="date"
                    value={filters.endDate}
                    onChange={(e) => {
                      const val = e.target.value;
                      setFilters((prev) => ({ ...prev, endDate: val, date: '' }));
                    }}
                    className="text-xs text-slate-800 bg-transparent focus:outline-none"
                  />
                </div>
              )}
            </div>
          </div>

          {/* Action Buttons */}
          <div className="flex flex-wrap items-center gap-2">
            {isMounted && canRegisterOP && (
              <button
                onClick={() => router.push('/op/register?returnUrl=/op/visits')}
                className="px-4 py-1.5 bg-[#ea580c] hover:bg-[#c2410c] text-white text-xs font-semibold rounded shadow-xs transition-colors cursor-pointer"
              >
                New Checkin
              </button>
            )}
            <button
              onClick={() =>
                setFilters((prev) => ({
                  ...prev,
                  status: prev.status === 'COMPLETED' ? '' : 'COMPLETED',
                }))
              }
              className={`px-4 py-1.5 text-white text-xs font-semibold rounded shadow-xs transition-colors cursor-pointer ${
                filters.status === 'COMPLETED'
                  ? 'bg-purple-900 ring-2 ring-purple-300'
                  : 'bg-[#581c87] hover:bg-[#4c1d95]'
              }`}
            >
              Show Checkedout
            </button>
            <button
              onClick={() =>
                setFilters((prev) => ({
                  ...prev,
                  station: prev.station === 'BILLING' ? '' : 'BILLING',
                }))
              }
              className={`px-4 py-1.5 text-white text-xs font-semibold rounded shadow-xs transition-colors cursor-pointer ${
                filters.station === 'BILLING'
                  ? 'bg-amber-700 ring-2 ring-amber-300'
                  : 'bg-[#ca8a04] hover:bg-[#a16207]'
              }`}
            >
              Show Not Paid
            </button>
            <button
              onClick={() => {
                hmsStore.clearStartsWith('opVisits_');
                fetchVisits(debouncedSearch, undefined, true);
              }}
              className="px-4 py-1.5 bg-[#16a34a] hover:bg-[#15803d] text-white text-xs font-semibold rounded shadow-xs transition-colors cursor-pointer"
            >
              Refresh
            </button>
            <button
              onClick={() => window.print()}
              className="px-4 py-1.5 bg-[#475569] hover:bg-[#334155] text-white text-xs font-semibold rounded shadow-xs transition-colors cursor-pointer flex items-center gap-1"
            >
              <Printer size={12} /> Print ▾
            </button>
          </div>
        </div>

        {/* Entries and Search controls */}
        <div className="flex items-center justify-between text-xs text-slate-700 px-1 shrink-0">
          <div className="flex items-center gap-1.5">
            <span>Show</span>
            <select
              value={pageSize}
              onChange={(e) => {
                setPageSize(Number(e.target.value));
                setCurrentPage(1);
              }}
              className="border border-slate-300 rounded px-2 py-0.5 bg-white text-xs text-slate-800"
            >
              <option value={10}>10</option>
              <option value={25}>25</option>
              <option value={50}>50</option>
              <option value={100}>100</option>
            </select>
            <span>entries</span>
          </div>

          <div className="flex items-center gap-2">
            <span className="font-medium text-slate-600">Search:</span>
            <input
              type="text"
              value={filters.search}
              onChange={(e) => {
                setFilters({ ...filters, search: e.target.value });
                setCurrentPage(1);
              }}
              className="border border-slate-300 rounded px-2 py-1 text-xs bg-white text-slate-800 w-52 focus:outline-teal-600"
            />
          </div>
        </div>

        {/* Table Container */}
        <div className="flex-1 min-h-0 bg-white border border-slate-300 rounded shadow-2xs flex flex-col overflow-hidden">
          <div
            className="flex-1 min-h-0 overflow-auto"
            onScroll={() => {
              if (activeActionMenuId) setActiveActionMenuId(null);
              if (inlineEdit) setInlineEdit(null);
            }}
          >
            <table className="w-full text-left text-xs border-collapse">
              {/* Header with Amber/Brown text and sort indicators matching 12_queue_quick_bill_badge.jpg */}
              <thead className="bg-[#f8fafc] border-b border-slate-300 text-[#b45309] font-bold text-[11px] uppercase tracking-wider select-none sticky top-0 z-10 shadow-xs">
                <tr className="divide-x divide-slate-200">
                  <th className="py-2.5 px-3 text-center whitespace-nowrap">
                    <div className="flex items-center justify-center gap-1">
                      <span>S.No</span>
                      <ArrowUpDown size={10} className="opacity-40" />
                    </div>
                  </th>
                  <th className="py-2.5 px-3 text-center whitespace-nowrap">
                    <div className="flex items-center justify-center gap-1">
                      <span>ID</span>
                      <ArrowUpDown size={10} className="opacity-40" />
                    </div>
                  </th>
                  <th className="py-2.5 px-3 whitespace-nowrap">
                    <div className="flex items-center gap-1">
                      <span>Name</span>
                      <ArrowUpDown size={10} className="opacity-40" />
                    </div>
                  </th>
                  <th className="py-2.5 px-3 whitespace-nowrap">
                    <div className="flex items-center gap-1">
                      <span>DOB/Age</span>
                      <ArrowUpDown size={10} className="opacity-40" />
                    </div>
                  </th>
                  <th className="py-2.5 px-3 text-center whitespace-nowrap">
                    <div className="flex items-center justify-center gap-1">
                      <span>Gender</span>
                      <ArrowUpDown size={10} className="opacity-40" />
                    </div>
                  </th>
                  <th className="py-2.5 px-3 whitespace-nowrap">
                    <div className="flex items-center gap-1">
                      <span>Phone</span>
                      <ArrowUpDown size={10} className="opacity-40" />
                    </div>
                  </th>
                  <th className="py-2.5 px-3 whitespace-nowrap">
                    <div className="flex items-center gap-1">
                      <span>Dr</span>
                      <ArrowUpDown size={10} className="opacity-40" />
                    </div>
                  </th>
                  <th className="py-2.5 px-3 whitespace-nowrap">
                    <div className="flex items-center gap-1">
                      <span>Mode / Visit</span>
                      <ArrowUpDown size={10} className="opacity-40" />
                    </div>
                  </th>
                  <th className="py-2.5 px-3 whitespace-nowrap">
                    <div className="flex items-center gap-1">
                      <span>Status</span>
                      <ArrowUpDown size={10} className="opacity-40" />
                    </div>
                  </th>
                  <th className="py-2.5 px-3 whitespace-nowrap">
                    <div className="flex items-center gap-1">
                      <span>Check-In</span>
                      <ArrowUpDown size={10} className="opacity-40" />
                    </div>
                  </th>
                  <th className="py-2.5 px-3 text-center whitespace-nowrap">
                    <div className="flex items-center justify-center gap-1">
                      <span>Session / Token</span>
                      <ArrowUpDown size={10} className="opacity-40" />
                    </div>
                  </th>
                  <th className="py-2.5 px-3 text-center whitespace-nowrap">
                    <span>Bill Details</span>
                  </th>
                  <th className="py-2.5 px-2 text-center w-10 sticky right-0 bg-[#f8fafc] z-10 shadow-[-2px_0_4px_rgba(0,0,0,0.04)]">
                    <span>•••</span>
                  </th>
                </tr>
              </thead>

              {/* Rows */}
              <tbody className="divide-y divide-slate-200">
                {loading ? (
                  Array.from({ length: 6 }).map((_, i) => (
                    <tr key={i} className="animate-pulse">
                      <td colSpan={13} className="py-3 px-4 text-center text-slate-400">
                        Loading outpatient visits...
                      </td>
                    </tr>
                  ))
                ) : paginatedVisits.length === 0 ? (
                  <tr>
                    <td colSpan={13} className="py-12 text-center text-slate-500 bg-slate-50">
                      <p className="text-sm font-semibold text-slate-700">No OP Visits Found</p>
                      <p className="text-xs text-slate-500 mt-1">
                        {filters.search
                          ? `No consultations matched "${filters.search}".`
                          : 'No active patient visits registered.'}
                      </p>
                    </td>
                  </tr>
                ) : (
                  paginatedVisits.map((visit, index) => {
                    const sNo = (currentPage - 1) * pageSize + index + 1;
                    const isConsulting = visit.status === 'IN_PROGRESS' || visit.currentStation === 'CONSULTATION';
                    const effectivePatientId = visit.patientId || visit.patient?.id;

                    // Patient Age calculation
                    let patientAge = visit.patient?.age;
                    if (!patientAge && visit.patient?.dateOfBirth) {
                      patientAge = Math.floor(
                        (Date.now() - new Date(visit.patient.dateOfBirth).getTime()) /
                          (365.25 * 24 * 3600 * 1000)
                      );
                    }

                    return (
                      <tr
                        key={visit.id}
                        id={`visit-${visit.id}`}
                        className={`divide-x divide-slate-200 transition-colors ${
                          isConsulting ? 'bg-[#eef8f1] hover:bg-[#e4f4e8]' : 'hover:bg-slate-50'
                        }`}
                      >
                        {/* S.No */}
                        <td className="py-2.5 px-3 text-center font-mono text-[11px] font-bold text-slate-600">
                          {sNo}
                        </td>

                        {/* Patient ID */}
                        <td className="py-2.5 px-3 text-center font-mono font-semibold text-slate-800">
                          {visit.patient?.patientId || visit.patientId?.slice(-6) || '---'}
                        </td>

                        {/* Name with Nurse Triage Heart Icon & Tag */}
                        <td className="py-2.5 px-3 whitespace-nowrap">
                          <div className="flex items-center gap-1.5">
                            <span
                              onClick={() => {
                                if (canAccessCaseSheet) {
                                  router.push(`/op/visits/${visit.id}`);
                                } else {
                                  setQuickViewPatientId(visit.patientId || visit.patient?.id);
                                }
                              }}
                              className="font-bold text-slate-900 hover:text-teal-700 hover:underline cursor-pointer"
                              title={canAccessCaseSheet ? "Click to open Doctor Consultation Case Sheet" : "Click to view Patient Details"}
                            >
                              {visit.patient?.gender === 'FEMALE' ? 'Ms. ' : 'Mr. '}
                              {visit.patient?.firstName} {visit.patient?.lastName}
                            </span>

                            {/* Nurse Triage Heart Icon Trigger (hidden for Receptionist) */}
                            {!isReceptionist && (
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setTriageVisit(visit);
                                }}
                                className={`p-0.5 rounded transition-transform hover:scale-115 cursor-pointer ${
                                  visit.bloodPressure || visit.weight
                                    ? 'text-teal-600 hover:bg-teal-50'
                                    : 'text-amber-600 hover:bg-amber-50 animate-pulse'
                                }`}
                                title={
                                  visit.bloodPressure || visit.weight
                                    ? `Nurse Triage (Vitals: ${visit.bloodPressure || ''} ${visit.weight ? `${visit.weight}kg` : ''}) - Click to view/edit`
                                    : 'Nurse Triage • Click to record Vitals & Medical History'
                                }
                              >
                                <HeartPulse size={14} strokeWidth={2.5} />
                              </button>
                            )}
                          </div>
                          <div className="text-[10px] font-bold text-slate-500 mt-0.5">
                            Tag: {visit.priority === 'EMERGENCY' ? 'Emergency' : visit.priority === 'VIP' ? 'VIP' : 'Normal'}
                          </div>
                        </td>

                        {/* DOB / Age */}
                        <td className="py-2.5 px-3 whitespace-nowrap text-slate-700">
                          {visit.patient?.dateOfBirth
                            ? format(new Date(visit.patient.dateOfBirth), 'dd/MM/yyyy')
                            : '---'}{' '}
                          / {patientAge || '--'} years
                        </td>

                        {/* Gender */}
                        <td className="py-2.5 px-3 text-center font-medium text-slate-800">
                          {visit.patient?.gender ? visit.patient.gender[0] : 'M'}
                        </td>

                        {/* Phone */}
                        <td className="py-2.5 px-3 text-slate-700 font-mono text-[11px]">
                          {visit.patient?.phone || '0000000000'}
                        </td>

                        {/* Doctor */}
                        <td className="py-2.5 px-3 whitespace-nowrap">
                          <div className="font-semibold text-slate-800 flex items-center gap-1">
                            <span>Dr. {visit.doctor?.firstName} {visit.doctor?.lastName}</span>
                            {canShowInlineEditPencil && (
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  if (inlineEdit?.visitId === visit.id && inlineEdit?.field === 'doctorId') {
                                    setInlineEdit(null);
                                    return;
                                  }
                                  const visitDateStr = visit.visitDate ? format(new Date(visit.visitDate), 'yyyy-MM-dd') : filters.date;
                                  fetchDoctors(visitDateStr);
                                  const rect = (e.currentTarget as HTMLElement).getBoundingClientRect();
                                  setInlineEdit({ visitId: visit.id, field: 'doctorId', value: visit.doctorId || '', top: rect.bottom + 6, left: Math.min(rect.left, window.innerWidth - 300) });
                                }}
                                className="inline-edit-trigger text-amber-600 hover:text-amber-800 hover:bg-amber-100 p-0.5 rounded cursor-pointer transition-colors"
                                title="Edit Doctor"
                              >
                                <Pencil size={11} />
                              </button>
                            )}
                          </div>
                          <div className="text-[10px] text-slate-500">
                            {visit.doctor?.specialization || 'M.B.B.S'}
                          </div>
                        </td>

                        {/* Mode / Visit */}
                        <td className="py-2.5 px-3 text-slate-700 whitespace-nowrap">
                          <div>
                            <span>Appointment /</span>
                          </div>
                          <div className="flex items-center gap-1">
                            <span>{visit.visitType || 'Consultation'}</span>
                            {canShowInlineEditPencil && (
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  if (inlineEdit?.visitId === visit.id && inlineEdit?.field === 'visitType') {
                                    setInlineEdit(null);
                                    return;
                                  }
                                  const rect = (e.currentTarget as HTMLElement).getBoundingClientRect();
                                  setInlineEdit({ visitId: visit.id, field: 'visitType', value: visit.visitType || 'Appointment / Consultation', top: rect.bottom + 6, left: Math.min(rect.left, window.innerWidth - 270) });
                                }}
                                className="inline-edit-trigger text-amber-600 hover:text-amber-800 hover:bg-amber-100 p-0.5 rounded cursor-pointer transition-colors"
                                title="Edit Visit Mode"
                              >
                                <Pencil size={11} />
                              </button>
                            )}
                          </div>
                        </td>

                        {/* Status / Live Station Stage */}
                        <td className="py-2.5 px-3 whitespace-nowrap">
                          {(() => {
                            const ds = getDetailedVisitStatus(visit);
                            return (
                              <div className="flex flex-col items-start gap-0.5">
                                <span className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wide border shadow-2xs ${ds.badgeClass}`}>
                                  <span className={`w-1.5 h-1.5 rounded-full ${ds.dotClass}`} />
                                  {ds.label}
                                </span>
                                {ds.sublabel && (
                                  <span className="text-[10px] text-slate-500 font-medium truncate max-w-[155px]" title={ds.sublabel}>
                                    {ds.sublabel}
                                  </span>
                                )}
                              </div>
                            );
                          })()}
                        </td>

                        {/* Check-In */}
                        <td className="py-2.5 px-3 whitespace-nowrap text-[11px]">
                          <div className="font-medium text-slate-800">
                            {format(new Date(visit.visitDate || visit.createdAt), 'dd/MM/yyyy')}
                          </div>
                          <div className="text-slate-500 text-[10px]">
                            {format(new Date(visit.createdAt), 'HH:mm')}
                          </div>
                        </td>

                        {/* Session / Token: Clicking opens OP Token Slip (Image 2) */}
                        <td className="py-2.5 px-3 text-center whitespace-nowrap">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setPrintingVisit(visit);
                            }}
                            className="w-7 h-7 bg-[#22c55e] hover:bg-[#16a34a] text-white font-bold rounded flex items-center justify-center text-xs shadow-xs mx-auto cursor-pointer transition-transform hover:scale-105 active:scale-95"
                            title="Click to view & print OP Token Slip"
                          >
                            {visit.tokenNumber}
                          </button>
                        </td>

                        {/* Bill Details: Overall Bill for patient collecting all invoices (Registration, Diagnostics, Pharmacy, etc.) */}
                        <td className="py-2.5 px-3 whitespace-nowrap text-center">
                          {(() => {
                            const pendingLab = (visit.diagnosticOrders?.flatMap((o: any) => o.items || []) || [])
                              .filter((i: any) => i.status === 'PENDING' || i.status === 'PENDING_PAYMENT');
                            const billSummary = computeOverallBill(visit);

                            if (pendingLab.length > 0) {
                              return (
                                <div className="flex flex-col items-center gap-0.5">
                                  <button
                                    type="button"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      setInvestigationBillingVisit(visit);
                                    }}
                                    className="px-2 py-0.5 bg-teal-700 hover:bg-teal-800 text-white text-[10.5px] font-extrabold rounded inline-flex items-center justify-center gap-1 shadow-xs cursor-pointer transition-colors"
                                    title="Doctor ordered investigations! Open Investigation Billing Screen"
                                  >
                                    <span>🔬 Bill Tests ({pendingLab.length})</span>
                                  </button>
                                  {billSummary.pendingAmount > 0 && (
                                    <span className="text-[9.5px] font-bold text-amber-700">Due ₹{billSummary.pendingAmount.toFixed(0)}</span>
                                  )}
                                </div>
                              );
                            }

                            if (billSummary.paymentStatus === 'PENDING') {
                              return (
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    setViewingBillVisit(visit);
                                  }}
                                  className="px-2.5 py-1 bg-amber-50 hover:bg-amber-100 text-amber-800 text-[11px] font-bold rounded inline-flex items-center justify-center gap-1 border border-amber-300 shadow-2xs cursor-pointer transition-colors"
                                  title="Click to view overall bill & pending charges"
                                >
                                  <Clock size={10} className="text-amber-700" />
                                  <span>⏳ Unpaid ₹{billSummary.pendingAmount.toFixed(2)}</span>
                                </button>
                              );
                            }
                            if (billSummary.paymentStatus === 'PARTIAL') {
                              return (
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    setViewingBillVisit(visit);
                                  }}
                                  className="px-2.5 py-1 bg-[#581c87] hover:bg-[#4c1d95] text-white rounded flex flex-col items-center justify-center gap-0.5 shadow-xs cursor-pointer mx-auto transition-colors min-w-[95px]"
                                  title="Click to view overall bill breakdown"
                                >
                                  <div className="flex items-center gap-1 text-[11px] font-bold leading-tight">
                                    <span>💵 ₹{billSummary.paidAmount.toFixed(2)}</span>
                                    <Printer size={10} className="opacity-80" />
                                  </div>
                                  <div className="text-[9.5px] font-bold text-amber-300 bg-amber-950/40 px-1.5 py-0.5 rounded leading-tight border border-amber-400/30">
                                    Due ₹{billSummary.pendingAmount.toFixed(2)}
                                  </div>
                                </button>
                              );
                            }
                            return (
                              <div className="flex flex-col items-center gap-0.5">
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    setViewingBillVisit(visit);
                                  }}
                                  className="px-2.5 py-1.5 bg-[#581c87] hover:bg-[#4c1d95] text-white text-[11px] font-bold rounded inline-flex items-center justify-center gap-1.5 shadow-xs cursor-pointer mx-auto transition-colors"
                                  title="Click to view & print overall bill statement"
                                >
                                  <span>💵 ₹{billSummary.paidAmount.toFixed(2)}</span>
                                  <Printer size={11} className="opacity-85" />
                                </button>
                                {(billSummary.refundPendingAmount ?? 0) > 0 && (
                                  <span className="text-[9.5px] font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 px-1.5 py-0.5 rounded">
                                    Refund Due ₹{(billSummary.refundPendingAmount ?? 0).toFixed(2)}
                                  </span>
                                )}
                              </div>
                            );
                          })()}
                        </td>

                        {/* Action Dots ••• */}
                        <td className={`py-2.5 px-2 text-center action-menu-container sticky right-0 z-10 shadow-[-2px_0_4px_rgba(0,0,0,0.04)] ${
                          isConsulting ? 'bg-[#eef8f1]' : 'bg-white'
                        }`}>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              if (activeActionMenuId === visit.id) {
                                setActiveActionMenuId(null);
                                setActionMenuPos(null);
                              } else {
                                const rect = (e.currentTarget as HTMLElement).getBoundingClientRect();
                                const spaceBelow = window.innerHeight - rect.bottom;
                                const openUpward = spaceBelow < 250 && rect.top > spaceBelow;
                                const safeLeft = Math.max(8, Math.min(rect.right - 176, window.innerWidth - 184));
                                setActiveActionMenuId(visit.id);
                                setActionMenuPos(
                                  openUpward
                                    ? { bottom: window.innerHeight - rect.top + 4, left: safeLeft }
                                    : { top: rect.bottom + 4, left: safeLeft }
                                );
                              }
                            }}
                            className="p-1 hover:bg-slate-200 text-[#ea580c] font-bold rounded cursor-pointer"
                            title="Actions"
                          >
                            <MoreHorizontal size={15} />
                          </button>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>

          {/* Pagination Footer */}
          <div className="px-4 py-2 bg-white border-t border-slate-200 flex flex-wrap items-center justify-between text-xs text-slate-600 shrink-0">
            <div>
              Showing {filteredVisits.length === 0 ? 0 : (currentPage - 1) * pageSize + 1} to{' '}
              {Math.min(currentPage * pageSize, filteredVisits.length)} of {filteredVisits.length} entries
            </div>

            <div className="flex items-center gap-1">
              <button
                disabled={currentPage === 1}
                onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                className="px-2.5 py-1 border border-slate-300 rounded text-slate-700 hover:bg-slate-100 disabled:opacity-40 cursor-pointer"
              >
                Previous
              </button>
              {Array.from({ length: totalPages }).map((_, i) => (
                <button
                  key={i}
                  onClick={() => setCurrentPage(i + 1)}
                  className={`px-2.5 py-1 rounded text-xs font-semibold cursor-pointer ${
                    currentPage === i + 1
                      ? 'bg-slate-200 text-slate-900 border border-slate-300'
                      : 'hover:bg-slate-100 text-slate-700'
                  }`}
                >
                  {i + 1}
                </button>
              ))}
              <button
                disabled={currentPage === totalPages}
                onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                className="px-2.5 py-1 border border-slate-300 rounded text-slate-700 hover:bg-slate-100 disabled:opacity-40 cursor-pointer"
              >
                Next
              </button>
            </div>
          </div>
        </div>

        {/* ── Fixed-position Action Menu (renders above overflow:hidden table) ── */}
        {activeActionMenuId && actionMenuPos && (() => {
          const activeVisit = paginatedVisits.find(v => v.id === activeActionMenuId);
          if (!activeVisit) return null;
          const effPatientId = activeVisit.patientId || activeVisit.patient?.id;
          return (
            <div
              className="action-menu-container fixed z-[9999] bg-white border border-slate-200 rounded-lg shadow-2xl py-1 w-44 text-left text-xs font-medium"
              style={{
                ...(actionMenuPos.top !== undefined ? { top: actionMenuPos.top } : {}),
                ...(actionMenuPos.bottom !== undefined ? { bottom: actionMenuPos.bottom } : {}),
                left: actionMenuPos.left,
              }}
              onClick={e => e.stopPropagation()}
            >
              {canAccessCaseSheet && (
                <button
                  onClick={() => { setActiveActionMenuId(null); router.push(`/op/visits/${activeVisit.id}`); }}
                  className="w-full px-3 py-1.5 hover:bg-slate-100 flex items-center gap-2 text-slate-800"
                >
                  <Eye size={13} className="text-teal-600" />
                  <span>{canEditCaseSheet ? 'Doctor Consultation' : 'View Case Sheet'}</span>
                </button>
              )}
              {effPatientId && (
                <button
                  onClick={() => { setActiveActionMenuId(null); setActionMenuPos(null); setQuickViewPatientId(effPatientId); }}
                  className="w-full px-3 py-1.5 hover:bg-slate-100 flex items-center gap-2 text-slate-800"
                >
                  <UserCheck size={13} className="text-indigo-600" />
                  <span>Patient 360 View</span>
                </button>
              )}
              {!isDoctor && (
                <>
                  <button
                    onClick={() => { setActiveActionMenuId(null); setActionMenuPos(null); setPrintingCaseSheetVisit(activeVisit); }}
                    className="w-full px-3 py-1.5 hover:bg-slate-100 flex items-center gap-2 text-slate-800"
                  >
                    <Printer size={13} className="text-red-700" />
                    <span>Print Case Sheet</span>
                  </button>
                  <button
                    onClick={() => { setActiveActionMenuId(null); setActionMenuPos(null); setPrintingOpBillVisit(activeVisit); }}
                    className="w-full px-3 py-1.5 hover:bg-teal-50 flex items-center gap-2 text-teal-800 font-bold"
                  >
                    <Printer size={13} className="text-teal-600" />
                    <span>Print OP Bill</span>
                  </button>
                  <button
                    onClick={() => { setActiveActionMenuId(null); setActionMenuPos(null); setPrintingVisit(activeVisit); }}
                    className="w-full px-3 py-1.5 hover:bg-slate-100 flex items-center gap-2 text-slate-800"
                  >
                    <Printer size={13} className="text-slate-600" />
                    <span>Print Token Slip</span>
                  </button>
                  <button
                    onClick={() => { setActiveActionMenuId(null); setActionMenuPos(null); setViewingBillVisit(activeVisit); }}
                    className="w-full px-3 py-1.5 hover:bg-slate-100 flex items-center gap-2 text-slate-800"
                  >
                    <FileText size={13} className="text-purple-600" />
                    <span>View Overall Bill</span>
                  </button>
                </>
              )}
              <div className="border-t border-slate-100 my-1" />
              <button
                onClick={() => { setActiveActionMenuId(null); setActionMenuPos(null); setVisitToDelete(activeVisit); }}
                className="w-full px-3 py-1.5 hover:bg-rose-50 flex items-center gap-2 text-rose-600"
              >
                <Trash2 size={13} />
                <span>Cancel Visit</span>
              </button>
            </div>
          );
        })()}

        {/* ── Fixed-position Inline Edit Popover (renders above overflow:hidden table) ── */}
        {inlineEdit && (
          <div
            className="inline-edit-popover fixed z-[9999] bg-white border border-slate-300 rounded-lg shadow-2xl p-3"
            style={{ top: inlineEdit.top, left: Math.min(inlineEdit.left, window.innerWidth - 350), minWidth: 320 }}
            onClick={e => e.stopPropagation()}
          >
            {/* Doctor selector */}
            {inlineEdit.field === 'doctorId' && (() => {
              const currentVisit = visits.find(v => v.id === inlineEdit.visitId);
              const currentDoc = currentVisit?.doctor;
              const selectedDoc = doctors.find(d => d.id === inlineEdit.value);
              const paidFee = getPaidConsultFee(currentVisit);
              const oldFee = paidFee > 0 ? paidFee : Number(currentDoc?.consultationFee || 500);
              const newFee = selectedDoc ? Number(selectedDoc.consultationFee || 500) : oldFee;
              const feeDiff = newFee - oldFee;

              return (
                <>
                  <p className="text-[10px] font-bold text-slate-500 uppercase mb-1.5 flex items-center gap-1">
                    <Pencil size={9} /> Change Doctor
                  </p>
                  <select
                    autoFocus
                    value={inlineEdit.value}
                    onChange={e => setInlineEdit({ ...inlineEdit, value: e.target.value })}
                    className="w-full px-2 py-1.5 border border-slate-300 rounded text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-teal-500 mb-2"
                  >
                    <option value="">Select Doctor</option>
                    <optgroup label="Available Today">
                      {doctors.filter(d => d.isAvailable).map(d => (
                        <option key={d.id} value={d.id}>
                          Dr. {d.firstName} {d.lastName} ({d.specialization || 'Consultant'}) • Fee: ₹{d.consultationFee || 500} • Token #{d.nextToken}
                        </option>
                      ))}
                    </optgroup>
                    <optgroup label="Not Available Today">
                      {doctors.filter(d => !d.isAvailable).map(d => (
                        <option key={d.id} value={d.id} disabled>
                          Dr. {d.firstName} {d.lastName} ({d.specialization || 'Consultant'}) — Not Available
                        </option>
                      ))}
                    </optgroup>
                  </select>

                  {/* Real-time Fee Difference & Cashier Adjustment preview */}
                  {selectedDoc && selectedDoc.id !== currentDoc?.id && (
                    <div className={`p-2 mb-2 rounded border text-[11px] ${
                      feeDiff > 0
                        ? 'bg-amber-50 border-amber-300 text-amber-900'
                        : feeDiff < 0
                        ? 'bg-emerald-50 border-emerald-300 text-emerald-900'
                        : 'bg-slate-50 border-slate-200 text-slate-700'
                    }`}>
                      <div className="flex justify-between items-center font-bold">
                        <span>Fee Difference:</span>
                        <span className={feeDiff > 0 ? 'text-amber-700 font-extrabold' : feeDiff < 0 ? 'text-emerald-700 font-extrabold' : 'text-slate-600'}>
                          {feeDiff > 0 ? `+₹${feeDiff}.00 (Patient Pays Extra)` : feeDiff < 0 ? `-₹${Math.abs(feeDiff)}.00 (Hospital Refunds)` : '₹0.00 (Same Fee)'}
                        </span>
                      </div>
                      <div className="text-[10px] text-slate-500 mt-1 flex justify-between">
                        <span>Current: Dr. {currentDoc?.firstName || 'Current'} (₹{oldFee})</span>
                        <span>➔</span>
                        <span className="font-semibold text-slate-800">New: Dr. {selectedDoc.firstName} (₹{newFee})</span>
                      </div>
                      <p className="text-[10px] mt-1.5 font-medium leading-tight">
                        {feeDiff > 0
                          ? `⚠️ Patient must pay extra ₹${feeDiff}.00 at Cashier counter. A differential payment request will be sent to Cashier.`
                          : feeDiff < 0
                          ? `ℹ️ Hospital owes patient a refund of ₹${Math.abs(feeDiff)}.00. A refund ticket will be generated for Cashier counter.`
                          : `✓ Both doctors have identical consultation fee (₹${newFee}.00). No extra payment needed.`}
                      </p>
                    </div>
                  )}
                </>
              );
            })()}

            {/* Visit Type selector */}
            {inlineEdit.field === 'visitType' && (
              <>
                <p className="text-[10px] font-bold text-slate-500 uppercase mb-1.5 flex items-center gap-1">
                  <Pencil size={9} /> Mode / Visit Type
                </p>
                <select
                  autoFocus
                  value={inlineEdit.value}
                  onChange={e => setInlineEdit({ ...inlineEdit, value: e.target.value })}
                  className="w-full px-2 py-1.5 border border-slate-300 rounded text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-teal-500 mb-2.5"
                >
                  <option value="Appointment / Consultation">Appointment / Consultation</option>
                  <option value="Walk-in / Consultation">Walk-in / Consultation</option>
                  <option value="Follow-up">Follow-up</option>
                  <option value="Review">Review</option>
                  <option value="Emergency">Emergency</option>
                </select>
              </>
            )}

            <div className="flex gap-1.5 justify-end border-t border-slate-100 pt-2 mt-1">
              <button
                onClick={() => setInlineEdit(null)}
                className="px-3 py-1 text-[10px] font-semibold bg-slate-100 text-slate-700 rounded hover:bg-slate-200 cursor-pointer transition-colors"
              >
                Cancel
              </button>
              <button
                onClick={() => handleInlineSave(inlineEdit.visitId, inlineEdit.field, inlineEdit.value)}
                disabled={updatingVisit}
                className="px-3 py-1 text-[10px] font-semibold bg-teal-600 text-white rounded hover:bg-teal-700 cursor-pointer disabled:opacity-50 transition-colors"
              >
                {updatingVisit ? 'Saving...' : '✓ Save'}
              </button>
            </div>
          </div>
        )}

        {/* Edit Visit Details Modal */}
        {editingVisit && (
          <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center z-50 p-4">
            <div className="bg-white rounded-lg shadow-2xl w-full max-w-xl overflow-hidden border border-slate-300">
              <div className="px-5 py-3 border-b border-slate-200 flex justify-between items-center bg-[#791e5a] text-white">
                <h3 className="text-sm font-bold flex items-center gap-1.5">
                  <Pencil size={14} /> Edit Visit & Consultation Details
                </h3>
                <button
                  type="button"
                  onClick={() => setEditingVisit(null)}
                  className="p-1 text-white hover:text-purple-200 rounded cursor-pointer"
                >
                  <X size={16} />
                </button>
              </div>

              <div className="p-4 bg-slate-50/50 space-y-3 max-h-[80vh] overflow-y-auto text-xs">
                {/* Patient Summary Header */}
                <div className="bg-white p-3 rounded border border-slate-200 flex items-center justify-between">
                  <div>
                    <span className="text-[10px] font-bold text-slate-500 uppercase">Patient</span>
                    <p className="text-xs font-bold text-slate-900">
                      {editingVisit.patient?.firstName} {editingVisit.patient?.lastName} ({editingVisit.patient?.patientId || '---'})
                    </p>
                  </div>
                  <div className="text-right">
                    <span className="text-[10px] font-bold text-slate-500 uppercase">Token</span>
                    <p className="text-xs font-bold text-teal-700">#{editingVisit.tokenNumber}</p>
                  </div>
                </div>

                {/* Consultation Details */}
                <div className="bg-white p-3 rounded border border-slate-200 space-y-3">
                  <span className="text-xs font-bold text-slate-800 block border-b border-slate-100 pb-1">
                    Consultation Details
                  </span>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {/* Doctor Selector */}
                    <div>
                      <label className="block text-[10px] font-bold text-slate-700 uppercase mb-0.5">
                        Consultant Doctor <span className="text-rose-500">*</span>
                      </label>
                      <select
                        value={editingVisit.doctorId || ''}
                        onChange={(e) => setEditingVisit({ ...editingVisit, doctorId: e.target.value })}
                        className="w-full px-2 py-1.5 bg-white border border-slate-300 rounded text-xs text-slate-900 focus:outline-none focus:ring-1 focus:ring-teal-500"
                      >
                        <option value="">Select Doctor</option>
                        <optgroup label="Available Today">
                          {doctors.filter(d => d.isAvailable).map((d) => (
                            <option key={d.id} value={d.id}>
                              Dr. {d.firstName} {d.lastName} ({d.specialization || 'Consultant'}) • Fee: ₹{d.consultationFee || 500} • Token #{d.nextToken}
                            </option>
                          ))}
                        </optgroup>
                        <optgroup label="Not Available Today">
                          {doctors.filter(d => !d.isAvailable).map((d) => (
                            <option key={d.id} value={d.id} disabled>
                              Dr. {d.firstName} {d.lastName} ({d.specialization || 'Consultant'}) — Not Available
                            </option>
                          ))}
                        </optgroup>
                      </select>

                      {/* Modal Fee Difference Preview */}
                      {(() => {
                        const currentDoc = editingVisit.doctor;
                        const selectedDoc = doctors.find(d => d.id === editingVisit.doctorId);
                        if (!selectedDoc || selectedDoc.id === currentDoc?.id) return null;
                        const paidFee = getPaidConsultFee(editingVisit);
                        const oldFee = paidFee > 0 ? paidFee : Number(currentDoc?.consultationFee || 500);
                        const newFee = Number(selectedDoc.consultationFee || 500);
                        const feeDiff = newFee - oldFee;
                        return (
                          <div className={`mt-2 p-2 rounded border text-[11px] ${
                            feeDiff > 0
                              ? 'bg-amber-50 border-amber-300 text-amber-900'
                              : feeDiff < 0
                              ? 'bg-emerald-50 border-emerald-300 text-emerald-900'
                              : 'bg-slate-50 border-slate-200 text-slate-700'
                          }`}>
                            <div className="flex justify-between items-center font-bold">
                              <span>Fee Difference:</span>
                              <span className={feeDiff > 0 ? 'text-amber-700 font-extrabold' : feeDiff < 0 ? 'text-emerald-700 font-extrabold' : 'text-slate-600'}>
                                {feeDiff > 0 ? `+₹${feeDiff}.00 (Extra Pay)` : feeDiff < 0 ? `-₹${Math.abs(feeDiff)}.00 (Refund)` : '₹0.00 (Same Fee)'}
                              </span>
                            </div>
                            <div className="text-[10px] text-slate-500 mt-0.5 flex justify-between">
                              <span>Dr. {currentDoc?.firstName || 'Current'}: ₹{oldFee}</span>
                              <span>➔</span>
                              <span className="font-semibold text-slate-800">Dr. {selectedDoc.firstName}: ₹{newFee}</span>
                            </div>
                            <p className="text-[10px] mt-1 font-medium leading-tight">
                              {feeDiff > 0
                                ? `⚠️ Patient must pay additional ₹${feeDiff}.00 at Cashier.`
                                : feeDiff < 0
                                ? `ℹ️ Hospital will refund ₹${Math.abs(feeDiff)}.00 to patient at Cashier.`
                                : `✓ No fee adjustment required.`}
                            </p>
                          </div>
                        );
                      })()}
                    </div>

                    {/* Mode / Visit Type */}
                    <div>
                      <label className="block text-[10px] font-bold text-slate-700 uppercase mb-0.5">
                        Mode / Visit Type
                      </label>
                      <select
                        value={editingVisit.visitType || 'Appointment / Consultation'}
                        onChange={(e) => setEditingVisit({ ...editingVisit, visitType: e.target.value })}
                        className="w-full px-2 py-1.5 bg-white border border-slate-300 rounded text-xs text-slate-900 focus:outline-none focus:ring-1 focus:ring-teal-500"
                      >
                        <option value="Appointment / Consultation">Appointment / Consultation</option>
                        <option value="Walk-in / Consultation">Walk-in / Consultation</option>
                        <option value="Follow-up">Follow-up</option>
                        <option value="Review">Review</option>
                        <option value="Emergency">Emergency</option>
                      </select>
                    </div>

                    {/* Purpose */}
                    <div>
                      <label className="block text-[10px] font-bold text-slate-700 uppercase mb-0.5">
                        Purpose
                      </label>
                      <input
                        type="text"
                        value={editingVisit.purpose || 'Consultation'}
                        onChange={(e) => setEditingVisit({ ...editingVisit, purpose: e.target.value })}
                        placeholder="e.g. Consultation, Routine Check"
                        className="w-full px-2 py-1 bg-white border border-slate-300 rounded text-xs text-slate-900 focus:outline-none focus:ring-1 focus:ring-teal-500"
                      />
                    </div>

                    {/* Status */}
                    <div className="sm:col-span-2">
                      <label className="block text-[10px] font-bold text-slate-700 uppercase mb-0.5">
                        Visit Status
                      </label>
                      <select
                        value={editingVisit.status || 'REGISTERED'}
                        onChange={(e) => setEditingVisit({ ...editingVisit, status: e.target.value })}
                        className="w-full px-2 py-1.5 bg-white border border-slate-300 rounded text-xs text-slate-900 focus:outline-none focus:ring-1 focus:ring-teal-500"
                      >
                        <option value="REGISTERED">REGISTERED</option>
                        <option value="IN_PROGRESS">IN_PROGRESS (Consulting)</option>
                        <option value="COMPLETED">COMPLETED (Checked Out)</option>
                        <option value="CANCELLED">CANCELLED</option>
                      </select>
                    </div>
                  </div>
                </div>

                {/* Vitals Measurements */}
                <div className="bg-white p-3 rounded border border-slate-200 space-y-2">
                  <span className="text-xs font-bold text-slate-800 block border-b border-slate-100 pb-1">
                    Vitals Measurements
                  </span>
                  <div className="grid grid-cols-5 gap-2">
                    <div>
                      <label className="block text-[10px] font-bold text-slate-700 uppercase">Wt (Kg)</label>
                      <input
                        type="text"
                        value={editingVisit.weight || ''}
                        onChange={(e) => setEditingVisit({ ...editingVisit, weight: e.target.value })}
                        placeholder="70"
                        className="w-full px-2 py-1 bg-slate-50 border border-slate-300 rounded text-xs text-slate-900 focus:bg-white"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] font-bold text-slate-700 uppercase">Ht (Cm)</label>
                      <input
                        type="text"
                        value={editingVisit.height || ''}
                        onChange={(e) => setEditingVisit({ ...editingVisit, height: e.target.value })}
                        placeholder="170"
                        className="w-full px-2 py-1 bg-slate-50 border border-slate-300 rounded text-xs text-slate-900 focus:bg-white"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] font-bold text-slate-700 uppercase">BP</label>
                      <input
                        type="text"
                        value={editingVisit.bloodPressure || ''}
                        onChange={(e) => setEditingVisit({ ...editingVisit, bloodPressure: e.target.value })}
                        placeholder="120/80"
                        className="w-full px-2 py-1 bg-slate-50 border border-slate-300 rounded text-xs text-slate-900 focus:bg-white"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] font-bold text-slate-700 uppercase">SpO2</label>
                      <input
                        type="text"
                        value={editingVisit.saturation || ''}
                        onChange={(e) => setEditingVisit({ ...editingVisit, saturation: e.target.value })}
                        placeholder="98"
                        className="w-full px-2 py-1 bg-slate-50 border border-slate-300 rounded text-xs text-slate-900 focus:bg-white"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] font-bold text-slate-700 uppercase">Pulse</label>
                      <input
                        type="text"
                        value={editingVisit.pulseRate || ''}
                        onChange={(e) => setEditingVisit({ ...editingVisit, pulseRate: e.target.value })}
                        placeholder="72"
                        className="w-full px-2 py-1 bg-slate-50 border border-slate-300 rounded text-xs text-slate-900 focus:bg-white"
                      />
                    </div>
                  </div>
                </div>
              </div>

              <div className="px-5 py-3 bg-slate-100 border-t border-slate-200 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setEditingVisit(null)}
                  disabled={updatingVisit}
                  className="px-4 py-1.5 bg-slate-200 text-slate-800 rounded text-xs font-semibold hover:bg-slate-300 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleUpdateVisit}
                  disabled={updatingVisit}
                  className="px-5 py-1.5 bg-[#2bb673] hover:bg-[#259b62] text-white rounded text-xs font-bold transition-colors cursor-pointer disabled:opacity-50 flex items-center gap-1.5"
                >
                  {updatingVisit ? 'Saving...' : '✓ Save Changes'}
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Delete Confirmation Modal */}
        <ConfirmDialog
          isOpen={!!visitToDelete}
          title="Cancel Visit"
          message={`Are you sure you want to cancel the visit for ${visitToDelete?.patient?.firstName} ${visitToDelete?.patient?.lastName}?`}
          onConfirm={handleDeleteVisit}
          onCancel={() => setVisitToDelete(null)}
          isLoading={isDeleting}
        />


        

        {/* Nurse Triage Modal for Vitals & Clinical History Entry */}
        {!isReceptionist && triageVisit && (
          <NurseTriageModal
            isOpen={!!triageVisit}
            visit={triageVisit}
            onClose={() => setTriageVisit(null)}
            onSaved={(updated) => {
              setVisits(prev => prev.map(v => v.id === updated.id ? { ...v, ...updated } : v));
              setTriageVisit(null);
            }}
          />
        )}
        
        {/* OP Bill Print Modal matching user screenshot */}
        {printingOpBillVisit && (
          <OPBillReceiptModal
            isOpen={!!printingOpBillVisit}
            visit={printingOpBillVisit}
            onClose={() => setPrintingOpBillVisit(null)}
          />
        )}

        {/* Token Slip Print Preview (Image 2) */}
        {printingVisit && (
          <TokenSlip visit={printingVisit} onClose={() => setPrintingVisit(null)} />
        )}

        {/* OP Case Sheet Print Preview (Sarashwadhy Hospital) */}
        {printingCaseSheetVisit && (
          <OPCaseSheetPrintModal
            isOpen={!!printingCaseSheetVisit}
            onClose={() => setPrintingCaseSheetVisit(null)}
            data={formatCaseSheetData(printingCaseSheetVisit)}
          />
        )}

        {/* Patient Overall Bill / Comprehensive Invoice Modal (Unified Standard OP Bill layout) */}
        {viewingBillVisit && (
          <OPBillReceiptModal
            visit={viewingBillVisit}
            isOpen={!!viewingBillVisit}
            onClose={() => setViewingBillVisit(null)}
          />
        )}

        {/* Investigation's Billing Screen Modal (Matching Image 2) */}
        {investigationBillingVisit && (
          <div className="fixed inset-0 z-[10000] flex items-center justify-center bg-black/70 backdrop-blur-xs p-2 sm:p-4 overflow-y-auto">
            <InvestigationBillingScreen
              isModal
              initialVisitId={investigationBillingVisit.id}
              initialPatientId={investigationBillingVisit.patientId}
              onClose={() => setInvestigationBillingVisit(null)}
              onSuccess={() => {
                setInvestigationBillingVisit(null);
                fetchVisits();
              }}
            />
          </div>
        )}

        {/* Patient 360 QuickView Drawer */}
        <PatientQuickView
          patientId={quickViewPatientId}
          isOpen={!!quickViewPatientId}
          onClose={() => setQuickViewPatientId(null)}
        />
      </main>

      {/* Footer matching 12_queue_quick_bill_badge.jpg */}
      <footer className="shrink-0 border-t border-slate-200 bg-white py-1.5 px-6 text-[11px] text-slate-500 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <a href="#" className="hover:underline">Privacy Policy</a>
          <span>|</span>
          <a href="#" className="hover:underline">Terms of Use</a>
          <span>|</span>
          <a href="#" className="hover:underline">Contact Us</a>
        </div>
        <div>
          Copyright 2026 © Yro Systems Private Limited. All Rights Reserved.
        </div>
      </footer>
    </div>
  );
}

export default function OPVisitsPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-slate-50 flex items-center justify-center">
          <div className="animate-spin rounded-full h-10 w-10 border-4 border-slate-200 border-t-teal-600"></div>
        </div>
      }
    >
      <OPVisitsPageContent />
    </Suspense>
  );
}
