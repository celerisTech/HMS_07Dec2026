'use client';

import { useState, useEffect } from 'react';
import {
    Plus, Search, Edit2, Trash2, Save, X,
    Activity, DollarSign, Tag, Loader2, AlertCircle, ArrowLeft,
    Layers, Droplet, FileSpreadsheet, Check, Sparkles, RefreshCw
} from 'lucide-react';
import { toast } from 'sonner';
import ConfirmDialog from '@/app/components/ConfirmDialog';
import StandardHeader from '@/app/components/StandardHeader';
import BillDescriptionMasterModal from '@/app/components/diagnostics/BillDescriptionMasterModal';
import Link from 'next/link';

interface SubTestParameter {
    sno?: number;
    name: string;
    unit: string;
    general: string;
    male?: string;
    female?: string;
    children?: string;
    min?: number;
    max?: number;
}

const CORE_CATEGORIES = [
    'Haematology',
    'Biochemistry',
    'Electrolytes',
    'Enzymes Assay',
    'Immuno - Serology',
    'Urine Analysis',
    'Clinical Pathology',
    'Coagulation Assay',
    'Culture & Drug Sensitivity',
    'Endocrinology',
    'Routine Packages',
    'Master Health Packages',
    'Blood Test',
    'Urine Test',
    'Imaging',
    'CT Scan',
    'MRI Scan',
    'X-Ray',
    'Ultrasound',
    'Laboratory'
];

const SECTIONS = ['LABORATORY', 'RADIOLOGY', 'IMAGING'];

const SPECIMENS = ['BLOOD', 'SERUM', 'PLASMA', 'URINE', 'CSF', 'STOOL', 'SPUTUM', 'SWAB', 'SYNOVIAL FLUID', 'N/A'];

const CATEGORY_COLORS: Record<string, string> = {
    'Haematology': 'bg-rose-100 text-rose-800 border-rose-200',
    'Biochemistry': 'bg-amber-100 text-amber-800 border-amber-200',
    'Electrolytes': 'bg-yellow-100 text-yellow-800 border-yellow-200',
    'Enzymes Assay': 'bg-purple-100 text-purple-800 border-purple-200',
    'Immuno - Serology': 'bg-teal-100 text-teal-800 border-teal-200',
    'Urine Analysis': 'bg-orange-100 text-orange-800 border-orange-200',
    'Clinical Pathology': 'bg-cyan-100 text-cyan-800 border-cyan-200',
    'Coagulation Assay': 'bg-red-100 text-red-800 border-red-200',
    'Culture & Drug Sensitivity': 'bg-emerald-100 text-emerald-800 border-emerald-200',
    'Endocrinology': 'bg-indigo-100 text-indigo-800 border-indigo-200',
    'Routine Packages': 'bg-lime-100 text-lime-800 border-lime-200',
    'Master Health Packages': 'bg-fuchsia-100 text-fuchsia-800 border-fuchsia-200',
    'Imaging': 'bg-pink-100 text-pink-800 border-pink-200',
    'CT Scan': 'bg-indigo-100 text-indigo-700 border-indigo-200',
    'MRI Scan': 'bg-violet-100 text-violet-700 border-violet-200',
    'X-Ray': 'bg-blue-100 text-blue-700 border-blue-200',
    'Ultrasound': 'bg-cyan-100 text-cyan-700 border-cyan-200',
    'Blood Test': 'bg-rose-100 text-rose-700 border-rose-200',
    'Urine Test': 'bg-amber-100 text-amber-700 border-amber-200',
    'Laboratory': 'bg-emerald-100 text-emerald-700 border-emerald-200',
    'Other': 'bg-slate-100 text-slate-600 border-slate-200',
};

// Quick template presets matching the user's Excel file
const QUICK_PRESETS: Record<string, { category: string; section: string; specimen: string; parameters: SubTestParameter[] }> = {
    'Complete Blood Count (CBC)': {
        category: 'Haematology',
        section: 'LABORATORY',
        specimen: 'BLOOD',
        parameters: [
            { name: 'Haemoglobin', unit: 'g/dl', general: '11 - 16', male: '13.0 - 17.0', female: '12.0 - 15.0', children: '11.0 - 14.0', min: 11, max: 16 },
            { name: 'Total WBC Count', unit: 'cells/cumm', general: '4000 - 10000', male: '4000 - 10000', female: '4000 - 10000', children: '5000 - 12000', min: 4000, max: 10000 },
            { name: 'Neutrophils', unit: '%', general: '50 - 70', male: '50 - 70', female: '50 - 70', children: '40 - 60', min: 50, max: 70 },
            { name: 'Lymphocytes', unit: '%', general: '20 - 40', male: '20 - 40', female: '20 - 40', children: '30 - 50', min: 20, max: 40 },
            { name: 'Eosinophils', unit: '%', general: '3 - 15', male: '3 - 15', female: '3 - 15', children: '1 - 6', min: 3, max: 15 },
            { name: 'Monocytes', unit: '%', general: '2 - 8', male: '2 - 8', female: '2 - 8', children: '2 - 8', min: 2, max: 8 },
            { name: 'Basophils', unit: '%', general: '0 - 1', male: '0 - 1', female: '0 - 1', children: '0 - 1', min: 0, max: 1 },
            { name: 'Red Blood Cell ( RBC ) Count', unit: 'million/cumm', general: '3.5 - 5.5', male: '4.5 - 5.5', female: '3.8 - 4.8', children: '3.8 - 5.2', min: 3.5, max: 5.5 },
            { name: 'PCV (Hematocrit)', unit: '%', general: '37 - 54', male: '40 - 50', female: '36 - 45', children: '35 - 45', min: 37, max: 54 },
            { name: 'MCV', unit: 'fl', general: '80 - 100', male: '80 - 100', female: '80 - 100', children: '75 - 90', min: 80, max: 100 },
            { name: 'MCH', unit: 'pg', general: '27 - 34', male: '27 - 34', female: '27 - 34', children: '26 - 32', min: 27, max: 34 },
            { name: 'MCHC', unit: 'g/dl', general: '32 - 36', male: '32 - 36', female: '32 - 36', children: '32 - 36', min: 32, max: 36 },
            { name: 'Platelet Count', unit: 'cells/cumm', general: '150000 - 400000', male: '150000 - 400000', female: '150000 - 400000', children: '150000 - 450000', min: 150000, max: 400000 },
            { name: 'Absolute Neutrophils', unit: 'cells/cumm', general: '2000 - 7000', min: 2000, max: 7000 },
            { name: 'Absolute Lymphocytes', unit: 'cells/cumm', general: '800 - 4000', min: 800, max: 4000 },
            { name: 'Absolute Eosinophils', unit: 'cells/cumm', general: '20 - 500', min: 20, max: 500 },
            { name: 'RDW - CV', unit: '%', general: '11 - 16', min: 11, max: 16 },
            { name: 'RDW - SD', unit: 'fl', general: '35 - 56', min: 35, max: 56 },
            { name: 'MPV', unit: 'fl', general: '6.5 - 12', min: 6.5, max: 12 },
            { name: 'PDW', unit: 'fl', general: '15 - 17', min: 15, max: 17 },
            { name: 'PCT', unit: '%', general: '0.108 - 0.282', min: 0.108, max: 0.282 },
            { name: 'P-LCR', unit: '%', general: '15 - 35', min: 15, max: 35 }
        ]
    },
    'Renal Function Test (RFT)': {
        category: 'Routine Packages',
        section: 'LABORATORY',
        specimen: 'BLOOD',
        parameters: [
            { name: 'Urea', unit: 'mg/dl', general: '15 - 45', male: '15 - 45', female: '15 - 45', children: '10 - 40', min: 15, max: 45 },
            { name: 'Creatinine', unit: 'mg/dl', general: '0.6 - 1.2', male: '0.7 - 1.3', female: '0.6 - 1.1', children: '0.3 - 0.7', min: 0.6, max: 1.2 },
            { name: 'Uric Acid', unit: 'mg/dl', general: '2.4 - 6.0', male: '3.4 - 7.0', female: '2.4 - 6.0', children: '2.0 - 5.5', min: 2.4, max: 6.0 },
            { name: 'Blood Urea Nitrogen (BUN)', unit: 'mg/dl', general: '7 - 20', min: 7, max: 20 },
            { name: 'BUN / Creatinine Ratio', unit: '', general: '10 - 20', min: 10, max: 20 },
            { name: 'Urea / Creatinine Ratio', unit: '', general: '20 - 35', min: 20, max: 35 },
            { name: 'eGFR', unit: 'ml/min/1.73m2', general: '> 90', min: 90, max: 999 }
        ]
    },
    'Liver Function Test (LFT)': {
        category: 'Routine Packages',
        section: 'LABORATORY',
        specimen: 'BLOOD',
        parameters: [
            { name: 'Bilirubin - Total', unit: 'mg/dl', general: '0.0 - 1.0', min: 0, max: 1.0 },
            { name: 'Bilirubin - Direct', unit: 'mg/dl', general: '0.0 - 0.4', min: 0, max: 0.4 },
            { name: 'Bilirubin - Indirect', unit: 'mg/dl', general: '0.1 - 0.8', min: 0.1, max: 0.8 },
            { name: 'SGOT / AST', unit: 'IU/L', general: '5 - 40', min: 5, max: 40 },
            { name: 'SGPT / ALT', unit: 'IU/L', general: '5 - 40', min: 5, max: 40 },
            { name: 'Alkaline Phosphatase (ALP)', unit: 'IU/L', general: '98 - 279', min: 98, max: 279 },
            { name: 'GGT (Gamma GT)', unit: 'IU/L', general: '10 - 71', min: 10, max: 71 },
            { name: 'Total Protein', unit: 'g/dl', general: '6.0 - 8.0', min: 6.0, max: 8.0 },
            { name: 'Albumin', unit: 'g/dl', general: '3.8 - 5.0', min: 3.8, max: 5.0 },
            { name: 'Globulin', unit: 'g/dl', general: '2.3 - 3.5', min: 2.3, max: 3.5 },
            { name: 'A / G Ratio', unit: '', general: '1.1 - 2.5', min: 1.1, max: 2.5 }
        ]
    },
    'Fasting Lipid Profile': {
        category: 'Routine Packages',
        section: 'LABORATORY',
        specimen: 'BLOOD',
        parameters: [
            { name: 'Total Cholesterol', unit: 'mg/dl', general: '< 200', min: 100, max: 200 },
            { name: 'Triglycerides', unit: 'mg/dl', general: '< 150', min: 50, max: 150 },
            { name: 'Cholesterol, HDL', unit: 'mg/dl', general: '40 - 60', min: 40, max: 60 },
            { name: 'Cholesterol, LDL', unit: 'mg/dl', general: '< 100', min: 50, max: 100 },
            { name: 'Cholesterol, VLDL', unit: 'mg/dl', general: '< 30', min: 5, max: 30 },
            { name: 'Cholesterol / HDL Ratio', unit: '', general: '< 3.5', min: 1.0, max: 3.5 },
            { name: 'LDL / HDL Ratio', unit: '', general: '< 2.0', min: 0.5, max: 2.0 }
        ]
    },
    'Serum Electrolytes': {
        category: 'Electrolytes',
        section: 'LABORATORY',
        specimen: 'BLOOD',
        parameters: [
            { name: 'Sodium (Na+)', unit: 'mEq/L', general: '135 - 155', min: 135, max: 155 },
            { name: 'Potassium (K+)', unit: 'mEq/L', general: '3.5 - 5.1', min: 3.5, max: 5.1 },
            { name: 'Chloride (Cl-)', unit: 'mEq/L', general: '98 - 107', min: 98, max: 107 },
            { name: 'Bicarbonate (HCO3-)', unit: 'mEq/L', general: '22 - 28', min: 22, max: 28 }
        ]
    },
    'Urine Complete Analysis': {
        category: 'Urine Analysis',
        section: 'LABORATORY',
        specimen: 'URINE',
        parameters: [
            { name: 'Colour', unit: '', general: 'Pale Yellow' },
            { name: 'Appearance', unit: '', general: 'Clear' },
            { name: 'Specific Gravity', unit: '', general: '1.005 - 1.030' },
            { name: 'pH', unit: '', general: '4.5 - 8.0' },
            { name: 'Glucose (Sugar)', unit: '', general: 'Nil / Negative' },
            { name: 'Nitrites', unit: '', general: 'Negative' },
            { name: 'Albumin (Protein)', unit: '', general: 'Nil / Trace' },
            { name: 'Bilirubin', unit: '', general: 'Negative' },
            { name: 'Urobilinogen', unit: '', general: 'Normal (< 1 mg/dl)' },
            { name: 'Ketone Bodies (Acetone)', unit: '', general: 'Negative' },
            { name: 'Pus Cells', unit: 'cells/hpf', general: '0 - 5', min: 0, max: 5 },
            { name: 'Red Blood Cells (RBC)', unit: 'cells/hpf', general: '0 - 2', min: 0, max: 2 },
            { name: 'Epithelial Cells', unit: 'cells/hpf', general: 'Few (1 - 3)' },
            { name: 'Casts', unit: '', general: 'Nil' },
            { name: 'Crystals', unit: '', general: 'Nil' }
        ]
    }
};

export default function DiagnosticsPricingPortal() {
    const [tests, setTests] = useState<any[]>([]);
    const [loading, setLoading] = useState(true);
    const [searchTerm, setSearchTerm] = useState('');
    const [activeSection, setActiveSection] = useState('ALL');
    const [activeCategory, setActiveCategory] = useState('All');
    const [isModalOpen, setIsModalOpen] = useState(false);
    const [editingTest, setEditingTest] = useState<any>(null);
    const [isMasterModalOpen, setIsMasterModalOpen] = useState(false);
    const [selectedTestForMaster, setSelectedTestForMaster] = useState<any>(null);

    // Form data matching Image 2 "Bill Description Master"
    const [formData, setFormData] = useState({
        code: '',
        testName: '',
        category: 'Haematology',
        customCategory: '',
        section: 'LABORATORY',
        specimen: 'BLOOD',
        method: '',
        price: '',
        parameters: [] as SubTestParameter[]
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
        onConfirm: () => { },
    });

    const fetchTests = async () => {
        setLoading(true);
        try {
            const res = await fetch('/api/admin/diagnostics?fresh=true');
            const result = await res.json();
            if (result.success) {
                setTests(result.data);
            } else {
                toast.error('Failed to load diagnostic tests');
            }
        } catch (error) {
            console.error(error);
            toast.error('Error fetching diagnostic tests');
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchTests();
    }, []);

    const handleOpenModal = (test: any = null) => {
        if (test) {
            setEditingTest(test);
            setFormData({
                code: test.code || '',
                testName: test.testName || '',
                category: test.category || 'Haematology',
                customCategory: '',
                section: test.section || 'LABORATORY',
                specimen: test.specimen || 'BLOOD',
                method: test.method || '',
                price: test.price !== undefined ? test.price.toString() : '',
                parameters: Array.isArray(test.parameters) ? JSON.parse(JSON.stringify(test.parameters)) : []
            });
            setIsCustomCategory(false);
        } else {
            setEditingTest(null);
            setFormData({
                code: '',
                testName: '',
                category: activeCategory !== 'All' ? activeCategory : 'Haematology',
                customCategory: '',
                section: activeSection !== 'ALL' ? activeSection : 'LABORATORY',
                specimen: 'BLOOD',
                method: '',
                price: '',
                parameters: []
            });
            setIsCustomCategory(false);
        }
        setIsModalOpen(true);
    };

    const handleAddParameterRow = () => {
        setFormData(prev => ({
            ...prev,
            parameters: [
                ...prev.parameters,
                {
                    sno: prev.parameters.length + 1,
                    name: '',
                    unit: '',
                    general: '',
                    male: '',
                    female: '',
                    children: ''
                }
            ]
        }));
    };

    const handleUpdateParameterRow = (index: number, field: keyof SubTestParameter, value: any) => {
        setFormData(prev => {
            const updated = [...prev.parameters];
            updated[index] = { ...updated[index], [field]: value };
            return { ...prev, parameters: updated };
        });
    };

    const handleRemoveParameterRow = (index: number) => {
        setFormData(prev => {
            const updated = prev.parameters.filter((_, i) => i !== index);
            return {
                ...prev,
                parameters: updated.map((p, idx) => ({ ...p, sno: idx + 1 }))
            };
        });
    };

    const handleApplyPreset = (presetKey: string) => {
        const preset = QUICK_PRESETS[presetKey];
        if (!preset) return;
        setFormData(prev => ({
            ...prev,
            category: preset.category,
            section: preset.section,
            specimen: preset.specimen,
            testName: prev.testName || presetKey,
            parameters: JSON.parse(JSON.stringify(preset.parameters)).map((p: any, idx: number) => ({ ...p, sno: idx + 1 }))
        }));
        toast.success(`Loaded preset template for ${presetKey}`);
    };

    const handleSubmit = async (e: React.FormEvent, continueEditing = false) => {
        e.preventDefault();
        const loadingToast = toast.loading(editingTest ? 'Updating test...' : 'Saving test...');

        try {
            const url = editingTest
                ? `/api/admin/diagnostics/${editingTest.id}`
                : '/api/admin/diagnostics';

            // Clean parameters
            const cleanParameters = formData.parameters
                .filter(p => p.name && p.name.trim())
                .map((p, idx) => ({
                    sno: idx + 1,
                    name: p.name.trim(),
                    unit: p.unit?.trim() || '',
                    general: p.general?.trim() || '',
                    male: p.male?.trim() || '',
                    female: p.female?.trim() || '',
                    children: p.children?.trim() || '',
                    min: p.min !== undefined && p.min !== null && !isNaN(Number(p.min)) ? Number(p.min) : undefined,
                    max: p.max !== undefined && p.max !== null && !isNaN(Number(p.max)) ? Number(p.max) : undefined
                }));

            const payload = {
                code: formData.code.trim() || null,
                testName: formData.testName.trim(),
                category: isCustomCategory ? formData.customCategory.trim() : formData.category.trim(),
                section: formData.section.trim(),
                specimen: formData.specimen.trim(),
                method: formData.method.trim() || null,
                price: parseFloat(formData.price || '0'),
                parameters: cleanParameters.length > 0 ? cleanParameters : null
            };

            const res = await fetch(url, {
                method: editingTest ? 'PATCH' : 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(payload)
            });

            const result = await res.json();
            if (result.success) {
                toast.success(editingTest ? 'Test updated successfully' : 'Test saved to master successfully', { id: loadingToast });
                fetchTests();

                if (continueEditing) {
                    // Reset for next test under same group
                    setEditingTest(null);
                    setFormData(prev => ({
                        code: '',
                        testName: '',
                        category: prev.category,
                        customCategory: '',
                        section: prev.section,
                        specimen: prev.specimen,
                        method: '',
                        price: '',
                        parameters: []
                    }));
                } else {
                    setIsModalOpen(false);
                }
            } else {
                toast.error(result.error || 'Operation failed', { id: loadingToast });
            }
        } catch (error) {
            console.error(error);
            toast.error('Something went wrong', { id: loadingToast });
        }
    };

    const handleDelete = async (id: string, name: string) => {
        setConfirmDialog({
            isOpen: true,
            title: 'Delete Test',
            message: `Are you sure you want to delete "${name}"? This action cannot be undone.`,
            onConfirm: async () => {
                setConfirmDialog(prev => ({ ...prev, isOpen: false }));
                const loadingToast = toast.loading('Deleting test...');
                try {
                    const res = await fetch(`/api/admin/diagnostics/${id}`, { method: 'DELETE' });
                    const result = await res.json();
                    if (result.success) {
                        toast.success('Test deleted', { id: loadingToast });
                        fetchTests();
                    } else {
                        toast.error(result.error || 'Failed to delete', { id: loadingToast });
                    }
                } catch (error) {
                    console.error(error);
                    toast.error('Error deleting test', { id: loadingToast });
                }
            }
        });
    };

    const allCategories = Array.from(new Set([...CORE_CATEGORIES, ...tests.map(t => t.category)])).sort();
    const existingCategories = ['All', ...Array.from(new Set(tests.map(t => t.category))).sort()];

    const filteredTests = tests.filter(test => {
        const matchesSearch =
            test.testName.toLowerCase().includes(searchTerm.toLowerCase()) ||
            test.category.toLowerCase().includes(searchTerm.toLowerCase()) ||
            (test.code && test.code.toLowerCase().includes(searchTerm.toLowerCase())) ||
            (test.specimen && test.specimen.toLowerCase().includes(searchTerm.toLowerCase()));

        const matchesCategory = activeCategory === 'All' || test.category === activeCategory;
        const matchesSection = activeSection === 'ALL' || (test.section || 'LABORATORY') === activeSection;

        return matchesSearch && matchesCategory && matchesSection;
    });

    const categoryCount: Record<string, number> = {};
    tests.forEach(t => { categoryCount[t.category] = (categoryCount[t.category] || 0) + 1; });

    return (
        <div className="min-h-screen bg-slate-50">
            <StandardHeader onSync={fetchTests} isSyncing={loading} />
            <main className="max-w-7xl mx-auto px-4 sm:px-6 py-8 space-y-6">
                {/* Page Header */}
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                    <div className="flex items-center gap-4">
                        <Link href="/diagnostics" className="p-2.5 text-slate-500 hover:text-slate-700 hover:bg-white hover:shadow-sm border border-transparent hover:border-slate-200 rounded-xl transition-all">
                            <ArrowLeft size={20} />
                        </Link>
                        <div>
                            <div className="flex items-center gap-2">
                                <h1 className="text-3xl font-extrabold text-slate-900 tracking-tight">Diagnostics & Lab Master</h1>
                                <span className="px-2.5 py-0.5 bg-blue-100 text-blue-800 text-[10px] font-black uppercase rounded-full border border-blue-200">
                                    Bill Description Master
                                </span>
                            </div>
                            <p className="text-slate-500 text-xs mt-1">
                                Manage test descriptions, specimens, normal reference intervals, and sub-test parameters.
                            </p>
                        </div>
                    </div>
                    <div className="flex items-center gap-2.5">
                        <button
                            onClick={fetchTests}
                            className="px-4 py-2.5 bg-white text-slate-700 border border-slate-200 rounded-xl font-bold text-xs shadow-sm flex items-center gap-2 hover:bg-slate-50 transition"
                        >
                            <RefreshCw size={14} className={loading ? 'animate-spin' : ''} /> Refresh
                        </button>
                        <button
                            onClick={() => {
                                setSelectedTestForMaster(null);
                                setIsMasterModalOpen(true);
                            }}
                            className="btn-gradient-primary px-5 py-2.5 rounded-xl font-bold text-xs shadow-md flex items-center gap-2 hover:scale-[1.02] transition-all cursor-pointer"
                        >
                            <Plus size={16} /> + Add Description Master
                        </button>
                    </div>
                </div>

                {/* Stats Header */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                    <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs flex items-center gap-3">
                        <div className="w-9 h-9 bg-blue-50 text-blue-600 rounded-lg flex items-center justify-center"><Activity size={18} /></div>
                        <div>
                            <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Total Tests</p>
                            <p className="text-xl font-extrabold text-slate-900">{tests.length}</p>
                        </div>
                    </div>
                    <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs flex items-center gap-3">
                        <div className="w-9 h-9 bg-purple-50 text-purple-600 rounded-lg flex items-center justify-center"><FileSpreadsheet size={18} /></div>
                        <div>
                            <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">With Sub-Tests</p>
                            <p className="text-xl font-extrabold text-slate-900">{tests.filter(t => Array.isArray(t.parameters) && t.parameters.length > 0).length}</p>
                        </div>
                    </div>
                    <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs flex items-center gap-3">
                        <div className="w-9 h-9 bg-emerald-50 text-emerald-600 rounded-lg flex items-center justify-center"><Tag size={18} /></div>
                        <div>
                            <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Groups / Depts</p>
                            <p className="text-xl font-extrabold text-slate-900">{new Set(tests.map(t => t.category)).size}</p>
                        </div>
                    </div>
                    <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs flex items-center gap-3">
                        <div className="w-9 h-9 bg-amber-50 text-amber-600 rounded-lg flex items-center justify-center"><DollarSign size={18} /></div>
                        <div>
                            <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Avg. Charge</p>
                            <p className="text-xl font-extrabold text-slate-900">₹{(tests.reduce((a, t) => a + Number(t.price || 0), 0) / (tests.length || 1)).toFixed(0)}</p>
                        </div>
                    </div>
                </div>

                {/* Section filter tabs */}
                <div className="flex flex-wrap items-center justify-between gap-3 bg-white p-2.5 rounded-xl border border-slate-200 shadow-xs">
                    <div className="flex items-center gap-1">
                        <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider px-2">Section:</span>
                        {['ALL', 'LABORATORY', 'RADIOLOGY', 'IMAGING'].map(sec => (
                            <button
                                key={sec}
                                onClick={() => setActiveSection(sec)}
                                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${activeSection === sec
                                    ? 'bg-slate-900 text-white shadow-xs'
                                    : 'text-slate-600 hover:bg-slate-100'
                                    }`}
                            >
                                {sec}
                            </button>
                        ))}
                    </div>

                    {/* Search */}
                    <div className="flex items-center gap-2 bg-slate-50 px-3 py-1.5 rounded-lg border border-slate-200 w-full sm:w-72">
                        <Search size={14} className="text-slate-400" />
                        <input
                            type="text"
                            placeholder="Search test, code, specimen..."
                            className="bg-transparent border-none outline-none text-xs font-semibold text-slate-800 w-full"
                            value={searchTerm}
                            onChange={(e) => setSearchTerm(e.target.value)}
                        />
                        {searchTerm && (
                            <button onClick={() => setSearchTerm('')} className="text-slate-400 hover:text-slate-600">
                                <X size={14} />
                            </button>
                        )}
                    </div>
                </div>

                {/* Group / Category Filter Pills */}
                <div className="bg-white rounded-xl border border-slate-200 shadow-xs p-2 flex flex-wrap gap-1">
                    {existingCategories.map(cat => (
                        <button
                            key={cat}
                            onClick={() => setActiveCategory(cat)}
                            className={`px-3 py-1.5 rounded-lg text-[11px] font-bold transition-all flex items-center gap-1.5 ${activeCategory === cat
                                ? 'bg-blue-600 text-white shadow-xs'
                                : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50'
                                }`}
                        >
                            {cat}
                            <span className={`px-1.5 py-0.2 rounded-full text-[9px] font-black ${activeCategory === cat ? 'bg-white/20 text-white' : 'bg-slate-100 text-slate-500'}`}>
                                {cat === 'All' ? tests.length : (categoryCount[cat] || 0)}
                            </span>
                        </button>
                    ))}
                </div>

                {/* Master Table */}
                <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
                    <div className="overflow-x-auto">
                        <table className="w-full text-left border-collapse">
                            <thead>
                                <tr className="bg-slate-50/80 border-b border-slate-200">
                                    <th className="px-4 py-3 text-[10px] font-bold text-slate-500 uppercase tracking-wider w-24">Code</th>
                                    <th className="px-4 py-3 text-[10px] font-bold text-slate-500 uppercase tracking-wider">Test Name (Descr. Name)</th>
                                    <th className="px-4 py-3 text-[10px] font-bold text-slate-500 uppercase tracking-wider">Group / Dept</th>
                                    <th className="px-4 py-3 text-[10px] font-bold text-slate-500 uppercase tracking-wider">Section</th>
                                    <th className="px-4 py-3 text-[10px] font-bold text-slate-500 uppercase tracking-wider">Specimen</th>
                                    <th className="px-4 py-3 text-[10px] font-bold text-slate-500 uppercase tracking-wider text-center">Sub-Tests</th>
                                    <th className="px-4 py-3 text-[10px] font-bold text-slate-500 uppercase tracking-wider text-right">Standard Charge</th>
                                    <th className="px-4 py-3 text-[10px] font-bold text-slate-500 uppercase tracking-wider text-right w-24">Actions</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100 text-xs">
                                {loading ? (
                                    <tr>
                                        <td colSpan={8} className="px-8 py-12 text-center">
                                            <div className="flex flex-col items-center gap-2">
                                                <Loader2 className="animate-spin text-blue-600" size={24} />
                                                <p className="text-xs font-bold text-slate-400">Loading master catalog...</p>
                                            </div>
                                        </td>
                                    </tr>
                                ) : filteredTests.length === 0 ? (
                                    <tr>
                                        <td colSpan={8} className="px-8 py-14 text-center">
                                            <div className="flex flex-col items-center gap-2">
                                                <AlertCircle className="text-slate-300" size={32} />
                                                <p className="text-sm font-bold text-slate-800">No master tests found</p>
                                                <p className="text-xs text-slate-500">Click "+ Add Description Master" above to create one.</p>
                                            </div>
                                        </td>
                                    </tr>
                                ) : (
                                    filteredTests.map((test) => {
                                        const paramCount = Array.isArray(test.parameters) ? test.parameters.length : 0;
                                        return (
                                            <tr key={test.id} className="hover:bg-blue-50/40 transition-colors group">
                                                <td className="px-4 py-3 font-mono text-[11px] font-bold text-slate-500">
                                                    {test.code || '-'}
                                                </td>
                                                <td className="px-4 py-3">
                                                    <p className="font-bold text-slate-900">{test.testName}</p>
                                                    {test.method && (
                                                        <p className="text-[10px] text-slate-400 italic">Method: {test.method}</p>
                                                    )}
                                                </td>
                                                <td className="px-4 py-3">
                                                    <span className={`px-2 py-0.5 rounded-full text-[10px] font-black uppercase border ${CATEGORY_COLORS[test.category] || 'bg-slate-100 text-slate-600 border-slate-200'}`}>
                                                        {test.category}
                                                    </span>
                                                </td>
                                                <td className="px-4 py-3">
                                                    <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-slate-100 text-slate-700">
                                                        {test.section || 'LABORATORY'}
                                                    </span>
                                                </td>
                                                <td className="px-4 py-3">
                                                    <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-600">
                                                        <Droplet size={11} className="text-rose-500" />
                                                        {test.specimen || 'BLOOD'}
                                                    </span>
                                                </td>
                                                <td className="px-4 py-3 text-center">
                                                    {paramCount > 0 ? (
                                                        <span
                                                            className="inline-flex items-center gap-1 px-2 py-0.5 bg-blue-50 text-blue-700 border border-blue-200 rounded text-[10px] font-extrabold cursor-help"
                                                            title={test.parameters.map((p: any) => p.name).join(', ')}
                                                        >
                                                            <FileSpreadsheet size={11} />
                                                            {paramCount} {paramCount === 1 ? 'Param' : 'Params'}
                                                        </span>
                                                    ) : (
                                                        <span className="text-[10px] text-slate-400 font-medium">Single Field</span>
                                                    )}
                                                </td>
                                                <td className="px-4 py-3 text-right">
                                                    <span className="font-extrabold text-slate-900">₹{Number(test.price || 0).toLocaleString('en-IN')}</span>
                                                </td>
                                                <td className="px-4 py-3 text-right">
                                                    <div className="flex items-center justify-end gap-1">
                                                        <button
                                                            onClick={() => {
                                                                setSelectedTestForMaster(test);
                                                                setIsMasterModalOpen(true);
                                                            }}
                                                            className="p-1.5 text-slate-400 hover:text-blue-600 hover:bg-blue-50 rounded-lg transition cursor-pointer"
                                                            title="Edit Bill Description Master"
                                                        >
                                                            <Edit2 size={14} />
                                                        </button>
                                                        <button
                                                            onClick={() => handleDelete(test.id, test.testName)}
                                                            className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition"
                                                            title="Delete"
                                                        >
                                                            <Trash2 size={14} />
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

                {/* Bill Description Master Modal (Image 2 style) */}
                {isModalOpen && (
                    <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs z-50 flex items-center justify-center p-3 sm:p-5 overflow-y-auto">
                        <div className="bg-white rounded-2xl w-full max-w-4xl shadow-2xl overflow-hidden flex flex-col border border-slate-300 animate-in zoom-in-95 duration-150 max-h-[92vh]">
                            {/* Modal Header */}
                            <div className="px-6 py-4 border-b border-slate-200 flex justify-between items-center bg-slate-900 text-white">
                                <div className="flex items-center gap-2.5">
                                    <div className="w-8 h-8 rounded-lg bg-blue-500/20 text-blue-400 flex items-center justify-center font-bold text-sm">
                                        <Layers size={18} />
                                    </div>
                                    <div>
                                        <h3 className="text-base font-bold text-white tracking-tight">
                                            {editingTest ? 'Edit Bill Description Master' : 'New Bill Description Master'}
                                        </h3>
                                        <p className="text-[11px] text-slate-400 font-medium">Configure test details, laboratory section, specimen, and sub-test reference ranges</p>
                                    </div>
                                </div>
                                <button
                                    onClick={() => setIsModalOpen(false)}
                                    className="p-1.5 text-slate-400 hover:text-white hover:bg-slate-800 rounded-lg transition"
                                >
                                    <X size={20} />
                                </button>
                            </div>

                            {/* Modal Body */}
                            <form onSubmit={(e) => handleSubmit(e, false)} className="p-6 overflow-y-auto space-y-6 flex-1 bg-slate-50/50">
                                {/* Top Controls - Matching Image 2 Form Fields */}
                                <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-2xs space-y-4">
                                    <div className="grid grid-cols-1 sm:grid-cols-12 gap-4">
                                        {/* Descr. Code */}
                                        <div className="sm:col-span-3 space-y-1">
                                            <label className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">Descr. Code</label>
                                            <input
                                                type="text"
                                                placeholder="e.g. CBC / RFT"
                                                className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg text-xs font-bold uppercase focus:ring-2 focus:ring-blue-500 focus:bg-white outline-none"
                                                value={formData.code}
                                                onChange={(e) => setFormData({ ...formData, code: e.target.value.toUpperCase() })}
                                            />
                                        </div>

                                        {/* Descr. Name */}
                                        <div className="sm:col-span-6 space-y-1">
                                            <label className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">
                                                Descr. Name (Test Name) <span className="text-rose-500">*</span>
                                            </label>
                                            <input
                                                type="text"
                                                required
                                                placeholder="e.g. COMPLETE BLOOD COUNT"
                                                className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg text-xs font-bold focus:ring-2 focus:ring-blue-500 focus:bg-white outline-none"
                                                value={formData.testName}
                                                onChange={(e) => setFormData({ ...formData, testName: e.target.value })}
                                            />
                                        </div>

                                        {/* Section */}
                                        <div className="sm:col-span-3 space-y-1">
                                            <label className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">Section</label>
                                            <select
                                                className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg text-xs font-bold focus:ring-2 focus:ring-blue-500 focus:bg-white outline-none"
                                                value={formData.section}
                                                onChange={(e) => setFormData({ ...formData, section: e.target.value })}
                                            >
                                                {SECTIONS.map(sec => <option key={sec} value={sec}>{sec}</option>)}
                                            </select>
                                        </div>
                                    </div>

                                    <div className="grid grid-cols-1 sm:grid-cols-12 gap-4">
                                        {/* Group (Category) */}
                                        <div className="sm:col-span-4 space-y-1">
                                            <div className="flex justify-between items-center">
                                                <label className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">
                                                    Group / Dept <span className="text-rose-500">*</span>
                                                </label>
                                                <button
                                                    type="button"
                                                    onClick={() => setIsCustomCategory(!isCustomCategory)}
                                                    className="text-[9px] font-black text-blue-600 hover:underline uppercase"
                                                >
                                                    {isCustomCategory ? 'Choose Existing' : '+ Custom Group'}
                                                </button>
                                            </div>
                                            {isCustomCategory ? (
                                                <input
                                                    type="text"
                                                    required
                                                    placeholder="Type group name (e.g. Molecular Biology)"
                                                    className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg text-xs font-bold focus:ring-2 focus:ring-blue-500 focus:bg-white outline-none"
                                                    value={formData.customCategory}
                                                    onChange={(e) => setFormData({ ...formData, customCategory: e.target.value })}
                                                />
                                            ) : (
                                                <select
                                                    required
                                                    className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg text-xs font-bold focus:ring-2 focus:ring-blue-500 focus:bg-white outline-none"
                                                    value={formData.category}
                                                    onChange={(e) => setFormData({ ...formData, category: e.target.value })}
                                                >
                                                    {allCategories.map(cat => <option key={cat} value={cat}>{cat}</option>)}
                                                </select>
                                            )}
                                        </div>

                                        {/* Specimen */}
                                        <div className="sm:col-span-3 space-y-1">
                                            <label className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">Specimen</label>
                                            <select
                                                className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg text-xs font-bold focus:ring-2 focus:ring-blue-500 focus:bg-white outline-none"
                                                value={formData.specimen}
                                                onChange={(e) => setFormData({ ...formData, specimen: e.target.value })}
                                            >
                                                {SPECIMENS.map(sp => <option key={sp} value={sp}>{sp}</option>)}
                                            </select>
                                        </div>

                                        {/* Charge 1 (Price) */}
                                        <div className="sm:col-span-2 space-y-1">
                                            <label className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">Charge 1 (₹)</label>
                                            <input
                                                type="number"
                                                required
                                                min={0}
                                                step={10}
                                                placeholder="0.00"
                                                className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg text-xs font-extrabold focus:ring-2 focus:ring-blue-500 focus:bg-white outline-none"
                                                value={formData.price}
                                                onChange={(e) => setFormData({ ...formData, price: e.target.value })}
                                            />
                                        </div>

                                        {/* Method */}
                                        <div className="sm:col-span-3 space-y-1">
                                            <label className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">Method (Optional)</label>
                                            <input
                                                type="text"
                                                placeholder="e.g. Automated Analyzer"
                                                className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg text-xs font-semibold focus:ring-2 focus:ring-blue-500 focus:bg-white outline-none"
                                                value={formData.method}
                                                onChange={(e) => setFormData({ ...formData, method: e.target.value })}
                                            />
                                        </div>
                                    </div>
                                </div>

                                {/* Test wise Normal Values Grid (Matching Image 2 Table) */}
                                <div className="bg-white rounded-xl border border-slate-200 shadow-2xs overflow-hidden">
                                    <div className="px-4 py-3 bg-slate-100 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
                                        <div>
                                            <h4 className="text-xs font-extrabold text-slate-900 uppercase tracking-wider flex items-center gap-1.5">
                                                <Activity size={14} className="text-blue-600" />
                                                Test wise Normal Values
                                            </h4>
                                            <p className="text-[10px] text-slate-500 mt-0.5">
                                                Configure sub-test parameters and reference intervals that appear on the lab report.
                                            </p>
                                        </div>

                                        <div className="flex items-center gap-2">
                                            {/* Presets dropdown */}
                                            <select
                                                onChange={(e) => {
                                                    if (e.target.value) {
                                                        handleApplyPreset(e.target.value);
                                                        e.target.value = '';
                                                    }
                                                }}
                                                defaultValue=""
                                                className="px-2.5 py-1 bg-white border border-slate-300 text-[11px] font-bold rounded-lg text-slate-700 outline-none"
                                            >
                                                <option value="" disabled>⚡ Load Preset Template...</option>
                                                {Object.keys(QUICK_PRESETS).map(pk => (
                                                    <option key={pk} value={pk}>{pk}</option>
                                                ))}
                                            </select>

                                            <button
                                                type="button"
                                                onClick={handleAddParameterRow}
                                                className="px-3 py-1 bg-blue-600 text-white rounded-lg text-[11px] font-bold hover:bg-blue-700 transition flex items-center gap-1"
                                            >
                                                <Plus size={13} /> Add Sub-test
                                            </button>
                                        </div>
                                    </div>

                                    {formData.parameters.length === 0 ? (
                                        <div className="p-8 text-center bg-slate-50/50">
                                            <AlertCircle size={28} className="mx-auto text-slate-300 mb-2" />
                                            <p className="text-xs font-bold text-slate-700">Single Field Test Mode</p>
                                            <p className="text-[11px] text-slate-500 max-w-md mx-auto mt-0.5">
                                                Currently, this test will have one direct result value field. If this test has multiple sub-tests (like Complete Blood Count or Renal Profile), click <strong>"+ Add Sub-test"</strong> or load a preset above.
                                            </p>
                                        </div>
                                    ) : (
                                        <div className="overflow-x-auto max-h-72">
                                            <table className="w-full text-left border-collapse text-xs">
                                                <thead className="bg-slate-50 text-[10px] font-bold uppercase tracking-wider text-slate-500 sticky top-0 border-b border-slate-200">
                                                    <tr>
                                                        <th className="py-2 px-3 w-12 text-center">Sno</th>
                                                        <th className="py-2 px-3">Test Name (Sub-test)</th>
                                                        <th className="py-2 px-3">Male Range</th>
                                                        <th className="py-2 px-3">Female Range</th>
                                                        <th className="py-2 px-3">Children Range</th>
                                                        <th className="py-2 px-3">General Range</th>
                                                        <th className="py-2 px-3 w-24">Unit</th>
                                                        <th className="py-2 px-3 w-10 text-center"></th>
                                                    </tr>
                                                </thead>
                                                <tbody className="divide-y divide-slate-100">
                                                    {formData.parameters.map((param, index) => (
                                                        <tr key={index} className="hover:bg-slate-50/80">
                                                            <td className="py-2 px-3 text-center font-mono font-bold text-slate-400">
                                                                {index + 1}
                                                            </td>
                                                            <td className="py-2 px-3">
                                                                <input
                                                                    type="text"
                                                                    placeholder="e.g. Haemoglobin"
                                                                    className="w-full px-2 py-1 bg-white border border-slate-200 rounded text-xs font-bold focus:ring-1 focus:ring-blue-500 outline-none"
                                                                    value={param.name}
                                                                    onChange={(e) => handleUpdateParameterRow(index, 'name', e.target.value)}
                                                                />
                                                            </td>
                                                            <td className="py-2 px-3">
                                                                <input
                                                                    type="text"
                                                                    placeholder="e.g. 13 - 17"
                                                                    className="w-full px-2 py-1 bg-white border border-slate-200 rounded text-xs focus:ring-1 focus:ring-blue-500 outline-none"
                                                                    value={param.male || ''}
                                                                    onChange={(e) => handleUpdateParameterRow(index, 'male', e.target.value)}
                                                                />
                                                            </td>
                                                            <td className="py-2 px-3">
                                                                <input
                                                                    type="text"
                                                                    placeholder="e.g. 12 - 15"
                                                                    className="w-full px-2 py-1 bg-white border border-slate-200 rounded text-xs focus:ring-1 focus:ring-blue-500 outline-none"
                                                                    value={param.female || ''}
                                                                    onChange={(e) => handleUpdateParameterRow(index, 'female', e.target.value)}
                                                                />
                                                            </td>
                                                            <td className="py-2 px-3">
                                                                <input
                                                                    type="text"
                                                                    placeholder="e.g. 11 - 14"
                                                                    className="w-full px-2 py-1 bg-white border border-slate-200 rounded text-xs focus:ring-1 focus:ring-blue-500 outline-none"
                                                                    value={param.children || ''}
                                                                    onChange={(e) => handleUpdateParameterRow(index, 'children', e.target.value)}
                                                                />
                                                            </td>
                                                            <td className="py-2 px-3">
                                                                <input
                                                                    type="text"
                                                                    placeholder="e.g. 11 - 16"
                                                                    className="w-full px-2 py-1 bg-white border border-slate-200 rounded text-xs font-semibold focus:ring-1 focus:ring-blue-500 outline-none"
                                                                    value={param.general || ''}
                                                                    onChange={(e) => handleUpdateParameterRow(index, 'general', e.target.value)}
                                                                />
                                                            </td>
                                                            <td className="py-2 px-3">
                                                                <input
                                                                    type="text"
                                                                    placeholder="g/dl"
                                                                    className="w-full px-2 py-1 bg-white border border-slate-200 rounded text-xs font-mono focus:ring-1 focus:ring-blue-500 outline-none"
                                                                    value={param.unit || ''}
                                                                    onChange={(e) => handleUpdateParameterRow(index, 'unit', e.target.value)}
                                                                />
                                                            </td>
                                                            <td className="py-2 px-3 text-center">
                                                                <button
                                                                    type="button"
                                                                    onClick={() => handleRemoveParameterRow(index)}
                                                                    className="p-1 text-slate-400 hover:text-rose-600 rounded transition"
                                                                    title="Remove parameter"
                                                                >
                                                                    <Trash2 size={13} />
                                                                </button>
                                                            </td>
                                                        </tr>
                                                    ))}
                                                </tbody>
                                            </table>
                                        </div>
                                    )}
                                </div>

                                {/* Modal Actions - Matching Image 2 Buttons (Save, Continue, Delete, Exit) */}
                                <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-slate-200">
                                    <div className="flex items-center gap-2">
                                        {editingTest && (
                                            <button
                                                type="button"
                                                onClick={() => {
                                                    setIsModalOpen(false);
                                                    handleDelete(editingTest.id, editingTest.testName);
                                                }}
                                                className="px-4 py-2 bg-rose-50 hover:bg-rose-100 text-rose-700 rounded-xl text-xs font-bold border border-rose-200 transition flex items-center gap-1.5"
                                            >
                                                <Trash2 size={14} /> Delete
                                            </button>
                                        )}
                                    </div>

                                    <div className="flex items-center gap-2">
                                        <button
                                            type="button"
                                            onClick={() => setIsModalOpen(false)}
                                            className="px-4 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl text-xs font-bold transition"
                                        >
                                            Exit / Cancel
                                        </button>
                                        {!editingTest && (
                                            <button
                                                type="button"
                                                onClick={(e) => handleSubmit(e, true)}
                                                className="px-4 py-2.5 bg-slate-800 hover:bg-slate-900 text-white rounded-xl text-xs font-bold transition flex items-center gap-1.5"
                                            >
                                                <Plus size={14} /> Save & Continue
                                            </button>
                                        )}
                                        <button
                                            type="submit"
                                            className="px-5 py-2.5 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-bold shadow-md shadow-blue-200 transition flex items-center gap-1.5"
                                        >
                                            <Save size={14} /> {editingTest ? 'Update Master' : 'Save Master'}
                                        </button>
                                    </div>
                                </div>
                            </form>
                        </div>
                    </div>
                )}

                {/* Bill Description Master Modal (Image 2 style) */}
                <BillDescriptionMasterModal
                    isOpen={isMasterModalOpen}
                    onClose={() => setIsMasterModalOpen(false)}
                    onSaved={fetchTests}
                    initialCategory={selectedTestForMaster?.category || (activeCategory !== 'All' ? activeCategory : 'Haematology')}
                    initialTestName={selectedTestForMaster?.testName}
                />

                <ConfirmDialog
                    isOpen={confirmDialog.isOpen}
                    title={confirmDialog.title}
                    message={confirmDialog.message}
                    onConfirm={confirmDialog.onConfirm}
                    onCancel={() => setConfirmDialog(prev => ({ ...prev, isOpen: false }))}
                    isDestructive={true}
                    confirmText="Delete"
                />
            </main>
        </div>
    );
}
