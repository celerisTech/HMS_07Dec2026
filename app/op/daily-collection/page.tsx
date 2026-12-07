'use client';

import { useState, useEffect } from 'react';
import { format } from 'date-fns';
import { Calendar, DollarSign, TrendingUp, Download, Printer, Trash2, Edit2, Save, X } from 'lucide-react';
import { toast } from 'sonner';
import { formatCurrency } from '@/lib/utils/format';
import ConfirmDialog from '@/app/components/ConfirmDialog';
import StandardHeader from '@/app/components/StandardHeader';
import { DashboardDonutChart } from '@/app/components/dashboard/DashboardCharts';
import { dailyCollectionService } from '@/lib/services/daily-collection.service';
import { hmsStore } from '@/lib/services/store.service';
import { authService } from '@/lib/services/auth.service';

export default function DailyCollectionPage() {
    const [filterType, setFilterType] = useState<'single' | 'range'>('single');
    const [selectedDate, setSelectedDate] = useState(format(new Date(), 'yyyy-MM-dd'));
    const [startDate, setStartDate] = useState(format(new Date(), 'yyyy-MM-dd'));
    const [endDate, setEndDate] = useState(format(new Date(), 'yyyy-MM-dd'));
    const [loading, setLoading] = useState(false);
    const [collectionData, setCollectionData] = useState<any>(null);
    const [editingVisitId, setEditingVisitId] = useState<string | null>(null);
    const [editedAmounts, setEditedAmounts] = useState<any>({});
    const [currentUser, setCurrentUser] = useState<any>(null);

    // Dialog state
    const [visitToClear, setVisitToClear] = useState<any>(null);
    const [isClearing, setIsClearing] = useState(false);
    const [txTypeFilter, setTxTypeFilter] = useState<'ALL' | 'OP' | 'IP'>('ALL');
    const [modeFilter, setModeFilter] = useState<'ALL' | 'CASH' | 'UPI' | 'CARD' | 'INSURANCE'>('ALL');

    useEffect(() => {
        const localUser = authService.getCurrentUser();
        if (localUser) {
            setCurrentUser(localUser);
        } else {
            fetchCurrentUser();
        }

        const cacheKey = `daily_collection_${filterType}_${selectedDate}_${startDate}_${endDate}`;
        const cached = hmsStore.get<any>(cacheKey);
        if (cached) {
            setCollectionData(cached);
            setLoading(false);
            fetchDailyCollection(false);
        } else {
            setLoading(true);
            fetchDailyCollection(true);
        }
    }, [selectedDate, startDate, endDate, filterType]);

    const fetchDailyCollection = async (showSpinner = true) => {
        if (showSpinner) setLoading(true);
        try {
            const params = filterType === 'single' ? { date: selectedDate } : { startDate, endDate };
            const result = await dailyCollectionService.getDailyCollection(params);
            setCollectionData(result);
            const cacheKey = `daily_collection_${filterType}_${selectedDate}_${startDate}_${endDate}`;
            hmsStore.set(cacheKey, result, 60000); // 1 min cache
        } catch (error: any) {
            console.error('Error fetching daily collection:', error);
            if (showSpinner) toast.error('Failed to fetch collection data');
        } finally {
            setLoading(false);
        }
    };

    const fetchCurrentUser = async () => {
        try {
            const response = await fetch('/api/auth/me');
            const result = await response.json();
            if (result.success) {
                setCurrentUser(result.user);
            }
        } catch (error) {
            console.error('Error fetching current user:', error);
        }
    };

    // No longer includes standard confirm, so it can be called programmatically
    const deleteBillingItem = async (itemId: string, description: string) => {
        try {
            await dailyCollectionService.deleteBillingItem(itemId);
        } catch (error: any) {
            console.error('Error deleting billing item:', error);
            throw error;
        }
    };

    const confirmClearAllItems = async () => {
        if (!visitToClear) return;

        setIsClearing(true);
        try {
            // Delete all items sequentially to handle errors
            for (const item of visitToClear.items) {
                await deleteBillingItem(item.id, item.description);
            }
            toast.success('All billing items deleted successfully');
            fetchDailyCollection();
        } catch (error: any) {
            toast.error('Failed to delete some billing items');
        } finally {
            setIsClearing(false);
            setVisitToClear(null);
        }
    };

    const startEditing = (visit: any) => {
        // Calculate current amounts from visit items
        const consultationDigital = visit.items
            .filter((item: any) => item.description.includes('Consultation') && (item.paymentMode === 'UPI' || item.paymentMode === 'CARD'))
            .reduce((sum: number, item: any) => sum + parseFloat(item.amount), 0);
        const consultationCash = visit.items
            .filter((item: any) => item.description.includes('Consultation') && item.paymentMode === 'CASH')
            .reduce((sum: number, item: any) => sum + parseFloat(item.amount), 0);
        const medicineDigital = visit.items
            .filter((item: any) => item.description.includes('Medicine') && (item.paymentMode === 'UPI' || item.paymentMode === 'CARD'))
            .reduce((sum: number, item: any) => sum + parseFloat(item.amount), 0);
        const medicineCash = visit.items
            .filter((item: any) => item.description.includes('Medicine') && item.paymentMode === 'CASH')
            .reduce((sum: number, item: any) => sum + parseFloat(item.amount), 0);
        const othersDigital = visit.items
            .filter((item: any) => item.description.includes('Others') && (item.paymentMode === 'UPI' || item.paymentMode === 'CARD'))
            .reduce((sum: number, item: any) => sum + parseFloat(item.amount), 0);
        const othersCash = visit.items
            .filter((item: any) => item.description.includes('Others') && item.paymentMode === 'CASH')
            .reduce((sum: number, item: any) => sum + parseFloat(item.amount), 0);

        setEditingVisitId(visit.opVisitId);
        setEditedAmounts({
            consultationDigital: consultationDigital.toString(),
            consultationCash: consultationCash.toString(),
            medicineDigital: medicineDigital.toString(),
            medicineCash: medicineCash.toString(),
            othersDigital: othersDigital.toString(),
            othersCash: othersCash.toString(),
        });
    };

    const cancelEditing = () => {
        setEditingVisitId(null);
        setEditedAmounts({});
    };

    const saveEditing = async (visit: any) => {
        try {
            await dailyCollectionService.updateBillingAmounts(visit.opVisitId, {
                consultationDigital: parseFloat(editedAmounts.consultationDigital || '0'),
                consultationCash: parseFloat(editedAmounts.consultationCash || '0'),
                medicineDigital: parseFloat(editedAmounts.medicineDigital || '0'),
                medicineCash: parseFloat(editedAmounts.medicineCash || '0'),
                othersDigital: parseFloat(editedAmounts.othersDigital || '0'),
                othersCash: parseFloat(editedAmounts.othersCash || '0'),
            });
            toast.success('Billing amounts updated successfully');
            setEditingVisitId(null);
            setEditedAmounts({});
            fetchDailyCollection();
        } catch (error: any) {
            console.error('Error updating billing amounts:', error);
            toast.error('Failed to update billing amounts');
        }
    };

    const exportToExcel = async () => {
        const txList = collectionData?.transactions || [];
        if (txList.length === 0) {
            toast.error('No collection transactions to export');
            return;
        }

        try {
            const csvRows = [];
            csvRows.push(['Receipt / Bill No', 'Date & Time', 'Patient Name', 'UHID', 'Type', 'Category / Service', 'Payment Mode', 'Amount']);

            txList.forEach((tx: any) => {
                csvRows.push([
                    tx.receiptNo || '',
                    tx.date ? format(new Date(tx.date), 'dd/MM/yyyy HH:mm') : '',
                    tx.patientName || '',
                    tx.uhid || '',
                    tx.type || '',
                    tx.category || '',
                    tx.paymentMode || 'CASH',
                    Number(tx.amount || 0).toFixed(2),
                ]);
            });

            const csvContent = csvRows.map(row =>
                row.map(cell => {
                    const cellStr = String(cell);
                    if (cellStr.includes(',') || cellStr.includes('"') || cellStr.includes('\n')) {
                        return `"${cellStr.replace(/"/g, '""')}"`;
                    }
                    return cellStr;
                }).join(',')
            ).join('\n');

            const blob = new Blob(['\uFEFF' + csvContent], { type: 'text/csv;charset=utf-8;' });
            const link = document.createElement('a');
            const url = URL.createObjectURL(blob);

            link.setAttribute('href', url);
            const dateLabel = filterType === 'single' ? selectedDate : `${startDate}_to_${endDate}`;
            link.setAttribute('download', `Daily_Collection_${dateLabel}.csv`);
            link.style.visibility = 'hidden';
            document.body.appendChild(link);
            link.click();
            document.body.removeChild(link);

            toast.success('CSV file downloaded successfully!');
        } catch (error: any) {
            console.error('Error exporting to CSV:', error);
            toast.error(`Failed to export file: ${error.message || 'Unknown error'}`);
        }
    };

    const handlePrint = () => {
        window.print();
    };


    if (loading && !collectionData) {
        return (
            <div className="flex items-center justify-center p-8">
                <div className="text-gray-500">Loading collection data...</div>
            </div>
        );
    }

    const paymentModes = ['CASH', 'UPI', 'CARD'];

    return (
        <div className="min-h-screen bg-[#f8fafc] flex flex-col font-sans text-slate-800">
            <StandardHeader />

            <main className="flex-1 w-full max-w-[1400px] mx-auto px-4 py-3 space-y-3">
                {/* Date Selector and Actions */}
                <div className="bg-white rounded border border-slate-300 p-3 shadow-2xs">
                    <div className="flex flex-wrap items-end justify-between gap-3">
                        <div className="flex flex-wrap items-end gap-4">
                            <div className="flex items-center gap-3 pb-1.5 text-xs">
                                <label className="flex items-center gap-1.5 cursor-pointer font-semibold text-slate-700">
                                    <input
                                        type="radio"
                                        name="filterType"
                                        checked={filterType === 'single'}
                                        onChange={() => setFilterType('single')}
                                        className="accent-teal-700"
                                    />
                                    <span>Single Date</span>
                                </label>
                                <label className="flex items-center gap-1.5 cursor-pointer font-semibold text-slate-700">
                                    <input
                                        type="radio"
                                        name="filterType"
                                        checked={filterType === 'range'}
                                        onChange={() => setFilterType('range')}
                                        className="accent-teal-700"
                                    />
                                    <span>Date Range</span>
                                </label>
                            </div>

                            {filterType === 'single' ? (
                                <div className="w-56">
                                    <label className="block text-[10px] font-bold text-slate-600 uppercase tracking-wider mb-1">Select Date</label>
                                    <div className="relative">
                                        <Calendar className="absolute left-2.5 top-2 w-3.5 h-3.5 text-slate-400" />
                                        <input
                                            type="date"
                                            value={selectedDate}
                                            onChange={(e) => setSelectedDate(e.target.value)}
                                            className="w-full pl-8 pr-3 py-1.5 border border-slate-300 rounded text-xs font-mono font-semibold focus:outline-none focus:border-teal-600"
                                        />
                                    </div>
                                </div>
                            ) : (
                                <div className="flex gap-3">
                                    <div className="w-44">
                                        <label className="block text-[10px] font-bold text-slate-600 uppercase tracking-wider mb-1">Start Date</label>
                                        <input
                                            type="date"
                                            value={startDate}
                                            onChange={(e) => setStartDate(e.target.value)}
                                            className="w-full px-2.5 py-1.5 border border-slate-300 rounded text-xs font-mono font-semibold focus:outline-none focus:border-teal-600"
                                        />
                                    </div>
                                    <div className="w-44">
                                        <label className="block text-[10px] font-bold text-slate-600 uppercase tracking-wider mb-1">End Date</label>
                                        <input
                                            type="date"
                                            value={endDate}
                                            onChange={(e) => setEndDate(e.target.value)}
                                            className="w-full px-2.5 py-1.5 border border-slate-300 rounded text-xs font-mono font-semibold focus:outline-none focus:border-teal-600"
                                        />
                                    </div>
                                </div>
                            )}
                        </div>
                        <div className="flex gap-2 print:hidden">
                            <button
                                onClick={exportToExcel}
                                disabled={!collectionData?.transactions || collectionData.transactions.length === 0}
                                className="px-3.5 py-1.5 bg-teal-700 hover:bg-teal-800 text-white rounded text-xs font-bold transition-colors disabled:opacity-40 disabled:cursor-not-allowed flex items-center gap-1.5 cursor-pointer shadow-2xs"
                            >
                                <Download className="w-3.5 h-3.5" />
                                Export CSV
                            </button>
                            <button
                                onClick={handlePrint}
                                disabled={!collectionData?.transactions || collectionData.transactions.length === 0}
                                className="px-3.5 py-1.5 bg-[#ea580c] hover:bg-[#c2410c] text-white rounded text-xs font-bold transition-colors disabled:opacity-40 disabled:cursor-not-allowed flex items-center gap-1.5 cursor-pointer shadow-2xs"
                            >
                                <Printer className="w-3.5 h-3.5" />
                                Print
                            </button>
                        </div>
                    </div>
                </div>

                {collectionData && (
                    <>
                        {/* 1. Top 4 Clean Standard-Theme Summary Cards */}
                        {(() => {
                            const op = collectionData.summary.opCollectionBreakdown || { cash: 0, upi: 0, card: 0, insurance: 0, total: 0 };
                            const ip = collectionData.summary.ipCollectionBreakdown || { cash: 0, upi: 0, card: 0, insurance: 0, total: 0 };
                            const totalCash = (op.cash || 0) + (ip.cash || 0);
                            const totalUpi = (op.upi || 0) + (ip.upi || 0);
                            const totalCard = (op.card || 0) + (ip.card || 0);
                            const totalIns = (op.insurance || 0) + (ip.insurance || 0);
                            const grandTotal = (op.total || 0) + (ip.total || 0);
                            const totalReceipts = collectionData.summary.totalTransactions ?? (collectionData.transactions?.length || 0);

                            return (
                                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                                    {/* Card 1: Total Collection */}
                                    <div className="bg-white rounded border border-slate-300 border-t-2 border-t-teal-700 p-3 shadow-2xs flex flex-col justify-between">
                                        <div className="flex items-center justify-between">
                                            <span className="text-[11px] font-bold uppercase tracking-wider text-teal-800">Total Collection</span>
                                            <span className="text-[10px] font-mono font-bold bg-teal-50 text-teal-800 px-2 py-0.5 rounded border border-teal-200">
                                                {totalReceipts} Receipts
                                            </span>
                                        </div>
                                        <p className="text-2xl font-black font-mono text-teal-800 mt-1">{formatCurrency(grandTotal)}</p>
                                        <p className="text-[10.5px] text-slate-500 mt-1">
                                            OP + IP Combined Settlement
                                        </p>
                                    </div>

                                    {/* Card 2: OP Collection */}
                                    <div className="bg-white rounded border border-slate-300 border-t-2 border-t-emerald-600 p-3 shadow-2xs flex flex-col justify-between">
                                        <span className="text-[11px] font-bold uppercase tracking-wider text-emerald-800">OP Collection</span>
                                        <p className="text-2xl font-black font-mono text-slate-900 mt-1">{formatCurrency(op.total || 0)}</p>
                                        <p className="text-[10.5px] text-slate-500 mt-1 font-mono">
                                            Cash {formatCurrency(op.cash || 0)} • UPI {formatCurrency(op.upi || 0)}
                                        </p>
                                    </div>

                                    {/* Card 3: IP Collection */}
                                    <div className="bg-white rounded border border-slate-300 border-t-2 border-t-indigo-600 p-3 shadow-2xs flex flex-col justify-between">
                                        <span className="text-[11px] font-bold uppercase tracking-wider text-indigo-800">IP Collection</span>
                                        <p className="text-2xl font-black font-mono text-slate-900 mt-1">{formatCurrency(ip.total || 0)}</p>
                                        <p className="text-[10.5px] text-slate-500 mt-1 font-mono">
                                            Cash {formatCurrency(ip.cash || 0)} • Ins/UPI {formatCurrency((ip.insurance || 0) + (ip.upi || 0) + (ip.card || 0))}
                                        </p>
                                    </div>

                                    {/* Card 4: Cash in Hand */}
                                    <div className="bg-white rounded border border-slate-300 border-t-2 border-t-[#ea580c] p-3 shadow-2xs flex flex-col justify-between">
                                        <span className="text-[11px] font-bold uppercase tracking-wider text-[#ea580c]">Cash in Hand</span>
                                        <p className="text-2xl font-black font-mono text-slate-900 mt-1">{formatCurrency(totalCash)}</p>
                                        <p className="text-[10.5px] text-slate-500 mt-1 font-mono">
                                            UPI {formatCurrency(totalUpi)} • Card {formatCurrency(totalCard)} • Ins {formatCurrency(totalIns)}
                                        </p>
                                    </div>
                                </div>
                            );
                        })()}

                        {/* 2. Service & Payment Mode Breakdown (Top, with ALL/OP/IP & Mode Filters) */}
                        {collectionData.summary.serviceBreakdown && (() => {
                            const op = collectionData.summary.opCollectionBreakdown || { cash: 0, upi: 0, card: 0, insurance: 0, total: 0 };
                            const ip = collectionData.summary.ipCollectionBreakdown || { cash: 0, upi: 0, card: 0, insurance: 0, total: 0 };
                            const filteredServices = Object.entries(collectionData.summary.serviceBreakdown).filter(([key]) => {
                                if (txTypeFilter === 'OP') return key.toLowerCase().startsWith('op');
                                if (txTypeFilter === 'IP') return key.toLowerCase().startsWith('ip');
                                return true;
                            });
                            const sumField = (field: 'count' | 'cash' | 'upi' | 'card' | 'insurance' | 'total') =>
                                filteredServices.reduce((acc, [, srv]: [string, any]) => acc + Number(srv?.[field] || 0), 0);

                            const typeChartData = [
                                { name: 'OP Collection', count: Math.round(op.total || 0), color: '#0d9488' },
                                { name: 'IP Collection', count: Math.round(ip.total || 0), color: '#2563eb' },
                            ];
                            const modeChartData = [
                                { name: 'Cash', count: Math.round((op.cash || 0) + (ip.cash || 0)), color: '#0d9488' },
                                { name: 'UPI', count: Math.round((op.upi || 0) + (ip.upi || 0)), color: '#f97316' },
                                { name: 'Card', count: Math.round((op.card || 0) + (ip.card || 0)), color: '#2563eb' },
                                { name: 'Insurance', count: Math.round((op.insurance || 0) + (ip.insurance || 0)), color: '#8b5cf6' },
                            ];
                            const headColors = ['#0d9488', '#2563eb', '#f97316', '#8b5cf6'];
                            const headChartData = filteredServices.map(([, srv]: [string, any], idx) => ({
                                name: srv.label,
                                count: Math.round(srv.total || 0),
                                color: headColors[idx % headColors.length],
                            }));

                            return (
                                <>
                                    <div className="bg-white rounded border border-slate-300 shadow-2xs overflow-hidden">
                                        <div className="px-3.5 py-2 border-b border-slate-200 bg-slate-100 flex flex-wrap items-center justify-between gap-2">
                                            <div className="flex flex-wrap items-center gap-3">
                                                <h2 className="text-xs font-black text-slate-900 uppercase tracking-wider">Service &amp; Payment Mode Breakdown</h2>
                                                <div className="flex items-center gap-3 print:hidden pl-2 border-l border-slate-300 text-xs">
                                                    {(['ALL', 'OP', 'IP'] as const).map((t) => (
                                                        <label key={t} className="flex items-center gap-1.5 cursor-pointer font-semibold text-slate-700">
                                                            <input
                                                                type="radio"
                                                                name="txTypeFilter"
                                                                checked={txTypeFilter === t}
                                                                onChange={() => setTxTypeFilter(t)}
                                                                className="accent-teal-700"
                                                            />
                                                            <span>{t}</span>
                                                        </label>
                                                    ))}
                                                </div>
                                                <div className="flex items-center gap-3 print:hidden pl-3 border-l border-slate-300 text-xs">
                                                    {(['ALL', 'CASH', 'UPI', 'CARD', 'INSURANCE'] as const).map((m) => (
                                                        <label key={m} className="flex items-center gap-1.5 cursor-pointer font-semibold text-slate-700">
                                                            <input
                                                                type="radio"
                                                                name="modeFilter"
                                                                checked={modeFilter === m}
                                                                onChange={() => setModeFilter(m)}
                                                                className="accent-[#ea580c]"
                                                            />
                                                            <span>{m}</span>
                                                        </label>
                                                    ))}
                                                </div>
                                            </div>
                                            <span className="text-[10.5px] text-slate-500 font-medium">OP &amp; IP Head-Wise Summary</span>
                                        </div>
                                        <div className="overflow-x-auto">
                                            <table className="w-full text-left border-collapse text-xs">
                                                <thead>
                                                    <tr className="bg-[#f8fafc] text-slate-700 text-[11px] uppercase tracking-wider border-b border-slate-200 font-bold">
                                                        <th className="px-3.5 py-2">Service / Fee Head</th>
                                                        <th className="px-3 py-2 text-center">Receipts</th>
                                                        <th className="px-3 py-2 text-right">Cash (₹)</th>
                                                        <th className="px-3 py-2 text-right">UPI (₹)</th>
                                                        <th className="px-3 py-2 text-right">Card (₹)</th>
                                                        <th className="px-3 py-2 text-right">Insurance (₹)</th>
                                                        <th className="px-3 py-2 text-right">Total (₹)</th>
                                                    </tr>
                                                </thead>
                                                <tbody className="divide-y divide-slate-200">
                                                    {filteredServices.map(([key, srv]: [string, any]) => (
                                                        <tr key={key} className="hover:bg-teal-50/40">
                                                            <td className="px-3.5 py-2 font-bold text-slate-800">{srv.label}</td>
                                                            <td className="px-3 py-2 text-center font-mono text-slate-600">{srv.count || 0}</td>
                                                            <td className="px-3 py-2 text-right font-mono text-slate-900">{formatCurrency(srv.cash || 0)}</td>
                                                            <td className="px-3 py-2 text-right font-mono text-teal-800">{formatCurrency(srv.upi || 0)}</td>
                                                            <td className="px-3 py-2 text-right font-mono text-slate-700">{formatCurrency(srv.card || 0)}</td>
                                                            <td className="px-3 py-2 text-right font-mono text-blue-800">{formatCurrency(srv.insurance || 0)}</td>
                                                            <td className="px-3 py-2 text-right font-mono font-black text-slate-900">{formatCurrency(srv.total || 0)}</td>
                                                        </tr>
                                                    ))}
                                                </tbody>
                                                <tfoot>
                                                    <tr className="bg-teal-50/80 border-t-2 border-teal-700 text-slate-900 font-bold text-xs">
                                                        <td className="px-3.5 py-2 uppercase tracking-wider text-teal-900">Total Collection</td>
                                                        <td className="px-3 py-2 text-center font-mono">{sumField('count')}</td>
                                                        <td className="px-3 py-2 text-right font-mono">{formatCurrency(sumField('cash'))}</td>
                                                        <td className="px-3 py-2 text-right font-mono text-teal-800">{formatCurrency(sumField('upi'))}</td>
                                                        <td className="px-3 py-2 text-right font-mono">{formatCurrency(sumField('card'))}</td>
                                                        <td className="px-3 py-2 text-right font-mono text-blue-800">{formatCurrency(sumField('insurance'))}</td>
                                                        <td className="px-3 py-2 text-right font-mono font-black text-teal-900">{formatCurrency(sumField('total'))}</td>
                                                    </tr>
                                                </tfoot>
                                            </table>
                                        </div>
                                    </div>

                                    {/* 3. Collection Chart Analytics */}
                                    <div className="grid grid-cols-1 md:grid-cols-3 gap-3 print:hidden">
                                        <div className="bg-white rounded border border-slate-300 p-3.5 shadow-2xs">
                                            <h3 className="text-xs font-extrabold text-slate-800 uppercase tracking-wide mb-2">Collection by Type</h3>
                                            <DashboardDonutChart items={typeChartData} valuePrefix="₹" centerLabel="OP / IP" emptyText="No collections recorded" />
                                        </div>
                                        <div className="bg-white rounded border border-slate-300 p-3.5 shadow-2xs">
                                            <h3 className="text-xs font-extrabold text-slate-800 uppercase tracking-wide mb-2">Payment Mode Split</h3>
                                            <DashboardDonutChart items={modeChartData} valuePrefix="₹" centerLabel="Modes" emptyText="No collections recorded" />
                                        </div>
                                        <div className="bg-white rounded border border-slate-300 p-3.5 shadow-2xs">
                                            <h3 className="text-xs font-extrabold text-slate-800 uppercase tracking-wide mb-2">Service Head Share</h3>
                                            <DashboardDonutChart items={headChartData} valuePrefix="₹" centerLabel="Heads" emptyText="No collections recorded" />
                                        </div>
                                    </div>
                                </>
                            );
                        })()}

                        {/* 4. Collection Receipt Ledger (Placed Below Breakdown & Charts) */}
                        <div className="bg-white rounded border border-slate-300 shadow-2xs overflow-hidden">
                            <div className="px-3.5 py-2 border-b border-slate-200 flex flex-wrap justify-between items-center gap-2 bg-slate-100">
                                <div className="flex items-center gap-2">
                                    <h2 className="text-xs font-black text-slate-900 uppercase tracking-wider">Collection Receipt Ledger</h2>
                                    {(txTypeFilter !== 'ALL' || modeFilter !== 'ALL') && (
                                        <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-teal-50 text-teal-800 border border-teal-200">
                                            Filtered: {txTypeFilter} • {modeFilter}
                                        </span>
                                    )}
                                </div>
                                <span className="px-2 py-0.5 bg-white border border-slate-300 rounded text-[11px] font-bold text-slate-700 font-mono">
                                    {(collectionData.transactions || []).filter((tx: any) => {
                                        const matchType = txTypeFilter === 'ALL' || tx.type === txTypeFilter;
                                        const txMode = String(tx.paymentMode || 'CASH').toUpperCase();
                                        const matchMode = modeFilter === 'ALL' || txMode.includes(modeFilter);
                                        return matchType && matchMode;
                                    }).length} Receipts
                                </span>
                            </div>

                            <div className="overflow-x-auto">
                                <table className="w-full text-left border-collapse text-xs">
                                    <thead>
                                        <tr className="bg-[#f8fafc] text-slate-700 text-[11px] uppercase tracking-wider border-b border-slate-200 font-bold">
                                            <th className="px-3 py-2">Receipt / Bill #</th>
                                            <th className="px-3 py-2">Time</th>
                                            <th className="px-3 py-2">Patient</th>
                                            <th className="px-3 py-2 text-center">Type</th>
                                            <th className="px-3 py-2">Service / Particulars</th>
                                            <th className="px-3 py-2 text-center">Mode</th>
                                            <th className="px-3 py-2 text-right">Amount (₹)</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-slate-200 bg-white">
                                        {(() => {
                                            const filteredTx = (collectionData.transactions || []).filter((tx: any) => {
                                                const matchType = txTypeFilter === 'ALL' || tx.type === txTypeFilter;
                                                const txMode = String(tx.paymentMode || 'CASH').toUpperCase();
                                                const matchMode = modeFilter === 'ALL' || txMode.includes(modeFilter);
                                                return matchType && matchMode;
                                            });
                                            if (filteredTx.length === 0) {
                                                return (
                                                    <tr>
                                                        <td colSpan={7} className="py-8 text-center text-slate-400 italic">
                                                            No collections recorded for this date.
                                                        </td>
                                                    </tr>
                                                );
                                            }
                                            return filteredTx.map((tx: any) => (
                                                <tr key={tx.id} className="hover:bg-teal-50/40">
                                                    <td className="px-3 py-2 font-mono font-bold text-teal-800">{tx.receiptNo}</td>
                                                    <td className="px-3 py-2 font-mono text-slate-600">
                                                        {tx.date ? format(new Date(tx.date), 'dd MMM, hh:mm a') : '—'}
                                                    </td>
                                                    <td className="px-3 py-2">
                                                        <span className="font-bold text-slate-900">{tx.patientName}</span>
                                                        <span className="text-[10px] font-mono text-slate-500 ml-1.5">({tx.uhid})</span>
                                                    </td>
                                                    <td className="px-3 py-2 text-center">
                                                        <span className={`text-[10px] font-extrabold uppercase px-1.5 py-0.5 rounded border ${
                                                            tx.type === 'IP'
                                                                ? 'bg-indigo-50 text-indigo-800 border-indigo-200'
                                                                : 'bg-emerald-50 text-emerald-800 border-emerald-200'
                                                        }`}>
                                                            {tx.type}
                                                        </span>
                                                    </td>
                                                    <td className="px-3 py-2 text-slate-700">{tx.category}</td>
                                                    <td className="px-3 py-2 text-center">
                                                        <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-slate-100 text-slate-700 border border-slate-200">
                                                            {tx.paymentMode}
                                                        </span>
                                                    </td>
                                                    <td className="px-3 py-2 text-right font-mono font-bold text-slate-900">
                                                        {formatCurrency(tx.amount || 0)}
                                                    </td>
                                                </tr>
                                            ));
                                        })()}
                                    </tbody>
                                </table>
                            </div>
                        </div>

                    </>
                )}
            </main>
        </div>
    );
}
