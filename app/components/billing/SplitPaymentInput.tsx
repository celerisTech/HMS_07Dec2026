'use client';

import React from 'react';
import { Plus, Trash2, Check, AlertCircle, AlertTriangle, Landmark, Wallet, CreditCard, FileText } from 'lucide-react';
import { formatCurrency } from '@/lib/utils/format';

export type PaymentModeType = 'CASH' | 'UPI' | 'CARD' | 'NET_BANKING' | 'CHEQUE';

export interface SplitPaymentLine {
  id: string;
  paymentMode: PaymentModeType;
  amount: number | '';
  ledgerId?: number | null;
  reference?: string;
}

export interface SplitPaymentInputProps {
  totalAmount: number;
  splits: SplitPaymentLine[];
  onChange: (splits: SplitPaymentLine[]) => void;
  ledgers?: Array<{
    id: number;
    ledger_name: string;
    ledger_type?: string;
    ledger_types?: string;
    ledger_group?: string;
    current_balance?: number;
    is_default?: boolean | number;
  }>;
  showLedgerSelect?: boolean;
}

// Helper to determine if a ledger is bank-based
const isBankLedger = (l: { ledger_name?: string; ledger_type?: string; ledger_types?: string; ledger_group?: string }) => {
  const t = (l.ledger_type || l.ledger_types || '').toLowerCase();
  const g = (l.ledger_group || '').toLowerCase();
  const n = (l.ledger_name || '').toLowerCase();
  return t.includes('bank') || g.includes('bank') || n.includes('bank') || n.includes('hdfc') || n.includes('sbi') || n.includes('icici') || n.includes('axis') || n.includes('canara') || n.includes('kvb');
};

const getModeMeta = (mode: PaymentModeType) => {
  switch (mode) {
    case 'CASH':
      return { label: 'Cash', icon: Wallet, color: 'text-emerald-700 bg-emerald-50 border-emerald-200', barColor: 'bg-emerald-500' };
    case 'UPI':
      return { label: 'UPI / QR Code', icon: Landmark, color: 'text-purple-700 bg-purple-50 border-purple-200', barColor: 'bg-purple-500' };
    case 'CARD':
      return { label: 'Debit / Credit Card', icon: CreditCard, color: 'text-blue-700 bg-blue-50 border-blue-200', barColor: 'bg-blue-500' };
    case 'NET_BANKING':
      return { label: 'Bank Transfer / NEFT', icon: Landmark, color: 'text-indigo-700 bg-indigo-50 border-indigo-200', barColor: 'bg-indigo-500' };
    case 'CHEQUE':
      return { label: 'Cheque', icon: FileText, color: 'text-amber-700 bg-amber-50 border-amber-200', barColor: 'bg-amber-500' };
  }
};

export default function SplitPaymentInput({
  totalAmount,
  splits,
  onChange,
  ledgers = [],
  showLedgerSelect = true,
}: SplitPaymentInputProps) {
  // Compute totals
  const allocatedAmount = splits.reduce((sum, s) => sum + (Number(s.amount) || 0), 0);
  const remainingAmount = Math.round((totalAmount - allocatedAmount) * 100) / 100;
  const isBalanced = Math.abs(remainingAmount) < 0.01;
  const isExceeded = allocatedAmount > totalAmount + 0.009;

  // Helper to find default ledger for a given mode
  const findDefaultLedger = (mode: PaymentModeType): number | null => {
    if (!ledgers || ledgers.length === 0) return null;
    const isModeCash = mode === 'CASH';

    if (isModeCash) {
      // Find cash ledger
      const defaultCash = ledgers.find(l => !isBankLedger(l) && (l.is_default || false))
        || ledgers.find(l => !isBankLedger(l));
      return defaultCash ? defaultCash.id : ledgers[0].id;
    } else {
      // Find bank ledger
      const defaultBank = ledgers.find(l => isBankLedger(l) && (l.is_default || false))
        || ledgers.find(l => isBankLedger(l));
      return defaultBank ? defaultBank.id : ledgers[0].id;
    }
  };

  // Update a single split row with intelligent auto-balancing and strict cap prevention
  const handleAmountChange = (index: number, rawVal: string) => {
    if (rawVal === '') {
      const updated: SplitPaymentLine[] = splits.map((s, idx) => (idx === index ? { ...s, amount: '' } : { ...s }));
      onChange(updated);
      return;
    }

    let parsed = parseFloat(rawVal);
    if (isNaN(parsed)) return;

    // Strict cap: Cannot be negative
    if (parsed < 0) parsed = 0;

    // Strict cap: Never allow typing more than the totalAmount in a single field
    if (parsed > totalAmount) {
      parsed = totalAmount;
    }

    const updated: SplitPaymentLine[] = splits.map((s, idx) => (idx === index ? { ...s, amount: parsed } : { ...s }));

    // In 2-row mode: auto-calculate the other row so the sum always exactly equals totalAmount!
    if (splits.length === 2) {
      if (index === 0) {
        const autoSecond = Math.max(0, Math.round((totalAmount - parsed) * 100) / 100);
        updated[1] = { ...updated[1], amount: autoSecond };
      } else if (index === 1) {
        const autoFirst = Math.max(0, Math.round((totalAmount - parsed) * 100) / 100);
        updated[0] = { ...updated[0], amount: autoFirst };
      }
    } else if (splits.length > 2) {
      // For > 2 rows: if this entered amount makes total exceed totalAmount, clamp it to remaining allowable
      const otherRowsSum = splits.reduce(
        (sum, s, idx) => (idx === index ? sum : sum + (Number(s.amount) || 0)),
        0
      );
      const maxAllowed = Math.max(0, Math.round((totalAmount - otherRowsSum) * 100) / 100);
      if (parsed > maxAllowed) {
        updated[index] = { ...updated[index], amount: maxAllowed };
      }
    }

    onChange(updated);
  };

  // Update mode
  const handleModeChange = (index: number, mode: PaymentModeType) => {
    const updated = [...splits];
    const defaultLedgerId = findDefaultLedger(mode);
    updated[index] = {
      ...updated[index],
      paymentMode: mode,
      ledgerId: defaultLedgerId !== null ? defaultLedgerId : updated[index].ledgerId,
    };
    onChange(updated);
  };

  // Update reference
  const handleReferenceChange = (index: number, reference: string) => {
    const updated = [...splits];
    updated[index] = { ...updated[index], reference };
    onChange(updated);
  };

  // Update ledger
  const handleLedgerChange = (index: number, ledgerId: number) => {
    const updated = [...splits];
    updated[index] = { ...updated[index], ledgerId };
    onChange(updated);
  };

  // Auto-fill remainder into a specific row
  const handleAutoFillRow = (index: number) => {
    const otherTotal = splits.reduce(
      (sum, s, idx) => (idx === index ? sum : sum + (Number(s.amount) || 0)),
      0
    );
    const needed = Math.max(0, Math.round((totalAmount - otherTotal) * 100) / 100);
    const updated = splits.map((s, idx) => (idx === index ? { ...s, amount: needed } : s));
    onChange(updated);
  };

  // Quick 50-50 helper
  const handleFiftyFifty = () => {
    const half = Math.round((totalAmount / 2) * 100) / 100;
    const otherHalf = Math.round((totalAmount - half) * 100) / 100;
    const updated = splits.map((s, idx) => {
      if (idx === 0) return { ...s, amount: half };
      if (idx === 1) return { ...s, amount: otherHalf };
      return { ...s, amount: 0 };
    });
    onChange(updated);
  };

  // Quick clear / reset to 100% on first tender
  const handleReset = () => {
    const updated = splits.map((s, idx) => ({ ...s, amount: idx === 0 ? totalAmount : 0 }));
    onChange(updated);
  };

  // Add another mode row from the 5 supported billing payment modes
  const handleAddRow = () => {
    const existingModes = splits.map(s => s.paymentMode);
    let newMode: PaymentModeType = 'UPI';
    if (!existingModes.includes('CASH')) newMode = 'CASH';
    else if (!existingModes.includes('UPI')) newMode = 'UPI';
    else if (!existingModes.includes('CARD')) newMode = 'CARD';
    else if (!existingModes.includes('NET_BANKING')) newMode = 'NET_BANKING';
    else if (!existingModes.includes('CHEQUE')) newMode = 'CHEQUE';

    const remainingToGive = remainingAmount > 0 ? remainingAmount : 0;
    const newRow: SplitPaymentLine = {
      id: 'split_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6),
      paymentMode: newMode,
      amount: remainingToGive,
      ledgerId: findDefaultLedger(newMode),
      reference: '',
    };
    onChange([...splits, newRow]);
  };

  // Remove row
  const handleRemoveRow = (index: number) => {
    if (splits.length <= 2) return;
    const updated = splits.filter((_, idx) => idx !== index);
    onChange(updated);
  };

  const cashLedgers = ledgers.filter(l => !isBankLedger(l));
  const bankLedgers = ledgers.filter(l => isBankLedger(l));

  return (
    <div className="space-y-3 bg-white p-3.5 rounded-xl border border-slate-200/90 shadow-sm">
      {/* Top Header & Fast Split Actions */}
      <div className="flex items-center justify-between flex-wrap gap-2 pb-2.5 border-b border-slate-100">
        <div className="flex items-center gap-2">
          <span className="text-xs font-bold text-slate-800 tracking-wide flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full bg-teal-500 animate-pulse"></span>
            Split Payment Allocation
          </span>
          <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-slate-100 text-slate-600 border border-slate-200">
            {splits.length} Tenders
          </span>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={handleFiftyFifty}
            className="px-2.5 py-1 bg-slate-50 hover:bg-slate-100 text-slate-700 rounded-lg text-xs font-semibold border border-slate-200 hover:border-slate-300 transition-all cursor-pointer shadow-2xs"
            title="Split equally (50% / 50%)"
          >
            50% / 50%
          </button>
          <button
            type="button"
            onClick={handleReset}
            className="px-2.5 py-1 bg-slate-50 hover:bg-slate-100 text-slate-700 rounded-lg text-xs font-semibold border border-slate-200 hover:border-slate-300 transition-all cursor-pointer shadow-2xs"
            title="Reset full amount to 1st tender"
          >
            Reset
          </button>
        </div>
      </div>

      {/* Visual Tender Breakdown Progress Bar */}
      {totalAmount > 0 && (
        <div className="space-y-1">
          <div className="h-2 w-full bg-slate-100 rounded-full overflow-hidden flex border border-slate-200">
            {splits.map((split, i) => {
              const rowAmt = Number(split.amount) || 0;
              const pct = Math.min(100, Math.max(0, (rowAmt / totalAmount) * 100));
              if (pct <= 0) return null;
              const meta = getModeMeta(split.paymentMode);
              return (
                <div
                  key={split.id || i}
                  style={{ width: `${pct}%` }}
                  className={`${meta.barColor} h-full transition-all duration-300 relative group`}
                  title={`${meta.label}: ₹${rowAmt.toLocaleString('en-IN')} (${pct.toFixed(1)}%)`}
                />
              );
            })}
            {remainingAmount > 0 && (
              <div
                style={{ width: `${(remainingAmount / totalAmount) * 100}%` }}
                className="bg-amber-100 h-full border-l border-dashed border-amber-300"
                title={`Unallocated: ₹${remainingAmount.toLocaleString('en-IN')}`}
              />
            )}
          </div>
        </div>
      )}

      {/* Rows Container */}
      <div className="space-y-2.5">
        {splits.map((split, index) => {
          const isCash = split.paymentMode === 'CASH';
          const rowAmount = Number(split.amount) || 0;
          const isExceedingTotal = rowAmount > totalAmount;

          return (
            <div
              key={split.id}
              className={`p-3 rounded-xl border transition-all duration-150 ${
                isExceedingTotal
                  ? 'border-rose-300 bg-rose-50/50'
                  : 'border-slate-200 bg-slate-50/60 hover:bg-slate-50 hover:border-slate-300'
              } space-y-2.5`}
            >
              <div className="flex items-center justify-between gap-2.5 flex-wrap">
                {/* Left: Tender Number + Billing Mode Dropdown + Billing Ledger Dropdown */}
                <div className="flex items-center gap-2 flex-1 min-w-[240px]">
                  <span className="w-6 h-6 rounded-lg bg-white border border-slate-200 text-slate-700 font-bold text-xs flex items-center justify-center shrink-0 shadow-2xs">
                    {index + 1}
                  </span>

                  {/* Mode Selector - 5 standard Celeris Billing Payment Modes */}
                  <div className="relative">
                    <select
                      value={split.paymentMode}
                      onChange={e => handleModeChange(index, e.target.value as PaymentModeType)}
                      className="pl-2 pr-7 py-1.5 border border-slate-300 rounded-lg text-xs font-bold bg-white text-slate-800 cursor-pointer shadow-2xs hover:border-slate-400 focus:outline-none focus:ring-2 focus:ring-teal-500/20 focus:border-teal-600 appearance-none transition"
                    >
                      <option value="CASH">💵 Cash</option>
                      <option value="UPI">📱 UPI / QR Code</option>
                      <option value="CARD">💳 Debit / Credit Card</option>
                      <option value="NET_BANKING">🏛️ Bank Transfer / NEFT</option>
                      <option value="CHEQUE">📝 Cheque</option>
                    </select>
                    <div className="absolute right-2 top-1/2 -translate-y-1/2 pointer-events-none text-slate-400 text-[10px]">
                      ▼
                    </div>
                  </div>

                  {/* Ledger Selector */}
                  {showLedgerSelect && ledgers.length > 0 && (
                    <div className="relative flex-1 max-w-[210px]">
                      <select
                        value={split.ledgerId || ''}
                        onChange={e => handleLedgerChange(index, Number(e.target.value))}
                        className="w-full pl-2 pr-6 py-1.5 border border-slate-300 rounded-lg text-xs bg-white text-slate-700 truncate cursor-pointer shadow-2xs hover:border-slate-400 focus:outline-none focus:ring-2 focus:ring-teal-500/20 focus:border-teal-600 appearance-none transition"
                        title="Deposit Ledger"
                      >
                        <option value="">-- Ledger --</option>
                        {/* Target category first */}
                        <optgroup label={isCash ? '💵 Cash Ledgers' : '🏛️ Bank Ledgers'}>
                          {(isCash ? cashLedgers : bankLedgers).map(l => (
                            <option key={l.id} value={l.id}>
                              {l.ledger_name} (₹{Number(l.current_balance || 0).toLocaleString('en-IN')})
                            </option>
                          ))}
                        </optgroup>
                        {/* Fallback category */}
                        <optgroup label={isCash ? '🏛️ Bank Ledgers' : '💵 Cash Ledgers'}>
                          {(isCash ? bankLedgers : cashLedgers).map(l => (
                            <option key={l.id} value={l.id}>
                              {l.ledger_name} (₹{Number(l.current_balance || 0).toLocaleString('en-IN')})
                            </option>
                          ))}
                        </optgroup>
                      </select>
                      <div className="absolute right-2 top-1/2 -translate-y-1/2 pointer-events-none text-slate-400 text-[10px]">
                        ▼
                      </div>
                    </div>
                  )}
                </div>

                {/* Right: Amount Input + Remainder Fill + Delete */}
                <div className="flex items-center gap-1.5">
                  <div className="relative w-36">
                    <span className="absolute left-2.5 top-1/2 -translate-y-1/2 text-xs font-bold text-slate-400">
                      ₹
                    </span>
                    <input
                      type="number"
                      step="any"
                      min="0"
                      max={totalAmount}
                      placeholder="0.00"
                      value={split.amount}
                      onChange={e => handleAmountChange(index, e.target.value)}
                      className={`w-full pl-6 pr-2.5 py-1.5 border rounded-lg text-xs font-bold text-slate-900 bg-white focus:outline-none focus:ring-2 text-right shadow-2xs transition [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none ${
                        isExceedingTotal
                          ? 'border-rose-400 focus:border-rose-500 focus:ring-rose-500/20 bg-rose-50/50'
                          : 'border-slate-300 hover:border-slate-400 focus:border-teal-600 focus:ring-teal-500/20'
                      }`}
                    />
                  </div>

                  {/* Auto-fill button */}
                  {remainingAmount > 0 && split.amount !== totalAmount && (
                    <button
                      type="button"
                      onClick={() => handleAutoFillRow(index)}
                      className="px-2 py-1.5 bg-teal-50 hover:bg-teal-100 text-teal-800 border border-teal-200 hover:border-teal-300 rounded-lg text-[11px] font-semibold cursor-pointer transition shadow-2xs whitespace-nowrap active:scale-95"
                      title="Auto-fill remaining balance into this mode"
                    >
                      Fill Remainder
                    </button>
                  )}

                  {/* Delete button (only if > 2 rows) */}
                  {splits.length > 2 && (
                    <button
                      type="button"
                      onClick={() => handleRemoveRow(index)}
                      className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg cursor-pointer transition border border-transparent hover:border-rose-200"
                      title="Remove this tender"
                    >
                      <Trash2 size={14} />
                    </button>
                  )}
                </div>
              </div>

              {/* Reference input for non-cash modes */}
              {!isCash && (
                <div className="flex items-center gap-2 pl-8 pt-0.5">
                  <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider whitespace-nowrap">
                    Ref / Txn No:
                  </span>
                  <input
                    type="text"
                    placeholder="Txn ID / UPI Ref / Card Last 4 / Cheque No (optional)..."
                    value={split.reference || ''}
                    onChange={e => handleReferenceChange(index, e.target.value)}
                    className="flex-1 px-2.5 py-1 border border-slate-200 hover:border-slate-300 focus:border-teal-500 focus:ring-2 focus:ring-teal-500/10 rounded-lg text-xs bg-white text-slate-800 focus:outline-none shadow-2xs font-mono transition"
                  />
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* Add Mode Button & Total Banner */}
      <div className="flex items-center justify-between pt-1 flex-wrap gap-2">
        <button
          type="button"
          onClick={handleAddRow}
          className="text-xs font-bold text-teal-700 hover:text-teal-900 bg-teal-50/70 hover:bg-teal-100/70 border border-teal-200 hover:border-teal-300 py-1.5 px-3 rounded-lg inline-flex items-center gap-1.5 cursor-pointer transition shadow-2xs active:scale-95"
        >
          <Plus size={13} className="text-teal-700" />
          <span>Add Another Payment Mode</span>
        </button>

        <span className="text-xs text-slate-600 font-medium">
          Net Bill Due: <strong className="text-slate-900 font-bold">{formatCurrency(totalAmount)}</strong>
        </span>
      </div>

      {/* Live Reconciliation Bar */}
      <div
        className={`p-3 rounded-xl text-xs font-semibold flex items-center justify-between border transition-all ${
          isBalanced
            ? 'bg-emerald-50 text-emerald-800 border-emerald-300 shadow-2xs'
            : isExceeded
            ? 'bg-rose-50 text-rose-900 border-rose-300 shadow-2xs'
            : 'bg-amber-50 text-amber-900 border-amber-300 shadow-2xs'
        }`}
      >
        <div className="flex items-center gap-2">
          {isBalanced ? (
            <>
              <div className="w-5 h-5 rounded-full bg-emerald-100 flex items-center justify-center shrink-0">
                <Check size={13} className="text-emerald-700 font-bold" />
              </div>
              <div>
                <p className="font-bold text-emerald-900">Exact Amount Allocated</p>
                <p className="text-[11px] text-emerald-700 font-normal">All split modes match the net bill amount perfectly.</p>
              </div>
            </>
          ) : isExceeded ? (
            <>
              <div className="w-5 h-5 rounded-full bg-rose-100 flex items-center justify-center shrink-0">
                <AlertCircle size={13} className="text-rose-700 font-bold" />
              </div>
              <div>
                <p className="font-bold text-rose-900">Amount Exceeds Net Due by {formatCurrency(Math.abs(remainingAmount))}</p>
                <p className="text-[11px] text-rose-700 font-normal">Please reduce tender amounts. Cannot collect more than net due.</p>
              </div>
            </>
          ) : (
            <>
              <div className="w-5 h-5 rounded-full bg-amber-100 flex items-center justify-center shrink-0">
                <AlertTriangle size={13} className="text-amber-700 font-bold" />
              </div>
              <div>
                <p className="font-bold text-amber-900">Remaining to Allocate: {formatCurrency(remainingAmount)}</p>
                <p className="text-[11px] text-amber-700 font-normal">Use &apos;Fill Remainder&apos; or adjust tender values to balance.</p>
              </div>
            </>
          )}
        </div>

        <div className="text-right pl-3 shrink-0">
          <div className="font-mono text-xs font-bold">
            <span className={isExceeded ? 'text-rose-700' : isBalanced ? 'text-emerald-700' : 'text-slate-700'}>
              {formatCurrency(allocatedAmount)}
            </span>
            <span className="text-slate-400 font-normal"> / </span>
            <span className="text-slate-900">{formatCurrency(totalAmount)}</span>
          </div>
          <div className="text-[10px] text-slate-500">
            {isBalanced ? '100% Balanced' : isExceeded ? 'Exceeded' : `${((allocatedAmount / (totalAmount || 1)) * 100).toFixed(0)}% Allocated`}
          </div>
        </div>
      </div>
    </div>
  );
}
