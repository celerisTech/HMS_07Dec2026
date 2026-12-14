'use client';

import React, { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import {
  Receipt, Calculator, CreditCard, History,
  AlertCircle, CheckCircle, Printer, Plus, X,
  Info, TrendingUp, Wallet, Pill, Activity, Stethoscope, Zap, Building, UserPlus, ChevronDown, ChevronRight,
  Scissors, Check, AlertTriangle, ShieldCheck, Sparkles, Filter, Search, RefreshCw, ArrowUpDown, Clock
} from 'lucide-react';
import { formatCurrency, formatDate } from '@/lib/utils/format';
import { toast } from 'sonner';
import { hmsStore } from '@/lib/services/store.service';

interface BillingTabProps {
  admission: any;
  daysAdmitted: number;
  onNavigateToDischarge?: () => void;
}

export default function BillingTab({ admission, daysAdmitted, onNavigateToDischarge }: BillingTabProps) {
  // ⚡ Read cached data immediately to eliminate loading lag and blocking spinners
  const cachedCalc = admission?.id ? hmsStore.get<any>(`ip_calc_${admission.id}`) : null;
  const cachedBill = admission?.id ? hmsStore.get<any>(`ip_bill_${admission.id}`) : null;
  const cachedAdvances = admission?.id ? hmsStore.get<any[]>(`ip_advances_${admission.id}`) : null;
  const cachedPackages = hmsStore.get<any[]>('ip_surgery_packages');
  const cachedIpBillReq = admission?.id ? hmsStore.get<any>(`ip_bill_req_${admission.id}`) : null;

  const [loading, setLoading] = useState(!cachedCalc);
  const [calculationData, setCalculationData] = useState<any>(() => cachedCalc);
  const [existingBill, setExistingBill] = useState<any>(() => cachedBill);
  const [advanceRequests, setAdvanceRequests] = useState<any[]>(() => cachedAdvances || []);
  const [expandedMedications, setExpandedMedications] = useState(false);
  const [medicationDetails, setMedicationDetails] = useState<any[]>([]);
  const [loadingMeds, setLoadingMeds] = useState(false);
  const [expandedDiagnostics, setExpandedDiagnostics] = useState(false);
  const [expandedDiagnosticExtras, setExpandedDiagnosticExtras] = useState(false);
  const [diagnosticDetails, setDiagnosticDetails] = useState<any[]>([]);
  const [loadingDiags, setLoadingDiags] = useState(false);
  const [expandedProcedures, setExpandedProcedures] = useState(false);
  const [procedureDetails, setProcedureDetails] = useState<any[]>([]);
  const [loadingProcedures, setLoadingProcedures] = useState(false);
  const [expandedConsultantVisits, setExpandedConsultantVisits] = useState(false);
  const [expandedBedsideEquipment, setExpandedBedsideEquipment] = useState(false);
  const [expandedIpProcedures, setExpandedIpProcedures] = useState(false);
  const [sendingToCashier, setSendingToCashier] = useState(false);
  const [billSent, setBillSent] = useState(false);
  const [ipBillRequest, setIpBillRequest] = useState<any>(() => cachedIpBillReq || null);
  const [showAdvanceModal, setShowAdvanceModal] = useState(false);
  const [advanceAmount, setAdvanceAmount] = useState('');
  const [requestingAdvance, setRequestingAdvance] = useState(false);

  // Surgery Package State
  const [showPackageModal, setShowPackageModal] = useState(false);
  const [showInclusionsModal, setShowInclusionsModal] = useState(false);
  const [availablePackages, setAvailablePackages] = useState<any[]>(() => cachedPackages || []);
  const [loadingPackages, setLoadingPackages] = useState(false);
  const [packageSearch, setPackageSearch] = useState('');
  const [applyingPackage, setApplyingPackage] = useState(false);

  const router = useRouter();

  useEffect(() => {
    fetchBillingData();
    fetchAvailablePackages();
  }, [admission.id]);

  const fetchAvailablePackages = async () => {
    if (!hmsStore.has('ip_surgery_packages')) {
      setLoadingPackages(true);
    }
    try {
      const res = await fetch('/api/surgery-packages?activeOnly=true');
      if (res.ok) {
        const data = await res.json();
        if (data.success && Array.isArray(data.data)) {
          setAvailablePackages(data.data);
          hmsStore.set('ip_surgery_packages', data.data, 300000); // 5 min cache
        }
      }
    } catch (e) {
      console.error('Error fetching available surgery packages:', e);
    } finally {
      setLoadingPackages(false);
    }
  };

  const fetchBillingData = async (forceSpinner = false) => {
    if (!cachedCalc || forceSpinner) {
      setLoading(true);
    }
    try {
      const [calcRes, billRes, advanceRes, ipBillRes] = await Promise.all([
        fetch(`/api/billing/ip/${admission.id}/calculate`),
        fetch(`/api/billing/ip/${admission.id}`),
        fetch(`/api/cashier/payment-requests?admissionId=${admission.id}&type=ADMISSION_ADVANCE&status=PAID`),
        fetch(`/api/cashier/payment-requests?admissionId=${admission.id}&type=IP_FINAL_BILL&status=ALL`)
      ]);

      if (calcRes.ok) {
        const data = await calcRes.json();
        if (data.success) {
          setCalculationData(data.data);
          hmsStore.set(`ip_calc_${admission.id}`, data.data, 60000); // 1 min cache
        }
      }

      if (billRes.ok) {
        const data = await billRes.json();
        if (data.success && data.data) {
          setExistingBill(data.data);
          hmsStore.set(`ip_bill_${admission.id}`, data.data, 60000);
        }
      }

      if (advanceRes.ok) {
        const data = await advanceRes.json();
        if (data.success) {
          setAdvanceRequests(data.data || []);
          hmsStore.set(`ip_advances_${admission.id}`, data.data || [], 60000);
        }
      }

      if (ipBillRes.ok) {
        const data = await ipBillRes.json();
        if (data.success && Array.isArray(data.data) && data.data.length > 0) {
          setIpBillRequest(data.data[0]);
          hmsStore.set(`ip_bill_req_${admission.id}`, data.data[0], 60000);
        }
      }
    } catch (error) {
      console.error('Error fetching billing data:', error);
      toast.error('Failed to load live stay billing calculations');
    } finally {
      setLoading(false);
    }
  };

  const handleApplySurgeryPackage = async (packageId: string | null) => {
    setApplyingPackage(true);
    try {
      const res = await fetch(`/api/ip/admissions/${admission.id}/surgery-package`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ surgeryPackageId: packageId })
      });
      const data = await res.json();
      if (data.success) {
        toast.success(packageId ? 'Predefined Surgery Package applied successfully!' : 'Reverted to Standard Itemized Billing');
        setShowPackageModal(false);
        hmsStore.delete(`ip_calc_${admission.id}`);
        fetchBillingData(true);
      } else {
        toast.error(data.error || 'Failed to update surgery package');
      }
    } catch (e) {
      console.error(e);
      toast.error('Network error updating surgery package');
    } finally {
      setApplyingPackage(false);
    }
  };

  const handlePrintBill = () => {
    if (existingBill) {
      window.location.href = `/billing/bills/${existingBill.id}`;
    }
  };

  const handleSendToCashier = async () => {
    const breakdown = hasSurgeryPackage && activePackage
      ? `Surgery Package: ${activePackage.packageName} (Agreed Rate: ₹${packagePrice.toLocaleString('en-IN')}) · Room Stay: Included · Treatment & OT: Included · Routine Meds & Consumables: Included${extraCharges > 0 ? ` · Extra: +₹${extraCharges.toLocaleString('en-IN')}` : ''}`
      : (calculationData?.breakdown
        ? Object.entries(calculationData.breakdown)
          .map(([, item]: [string, any]) => `${item.description}: ₹${parseFloat(item.amount).toFixed(0)}`)
          .join(' | ')
        : '');

    setBillSent(true);
    toast.success(`Bill sent to Cashier for ₹${balanceDue?.toLocaleString('en-IN')}`);

    fetch(`/api/billing/ip/${admission.id}/send-to-cashier`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        amount: balanceDue ?? 0,
        breakdown: breakdown,
        opVisitData: JSON.stringify(calculationData?.breakdown || {})
      })
    }).then(async (res) => {
      const data = await res.json();
      if (!res.ok || !data.success) {
        toast.error(data.error || 'Sync Failed: Bill could not be sent to cashier');
      }
    }).catch(() => {
      toast.error('Network Error: Bill sync failed');
    });
  };

  const handleRequestAdvance = async () => {
    if (!advanceAmount || parseFloat(advanceAmount) <= 0) {
      return toast.error('Please enter a valid amount');
    }

    const amount = parseFloat(advanceAmount);
    setShowAdvanceModal(false);
    setAdvanceAmount('');
    toast.success(`Advance request for ₹${amount.toLocaleString('en-IN')} sent to cashier`);

    fetch('/api/cashier/payment-requests', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        requestType: 'ADMISSION_ADVANCE',
        patientId: admission.patientId,
        patientName: `${admission.patient.firstName} ${admission.patient.lastName}`,
        admissionId: admission.id,
        amount: amount,
        doctorName: admission.doctor ? `Dr. ${admission.doctor.firstName} ${admission.doctor.lastName}` : 'N/A',
        notes: `IP Stay Advance for Bed ${admission.bedNumber || 'IP Room'}`
      })
    }).then(async (res) => {
      const data = await res.json();
      if (res.ok && data.success) {
        hmsStore.delete(`ip_advances_${admission.id}`);
        hmsStore.delete(`ip_calc_${admission.id}`);
        fetchBillingData();
      } else {
        toast.error(data.error || 'Sync Failed: Advance request failed');
      }
    }).catch((error) => {
      console.error('Error requesting advance:', error);
      toast.error('Network Error: Advance request sync failed');
    });
  };

  const handleToggleMedications = async () => {
    if (!expandedMedications && medicationDetails.length === 0) {
      setLoadingMeds(true);
      try {
        const res = await fetch(`/api/ip/admissions/${admission.id}/medications`);
        if (res.ok) {
          const data = await res.json();
          setMedicationDetails(Array.isArray(data) ? data : []);
        }
      } catch (e) {
        console.error('Failed to fetch medication details:', e);
      } finally {
        setLoadingMeds(false);
      }
    }
    setExpandedMedications(prev => !prev);
  };

  const handleToggleDiagnostics = async () => {
    if (!expandedDiagnostics && diagnosticDetails.length === 0) {
      setLoadingDiags(true);
      try {
        const res = await fetch(`/api/ip/admissions/${admission.id}/diagnostics`);
        if (res.ok) {
          const data = await res.json();
          const orders = Array.isArray(data) ? data : (Array.isArray(data?.data) ? data.data : []);
          const allItems = orders.flatMap((order: any) =>
            (order.items || []).map((item: any) => ({ ...item, orderId: order.id }))
          );
          setDiagnosticDetails(allItems);
        }
      } catch (e) {
        console.error('Failed to fetch diagnostic details:', e);
      } finally {
        setLoadingDiags(false);
      }
    }
    setExpandedDiagnostics(prev => !prev);
  };

  const handleToggleProcedures = async () => {
    if (!expandedProcedures && procedureDetails.length === 0) {
      setLoadingProcedures(true);
      try {
        const res = await fetch(`/api/ip/admissions/${admission.id}/procedures`);
        if (res.ok) {
          const data = await res.json();
          setProcedureDetails(Array.isArray(data) ? data : []);
        }
      } catch (e) {
        console.error('Failed to fetch procedure details:', e);
      } finally {
        setLoadingProcedures(false);
      }
    }
    setExpandedProcedures(prev => !prev);
  };

  const totalAdvancePaid = advanceRequests.reduce((sum, req) => sum + parseFloat(req.amount), 0);
  const ipBillPaid = ipBillRequest?.status === 'PAID' ? parseFloat(ipBillRequest.amount) : 0;
  const currentTotal = calculationData?.subtotal || 0;
  const balanceDue = Math.max(0, currentTotal - totalAdvancePaid - ipBillPaid);

  const hasSurgeryPackage = Boolean(calculationData?.hasSurgeryPackage);
  const activePackage = calculationData?.surgeryPackage;
  const packagePrice = calculationData?.packagePrice || 0;
  const extraCharges = calculationData?.extraCharges || 0;

  const filteredPackagesForModal = availablePackages.filter(p =>
    p.packageName.toLowerCase().includes(packageSearch.toLowerCase()) ||
    p.category.toLowerCase().includes(packageSearch.toLowerCase()) ||
    (p.inclusions && p.inclusions.toLowerCase().includes(packageSearch.toLowerCase()))
  );

  if (loading && !calculationData) {
    return (
      <div className="flex flex-col items-center justify-center p-12 bg-white rounded border border-slate-300">
        <div className="w-8 h-8 border-3 border-teal-700 border-t-transparent rounded-full animate-spin mb-3" />
        <p className="text-slate-600 font-bold text-xs uppercase tracking-wide">Loading Inpatient Stay Billing...</p>
      </div>
    );
  }

  return (
    <div className="space-y-2 text-slate-800 font-sans">

      {/* ── Top Surgery Package Strip in OP Theme ──────────────────── */}
      <div className="bg-white border border-slate-300 rounded p-2.5 shadow-2xs">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded bg-teal-50 text-teal-700 border border-teal-200 flex items-center justify-center shrink-0">
              <Scissors size={16} />
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <span className={`text-[10.5px] font-bold px-2 py-0.2 rounded border ${
                  hasSurgeryPackage
                    ? 'bg-teal-100 text-teal-900 border-teal-300'
                    : 'bg-slate-100 text-slate-700 border-slate-300'
                }`}>
                  {hasSurgeryPackage ? 'Predefined Surgery Package Applied' : 'Standard Itemized Billing'}
                </span>
                {hasSurgeryPackage && (
                  <span className="text-[10px] font-bold text-emerald-800 bg-emerald-50 border border-emerald-300 px-1.5 py-0.2 rounded flex items-center gap-1">
                    <Check size={10} /> Locked Package Price
                  </span>
                )}
              </div>
              <h3 className="font-bold text-slate-900 text-xs mt-0.5">
                {hasSurgeryPackage ? activePackage?.packageName : 'Standard Itemized Inpatient Stay Billing'}
              </h3>
              <p className="text-[11px] text-slate-500 hidden sm:block">
                {hasSurgeryPackage
                  ? `Agreed Package: ₹${packagePrice.toLocaleString('en-IN')} · Includes ${activePackage?.includedDays} Day Stay (${activePackage?.includedRoomType}) + Standard Consumables & Meds`
                  : 'Patient is billed on standard itemized fee-for-service. Select a surgery package to bill at an agreed rate.'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {hasSurgeryPackage ? (
              <>
                <button
                  type="button"
                  onClick={() => setShowInclusionsModal(true)}
                  className="px-2.5 py-1 bg-white hover:bg-slate-50 text-slate-700 rounded text-xs font-semibold transition flex items-center gap-1 border border-slate-300 shadow-2xs cursor-pointer"
                >
                  <ShieldCheck size={12} className="text-teal-700" />
                  <span>Inclusions</span>
                </button>
                <button
                  type="button"
                  onClick={() => setShowPackageModal(true)}
                  className="px-2.5 py-1 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded text-xs font-semibold transition flex items-center gap-1 border border-slate-300 cursor-pointer"
                >
                  <span>Change Package</span>
                </button>
              </>
            ) : (
              <button
                type="button"
                onClick={() => setShowPackageModal(true)}
                className="px-3 py-1 bg-[#ea580c] hover:bg-[#c2410c] text-white rounded text-xs font-bold transition flex items-center gap-1 shadow-xs cursor-pointer"
              >
                <Scissors size={12} />
                <span>Apply Surgery Package</span>
              </button>
            )}
          </div>
        </div>

        {/* Package Allowances Summary Strip */}
        {hasSurgeryPackage && activePackage && (
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 mt-2 pt-2 border-t border-slate-200 text-xs">
            <div className="bg-slate-50 p-1.5 rounded border border-slate-200">
              <span className="text-[10px] font-bold text-slate-500 uppercase block">Agreed Base Price</span>
              <span className="font-mono text-xs font-black text-teal-800">₹{packagePrice.toLocaleString('en-IN')}</span>
            </div>
            <div className="bg-slate-50 p-1.5 rounded border border-slate-200">
              <span className="text-[10px] font-bold text-slate-500 uppercase block">Included Stay</span>
              <span className="font-semibold text-slate-800 text-[11px]">{activePackage.includedDays} Days ({activePackage.includedRoomType})</span>
            </div>
            <div className="bg-slate-50 p-1.5 rounded border border-slate-200">
              <span className="text-[10px] font-bold text-slate-500 uppercase block">Medicines Limit</span>
              <span className="font-semibold text-slate-800 text-[11px]">
                {Number(activePackage.includedMedicinesLimit) > 0 ? `₹${Number(activePackage.includedMedicinesLimit).toLocaleString('en-IN')}` : 'Included'}
              </span>
            </div>
            <div className="bg-slate-50 p-1.5 rounded border border-slate-200">
              <span className="text-[10px] font-bold text-slate-500 uppercase block">Consumables Limit</span>
              <span className="font-semibold text-slate-800 text-[11px]">
                {Number(activePackage.includedConsumablesLimit) > 0 ? `₹${Number(activePackage.includedConsumablesLimit).toLocaleString('en-IN')}` : 'Included'}
              </span>
            </div>
            <div className="bg-slate-50 p-1.5 rounded border border-slate-200">
              <span className="text-[10px] font-bold text-slate-500 uppercase block">Billing Status</span>
              <span className={`text-[11px] font-bold flex items-center gap-1 ${extraCharges > 0 ? 'text-amber-700' : 'text-emerald-700'}`}>
                {extraCharges > 0 ? `Pkg + ₹${extraCharges.toLocaleString('en-IN')} Extra` : 'Fixed Package Locked'}
              </span>
            </div>
          </div>
        )}
      </div>

      {/* ── 3 Glanceable Summary Cards for Doctors, Nurses, and Cashiers ── */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
        {/* Card 1: Total Stay Charges */}
        <div className="bg-white border-2 border-teal-500 rounded p-3 shadow-2xs flex items-center justify-between">
          <div>
            <span className="text-[10px] font-extrabold uppercase tracking-wider text-teal-800 flex items-center gap-1.5">
              <span>🏠</span> Total IP Stay Costs (மொத்த கட்டணம்)
            </span>
            <div className="text-xl sm:text-2xl font-black font-mono text-slate-900 mt-0.5">
              {formatCurrency(currentTotal)}
            </div>
            <p className="text-[10.5px] text-slate-500 mt-0.5 font-medium">Room + Meds + Lab + Procedures</p>
          </div>
          <div className="w-10 h-10 rounded-full bg-teal-50 border border-teal-200 text-teal-700 flex items-center justify-center shrink-0">
            <Calculator size={20} />
          </div>
        </div>

        {/* Card 2: Advance Paid */}
        <div className="bg-white border-2 border-blue-500 rounded p-3 shadow-2xs flex items-center justify-between">
          <div>
            <span className="text-[10px] font-extrabold uppercase tracking-wider text-blue-800 flex items-center gap-1.5">
              <span>💳</span> Advance Paid (முன்பணம்)
            </span>
            <div className="text-xl sm:text-2xl font-black font-mono text-blue-700 mt-0.5">
              {formatCurrency(totalAdvancePaid + ipBillPaid)}
            </div>
            <p className="text-[10.5px] text-slate-500 mt-0.5 font-medium">
              {advanceRequests.length} receipt{advanceRequests.length !== 1 ? 's' : ''} logged at counter
            </p>
          </div>
          <div className="w-10 h-10 rounded-full bg-blue-50 border border-blue-200 text-blue-600 flex items-center justify-center shrink-0">
            <Wallet size={20} />
          </div>
        </div>

        {/* Card 3: Balance to Pay */}
        <div className={`bg-white border-2 rounded p-3 shadow-2xs flex items-center justify-between ${
          balanceDue > 0 ? 'border-amber-500 bg-amber-50/20' : 'border-emerald-500 bg-emerald-50/20'
        }`}>
          <div>
            <span className={`text-[10px] font-extrabold uppercase tracking-wider flex items-center gap-1.5 ${
              balanceDue > 0 ? 'text-amber-800' : 'text-emerald-800'
            }`}>
              <span>💰</span> Balance Due (நிலுவை தொகை)
            </span>
            <div className={`text-xl sm:text-2xl font-black font-mono mt-0.5 ${
              balanceDue > 0 ? 'text-amber-700' : 'text-emerald-700'
            }`}>
              {formatCurrency(balanceDue)}
            </div>
            <p className="text-[10.5px] text-slate-500 mt-0.5 font-medium">
              {balanceDue > 0 ? 'Pending to collect at discharge' : 'Fully settled / Nil balance'}
            </p>
          </div>
          <div className={`w-10 h-10 rounded-full border flex items-center justify-center shrink-0 ${
            balanceDue > 0 ? 'bg-amber-100 border-amber-300 text-amber-800' : 'bg-emerald-100 border-emerald-300 text-emerald-800'
          }`}>
            <Receipt size={20} />
          </div>
        </div>
      </div>

      {/* ── Main 2-Column Split Billing Workspace matching OP Style ── */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-2.5 items-start">

        {/* Left Column (8 cols): Charges Breakdown Table & Advance History */}
        <div className="lg:col-span-8 space-y-2">

          {/* Itemized Charges Table (Formatted like Manage OP visits table) */}
          <div className="bg-white border border-slate-300 rounded shadow-2xs overflow-hidden">
            <div className="px-3 py-1.5 bg-slate-100 border-b border-slate-300 flex items-center justify-between text-xs">
              <div className="flex items-center gap-2">
                <Calculator size={14} className="text-teal-700" />
                <h4 className="font-bold text-slate-900 uppercase tracking-wide text-xs">
                  {hasSurgeryPackage ? 'Predefined Surgery Package Billing' : 'Inpatient Stay Itemized Charges'}
                </h4>
              </div>
              <span className="text-[10.5px] font-bold text-teal-800 bg-teal-50 border border-teal-200 px-2 py-0.2 rounded font-mono">
                {hasSurgeryPackage ? 'Package Mode' : 'Itemized Mode'}
              </span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead className="bg-[#f8fafc] text-[11px] uppercase tracking-wider text-slate-700 font-bold border-b border-slate-300 select-none">
                  <tr>
                    <th className="py-2 px-3 text-center w-10">#</th>
                    <th className="py-2 px-3 min-w-[200px]">Particulars / Charge Head</th>
                    <th className="py-2 px-3 text-center min-w-[120px]">Units / Days</th>
                    <th className="py-2 px-3 text-center min-w-[140px]">Coverage / Rate</th>
                    <th className="py-2 px-3 text-right min-w-[120px]">Amount (₹)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 bg-white">
                  {calculationData?.breakdown && Object.entries(calculationData.breakdown)
                    .filter(([key, item]: [string, any]) => {
                      if (hasSurgeryPackage) {
                        if (key === 'surgeryPackage') return true;
                        return (!item.isIncluded && item.amount > 0) || Number(item.alreadyPaidAmount || 0) > 0;
                      }
                      return true;
                    })
                    .sort(([a], [b]) => {
                      const sortOrder = ['surgeryPackage', 'registrationFee', 'roomCharges', 'roomUpgrade', 'consultantVisits', 'bedsideEquipment', 'ipProcedures', 'procedures', 'medications', 'consumables', 'diagnostics', 'diagnosticExtras', 'nursingCharges', 'doctorFees'];
                      const idxA = sortOrder.indexOf(a);
                      const idxB = sortOrder.indexOf(b);
                      return (idxA === -1 ? 999 : idxA) - (idxB === -1 ? 999 : idxB);
                    })
                    .map(([key, item]: [string, any], index: number) => {
                      const isPkgCore = key === 'surgeryPackage';
                      const isIncluded = !isPkgCore && (item.isIncluded || (hasSurgeryPackage && item.amount === 0));
                      const isUpgrade = key === 'roomUpgrade';
                      const isExtra = hasSurgeryPackage ? (!isPkgCore && item.amount > 0) : Boolean(key === 'diagnosticExtras' || isUpgrade || item.isExtra);

                      return (
                        <React.Fragment key={key}>
                          <tr
                            className={`hover:bg-slate-50 transition-colors ${
                              index % 2 === 0 ? 'bg-white' : 'bg-[#fcfdfd]'
                            } ${
                              ['medications', 'diagnostics', 'diagnosticExtras', 'procedures', 'consultantVisits', 'bedsideEquipment', 'ipProcedures'].includes(key)
                                ? 'cursor-pointer hover:bg-teal-50/40'
                                : ''
                            }`}
                            onClick={
                              key === 'medications' ? handleToggleMedications
                                : key === 'diagnostics' ? handleToggleDiagnostics
                                : key === 'diagnosticExtras' ? () => setExpandedDiagnosticExtras(prev => !prev)
                                : key === 'procedures' ? handleToggleProcedures
                                : key === 'consultantVisits' ? () => setExpandedConsultantVisits(prev => !prev)
                                : key === 'bedsideEquipment' ? () => setExpandedBedsideEquipment(prev => !prev)
                                : key === 'ipProcedures' ? () => setExpandedIpProcedures(prev => !prev)
                                : undefined
                            }
                          >
                            <td className="py-2 px-3 text-center text-slate-500 font-mono text-[11px]">
                              {index + 1}
                            </td>
                            <td className="py-2 px-3">
                              <div className="flex items-center gap-2">
                                <div className="p-1 rounded bg-slate-100 text-slate-700 shrink-0">
                                  {key === 'surgeryPackage' && <Scissors size={12} className="text-teal-700" />}
                                  {key === 'registrationFee' && <UserPlus size={12} className="text-blue-700" />}
                                  {(key === 'roomCharges' || key === 'roomUpgrade') && <Building size={12} className="text-indigo-700" />}
                                  {key === 'medications' && <Pill size={12} className="text-amber-700" />}
                                  {(key === 'diagnostics' || key === 'diagnosticExtras' || key === 'bedsideEquipment') && <Activity size={12} className="text-purple-700" />}
                                  {(key === 'procedures' || key === 'consultantVisits' || key === 'ipProcedures') && <Stethoscope size={12} className="text-teal-700" />}
                                  {key === 'consumables' && <Zap size={12} className="text-emerald-700" />}
                                  {!['surgeryPackage', 'registrationFee', 'roomCharges', 'roomUpgrade', 'medications', 'diagnostics', 'diagnosticExtras', 'procedures', 'consultantVisits', 'bedsideEquipment', 'ipProcedures', 'consumables'].includes(key) && <Receipt size={12} />}
                                </div>
                                <div>
                                  <span className="font-bold text-slate-900 text-xs">
                                    {isPkgCore ? 'Agreed Surgery Package'
                                      : key === 'registrationFee' ? 'Inpatient Registration & Admission Fee'
                                      : key === 'roomCharges' ? 'Room Stay Allowance'
                                      : key === 'roomUpgrade' ? 'Room Category Upgrade (Extra)'
                                      : key === 'consultantVisits' ? 'Doctor Fee'
                                      : key === 'bedsideEquipment' ? 'Bedside Equipment Usage (Hourly)'
                                      : key === 'ipProcedures' ? 'IP Procedures (Qty / Hourly)'
                                      : key === 'procedures' ? 'Treatment & Procedures'
                                      : key === 'medications' ? 'Routine Inpatient Medications'
                                      : key === 'consumables' ? 'OT Consumables & Disposables'
                                      : key === 'diagnostics' ? 'Diagnostic Investigations'
                                      : key === 'diagnosticExtras' ? 'Extra Diagnostics (Non-Package)'
                                      : key.replace(/([A-Z])/g, ' $1')}
                                  </span>
                                  <p className="text-[10.5px] text-slate-500">{item.description}</p>
                                </div>
                                {['medications', 'diagnostics', 'diagnosticExtras', 'procedures', 'consultantVisits', 'bedsideEquipment', 'ipProcedures'].includes(key) && (
                                  <span className="text-slate-400 ml-auto">
                                    {key === 'medications' ? (expandedMedications ? <ChevronDown size={12} /> : <ChevronRight size={12} />)
                                      : key === 'diagnostics' ? (expandedDiagnostics ? <ChevronDown size={12} /> : <ChevronRight size={12} />)
                                      : key === 'diagnosticExtras' ? (expandedDiagnosticExtras ? <ChevronDown size={12} /> : <ChevronRight size={12} />)
                                      : key === 'procedures' ? (expandedProcedures ? <ChevronDown size={12} /> : <ChevronRight size={12} />)
                                      : key === 'consultantVisits' ? (expandedConsultantVisits ? <ChevronDown size={12} /> : <ChevronRight size={12} />)
                                      : key === 'bedsideEquipment' ? (expandedBedsideEquipment ? <ChevronDown size={12} /> : <ChevronRight size={12} />)
                                      : key === 'ipProcedures' ? (expandedIpProcedures ? <ChevronDown size={12} /> : <ChevronRight size={12} />)
                                      : null}
                                  </span>
                                )}
                              </div>
                            </td>
                            <td className="py-2 px-3 text-center text-slate-600 font-mono text-[11px]">
                              {key === 'roomCharges' ? `${daysAdmitted} Days`
                                : key === 'bedsideEquipment' ? `${Number(item.quantity || 0).toFixed(2)} Hrs`
                                : key === 'ipProcedures' ? `${Number(item.quantity || 0)} Logs`
                                : '—'}
                            </td>
                            <td className="py-2 px-3 text-center">
                              {isIncluded ? (
                                <span className="text-[10px] font-bold text-emerald-800 bg-emerald-50 border border-emerald-200 px-1.5 py-0.2 rounded">
                                  ✓ Covered in Package
                                </span>
                              ) : isExtra ? (
                                <span className="text-[10px] font-bold text-amber-800 bg-amber-50 border border-amber-200 px-1.5 py-0.2 rounded">
                                  Non-Package Extra
                                </span>
                              ) : (
                                <span className="text-[10.5px] text-slate-600 font-medium">Standard Tariff</span>
                              )}
                            </td>
                            <td className="py-2 px-3 text-right font-mono font-bold text-xs text-slate-900">
                              {isIncluded ? (
                                <span className="text-emerald-700 font-bold">₹0 (Included)</span>
                              ) : (
                                <div>
                                  <span>{formatCurrency(item.amount)}</span>
                                  {Number(item.alreadyPaidAmount || 0) > 0 && (
                                    <span className="block text-[10px] font-semibold text-emerald-700">
                                      Paid: {formatCurrency(item.alreadyPaidAmount)} (Not in Total)
                                    </span>
                                  )}
                                </div>
                              )}
                            </td>
                          </tr>

                          {key === 'bedsideEquipment' && expandedBedsideEquipment && (
                            <tr>
                              <td colSpan={5} className="bg-slate-50 p-2.5 border-y border-slate-200">
                                <div className="flex items-center justify-between text-[11px] font-bold text-teal-900 mb-1.5">
                                  <span className="flex items-center gap-1">
                                    <Activity size={11} className="text-purple-700" />
                                    <span>Bedside Equipment Usage Logs ({Array.isArray(item.items) ? item.items.length : 0})</span>
                                  </span>
                                  <span className="font-mono text-teal-800">
                                    Total: {formatCurrency(item.amount || 0)}
                                  </span>
                                </div>
                                {!Array.isArray(item.items) || item.items.length === 0 ? (
                                  <p className="text-[11px] text-slate-400 italic">No equipment usage logged.</p>
                                ) : (
                                  <div className="space-y-2">
                                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                                      {item.items.map((eq: any, idx: number) => (
                                        <div key={eq.id || idx} className="bg-white p-1.5 rounded border border-slate-200 text-xs flex justify-between items-center">
                                          <div>
                                            <span className="font-semibold text-slate-900">{eq.itemName}</span>
                                            <span className="text-[10px] text-slate-500 block">
                                              {eq.usageDate} · {eq.startTime} → {eq.endTime || 'Running'} ({Number(eq.totalHours || 0).toFixed(2)} hrs @ ₹{Number(eq.hourlyRate || 0)}/hr)
                                            </span>
                                          </div>
                                          <span className="font-mono font-bold text-slate-800">
                                            {formatCurrency(eq.totalAmount || 0)}
                                          </span>
                                        </div>
                                      ))}
                                    </div>
                                    {Array.isArray(item.itemSummary) && item.itemSummary.length > 0 && (
                                      <div className="pt-1.5 border-t border-slate-200 flex flex-wrap items-center gap-2 text-[11px]">
                                        <span className="font-bold text-slate-700">Item-wise Total:</span>
                                        {item.itemSummary.map((es: any, eIdx: number) => (
                                          <span key={eIdx} className="px-2 py-0.5 bg-white border border-teal-200 rounded font-semibold text-slate-800">
                                            {es.itemName} ({Number(es.totalHours).toFixed(2)} hrs): <strong className="font-mono text-teal-800">{formatCurrency(es.totalAmount || 0)}</strong>
                                          </span>
                                        ))}
                                      </div>
                                    )}
                                  </div>
                                )}
                              </td>
                            </tr>
                          )}

                          {key === 'ipProcedures' && expandedIpProcedures && (
                            <tr>
                              <td colSpan={5} className="bg-slate-50 p-2.5 border-y border-slate-200">
                                <div className="flex items-center justify-between text-[11px] font-bold text-teal-900 mb-1.5">
                                  <span className="flex items-center gap-1">
                                    <Stethoscope size={11} className="text-teal-700" />
                                    <span>IP Procedure Logs ({Array.isArray(item.items) ? item.items.length : 0})</span>
                                  </span>
                                  <span className="font-mono text-teal-800">
                                    Total: {formatCurrency(item.amount || 0)}
                                  </span>
                                </div>
                                {!Array.isArray(item.items) || item.items.length === 0 ? (
                                  <p className="text-[11px] text-slate-400 italic">No procedures logged.</p>
                                ) : (
                                  <div className="space-y-2">
                                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                                      {item.items.map((proc: any, idx: number) => (
                                        <div key={proc.id || idx} className="bg-white p-1.5 rounded border border-slate-200 text-xs flex justify-between items-center">
                                          <div>
                                            <span className="font-semibold text-slate-900">{proc.procedureName}</span>
                                            <span className="text-[10px] text-slate-500 block">
                                              {proc.usageDate} · {proc.billingType === 'HOURLY'
                                                ? `${proc.startTime || ''} → ${proc.endTime || 'Running'} (${Number(proc.totalHours || 0).toFixed(2)} hrs @ ₹${Number(proc.unitRate || 0)}/hr)`
                                                : `${Number(proc.quantity || 1)} Qty @ ₹${Number(proc.unitRate || 0)}/qty`}
                                            </span>
                                          </div>
                                          <span className="font-mono font-bold text-slate-800">
                                            {formatCurrency(proc.totalAmount || 0)}
                                          </span>
                                        </div>
                                      ))}
                                    </div>
                                    {Array.isArray(item.itemSummary) && item.itemSummary.length > 0 && (
                                      <div className="pt-1.5 border-t border-slate-200 flex flex-wrap items-center gap-2 text-[11px]">
                                        <span className="font-bold text-slate-700">Procedure-wise Total:</span>
                                        {item.itemSummary.map((ps: any, pIdx: number) => (
                                          <span key={pIdx} className="px-2 py-0.5 bg-white border border-teal-200 rounded font-semibold text-slate-800">
                                            {ps.procedureName} ({ps.billingType === 'HOURLY' ? `${Number(ps.totalHours || 0).toFixed(2)} hrs` : `${ps.totalQty} Qty`}): <strong className="font-mono text-teal-800">{formatCurrency(ps.totalAmount || 0)}</strong>
                                          </span>
                                        ))}
                                      </div>
                                    )}
                                  </div>
                                )}
                              </td>
                            </tr>
                          )}

                          {key === 'consultantVisits' && expandedConsultantVisits && (
                            <tr>
                              <td colSpan={5} className="bg-slate-50 p-2.5 border-y border-slate-200">
                                <div className="flex items-center justify-between text-[11px] font-bold text-teal-900 mb-1.5">
                                  <span className="flex items-center gap-1">
                                    <Stethoscope size={11} className="text-teal-700" />
                                    <span>Consultant Doctor Visits ({Array.isArray(item.items) ? item.items.length : 0})</span>
                                  </span>
                                  <span className="font-mono text-teal-800">
                                    Total: {formatCurrency(item.amount || 0)}
                                  </span>
                                </div>
                                {!Array.isArray(item.items) || item.items.length === 0 ? (
                                  <p className="text-[11px] text-slate-400 italic">No consultant visits recorded.</p>
                                ) : (
                                  <div className="space-y-2">
                                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                                      {item.items.map((v: any, idx: number) => (
                                        <div key={v.id || idx} className="bg-white p-1.5 rounded border border-slate-200 text-xs flex justify-between items-center">
                                          <div>
                                            <span className="font-semibold text-slate-900">{v.doctorName}</span>
                                            <span className="text-[10px] text-slate-500 block">
                                              {v.specialization || 'Consultant'} · Day {v.dayNumber || 1} ({v.visitDate}{v.visitTime ? ` ${v.visitTime}` : ''})
                                            </span>
                                          </div>
                                          <span className="font-mono font-bold text-slate-800">
                                            {formatCurrency(v.fee || 0)}
                                          </span>
                                        </div>
                                      ))}
                                    </div>
                                    {Array.isArray(item.doctorSummary) && item.doctorSummary.length > 0 && (
                                      <div className="pt-1.5 border-t border-slate-200 flex flex-wrap items-center gap-2 text-[11px]">
                                        <span className="font-bold text-slate-700">Doctor-wise Total:</span>
                                        {item.doctorSummary.map((ds: any, dIdx: number) => (
                                          <span key={dIdx} className="px-2 py-0.5 bg-white border border-teal-200 rounded font-semibold text-slate-800">
                                            {ds.doctorName} ({ds.visitsCount}×): <strong className="font-mono text-teal-800">{formatCurrency(ds.totalFee || 0)}</strong>
                                          </span>
                                        ))}
                                      </div>
                                    )}
                                  </div>
                                )}
                              </td>
                            </tr>
                          )}

                          {key === 'ipProcedures' && expandedIpProcedures && (
                            <tr>
                              <td colSpan={5} className="bg-slate-50 p-2.5 border-y border-slate-200">
                                <div className="flex items-center justify-between text-[11px] font-bold text-teal-900 mb-1.5">
                                  <span className="flex items-center gap-1">
                                    <Stethoscope size={11} className="text-teal-700" />
                                    <span>IP Procedure Logs ({Array.isArray(item.items) ? item.items.length : 0})</span>
                                  </span>
                                  <span className="font-mono text-teal-800">
                                    Total: {formatCurrency(item.amount || 0)}
                                  </span>
                                </div>
                                {!Array.isArray(item.items) || item.items.length === 0 ? (
                                  <p className="text-[11px] text-slate-400 italic">No procedures logged.</p>
                                ) : (
                                  <div className="space-y-2">
                                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                                      {item.items.map((proc: any, idx: number) => (
                                        <div key={proc.id || idx} className="bg-white p-1.5 rounded border border-slate-200 text-xs flex justify-between items-center">
                                          <div>
                                            <span className="font-semibold text-slate-900">{proc.procedureName}</span>
                                            <span className="text-[10px] text-slate-500 block">
                                              {proc.usageDate} · {proc.billingType === 'HOURLY'
                                                ? `${proc.startTime || ''} → ${proc.endTime || 'Running'} (${Number(proc.totalHours || 0).toFixed(2)} hrs @ ₹${Number(proc.unitRate || 0)}/hr)`
                                                : `${Number(proc.quantity || 1)} Qty @ ₹${Number(proc.unitRate || 0)}/qty`}
                                            </span>
                                          </div>
                                          <span className="font-mono font-bold text-slate-800">
                                            {formatCurrency(proc.totalAmount || 0)}
                                          </span>
                                        </div>
                                      ))}
                                    </div>
                                    {Array.isArray(item.itemSummary) && item.itemSummary.length > 0 && (
                                      <div className="pt-1.5 border-t border-slate-200 flex flex-wrap items-center gap-2 text-[11px]">
                                        <span className="font-bold text-slate-700">Procedure-wise Total:</span>
                                        {item.itemSummary.map((ps: any, pIdx: number) => (
                                          <span key={pIdx} className="px-2 py-0.5 bg-white border border-teal-200 rounded font-semibold text-slate-800">
                                            {ps.procedureName} ({ps.billingType === 'HOURLY' ? `${Number(ps.totalHours || 0).toFixed(2)} hrs` : `${ps.totalQty} Qty`}): <strong className="font-mono text-teal-800">{formatCurrency(ps.totalAmount || 0)}</strong>
                                          </span>
                                        ))}
                                      </div>
                                    )}
                                  </div>
                                )}
                              </td>
                            </tr>
                          )}

                          {/* Nested Sub-Items when Expanded */}
                          {key === 'medications' && expandedMedications && (
                            <tr>
                              <td colSpan={5} className="bg-slate-50 p-2.5 border-y border-slate-200">
                                <div className="text-[11px] font-bold text-amber-900 mb-1 flex items-center gap-1">
                                  <Pill size={11} className="text-amber-700" />
                                  <span>Prescribed Inpatient Medications ({medicationDetails.length})</span>
                                </div>
                                {loadingMeds ? (
                                  <p className="text-[11px] text-slate-400">Loading medications...</p>
                                ) : medicationDetails.length === 0 ? (
                                  <p className="text-[11px] text-slate-400 italic">No medications recorded yet.</p>
                                ) : (
                                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                                    {medicationDetails.map((med: any) => (
                                      <div key={med.id} className="bg-white p-1.5 rounded border border-slate-200 text-xs flex justify-between items-center">
                                        <div>
                                          <span className="font-semibold text-slate-900">{med.medicineName}</span>
                                          <span className="text-[10px] text-slate-500 block">{med.dosage} · {med.frequency}</span>
                                        </div>
                                        <span className="font-mono font-bold text-slate-800">
                                          {med.cost ? formatCurrency(med.cost) : 'Included'}
                                        </span>
                                      </div>
                                    ))}
                                  </div>
                                )}
                              </td>
                            </tr>
                          )}

                          {key === 'diagnostics' && expandedDiagnostics && (() => {
                            const diagList = diagnosticDetails.length > 0
                              ? diagnosticDetails
                              : (Array.isArray(item.items) ? item.items : (Array.isArray(item.includedItems) ? item.includedItems : []));
                            return (
                              <tr>
                                <td colSpan={5} className="bg-slate-50 p-2.5 border-y border-slate-200">
                                  <div className="text-[11px] font-bold text-purple-900 mb-1 flex items-center gap-1">
                                    <Activity size={11} className="text-purple-700" />
                                    <span>Diagnostic Investigations ({diagList.length})</span>
                                  </div>
                                  {loadingDiags && diagList.length === 0 ? (
                                    <p className="text-[11px] text-slate-400">Loading diagnostics...</p>
                                  ) : diagList.length === 0 ? (
                                    <p className="text-[11px] text-slate-400 italic">No tests recorded.</p>
                                  ) : (
                                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                                      {diagList.map((diag: any, idx: number) => {
                                        const isPaid = diag.status === 'BILLED' || Boolean(diag.isPaid);
                                        return (
                                          <div key={diag.id || idx} className="bg-white p-1.5 rounded border border-slate-200 text-xs flex justify-between items-center gap-2">
                                            <div className="min-w-0">
                                              <span className="font-semibold text-slate-900 truncate block">{diag.bodyPart || diag.scanType}</span>
                                              <span className="text-[10px] text-slate-500 uppercase block">{diag.scanType}</span>
                                            </div>
                                            <div className="text-right shrink-0">
                                              <span className={`font-mono font-bold block ${isPaid ? 'text-slate-500 line-through' : 'text-slate-800'}`}>
                                                {diag.cost ? formatCurrency(diag.cost) : 'No fee'}
                                              </span>
                                              {isPaid && (
                                                <span className="inline-block text-[9.5px] font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 px-1.5 py-0.2 rounded">
                                                  Already Paid (Not in Total)
                                                </span>
                                              )}
                                            </div>
                                          </div>
                                        );
                                      })}
                                    </div>
                                  )}
                                </td>
                              </tr>
                            );
                          })()}

                          {key === 'diagnosticExtras' && expandedDiagnosticExtras && (() => {
                            const extraList = Array.isArray(item.extraItems) ? item.extraItems : [];
                            return (
                              <tr>
                                <td colSpan={5} className="bg-slate-50 p-2.5 border-y border-slate-200">
                                  <div className="text-[11px] font-bold text-purple-900 mb-1 flex items-center gap-1">
                                    <Activity size={11} className="text-purple-700" />
                                    <span>Extra Diagnostics (Non-Package) ({extraList.length})</span>
                                  </div>
                                  {extraList.length === 0 ? (
                                    <p className="text-[11px] text-slate-400 italic">No extra diagnostics recorded.</p>
                                  ) : (
                                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                                      {extraList.map((diag: any, idx: number) => {
                                        const isPaid = diag.status === 'BILLED' || Boolean(diag.isPaid);
                                        return (
                                          <div key={diag.id || idx} className="bg-white p-1.5 rounded border border-slate-200 text-xs flex justify-between items-center gap-2">
                                            <div className="min-w-0">
                                              <span className="font-semibold text-slate-900 truncate block">{diag.bodyPart || diag.scanType}</span>
                                              <span className="text-[10px] text-slate-500 uppercase block">{diag.scanType}</span>
                                            </div>
                                            <div className="text-right shrink-0">
                                              <span className={`font-mono font-bold block ${isPaid ? 'text-slate-500 line-through' : 'text-slate-800'}`}>
                                                {diag.cost ? formatCurrency(diag.cost) : 'No fee'}
                                              </span>
                                              {isPaid && (
                                                <span className="inline-block text-[9.5px] font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 px-1.5 py-0.2 rounded">
                                                  Already Paid (Not in Total)
                                                </span>
                                              )}
                                            </div>
                                          </div>
                                        );
                                      })}
                                    </div>
                                  )}
                                </td>
                              </tr>
                            );
                          })()}
                        </React.Fragment>
                      );
                    })}
                </tbody>
                <tfoot className="bg-[#f8fafc] border-t-2 border-slate-300 font-bold text-xs">
                  <tr>
                    <td colSpan={4} className="py-2.5 px-3 text-right uppercase tracking-wider text-slate-700">
                      Total Inpatient Stay Costs:
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono font-black text-slate-900 text-sm">
                      {formatCurrency(currentTotal)}
                    </td>
                  </tr>
                </tfoot>
              </table>
            </div>
          </div>

          {/* Payment & Advance History Table (styled in OP theme) */}
          <div className="bg-white border border-slate-300 rounded shadow-2xs overflow-hidden">
            <div className="px-3 py-1.5 bg-slate-100 border-b border-slate-300 flex items-center justify-between text-xs">
              <div className="flex items-center gap-1.5">
                <History size={13} className="text-emerald-700" />
                <h4 className="font-bold text-slate-900 uppercase tracking-wide text-xs">
                  Payment & Advance History
                </h4>
              </div>
              <button
                type="button"
                onClick={() => setShowAdvanceModal(true)}
                className="px-2.5 py-0.5 bg-[#ca8a04] hover:bg-[#a16207] text-white rounded text-xs font-bold transition flex items-center gap-1 shadow-2xs cursor-pointer"
              >
                <Plus size={11} />
                <span>Request Advance</span>
              </button>
            </div>

            <div className="overflow-x-auto">
              {advanceRequests.length > 0 ? (
                <table className="w-full text-left border-collapse text-xs">
                  <thead className="bg-[#f8fafc] text-[10.5px] uppercase tracking-wider text-slate-700 font-bold border-b border-slate-300 select-none">
                    <tr>
                      <th className="py-1.5 px-3">Date</th>
                      <th className="py-1.5 px-3">Reference No</th>
                      <th className="py-1.5 px-3">Payment Mode</th>
                      <th className="py-1.5 px-3 text-right">Amount (₹)</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 bg-white">
                    {advanceRequests.map((req: any, idx: number) => (
                      <tr key={req.id} className={idx % 2 === 0 ? 'bg-white' : 'bg-slate-50/50'}>
                        <td className="py-1.5 px-3 font-mono text-[11px] text-slate-600">{formatDate(req.createdAt)}</td>
                        <td className="py-1.5 px-3 font-bold text-slate-900">{req.requestNumber}</td>
                        <td className="py-1.5 px-3">
                          <span className="text-[10px] font-bold px-1.5 py-0.2 bg-slate-100 text-slate-700 rounded border border-slate-200">
                            {req.paymentMode || 'Cash'}
                          </span>
                        </td>
                        <td className="py-1.5 px-3 text-right font-mono font-bold text-slate-900">
                          {formatCurrency(req.amount)}
                        </td>
                      </tr>
                    ))}
                    <tr className="bg-emerald-50/50 border-t border-emerald-200 font-bold text-xs">
                      <td colSpan={3} className="py-2 px-3 text-right text-emerald-800 uppercase tracking-wide">
                        Total Advance Paid:
                      </td>
                      <td className="py-2 px-3 text-right font-mono font-black text-emerald-800">
                        {formatCurrency(totalAdvancePaid)}
                      </td>
                    </tr>
                  </tbody>
                </table>
              ) : (
                <div className="py-5 text-center text-slate-400 text-xs">
                  <Wallet size={20} className="mx-auto mb-1 text-slate-300" />
                  <p>No advance receipts logged yet for this admission.</p>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Right Column (4 cols): Financial Summary & Cashier Actions */}
        <div className="lg:col-span-4 space-y-2">
          <div className="bg-white border border-slate-300 rounded shadow-2xs overflow-hidden">
            {/* Header matching OP Overall Bill */}
            <div className="bg-[#581c87] text-white px-3 py-2 flex items-center justify-between">
              <div className="flex items-center gap-1.5">
                <Receipt size={14} className="text-purple-200" />
                <h4 className="text-xs font-bold uppercase tracking-wide">
                  Financial Summary
                </h4>
              </div>
              <span className="text-[10px] bg-white/20 px-1.5 py-0.2 rounded font-mono font-bold">
                IP Bill
              </span>
            </div>

            <div className="p-3 space-y-2.5 text-xs">
              {hasSurgeryPackage && (
                <div className="flex justify-between items-center bg-teal-50 p-2 rounded border border-teal-200">
                  <span className="font-semibold text-teal-950">Package Rate</span>
                  <span className="font-mono font-bold text-teal-950">{formatCurrency(packagePrice)}</span>
                </div>
              )}

              {hasSurgeryPackage && extraCharges > 0 && (
                <div className="flex justify-between items-center bg-amber-50 p-2 rounded border border-amber-200">
                  <span className="font-semibold text-amber-950">Extra Non-Package</span>
                  <span className="font-mono font-bold text-amber-950">+{formatCurrency(extraCharges)}</span>
                </div>
              )}

              <div className="space-y-1.5 border-b border-slate-200 pb-2">
                <div className="flex justify-between items-center text-slate-600">
                  <span>Total Stay Charges</span>
                  <span className="font-mono font-bold text-slate-900">{formatCurrency(currentTotal)}</span>
                </div>

                <div className="flex justify-between items-center text-emerald-700">
                  <span>Advances Paid</span>
                  <span className="font-mono font-bold">-{formatCurrency(totalAdvancePaid)}</span>
                </div>

                {ipBillPaid > 0 && (
                  <div className="flex justify-between items-center text-emerald-700">
                    <span>IP Bill Paid</span>
                    <span className="font-mono font-bold">-{formatCurrency(ipBillPaid)}</span>
                  </div>
                )}
              </div>

              {/* Net Balance Due Box */}
              <div className="bg-slate-50 border border-slate-300 rounded p-2.5 text-center">
                <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider block">
                  Net Balance Due
                </span>
                <span className={`text-xl font-black font-mono block my-0.5 ${
                  balanceDue > 0 ? 'text-[#b91c1c]' : 'text-emerald-700'
                }`}>
                  {formatCurrency(balanceDue)}
                </span>
                <span className="text-[10px] text-slate-400 italic block">
                  To be collected at hospital cashier counter
                </span>
              </div>

              {/* Action Buttons in OP Palette */}
              <div className="space-y-1.5 pt-1">
                {existingBill ? (
                  <button
                    type="button"
                    onClick={handlePrintBill}
                    className="w-full flex items-center justify-center gap-1.5 py-1.5 bg-[#475569] hover:bg-[#334155] text-white rounded text-xs font-bold transition shadow-xs cursor-pointer"
                  >
                    <Printer size={13} />
                    <span>View & Print Inpatient Bill</span>
                  </button>
                ) : (
                  <>
                    {ipBillRequest?.status === 'PAID' ? (
                      <div className="p-2 bg-emerald-50 border border-emerald-300 rounded text-xs space-y-1">
                        <div className="flex items-center gap-1.5 text-emerald-800 font-bold">
                          <CheckCircle size={14} className="text-emerald-600" />
                          <span>Bill Paid in Full</span>
                        </div>
                        <p className="text-[10.5px] text-emerald-700">
                          Collected: {formatCurrency(parseFloat(ipBillRequest.amount))} · Ref: {ipBillRequest.requestNumber}
                        </p>
                        {admission.status !== 'discharged' && (
                          <button
                            type="button"
                            onClick={() => {
                              if (onNavigateToDischarge) onNavigateToDischarge();
                            }}
                            className="w-full mt-1.5 py-1.5 bg-[#16a34a] hover:bg-[#15803d] text-white rounded text-xs font-bold transition flex items-center justify-center gap-1 shadow-xs cursor-pointer"
                          >
                            <CheckCircle size={13} />
                            <span>Proceed to Discharge Summary</span>
                          </button>
                        )}
                      </div>
                    ) : ipBillRequest?.status === 'PENDING' ? (
                      <div className="p-2 bg-amber-50 border border-amber-300 rounded text-xs">
                        <p className="font-bold text-amber-900">Awaiting Cashier Payment</p>
                        <p className="text-[11px] text-amber-700 mt-0.5">
                          Ref: {ipBillRequest.requestNumber} · {formatCurrency(parseFloat(ipBillRequest.amount))}
                        </p>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={handleSendToCashier}
                        disabled={sendingToCashier || currentTotal <= 0}
                        className="w-full flex items-center justify-center gap-1.5 py-2 bg-[#581c87] hover:bg-[#4c1d95] text-white rounded text-xs font-bold transition shadow-xs cursor-pointer disabled:opacity-50"
                      >
                        <CreditCard size={14} />
                        <span>{sendingToCashier ? 'Sending...' : 'Send Bill To Cashier'}</span>
                      </button>
                    )}
                  </>
                )}

                <button
                  type="button"
                  onClick={() => setShowAdvanceModal(true)}
                  className="w-full flex items-center justify-center gap-1.5 py-1.5 bg-[#ca8a04] hover:bg-[#a16207] text-white rounded text-xs font-bold transition shadow-xs cursor-pointer"
                >
                  <Plus size={13} />
                  <span>Request Advance Payment</span>
                </button>

                {hasSurgeryPackage && (
                  <button
                    type="button"
                    onClick={() => setShowInclusionsModal(true)}
                    className="w-full flex items-center justify-center gap-1.5 py-1.5 bg-white hover:bg-slate-50 text-slate-700 border border-slate-300 rounded text-xs font-semibold transition cursor-pointer"
                  >
                    <ShieldCheck size={13} className="text-teal-700" />
                    <span>View Package Coverage Policy</span>
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* ── Modal: Select Surgery Billing Package (OP Theme) ───────── */}
      {showPackageModal && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-xs z-50 flex items-center justify-center p-3 animate-in fade-in duration-150">
          <div className="bg-white rounded-lg w-full max-w-2xl max-h-[90vh] shadow-xl flex flex-col border border-slate-300 overflow-hidden">
            {/* Header */}
            <div className="px-4 py-2.5 bg-[#581c87] text-white flex justify-between items-center">
              <div className="flex items-center gap-1.5">
                <Scissors size={15} className="text-purple-200" />
                <h3 className="font-bold text-xs uppercase tracking-wide">
                  Select Predefined Surgery Package
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setShowPackageModal(false)}
                className="text-white/80 hover:text-white p-0.5 rounded cursor-pointer"
              >
                <X size={15} />
              </button>
            </div>

            {/* Search */}
            <div className="p-2.5 border-b border-slate-200 bg-slate-50">
              <div className="relative">
                <Search size={13} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  value={packageSearch}
                  onChange={(e) => setPackageSearch(e.target.value)}
                  placeholder="Search surgery packages (Cataract, Appendectomy, Hernia...)"
                  className="w-full pl-7 pr-3 py-1 text-xs bg-white border border-slate-300 rounded text-slate-900 focus:outline-none focus:border-teal-600"
                  autoFocus
                />
              </div>
            </div>

            {/* Package Cards List */}
            <div className="p-3 overflow-y-auto space-y-2 max-h-[55vh]">
              {loadingPackages ? (
                <div className="py-8 text-center text-xs text-slate-500">Loading packages...</div>
              ) : filteredPackagesForModal.length === 0 ? (
                <div className="py-8 text-center text-xs text-slate-500">No matching surgery packages found.</div>
              ) : (
                filteredPackagesForModal.map(pkg => {
                  const isSelected = activePackage?.id === pkg.id;
                  return (
                    <div
                      key={pkg.id}
                      onClick={() => handleApplySurgeryPackage(pkg.id)}
                      className={`p-2.5 border rounded transition cursor-pointer flex flex-col sm:flex-row sm:items-center justify-between gap-2 ${
                        isSelected
                          ? 'bg-teal-50 border-teal-600 shadow-2xs ring-1 ring-teal-600'
                          : 'bg-white border-slate-200 hover:border-teal-500 hover:bg-slate-50'
                      }`}
                    >
                      <div className="flex-1">
                        <div className="flex items-center gap-1.5 mb-0.5 flex-wrap">
                          <span className="px-1.5 py-0.2 text-[9.5px] font-bold uppercase bg-slate-100 text-slate-800 border border-slate-200 rounded">
                            {pkg.category}
                          </span>
                          <span className="text-[10px] text-slate-500">
                            {pkg.includedDays} Day Stay · {pkg.includedRoomType || 'General Ward'}
                          </span>
                          {isSelected && (
                            <span className="text-[9.5px] font-bold text-teal-800 bg-teal-100 border border-teal-300 px-1 py-0.2 rounded">
                              Assigned
                            </span>
                          )}
                        </div>
                        <h5 className="font-bold text-slate-900 text-xs">{pkg.packageName}</h5>
                        {pkg.inclusions && (
                          <p className="text-[10.5px] text-slate-600 line-clamp-1">
                            <strong className="text-emerald-700">Includes:</strong> {pkg.inclusions}
                          </p>
                        )}
                      </div>

                      <div className="text-right shrink-0 flex sm:flex-col items-center sm:items-end justify-between">
                        <span className="font-mono text-sm font-black text-teal-800">
                          ₹{Number(pkg.packagePrice).toLocaleString('en-IN')}
                        </span>
                        <button
                          type="button"
                          disabled={applyingPackage}
                          className={`mt-1 px-2.5 py-0.5 text-xs font-bold rounded transition cursor-pointer ${
                            isSelected
                              ? 'bg-teal-700 text-white'
                              : 'bg-white text-teal-700 border border-teal-300 hover:bg-teal-50'
                          }`}
                        >
                          {isSelected ? 'Applied' : 'Select'}
                        </button>
                      </div>
                    </div>
                  );
                })
              )}
            </div>

            {/* Footer */}
            <div className="px-4 py-2 bg-slate-100 border-t border-slate-200 flex justify-between items-center text-xs">
              <button
                type="button"
                onClick={() => handleApplySurgeryPackage(null)}
                className="text-slate-600 hover:text-slate-900 underline font-semibold cursor-pointer"
              >
                Revert to Standard Itemized Billing
              </button>
              <button
                type="button"
                onClick={() => setShowPackageModal(false)}
                className="px-3 py-1 bg-white hover:bg-slate-50 text-slate-700 border border-slate-300 rounded font-semibold cursor-pointer"
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ── Modal: Package Inclusions (OP Theme) ───────────────────── */}
      {showInclusionsModal && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-xs z-50 flex items-center justify-center p-3 animate-in fade-in duration-150">
          <div className="bg-white rounded-lg w-full max-w-xl max-h-[85vh] shadow-xl flex flex-col border border-slate-300 overflow-hidden">
            <div className="px-4 py-2.5 bg-[#581c87] text-white flex justify-between items-center">
              <div>
                <h3 className="font-bold text-xs uppercase tracking-wide">
                  Package Coverage Policy
                </h3>
                <p className="text-[10px] text-purple-200">
                  {activePackage?.packageName} (₹{packagePrice.toLocaleString('en-IN')})
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowInclusionsModal(false)}
                className="text-white/80 hover:text-white p-0.5 rounded cursor-pointer"
              >
                <X size={15} />
              </button>
            </div>

            <div className="p-4 overflow-y-auto space-y-3 text-xs">
              <div className="p-2.5 bg-teal-50 border border-teal-200 rounded flex justify-between items-center">
                <div>
                  <span className="text-[10px] font-bold text-teal-800 uppercase block">Agreed Procedure Fee</span>
                  <h5 className="font-bold text-teal-950 text-sm">{activePackage?.packageName}</h5>
                </div>
                <span className="text-xl font-black text-teal-800 font-mono">₹{packagePrice.toLocaleString('en-IN')}</span>
              </div>

              <div className="space-y-1">
                <span className="font-bold text-slate-700 uppercase tracking-wide text-[10.5px] block">Inclusions</span>
                <p className="text-slate-700 p-2 bg-slate-50 border border-slate-200 rounded leading-relaxed">
                  {activePackage?.inclusions || 'All routine stay, doctor fees, OT consumables, and baseline medications included.'}
                </p>
              </div>

              {activePackage?.exclusions && (
                <div className="space-y-1">
                  <span className="font-bold text-slate-700 uppercase tracking-wide text-[10.5px] block">Exclusions</span>
                  <p className="text-slate-700 p-2 bg-slate-50 border border-slate-200 rounded leading-relaxed">
                    {activePackage.exclusions}
                  </p>
                </div>
              )}
            </div>

            <div className="px-4 py-2 bg-slate-100 border-t border-slate-200 flex justify-end">
              <button
                type="button"
                onClick={() => setShowInclusionsModal(false)}
                className="px-3 py-1 bg-teal-700 hover:bg-teal-800 text-white rounded text-xs font-bold cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ── Modal: Advance Amount Request (OP Theme) ───────────────── */}
      {showAdvanceModal && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-xs z-50 flex items-center justify-center p-3 animate-in fade-in duration-150">
          <div className="bg-white rounded-lg shadow-xl w-full max-w-sm overflow-hidden border border-slate-300">
            <div className="px-4 py-2.5 bg-[#ca8a04] text-white flex items-center justify-between">
              <h3 className="font-bold text-xs uppercase tracking-wide">Request Advance Payment</h3>
              <button
                type="button"
                onClick={() => setShowAdvanceModal(false)}
                className="text-white/80 hover:text-white p-0.5 rounded cursor-pointer"
              >
                <X size={15} />
              </button>
            </div>

            <div className="p-3.5 space-y-2.5">
              <div className="p-2 bg-slate-50 border border-slate-200 rounded text-xs text-slate-700 leading-relaxed">
                Sends a collection request to cashier. Once paid, stay balance updates automatically.
              </div>

              <div>
                <label className="block text-[10.5px] font-bold text-slate-700 uppercase tracking-wide mb-1">
                  Advance Amount (₹) <span className="text-red-500">*</span>
                </label>
                <div className="relative">
                  <div className="absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-500 font-bold text-xs">₹</div>
                  <input
                    type="number"
                    placeholder="e.g. 5000"
                    className="w-full bg-white border border-slate-300 rounded pl-6 pr-3 py-1.5 font-mono font-bold text-slate-900 text-xs focus:outline-none focus:border-amber-600"
                    value={advanceAmount}
                    onChange={(e) => setAdvanceAmount(e.target.value)}
                    autoFocus
                  />
                </div>
              </div>
            </div>

            <div className="px-4 py-2 bg-slate-100 border-t border-slate-200 flex justify-end gap-1.5">
              <button
                type="button"
                onClick={() => setShowAdvanceModal(false)}
                className="px-3 py-1 text-xs font-semibold text-slate-700 bg-white border border-slate-300 rounded hover:bg-slate-50 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleRequestAdvance}
                disabled={requestingAdvance || !advanceAmount}
                className="px-3 py-1 text-xs font-bold bg-[#ca8a04] hover:bg-[#a16207] text-white rounded disabled:opacity-50 cursor-pointer"
              >
                Send Request
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
