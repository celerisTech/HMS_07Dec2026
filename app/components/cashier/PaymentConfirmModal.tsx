'use client';

import { useState, useEffect, useRef } from 'react';
import { IndianRupee, X, Landmark, Wallet, ChevronDown, Check, AlertCircle, ShieldCheck, CreditCard, FileText } from 'lucide-react';
import { toast } from 'sonner';
import { formatCurrency } from '@/lib/utils/format';
import SplitPaymentInput, { SplitPaymentLine } from '@/app/components/billing/SplitPaymentInput';

interface PaymentConfirmModalProps {
    isOpen: boolean;
    onClose?: () => void;
    onCloseAction?: () => void;
    onConfirm?: (
        paymentMode: string,
        amount: number,
        ledgerId?: number,
        splits?: SplitPaymentLine[]
    ) => void | Promise<void>;
    onConfirmAction?: (
        paymentMode: string,
        amount: number,
        ledgerId?: number,
        splits?: SplitPaymentLine[]
    ) => void | Promise<void>;
    amount: number;
    registrationFee?: number;
    title: string;
    description?: string;
}

// Helper to determine if a ledger is bank-based
const isBankLedger = (l: any) => {
    const t = (l.ledger_type || l.ledger_types || '').toLowerCase();
    const g = (l.ledger_group || '').toLowerCase();
    const n = (l.ledger_name || '').toLowerCase();
    return t.includes('bank') || g.includes('bank') || n.includes('bank') || n.includes('hdfc') || n.includes('sbi') || n.includes('icici') || n.includes('axis') || n.includes('canara') || n.includes('kvb');
};

export default function PaymentConfirmModal({
    isOpen,
    onClose,
    onCloseAction,
    onConfirm,
    onConfirmAction,
    amount,
    registrationFee,
    title,
    description
}: PaymentConfirmModalProps) {
    const handleModalClose = onClose || onCloseAction || (() => {});
    const handleModalConfirm = onConfirm || onConfirmAction;
    const [paymentMode, setPaymentMode] = useState<string>(() => {
        if (typeof window !== 'undefined') {
            const saved = localStorage.getItem('hms_cashier_payment_mode');
            if (saved) return saved;
        }
        return 'CASH';
    });
    const [loading, setLoading] = useState(false);
    const [ledgers, setLedgers] = useState<any[]>([]);
    const [isSplit, setIsSplit] = useState(false);
    const [splits, setSplits] = useState<SplitPaymentLine[]>([]);
    const [selectedLedgerId, setSelectedLedgerId] = useState<number | null>(() => {
        if (typeof window !== 'undefined') {
            const saved = localStorage.getItem('hms_cashier_selected_ledger_id');
            if (saved) return Number(saved);
        }
        return null;
    });
    const [isLedgerDropdownOpen, setIsLedgerDropdownOpen] = useState(false);
    const ledgerDropdownRef = useRef<HTMLDivElement>(null);

    // Initialize splits with Cash and Bank lines
    const initSplits = (loadedLedgers?: any[]) => {
        const ledgerList = loadedLedgers || ledgers;
        const cashLedger = ledgerList.find((l: any) => !isBankLedger(l) && (l.is_default || false))
            || ledgerList.find((l: any) => !isBankLedger(l));
        const bankLedger = ledgerList.find((l: any) => isBankLedger(l) && (l.is_default || false))
            || ledgerList.find((l: any) => isBankLedger(l));

        const half = Math.round((amount / 2) * 100) / 100;
        const otherHalf = Math.round((amount - half) * 100) / 100;

        setSplits([
            { id: 'split_1', paymentMode: 'CASH', amount: half > 0 ? half : amount, ledgerId: cashLedger?.id || null, reference: '' },
            { id: 'split_2', paymentMode: 'UPI', amount: otherHalf > 0 ? otherHalf : 0, ledgerId: bankLedger?.id || null, reference: '' },
        ]);
    };

    // Close custom dropdown on click outside
    useEffect(() => {
        const handleClickOutside = (event: MouseEvent) => {
            if (ledgerDropdownRef.current && !ledgerDropdownRef.current.contains(event.target as Node)) {
                setIsLedgerDropdownOpen(false);
            }
        };
        if (isLedgerDropdownOpen) {
            document.addEventListener('mousedown', handleClickOutside);
        }
        return () => document.removeEventListener('mousedown', handleClickOutside);
    }, [isLedgerDropdownOpen]);

    // Fetch cash & bank ledgers from Billing on modal open
    useEffect(() => {
        if (!isOpen) return;

        const fetchLedgers = async () => {
            try {
                const res = await fetch('/api/cashier/payment-ledgers');
                const data = await res.json();
                if (data.success && data.ledgers && data.ledgers.length > 0) {
                    setLedgers(data.ledgers);

                    // 1. Remember user's previously selected ledger or default
                    const savedLedgerIdStr = typeof window !== 'undefined' ? localStorage.getItem('hms_cashier_selected_ledger_id') : null;
                    const savedLedgerId = savedLedgerIdStr ? Number(savedLedgerIdStr) : null;

                    let targetLedger = savedLedgerId ? data.ledgers.find((l: any) => l.id === savedLedgerId) : null;

                    // 2. If no saved selection, pick default ledger or first Cash ledger
                    if (!targetLedger) {
                        targetLedger = data.ledgers.find((l: any) => l.is_default)
                            || data.ledgers.find((l: any) => !isBankLedger(l))
                            || data.ledgers[0];
                    }

                    if (targetLedger) {
                        setSelectedLedgerId(targetLedger.id);
                        const isBank = isBankLedger(targetLedger);
                        setPaymentMode(isBank ? 'UPI' : 'CASH');
                    }
                    initSplits(data.ledgers);
                }
            } catch (err) {
                console.error('Failed to load payment ledgers:', err);
            }
        };

        fetchLedgers();
        setIsSplit(false);
    }, [isOpen]);

    if (!isOpen) return null;

    const handleLedgerChange = (id: number) => {
        setSelectedLedgerId(id);
        setIsLedgerDropdownOpen(false);
        if (typeof window !== 'undefined') {
            localStorage.setItem('hms_cashier_selected_ledger_id', String(id));
        }

        const chosen = ledgers.find((l: any) => l.id === id);
        if (chosen) {
            const isBank = isBankLedger(chosen);
            const newMode = isBank ? 'UPI' : 'CASH';
            setPaymentMode(newMode);
            if (typeof window !== 'undefined') {
                localStorage.setItem('hms_cashier_payment_mode', newMode);
            }
        }
    };

    const handleModeChange = (mode: string) => {
        setPaymentMode(mode);
        if (typeof window !== 'undefined') {
            localStorage.setItem('hms_cashier_payment_mode', mode);
        }

        if (mode === 'CASH') {
            const currentLedger = ledgers.find((l: any) => l.id === selectedLedgerId);
            const isAlreadyCash = currentLedger && !isBankLedger(currentLedger);

            if (!isAlreadyCash) {
                const cashLedger = ledgers.find((l: any) => l.is_default && !isBankLedger(l))
                    || ledgers.find((l: any) => !isBankLedger(l));
                if (cashLedger) {
                    setSelectedLedgerId(cashLedger.id);
                    if (typeof window !== 'undefined') {
                        localStorage.setItem('hms_cashier_selected_ledger_id', String(cashLedger.id));
                    }
                }
            }
        } else {
            const currentLedger = ledgers.find((l: any) => l.id === selectedLedgerId);
            const isAlreadyBank = currentLedger && isBankLedger(currentLedger);

            if (!isAlreadyBank) {
                const bankLedger = ledgers.find((l: any) => l.is_default && isBankLedger(l))
                    || ledgers.find((l: any) => isBankLedger(l));
                if (bankLedger) {
                    setSelectedLedgerId(bankLedger.id);
                    if (typeof window !== 'undefined') {
                        localStorage.setItem('hms_cashier_selected_ledger_id', String(bankLedger.id));
                    }
                }
            }
        }
    };

    // Calculate split statistics
    const allocatedAmount = splits.reduce((sum, s) => sum + (Number(s.amount) || 0), 0);
    const remainingAmount = Math.round((amount - allocatedAmount) * 100) / 100;
    const isBalanced = Math.abs(remainingAmount) < 0.01;
    const isExceeded = allocatedAmount > amount + 0.009;
    const hasInvalidAmounts = splits.some(s => Number(s.amount) < 0 || isNaN(Number(s.amount)));

    // Strict validation: cannot confirm if split is enabled and not balanced, or exceeds net amount
    const canConfirm = !loading && (
        !isSplit
            ? (amount > 0 && selectedLedgerId !== null)
            : (isBalanced && allocatedAmount > 0 && !isExceeded && !hasInvalidAmounts)
    );

    const handleConfirm = async () => {
        if (isNaN(amount) || amount <= 0) {
            toast.error("Please enter a valid amount greater than 0");
            return;
        }

        if (isSplit) {
            const allocated = splits.reduce((sum, s) => sum + (Number(s.amount) || 0), 0);
            const diff = Math.round((allocated - amount) * 100) / 100;

            if (diff > 0.009) {
                toast.error(`Amount exceeds total due by ₹${diff.toLocaleString('en-IN')}. You cannot pay more than the net amount.`);
                return;
            }

            if (Math.abs(diff) > 0.01) {
                toast.error(`Allocated total (₹${allocated.toLocaleString('en-IN')}) does not match Amount Due (₹${amount.toLocaleString('en-IN')}). Please balance the split amounts.`);
                return;
            }

            const activeSplits = splits
                .filter(s => (Number(s.amount) || 0) > 0)
                .map(s => ({
                    ...s,
                    amount: Number(s.amount),
                }));

            if (activeSplits.length === 0) {
                toast.error("Please enter split amounts");
                return;
            }

            setLoading(true);
            try {
                if (handleModalConfirm) {
                    const primaryMode = activeSplits.map(s => `${s.paymentMode}: ₹${s.amount}`).join(' + ');
                    await handleModalConfirm(primaryMode, amount, activeSplits[0].ledgerId || undefined, activeSplits);
                }
            } finally {
                setLoading(false);
            }
            return;
        }

        setLoading(true);
        try {
            if (handleModalConfirm) {
                await handleModalConfirm(paymentMode, amount, selectedLedgerId || undefined);
            }
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-sm p-3 sm:p-4 animate-in fade-in duration-200 overflow-y-auto">
            <div className={`bg-white rounded-2xl shadow-2xl w-full ${isSplit ? 'max-w-[650px]' : 'max-w-[500px]'} border border-slate-200/90 my-auto relative transition-all duration-200 overflow-hidden`}>
                
                {/* Modal Header */}
                <div className="flex justify-between items-center px-5 py-4 border-b border-slate-100 bg-gradient-to-r from-slate-50 via-white to-slate-50">
                    <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-xl bg-teal-50 border border-teal-200 text-teal-700 flex items-center justify-center font-bold shadow-2xs">
                            <CreditCard size={18} />
                        </div>
                        <div>
                            <h3 className="text-base font-bold text-slate-900 tracking-tight leading-tight">{title}</h3>
                            {description && (
                                <p className="text-xs text-slate-500 font-medium truncate max-w-[360px]">{description}</p>
                            )}
                        </div>
                    </div>
                    <button
                        onClick={handleModalClose}
                        className="w-8 h-8 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-500 hover:text-slate-800 transition flex items-center justify-center cursor-pointer"
                    >
                        <X size={16} />
                    </button>
                </div>

                <div className="p-5 space-y-4 max-h-[85vh] overflow-y-auto">
                    
                    {/* Fee Breakdown if registration fee exists */}
                    {registrationFee && registrationFee > 0 && (
                        <div className="space-y-1.5 px-3.5 py-2.5 bg-slate-50 rounded-xl border border-slate-200 text-xs">
                            <div className="flex justify-between text-slate-600">
                                <span>Consultation Fee:</span>
                                <span className="font-semibold text-slate-800">{formatCurrency(amount - registrationFee)}</span>
                            </div>
                            <div className="flex justify-between text-slate-600">
                                <span>Registration Fee:</span>
                                <span className="font-semibold text-slate-800">{formatCurrency(registrationFee)}</span>
                            </div>
                        </div>
                    )}

                    {/* Amount Due Card */}
                    <div className="bg-gradient-to-br from-slate-900 to-slate-800 text-white rounded-xl p-4 flex items-center justify-between shadow-sm">
                        <div className="flex items-center gap-2">
                            <div className="w-8 h-8 rounded-lg bg-white/10 flex items-center justify-center">
                                <IndianRupee size={16} className="text-teal-400" />
                            </div>
                            <div>
                                <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest block">Net Amount Due</span>
                                <span className="text-xs text-teal-300 font-medium">Payable by Patient</span>
                            </div>
                        </div>
                        <div className="text-right">
                            <span className="text-2xl font-black tracking-tight text-white font-mono">
                                {formatCurrency(amount)}
                            </span>
                        </div>
                    </div>

                    {/* Mode Toggle: Single Mode vs Split Payment (Multi-Mode) */}
                    <div className="flex items-center gap-1.5 p-1 bg-slate-100 rounded-xl border border-slate-200/80 shadow-2xs">
                        <button
                            type="button"
                            onClick={() => setIsSplit(false)}
                            className={`flex-1 py-2 px-3 rounded-lg text-xs font-bold transition-all cursor-pointer flex items-center justify-center gap-1.5 ${
                                !isSplit ? 'bg-white text-slate-900 shadow-sm border border-slate-200/60' : 'text-slate-600 hover:text-slate-900'
                            }`}
                        >
                            <Wallet size={14} className={!isSplit ? 'text-blue-600' : 'text-slate-400'} />
                            Single Payment Mode
                        </button>
                        <button
                            type="button"
                            onClick={() => {
                                setIsSplit(true);
                                if (splits.length === 0 || (splits[0].amount === '' && splits[1]?.amount === '')) {
                                    initSplits();
                                }
                            }}
                            className={`flex-1 py-2 px-3 rounded-lg text-xs font-bold transition-all cursor-pointer flex items-center justify-center gap-1.5 ${
                                isSplit ? 'bg-teal-700 text-white shadow-sm' : 'text-slate-600 hover:text-slate-900'
                            }`}
                        >
                            <span>⚡ Split Payment (Multi-Mode)</span>
                        </button>
                    </div>

                    {isSplit ? (
                        /* Split Payment Interface */
                        <SplitPaymentInput
                            totalAmount={amount}
                            splits={splits}
                            onChange={setSplits}
                            ledgers={ledgers}
                            showLedgerSelect={true}
                        />
                    ) : (
                        /* Single Mode Interface */
                        <div className="space-y-4 pt-1">
                            {/* Payment Mode Buttons matching Billing */}
                            <div className="space-y-1.5">
                                <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider">Select Payment Mode</label>
                                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                                    <button
                                        type="button"
                                        onClick={() => handleModeChange('CASH')}
                                        className={`flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl text-xs font-bold border transition-all cursor-pointer ${
                                            paymentMode === 'CASH'
                                                ? 'border-emerald-600 bg-emerald-50 text-emerald-900 ring-2 ring-emerald-300/60 shadow-sm'
                                                : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50 hover:border-slate-300'
                                        }`}
                                    >
                                        <Wallet size={15} className={paymentMode === 'CASH' ? 'text-emerald-700' : 'text-slate-400'} />
                                        Cash
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => handleModeChange('UPI')}
                                        className={`flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl text-xs font-bold border transition-all cursor-pointer ${
                                            paymentMode === 'UPI'
                                                ? 'border-purple-600 bg-purple-50 text-purple-900 ring-2 ring-purple-300/60 shadow-sm'
                                                : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50 hover:border-slate-300'
                                        }`}
                                    >
                                        <Landmark size={15} className={paymentMode === 'UPI' ? 'text-purple-700' : 'text-slate-400'} />
                                        UPI / QR
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => handleModeChange('CARD')}
                                        className={`flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl text-xs font-bold border transition-all cursor-pointer ${
                                            paymentMode === 'CARD'
                                                ? 'border-blue-600 bg-blue-50 text-blue-900 ring-2 ring-blue-300/60 shadow-sm'
                                                : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50 hover:border-slate-300'
                                        }`}
                                    >
                                        <CreditCard size={15} className={paymentMode === 'CARD' ? 'text-blue-700' : 'text-slate-400'} />
                                        Card
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => handleModeChange('NET_BANKING')}
                                        className={`flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl text-xs font-bold border transition-all cursor-pointer ${
                                            paymentMode === 'NET_BANKING'
                                                ? 'border-indigo-600 bg-indigo-50 text-indigo-900 ring-2 ring-indigo-300/60 shadow-sm'
                                                : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50 hover:border-slate-300'
                                        }`}
                                    >
                                        <Landmark size={15} className={paymentMode === 'NET_BANKING' ? 'text-indigo-700' : 'text-slate-400'} />
                                        Bank Transfer
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => handleModeChange('CHEQUE')}
                                        className={`flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl text-xs font-bold border transition-all cursor-pointer ${
                                            paymentMode === 'CHEQUE'
                                                ? 'border-amber-600 bg-amber-50 text-amber-900 ring-2 ring-amber-300/60 shadow-sm'
                                                : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50 hover:border-slate-300'
                                        }`}
                                    >
                                        <FileText size={15} className={paymentMode === 'CHEQUE' ? 'text-amber-700' : 'text-slate-400'} />
                                        Cheque
                                    </button>
                                </div>
                            </div>

                            {/* Deposit Account / Billing Ledger Selection */}
                            <div className="space-y-1.5 relative" ref={ledgerDropdownRef}>
                                <div className="flex items-center justify-between">
                                    <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider">
                                        Deposit Account (Billing Ledger)
                                    </label>
                                    <span className="text-[10px] font-semibold text-blue-700 bg-blue-50 px-2 py-0.5 rounded-full border border-blue-200">
                                        Cash & Bank Master
                                    </span>
                                </div>

                                {/* Custom Dropdown Trigger */}
                                {(() => {
                                    const selectedLedger = ledgers.find((l: any) => l.id === selectedLedgerId);
                                    const isBank = selectedLedger && isBankLedger(selectedLedger);

                                    return (
                                        <div className="relative">
                                            <button
                                                type="button"
                                                onClick={() => setIsLedgerDropdownOpen(!isLedgerDropdownOpen)}
                                                className={`w-full bg-white border rounded-xl py-2.5 px-3.5 flex items-center justify-between transition-all shadow-2xs cursor-pointer ${
                                                    isLedgerDropdownOpen
                                                        ? 'border-teal-600 ring-2 ring-teal-200'
                                                        : 'border-slate-300 hover:border-slate-400'
                                                }`}
                                            >
                                                <div className="flex items-center gap-3 min-w-0">
                                                    <div className={`w-8 h-8 rounded-lg flex items-center justify-center flex-shrink-0 ${
                                                        isBank
                                                            ? 'bg-purple-100 text-purple-700 border border-purple-200'
                                                            : 'bg-emerald-100 text-emerald-700 border border-emerald-200'
                                                    }`}>
                                                        {isBank ? <Landmark size={16} /> : <Wallet size={16} />}
                                                    </div>
                                                    <div className="text-left truncate">
                                                        <div className="flex items-center gap-2 truncate">
                                                            <span className="text-xs sm:text-sm font-bold text-slate-900 truncate">
                                                                {selectedLedger ? selectedLedger.ledger_name : (ledgers.length === 0 ? 'Loading Ledgers...' : 'Select Ledger')}
                                                            </span>
                                                            {selectedLedger?.ledger_code && (
                                                                <span className="text-[10px] font-semibold text-slate-500 bg-slate-100 px-1.5 py-0.5 rounded border border-slate-200">
                                                                    {selectedLedger.ledger_code}
                                                                </span>
                                                            )}
                                                        </div>
                                                        <span className="text-[11px] text-slate-500 font-medium block">
                                                            {isBank ? 'Bank Account Ledger' : 'Cash Account Ledger'}
                                                        </span>
                                                    </div>
                                                </div>

                                                <div className="flex items-center gap-2.5 flex-shrink-0 pl-2">
                                                    {selectedLedger && (
                                                        <span className={`text-xs font-bold px-2 py-0.5 rounded-lg border font-mono ${
                                                            Number(selectedLedger.current_balance || 0) > 0
                                                                ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                                                : 'bg-slate-100 text-slate-600 border-slate-200'
                                                        }`}>
                                                            Bal: ₹{Number(selectedLedger.current_balance || 0).toLocaleString('en-IN')}
                                                        </span>
                                                    )}
                                                    <ChevronDown
                                                        size={16}
                                                        className={`text-slate-400 transition-transform duration-200 ${
                                                            isLedgerDropdownOpen ? 'rotate-180 text-teal-600' : ''
                                                        }`}
                                                    />
                                                </div>
                                            </button>

                                            {/* Dropdown Menu */}
                                            {isLedgerDropdownOpen && (
                                                <div className="absolute top-full left-0 right-0 mt-1.5 z-50 bg-white border border-slate-200 rounded-xl shadow-2xl overflow-hidden animate-in fade-in zoom-in-95 duration-150">
                                                    <div className="max-h-60 overflow-y-auto divide-y divide-slate-100">
                                                        <div>
                                                            <div className="px-3.5 py-2 bg-slate-50 text-[11px] font-bold text-slate-600 uppercase tracking-wider flex items-center gap-2 border-b border-slate-100">
                                                                <Wallet size={13} className="text-emerald-700" />
                                                                <span>Cash Ledgers</span>
                                                            </div>
                                                            {ledgers.filter(l => !isBankLedger(l)).map((l: any) => {
                                                                const isSelected = selectedLedgerId === l.id;
                                                                return (
                                                                    <button
                                                                        key={l.id}
                                                                        type="button"
                                                                        onClick={() => handleLedgerChange(l.id)}
                                                                        className={`w-full px-3.5 py-2.5 flex items-center justify-between text-left transition-colors cursor-pointer ${
                                                                            isSelected ? 'bg-emerald-50 text-emerald-950 font-bold border-l-4 border-emerald-600' : 'hover:bg-slate-50 text-slate-800'
                                                                        }`}
                                                                    >
                                                                        <div className="flex items-center gap-2.5 min-w-0">
                                                                            <div className={`w-6 h-6 rounded-md flex items-center justify-center flex-shrink-0 ${
                                                                                isSelected ? 'bg-emerald-600 text-white' : 'bg-slate-100 text-slate-600'
                                                                            }`}>
                                                                                <Wallet size={13} />
                                                                            </div>
                                                                            <div className="truncate">
                                                                                <p className="text-xs font-bold leading-tight truncate">{l.ledger_name}</p>
                                                                                <p className="text-[10px] text-slate-500 font-normal">Code: {l.ledger_code || '1101'}</p>
                                                                            </div>
                                                                        </div>
                                                                        <div className="flex items-center gap-2 flex-shrink-0 pl-2">
                                                                            <span className="text-xs font-semibold text-slate-600 font-mono">
                                                                                ₹{Number(l.current_balance || 0).toLocaleString('en-IN')}
                                                                            </span>
                                                                            {isSelected && <Check size={14} className="text-emerald-600" />}
                                                                        </div>
                                                                    </button>
                                                                );
                                                            })}
                                                        </div>

                                                        <div>
                                                            <div className="px-3.5 py-2 bg-slate-50 text-[11px] font-bold text-slate-600 uppercase tracking-wider flex items-center gap-2 border-b border-slate-100">
                                                                <Landmark size={13} className="text-purple-700" />
                                                                <span>Bank Ledgers</span>
                                                            </div>
                                                            {ledgers.filter(l => isBankLedger(l)).map((l: any) => {
                                                                const isSelected = selectedLedgerId === l.id;
                                                                return (
                                                                    <button
                                                                        key={l.id}
                                                                        type="button"
                                                                        onClick={() => handleLedgerChange(l.id)}
                                                                        className={`w-full px-3.5 py-2.5 flex items-center justify-between text-left transition-colors cursor-pointer ${
                                                                            isSelected ? 'bg-purple-50 text-purple-950 font-bold border-l-4 border-purple-600' : 'hover:bg-slate-50 text-slate-800'
                                                                        }`}
                                                                    >
                                                                        <div className="flex items-center gap-2.5 min-w-0">
                                                                            <div className={`w-6 h-6 rounded-md flex items-center justify-center flex-shrink-0 ${
                                                                                isSelected ? 'bg-purple-600 text-white' : 'bg-slate-100 text-slate-600'
                                                                            }`}>
                                                                                <Landmark size={13} />
                                                                            </div>
                                                                            <div className="truncate">
                                                                                <p className="text-xs font-bold leading-tight truncate">{l.ledger_name}</p>
                                                                                <p className="text-[10px] text-slate-500 font-normal">Code: {l.ledger_code || '1102'}</p>
                                                                            </div>
                                                                        </div>
                                                                        <div className="flex items-center gap-2 flex-shrink-0 pl-2">
                                                                            <span className="text-xs font-semibold text-slate-600 font-mono">
                                                                                ₹{Number(l.current_balance || 0).toLocaleString('en-IN')}
                                                                            </span>
                                                                            {isSelected && <Check size={14} className="text-purple-600" />}
                                                                        </div>
                                                                    </button>
                                                                );
                                                            })}
                                                        </div>
                                                    </div>
                                                </div>
                                            )}
                                        </div>
                                    );
                                })()}
                            </div>
                        </div>
                    )}

                    {/* Confirmation Button & Security Indicator */}
                    <div className="pt-2 space-y-2">
                        <button
                            onClick={handleConfirm}
                            disabled={!canConfirm}
                            className={`w-full py-3 rounded-xl text-sm font-bold shadow-sm transition-all flex items-center justify-center gap-2 ${
                                canConfirm
                                    ? 'bg-blue-600 hover:bg-blue-700 active:scale-[0.99] text-white shadow-blue-500/20 cursor-pointer'
                                    : 'bg-slate-100 text-slate-400 border border-slate-200 cursor-not-allowed shadow-none'
                            }`}
                        >
                            <ShieldCheck size={16} />
                            <span>
                                {loading
                                    ? 'Processing Payment...'
                                    : isSplit
                                    ? 'Confirm Split Payment & Generate Receipt'
                                    : 'Confirm Payment & Generate Receipt'}
                            </span>
                        </button>

                        {/* Status Hints if Split and Imbalanced */}
                        {isSplit && !canConfirm && (
                            <p className="text-center text-xs font-semibold text-rose-600 flex items-center justify-center gap-1.5">
                                <AlertCircle size={13} />
                                {isExceeded
                                    ? `Cannot confirm: Amount exceeds total due by ₹${Math.abs(remainingAmount).toLocaleString('en-IN')}`
                                    : `Cannot confirm: ₹${remainingAmount.toLocaleString('en-IN')} remaining to be allocated`}
                            </p>
                        )}
                    </div>
                </div>
            </div>
        </div>
    );
}
