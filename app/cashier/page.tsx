'use client';
import { useState, useEffect, useCallback, Suspense } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { IndianRupee, Clock, CheckCircle, RefreshCw, Search, Eye, Trash2, ArrowLeft, X, ReceiptText, MessageSquare } from 'lucide-react';
import { formatCurrency, formatDate } from '@/lib/utils/format';
import { toast } from 'sonner';
import Link from 'next/link';
import PaymentConfirmModal from '../components/cashier/PaymentConfirmModal';
import InvoiceModal from '../components/cashier/InvoiceModal';
import ConfirmDialog from '../components/ConfirmDialog';
import StandardHeader from '../components/StandardHeader';
import TokenSlip from '../components/op/TokenSlip';
import MedicationItemsModal from '../components/cashier/MedicationItemsModal';
import PatientQuickView from '../components/patient-hub/PatientQuickView';
import InvestigationBillingScreen from '../components/billing/InvestigationBillingScreen';
import { Pill } from 'lucide-react';
import { hmsStore } from '@/lib/services/store.service';
function CashierDashboardContent() {
    const router = useRouter();
    const searchParams = useSearchParams();
    const patientIdParam = searchParams?.get('patientId');
    const returnUrl = searchParams?.get('returnUrl');

    const handleNavigateBack = useCallback(() => {
        router.push('/dashboard');
    }, [router]);

    const [activeTab, setActiveTab] = useState<'PENDING_ALL' | 'NEW_PATIENT' | 'CONSULTATION' | 'DIAGNOSTIC' | 'MEDICATION' | 'IP_ADMISSION' | 'ASSET_EXPENSES' | 'DAILY_SUMMARY'>('PENDING_ALL');
    const [requests, setRequests] = useState<any[]>(() => hmsStore.get('cashier_last_requests') || []);
    const [loading, setLoading] = useState<boolean>(() => !hmsStore.get('cashier_last_requests'));
    const [summaryData, setSummaryData] = useState<any | null>(null);
    const [selectedCategory, setSelectedCategory] = useState<string | null>(null);
    const [initialMode, setInitialMode] = useState<'CASH' | 'UPI' | null>(null);
    // Filters
    const [searchTerm, setSearchTerm] = useState('');
    const [date, setDate] = useState<string>(new Date().toISOString().split('T')[0]);
    const [startDate, setStartDate] = useState<string>('');
    const [endDate, setEndDate] = useState<string>('');
    const [status, setStatus] = useState<string>('PENDING');

    const [selectedRequest, setSelectedRequest] = useState<any | null>(null);
    const [isPaymentModalOpen, setIsPaymentModalOpen] = useState(false);

    const [invoiceData, setInvoiceData] = useState<any | null>(null);
    const [isInvoiceModalOpen, setIsInvoiceModalOpen] = useState(false);
    // Token slip — shown after CONSULTATION payment is confirmed
    const [tokenSlipVisit, setTokenSlipVisit] = useState<any | null>(null);

    const [requestToDelete, setRequestToDelete] = useState<string | null>(null);
    const [selectedMedicationRequest, setSelectedMedicationRequest] = useState<any | null>(null);
    const [selectedDiagnosticRequest, setSelectedDiagnosticRequest] = useState<any | null>(null);
    const [quickViewPatientId, setQuickViewPatientId] = useState<string | null>(null);

    const fetchRequests = async (showSpinner = false) => {
        const cacheKey = `cashier_${activeTab}_${status}_${date}_${startDate}_${endDate}`;
        const cached = hmsStore.get<any[]>(cacheKey);
        if (cached && cached.length > 0) {
            setRequests(cached);
        } else if (showSpinner) {
            setLoading(true);
        }
        try {
            if (activeTab === 'DAILY_SUMMARY') {
                const queryParams = new URLSearchParams();
                if (date) queryParams.append('date', date);
                if (startDate) queryParams.append('startDate', startDate);
                if (endDate) queryParams.append('endDate', endDate);
                if (searchTerm) queryParams.append('search', searchTerm);

                const res = await fetch(`/api/cashier/summary?${queryParams.toString()}`);
                const result = await res.json();
                if (result.success) {
                    setSummaryData(result.data);
                } else {
                    toast.error('Failed to load daily summary');
                }
            } else {
                const queryParams = new URLSearchParams({
                    status,
                });
                if (activeTab === 'IP_ADMISSION') {
                    queryParams.append('type', 'IP_FINAL_BILL,ADMISSION_ADVANCE');
                } else if (activeTab === 'ASSET_EXPENSES') {
                    queryParams.append('type', 'ASSET_PURCHASE,ASSET_AMC,ASSET_MAINTENANCE');
                } else if (activeTab === 'CONSULTATION') {
                    queryParams.append('type', 'CONSULTATION,DOCTOR_CHANGE_EXTRA,DOCTOR_CHANGE_REFUND');
                } else if (activeTab !== 'PENDING_ALL') {
                    queryParams.append('type', activeTab);
                }
                if (date) queryParams.append('date', date);
                if (startDate) queryParams.append('startDate', startDate);
                if (endDate) queryParams.append('endDate', endDate);

                const res = await fetch(`/api/cashier/payment-requests?${queryParams.toString()}`);
                const result = await res.json();
                if (result.success) {
                    setRequests(result.data);
                    hmsStore.set(cacheKey, result.data, 30000);
                    hmsStore.set('cashier_last_requests', result.data, 30000);
                } else {
                    toast.error('Failed to load payment requests');
                }
            }
        } catch (error) {
            console.error(error);
            toast.error('Error fetching data');
        } finally {
            setLoading(false);
        }
    };
    useEffect(() => {
        const cacheKey = `cashier_${activeTab}_${status}_${date}_${startDate}_${endDate}`;
        const hasCache = !!hmsStore.get(cacheKey) || !!hmsStore.get('cashier_last_requests');
        fetchRequests(!hasCache);
        const interval = setInterval(() => {
            if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return;
            fetchRequests(false);
        }, 30000);
        const handleVisibility = () => {
            if (document.visibilityState === 'visible') fetchRequests(false);
        };
        document.addEventListener('visibilitychange', handleVisibility);
        return () => {
            clearInterval(interval);
            document.removeEventListener('visibilitychange', handleVisibility);
        };
    }, [activeTab, status, date, startDate, endDate]);

    // ESC key: close modals or go back to dashboard
    useEffect(() => {
        const handleEsc = (e: KeyboardEvent) => {
            if (e.key !== 'Escape') return;
            e.stopImmediatePropagation();
            if (quickViewPatientId) {
                setQuickViewPatientId(null);
            } else if (isPaymentModalOpen) {
                setIsPaymentModalOpen(false);
                setSelectedRequest(null);
            } else if (isInvoiceModalOpen) {
                setIsInvoiceModalOpen(false);
                setInvoiceData(null);
            } else if (tokenSlipVisit) {
                setTokenSlipVisit(null);
            } else if (requestToDelete) {
                setRequestToDelete(null);
            } else if (selectedMedicationRequest) {
                setSelectedMedicationRequest(null);
            } else if (selectedCategory) {
                setSelectedCategory(null);
            } else {
                const target = e.target as HTMLElement;
                if (['INPUT', 'TEXTAREA', 'SELECT'].includes(target?.tagName)) {
                    target.blur();
                    return;
                }
                handleNavigateBack();
            }
        };
        window.addEventListener('keydown', handleEsc, true);
        return () => window.removeEventListener('keydown', handleEsc, true);
    }, [quickViewPatientId, isPaymentModalOpen, isInvoiceModalOpen, tokenSlipVisit, requestToDelete, selectedMedicationRequest, selectedCategory, handleNavigateBack]);
    const handleResetFilters = () => {
        setDate('');
        setStartDate('');
        setEndDate('');
        setStatus(activeTab === 'PENDING_ALL' ? 'PENDING' : 'ALL');
        setSearchTerm('');
    };
    const handleConfirmPayment = async (paymentMode: string, amount: number, ledgerId?: number, splits?: any[]) => {
        if (!selectedRequest) return;
        try {
            const res = await fetch(`/api/cashier/payment-requests/${selectedRequest.id}/confirm`, {
                method: 'PATCH',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ paymentMode, amount, ledgerId, splits })
            });
            const result = await res.json();

            if (result.success) {
                const voucherType = result.voucher?.voucherNumber?.startsWith('PV') ? 'Payment Voucher' : 'Receipt Voucher';
                const voucherMsg = result.voucher?.voucherNumber
                    ? `Payment confirmed! ${voucherType} ${result.voucher.voucherNumber} created in Billing.`
                    : 'Payment confirmed successfully';
                toast.success(voucherMsg);
                setIsPaymentModalOpen(false);

                // If CONSULTATION — show token slip first, then invoice
                if (selectedRequest.requestType === 'CONSULTATION' && result.visit) {
                    setTokenSlipVisit(result.visit);
                } else {
                    // For all other types — show the invoice modal as before
                    const invoiceWithDetails = {
                        ...result.invoice,
                        doctorName: selectedRequest.doctorName,
                        tokenNumber: selectedRequest.tokenNumber,
                        requestType: selectedRequest.requestType,
                        splits: splits && splits.length > 1 ? splits : (result.splits || null)
                    };
                    setInvoiceData(invoiceWithDetails);
                    setIsInvoiceModalOpen(true);
                }
                fetchRequests();
            } else {
                toast.error(result.error || 'Failed to confirm payment');
            }
        } catch (err) {
            console.error(err);
            toast.error('Error confirming payment');
        }
    };
    const handleDeleteRequest = (id: string) => {
        setRequestToDelete(id);
    };
    const confirmDeleteRequest = async () => {
        if (!requestToDelete) return;
        try {
            const res = await fetch(`/api/cashier/payment-requests/${requestToDelete}`, { method: 'DELETE' });
            if (res.ok) {
                toast.success('Payment request deleted');
                fetchRequests();
            } else {
                toast.error('Failed to delete payment request');
            }
        } catch (error) {
            console.error(error);
            toast.error('Error deleting payment request');
        } finally {
            setRequestToDelete(null);
        }
    };
    const handleViewInvoice = (req: any) => {
        const totalAmt = parseFloat(req.amount) || 0;
        const regFee = Number(req.registrationFee || 0);
        const items = (req.requestType === 'CONSULTATION' && regFee > 0)
            ? [
                ...(totalAmt - regFee > 0 ? [{
                    description: `Consultation Fee - ${req.doctorName || 'Doctor'}`,
                    amount: totalAmt - regFee,
                    quantity: 1,
                    unitPrice: totalAmt - regFee
                }] : []),
                {
                    description: 'New Patient Registration Fee',
                    amount: regFee,
                    quantity: 1,
                    unitPrice: regFee
                }
            ]
            : [{
                description: (req.requestType.replace('_', ' ') + ' Fee').replace('PURCHASE Fee', 'Purchase').replace('AMC Fee', 'AMC').replace('MAINTENANCE Fee', 'Maintenance'),
                amount: totalAmt,
                quantity: 1,
                unitPrice: totalAmt
            }];

        const invoice = {
            invoiceNumber: req.invoiceNumber || 'N/A',
            date: req.confirmedAt || req.createdAt,
            patientName: req.patientName,
            patientId: req.patientId,
            doctorName: req.doctorName,
            tokenNumber: req.tokenNumber,
            requestType: req.requestType,
            items,
            totalAmount: totalAmt,
            paymentMode: req.paymentMode || 'CASH'
        };
        setInvoiceData(invoice);
        setIsInvoiceModalOpen(true);
    };

    const filteredRequests = requests.filter(req =>
        (req.patientName?.toLowerCase() || '').includes(searchTerm.toLowerCase()) ||
        (req.ledgerName?.toLowerCase() || '').includes(searchTerm.toLowerCase()) ||
        req.requestNumber.toLowerCase().includes(searchTerm.toLowerCase()) ||
        (req.invoiceNumber?.toLowerCase() || '').includes(searchTerm.toLowerCase()) ||
        (req.patientId?.toLowerCase() || '').includes(searchTerm.toLowerCase())
    );
    return (
        <div className="min-h-screen bg-slate-100/70">
            <StandardHeader
                onSync={fetchRequests}
                isSyncing={loading}
            />
            <main className="max-w-[1400px] mx-auto px-3 sm:px-6 py-4 space-y-3.5">
                {/* Page Header */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white p-4 rounded-none border border-slate-200/80 shadow-xs">
                    <div className="flex items-center gap-3">
                        <button
                            type="button"
                            onClick={handleNavigateBack}
                            title="Back to Dashboard (Esc)"
                            className="p-2 text-slate-500 hover:text-slate-800 bg-slate-50 hover:bg-slate-100 rounded-none transition-colors border border-slate-200/60 cursor-pointer"
                        >
                            <ArrowLeft size={18} />
                        </button>
                        <div>
                            <div className="flex items-center gap-2 flex-wrap">
                                <h1 className="text-xl font-bold text-slate-900 tracking-tight">Cashier Dashboard</h1>
                                <span className="bg-blue-50 text-blue-700 border border-blue-200/70 px-2.5 py-0.5 rounded-none text-xs font-semibold">
                                    {filteredRequests.length} Requests
                                </span>
                                {(patientIdParam || returnUrl) && (
                                    <button
                                        type="button"
                                        onClick={() => router.push(returnUrl || `/patients/${patientIdParam}?tab=billing`)}
                                        className="inline-flex items-center gap-1.5 px-2.5 py-0.5 bg-blue-50 hover:bg-blue-100 text-blue-800 border border-blue-300 rounded text-xs font-bold transition-all shadow-2xs cursor-pointer"
                                        title="Return to Patient Workspace"
                                    >
                                        <ArrowLeft size={12} />
                                        <span>Back to Patient Workspace</span>
                                    </button>
                                )}
                            </div>
                            <p className="text-slate-500 text-xs mt-0.5">Handle payments, billing records and daily summaries</p>
                        </div>
                    </div>
                    <div className="flex items-center gap-2">
                        <Link
                            href="/patient-relations/grievances"
                            className="px-3.5 py-1.5 bg-amber-500 hover:bg-amber-600 text-slate-950 text-xs font-bold transition flex items-center gap-1.5 shadow-2xs cursor-pointer"
                            title="NABH PRE.4: Record Billing / Tariff Complaints & Disputes"
                        >
                            <MessageSquare size={14} /> Tariff / Billing Grievance
                        </Link>
                    </div>
                </div>

                {/* Tabs Bar */}
                <div className="bg-white p-1.5 rounded-none border border-slate-200/80 shadow-xs">
                    <div className="flex w-full items-center gap-1 overflow-x-auto scrollbar-hide">
                        <button
                            onClick={() => {
                                setActiveTab('PENDING_ALL');
                                setStatus('PENDING');
                            }}
                            className={`flex-1 text-center py-2 px-3 rounded-none font-semibold text-xs whitespace-nowrap transition-all flex items-center justify-center cursor-pointer ${activeTab === 'PENDING_ALL'
                                ? 'bg-blue-600 text-white shadow-2xs'
                                : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50'
                                }`}
                        >
                            Pending Payments
                        </button>
                        <button
                            onClick={() => {
                                setActiveTab('NEW_PATIENT');
                                setStatus('ALL');
                            }}
                            className={`flex-1 text-center py-2 px-3 rounded-none font-semibold text-xs whitespace-nowrap transition-all flex items-center justify-center cursor-pointer ${activeTab === 'NEW_PATIENT'
                                ? 'bg-blue-600 text-white shadow-2xs'
                                : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50'
                                }`}
                        >
                            New Patient Registration
                        </button>
                        <button
                            onClick={() => {
                                setActiveTab('CONSULTATION');
                                setStatus('ALL');
                            }}
                            className={`flex-1 text-center py-2 px-3 rounded-none font-semibold text-xs whitespace-nowrap transition-all flex items-center justify-center cursor-pointer ${activeTab === 'CONSULTATION'
                                ? 'bg-blue-600 text-white shadow-2xs'
                                : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50'
                                }`}
                        >
                            Consultation Fee
                        </button>
                        <button
                            onClick={() => {
                                setActiveTab('DIAGNOSTIC');
                                setStatus('ALL');
                            }}
                            className={`flex-1 text-center py-2 px-3 rounded-none font-semibold text-xs whitespace-nowrap transition-all flex items-center justify-center cursor-pointer ${activeTab === 'DIAGNOSTIC'
                                ? 'bg-blue-600 text-white shadow-2xs'
                                : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50'
                                }`}
                        >
                            Diagnostics Fee
                        </button>
                        <button
                            onClick={() => {
                                setActiveTab('MEDICATION');
                                setStatus('ALL');
                            }}
                            className={`flex-1 text-center py-2 px-3 rounded-none font-semibold text-xs whitespace-nowrap transition-all flex items-center justify-center cursor-pointer ${activeTab === 'MEDICATION'
                                ? 'bg-blue-600 text-white shadow-2xs'
                                : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50'
                                }`}
                        >
                            Medication Fee
                        </button>
                        <button
                            onClick={() => {
                                setActiveTab('IP_ADMISSION');
                                setStatus('ALL');
                            }}
                            className={`flex-1 text-center py-2 px-3 rounded-none font-semibold text-xs whitespace-nowrap transition-all flex items-center justify-center cursor-pointer ${activeTab === 'IP_ADMISSION'
                                ? 'bg-blue-600 text-white shadow-2xs'
                                : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50'
                                }`}
                        >
                            🏥 IP Admissions
                        </button>
                        <button
                            onClick={() => {
                                setActiveTab('ASSET_EXPENSES');
                                setStatus('ALL');
                            }}
                            className={`flex-1 text-center py-2 px-3 rounded-none font-semibold text-xs whitespace-nowrap transition-all flex items-center justify-center cursor-pointer ${activeTab === 'ASSET_EXPENSES'
                                ? 'bg-blue-600 text-white shadow-2xs'
                                : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50'
                                }`}
                        >
                            📂 Asset & Expenses
                        </button>
                        <button
                            onClick={() => setActiveTab('DAILY_SUMMARY')}
                            className={`flex-1 text-center py-2 px-3 rounded-none font-semibold text-xs whitespace-nowrap transition-all flex items-center justify-center cursor-pointer ${activeTab === 'DAILY_SUMMARY'
                                ? 'bg-purple-600 text-white shadow-2xs'
                                : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50'
                                }`}
                        >
                            Daily Summary
                        </button>
                    </div>
                </div>

                <div className="bg-white rounded-none border border-slate-300 shadow-sm overflow-hidden">

                    {activeTab === 'DAILY_SUMMARY' ? (
                        <div className="p-6 space-y-6">
                            {/* Filter Bar for Summary */}
                            <div className="p-4 border border-slate-300 rounded-none bg-purple-50/30">
                                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-3 items-end">
                                    <div>
                                        <label className="block text-[11px] font-bold text-purple-700 uppercase tracking-wider mb-1">Single Date</label>
                                        <input
                                            type="date"
                                            value={date}
                                            onChange={(e) => {
                                                setDate(e.target.value);
                                                setStartDate('');
                                                setEndDate('');
                                            }}
                                            className="w-full px-3 py-2 border border-purple-200 rounded-none focus:ring-2 focus:ring-purple-500 bg-white text-xs font-medium shadow-2xs"
                                        />
                                    </div>
                                    <div>
                                        <label className="block text-[11px] font-bold text-purple-700 uppercase tracking-wider mb-1">Start Date</label>
                                        <input
                                            type="date"
                                            value={startDate}
                                            onChange={(e) => {
                                                setStartDate(e.target.value);
                                                setDate('');
                                            }}
                                            className="w-full px-3 py-2 border border-slate-300 rounded-none focus:ring-2 focus:ring-purple-500 bg-white text-xs font-medium shadow-2xs"
                                        />
                                    </div>
                                    <div>
                                        <label className="block text-[11px] font-bold text-purple-700 uppercase tracking-wider mb-1">End Date</label>
                                        <input
                                            type="date"
                                            value={endDate}
                                            onChange={(e) => {
                                                setEndDate(e.target.value);
                                                setDate('');
                                            }}
                                            className="w-full px-3 py-2 border border-slate-300 rounded-none focus:ring-2 focus:ring-purple-500 bg-white text-xs font-medium shadow-2xs"
                                        />
                                    </div>
                                    <div>
                                        <label className="block text-[11px] font-bold text-purple-700 uppercase tracking-wider mb-1">Search Transactions</label>
                                        <div className="relative">
                                            <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-purple-400" size={14} />
                                            <input
                                                type="text"
                                                placeholder="Patient or Ledger..."
                                                value={searchTerm}
                                                onChange={(e) => setSearchTerm(e.target.value)}
                                                className="w-full pl-8 pr-3 py-2 border border-purple-200 rounded-none focus:ring-2 focus:ring-purple-500 bg-white text-xs font-medium shadow-2xs"
                                            />
                                        </div>
                                    </div>
                                    <div>
                                        <button
                                            onClick={handleResetFilters}
                                            className="w-full py-2 bg-white text-purple-700 font-bold text-xs rounded-none hover:bg-purple-100 transition border border-purple-200 shadow-2xs"
                                        >
                                            Reset Filters
                                        </button>
                                    </div>
                                </div>
                            </div>
                            {loading ? (
                                <div className="py-12 flex justify-center">
                                    <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-purple-600"></div>
                                </div>
                            ) : summaryData ? (
                                <div className="space-y-5">
                                    <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
                                        <div
                                            onClick={() => setSelectedCategory('ALL')}
                                            className="bg-white p-3.5 rounded-none border border-slate-100 shadow-sm flex items-center justify-between cursor-pointer hover:border-blue-300 hover:shadow-md transition-all group"
                                        >
                                            <div>
                                                <p className="text-[11px] font-bold text-slate-500 uppercase tracking-wider group-hover:text-blue-600">Total Collection</p>
                                                <p className="text-xl font-bold text-slate-900 mt-0.5">
                                                    {formatCurrency(summaryData.summary.grandTotal)}
                                                </p>
                                            </div>
                                            <div className="w-9 h-9 bg-blue-50 rounded-none flex items-center justify-center text-blue-600 group-hover:bg-blue-600 group-hover:text-white transition-colors">
                                                <IndianRupee size={18} />
                                            </div>
                                        </div>
                                        <div
                                            onClick={() => {
                                                setInitialMode('CASH');
                                                setSelectedCategory('ALL');
                                            }}
                                            className="bg-white p-3.5 rounded-none border border-slate-100 shadow-sm flex items-center justify-between cursor-pointer hover:border-green-300 hover:shadow-md transition-all group"
                                        >
                                            <div>
                                                <p className="text-[11px] font-bold text-slate-500 uppercase tracking-wider group-hover:text-green-600">Cash Total</p>
                                                <p className="text-xl font-bold text-emerald-600 mt-0.5">
                                                    {formatCurrency(summaryData.summary.totalCash)}
                                                </p>
                                            </div>
                                            <div className="w-9 h-9 bg-emerald-50 rounded-none flex items-center justify-center text-emerald-600 group-hover:bg-emerald-600 group-hover:text-white transition-colors">
                                                <span className="font-bold text-sm">C</span>
                                            </div>
                                        </div>
                                        <div
                                            onClick={() => {
                                                setInitialMode('UPI');
                                                setSelectedCategory('ALL');
                                            }}
                                            className="bg-white p-3.5 rounded-none border border-slate-100 shadow-sm flex items-center justify-between cursor-pointer hover:border-purple-300 hover:shadow-md transition-all group"
                                        >
                                            <div>
                                                <p className="text-[11px] font-bold text-slate-500 uppercase tracking-wider group-hover:text-purple-600">UPI Total</p>
                                                <p className="text-xl font-bold text-purple-600 mt-0.5">
                                                    {formatCurrency(summaryData.summary.totalUPI)}
                                                </p>
                                            </div>
                                            <div className="w-9 h-9 bg-purple-50 rounded-none flex items-center justify-center text-purple-600 group-hover:bg-purple-600 group-hover:text-white transition-colors">
                                                <span className="font-bold text-sm">U</span>
                                            </div>
                                        </div>
                                    </div>

                                    <div className="bg-white rounded-none border border-slate-300 overflow-hidden shadow-sm">
                                        <div className="px-5 py-3 border-b border-slate-300 bg-slate-100/70 flex justify-between items-center">
                                            <h3 className="text-sm font-bold text-slate-900">Detailed Breakdown</h3>
                                            <p className="text-[11px] text-slate-500 font-medium italic">Click a category for deep-dive analysis</p>
                                        </div>
                                        <div className="overflow-x-auto">
                                            <table className="w-full text-left divide-x divide-slate-200 border-collapse">
                                                <thead>
                                                    <tr className="bg-slate-100 border-b border-slate-300 divide-x divide-slate-300">
                                                        <th className="px-4 py-2.5 text-[11px] font-bold text-slate-500 uppercase tracking-wider">Category</th>
                                                        <th className="px-4 py-2.5 text-[11px] font-bold text-slate-500 uppercase tracking-wider text-right">Cash Received</th>
                                                        <th className="px-4 py-2.5 text-[11px] font-bold text-slate-500 uppercase tracking-wider text-right">UPI Received</th>
                                                        <th className="px-4 py-2.5 text-[11px] font-bold text-slate-700 uppercase tracking-wider text-right">Total Amount</th>
                                                    </tr>
                                                </thead>
                                                <tbody className="divide-y divide-slate-200 text-xs bg-white">
                                                    {Object.entries(summaryData.breakdown).map(([category, data]: [string, any]) => {
                                                        const isAsset = category.startsWith('ASSET_');
                                                        return (
                                                            <tr
                                                                key={category}
                                                                onClick={() => setSelectedCategory(category)}
                                                                className="hover:bg-blue-50/50 transition-all cursor-pointer group divide-x divide-slate-200"
                                                            >
                                                                <td className="px-4 py-2.5 font-bold text-slate-700 flex items-center gap-2">
                                                                    <div className="w-1.5 h-4 rounded-full transition-all bg-transparent group-hover:bg-slate-300"></div>
                                                                    {category === 'NEW_PATIENT' ? 'Registration' :
                                                                        category === 'CONSULTATION' ? 'Consultation' :
                                                                            category === 'DIAGNOSTIC' ? 'Diagnostics' : category}
                                                                </td>
                                                                <td className="px-4 py-2.5 text-right text-slate-600 font-medium">
                                                                    {isAsset ? '-' : formatCurrency(data.cash)}
                                                                </td>
                                                                <td className="px-4 py-2.5 text-right text-slate-600 font-medium">
                                                                    {isAsset ? '-' : formatCurrency(data.upi)}
                                                                </td>
                                                                <td className="px-4 py-2.5 text-right font-bold text-slate-900">
                                                                    {formatCurrency(data.total)}
                                                                </td>
                                                            </tr>
                                                        );
                                                    })}
                                                </tbody>
                                                <tfoot className="bg-slate-100/90 border-t border-slate-300">
                                                    <tr className="divide-x divide-slate-300">
                                                        <td className="px-4 py-2.5 font-bold text-slate-900 uppercase text-xs">Grand Total (Net Activity)</td>
                                                        <td className="px-4 py-2.5 text-right font-bold text-emerald-600 text-xs">{formatCurrency(summaryData.summary.totalCash)}</td>
                                                        <td className="px-4 py-2.5 text-right font-bold text-purple-600 text-xs">{formatCurrency(summaryData.summary.totalUPI)}</td>
                                                        <td className="px-4 py-2.5 text-right font-bold text-slate-900 text-xs">
                                                            {formatCurrency((Object.values(summaryData.breakdown) as any[]).reduce((acc: number, curr: any) => acc + curr.total, 0))}
                                                        </td>
                                                    </tr>
                                                </tfoot>
                                            </table>
                                        </div>
                                    </div>
                                </div>
                            ) : null}
                        </div>
                    ) : (
                        <>
                            {/* Filter Bar */}
                            <div className="p-3.5 bg-slate-50 border-b border-slate-300 space-y-2.5">
                                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-6 gap-2 text-xs">
                                    <div>
                                        <label className="block text-[11px] font-semibold text-slate-500 uppercase tracking-wider mb-1">Single Date</label>
                                        <input
                                            type="date"
                                            value={date}
                                            onChange={(e) => {
                                                setDate(e.target.value);
                                                setStartDate('');
                                                setEndDate('');
                                            }}
                                            className="w-full px-2.5 py-1.5 bg-white border border-slate-200 rounded-none text-xs font-medium text-slate-800 focus:outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 shadow-2xs transition-all"
                                        />
                                    </div>
                                    <div>
                                        <label className="block text-[11px] font-semibold text-slate-500 uppercase tracking-wider mb-1">Start Date</label>
                                        <input
                                            type="date"
                                            value={startDate}
                                            onChange={(e) => {
                                                setStartDate(e.target.value);
                                                setDate('');
                                            }}
                                            className="w-full px-2.5 py-1.5 bg-white border border-slate-200 rounded-none text-xs font-medium text-slate-800 focus:outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 shadow-2xs transition-all"
                                        />
                                    </div>
                                    <div>
                                        <label className="block text-[11px] font-semibold text-slate-500 uppercase tracking-wider mb-1">End Date</label>
                                        <input
                                            type="date"
                                            value={endDate}
                                            onChange={(e) => {
                                                setEndDate(e.target.value);
                                                setDate('');
                                            }}
                                            className="w-full px-2.5 py-1.5 bg-white border border-slate-200 rounded-none text-xs font-medium text-slate-800 focus:outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 shadow-2xs transition-all"
                                        />
                                    </div>
                                    <div>
                                        <label className="block text-[11px] font-semibold text-slate-500 uppercase tracking-wider mb-1">Status</label>
                                        <select
                                            value={status}
                                            onChange={(e) => setStatus(e.target.value)}
                                            className="w-full px-2.5 py-1.5 bg-white border border-slate-200 rounded-none text-xs font-semibold text-slate-800 focus:outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 shadow-2xs cursor-pointer transition-all"
                                        >
                                            <option value="ALL">All Status</option>
                                            <option value="PENDING">Pending</option>
                                            <option value="PAID">Paid</option>
                                            <option value="MERGED">Merged</option>
                                            <option value="CANCELLED">Cancelled</option>
                                        </select>
                                    </div>
                                    <div>
                                        <label className="block text-[11px] font-semibold text-slate-500 uppercase tracking-wider mb-1">Search</label>
                                        <div className="relative">
                                            <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400 w-3.5 h-3.5" />
                                            <input
                                                type="text"
                                                placeholder="Patient, ID or Invoice..."
                                                value={searchTerm}
                                                onChange={(e) => setSearchTerm(e.target.value)}
                                                className="w-full pl-8 pr-3 py-1.5 bg-white border border-slate-200 rounded-none text-xs font-medium text-slate-800 focus:outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 shadow-2xs transition-all placeholder:text-slate-400"
                                            />
                                        </div>
                                    </div>
                                    <div className="flex items-end">
                                        <button
                                            onClick={handleResetFilters}
                                            className="w-full px-3 py-1.5 bg-white hover:bg-slate-100 text-slate-700 rounded-none font-semibold border border-slate-200 shadow-2xs transition-colors cursor-pointer text-xs"
                                        >
                                            Reset Filters
                                        </button>
                                    </div>
                                </div>
                            </div>

                            {loading && requests.length === 0 ? (
                                <div className="py-16 flex justify-center bg-white">
                                    <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
                                </div>
                            ) : filteredRequests.length === 0 ? (
                                <div className="py-20 text-center text-slate-500 flex flex-col items-center bg-white">
                                    <div className="w-16 h-16 rounded-none bg-slate-100 flex items-center justify-center mb-3 border border-slate-200">
                                        <CheckCircle size={32} className="text-slate-400" />
                                    </div>
                                    <p className="text-base font-bold text-slate-800">All caught up!</p>
                                    <p className="text-xs text-slate-500 mt-1">No pending {activeTab === 'PENDING_ALL' ? 'payment' : activeTab.replace('_', ' ').toLowerCase()} requests found.</p>
                                </div>
                            ) : (
                                <div className="overflow-x-auto">
                                    <table className="w-full text-left border-collapse divide-x divide-slate-200">
                                        <thead>
                                            <tr className="border-b border-slate-300 bg-slate-100 divide-x divide-slate-300 text-[11px] font-bold text-slate-700 uppercase tracking-wider">
                                                <th className="px-3 py-2.5 text-center w-12 bg-slate-200/70 text-slate-700">#</th>
                                                <th className="px-3.5 py-2.5 min-w-[140px]">Request No.</th>
                                                <th className="px-4 py-2.5 min-w-[180px]">
                                                    {activeTab === 'ASSET_EXPENSES' ? 'Supplier / Provider' : 'Patient Details'}
                                                </th>
                                                <th className="px-3.5 py-2.5 text-center min-w-[110px]">Type</th>
                                                <th className="px-3.5 py-2.5 min-w-[160px]">
                                                    {activeTab === 'ASSET_EXPENSES' ? 'Expense Details' : activeTab === 'IP_ADMISSION' ? 'Doctor / Breakdown' : 'Doctor / Details'}
                                                </th>
                                                <th className="px-3.5 py-2.5 text-center min-w-[100px]">Status</th>
                                                <th className="px-4 py-2.5 text-right min-w-[110px]">Amount</th>
                                                <th className="px-3.5 py-2.5 text-center min-w-[110px] bg-slate-200/50">Action</th>
                                            </tr>
                                        </thead>
                                        <tbody className="divide-y divide-slate-200 bg-white text-xs">
                                            {filteredRequests.map((req, index) => {
                                                const isEven = index % 2 === 1;
                                                return (
                                                    <tr
                                                        key={req.id}
                                                        className={`divide-x divide-slate-200 transition-colors ${isEven ? 'bg-slate-50/70' : 'bg-white'
                                                            } hover:bg-blue-50/70`}
                                                    >
                                                        {/* SL # */}
                                                        <td className="px-3 py-2.5 text-center font-mono text-xs font-bold text-slate-500 bg-slate-100/60 align-middle">
                                                            {index + 1}
                                                        </td>

                                                        {/* Request No & Invoice No */}
                                                        <td className="px-3.5 py-2.5 whitespace-nowrap">
                                                            <div className="flex flex-col gap-0.5">
                                                                <span className="font-mono text-xs font-semibold text-slate-700 tracking-tight select-all">
                                                                    {req.requestNumber}
                                                                </span>
                                                                {req.invoiceNumber && (
                                                                    <button
                                                                        type="button"
                                                                        onClick={() => handleViewInvoice(req)}
                                                                        className="font-mono text-[11px] font-semibold text-blue-600 hover:text-blue-800 hover:underline inline-flex items-center gap-1 transition-colors cursor-pointer w-fit"
                                                                        title="Click to view Invoice"
                                                                    >
                                                                        <ReceiptText size={11} className="text-blue-500 shrink-0" />
                                                                        <span>{req.invoiceNumber}</span>
                                                                    </button>
                                                                )}
                                                            </div>
                                                        </td>

                                                        {/* Patient Details */}
                                                        <td className="px-4 py-2.5 whitespace-nowrap align-middle">
                                                            <div className="flex items-center gap-2">
                                                                {req.patientId ? (
                                                                    <button
                                                                        type="button"
                                                                        onClick={() => setQuickViewPatientId(req.patientId)}
                                                                        className="font-semibold text-slate-900 hover:text-blue-700 hover:underline text-xs text-left cursor-pointer transition-colors"
                                                                        title="Peek Patient 360"
                                                                    >
                                                                        {req.patientName || 'Patient'}
                                                                    </button>
                                                                ) : (
                                                                    <span className="font-semibold text-slate-900 text-xs">
                                                                        {req.patientName || req.ledgerName || 'N/A'}
                                                                    </span>
                                                                )}
                                                                {req.admissionId ? (
                                                                    <span className="px-1.5 py-0.5 rounded-none text-[10px] font-bold bg-indigo-50 text-indigo-700 border border-indigo-200/60 shrink-0">
                                                                        IP
                                                                    </span>
                                                                ) : req.ledgerName ? (
                                                                    <span className="px-1.5 py-0.5 rounded-none text-[10px] font-bold bg-amber-50 text-amber-700 border border-amber-200/60 shrink-0">
                                                                        EXPENSE
                                                                    </span>
                                                                ) : (
                                                                    <span className="px-1.5 py-0.5 rounded-none text-[10px] font-bold bg-sky-50 text-sky-700 border border-sky-200/60 shrink-0">
                                                                        OP
                                                                    </span>
                                                                )}
                                                            </div>
                                                        </td>

                                                        {/* Type */}
                                                        <td className="px-3.5 py-2.5 text-center whitespace-nowrap align-middle">
                                                            <span className="text-xs text-slate-600 font-medium">
                                                                {req.requestType === 'NEW_PATIENT' ? 'Registration' :
                                                                    req.requestType === 'CONSULTATION' ? (req.registrationFee && Number(req.registrationFee) > 0 ? 'Consultation + Reg' : 'Consultation') :
                                                                        req.requestType === 'DOCTOR_CHANGE_EXTRA' ? 'Doctor Change (+)' :
                                                                            req.requestType === 'DOCTOR_CHANGE_REFUND' ? 'Doctor Refund (-)' :
                                                                                req.requestType === 'DIAGNOSTIC' ? 'Diagnostic' :
                                                                                    req.requestType === 'IP_FINAL_BILL' ? 'IP Final Bill' :
                                                                                        req.requestType === 'ADMISSION_ADVANCE' ? 'IP Advance' :
                                                                                            req.requestType === 'ASSET_PURCHASE' ? 'Asset Purchase' :
                                                                                                req.requestType === 'ASSET_MAINTENANCE' ? 'Maintenance' :
                                                                                                    req.requestType === 'ASSET_AMC' ? 'Asset AMC' : 'Medication'}
                                                            </span>
                                                        </td>

                                                        {/* Doctor / Details */}
                                                        <td className="px-3.5 py-2.5 whitespace-nowrap text-slate-700 align-middle">
                                                            <div className="font-medium text-slate-900 text-xs">
                                                                {req.doctorName || (req.requestType === 'NEW_PATIENT' ? 'Front Desk' : 'Hospital')}
                                                            </div>
                                                            {req.registrationFee && Number(req.registrationFee) > 0 && (
                                                                <div className="text-[10px] text-slate-500 font-medium">
                                                                    (Consultation: ₹{Number(req.amount) - Number(req.registrationFee)} + Reg: ₹{Number(req.registrationFee)})
                                                                </div>
                                                            )}
                                                            {req.requestType === 'MEDICATION' && (
                                                                <button
                                                                    type="button"
                                                                    onClick={(e) => {
                                                                        e.stopPropagation();
                                                                        setSelectedMedicationRequest(req);
                                                                    }}
                                                                    className="mt-0.5 inline-flex items-center gap-1 text-[11px] font-semibold text-blue-600 hover:text-blue-800 hover:underline transition cursor-pointer"
                                                                    title="Click to view tablet names, quantities and rates"
                                                                >
                                                                    <Pill size={11} className="shrink-0" />
                                                                    <span>View Tablets</span>
                                                                </button>
                                                            )}
                                                            {req.requestType === 'DIAGNOSTIC' && req.status === 'PENDING' && (
                                                                <button
                                                                    type="button"
                                                                    onClick={(e) => {
                                                                        e.stopPropagation();
                                                                        setSelectedDiagnosticRequest(req);
                                                                    }}
                                                                    className="mt-0.5 inline-flex items-center gap-1 text-[11px] font-bold text-teal-700 hover:text-teal-900 hover:underline transition cursor-pointer"
                                                                    title="Open Investigation Billing Screen to remove declined tests and bill selected tests"
                                                                >
                                                                    <ReceiptText size={11} className="shrink-0" />
                                                                    <span>🔬 Bill & Edit Tests</span>
                                                                </button>
                                                            )}
                                                            {req.notes && (
                                                                <div className="text-[11px] text-slate-400 truncate max-w-[180px]" title={req.notes}>
                                                                    {req.notes}
                                                                </div>
                                                            )}
                                                        </td>

                                                        {/* Status */}
                                                        <td className="px-3.5 py-2.5 text-center whitespace-nowrap align-middle">
                                                            {req.status === 'PAID' ? (
                                                                <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-none text-[11px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200/60">
                                                                    <span className="w-1.5 h-1.5 rounded-none bg-emerald-500"></span>
                                                                    Paid
                                                                </span>
                                                            ) : req.status === 'PENDING' ? (
                                                                <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-none text-[11px] font-semibold bg-amber-50 text-amber-700 border border-amber-200/60">
                                                                    <span className="w-1.5 h-1.5 rounded-none bg-amber-500"></span>
                                                                    Pending
                                                                </span>
                                                            ) : req.status === 'CANCELLED' ? (
                                                                <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-none text-[11px] font-semibold bg-rose-50 text-rose-700 border border-rose-200/60">
                                                                    <span className="w-1.5 h-1.5 rounded-none bg-rose-500"></span>
                                                                    Cancelled
                                                                </span>
                                                            ) : (
                                                                <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-none text-[11px] font-semibold bg-slate-100 text-slate-700">
                                                                    {req.status}
                                                                </span>
                                                            )}
                                                        </td>

                                                        {/* Amount */}
                                                        <td className="px-4 py-2.5 text-right whitespace-nowrap font-mono font-bold text-slate-900 text-xs align-middle">
                                                            {formatCurrency(req.amount)}
                                                        </td>

                                                        {/* Actions */}
                                                        <td className="px-3.5 py-2.5 whitespace-nowrap text-center align-middle bg-slate-50/40">
                                                            <div className="flex items-center justify-center gap-1">
                                                                {req.status === 'PENDING' && (
                                                                    <button
                                                                        onClick={() => {
                                                                            setSelectedRequest(req);
                                                                            setIsPaymentModalOpen(true);
                                                                        }}
                                                                        className="px-3 py-1 bg-blue-600 hover:bg-blue-700 text-white rounded-none text-xs font-semibold shadow-xs transition cursor-pointer"
                                                                    >
                                                                        Collect
                                                                    </button>
                                                                )}
                                                                {req.status === 'PAID' && (
                                                                    <button
                                                                        onClick={() => handleViewInvoice(req)}
                                                                        className="p-1.5 text-slate-500 hover:text-blue-600 hover:bg-blue-50 rounded-none transition cursor-pointer"
                                                                        title="View Invoice"
                                                                    >
                                                                        <Eye size={15} />
                                                                    </button>
                                                                )}

                                                                <button
                                                                    className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-none transition cursor-pointer"
                                                                    title="Delete Request"
                                                                    onClick={() => handleDeleteRequest(req.id)}
                                                                >
                                                                    <Trash2 size={15} />
                                                                </button>
                                                            </div>
                                                        </td>
                                                    </tr>
                                                );
                                            })}
                                        </tbody>
                                    </table>
                                </div>
                            )}

                            {filteredRequests.length > 0 && (
                                <div className="bg-slate-100/90 border-t border-slate-300 px-4 py-2.5 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs">
                                    <div className="text-slate-500 font-medium">
                                        Total Requests: <span className="font-semibold text-slate-900">{filteredRequests.length}</span> Records
                                    </div>
                                    <div className="text-slate-600 font-medium">
                                        Cashier Payment Records
                                    </div>
                                </div>
                            )}
                        </>
                    )}
                </div>

                <MedicationItemsModal
                    isOpen={!!selectedMedicationRequest}
                    onClose={() => setSelectedMedicationRequest(null)}
                    request={selectedMedicationRequest}
                    onCollectPayment={(req) => {
                        setSelectedRequest(req);
                        setIsPaymentModalOpen(true);
                    }}
                />

                {/* Investigation's Billing Screen (Image 2) */}
                {selectedDiagnosticRequest && (
                    <div className="fixed inset-0 z-[10000] flex items-center justify-center bg-black/70 backdrop-blur-xs p-2 sm:p-4 overflow-y-auto">
                        <InvestigationBillingScreen
                            isModal
                            initialVisitId={selectedDiagnosticRequest.opVisitId}
                            initialPatientId={selectedDiagnosticRequest.patientId}
                            onClose={() => setSelectedDiagnosticRequest(null)}
                            onSuccess={() => {
                                setSelectedDiagnosticRequest(null);
                                fetchRequests(true);
                            }}
                        />
                    </div>
                )}

                <PaymentConfirmModal
                    isOpen={isPaymentModalOpen}
                    onClose={() => setIsPaymentModalOpen(false)}
                    onConfirm={handleConfirmPayment}
                    amount={selectedRequest ? parseFloat(selectedRequest.amount) : 0}
                    registrationFee={selectedRequest?.registrationFee ? parseFloat(selectedRequest.registrationFee) : undefined}
                    title={`Collect ${selectedRequest?.requestType?.replace('_', ' ')} Fee`}
                    description={`Confirm payment for ${selectedRequest?.patientName}`}
                />

                <InvoiceModal
                    isOpen={isInvoiceModalOpen}
                    onClose={() => setIsInvoiceModalOpen(false)}
                    invoice={invoiceData}
                />

                {/* Token Slip — shown after CONSULTATION payment confirmed */}
                {tokenSlipVisit && (
                    <TokenSlip
                        visit={tokenSlipVisit}
                        onClose={() => setTokenSlipVisit(null)}
                    />
                )}

                <DailyBreakdownModal
                    isOpen={!!selectedCategory}
                    onClose={() => {
                        setSelectedCategory(null);
                        setInitialMode(null);
                    }}
                    category={selectedCategory || ''}
                    summaryData={summaryData}
                    initialMode={initialMode}
                />

                <ConfirmDialog
                    isOpen={!!requestToDelete}
                    onCancel={() => setRequestToDelete(null)}
                    onConfirm={confirmDeleteRequest}
                    title="Delete Payment Request"
                    message="Are you sure you want to delete this payment request? This action cannot be undone."
                    confirmText="Delete"
                    isDestructive={true}
                />

                {/* Patient 360 QuickView Drawer */}
                <PatientQuickView
                    patientId={quickViewPatientId}
                    isOpen={!!quickViewPatientId}
                    onClose={() => setQuickViewPatientId(null)}
                />
            </main>
        </div>
    );
}

function DailyBreakdownModal({ isOpen, onClose, category, summaryData, initialMode }: { isOpen: boolean, onClose: () => void, category: string, summaryData: any, initialMode?: string | null }) {
    const [selectedMode, setSelectedMode] = useState<string | null>(null);

    // Filter by mode when the category changes (useful for initialMode logic)
    useEffect(() => {
        if (isOpen) {
            setSelectedMode(initialMode || null);
        }
    }, [isOpen, category, initialMode]);

    if (!isOpen || !summaryData) return null;

    // IP_FINAL_BILL is the stored type for IP admission bills;
    // it maps to the IP_BILL category key in the breakdown table.
    const normalizeType = (type: string) => type === 'IP_FINAL_BILL' ? 'IP_BILL' : type;
    const allRequests = category === 'ALL'
        ? summaryData.requests
        : summaryData.requests.filter((r: any) => normalizeType(r.requestType) === category);

    const requests = selectedMode
        ? allRequests.filter((r: any) => r.paymentMode === selectedMode)
        : allRequests;

    const categoryLabel = category === 'ALL' ? 'Overall Collection' :
        category === 'NEW_PATIENT' ? 'Registration' :
            category === 'CONSULTATION' ? 'Consultation' :
                category === 'DIAGNOSTIC' ? 'Diagnostics' : category;

    const cashTotal = allRequests.filter((r: any) => r.paymentMode === 'CASH').reduce((sum: number, r: any) => sum + parseFloat(r.amount), 0);
    const upiTotal = allRequests.filter((r: any) => r.paymentMode === 'UPI').reduce((sum: number, r: any) => sum + parseFloat(r.amount), 0);

    const handleClose = () => {
        setSelectedMode(null);
        onClose();
    };

    return (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs z-[100] flex items-center justify-center p-2 sm:p-4 animate-in fade-in duration-200">
            <div className="bg-slate-200/90 rounded-none w-full max-w-4xl max-h-[88vh] shadow-2xl overflow-hidden flex flex-col border border-slate-400/60 my-auto">
                {/* Header */}
                <div className="px-6 py-3.5 border-b border-slate-300 flex justify-between items-center bg-slate-200/95 flex-shrink-0">
                    <div>
                        <h3 className="text-lg font-bold text-slate-900">{categoryLabel} Breakdown</h3>
                        <p className="text-[11px] text-slate-600 font-medium">
                            {formatDate(summaryData.date)} • {allRequests.length} Transactions
                            {selectedMode && <span className="text-indigo-700 ml-2 font-bold">• Showing {selectedMode} Only</span>}
                        </p>
                    </div>
                    <button
                        onClick={handleClose}
                        className="w-8 h-8 rounded-none bg-slate-300 hover:bg-slate-400 text-slate-700 hover:text-slate-900 transition flex items-center justify-center border border-slate-400/60 cursor-pointer"
                    >
                        <X size={15} />
                    </button>
                </div>

                <div className="flex-1 overflow-y-auto p-4 space-y-3 bg-slate-200/70">
                    {/* Category Summary (Cash vs UPI for this specific category) */}
                    {!category.startsWith('ASSET_') && (
                        <div className={`grid gap-3 ${selectedMode ? 'grid-cols-1' : 'grid-cols-1 sm:grid-cols-2'}`}>
                            {(selectedMode === null || selectedMode === 'CASH') && (
                                <div
                                    onClick={() => setSelectedMode(selectedMode === 'CASH' ? null : 'CASH')}
                                    className={`p-3 rounded-none border transition-all cursor-pointer flex items-center justify-between ${selectedMode === 'CASH'
                                        ? 'bg-emerald-50 border-emerald-500 ring-2 ring-emerald-300 shadow-2xs'
                                        : 'bg-slate-100/90 border-slate-300 shadow-2xs hover:bg-slate-100'
                                        }`}
                                >
                                    <div>
                                        <p className="text-[10px] font-bold text-slate-600 uppercase tracking-wider">Cash Received ({categoryLabel})</p>
                                        <p className="text-lg font-bold text-emerald-700">{formatCurrency(cashTotal)}</p>
                                    </div>
                                    <div className={`px-2 py-1 rounded-none text-[10px] font-extrabold uppercase ${selectedMode === 'CASH' ? 'bg-emerald-600 text-white' : 'bg-emerald-100 text-emerald-800 border border-emerald-300'
                                        }`}>
                                        Cash
                                    </div>
                                </div>
                            )}
                            {(selectedMode === null || selectedMode === 'UPI') && (
                                <div
                                    onClick={() => setSelectedMode(selectedMode === 'UPI' ? null : 'UPI')}
                                    className={`p-3 rounded-none border transition-all cursor-pointer flex items-center justify-between ${selectedMode === 'UPI'
                                        ? 'bg-blue-50 border-blue-500 ring-2 ring-blue-300 shadow-2xs'
                                        : 'bg-slate-100/90 border-slate-300 shadow-2xs hover:bg-slate-100'
                                        }`}
                                >
                                    <div>
                                        <p className="text-[10px] font-bold text-slate-600 uppercase tracking-wider">UPI Received ({categoryLabel})</p>
                                        <p className="text-lg font-bold text-blue-700">{formatCurrency(upiTotal)}</p>
                                    </div>
                                    <div className={`px-2 py-1 rounded-none text-[10px] font-extrabold uppercase ${selectedMode === 'UPI' ? 'bg-blue-600 text-white' : 'bg-blue-100 text-blue-800 border border-blue-300'
                                        }`}>
                                        UPI
                                    </div>
                                </div>
                            )}
                        </div>
                    )}

                    <div className="bg-slate-100/90 rounded-none border border-slate-300 shadow-2xs overflow-hidden">
                        <table className="w-full text-left">
                            <thead className="bg-slate-200/90 border-b border-slate-300 text-[10px] font-bold text-slate-700 uppercase tracking-wider">
                                <tr>
                                    {category.startsWith('ASSET_') ? (
                                        <>
                                            <th className="px-4 py-2.5">Date</th>
                                            <th className="px-4 py-2.5">Supplier / Ledger</th>
                                            <th className="px-4 py-2.5 text-right">Amount</th>
                                        </>
                                    ) : (
                                        <>
                                            <th className="px-4 py-2.5">Token</th>
                                            {category === 'ALL' && (
                                                <th className="px-4 py-2.5">Category</th>
                                            )}
                                            <th className="px-4 py-2.5">Time</th>
                                            <th className="px-4 py-2.5">Patient Name</th>
                                            {(category === 'CONSULTATION' || category === 'DIAGNOSTIC' || category === 'ALL') && (
                                                <th className="px-4 py-2.5">
                                                    {category === 'CONSULTATION' ? 'Consultant' : (category === 'DIAGNOSTIC' ? 'Ref. Doctor' : 'Doctor')}
                                                </th>
                                            )}
                                            <th className="px-4 py-2.5 text-right">Amount</th>
                                            <th className="px-4 py-2.5 text-center">Mode</th>
                                        </>
                                    )}
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-200 bg-white/70">
                                {requests.length > 0 ? (
                                    requests.map((req: any) => (
                                        <tr key={req.id} className="hover:bg-slate-100/80 transition-colors">
                                            {category.startsWith('ASSET_') ? (
                                                <>
                                                    <td className="px-4 py-2 text-xs font-medium text-slate-700">
                                                        {formatDate(req.createdAt)}
                                                    </td>
                                                    <td className="px-4 py-2">
                                                        <p className="text-xs font-bold text-slate-900">{req.ledgerName || 'N/A'}</p>
                                                    </td>
                                                    <td className="px-4 py-2 text-right">
                                                        <span className="text-xs font-bold text-slate-900">{formatCurrency(req.amount)}</span>
                                                    </td>
                                                </>
                                            ) : (
                                                <>
                                                    <td className="px-4 py-2">
                                                        <span className="text-xs font-bold text-blue-800 bg-blue-100 px-1.5 py-0.5 rounded-none border border-blue-300">
                                                            {req.tokenNumber || '-'}
                                                        </span>
                                                    </td>
                                                    <td className="px-4 py-2 text-xs text-slate-600">
                                                        {new Date(req.confirmedAt || req.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                                                    </td>
                                                    {category === 'ALL' && (
                                                        <td className="px-4 py-2">
                                                            <span className="px-1.5 py-0.5 rounded-none text-[10px] font-bold uppercase bg-slate-200 text-slate-800">
                                                                {req.requestType?.replace('_', ' ')}
                                                            </span>
                                                        </td>
                                                    )}
                                                    <td className="px-4 py-2 text-xs font-bold text-slate-900">
                                                        {req.patientName}
                                                    </td>
                                                    {(category === 'CONSULTATION' || category === 'DIAGNOSTIC' || category === 'ALL') && (
                                                        <td className="px-4 py-2 text-xs text-slate-700 font-medium">
                                                            {req.doctorName || '-'}
                                                        </td>
                                                    )}
                                                    <td className="px-4 py-2 text-right">
                                                        <span className="text-xs font-bold text-slate-900">{formatCurrency(req.amount)}</span>
                                                    </td>
                                                    <td className="px-4 py-2 text-center">
                                                        <span className={`px-1.5 py-0.5 rounded-none text-[10px] font-bold uppercase ${req.paymentMode === 'CASH'
                                                            ? 'bg-emerald-100 text-emerald-800 border border-emerald-300'
                                                            : 'bg-blue-100 text-blue-800 border border-blue-300'
                                                            }`}>
                                                            {req.paymentMode}
                                                        </span>
                                                    </td>
                                                </>
                                            )}
                                        </tr>
                                    ))
                                ) : (
                                    <tr>
                                        <td colSpan={6} className="px-4 py-8 text-center text-slate-500 text-xs font-medium">
                                            No transactions found for this filter.
                                        </td>
                                    </tr>
                                )}
                            </tbody>
                        </table>
                    </div>
                </div>

                <div className="px-6 py-3 border-t border-slate-300 flex justify-end bg-slate-200/95 flex-shrink-0">
                    <button
                        onClick={handleClose}
                        className="px-4 py-1.5 bg-slate-900 text-white rounded-none text-xs font-bold uppercase tracking-wider hover:bg-black transition-colors cursor-pointer"
                    >
                        Close
                    </button>
                </div>
            </div>
        </div>
    );
}


export default function CashierDashboard() {
    return (
        <Suspense fallback={
            <div className="min-h-screen bg-slate-50 flex items-center justify-center">
                <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-teal-600"></div>
            </div>
        }>
            <CashierDashboardContent />
        </Suspense>
    );
}
