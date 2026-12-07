'use client';

import { useState, useEffect, useMemo } from 'react';
import {
    Plus, Search, Edit2, Trash2, Save, X,
    Activity, IndianRupee, Tag, Clock, ArrowLeft, Check, RefreshCw
} from 'lucide-react';
import Link from 'next/link';
import StandardHeader from '@/app/components/StandardHeader';
import ConfirmDialog from '@/app/components/ConfirmDialog';

// Safe toast helper
const toast = {
    success: (msg: string) => {
        if (typeof window !== 'undefined') {
            import('sonner').then(m => m.toast.success(msg)).catch(() => {});
        }
    },
    error: (msg: string) => {
        if (typeof window !== 'undefined') {
            import('sonner').then(m => m.toast.error(msg)).catch(() => {});
        }
    }
};

const CATEGORIES = [
    'All',
    'Physiotherapy',
    'Nursing Procedure',
    'Minor Surgery',
    'Rehabilitation',
    'General'
];

const CATEGORY_COLORS: Record<string, string> = {
    'Physiotherapy': 'bg-emerald-50 text-emerald-800 border-emerald-200',
    'Nursing Procedure': 'bg-blue-50 text-blue-800 border-blue-200',
    'Minor Surgery': 'bg-rose-50 text-rose-800 border-rose-200',
    'Rehabilitation': 'bg-purple-50 text-purple-800 border-purple-200',
    'General': 'bg-amber-50 text-amber-800 border-amber-200',
    'Other': 'bg-slate-50 text-slate-700 border-slate-200'
};

export default function TreatmentsMasterPortal() {
    const [treatments, setTreatments] = useState<any[]>([]);
    const [loading, setLoading] = useState(true);
    const [searchTerm, setSearchTerm] = useState('');
    const [activeCategory, setActiveCategory] = useState('All');
    const [isModalOpen, setIsModalOpen] = useState(false);
    const [editingItem, setEditingItem] = useState<any>(null);

    const [formData, setFormData] = useState({
        name: '',
        category: 'Physiotherapy',
        customCategory: '',
        defaultRate: '',
        duration: '',
        description: ''
    });
    const [isCustomCategory, setIsCustomCategory] = useState(false);

    const [confirmDialog, setConfirmDialog] = useState<{
        isOpen: boolean;
        title: string;
        message: string;
        onConfirm: () => void;
    }>({
        isOpen: false,
        title: '',
        message: '',
        onConfirm: () => { }
    });

    const fetchTreatments = async () => {
        setLoading(true);
        try {
            const res = await fetch('/api/admin/treatments');
            const result = await res.json();
            if (result.success) {
                setTreatments(result.data || []);
            } else {
                toast.error(result.error || 'Failed to load treatments');
            }
        } catch {
            toast.error('Error fetching treatment procedures');
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchTreatments();
    }, []);

    const handleOpenModal = (item: any = null) => {
        if (item) {
            setEditingItem(item);
            setFormData({
                name: item.name,
                category: item.category,
                customCategory: '',
                defaultRate: item.defaultRate?.toString() || '0',
                duration: item.duration || '',
                description: item.description || ''
            });
            setIsCustomCategory(false);
        } else {
            setEditingItem(null);
            setFormData({
                name: '',
                category: activeCategory !== 'All' ? activeCategory : 'Physiotherapy',
                customCategory: '',
                defaultRate: '',
                duration: '',
                description: ''
            });
            setIsCustomCategory(false);
        }
        setIsModalOpen(true);
    };

    const handleSave = async (e: React.FormEvent) => {
        e.preventDefault();
        const finalCategory = isCustomCategory ? formData.customCategory.trim() : formData.category;

        if (!formData.name.trim()) {
            toast.error('Please enter a procedure / treatment name');
            return;
        }
        if (!finalCategory) {
            toast.error('Please select or specify a category');
            return;
        }

        const rateNum = parseFloat(formData.defaultRate);
        if (isNaN(rateNum) || rateNum < 0) {
            toast.error('Please enter a valid non-negative rate');
            return;
        }

        const payload = {
            id: editingItem?.id,
            name: formData.name.trim(),
            category: finalCategory,
            defaultRate: rateNum,
            duration: formData.duration.trim() || undefined,
            description: formData.description.trim() || undefined
        };

        try {
            const url = '/api/admin/treatments';
            const method = editingItem ? 'PUT' : 'POST';
            const res = await fetch(url, {
                method,
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(payload)
            });
            const result = await res.json();

            if (result.success) {
                toast.success(editingItem ? 'Procedure updated successfully' : 'New procedure added successfully');
                setIsModalOpen(false);
                fetchTreatments();
            } else {
                toast.error(result.error || 'Failed to save treatment');
            }
        } catch {
            toast.error('Network error while saving treatment');
        }
    };

    const handleDelete = (item: any) => {
        setConfirmDialog({
            isOpen: true,
            title: 'Delete Treatment Procedure',
            message: `Are you sure you want to delete "${item.name}"? Doctors will no longer be able to select this from the treatment catalog.`,
            onConfirm: async () => {
                try {
                    const res = await fetch(`/api/admin/treatments?id=${encodeURIComponent(item.id)}`, {
                        method: 'DELETE'
                    });
                    const result = await res.json();
                    if (result.success) {
                        toast.success('Procedure deleted successfully');
                        fetchTreatments();
                    } else {
                        toast.error(result.error || 'Failed to delete');
                    }
                } catch {
                    toast.error('Error deleting procedure');
                }
            }
        });
    };

    const filteredTreatments = useMemo(() => {
        return treatments.filter(t => {
            const matchesCat = activeCategory === 'All' || t.category?.toLowerCase() === activeCategory.toLowerCase();
            const matchesSearch = !searchTerm ||
                t.name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
                t.category?.toLowerCase().includes(searchTerm.toLowerCase());
            return matchesCat && matchesSearch;
        });
    }, [treatments, activeCategory, searchTerm]);

    const stats = useMemo(() => {
        const total = treatments.length;
        const categoriesCount = new Set(treatments.map(t => t.category)).size;
        const avg = total > 0 ? (treatments.reduce((sum, t) => sum + (t.defaultRate || 0), 0) / total) : 0;
        return { total, categoriesCount, avg };
    }, [treatments]);

    return (
        <div className="min-h-screen bg-[#f8fafc] flex flex-col font-sans text-slate-800">
            <StandardHeader />

            <main className="flex-1 max-w-[1400px] w-full mx-auto px-4 py-4 space-y-4">
                {/* ── Top Breadcrumb & Action Strip ── */}
                <div className="flex flex-wrap items-center justify-between gap-3 bg-white p-3.5 rounded-lg border border-slate-200 shadow-2xs">
                    <div className="flex items-center gap-3">
                        <Link
                            href="/dashboard"
                            className="p-1.5 text-slate-500 hover:text-slate-800 hover:bg-slate-100 rounded transition-colors"
                            title="Back to Dashboard"
                        >
                            <ArrowLeft size={16} />
                        </Link>
                        <div>
                            <div className="flex items-center gap-2">
                                <h1 className="text-base font-bold text-slate-900 tracking-tight">
                                    Treatment & Procedures Master
                                </h1>
                                <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-teal-50 text-teal-800 border border-teal-200">
                                    {treatments.length} Procedures
                                </span>
                            </div>
                            <p className="text-xs text-slate-500">
                                Manage hospital clinical procedures, physiotherapy packages, nursing care, and rates
                            </p>
                        </div>
                    </div>

                    <div className="flex items-center gap-2">
                        <Link
                            href="/admin/diagnostics"
                            className="px-3 py-1.5 text-xs font-semibold text-slate-700 bg-slate-50 hover:bg-slate-100 border border-slate-300 rounded shadow-2xs transition-colors flex items-center gap-1.5"
                        >
                            <Activity size={13} className="text-indigo-600" />
                            Diagnostics Master
                        </Link>
                        <button
                            type="button"
                            onClick={fetchTreatments}
                            className="p-1.5 text-slate-500 hover:text-slate-800 hover:bg-slate-100 border border-slate-300 rounded shadow-2xs transition-colors"
                            title="Refresh Catalog"
                        >
                            <RefreshCw size={14} className={loading ? 'animate-spin' : ''} />
                        </button>
                        <button
                            type="button"
                            onClick={() => handleOpenModal()}
                            className="px-3.5 py-1.5 text-xs font-bold text-white bg-teal-600 hover:bg-teal-700 rounded shadow-2xs transition-colors flex items-center gap-1.5 cursor-pointer"
                        >
                            <Plus size={14} className="stroke-[3]" />
                            Add Procedure
                        </button>
                    </div>
                </div>

                {/* ── Summary Stats ── */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div className="bg-white p-3 rounded-lg border border-slate-200 shadow-2xs flex items-center justify-between">
                        <div>
                            <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider block">Total Procedures</span>
                            <span className="text-xl font-extrabold text-slate-900 font-mono">{stats.total}</span>
                        </div>
                        <div className="w-10 h-10 rounded-full bg-teal-50 border border-teal-200 flex items-center justify-center text-teal-700 font-bold">
                            <Activity size={18} />
                        </div>
                    </div>

                    <div className="bg-white p-3 rounded-lg border border-slate-200 shadow-2xs flex items-center justify-between">
                        <div>
                            <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider block">Specialty Categories</span>
                            <span className="text-xl font-extrabold text-indigo-900 font-mono">{stats.categoriesCount}</span>
                        </div>
                        <div className="w-10 h-10 rounded-full bg-indigo-50 border border-indigo-200 flex items-center justify-center text-indigo-700 font-bold">
                            <Tag size={18} />
                        </div>
                    </div>

                    <div className="bg-white p-3 rounded-lg border border-slate-200 shadow-2xs flex items-center justify-between">
                        <div>
                            <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider block">Average Rate</span>
                            <span className="text-xl font-extrabold text-emerald-900 font-mono">₹{stats.avg.toFixed(2)}</span>
                        </div>
                        <div className="w-10 h-10 rounded-full bg-emerald-50 border border-emerald-200 flex items-center justify-center text-emerald-700 font-bold">
                            <IndianRupee size={18} />
                        </div>
                    </div>
                </div>

                {/* ── Search & Filter Strip ── */}
                <div className="bg-white p-3 rounded-lg border border-slate-200 shadow-2xs space-y-2.5">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                        {/* Search Input */}
                        <div className="relative flex-1 min-w-[240px] max-w-md">
                            <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                            <input
                                type="text"
                                value={searchTerm}
                                onChange={(e) => setSearchTerm(e.target.value)}
                                placeholder="Search procedure name, department or category..."
                                className="w-full pl-9 pr-3 py-1.5 bg-slate-50 border border-slate-300 rounded text-xs text-slate-800 focus:outline-none focus:border-teal-500 shadow-2xs font-medium"
                            />
                        </div>

                        {/* Category Pills */}
                        <div className="flex items-center gap-1.5 flex-wrap text-xs">
                            {CATEGORIES.map(cat => (
                                <button
                                    key={cat}
                                    type="button"
                                    onClick={() => setActiveCategory(cat)}
                                    className={`px-3 py-1 rounded-full font-bold transition-all cursor-pointer text-[11px] border ${
                                        activeCategory === cat
                                            ? 'bg-teal-600 text-white border-teal-600 shadow-2xs'
                                            : 'bg-slate-100 text-slate-600 border-slate-200 hover:bg-slate-200/70'
                                    }`}
                                >
                                    {cat}
                                </button>
                            ))}
                        </div>
                    </div>
                </div>

                {/* ── Procedures Table ── */}
                <div className="bg-white rounded-lg border border-slate-200 shadow-2xs overflow-hidden">
                    <div className="overflow-x-auto">
                        <table className="w-full text-left text-xs border-collapse">
                            <thead>
                                <tr className="bg-slate-100/80 border-b border-slate-200 text-slate-700 uppercase font-bold text-[11px] tracking-wider">
                                    <th className="py-2.5 px-3.5 text-center w-14">S.No</th>
                                    <th className="py-2.5 px-3.5">Procedure / Treatment Name</th>
                                    <th className="py-2.5 px-3.5 w-48">Category</th>
                                    <th className="py-2.5 px-3.5 w-36">Duration / Sitting</th>
                                    <th className="py-2.5 px-3.5 text-right w-36">Standard Rate</th>
                                    <th className="py-2.5 px-3.5 text-center w-24">Actions</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100">
                                {loading ? (
                                    <tr>
                                        <td colSpan={6} className="py-8 text-center text-slate-400">
                                            Loading procedures master...
                                        </td>
                                    </tr>
                                ) : filteredTreatments.length === 0 ? (
                                    <tr>
                                        <td colSpan={6} className="py-8 text-center text-slate-400 italic">
                                            No procedures found matching your search.
                                        </td>
                                    </tr>
                                ) : (
                                    filteredTreatments.map((item, idx) => {
                                        const badgeStyle = CATEGORY_COLORS[item.category] || CATEGORY_COLORS['Other'];
                                        return (
                                            <tr key={item.id} className="hover:bg-teal-50/40 transition-colors">
                                                <td className="py-2.5 px-3.5 text-center text-slate-400 font-mono text-[11px]">
                                                    {idx + 1}.
                                                </td>
                                                <td className="py-2.5 px-3.5 font-bold text-slate-900">
                                                    {item.name}
                                                    {item.description && (
                                                        <span className="block text-[11px] font-normal text-slate-500 mt-0.5">
                                                            {item.description}
                                                        </span>
                                                    )}
                                                </td>
                                                <td className="py-2.5 px-3.5">
                                                    <span className={`inline-block px-2.5 py-0.5 rounded-full text-[11px] font-semibold border ${badgeStyle}`}>
                                                        {item.category}
                                                    </span>
                                                </td>
                                                <td className="py-2.5 px-3.5 text-slate-600 flex items-center gap-1 font-medium">
                                                    {item.duration ? (
                                                        <>
                                                            <Clock size={12} className="text-slate-400" />
                                                            <span>{item.duration}</span>
                                                        </>
                                                    ) : (
                                                        <span className="text-slate-300">—</span>
                                                    )}
                                                </td>
                                                <td className="py-2.5 px-3.5 text-right font-mono font-bold text-teal-900 text-sm">
                                                    ₹{Number(item.defaultRate || 0).toFixed(2)}
                                                </td>
                                                <td className="py-2.5 px-3.5 text-center">
                                                    <div className="flex items-center justify-center gap-1.5">
                                                        <button
                                                            type="button"
                                                            onClick={() => handleOpenModal(item)}
                                                            className="p-1.5 text-slate-500 hover:text-teal-700 hover:bg-teal-50 rounded transition-colors"
                                                            title="Edit procedure / rate"
                                                        >
                                                            <Edit2 size={13} />
                                                        </button>
                                                        <button
                                                            type="button"
                                                            onClick={() => handleDelete(item)}
                                                            className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded transition-colors"
                                                            title="Delete procedure"
                                                        >
                                                            <Trash2 size={13} />
                                                        </button>
                                                    </div>
                                                </td>
                                            </tr>
                                        );
                                    })
                                )}
                            </tbody>
                        </table>
                    </div>
                </div>
            </main>

            {/* ── Add / Edit Procedure Modal ── */}
            {isModalOpen && (
                <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-2xs animate-in fade-in duration-150">
                    <div className="bg-white rounded-lg shadow-2xl border border-slate-300 w-full max-w-md overflow-hidden animate-in zoom-in-95 duration-150">
                        <div className="bg-[#f8fafc] border-b border-slate-200 px-4 py-3 flex items-center justify-between">
                            <h3 className="text-sm font-bold text-slate-900 flex items-center gap-1.5">
                                <Activity size={15} className="text-teal-600" />
                                {editingItem ? 'Edit Procedure' : 'Add New Procedure'}
                            </h3>
                            <button
                                type="button"
                                onClick={() => setIsModalOpen(false)}
                                className="text-slate-400 hover:text-slate-700"
                            >
                                <X size={15} />
                            </button>
                        </div>

                        <form onSubmit={handleSave} className="p-4 space-y-3.5 text-xs">
                            <div>
                                <label className="block text-xs font-bold text-slate-700 mb-1">
                                    Procedure / Treatment Name <span className="text-rose-500">*</span>
                                </label>
                                <input
                                    type="text"
                                    value={formData.name}
                                    onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                                    placeholder="e.g. Acupuncture, Laser Therapy, Knee Injection"
                                    className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded text-xs text-slate-800 focus:outline-none focus:border-teal-500 shadow-2xs font-medium"
                                    autoFocus
                                    required
                                />
                            </div>

                            <div>
                                <div className="flex items-center justify-between mb-1">
                                    <label className="block text-xs font-bold text-slate-700">
                                        Category <span className="text-rose-500">*</span>
                                    </label>
                                    <button
                                        type="button"
                                        onClick={() => setIsCustomCategory(!isCustomCategory)}
                                        className="text-[11px] text-teal-700 hover:underline font-semibold cursor-pointer"
                                    >
                                        {isCustomCategory ? 'Choose from list' : '+ Custom Category'}
                                    </button>
                                </div>

                                {isCustomCategory ? (
                                    <input
                                        type="text"
                                        value={formData.customCategory}
                                        onChange={(e) => setFormData({ ...formData, customCategory: e.target.value })}
                                        placeholder="Type custom category name..."
                                        className="w-full px-2.5 py-1.5 bg-white border border-teal-300 rounded text-xs text-slate-800 focus:outline-none focus:border-teal-500 shadow-2xs"
                                        required
                                    />
                                ) : (
                                    <select
                                        value={formData.category}
                                        onChange={(e) => setFormData({ ...formData, category: e.target.value })}
                                        className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded text-xs text-slate-800 focus:outline-none focus:border-teal-500 shadow-2xs cursor-pointer font-medium"
                                    >
                                        {CATEGORIES.filter(c => c !== 'All').map(c => (
                                            <option key={c} value={c}>{c}</option>
                                        ))}
                                    </select>
                                )}
                            </div>

                            <div className="grid grid-cols-2 gap-3">
                                <div>
                                    <label className="block text-xs font-bold text-slate-700 mb-1">
                                        Standard Rate (₹) <span className="text-rose-500">*</span>
                                    </label>
                                    <div className="relative">
                                        <span className="absolute left-2.5 top-1/2 -translate-y-1/2 font-bold text-slate-400">₹</span>
                                        <input
                                            type="number"
                                            step="0.01"
                                            min="0"
                                            value={formData.defaultRate}
                                            onChange={(e) => setFormData({ ...formData, defaultRate: e.target.value })}
                                            placeholder="500.00"
                                            className="w-full pl-7 pr-2.5 py-1.5 bg-white border border-slate-300 rounded text-xs text-slate-800 focus:outline-none focus:border-teal-500 shadow-2xs font-mono font-bold"
                                            required
                                        />
                                    </div>
                                </div>

                                <div>
                                    <label className="block text-xs font-bold text-slate-700 mb-1">
                                        Duration / Sitting
                                    </label>
                                    <input
                                        type="text"
                                        value={formData.duration}
                                        onChange={(e) => setFormData({ ...formData, duration: e.target.value })}
                                        placeholder="e.g. 30 mins, 1 sitting"
                                        className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded text-xs text-slate-800 focus:outline-none focus:border-teal-500 shadow-2xs"
                                    />
                                </div>
                            </div>

                            <div>
                                <label className="block text-xs font-bold text-slate-700 mb-1">
                                    Description / Clinical Notes
                                </label>
                                <textarea
                                    value={formData.description}
                                    onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                                    rows={2}
                                    placeholder="Clinical purpose, indications, or preparation instructions..."
                                    className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded text-xs text-slate-800 focus:outline-none focus:border-teal-500 shadow-2xs resize-none"
                                />
                            </div>

                            <div className="pt-2 flex items-center justify-end gap-2 border-t border-slate-200">
                                <button
                                    type="button"
                                    onClick={() => setIsModalOpen(false)}
                                    className="px-3.5 py-1.5 border border-slate-300 text-slate-700 hover:bg-slate-50 font-semibold rounded transition-colors"
                                >
                                    Cancel
                                </button>
                                <button
                                    type="submit"
                                    className="px-4 py-1.5 bg-teal-600 hover:bg-teal-700 text-white font-bold rounded shadow-2xs transition-colors flex items-center gap-1.5 cursor-pointer"
                                >
                                    <Save size={13} />
                                    {editingItem ? 'Update Procedure' : 'Save Procedure'}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}

            {/* ── Confirm Delete Dialog ── */}
            <ConfirmDialog
                isOpen={confirmDialog.isOpen}
                title={confirmDialog.title}
                message={confirmDialog.message}
                onConfirm={confirmDialog.onConfirm}
                onCancel={() => setConfirmDialog({ ...confirmDialog, isOpen: false })}
            />
        </div>
    );
}
