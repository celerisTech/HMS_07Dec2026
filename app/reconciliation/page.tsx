'use client';
import { useState, useEffect } from 'react';
import { format, startOfMonth, endOfMonth } from 'date-fns';
import { toast } from 'sonner';
import * as XLSX from 'xlsx';
import StandardHeader from '../components/StandardHeader';
import Link from 'next/link';
import { ArrowLeft, Download, TrendingDown, TrendingUp, DollarSign } from 'lucide-react';
import { hmsStore } from '@/lib/services/store.service';
import { authService } from '@/lib/services/auth.service';

export default function ReconciliationPage() {
    const [startDate, setStartDate] = useState(format(startOfMonth(new Date()), 'yyyy-MM-dd'));
    const [endDate, setEndDate] = useState(format(endOfMonth(new Date()), 'yyyy-MM-dd'));
    const [loading, setLoading] = useState(false);
    const [reportData, setReportData] = useState<any[]>([]);
    const [currentUser, setCurrentUser] = useState<any>(null);
    const [summary, setSummary] = useState({
        totalNet: 0,
        totalDoctorOwes: 0,
        totalHospitalOwes: 0
    });

    useEffect(() => {
        const localUser = authService.getCurrentUser();
        if (localUser) setCurrentUser(localUser);

        const cacheKey = `reconciliation_${startDate}_${endDate}`;
        const cached = hmsStore.get<{ data: any[]; summary: any }>(cacheKey);
        if (cached) {
            setReportData(cached.data);
            setSummary(cached.summary);
            setLoading(false);
            fetchReport(false);
        } else {
            fetchReport(true);
        }
    }, [startDate, endDate]);

    const fetchReport = async (showSpinner = true) => {
        if (showSpinner) setLoading(true);
        try {
            const response = await fetch(`/api/reconciliation?startDate=${startDate}&endDate=${endDate}`);
            const result = await response.json();

            if (result.success) {
                setReportData(result.data);
                const sum = calculateSummary(result.data);
                hmsStore.set(`reconciliation_${startDate}_${endDate}`, { data: result.data, summary: sum }, 60000);
            } else {
                if (showSpinner) toast.error(result.error || 'Failed to fetch report');
            }
        } catch (error) {
            console.error('Error fetching report:', error);
            if (showSpinner) toast.error('Failed to load report');
        } finally {
            setLoading(false);
        }
    };

    const calculateSummary = (data: any[]) => {
        const sum = data.reduce((acc, curr) => ({
            totalNet: acc.totalNet + (curr.netAmount || 0),
            totalDoctorOwes: acc.totalDoctorOwes + (curr.doctorOwesHospital || 0),
            totalHospitalOwes: acc.totalHospitalOwes + (curr.hospitalOwesDoctor || 0)
        }), { totalNet: 0, totalDoctorOwes: 0, totalHospitalOwes: 0 });
        setSummary(sum);
        return sum;
    };

    const exportToExcel = () => {
        if (reportData.length === 0) return;

        const excelData = reportData.map(row => ({
            'Doctor Name': row.doctorName,
            'Consultation (Digital)': row.consultationDigital,
            'Consultation (Cash)': row.consultationCash,
            'Medicine (Digital)': row.medicineDigital,
            'Medicine (Cash)': row.medicineCash,
            'Others (Digital)': row.othersDigital,
            'Others (Cash)': row.othersCash,
            'Doctor Owes Hospital': row.doctorOwesHospital,
            'Hospital Owes Doctor': row.hospitalOwesDoctor,
            'Net Amount (Pos = Hosp pays Doc)': row.netAmount
        }));

        const ws = XLSX.utils.json_to_sheet(excelData);
        const wb = XLSX.utils.book_new();
        XLSX.utils.book_append_sheet(wb, ws, 'Reconciliation');
        XLSX.writeFile(wb, `Reconciliation_${startDate}_to_${endDate}.xlsx`);
    };

    const formatCurrency = (amount: number) => {
        return new Intl.NumberFormat('en-IN', {
            style: 'currency',
            currency: 'INR'
        }).format(amount);
    };

    return (
        <div className="min-h-screen bg-slate-50 text-slate-900">
            <StandardHeader 
                onSync={fetchReport} 
                isSyncing={loading} 
            />
            <main className="max-w-7xl mx-auto px-6 py-8 space-y-8">
                {/* Page Header */}
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
                    <div className="flex items-center gap-4">
                        <Link href="/dashboard" className="p-2.5 text-slate-500 hover:text-slate-700 hover:bg-white hover:shadow-sm border border-transparent hover:border-slate-200 rounded-xl transition-all">
                            <ArrowLeft size={20} />
                        </Link>
                        <div>
                            <h1 className="text-4xl font-bold text-slate-900 tracking-tight">Financial Reconciliation</h1>
                            <p className="text-slate-500 text-sm mt-1">Track settlements and financial balance between doctors and hospital</p>
                        </div>
                    </div>
                    {currentUser?.role === 'DOCTOR' && (
                        <div className="px-4 py-2 bg-blue-100 text-blue-800 text-sm rounded-xl font-bold border border-blue-200 shadow-sm">
                            Viewing as: {currentUser.username}
                        </div>
                    )}
                </div>

            {/* Controls */}
            <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6 mb-6">
                <div className="flex flex-wrap items-end gap-4">
                    <div>
                        <label className="block text-sm font-medium text-gray-700 mb-1">Start Date</label>
                        <input
                            type="date"
                            value={startDate}
                            onChange={(e) => setStartDate(e.target.value)}
                            className="px-4 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500 outline-none"
                        />
                    </div>
                    <div>
                        <label className="block text-sm font-medium text-gray-700 mb-1">End Date</label>
                        <input
                            type="date"
                            value={endDate}
                            onChange={(e) => setEndDate(e.target.value)}
                            className="px-4 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500 outline-none"
                        />
                    </div>
                    <div className="flex-1"></div>
                    <button
                        onClick={exportToExcel}
                        className="flex items-center gap-2 px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 transition-colors"
                    >
                        <Download className="w-4 h-4" />
                        Export Excel
                    </button>
                </div>
            </div>

            {/* Summary Cards */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8">
                <div className="bg-white p-6 rounded-xl shadow-sm border border-red-100">
                    <div className="flex items-center gap-4">
                        <div className="p-3 bg-red-50 text-red-600 rounded-lg">
                            <TrendingDown className="w-6 h-6" />
                        </div>
                        <div>
                            <p className="text-sm font-medium text-gray-500">Doctor Owes Hospital</p>
                            <h3 className="text-2xl font-bold text-gray-900">{formatCurrency(summary.totalDoctorOwes)}</h3>
                            <p className="text-xs text-red-500">Collected Cash (Meds/Others)</p>
                        </div>
                    </div>
                </div>

                <div className="bg-white p-6 rounded-xl shadow-sm border border-emerald-100">
                    <div className="flex items-center gap-4">
                        <div className="p-3 bg-emerald-50 text-emerald-600 rounded-lg">
                            <TrendingUp className="w-6 h-6" />
                        </div>
                        <div>
                            <p className="text-sm font-medium text-gray-500">Hospital Owes Doctor</p>
                            <h3 className="text-2xl font-bold text-gray-900">{formatCurrency(summary.totalHospitalOwes)}</h3>
                            <p className="text-xs text-emerald-500">Collected Online (Consultation)</p>
                        </div>
                    </div>
                </div>

                <div className="bg-white p-6 rounded-xl shadow-sm border border-blue-100">
                    <div className="flex items-center gap-4">
                        <div className="p-3 bg-blue-50 text-blue-600 rounded-lg">
                            <DollarSign className="w-6 h-6" />
                        </div>
                        <div>
                            <p className="text-sm font-medium text-gray-500">Net Payable to Doctor</p>
                            <h3 className={`text-2xl font-bold ${summary.totalNet >= 0 ? 'text-green-600' : 'text-red-600'}`}>
                                {formatCurrency(summary.totalNet)}
                            </h3>
                            <p className="text-xs text-blue-500">Final Settlement Amount</p>
                        </div>
                    </div>
                </div>
            </div>
            {/* Detailed Table */}
            <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden">
                <div className="overflow-x-auto">
                    <table className="w-full text-sm text-left">
                        <thead className="bg-gray-50 text-gray-700 font-medium border-b">
                            <tr>
                                <th className="px-6 py-4">Doctor Name</th>
                                <th className="px-4 py-4 text-right bg-blue-50">Consultation<br /><span className="text-xs text-gray-500 font-normal">Digital</span></th>
                                <th className="px-4 py-4 text-right">Consultation<br /><span className="text-xs text-gray-500 font-normal">Cash</span></th>
                                <th className="px-4 py-4 text-right bg-blue-50">Medicine<br /><span className="text-xs text-gray-500 font-normal">Digital</span></th>
                                <th className="px-4 py-4 text-right">Medicine<br /><span className="text-xs text-gray-500 font-normal">Cash</span></th>
                                <th className="px-4 py-4 text-right bg-blue-50">Others<br /><span className="text-xs text-gray-500 font-normal">Digital</span></th>
                                <th className="px-4 py-4 text-right">Others<br /><span className="text-xs text-gray-500 font-normal">Cash</span></th>
                                <th className="px-4 py-4 text-right font-semibold text-red-600 bg-red-50">Dr Owes Hosp</th>
                                <th className="px-4 py-4 text-right font-semibold text-emerald-600 bg-emerald-50">Hosp Owes Dr</th>
                                <th className="px-6 py-4 text-right font-bold border-l">Net Amount</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-gray-100">
                            {loading ? (
                                <tr>
                                    <td colSpan={10} className="px-6 py-8 text-center text-gray-500">Loading data...</td>
                                </tr>
                            ) : reportData.length === 0 ? (
                                <tr>
                                    <td colSpan={10} className="px-6 py-8 text-center text-gray-500">No data found for selected period</td>
                                </tr>
                            ) : (
                                reportData.map((row, idx) => (
                                    <tr key={idx} className="hover:bg-gray-50">
                                        <td className="px-6 py-4 font-medium text-gray-900">{row.doctorName}</td>
                                        <td className="px-4 py-4 text-right bg-blue-50/30 text-gray-600">{row.consultationDigital || '-'}</td>
                                        <td className="px-4 py-4 text-right text-gray-600">{row.consultationCash || '-'}</td>
                                        <td className="px-4 py-4 text-right bg-blue-50/30 text-gray-600">{row.medicineDigital || '-'}</td>
                                        <td className="px-4 py-4 text-right text-gray-600">{row.medicineCash || '-'}</td>
                                        <td className="px-4 py-4 text-right bg-blue-50/30 text-gray-600">{row.othersDigital || '-'}</td>
                                        <td className="px-4 py-4 text-right text-gray-600">{row.othersCash || '-'}</td>
                                        <td className="px-4 py-4 text-right font-medium text-red-600 bg-red-50/30">{formatCurrency(row.doctorOwesHospital)}</td>
                                        <td className="px-4 py-4 text-right font-medium text-emerald-600 bg-emerald-50/30">{formatCurrency(row.hospitalOwesDoctor)}</td>
                                        <td className={`px-6 py-4 text-right font-bold border-l ${row.netAmount >= 0 ? 'text-green-600' : 'text-red-600'}`}>
                                            {formatCurrency(row.netAmount)}
                                        </td>
                                    </tr>
                                ))
                            )}
                        </tbody>
                    </table>
                </div>
            </div>
            </main>
        </div>
);
}