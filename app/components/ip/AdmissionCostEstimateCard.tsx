'use client';

import React, { useState, useEffect, useMemo } from 'react';
import { Calculator, Bed } from 'lucide-react';
import { formatCurrency } from '@/lib/utils/format';

export interface AdmissionCostEstimateCardProps {
  admissionDate?: string;
  expectedDischargeDate?: string | null;
  wardName?: string | null;
  dailyRoomCharge?: number | string | null;
  dailyDoctorCharge?: number | string | null;
  dailyNursingCharge?: number | string | null;
  dailyBioMedicalCharge?: number | string | null;
  doctorName?: string | null;
  selectedBedNumber?: string | null;
  selectedPackage?: {
    id: string;
    packageName: string;
    packagePrice: number | string;
    includedDays?: number;
  } | null;
  onTotalEstimateChange?: (total: number) => void;
  className?: string;
}

export default function AdmissionCostEstimateCard({
  admissionDate,
  expectedDischargeDate,
  wardName,
  dailyRoomCharge = 0,
  dailyDoctorCharge = 0,
  dailyNursingCharge = 0,
  dailyBioMedicalCharge = 0,
  doctorName,
  selectedBedNumber,
  selectedPackage,
  onTotalEstimateChange,
  className = ''
}: AdmissionCostEstimateCardProps) {
  // 1. Calculate Stay Days
  const stayDays = useMemo(() => {
    let days = 1;
    if (admissionDate && expectedDischargeDate) {
      const start = new Date(admissionDate).getTime();
      const end = new Date(expectedDischargeDate).getTime();
      const diffDays = Math.ceil((end - start) / (1000 * 60 * 60 * 24));
      days = Math.max(1, isNaN(diffDays) ? 1 : diffDays);
    }
    return days;
  }, [admissionDate, expectedDischargeDate]);

  // 2. Combined Daily Tariff (Room + Doctor Room Visit + Ward Nursing + Ward Bio Medical)
  const numericDailyCharge = useMemo(() => parseFloat(String(dailyRoomCharge ?? 0)) || 0, [dailyRoomCharge]);
  const numericDoctorCharge = useMemo(() => parseFloat(String(dailyDoctorCharge ?? 0)) || 0, [dailyDoctorCharge]);
  const numericNursingCharge = useMemo(() => parseFloat(String(dailyNursingCharge ?? 0)) || 0, [dailyNursingCharge]);
  const numericBioMedicalCharge = useMemo(() => parseFloat(String(dailyBioMedicalCharge ?? 0)) || 0, [dailyBioMedicalCharge]);
  const combinedDailyRate = numericDailyCharge + numericDoctorCharge + numericNursingCharge + numericBioMedicalCharge;

  // Auto-calculates ONLY when ward / bed is selected
  const hasBedSelected = Boolean(wardName || selectedBedNumber || selectedPackage);
  const calculatedStayCost = useMemo(() => {
    if (selectedPackage) return parseFloat(String(selectedPackage.packagePrice)) || 0;
    if (!hasBedSelected) return 0;
    return stayDays * combinedDailyRate;
  }, [selectedPackage, hasBedSelected, stayDays, combinedDailyRate]);

  const [stayAmount, setStayAmount] = useState<string>(() => (calculatedStayCost > 0 ? calculatedStayCost.toString() : '0'));

  // Automatically update amount whenever ward, bed, doctor, or stayDays change
  useEffect(() => {
    setStayAmount(calculatedStayCost.toString());
  }, [calculatedStayCost, selectedBedNumber, wardName, doctorName]);

  // Calculate Total Amount
  const totalCalculated = parseFloat(stayAmount) || 0;

  // Broadcast total to parent component whenever amounts change
  useEffect(() => {
    onTotalEstimateChange?.(totalCalculated);
  }, [totalCalculated]);

  return (
    <div className={`bg-gradient-to-br from-amber-50/60 via-white to-slate-50 border border-amber-300 rounded-xl p-3 shadow-2xs space-y-2.5 ${className}`}>
      {/* Header */}
      <div className="flex items-center justify-between border-b border-amber-200/70 pb-2 flex-wrap gap-2">
        <div className="flex items-center gap-2">
          <div className="w-5 h-5 rounded bg-amber-600 text-white flex items-center justify-center shrink-0">
            <Calculator size={13} />
          </div>
          <span className="text-xs font-bold text-slate-800">
            Estimated Admission Cost Breakdown
          </span>
          <span className="text-[10px] text-slate-500 hidden sm:inline">
            (Bed auto-calculates from ward tariff &amp; stay duration)
          </span>
        </div>

        <div className="flex items-center gap-2">
          <span className="text-[9.5px] font-bold bg-amber-100/90 text-amber-900 px-2 py-0.5 rounded border border-amber-300">
            Receptionist Configurable
          </span>
          {hasBedSelected && wardName ? (
            <span className="text-[11px] font-semibold text-teal-800 bg-teal-50 px-2 py-0.5 rounded border border-teal-200 flex items-center gap-1">
              <Bed size={12} className="text-teal-600" />
              {wardName}{selectedBedNumber ? ` • Bed ${selectedBedNumber}` : ' (Select Bed)'}
            </span>
          ) : (
            <span className="text-[10.5px] text-amber-800 bg-amber-100/70 px-2 py-0.5 rounded border border-amber-300 italic">
              Choose a ward/bed to calculate bed rent
            </span>
          )}
          <span className="px-2 py-0.5 rounded text-[11px] font-extrabold bg-amber-100 text-amber-900 border border-amber-300">
            {stayDays} Day{stayDays > 1 ? 's' : ''}
          </span>
        </div>
      </div>

      {/* 2-Column Grid: Stay Amount + Total Estimate Amount */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
        {/* 1. Stay Amount (Combined Daily Tariff × Stay Days) */}
        <div className="bg-white border border-slate-200 rounded-lg p-3 shadow-2xs flex flex-col justify-between">
          <div>
            <div className="h-5 flex items-center justify-between mb-1.5">
              <label className="text-[11px] font-bold text-slate-700 flex items-center gap-1 whitespace-nowrap">
                <Bed size={13} className="text-teal-600 shrink-0" />
                <span>Estimated Stay Amount (₹)</span>
              </label>
              {hasBedSelected && combinedDailyRate > 0 && !selectedPackage && (
                <span className="text-[9.5px] text-teal-800 font-mono font-bold bg-teal-50 px-2 py-0.5 rounded border border-teal-200">
                  {stayDays}d × ₹{combinedDailyRate}
                </span>
              )}
            </div>
            <div className="relative">
              <span className="absolute left-2.5 top-1/2 -translate-y-1/2 text-xs font-bold text-slate-500">₹</span>
              <input
                type="number"
                min="0"
                step="50"
                value={stayAmount}
                onChange={(e) => setStayAmount(e.target.value)}
                placeholder="0"
                className="w-full pl-6 pr-2 py-1.5 text-xs font-bold font-mono text-slate-900 bg-slate-50/70 border border-slate-300 rounded focus:outline-none focus:border-teal-500 focus:bg-white h-9"
              />
            </div>
          </div>
          <span className="text-[10px] text-slate-500 pt-1.5 block truncate">
            {hasBedSelected && wardName
              ? `✓ ${wardName} ${selectedBedNumber ? `(Bed ${selectedBedNumber})` : ''}`
              : 'Auto-syncs once ward & bed is chosen'}
          </span>
        </div>

        {/* 2. Total Estimate Amount */}
        <div className="bg-amber-100/80 border border-amber-400 rounded-lg p-3 shadow-2xs flex flex-col justify-between">
          <div>
            <div className="h-5 flex items-center justify-between mb-1.5">
              <span className="text-[11px] font-extrabold text-amber-950 uppercase tracking-wide block">
                Total Estimate Amount
              </span>
              <span className="text-[9px] font-bold text-amber-800 bg-amber-200/70 px-1.5 py-0.5 rounded border border-amber-300">
                Official Estimate
              </span>
            </div>
            <div className="font-extrabold font-mono text-lg text-amber-950">
              {formatCurrency(totalCalculated)}
            </div>
          </div>
          <span className="text-[10.5px] text-amber-900/80 font-medium pt-1.5 block">
            {selectedPackage
              ? `Package: ${selectedPackage.packageName}`
              : `= ${stayDays} Day${stayDays > 1 ? 's' : ''} × ₹${combinedDailyRate.toLocaleString('en-IN')}/day`}
          </span>
        </div>
      </div>
    </div>
  );
}
