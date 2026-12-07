'use client';
import React, { useState, useEffect } from 'react';
import { Microscope, Plus, Clock, CheckCircle, ChevronRight, X, Scan, Brain, Activity, Droplets, Wind, Dna, Stethoscope, Maximize2, Download, Eye, Package, ArrowUpDown, FileText } from 'lucide-react';
import { toast } from 'sonner';
import { hmsStore } from '@/lib/services/store.service';
import LabReportSheet, { generateLabReportPrintHtml } from '@/app/components/diagnostics/LabReportSheet';
// ─── UI Defaults per Category ──────────────────────────────────────────────────
const CATEGORY_UI: Record<string, { icon: any; color: string }> = {
    'X-Ray': { icon: Scan, color: 'blue' },
    'CT Scan': { icon: Brain, color: 'indigo' },
    'MRI Scan': { icon: Activity, color: 'violet' },
    'Ultrasound': { icon: Wind, color: 'cyan' },
    'Blood Test': { icon: Droplets, color: 'rose' },
    'Urine Test': { icon: Dna, color: 'amber' },
    'Laboratory': { icon: Microscope, color: 'emerald' },
    'Imaging': { icon: Scan, color: 'sky' },
    'Eye': { icon: Eye, color: 'blue' },
    'Eye Check up': { icon: Eye, color: 'blue' },
    'Packages': { icon: Package, color: 'purple' },
    'Other': { icon: Stethoscope, color: 'slate' },
};
interface MasterTest { id: string; testName: string; category: string; price: number; }
export default function DiagnosticsTab({
    admissionId, patientId, doctorId
}: { admissionId: string; patientId: string; doctorId: string }) {
    // ── Orders List ───────────────────────────────────────────────────────────
    const [orders, setOrders] = useState<any[]>([]);
    const [fetching, setFetching] = useState(true);
    const [showForm, setShowForm] = useState(false);
    // ── Master Tests ──────────────────────────────────────────────────────────
    const [masterTests, setMasterTests] = useState<MasterTest[]>([]);
    const [priceMap, setPriceMap] = useState<Map<string, number>>(new Map());
    const [categories, setCategories] = useState<string[]>([]);
    // ── Order Form State ──────────────────────────────────────────────────────
    const [selectedCats, setSelectedCats] = useState<string[]>([]);
    const [selectedSubOpts, setSelectedSubOpts] = useState<Record<string, string[]>>({});
    const [detailingOpt, setDetailingOpt] = useState<{ catId: string; option: string } | null>(null);
    const [notes, setNotes] = useState('');
    const [submitting, setSubmitting] = useState(false);
    const [expandedImage, setExpandedImage] = useState<string | null>(null);
    const [viewReportModalItem, setViewReportModalItem] = useState<any | null>(null);
    // ── Fetch ─────────────────────────────────────────────────────────────────
    useEffect(() => {
        const ordersKey = `admission_diagnostics_${admissionId}`;
        const cachedOrders = hmsStore.get<any[]>(ordersKey);
        if (cachedOrders) {
            setOrders(cachedOrders);
            setFetching(false);
        }
        const masterKey = 'master_diagnostics';
        const cachedMaster = hmsStore.get<MasterTest[]>(masterKey);
        if (cachedMaster) {
            hydrateMaster(cachedMaster);
        }

        fetchOrders();
        fetchMaster();
    }, [admissionId]);

    const fetchOrders = async () => {
        try {
            const res = await fetch(`/api/ip/admissions/${admissionId}/diagnostics`);
            if (res.ok) {
                const data = await res.json();
                setOrders(data);
                hmsStore.set(`admission_diagnostics_${admissionId}`, data, 60000);
            }
        } catch (e) {
            console.error(e);
        } finally {
            setFetching(false);
        }
    };

    const hydrateMaster = (tests: MasterTest[]) => {
        setMasterTests(tests);
        const map = new Map<string, number>();
        tests.forEach(t => map.set(t.testName, Number(t.price)));
        setPriceMap(map);
        const cats = Array.from(new Set(tests.map(t => t.category))) as string[];
        setCategories(cats.sort());
    };

    const fetchMaster = async () => {
        try {
            const res = await fetch('/api/admin/diagnostics');
            const result = await res.json();
            if (result.success && result.data) {
                hydrateMaster(result.data);
                hmsStore.set('master_diagnostics', result.data, 3600000); // 1hr cache
            }
        } catch (e) {
            console.error(e);
        }
    };

    // ── Helpers ───────────────────────────────────────────────────────────────
    const getDeptOptions = () => {
        const opts: Record<string, { options: string[] }> = {};
        categories.forEach(cat => {
            const catTests = masterTests.filter(t => t.category === cat);
            const primary = catTests.filter(t => {
                const hasParent = catTests.some(o =>
                    o.testName !== t.testName &&
                    t.testName.startsWith(o.testName) &&
                    t.testName.includes('(')
                );
                return !hasParent;
            }).map(t => t.testName);
            opts[cat] = { options: primary };
        });
        return opts;
    };

    const getDetailedOpts = () => {
        const det: Record<string, string[]> = {};
        masterTests.forEach(t => {
            const idx = t.testName.indexOf('(');
            if (idx > 0) {
                const base = t.testName.substring(0, idx).trim();
                if (!det[base]) det[base] = [];
                det[base].push(t.testName);
            }
        });
        return det;
    };

    const DEPT_OPTIONS = getDeptOptions();
    const DETAILED_OPTIONS = getDetailedOpts();

    const getPrice = (cat: string, specific?: string): number => {
        if (specific && priceMap.has(specific)) return priceMap.get(specific)!;
        if (priceMap.has(cat)) return priceMap.get(cat)!;
        const fallback = masterTests.find(t => t.category === cat);
        return fallback ? Number(fallback.price) : 0;
    };

    const getOrderItems = () => {
        const items: { bodyPart: string; scanType: string; cost: number; label: string }[] = [];
        selectedCats.forEach(cat => {
            const subs = selectedSubOpts[cat] || [];
            if (subs.length > 0) {
                subs.forEach(sub => items.push({ bodyPart: sub, scanType: cat, cost: getPrice(cat, sub), label: sub }));
            } else {
                items.push({ bodyPart: 'General', scanType: cat, cost: getPrice(cat), label: cat });
            }
        });
        return items;
    };

    const orderItems = getOrderItems();
    const estimatedTotal = orderItems.reduce((s, i) => s + i.cost, 0);

    // ── Toggle Handlers ───────────────────────────────────────────────────────
    const toggleCat = (cat: string) => {
        setSelectedCats(prev => {
            if (prev.includes(cat)) {
                const next = { ...selectedSubOpts }; delete next[cat]; setSelectedSubOpts(next);
                return prev.filter(c => c !== cat);
            }
            return [...prev, cat];
        });
    };

    const toggleSubOpt = (catId: string, option: string) => {
        const hasDetails = DETAILED_OPTIONS[option];
        const isSelected = selectedSubOpts[catId]?.some(o =>
            o === option || (hasDetails && DETAILED_OPTIONS[option].includes(o))
        );
        if (hasDetails && !isSelected) { setDetailingOpt({ catId, option }); return; }
        setSelectedSubOpts(prev => {
            const cur = prev[catId] || [];
            if (isSelected) {
                return { ...prev, [catId]: cur.filter(o => o !== option && !(hasDetails && DETAILED_OPTIONS[option].includes(o))) };
            }
            return { ...prev, [catId]: [...cur, option] };
        });
    };

    const handleDetailSel = (catId: string, base: string, detail: string) => {
        setSelectedSubOpts(prev => {
            const cur = prev[catId] || [];
            const filtered = cur.filter(o => o !== base && !DETAILED_OPTIONS[base].includes(o));
            return { ...prev, [catId]: [...filtered, detail] };
        });
        setDetailingOpt(null);
    };

    const removeItem = (cat: string, bodyPart: string) => {
        const subs = selectedSubOpts[cat] || [];
        if (subs.includes(bodyPart)) {
            setSelectedSubOpts(prev => ({ ...prev, [cat]: prev[cat].filter(o => o !== bodyPart) }));
        } else {
            toggleCat(cat);
        }
    };

    const resetForm = () => {
        setSelectedCats([]); setSelectedSubOpts({}); setNotes(''); setShowForm(false);
    };

    // ── Submit ────────────────────────────────────────────────────────────────
    const handleSubmit = async () => {
        if (orderItems.length === 0) return toast.error('Select at least one test');
        setSubmitting(true);
        try {
            const res = await fetch(`/api/ip/admissions/${admissionId}/diagnostics`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    patientId,
                    doctorId,
                    items: orderItems.map(({ bodyPart, scanType, cost }) => ({ bodyPart, scanType, cost })),
                    notes
                })
            });
            const data = await res.json();
            if (res.ok) {
                toast.success('Diagnostic order placed');
                resetForm();
                fetchOrders();
            } else {
                toast.error(data.error || 'Failed to place order');
                if (data.details) console.error('Order Error Details:', data.details);
            }
        } catch (e: any) {
            toast.error('Error placing order');
            console.error(e);
        } finally {
            setSubmitting(false);
        }
    };

    // ─────────────────────────────────────────────────────────────────────────
    return (
        <div className="space-y-6">

            {/* Header */}
            <div className="flex justify-between items-center">
                <div>
                    <h3 className="text-xl font-bold text-slate-900">Diagnostic Investigations</h3>
                    <p className="text-xs text-slate-500 mt-1">Order and track Lab tests or Imaging scans</p>
                </div>
                {!showForm && (
                    <button
                        onClick={() => setShowForm(true)}
                        className="flex items-center gap-1.5 bg-blue-600 text-white px-3.5 py-1.5 rounded-none text-xs font-bold hover:bg-blue-700 transition shadow-2xs border border-blue-700 cursor-pointer"
                    >
                        <Plus size={16} /> Order New Test
                    </button>
                )}
            </div>

            {/* ── Order Form ─────────────────────────────────────────────────── */}
            {showForm && (
                <div className="bg-white rounded-none border border-slate-300 shadow-2xs overflow-hidden animate-in fade-in slide-in-from-top-4 duration-300">
                    {/* Form Header */}
                    <div className="bg-slate-200 px-5 py-3 text-slate-900 border-b border-slate-300 flex justify-between items-center">
                        <h4 className="font-bold text-xs uppercase tracking-wider flex items-center gap-2"><Microscope size={16} /> New Diagnostic Order</h4>
                        <button onClick={resetForm} className="w-7 h-7 flex items-center justify-center text-slate-500 hover:text-slate-800 hover:bg-slate-300 rounded-none border border-slate-300 transition-colors cursor-pointer">
                            <X size={18} />
                        </button>
                    </div>

                    <div className="p-6 space-y-8">

                        {/* Step 1 – Category Pills */}
                        <section>
                            <label className="text-[11px] font-bold text-slate-400 uppercase tracking-wider mb-4 block">
                                1. Select Categories
                            </label>
                            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                                {categories.map(cat => {
                                    const ui = CATEGORY_UI[cat] || CATEGORY_UI['Other'];
                                    const Icon = ui.icon;
                                    const isSel = selectedCats.includes(cat);
                                    return (
                                        <button
                                            key={cat}
                                            type="button"
                                            onClick={() => toggleCat(cat)}
                                            className={`flex items-center gap-3 p-3 rounded-xl border transition-all text-left ${isSel
                                                ? 'border-blue-600 bg-blue-50 text-blue-700 shadow-sm'
                                                : 'bg-white border-slate-200 text-slate-600 hover:border-slate-300 hover:bg-slate-50'
                                                }`}
                                        >
                                            <div className={`w-2 h-2 rounded-full transition-colors ${isSel ? 'bg-blue-600' : 'bg-slate-300'}`} />
                                            <span className="text-sm font-semibold">{cat}</span>
                                        </button>
                                    );
                                })}
                            </div>
                        </section>

                        {/* Order Summary */}
                        {selectedCats.length > 0 && (
                            <div className="bg-slate-50/50 p-4 rounded-xl border border-slate-100 space-y-3 animate-in fade-in duration-300">
                                <div className="flex items-center justify-between">
                                    <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Order Summary</p>
                                    <span className="text-[10px] font-bold text-blue-600 bg-blue-50 px-2 py-0.5 rounded-full">{orderItems.length} Tests</span>
                                </div>
                                <div className="space-y-1.5">
                                    {orderItems.map((item, idx) => (
                                        <div key={idx} className="flex items-center justify-between bg-white border border-slate-200 rounded-xl px-3 py-2 group">
                                            <div className="flex items-center gap-2">
                                                <div className="w-1.5 h-1.5 rounded-full bg-blue-500" />
                                                <div>
                                                    <p className="text-[11px] font-bold text-slate-700">{item.label}</p>
                                                    <p className="text-[9px] font-semibold text-slate-400 uppercase">{item.scanType}</p>
                                                </div>
                                            </div>
                                            <div className="flex items-center gap-2">
                                                <span className={`text-xs font-black ${item.cost > 0 ? 'text-slate-900' : 'text-amber-500'}`}>
                                                    {item.cost > 0 ? `₹${item.cost.toLocaleString()}` : 'No price set'}
                                                </span>
                                                <button
                                                    type="button"
                                                    onClick={() => removeItem(item.scanType, item.bodyPart)}
                                                    className="text-slate-300 hover:text-rose-500 transition-colors ml-1"
                                                >
                                                    <X size={12} />
                                                </button>
                                            </div>
                                        </div>
                                    ))}
                                </div>
                                <div className="flex items-center justify-between pt-2 border-t border-slate-200">
                                    <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Estimated Total</p>
                                    <p className={`text-base font-black ${estimatedTotal > 0 ? 'text-slate-900' : 'text-amber-500'}`}>
                                        {estimatedTotal > 0 ? `₹${estimatedTotal.toLocaleString()}` : '—'}
                                    </p>
                                </div>
                            </div>
                        )}

                        {/* Step 2 – Sub-options */}
                        {selectedCats.length > 0 && (
                            <section className="space-y-6 animate-in fade-in duration-300">
                                <label className="text-[11px] font-bold text-slate-400 uppercase tracking-wider block">
                                    2. Specify Tests
                                </label>
                                <div className="space-y-6">
                                    {selectedCats.map(cat => (
                                        <div key={cat} className="space-y-3">
                                            <h5 className="text-xs font-bold text-slate-700 flex items-center gap-2">
                                                <span className="w-1.5 h-4 bg-blue-500 rounded-full" />
                                                {cat}
                                            </h5>
                                            <div className="flex flex-wrap gap-2">
                                                {(DEPT_OPTIONS[cat]?.options || []).map(option => {
                                                    const isSubSel = selectedSubOpts[cat]?.some(o => o === option || o.startsWith(`${option} (`));
                                                    const selDetail = selectedSubOpts[cat]?.find(o => o.startsWith(`${option} (`));
                                                    return (
                                                        <button
                                                            key={option}
                                                            type="button"
                                                            onClick={() => toggleSubOpt(cat, option)}
                                                            className={`px-4 py-2 rounded-full text-[11px] font-bold transition-all border ${isSubSel
                                                                ? 'bg-blue-600 border-blue-600 text-white shadow-md'
                                                                : 'bg-white border-slate-200 text-slate-500 hover:border-slate-300'
                                                                }`}
                                                        >
                                                            {isSubSel && selDetail ? selDetail : option}
                                                        </button>
                                                    );
                                                })}
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            </section>
                        )}



                        {/* Notes */}
                        <section>
                            <label className="text-[11px] font-bold text-slate-400 uppercase tracking-wider mb-3 block">
                                Clinical Indications / Notes
                            </label>
                            <textarea
                                value={notes}
                                onChange={e => setNotes(e.target.value)}
                                placeholder="Reason for investigation..."
                                className="w-full p-4 rounded-xl border border-slate-200 text-sm focus:ring-2 focus:ring-blue-100 focus:border-blue-600 outline-none transition-all placeholder:text-slate-300 min-h-[90px]"
                            />
                        </section>

                        {/* Footer Buttons */}
                        <div className="flex justify-between items-center pt-2 border-t border-slate-100">
                            <button
                                type="button"
                                onClick={resetForm}
                                className="px-6 py-2.5 text-slate-400 text-xs font-bold uppercase tracking-widest hover:text-slate-600 transition"
                            >
                                Discard
                            </button>
                            <button
                                type="button"
                                onClick={handleSubmit}
                                disabled={submitting || orderItems.length === 0}
                                className="px-8 py-3 bg-blue-600 text-white rounded-xl text-sm font-bold shadow-lg shadow-blue-100 transition-all active:scale-95 disabled:opacity-50 disabled:pointer-events-none flex items-center gap-2"
                            >
                                {submitting ? (
                                    <>
                                        <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                                        <span>Submitting...</span>
                                    </>
                                ) : (
                                    <>
                                        <span>Place Diagnostic Order</span>
                                        {estimatedTotal > 0 && (
                                            <span className="bg-white/20 rounded-lg px-2 py-0.5 text-xs font-black">
                                                ₹{estimatedTotal.toLocaleString()}
                                            </span>
                                        )}
                                        <ChevronRight size={18} />
                                    </>
                                )}
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* Detail Selection Modal */}
            {detailingOpt && (
                <div className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-900/40 backdrop-blur-[2px] p-4 animate-in fade-in duration-200">
                    <div className="bg-white rounded-2xl shadow-xl w-full max-w-sm overflow-hidden animate-in zoom-in-95 duration-200 border border-slate-200">
                        <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between bg-slate-50/30">
                            <div>
                                <h4 className="text-base font-bold text-slate-900">{detailingOpt.option}</h4>
                                <p className="text-[10px] text-slate-500 font-bold uppercase tracking-wider">Select specific type</p>
                            </div>
                            <button
                                type="button"
                                onClick={() => setDetailingOpt(null)}
                                className="w-7 h-7 flex items-center justify-center rounded-full hover:bg-slate-200 text-slate-400 transition-colors"
                            >
                                <X size={16} />
                            </button>
                        </div>
                        <div className="p-4 space-y-1.5">
                            {DETAILED_OPTIONS[detailingOpt.option]?.map(detail => (
                                <button
                                    key={detail}
                                    type="button"
                                    onClick={() => handleDetailSel(detailingOpt.catId, detailingOpt.option, detail)}
                                    className="w-full flex items-center px-4 py-3 rounded-xl border border-transparent hover:border-blue-100 hover:bg-blue-50/50 group transition-all text-left"
                                >
                                    <span className="text-sm font-semibold text-slate-700 group-hover:text-blue-600">{detail}</span>
                                </button>
                            ))}
                            <div className="pt-2">
                                <button
                                    type="button"
                                    onClick={() => {
                                        setSelectedSubOpts(prev => {
                                            const cur = prev[detailingOpt.catId] || [];
                                            return { ...prev, [detailingOpt.catId]: [...cur, detailingOpt.option] };
                                        });
                                        setDetailingOpt(null);
                                    }}
                                    className="w-full py-2.5 rounded-xl border border-slate-200 text-slate-400 text-[10px] font-bold hover:bg-slate-50 hover:text-slate-600 transition-all uppercase tracking-widest"
                                >
                                    Use Base Option Only
                                </button>
                            </div>
                        </div>
                    </div>
                </div>
            )}

            {/* ── Prior Orders List ────────────────────────────────────────── */}
            <div className="space-y-4">
                {orders.length === 0 && !fetching && !showForm && (
                    <div className="py-16 bg-white border border-dashed border-slate-300 rounded-none text-center space-y-2">
                        <Microscope className="mx-auto text-slate-300" size={40} />
                        <p className="text-slate-600 text-xs font-bold">No diagnostic investigations recorded for this admission</p>
                        <button onClick={() => setShowForm(true)} className="text-blue-600 text-xs font-bold hover:underline cursor-pointer">
                            + Order first test
                        </button>
                    </div>
                )}

                {orders.map(order => {
                    const totalCost = order.items.reduce((sum: number, it: any) => sum + (Number(it.cost) || 0), 0);
                    return (
                        <div key={order.id} className="bg-white rounded-none border border-slate-300 shadow-2xs overflow-hidden">
                            {/* Order Header Bar */}
                            <div className="bg-slate-200/90 px-4 py-2.5 border-b border-slate-300 flex flex-wrap items-center justify-between gap-3">
                                <div className="flex items-center gap-3">
                                    <div className={`p-1.5 rounded-none border shadow-2xs ${order.status === 'COMPLETED' ? 'bg-emerald-100 border-emerald-300 text-emerald-800' : 'bg-blue-100 border-blue-300 text-blue-800'}`}>
                                        <Microscope size={16} />
                                    </div>
                                    <div>
                                        <div className="flex items-center gap-2">
                                            <h4 className="font-bold text-slate-900 text-[13px] uppercase tracking-wider font-mono">
                                                Order #{order.id.slice(0, 8)}
                                            </h4>
                                            <span className={`text-[10px] font-extrabold px-2 py-0.5 rounded-none uppercase tracking-wider border shadow-2xs ${
                                                order.status === 'COMPLETED' ? 'bg-emerald-100 text-emerald-800 border-emerald-300' : 'bg-amber-100 text-amber-800 border-amber-300'
                                            }`}>
                                                {order.status.replace('_', ' ')}
                                            </span>
                                        </div>
                                        <div className="flex items-center gap-2 text-[11px] text-slate-500 font-medium mt-0.5">
                                            <span className="flex items-center gap-1">
                                                <Clock size={11} /> {new Date(order.createdAt).toLocaleString()}
                                            </span>
                                            <span>•</span>
                                            <span>{order.items.length} {order.items.length === 1 ? 'Test' : 'Tests'}</span>
                                        </div>
                                    </div>
                                </div>

                                <div className="flex items-center gap-4">
                                    <div className="text-right">
                                        <span className="text-[10px] text-slate-500 font-bold uppercase tracking-wider block">Estimated Total</span>
                                        <span className="text-xs font-bold text-slate-900 font-mono">
                                            ₹{totalCost.toLocaleString()}
                                        </span>
                                    </div>
                                </div>
                            </div>

                            {/* Table of items */}
                            <div className="overflow-x-auto">
                                <table className="w-full text-left border-collapse text-xs divide-x divide-slate-200">
                                    <thead className="bg-[#f8fafc] border-b border-slate-300 text-[11px] font-bold text-[#b45309] uppercase tracking-wider divide-x divide-slate-200 select-none sticky top-0 z-10 shadow-2xs">
                                        <tr>
                                            <th className="px-3 py-2 w-10 text-center whitespace-nowrap">
                                                <div className="flex items-center justify-center gap-0.5">
                                                    <span>#</span>
                                                    <ArrowUpDown size={8} className="opacity-40" />
                                                </div>
                                            </th>
                                            <th className="px-3 py-2 min-w-[180px] whitespace-nowrap">
                                                <div className="flex items-center gap-1">
                                                    <span>Investigation</span>
                                                    <ArrowUpDown size={8} className="opacity-40" />
                                                </div>
                                            </th>
                                            <th className="px-3 py-2 min-w-[130px] whitespace-nowrap">Category / Scan Type</th>
                                            <th className="px-3 py-2 text-center min-w-[100px] whitespace-nowrap">Status</th>
                                            <th className="px-3 py-2 text-right min-w-[90px] whitespace-nowrap">Cost</th>
                                            <th className="px-3 py-2 min-w-[220px] whitespace-nowrap">Result / Findings</th>
                                            <th className="px-3 py-2 text-center min-w-[150px] whitespace-nowrap">Attachment</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-slate-200 bg-white text-xs">
                                        {order.items.map((item: any, idx: number) => {
                                            const isMint = idx % 2 === 0;
                                            return (
                                                <tr key={item.id} className={`divide-x divide-slate-200 transition-colors ${isMint ? 'bg-[#eef8f1] hover:bg-[#e4f4e8]' : 'bg-white hover:bg-slate-50'}`}>
                                                    <td className="px-3 py-2 text-center font-mono text-[11px] font-bold text-slate-500 bg-slate-100/50 align-middle">
                                                        {idx + 1}
                                                    </td>
                                                    <td className="px-3 py-2 font-bold text-slate-900 align-middle">
                                                        {item.bodyPart && item.bodyPart !== 'N/A' && item.bodyPart !== 'General' ? item.bodyPart : item.scanType}
                                                    </td>
                                                    <td className="px-3 py-2 align-middle">
                                                        <span className="font-semibold text-slate-700 bg-slate-100 px-2 py-0.5 rounded-none border border-slate-200 text-[11px]">
                                                            {item.scanType}
                                                        </span>
                                                    </td>
                                                    <td className="px-3 py-2 text-center whitespace-nowrap align-middle">
                                                        <span className={`px-2 py-0.5 text-[10px] font-bold rounded-none uppercase tracking-wider border shadow-2xs ${
                                                            item.status === 'COMPLETED'
                                                                ? 'bg-emerald-100 text-emerald-800 border-emerald-300'
                                                                : 'bg-amber-100 text-amber-800 border-amber-300'
                                                        }`}>
                                                            {item.status.replace('_', ' ')}
                                                        </span>
                                                    </td>
                                                    <td className="px-3 py-2 text-right font-mono font-bold text-slate-900 whitespace-nowrap align-middle">
                                                        {item.cost > 0 ? `₹${Number(item.cost).toLocaleString()}` : '—'}
                                                    </td>
                                                    <td className="px-3 py-2 align-middle">
                                                        {item.result ? (
                                                            <div className="space-y-1.5 py-0.5 max-w-md">
                                                                {(() => {
                                                                    try {
                                                                        if (typeof item.result === 'string' && item.result.trim().startsWith('{')) {
                                                                            const parsed = JSON.parse(item.result);
                                                                            if (typeof parsed === 'object' && parsed !== null) {
                                                                                const paramsList: any[] = Array.isArray(parsed.parameters)
                                                                                    ? parsed.parameters
                                                                                    : Object.entries(parsed)
                                                                                        .filter(([k, v]) => !['findings', 'impression', 'summary', 'attachmentUrl', 'completedDate', 'scanType', 'testName', 'patientName', 'bodyPart', 'parameters'].includes(k) && !k.endsWith('_unit') && !k.endsWith('_range') && !k.endsWith('_status') && !k.endsWith('_manualStatus') && typeof v !== 'object')
                                                                                        .map(([k, v]) => ({
                                                                                            name: k,
                                                                                            value: String(v),
                                                                                            unit: parsed[`${k}_unit`] || '',
                                                                                            range: parsed[`${k}_range`] || 'Normal Limits',
                                                                                            status: parsed[`${k}_status`] || 'NORMAL'
                                                                                        }));

                                                                                const impression = typeof parsed.impression === 'string' ? parsed.impression.trim() : typeof parsed.summary === 'string' ? parsed.summary.trim() : '';
                                                                                const findings = typeof parsed.findings === 'string' ? parsed.findings.trim() : typeof parsed.notes === 'string' ? parsed.notes.trim() : '';

                                                                                if (paramsList.length > 0 || impression || findings) {
                                                                                    return (
                                                                                        <div className="space-y-1.5">
                                                                                            {paramsList.length > 0 && (
                                                                                                <div className="overflow-x-auto border border-emerald-200 bg-emerald-50/40 shadow-2xs">
                                                                                                    <table className="w-full text-left text-[11px]">
                                                                                                        <thead className="bg-emerald-100/60 text-[9px] font-bold uppercase tracking-wider text-emerald-900 border-b border-emerald-200">
                                                                                                            <tr>
                                                                                                                <th className="py-1 px-1.5">Parameter</th>
                                                                                                                <th className="py-1 px-1.5">Value</th>
                                                                                                                <th className="py-1 px-1.5">Range</th>
                                                                                                                <th className="py-1 px-1 text-center">Status</th>
                                                                                                            </tr>
                                                                                                        </thead>
                                                                                                        <tbody className="divide-y divide-emerald-100">
                                                                                                            {paramsList.map((p: any, pIdx: number) => {
                                                                                                                const pName = typeof p.name === 'object' ? JSON.stringify(p.name) : String(p.name || '');
                                                                                                                const pVal = typeof p.value === 'object' ? JSON.stringify(p.value) : String(p.value || '-');
                                                                                                                const pUnit = typeof p.unit === 'object' ? '' : (p.unit ? ` ${p.unit}` : '');
                                                                                                                const pRange = typeof p.range === 'object' ? '-' : (p.range || '-');
                                                                                                                const pStatus = typeof p.status === 'string' ? p.status : 'NORMAL';
                                                                                                                const isHigh = pStatus === 'HIGH';
                                                                                                                const isLow = pStatus === 'LOW';
                                                                                                                const isCrit = pStatus === 'CRITICAL';

                                                                                                                return (
                                                                                                                    <tr key={pIdx} className="hover:bg-emerald-50/60">
                                                                                                                        <td className="py-1 px-1.5 font-bold text-slate-800">{pName}</td>
                                                                                                                        <td className={`py-1 px-1.5 font-black ${isHigh ? 'text-rose-600' : isLow ? 'text-amber-600' : isCrit ? 'text-purple-600' : 'text-slate-900'}`}>
                                                                                                                            {pVal}{pUnit}
                                                                                                                        </td>
                                                                                                                        <td className="py-1 px-1.5 text-slate-600 font-mono text-[10px]">{pRange}</td>
                                                                                                                        <td className="py-1 px-1 text-center">
                                                                                                                            <span className={`inline-block px-1 py-0.2 text-[8px] font-black uppercase tracking-wider border ${
                                                                                                                                isHigh ? 'bg-rose-50 text-rose-700 border-rose-300' :
                                                                                                                                isLow ? 'bg-amber-50 text-amber-700 border-amber-300' :
                                                                                                                                isCrit ? 'bg-purple-50 text-purple-700 border-purple-300' :
                                                                                                                                'bg-emerald-50 text-emerald-700 border-emerald-300'
                                                                                                                            }`}>
                                                                                                                                {isHigh ? '▲ HIGH' : isLow ? '▼ LOW' : isCrit ? '⚠ CRIT' : '✓ NORMAL'}
                                                                                                                            </span>
                                                                                                                        </td>
                                                                                                                    </tr>
                                                                                                                );
                                                                                                            })}
                                                                                                        </tbody>
                                                                                                    </table>
                                                                                                </div>
                                                                                            )}

                                                                                            {impression && (
                                                                                                <div className="bg-blue-50/70 p-1.5 border border-blue-200 text-[10px] text-slate-800">
                                                                                                    <span className="font-bold text-blue-900 uppercase text-[9px] block">Impression:</span>
                                                                                                    <p className="font-medium leading-tight">{impression}</p>
                                                                                                </div>
                                                                                            )}

                                                                                            {findings && (
                                                                                                <div className="bg-slate-50 p-1.5 border border-slate-200 text-[10px] text-slate-600 italic">
                                                                                                    <span className="font-bold text-slate-700 not-italic uppercase text-[9px] mr-1">Remarks:</span>
                                                                                                    "{findings}"
                                                                                                </div>
                                                                                            )}
                                                                                        </div>
                                                                                    );
                                                                                }
                                                                            }
                                                                        }
                                                                    } catch (e) {}

                                                                    return (
                                                                        <span className="text-xs text-slate-800 italic bg-white p-1 rounded-none border border-slate-200 block">
                                                                            "{typeof item.result === 'object' ? JSON.stringify(item.result) : String(item.result)}"
                                                                        </span>
                                                                    );
                                                                })()}
                                                                {item.status === 'COMPLETED' && item.result && (
                                                                    <button
                                                                        type="button"
                                                                        onClick={() => setViewReportModalItem(item)}
                                                                        className="mt-1.5 px-2 py-0.5 bg-white hover:bg-slate-50 text-blue-700 border border-blue-300 rounded-none text-[10px] font-bold flex items-center gap-1 shadow-2xs cursor-pointer"
                                                                        title="View Official A4 Diagnostic Report Sheet"
                                                                    >
                                                                        <FileText size={11} /> View Official Report
                                                                    </button>
                                                                )}
                                                            </div>
                                                        ) : (
                                                            <span className="text-[11px] text-slate-400 italic">
                                                                {item.status === 'COMPLETED' ? 'Completed, no notes' : 'Pending in diagnostics'}
                                                            </span>
                                                        )}
                                                    </td>
                                                    <td className="px-3 py-2 text-center whitespace-nowrap align-middle">
                                                        {item.attachmentUrl ? (
                                                            <div className="flex items-center justify-center gap-2">
                                                                <div 
                                                                    onClick={() => setExpandedImage(item.attachmentUrl)}
                                                                    className="w-12 h-9 bg-white border border-slate-300 rounded-none overflow-hidden cursor-pointer hover:border-blue-500 shadow-2xs shrink-0 flex items-center justify-center group"
                                                                    title="Click to zoom scan"
                                                                >
                                                                    <img 
                                                                        src={item.attachmentUrl} 
                                                                        alt="Scan attachment" 
                                                                        className="w-full h-full object-contain group-hover:scale-105 transition-transform" 
                                                                    />
                                                                </div>
                                                                <button
                                                                    type="button"
                                                                    onClick={() => setExpandedImage(item.attachmentUrl)}
                                                                    className="text-[10px] font-bold text-blue-700 hover:text-blue-900 flex items-center gap-1 hover:underline cursor-pointer"
                                                                >
                                                                    <Maximize2 size={11} /> Expand
                                                                </button>
                                                            </div>
                                                        ) : (
                                                            <span className="text-slate-300 font-mono">—</span>
                                                        )}
                                                    </td>
                                                </tr>
                                            );
                                        })}
                                    </tbody>
                                </table>
                            </div>

                            {order.notes && (
                                <div className="bg-slate-50 px-4 py-2 border-t border-slate-200 text-xs text-slate-600">
                                    <span className="font-bold text-slate-700 uppercase text-[10px] mr-1.5">Doctor's Note:</span>
                                    <span className="italic">"{order.notes}"</span>
                                </div>
                            )}
                        </div>
                    );
                })}
            </div>
            {/* Image Expansion Modal */}
            {expandedImage && (
                <div 
                    className="fixed inset-0 z-[100] flex items-center justify-center p-4 animate-in fade-in duration-200"
                    onClick={() => setExpandedImage(null)}
                >
                    {/* Backdrop */}
                    <div className="absolute inset-0 bg-slate-900/60 backdrop-blur-sm" />
                    
                    {/* Modal Container */}
                    <div 
                        className="relative w-full max-w-5xl h-[90vh] flex flex-col bg-white rounded-none border border-slate-300 shadow-2xl animate-in zoom-in-95 duration-200 overflow-hidden"
                        onClick={(e) => e.stopPropagation()}
                    >
                        {/* Header */}
                        <div className="flex items-center justify-between p-3.5 border-b border-slate-300 bg-slate-200">
                            <div>
                                <h4 className="text-slate-900 font-bold">Diagnostic Scan Preview</h4>
                                <p className="text-[10px] text-slate-500 font-bold uppercase tracking-widest mt-0.5">High Resolution Mode</p>
                            </div>
                            <div className="flex items-center gap-2">
                                <a
                                    href={expandedImage}
                                    download="diagnostic_scan.jpg"
                                    className="px-3 py-1 bg-white hover:bg-slate-100 text-slate-700 border border-slate-300 rounded-none text-xs font-bold flex items-center gap-1 shadow-2xs"
                                >
                                    <Download size={16} />
                                    Download
                                </a>
                                <button
                                    onClick={() => setExpandedImage(null)}
                                    className="w-7 h-7 flex items-center justify-center text-slate-600 hover:text-slate-900 hover:bg-slate-300 border border-slate-300 rounded-none transition-colors cursor-pointer"
                                >
                                    <X size={20} />
                                </button>
                            </div>
                        </div>

                        {/* Image Body */}
                        <div className="flex-1 bg-slate-50 relative overflow-hidden flex items-center justify-center p-4">
                            <img
                                src={expandedImage}
                                alt="Expanded scan"
                                className="max-w-full max-h-full object-contain shadow-sm rounded-lg"
                            />
                        </div>
                        
                        {/* Footer Info */}
                        <div className="p-3 bg-slate-50 border-t border-slate-100 text-center">
                            <p className="text-[9px] font-bold text-slate-400 uppercase tracking-widest">
                                Press ESC or Click outside to close viewer
                            </p>
                        </div>
                    </div>
                </div>
            )}
            {/* Official Diagnostic Report Modal */}
            {viewReportModalItem && (
                <div 
                    className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs animate-in fade-in duration-200"
                    onClick={() => setViewReportModalItem(null)}
                >
                    <div 
                        className="relative w-full max-w-4xl max-h-[90vh] flex flex-col bg-white border border-slate-300 shadow-2xl animate-in zoom-in-95 duration-200 overflow-hidden"
                        onClick={(e) => e.stopPropagation()}
                    >
                        <div className="flex items-center justify-between p-3.5 border-b border-slate-300 bg-slate-100">
                            <div>
                                <h4 className="text-slate-900 font-bold text-sm">Official Diagnostic Report Preview</h4>
                                <p className="text-[10px] text-slate-500 font-bold uppercase tracking-wider mt-0.5">Clinical Pathology & Laboratory Standards</p>
                            </div>
                            <button
                                type="button"
                                onClick={() => setViewReportModalItem(null)}
                                className="w-7 h-7 flex items-center justify-center text-slate-600 hover:text-slate-900 hover:bg-slate-300 border border-slate-300 rounded-none transition-colors cursor-pointer"
                            >
                                <X size={18} />
                            </button>
                        </div>

                        <div className="flex-1 overflow-y-auto p-4 bg-slate-50">
                            {(() => {
                                let paramsList: any[] = [];
                                let impression = '';
                                let findings = '';
                                try {
                                    if (typeof viewReportModalItem.result === 'string' && viewReportModalItem.result.trim().startsWith('{')) {
                                        const parsed = JSON.parse(viewReportModalItem.result);
                                        if (typeof parsed === 'object' && parsed !== null) {
                                            paramsList = Array.isArray(parsed.parameters)
                                                ? parsed.parameters
                                                : Object.entries(parsed)
                                                    .filter(([k, v]) => !['findings', 'impression', 'summary', 'attachmentUrl', 'completedDate', 'scanType', 'testName', 'patientName', 'bodyPart', 'parameters'].includes(k) && !k.endsWith('_unit') && !k.endsWith('_range') && !k.endsWith('_status') && !k.endsWith('_manualStatus') && typeof v !== 'object')
                                                    .map(([k, v]) => ({
                                                        name: k,
                                                        value: String(v),
                                                        unit: parsed[`${k}_unit`] || '',
                                                        range: parsed[`${k}_range`] || 'Normal Limits',
                                                        status: parsed[`${k}_status`] || 'NORMAL'
                                                    }));
                                            impression = typeof parsed.impression === 'string' ? parsed.impression.trim() : typeof parsed.summary === 'string' ? parsed.summary.trim() : '';
                                            findings = typeof parsed.findings === 'string' ? parsed.findings.trim() : typeof parsed.notes === 'string' ? parsed.notes.trim() : '';
                                        }
                                    }
                                } catch (e) {
                                    paramsList = [{
                                        name: viewReportModalItem.bodyPart && viewReportModalItem.bodyPart !== 'N/A' ? viewReportModalItem.bodyPart : viewReportModalItem.scanType,
                                        value: String(viewReportModalItem.result),
                                        range: 'Normal Limits',
                                        unit: ''
                                    }];
                                }

                                const handlePrintReport = () => {
                                    const printWin = window.open('', '_blank', 'width=850,height=900');
                                    if (!printWin) {
                                        toast.error('Please allow popups to print report');
                                        return;
                                    }
                                    const html = generateLabReportPrintHtml({
                                        uhid: patientId || '—',
                                        patientName: 'Inpatient',
                                        refDoctor: 'Attending Physician',
                                        reportNo: viewReportModalItem.id ? String(viewReportModalItem.id).slice(-4) : '1547',
                                        reportDate: new Date().toLocaleDateString('en-GB'),
                                        department: viewReportModalItem.scanType || 'Laboratory',
                                        testTitle: viewReportModalItem.bodyPart && viewReportModalItem.bodyPart !== 'N/A' ? viewReportModalItem.bodyPart : viewReportModalItem.scanType,
                                        specimen: 'BLOOD',
                                        parameters: paramsList,
                                        impression,
                                        findings
                                    });
                                    printWin.document.write(html);
                                    printWin.document.close();
                                };

                                return (
                                    <LabReportSheet
                                        uhid={patientId || '—'}
                                        patientName="Inpatient"
                                        refDoctor="Attending Physician"
                                        reportNo={viewReportModalItem.id ? String(viewReportModalItem.id).slice(-4) : '1547'}
                                        reportDate={new Date().toLocaleDateString('en-GB')}
                                        department={viewReportModalItem.scanType || 'Laboratory'}
                                        testTitle={viewReportModalItem.bodyPart && viewReportModalItem.bodyPart !== 'N/A' ? viewReportModalItem.bodyPart : viewReportModalItem.scanType}
                                        specimen="BLOOD"
                                        parameters={paramsList}
                                        impression={impression}
                                        findings={findings}
                                        onPrint={handlePrintReport}
                                    />
                                );
                            })()}
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}
