'use client';

import { useState, useEffect, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import { format } from 'date-fns';
import { Calendar, Plus, Trash2, ArrowLeft, IndianRupee } from 'lucide-react';
import { toast } from 'sonner';
import StandardHeader from '@/app/components/StandardHeader';
import { formatCurrency } from '@/lib/utils/format';

interface DailyExpense {
    id: string;
    givenTo: string;
    amount: number;
    expenseDate: string;
    purpose: string;
    paymentType: string;
    createdBy?: string;
}

export default function DailyExpensesPage() {
    const router = useRouter();
    const [filterType, setFilterType] = useState<'single' | 'range'>('single');
    const [selectedDate, setSelectedDate] = useState(format(new Date(), 'yyyy-MM-dd'));
    const [startDate, setStartDate] = useState(format(new Date(), 'yyyy-MM-dd'));
    const [endDate, setEndDate] = useState(format(new Date(), 'yyyy-MM-dd'));
    const [loading, setLoading] = useState(true);
    const [expenses, setExpenses] = useState<DailyExpense[]>([]);
    const [summary, setSummary] = useState({ total: 0, cash: 0, upi: 0, card: 0, bankTransfer: 0, count: 0 });
    const [savingExpense, setSavingExpense] = useState(false);
    const [deletingExpenseId, setDeletingExpenseId] = useState<string | null>(null);

    const getLocalDateTimeStr = () => {
        const now = new Date();
        const pad = (n: number) => String(n).padStart(2, '0');
        return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}T${pad(now.getHours())}:${pad(now.getMinutes())}`;
    };

    const [expenseForm, setExpenseForm] = useState({
        givenTo: '',
        amount: '',
        expenseDate: getLocalDateTimeStr(),
        purpose: '',
        paymentType: 'CASH',
    });

    const fetchExpenses = useCallback(async (showSpinner = true) => {
        if (showSpinner) setLoading(true);
        try {
            const params = new URLSearchParams(
                filterType === 'single'
                    ? { date: selectedDate }
                    : { startDate, endDate }
            );
            const res = await fetch(`/api/op/daily-collection?${params.toString()}`);
            const data = await res.json();
            if (res.ok && data?.success) {
                setExpenses(Array.isArray(data.data?.expenses) ? data.data.expenses : []);
                setSummary(data.data?.summary?.expensesSummary || { total: 0, cash: 0, upi: 0, card: 0, bankTransfer: 0, count: 0 });
            }
        } catch {
            toast.error('Failed to load expenses');
        } finally {
            setLoading(false);
        }
    }, [filterType, selectedDate, startDate, endDate]);

    useEffect(() => {
        fetchExpenses(true);
    }, [fetchExpenses]);

    useEffect(() => {
        const handleEsc = (e: KeyboardEvent) => {
            if (e.key !== 'Escape') return;
            e.preventDefault();
            e.stopImmediatePropagation();
            router.push('/dashboard');
        };
        window.addEventListener('keydown', handleEsc, true);
        return () => window.removeEventListener('keydown', handleEsc, true);
    }, [router]);

    const handleAddExpense = async (e: React.FormEvent) => {
        e.preventDefault();
        const amt = parseFloat(expenseForm.amount);
        if (!expenseForm.givenTo.trim()) {
            toast.error('Please enter Whom the amount was given to');
            return;
        }
        if (!Number.isFinite(amt) || amt <= 0) {
            toast.error('Please enter a valid expense amount');
            return;
        }
        if (!expenseForm.purpose.trim()) {
            toast.error('Please enter the Purpose of expense');
            return;
        }
        setSavingExpense(true);
        try {
            const res = await fetch('/api/op/daily-collection', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    givenTo: expenseForm.givenTo.trim(),
                    amount: amt,
                    expenseDate: expenseForm.expenseDate || getLocalDateTimeStr(),
                    purpose: expenseForm.purpose.trim(),
                    paymentType: expenseForm.paymentType || 'CASH',
                }),
            });
            const data = await res.json();
            if (!res.ok || !data?.success) {
                toast.error(data?.error || 'Failed to save expense');
                return;
            }
            toast.success('Expense recorded');
            setExpenseForm({
                givenTo: '',
                amount: '',
                expenseDate: getLocalDateTimeStr(),
                purpose: '',
                paymentType: 'CASH',
            });
            await fetchExpenses(false);
        } catch {
            toast.error('Failed to save expense');
        } finally {
            setSavingExpense(false);
        }
    };

    const handleDeleteExpense = async (expenseId: string) => {
        setDeletingExpenseId(expenseId);
        try {
            const res = await fetch(`/api/op/daily-collection?expenseId=${encodeURIComponent(expenseId)}`, {
                method: 'DELETE',
            });
            const data = await res.json();
            if (!res.ok || !data?.success) {
                toast.error(data?.error || 'Failed to delete expense');
                return;
            }
            toast.success('Expense removed');
            await fetchExpenses(false);
        } catch {
            toast.error('Failed to delete expense');
        } finally {
            setDeletingExpenseId(null);
        }
    };

    return (
        <div className="min-h-screen bg-[#f8fafc] flex flex-col font-sans text-slate-800">
            <StandardHeader />

            <div className="w-full max-w-7xl mx-auto px-4 py-4 space-y-4">
                {/* Header & Date Filter */}
                <div className="bg-white rounded border border-slate-300 p-3 shadow-2xs flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-3">
                        <button
                            type="button"
                            onClick={() => router.push('/dashboard')}
                            className="px-2.5 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded text-xs font-bold flex items-center gap-1 cursor-pointer"
                        >
                            <ArrowLeft className="w-3.5 h-3.5" />
                            <span>Back (Esc)</span>
                        </button>
                        <div>
                            <h1 className="text-sm font-black text-slate-900 uppercase tracking-wide flex items-center gap-1.5">
                                <IndianRupee className="w-4 h-4 text-teal-700" />
                                Daily Expenses Entry
                            </h1>
                            <p className="text-[11px] text-slate-500">Record daily petty cash &amp; operational expenses (automatically reflected in EOD collection)</p>
                        </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-3 text-xs">
                        <label className="flex items-center gap-1.5 cursor-pointer font-semibold text-slate-700">
                            <input
                                type="radio"
                                name="expFilterType"
                                checked={filterType === 'single'}
                                onChange={() => setFilterType('single')}
                                className="accent-teal-700"
                            />
                            <span>Single Date</span>
                        </label>
                        <label className="flex items-center gap-1.5 cursor-pointer font-semibold text-slate-700">
                            <input
                                type="radio"
                                name="expFilterType"
                                checked={filterType === 'range'}
                                onChange={() => setFilterType('range')}
                                className="accent-teal-700"
                            />
                            <span>Date Range</span>
                        </label>

                        {filterType === 'single' ? (
                            <div className="relative w-44">
                                <Calendar className="absolute left-2.5 top-2 w-3.5 h-3.5 text-slate-400" />
                                <input
                                    type="date"
                                    value={selectedDate}
                                    onChange={(e) => setSelectedDate(e.target.value)}
                                    className="w-full pl-8 pr-2.5 py-1.5 border border-slate-300 rounded text-xs font-mono font-semibold focus:outline-none focus:border-teal-600"
                                />
                            </div>
                        ) : (
                            <div className="flex items-center gap-2">
                                <input
                                    type="date"
                                    value={startDate}
                                    onChange={(e) => setStartDate(e.target.value)}
                                    className="px-2.5 py-1.5 border border-slate-300 rounded text-xs font-mono font-semibold focus:outline-none focus:border-teal-600"
                                />
                                <span className="text-slate-400 font-semibold">to</span>
                                <input
                                    type="date"
                                    value={endDate}
                                    onChange={(e) => setEndDate(e.target.value)}
                                    className="px-2.5 py-1.5 border border-slate-300 rounded text-xs font-mono font-semibold focus:outline-none focus:border-teal-600"
                                />
                            </div>
                        )}
                    </div>
                </div>

                {/* Expense Summary Cards (No Collection Totals Shown) */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div className="bg-white rounded border border-slate-300 border-t-2 border-t-rose-600 p-3 shadow-2xs">
                        <span className="text-[11px] font-bold uppercase tracking-wider text-rose-800">Total Expenses</span>
                        <p className="text-2xl font-black font-mono text-rose-700 mt-1">{formatCurrency(summary.total || 0)}</p>
                        <p className="text-[10.5px] text-slate-500 mt-1">{summary.count || 0} Expense Entry(s)</p>
                    </div>
                    <div className="bg-white rounded border border-slate-300 border-t-2 border-t-[#ea580c] p-3 shadow-2xs">
                        <span className="text-[11px] font-bold uppercase tracking-wider text-[#ea580c]">Cash Expenses</span>
                        <p className="text-2xl font-black font-mono text-slate-900 mt-1">{formatCurrency(summary.cash || 0)}</p>
                        <p className="text-[10.5px] text-slate-500 mt-1">Paid via Cash</p>
                    </div>
                    <div className="bg-white rounded border border-slate-300 border-t-2 border-t-teal-700 p-3 shadow-2xs">
                        <span className="text-[11px] font-bold uppercase tracking-wider text-teal-800">Digital / Bank Expenses</span>
                        <p className="text-2xl font-black font-mono text-slate-900 mt-1">
                            {formatCurrency((summary.upi || 0) + (summary.card || 0) + (summary.bankTransfer || 0))}
                        </p>
                        <p className="text-[10.5px] text-slate-500 mt-1 font-mono">
                            UPI {formatCurrency(summary.upi || 0)} • Card {formatCurrency(summary.card || 0)}
                        </p>
                    </div>
                </div>

                {/* Add Expense Form + Expenses Table */}
                <div className="bg-white rounded border border-slate-300 shadow-2xs overflow-hidden">
                    <div className="px-3.5 py-2 border-b border-slate-200 bg-slate-100 flex items-center justify-between">
                        <h2 className="text-xs font-black text-slate-900 uppercase tracking-wider">Record New Expense</h2>
                        <span className="text-[11px] font-bold text-slate-600">{expenses.length} Recorded</span>
                    </div>

                    <form onSubmit={handleAddExpense} className="p-3.5 bg-slate-50/70 border-b border-slate-200 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-2.5 items-end">
                        <div>
                            <label className="block text-[10px] font-bold text-slate-600 uppercase tracking-wider mb-1">Whom *</label>
                            <input
                                type="text"
                                placeholder="e.g. Staff / Vendor name"
                                value={expenseForm.givenTo}
                                onChange={(e) => setExpenseForm(prev => ({ ...prev, givenTo: e.target.value }))}
                                className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded text-xs focus:outline-none focus:border-teal-600"
                                required
                            />
                        </div>
                        <div>
                            <label className="block text-[10px] font-bold text-slate-600 uppercase tracking-wider mb-1">Amount (₹) *</label>
                            <input
                                type="number"
                                min="1"
                                step="0.01"
                                placeholder="0.00"
                                value={expenseForm.amount}
                                onChange={(e) => setExpenseForm(prev => ({ ...prev, amount: e.target.value }))}
                                className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded text-xs font-mono font-semibold focus:outline-none focus:border-teal-600"
                                required
                            />
                        </div>
                        <div>
                            <label className="block text-[10px] font-bold text-slate-600 uppercase tracking-wider mb-1">Date &amp; Time *</label>
                            <input
                                type="datetime-local"
                                value={expenseForm.expenseDate}
                                onChange={(e) => setExpenseForm(prev => ({ ...prev, expenseDate: e.target.value }))}
                                className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded text-xs font-mono focus:outline-none focus:border-teal-600"
                                required
                            />
                        </div>
                        <div>
                            <label className="block text-[10px] font-bold text-slate-600 uppercase tracking-wider mb-1">Purpose of Given *</label>
                            <input
                                type="text"
                                placeholder="e.g. Tea, Stationery, Courier"
                                value={expenseForm.purpose}
                                onChange={(e) => setExpenseForm(prev => ({ ...prev, purpose: e.target.value }))}
                                className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded text-xs focus:outline-none focus:border-teal-600"
                                required
                            />
                        </div>
                        <div>
                            <label className="block text-[10px] font-bold text-slate-600 uppercase tracking-wider mb-1">Payment Type *</label>
                            <select
                                value={expenseForm.paymentType}
                                onChange={(e) => setExpenseForm(prev => ({ ...prev, paymentType: e.target.value }))}
                                className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded text-xs font-semibold focus:outline-none focus:border-teal-600"
                            >
                                <option value="CASH">Cash</option>
                                <option value="UPI">UPI</option>
                                <option value="CARD">Card</option>
                                <option value="BANK_TRANSFER">Bank Transfer</option>
                            </select>
                        </div>
                        <div>
                            <button
                                type="submit"
                                disabled={savingExpense}
                                className="w-full px-3 py-1.5 bg-teal-700 hover:bg-teal-800 disabled:opacity-60 text-white rounded text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
                            >
                                <Plus className="w-3.5 h-3.5" />
                                <span>{savingExpense ? 'Saving...' : 'Add Expense'}</span>
                            </button>
                        </div>
                    </form>

                    <div className="overflow-x-auto">
                        <table className="w-full text-left border-collapse text-xs">
                            <thead>
                                <tr className="bg-[#f8fafc] text-slate-700 text-[11px] uppercase tracking-wider border-b border-slate-200 font-bold">
                                    <th className="px-3 py-2">S.No</th>
                                    <th className="px-3 py-2">Date &amp; Time</th>
                                    <th className="px-3 py-2">Whom</th>
                                    <th className="px-3 py-2">Purpose of Given</th>
                                    <th className="px-3 py-2 text-center">Payment Type</th>
                                    <th className="px-3 py-2 text-right">Amount (₹)</th>
                                    <th className="px-3 py-2 text-center">Action</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-200 bg-white">
                                {loading ? (
                                    <tr>
                                        <td colSpan={7} className="px-3 py-6 text-center text-slate-400">Loading expenses...</td>
                                    </tr>
                                ) : expenses.length === 0 ? (
                                    <tr>
                                        <td colSpan={7} className="px-3 py-6 text-center text-slate-400">No expenses recorded for this date.</td>
                                    </tr>
                                ) : (
                                    expenses.map((exp, idx) => (
                                        <tr key={exp.id} className="hover:bg-rose-50/30">
                                            <td className="px-3 py-2 font-mono text-slate-500">{idx + 1}</td>
                                            <td className="px-3 py-2 font-mono text-slate-600 whitespace-nowrap">
                                                {exp.expenseDate ? format(new Date(exp.expenseDate), 'dd/MM/yyyy hh:mm a') : '-'}
                                            </td>
                                            <td className="px-3 py-2 font-bold text-slate-900">{exp.givenTo}</td>
                                            <td className="px-3 py-2 text-slate-700">{exp.purpose}</td>
                                            <td className="px-3 py-2 text-center">
                                                <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-700 font-semibold text-[10px] border border-slate-200">
                                                    {exp.paymentType}
                                                </span>
                                            </td>
                                            <td className="px-3 py-2 text-right font-mono font-bold text-rose-700">
                                                {formatCurrency(exp.amount || 0)}
                                            </td>
                                            <td className="px-3 py-2 text-center">
                                                <button
                                                    type="button"
                                                    disabled={deletingExpenseId === exp.id}
                                                    onClick={() => handleDeleteExpense(exp.id)}
                                                    className="p-1 text-rose-600 hover:bg-rose-50 rounded cursor-pointer disabled:opacity-50"
                                                    title="Delete Expense"
                                                >
                                                    <Trash2 className="w-3.5 h-3.5" />
                                                </button>
                                            </td>
                                        </tr>
                                    ))
                                )}
                            </tbody>
                        </table>
                    </div>
                </div>
            </div>
        </div>
    );
}
