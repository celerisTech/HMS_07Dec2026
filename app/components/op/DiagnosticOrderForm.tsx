'use client';

import { useState, useEffect } from 'react';
import { toast } from 'sonner';
import {
    Microscope,
    Activity,
    Droplets,
    Wind,
    Scan,
    Brain,
    Stethoscope,
    ChevronRight,
    X,
    Check,
    Dna,
    AlertCircle,
    Eye,
    Package
} from 'lucide-react';

// Fallback icons and colors for dynamic categories
const CATEGORY_UI_DEFAULTS: Record<string, { icon: any, color: string }> = {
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
    'Eye Checkup': { icon: Eye, color: 'blue' },
    'Packages': { icon: Package, color: 'purple' },
    'Other': { icon: Stethoscope, color: 'slate' }
};

// Interface for diagnostic tests from master table
interface MasterTest {
    id: string;
    testName: string;
    category: string;
    price: number;
}

interface DiagnosticOrderFormProps {
    opVisitId: string;
    onSuccess: () => void;
    onCancel: () => void;
}

export default function DiagnosticOrderForm({ opVisitId, onSuccess, onCancel }: DiagnosticOrderFormProps) {
    const [selectedSubOptions, setSelectedSubOptions] = useState<Record<string, string[]>>({});
    const [selectedScanTypes, setSelectedScanTypes] = useState<string[]>([]);
    const [detailingOption, setDetailingOption] = useState<{ deptId: string, option: string } | null>(null);
    const [notes, setNotes] = useState('');
    const [loading, setLoading] = useState(false);
    const [masterTests, setMasterTests] = useState<MasterTest[]>([]);
    const [priceMap, setPriceMap] = useState<Map<string, number>>(new Map());
    const [categories, setCategories] = useState<string[]>([]);

    // Fetch live prices and definitions from Pricing Portal
    useEffect(() => {
        fetch('/api/admin/diagnostics')
            .then(r => r.json())
            .then(result => {
                if (result.success && result.data) {
                    const tests = result.data;
                    setMasterTests(tests);

                    const map = new Map<string, number>();
                    tests.forEach((t: any) => map.set(t.testName, Number(t.price)));
                    setPriceMap(map);

                    const cats = Array.from(new Set(tests.map((t: any) => t.category))) as string[];
                    setCategories(cats.sort());
                }
            })
            .catch(console.error);
    }, []);

    // Derived dynamic options based on masterTests and selected category
    const getDynamicDeptOptions = () => {
        const options: Record<string, { label: string, icon: any, color: string, options: string[] }> = {};

        categories.forEach(cat => {
            const ui = CATEGORY_UI_DEFAULTS[cat] || CATEGORY_UI_DEFAULTS['Other'];
            const catTests = masterTests.filter(t => t.category === cat);

            // Heuristic to find "primary" options (those that aren't detailed versions of others)
            const primaryTests = catTests.filter(t => {
                const hasParent = catTests.some(other =>
                    other.testName !== t.testName &&
                    t.testName.startsWith(other.testName) &&
                    t.testName.includes('(')
                );
                return !hasParent;
            }).map(t => t.testName);

            options[cat] = {
                label: cat,
                icon: ui.icon,
                color: ui.color,
                options: primaryTests
            };
        });
        return options;
    };

    const getDynamicDetailedOptions = () => {
        const detailed: Record<string, string[]> = {};
        masterTests.forEach(test => {
            const hasParen = test.testName.indexOf('(');
            if (hasParen > 0) {
                const baseName = test.testName.substring(0, hasParen).trim();
                if (!detailed[baseName]) detailed[baseName] = [];
                detailed[baseName].push(test.testName);
            }
        });
        return detailed;
    };

    const DEPARTMENT_OPTIONS = getDynamicDeptOptions();
    const DETAILED_OPTIONS = getDynamicDetailedOptions();
    const SCAN_TYPES = categories.map(id => ({ id, label: id, category: id }));

    // Resolve price for an item: try specific name first, then category
    const getPrice = (scanType: string, specificName?: string): number => {
        if (specificName && priceMap.has(specificName)) return priceMap.get(specificName)!;
        if (priceMap.has(scanType)) return priceMap.get(scanType)!;

        // Final fallback: any test in the category if exact name missing
        const catTest = masterTests.find(t => t.category === scanType);
        if (catTest) return Number(catTest.price);

        return 0;
    };

    const toggleSubOption = (deptId: string, option: string) => {
        const hasDetails = DETAILED_OPTIONS[option];
        // Improved check: is it the base option OR any of its details?
        const isAlreadySelected = selectedSubOptions[deptId]?.some(o =>
            o === option || (hasDetails && DETAILED_OPTIONS[option].includes(o))
        );

        if (hasDetails && !isAlreadySelected) {
            setDetailingOption({ deptId, option });
            return;
        }

        setSelectedSubOptions(prev => {
            const current = prev[deptId] || [];
            if (isAlreadySelected) {
                // Remove the base option AND any of its detailed variants
                return {
                    ...prev,
                    [deptId]: current.filter(o => o !== option && !(hasDetails && DETAILED_OPTIONS[option].includes(o)))
                };
            } else {
                return { ...prev, [deptId]: [...current, option] };
            }
        });
    };

    const handleDetailSelection = (deptId: string, baseOption: string, detail: string) => {
        setSelectedSubOptions(prev => {
            const current = prev[deptId] || [];
            // Remove base option and ANY existing detail for this base option
            const filtered = current.filter(o =>
                o !== baseOption && !DETAILED_OPTIONS[baseOption].includes(o)
            );
            return {
                ...prev,
                [deptId]: [...filtered, detail]
            };
        });
        setDetailingOption(null);
    };

    const toggleScanType = (typeId: string) => {
        setSelectedScanTypes(prev => {
            if (prev.includes(typeId)) {
                // Also clear sub-options if unselecting department
                const newSubOptions = { ...selectedSubOptions };
                delete newSubOptions[typeId];
                setSelectedSubOptions(newSubOptions);
                return prev.filter(t => t !== typeId);
            } else {
                return [...prev, typeId];
            }
        });
    };

    const removeSubOption = (deptId: string, optionToRemove: string) => {
        setSelectedSubOptions(prev => {
            const current = prev[deptId] || [];
            const updated = current.filter(o => o !== optionToRemove);
            return { ...prev, [deptId]: updated };
        });
    };

    // Calculate per-item prices for display and submission
    const getOrderItems = () => {
        const items: { bodyPart: string; scanType: string; cost: number; label: string }[] = [];
        selectedScanTypes.forEach(deptId => {
            const subs = selectedSubOptions[deptId] || [];
            if (subs.length > 0) {
                subs.forEach(sub => {
                    items.push({
                        bodyPart: sub,
                        scanType: deptId,
                        cost: getPrice(deptId, sub),
                        label: sub
                    });
                });
            } else {
                items.push({
                    bodyPart: 'General',
                    scanType: deptId,
                    cost: getPrice(deptId),
                    label: deptId
                });
            }
        });
        return items;
    };

    const orderItems = getOrderItems();
    const estimatedTotal = orderItems.reduce((sum, item) => sum + item.cost, 0);

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        const items = orderItems.map(({ bodyPart, scanType, cost }) => ({ bodyPart, scanType, cost }));

        const submissionData = {
            items,
            totalCost: estimatedTotal,
            notes
        };

        // Optimistic UI: Instant feedback and close modal
        toast.success('Diagnostic order sent to Cashier');
        onSuccess();

        // Background sync
        fetch(`/api/op/visits/${opVisitId}/diagnostics`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(submissionData)
        }).then(async (response) => {
            const result = await response.json();
            if (!result.success) {
                toast.error(`Sync Failed: ${result.error || 'Diagnostic order could not be saved'}`);
            }
        }).catch((error) => {
            console.error('Background sync error:', error);
            toast.error('Network Error: Diagnostic order sync failed');
        });
    };

    return (
        <form onSubmit={handleSubmit} className="bg-slate-100 rounded-2xl shadow-2xl border border-slate-300 max-w-5xl w-full mx-auto overflow-hidden flex flex-col animate-in zoom-in-95 duration-200">
            {/* Top Ribbon */}
            <div className="h-1.5 w-full bg-gradient-to-r from-blue-600 via-indigo-600 to-sky-500" />

            {/* Header */}
            <div className="px-5 py-3 bg-slate-200/90 border-b border-slate-300 flex items-center justify-between">
                <div className="flex items-center gap-2.5">
                    <div className="p-1.5 bg-blue-100 text-blue-700 rounded-lg border border-blue-300 shadow-2xs">
                        <Microscope size={18} />
                    </div>
                    <div>
                        <h3 className="text-xs font-bold text-slate-900 uppercase tracking-wider">Diagnostic Order Requisition</h3>
                        <p className="text-[10px] text-slate-500 font-medium">Select laboratory tests, imaging scans & clinical investigations</p>
                    </div>
                </div>
                <button
                    type="button"
                    onClick={onCancel}
                    className="p-1 text-slate-400 hover:text-slate-700 hover:bg-slate-200 rounded-lg transition-colors cursor-pointer"
                >
                    <X size={18} />
                </button>
            </div>

            {/* 2-Column Side-by-Side Content Area (No Viewport Scroll) */}
            <div className="p-4 grid grid-cols-1 md:grid-cols-12 gap-4">
                {/* Left Column (7 Cols): Category Selection & Sub-Options */}
                <div className="md:col-span-7 space-y-3">
                    {/* 1. Category Selection */}
                    <div className="bg-white p-3 rounded-xl border border-slate-300 shadow-2xs space-y-2">
                        <div className="flex items-center justify-between">
                            <label className="text-[10px] font-bold text-slate-700 uppercase tracking-wider block">
                                1. Select Diagnostic Category
                            </label>
                            <span className="text-[10px] font-bold text-blue-900 bg-blue-100 border border-blue-300 px-1.5 py-0.2 rounded font-mono">
                                {selectedScanTypes.length} Selected
                            </span>
                        </div>

                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                            {SCAN_TYPES.map(type => {
                                const isSelected = selectedScanTypes.includes(type.id);
                                return (
                                    <button
                                        key={type.id}
                                        type="button"
                                        onClick={() => toggleScanType(type.id)}
                                        className={`flex items-center gap-2 p-2 rounded-lg border transition-all text-left cursor-pointer ${
                                            isSelected
                                                ? 'border-blue-600 bg-blue-50/90 text-blue-900 shadow-2xs font-bold'
                                                : 'bg-slate-50 border-slate-300 text-slate-700 hover:border-slate-400 hover:bg-white font-medium'
                                        }`}
                                    >
                                        <div className={`w-1.5 h-1.5 rounded-full transition-colors flex-shrink-0 ${isSelected ? 'bg-blue-600' : 'bg-slate-400'}`} />
                                        <span className="text-[11px] leading-tight truncate">{type.label}</span>
                                    </button>
                                );
                            })}
                        </div>
                    </div>

                    {/* 2. Sub-options */}
                    <div className="bg-white p-3 rounded-xl border border-slate-300 shadow-2xs space-y-2">
                        <label className="text-[10px] font-bold text-slate-700 uppercase tracking-wider block">
                            2. Specify Tests & Procedures
                        </label>
                        {selectedScanTypes.length > 0 ? (
                            <div className="max-h-[145px] overflow-y-auto space-y-2 pr-1">
                                {selectedScanTypes.map(deptId => {
                                    const dept = DEPARTMENT_OPTIONS[deptId];
                                    if (!dept) return null;
                                    return (
                                        <div key={deptId} className="space-y-1.5 p-2 bg-slate-50 rounded-lg border border-slate-200">
                                            <h5 className="text-[10px] font-bold text-slate-800 flex items-center gap-1 uppercase tracking-wider">
                                                <span className="w-1.5 h-1.5 bg-blue-600 rounded-full" />
                                                {dept.label}
                                            </h5>
                                            <div className="flex flex-wrap gap-1.5">
                                                {dept.options.map(option => {
                                                    const isSubSelected = selectedSubOptions[deptId]?.some(o => o === option || o.startsWith(`${option} (`));
                                                    const selectedDetail = selectedSubOptions[deptId]?.find(o => o.startsWith(`${option} (`));

                                                    return (
                                                        <button
                                                            key={option}
                                                            type="button"
                                                            onClick={() => toggleSubOption(deptId, option)}
                                                            className={`px-2.5 py-1 rounded-md text-[11px] font-bold transition-all border cursor-pointer ${
                                                                isSubSelected
                                                                    ? 'bg-blue-600 border-blue-600 text-white shadow-2xs'
                                                                    : 'bg-white border-slate-300 text-slate-700 hover:border-slate-400 hover:bg-slate-100'
                                                            }`}
                                                        >
                                                            {isSubSelected && selectedDetail
                                                                ? selectedDetail
                                                                : option
                                                            }
                                                        </button>
                                                    );
                                                })}
                                            </div>
                                        </div>
                                    );
                                })}
                            </div>
                        ) : (
                            <p className="text-[11px] text-slate-400 italic py-2">Select a department above to view available tests.</p>
                        )}
                    </div>

                    {/* Additional Notes */}
                    <div className="bg-white p-3 rounded-xl border border-slate-300 shadow-2xs space-y-1.5">
                        <label className="text-[10px] font-bold text-slate-700 uppercase tracking-wider block">
                            Additional Clinical Instructions
                        </label>
                        <textarea
                            value={notes}
                            onChange={(e) => setNotes(e.target.value)}
                            placeholder="Special instructions, fasting status, priority..."
                            className="w-full p-2 rounded-lg border border-slate-300 bg-slate-50 text-xs font-medium focus:ring-2 focus:ring-blue-500 focus:bg-white text-slate-900 outline-none transition-all placeholder:text-slate-400 min-h-[50px] resize-none"
                        />
                    </div>
                </div>

                {/* Right Column (5 Cols): Requisition Summary & Order Actions */}
                <div className="md:col-span-5 flex flex-col justify-between space-y-3">
                    <div className="bg-slate-200/90 p-3 rounded-xl border border-slate-300 space-y-2 shadow-2xs flex-1 flex flex-col">
                        <div className="flex items-center justify-between pb-1 border-b border-slate-300">
                            <p className="text-[11px] font-bold text-slate-800 uppercase tracking-wider">Requisition Order Summary</p>
                            <span className="font-mono font-bold text-blue-900 bg-blue-100 border border-blue-300 px-1.5 py-0.2 rounded text-[10px] shadow-2xs">
                                {orderItems.length} {orderItems.length === 1 ? 'Test' : 'Tests'}
                            </span>
                        </div>

                        {orderItems.length > 0 ? (
                            <div className="bg-white rounded-lg border border-slate-300 overflow-hidden shadow-2xs flex-1 flex flex-col">
                                <div className="max-h-[220px] overflow-y-auto">
                                    <table className="w-full text-xs text-left">
                                        <thead className="bg-slate-200 border-b border-slate-300 divide-x divide-slate-300 text-[10px] font-bold text-slate-700 uppercase tracking-wider sticky top-0">
                                            <tr>
                                                <th className="px-2 py-1.5 w-8 text-center">#</th>
                                                <th className="px-2 py-1.5">Test Name</th>
                                                <th className="px-2 py-1.5 w-20 text-right">Fee (₹)</th>
                                                <th className="px-1.5 py-1.5 w-8 text-center"></th>
                                            </tr>
                                        </thead>
                                        <tbody className="divide-y divide-slate-200 bg-white">
                                            {orderItems.map((item, idx) => (
                                                <tr key={idx} className="hover:bg-blue-50/60 divide-x divide-slate-200">
                                                    <td className="px-2 py-1 text-center font-mono font-bold text-slate-500 text-[10px]">{idx + 1}</td>
                                                    <td className="px-2 py-1">
                                                        <p className="font-bold text-slate-900 text-xs leading-tight">{item.label}</p>
                                                        <span className="text-[9px] font-bold text-slate-400 uppercase">{item.scanType}</span>
                                                    </td>
                                                    <td className="px-2 py-1 text-right font-mono font-bold text-slate-900 text-xs">
                                                        {item.cost > 0 ? `₹${item.cost.toLocaleString('en-IN')}` : <span className="text-amber-600 font-normal text-[10px]">Unset</span>}
                                                    </td>
                                                    <td className="px-1.5 py-1 text-center">
                                                        <button
                                                            type="button"
                                                            onClick={() => {
                                                                const subs = selectedSubOptions[item.scanType] || [];
                                                                if (subs.includes(item.bodyPart)) removeSubOption(item.scanType, item.bodyPart);
                                                                else toggleScanType(item.scanType);
                                                            }}
                                                            className="p-0.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded transition-colors cursor-pointer"
                                                        >
                                                            <X size={12} />
                                                        </button>
                                                    </td>
                                                </tr>
                                            ))}
                                        </tbody>
                                    </table>
                                </div>
                                <div className="flex items-center justify-between px-3 py-2 bg-slate-100 border-t border-slate-300 mt-auto">
                                    <span className="text-[11px] font-bold text-slate-700 uppercase tracking-wider">Estimated Total</span>
                                    <span className="font-mono text-sm font-extrabold text-blue-900">
                                        {estimatedTotal > 0 ? `₹${estimatedTotal.toLocaleString('en-IN')}` : '₹0'}
                                    </span>
                                </div>
                            </div>
                        ) : (
                            <div className="flex-1 flex flex-col items-center justify-center py-8 text-center bg-white rounded-lg border border-dashed border-slate-300">
                                <Microscope size={28} className="text-slate-300 mb-1" />
                                <p className="text-xs font-semibold text-slate-500">No tests added yet</p>
                                <p className="text-[10px] text-slate-400">Select categories & tests from left</p>
                            </div>
                        )}
                    </div>

                    {/* Action Controls in Right Column */}
                    <div className="flex items-center gap-2 pt-1">
                        <button
                            type="button"
                            onClick={onCancel}
                            className="flex-1 py-2 bg-slate-200 hover:bg-slate-300 text-slate-700 border border-slate-300 text-xs font-bold rounded-xl transition-colors cursor-pointer text-center"
                        >
                            Discard
                        </button>
                        <button
                            type="submit"
                            disabled={loading || selectedScanTypes.length === 0}
                            className="flex-2 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-bold shadow-md shadow-blue-500/20 transition-all disabled:opacity-50 disabled:pointer-events-none flex items-center justify-center gap-1.5 cursor-pointer"
                        >
                            <span>Send to Cashier</span>
                            {estimatedTotal > 0 && (
                                <span className="bg-white/20 rounded px-1.5 py-0.2 text-[11px] font-mono font-bold">
                                    ₹{estimatedTotal.toLocaleString('en-IN')}
                                </span>
                            )}
                            <ChevronRight size={14} />
                        </button>
                    </div>
                </div>
            </div>

            {/* Sub-item Details Modal */}
            {detailingOption && (
                <div className="fixed inset-0 z-[110] flex items-center justify-center bg-slate-900/50 backdrop-blur-xs p-4 animate-in fade-in duration-200">
                    <div className="bg-white rounded-2xl shadow-2xl w-full max-w-sm overflow-hidden animate-in zoom-in-95 duration-200 border border-slate-300">
                        <div className="px-4 py-3 border-b border-slate-200 flex items-center justify-between bg-slate-100">
                            <div>
                                <h4 className="text-xs font-bold text-slate-900 uppercase tracking-wider">{detailingOption.option}</h4>
                                <p className="text-[10px] text-slate-500 font-medium">Select specific scan / view type</p>
                            </div>
                            <button
                                type="button"
                                onClick={() => setDetailingOption(null)}
                                className="p-1 text-slate-400 hover:text-slate-700 rounded-lg"
                            >
                                <X size={16} />
                            </button>
                        </div>
                        <div className="p-3 space-y-1.5 max-h-60 overflow-y-auto">
                            {DETAILED_OPTIONS[detailingOption.option].map((detail: string) => (
                                <button
                                    key={detail}
                                    type="button"
                                    onClick={() => handleDetailSelection(detailingOption.deptId, detailingOption.option, detail)}
                                    className="w-full flex items-center px-3 py-2 rounded-lg border border-slate-200 hover:border-blue-300 hover:bg-blue-50 text-left transition-all cursor-pointer"
                                >
                                    <span className="text-xs font-bold text-slate-800 hover:text-blue-700">{detail}</span>
                                </button>
                            ))}
                            <div className="pt-2">
                                <button
                                    type="button"
                                    onClick={() => {
                                        setSelectedSubOptions(prev => {
                                            const current = prev[detailingOption.deptId] || [];
                                            return { ...prev, [detailingOption.deptId]: [...current, detailingOption.option] };
                                        });
                                        setDetailingOption(null);
                                    }}
                                    className="w-full py-2 rounded-lg border border-slate-300 bg-slate-100 text-slate-600 text-[10px] font-bold hover:bg-slate-200 transition-all uppercase tracking-wider text-center cursor-pointer"
                                >
                                    Use Base Option Only
                                </button>
                            </div>
                        </div>
                    </div>
                </div>
            )}
        </form>
    );
}
