'use client';

import React, { useState, useEffect, useMemo } from 'react';
import {
    Save, X, Plus, Trash2, Activity, FlaskConical,
    Check, AlertCircle, Sparkles, Layers, RefreshCw
} from 'lucide-react';
import { toast } from 'sonner';
import { EXCEL_DIAGNOSTIC_CATALOG, ExcelTestDefinition } from '@/lib/data/excelDiagnosticCatalog';

export interface SubTestParameter {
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

interface BillDescriptionMasterModalProps {
    isOpen?: boolean;
    onClose?: () => void;
    onSaved?: () => void;
    initialCategory?: string;
    initialTestName?: string;
    selectedTest?: any;
    embedded?: boolean;
}

export const CORE_CATEGORIES = [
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
    'X-Ray',
    'CT Scan',
    'MRI Scan',
    'Ultrasound',
    'Imaging',
    'Laboratory'
];

export const SPECIMENS = [
    'BLOOD', 'SERUM', 'PLASMA', 'URINE', 'CSF',
    'STOOL', 'SPUTUM', 'SWAB', 'SYNOVIAL FLUID', 'TISSUE', 'N/A'
];

export const CATEGORY_SUB_CATEGORIES_MAP: Record<string, string[]> = {
    'haematology': [
        'Complete Blood Count',
        'Differential Count',
        'Blood Grouping and Typing'
    ],
    'hematology': [
        'Complete Blood Count',
        'Differential Count',
        'Blood Grouping and Typing'
    ],
    'biochemistry': [
        'Diabetic Screening',
        'Renal Function Test',
        'Kidney Function Test',
        'Lipid Profile',
        'Liver Function Test',
        'Bone Health',
        'Digestive Enzymes',
        'Electrolytes',
        'Iron Profile',
        'Infection Markers'
    ],
    'enzymes assay': [
        'Liver Function Test',
        'Digestive Enzymes'
    ],
    'electrolytes': [
        'Electrolytes'
    ],
    'immuno - serology': [
        'Infection Markers',
        'Rapid Test',
        'Vitamins'
    ],
    'serology': [
        'Rapid Test'
    ],
    'immunology': [
        'Vitamins'
    ],
    'endocrinology': [
        'Thyroid Function Test'
    ],
    'urine analysis': [
        'Urine Complete Analysis',
        'Macroscopic Examination',
        'Microscopic Examination'
    ],
    'clinical pathology': [
        'Urine Complete Analysis',
        'Macroscopic Examination',
        'Microscopic Examination'
    ],
    'routine packages': [
        'Renal Function Test',
        'Liver Function Test',
        'Lipid Profile',
        'Thyroid Function Test'
    ]
};

export const DEPARTMENTS = ['LABORATORY', 'RADIOLOGY', 'IMAGING'];

// Auto-align Department based on Category
export function getDepartmentForCategory(category: string): string {
    const c = (category || '').toLowerCase();
    if (
        c.includes('x-ray') ||
        c.includes('ct scan') ||
        c.includes('mri') ||
        c.includes('ultrasound') ||
        c.includes('imaging') ||
        c.includes('radiology') ||
        c.includes('echo')
    ) {
        return 'RADIOLOGY';
    }
    return 'LABORATORY';
}

// Preset standard hospital normal reference values
export const PRESET_TEMPLATES: Record<string, { category: string; section: string; specimen: string; parameters: SubTestParameter[] }> = {
    'Complete Blood Count (CBC)': {
        category: 'Haematology',
        section: 'LABORATORY',
        specimen: 'BLOOD',
        parameters: [
            { name: 'Haemoglobin', unit: 'g/dl', general: '11 - 16', male: '13.0 - 17.0', female: '12.0 - 15.0', children: '11.0 - 14.0' },
            { name: 'Total WBC Count', unit: 'cells/cumm', general: '4000 - 10000', male: '4000 - 10000', female: '4000 - 10000', children: '5000 - 12000' },
            { name: 'Neutrophils', unit: '%', general: '50 - 70', male: '50 - 70', female: '50 - 70', children: '40 - 60' },
            { name: 'Lymphocytes', unit: '%', general: '20 - 40', male: '20 - 40', female: '20 - 40', children: '30 - 50' },
            { name: 'Eosinophils', unit: '%', general: '3 - 15', male: '3 - 15', female: '3 - 15', children: '1 - 6' },
            { name: 'Monocytes', unit: '%', general: '2 - 8', male: '2 - 8', female: '2 - 8', children: '2 - 8' },
            { name: 'Basophils', unit: '%', general: '0 - 1', male: '0 - 1', female: '0 - 1', children: '0 - 1' },
            { name: 'Red Blood Cell ( RBC ) Count', unit: 'million/cumm', general: '3.5 - 5.5', male: '4.5 - 5.5', female: '3.8 - 4.8', children: '3.8 - 5.2' },
            { name: 'PCV (Hematocrit)', unit: '%', general: '37 - 54', male: '40 - 50', female: '36 - 45', children: '35 - 45' },
            { name: 'MCV', unit: 'fl', general: '80 - 100', male: '80 - 100', female: '80 - 100', children: '75 - 90' },
            { name: 'MCH', unit: 'pg', general: '27 - 34', male: '27 - 34', female: '27 - 34', children: '26 - 32' },
            { name: 'MCHC', unit: 'g/dl', general: '32 - 36', male: '32 - 36', female: '32 - 36', children: '32 - 36' },
            { name: 'Platelet Count', unit: 'cells/cumm', general: '150000 - 400000', male: '150000 - 400000', female: '150000 - 400000', children: '150000 - 450000' },
            { name: 'Absolute Neutrophils', unit: 'cells/cumm', general: '2000 - 7000' },
            { name: 'Absolute Lymphocytes', unit: 'cells/cumm', general: '800 - 4000' },
            { name: 'Absolute Eosinophils', unit: 'cells/cumm', general: '20 - 500' },
            { name: 'RDW - CV', unit: '%', general: '11 - 16' },
            { name: 'RDW - SD', unit: 'fl', general: '35 - 56' },
            { name: 'MPV', unit: 'fl', general: '6.5 - 12' },
            { name: 'PDW', unit: 'fl', general: '15 - 17' },
            { name: 'PCT', unit: '%', general: '0.108 - 0.282' },
            { name: 'P-LCR', unit: '%', general: '15 - 35' }
        ]
    },
    'Renal / Kidney Function Test (RFT/KFT)': {
        category: 'Biochemistry',
        section: 'LABORATORY',
        specimen: 'BLOOD',
        parameters: [
            { name: 'Blood Urea', unit: 'mg/dl', general: '15 - 45', male: '15 - 45', female: '15 - 45', children: '10 - 40' },
            { name: 'Creatinine', unit: 'mg/dl', general: '0.6 - 1.2', male: '0.7 - 1.3', female: '0.6 - 1.1', children: '0.3 - 0.7' },
            { name: 'Blood Urea Nitrogen (BUN)', unit: 'mg/dl', general: '7 - 20' },
            { name: 'BUN / Creatinine Ratio', unit: '', general: '10 - 20' },
            { name: 'Urea / Creatinine Ratio', unit: '', general: '20 - 35' },
            { name: 'Uric Acid', unit: 'mg/dl', general: '2.4 - 6.0', male: '3.4 - 7.0', female: '2.4 - 6.0', children: '2.0 - 5.5' },
            { name: 'eGFR', unit: 'ml/min/1.73m2', general: '> 90' }
        ]
    },
    'Liver Function Test (LFT)': {
        category: 'Biochemistry',
        section: 'LABORATORY',
        specimen: 'BLOOD',
        parameters: [
            { name: 'Bilirubin - Total', unit: 'mg/dl', general: '0.2 - 1.2' },
            { name: 'Bilirubin - Direct', unit: 'mg/dl', general: '0.0 - 0.3' },
            { name: 'Bilirubin - Indirect', unit: 'mg/dl', general: '0.1 - 1.0' },
            { name: 'SGOT / AST', unit: 'IU/L', general: '5 - 40' },
            { name: 'SGPT / ALT', unit: 'IU/L', general: '5 - 45' },
            { name: 'Alkaline Phosphatase (ALP)', unit: 'IU/L', general: '30 - 120' },
            { name: 'Total Protein', unit: 'g/dl', general: '6.0 - 8.3' },
            { name: 'Albumin', unit: 'g/dl', general: '3.5 - 5.5' },
            { name: 'Globulin', unit: 'g/dl', general: '2.0 - 3.5' },
            { name: 'A / G Ratio', unit: '', general: '1.2 - 2.2' }
        ]
    },
    'Fasting Lipid Profile': {
        category: 'Biochemistry',
        section: 'LABORATORY',
        specimen: 'BLOOD',
        parameters: [
            { name: 'Total Cholesterol', unit: 'mg/dl', general: '< 200' },
            { name: 'Triglycerides', unit: 'mg/dl', general: '< 150' },
            { name: 'HDL Cholesterol (Good)', unit: 'mg/dl', general: '40 - 60', male: '> 40', female: '> 50' },
            { name: 'LDL Cholesterol (Bad)', unit: 'mg/dl', general: '< 100' },
            { name: 'VLDL Cholesterol', unit: 'mg/dl', general: '< 30' },
            { name: 'TC / HDL Ratio', unit: '', general: '< 4.5' }
        ]
    },
    'Serum Electrolytes': {
        category: 'Electrolytes',
        section: 'LABORATORY',
        specimen: 'SERUM',
        parameters: [
            { name: 'Sodium (Na+)', unit: 'mEq/L', general: '135 - 145' },
            { name: 'Potassium (K+)', unit: 'mEq/L', general: '3.5 - 5.1' },
            { name: 'Chloride (Cl-)', unit: 'mEq/L', general: '98 - 106' },
            { name: 'Bicarbonate (HCO3)', unit: 'mEq/L', general: '22 - 29' }
        ]
    },
    'Urine Complete Examination': {
        category: 'Urine Analysis',
        section: 'LABORATORY',
        specimen: 'URINE',
        parameters: [
            { name: 'Colour', unit: '', general: 'Pale Yellow' },
            { name: 'Appearance', unit: '', general: 'Clear' },
            { name: 'Specific Gravity', unit: '', general: '1.005 - 1.030' },
            { name: 'pH (Reaction)', unit: '', general: '4.5 - 8.0' },
            { name: 'Albumin (Protein)', unit: '', general: 'Nil' },
            { name: 'Sugar (Glucose)', unit: '', general: 'Nil' },
            { name: 'Ketone Bodies', unit: '', general: 'Nil' },
            { name: 'Bile Salts / Pigments', unit: '', general: 'Nil' },
            { name: 'Pus Cells', unit: '/hpf', general: '0 - 5' },
            { name: 'Epithelial Cells', unit: '/hpf', general: '0 - 5' },
            { name: 'RBCs', unit: '/hpf', general: 'Nil' },
            { name: 'Casts', unit: '', general: 'Nil' },
            { name: 'Crystals', unit: '', general: 'Nil' }
        ]
    },
    'Blood Grouping & Rh Typing': {
        category: 'Haematology',
        section: 'LABORATORY',
        specimen: 'BLOOD',
        parameters: [
            { name: 'Blood Group (ABO)', unit: '', general: 'A / B / AB / O' },
            { name: 'Rh Factor', unit: '', general: 'Positive / Negative' }
        ]
    }
};

export default function BillDescriptionMasterModal({
    isOpen = true,
    onClose,
    onSaved,
    initialCategory,
    initialTestName,
    selectedTest,
    embedded = false
}: BillDescriptionMasterModalProps) {
    const [allTests, setAllTests] = useState<any[]>([]);
    const [customCategories, setCustomCategories] = useState<string[]>([]);
    const [saving, setSaving] = useState(false);

    // Selected Test
    const [selectedTestId, setSelectedTestId] = useState<string | null>(null);

    // Form fields
    const [testName, setTestName] = useState('');
    const [category, setCategory] = useState('Haematology');
    const [subCategory, setSubCategory] = useState('');
    const [price, setPrice] = useState('0.00');
    const [section, setSection] = useState('LABORATORY');
    const [specimen, setSpecimen] = useState('BLOOD');
    const [code, setCode] = useState('');

    // Inline "Add New Category" & "Add New Sub Category" state
    const [isAddingNewCategory, setIsAddingNewCategory] = useState(false);
    const [newCategoryInput, setNewCategoryInput] = useState('');
    const [customSubCategories, setCustomSubCategories] = useState<{ category: string; name: string }[]>([]);
    const [isAddingNewSubCategory, setIsAddingNewSubCategory] = useState(false);
    const [newSubCategoryInput, setNewSubCategoryInput] = useState('');

    // Test selector / creator mode
    const [isAddingNewTest, setIsAddingNewTest] = useState(false);

    // Parameters table
    const [parameters, setParameters] = useState<SubTestParameter[]>([
        { sno: 1, name: '', general: '', unit: '', male: '', female: '' }
    ]);

    // Fetch existing tests to gather all active categories
    const fetchExistingTests = async () => {
        try {
            const res = await fetch('/api/admin/diagnostics?fresh=true');
            const data = await res.json();
            if (data.success && Array.isArray(data.data)) {
                setAllTests(data.data);
            }
        } catch (e) {
            console.error('Error fetching existing tests:', e);
        }
    };

    useEffect(() => {
        if (isOpen || embedded) {
            fetchExistingTests();
        }
    }, [isOpen, embedded]);

    // Compute all available categories dynamically
    const categoryOptions = useMemo(() => {
        const catSet = new Set<string>();
        CORE_CATEGORIES.forEach(c => catSet.add(c));
        allTests.forEach(t => {
            if (t.category && typeof t.category === 'string') {
                catSet.add(t.category);
            }
        });
        customCategories.forEach(c => catSet.add(c));
        return Array.from(catSet).sort();
    }, [allTests, customCategories]);

    // Compute available sub-categories strictly filtered by selected Category
    const subCategoryOptions = useMemo(() => {
        const subSet = new Set<string>();
        const catKey = category.toLowerCase().trim();

        const mapped = CATEGORY_SUB_CATEGORIES_MAP[catKey] || [];
        mapped.forEach(s => subSet.add(s));

        allTests.forEach(t => {
            if (
                t.category &&
                t.category.toLowerCase().trim() === catKey &&
                t.subCategory &&
                typeof t.subCategory === 'string' &&
                t.subCategory.trim()
            ) {
                subSet.add(t.subCategory.trim());
            }
        });

        customSubCategories.forEach(item => {
            if (item.category.toLowerCase().trim() === catKey && item.name.trim()) {
                subSet.add(item.name.trim());
            }
        });

        if (subCategory && subCategory.trim()) {
            subSet.add(subCategory.trim());
        }

        return Array.from(subSet).sort();
    }, [allTests, category, customSubCategories, subCategory]);

    // Get all standard Excel tests for the currently chosen category
    const categoryCatalogTests = useMemo(() => {
        const key = Object.keys(EXCEL_DIAGNOSTIC_CATALOG).find(
            k => k.toLowerCase() === category.toLowerCase() ||
                 (k.toLowerCase().includes('haem') && category.toLowerCase().includes('haem'))
        );
        return key ? EXCEL_DIAGNOSTIC_CATALOG[key] : [];
    }, [category]);

    // All tests available under currently selected Category (DB tests + standard catalog tests)
    const testsInCategory = useMemo(() => {
        const list: { id?: string; name: string; isDb: boolean; testObj?: any; catalogObj?: ExcelTestDefinition; paramCount: number }[] = [];
        const seenNames = new Set<string>();

        // 1. Existing DB tests in this category
        allTests
            .filter(t => t.category && t.category.toLowerCase() === category.toLowerCase())
            .forEach(t => {
                const lower = t.testName.toLowerCase().trim();
                seenNames.add(lower);
                const pCount = Array.isArray(t.parameters) ? t.parameters.length : 0;
                list.push({
                    id: t.id,
                    name: t.testName,
                    isDb: true,
                    testObj: t,
                    paramCount: pCount
                });
            });

        // 2. Standard Excel catalog tests in this category
        categoryCatalogTests.forEach(ct => {
            const lower = ct.testName.toLowerCase().trim();
            if (!seenNames.has(lower)) {
                seenNames.add(lower);
                list.push({
                    name: ct.testName,
                    isDb: false,
                    catalogObj: ct,
                    paramCount: ct.parameters.length
                });
            }
        });

        return list.sort((a, b) => a.name.localeCompare(b.name));
    }, [allTests, category, categoryCatalogTests]);

    // Handle selecting a standard Excel catalog test
    const handleSelectCatalogTest = (ct: ExcelTestDefinition) => {
        setSelectedTestId(null);
        setTestName(ct.testName);
        setCode(ct.code || '');
        setSection(ct.section);
        setSpecimen(ct.specimen);
        if (!price || price === '0.00' || price === '0') {
            setPrice(String(ct.defaultPrice));
        }
        setParameters(ct.parameters.map((p, idx) => ({
            sno: idx + 1,
            name: p.name,
            general: p.general,
            unit: p.unit,
            male: p.male || '',
            female: p.female || '',
            children: p.children || ''
        })));
        toast.success(`Loaded "${ct.testName}" (${ct.parameters.length} parameters)`);
    };

    // Load initial or selected test
    const loadTest = (test: any) => {
        setSelectedTestId(test.id || null);
        setTestName(test.testName || '');
        const cat = test.category || 'Haematology';
        setCategory(cat);
        setSubCategory(test.subCategory || '');
        setSection(test.section || getDepartmentForCategory(cat));
        setSpecimen(test.specimen || 'BLOOD');
        setPrice(test.price !== undefined ? String(test.price) : '0.00');
        setCode(test.code || '');

        let parsed: SubTestParameter[] = [];
        if (Array.isArray(test.parameters)) {
            parsed = test.parameters.map((p: any, idx: number) => ({
                sno: p.sno || idx + 1,
                name: p.name || p.testName || '',
                general: p.general || p.normalRange || p.range || '',
                unit: p.unit || '',
                male: p.male || '',
                female: p.female || '',
                children: p.children || '',
                min: p.min,
                max: p.max
            }));
        }

        if (parsed.length === 0) {
            parsed = [{ sno: 1, name: '', general: '', unit: '', male: '', female: '' }];
        }
        setParameters(parsed);
    };

    // When modal opens or props change, load appropriate test
    useEffect(() => {
        if (!isOpen && !embedded) return;

        if (selectedTest) {
            loadTest(selectedTest);
            setIsAddingNewTest(true);
            return;
        }

        if (initialTestName && allTests.length > 0) {
            const match = allTests.find(t =>
                t.testName.toLowerCase() === initialTestName.toLowerCase() ||
                (t.code && t.code.toLowerCase() === initialTestName.toLowerCase())
            );
            if (match) {
                loadTest(match);
                setIsAddingNewTest(true);
                return;
            }
        }

        // New Test creation default
        setSelectedTestId(null);
        setTestName('');
        const initialCat = initialCategory && initialCategory !== 'All' ? initialCategory : 'Haematology';
        setCategory(initialCat);
        setSubCategory('');
        setSection(getDepartmentForCategory(initialCat));
        setSpecimen(getDepartmentForCategory(initialCat) === 'RADIOLOGY' ? 'N/A' : 'BLOOD');
        setPrice('0.00');
        setCode('');
        setIsAddingNewTest(false);
        setParameters([{ sno: 1, name: '', general: '', unit: '', male: '', female: '' }]);
    }, [isOpen, embedded, selectedTest, initialTestName, initialCategory, allTests]);

    // When Category is changed, auto-align Department, Specimen & reset Sub Category
    const handleCategoryChange = (newCat: string) => {
        setCategory(newCat);
        setSubCategory('');
        const autoDept = getDepartmentForCategory(newCat);
        setSection(autoDept);
        if (autoDept === 'RADIOLOGY' && specimen === 'BLOOD') {
            setSpecimen('N/A');
        } else if (autoDept === 'LABORATORY' && specimen === 'N/A') {
            setSpecimen('BLOOD');
        }
        if (!selectedTest) {
            setSelectedTestId(null);
            setTestName('');
            setCode('');
            setPrice('0.00');
            setIsAddingNewTest(false);
            setParameters([{ sno: 1, name: '', general: '', unit: '', male: '', female: '' }]);
        }
    };

    // When Sub Category is selected, automatically fetch matching Test Name & Parameters
    const handleSubCategoryChange = (newSubCat: string) => {
        setSubCategory(newSubCat);
        const subLower = newSubCat.toLowerCase().trim();
        if (!subLower) return;

        const keywordAliases: Record<string, string[]> = {
            'renal function test': ['renal / kidney function', 'renal function test', 'rft'],
            'kidney function test': ['renal / kidney function', 'kidney function', 'renal function test', 'rft'],
            'liver function test': ['liver function test', 'lft'],
            'lipid profile': ['lipid profile', 'fasting lipid'],
            'thyroid function test': ['thyroid function test', 'tft'],
            'complete blood count': ['complete blood count', 'cbc'],
            'differential count': ['differential count', 'dc'],
            'blood grouping and typing': ['blood group', 'rh typing'],
            'urine complete analysis': ['urine complete', 'urine routine'],
            'diabetic screening': ['hba1c', 'fasting blood sugar', 'fbs'],
            'electrolytes': ['serum electrolytes', 'electrolytes'],
            'bone health': ['calcium', 'phosphorus'],
            'digestive enzymes': ['amylase', 'lipase'],
            'infection markers': ['c.r.p', 'crp', 'procalcitonin'],
            'rapid test': ['hiv', 'hbsag', 'hcv'],
        };
        const keys = keywordAliases[subLower] || [subLower];

        const scoreMatch = (name: string, itemSubCat?: string, paramCount = 0): number => {
            const n = name.toLowerCase().trim();
            let score = 0;
            if (keys.some(k => n === k)) score += 100;
            else if (keys.some(k => n.includes(k))) score += 70;
            else if (itemSubCat && itemSubCat.toLowerCase().trim() === subLower) score += 40;
            if (score > 0 && paramCount > 1) score += 30 + Math.min(paramCount, 20);
            else if (score > 0 && paramCount === 1) score += 5;
            return score;
        };

        // 1. Search within current category's tests (DB + Excel catalog)
        let bestInCat: (typeof testsInCategory)[number] | null = null;
        let bestScore = 0;
        testsInCategory.forEach(t => {
            const sc = scoreMatch(t.name, t.testObj?.subCategory, t.paramCount);
            if (sc > bestScore) {
                bestScore = sc;
                bestInCat = t;
            }
        });

        if (bestInCat) {
            const matched = bestInCat as (typeof testsInCategory)[number];
            setIsAddingNewTest(false);
            if (matched.isDb && matched.testObj) {
                loadTest(matched.testObj);
                setSubCategory(newSubCat);
            } else if (matched.catalogObj) {
                handleSelectCatalogTest(matched.catalogObj);
                setSubCategory(newSubCat);
            }
            return;
        }

        // 2. Fallback: search across all DB tests & Excel catalog (e.g. Routine Packages)
        let bestAnyDb: any = null;
        let bestAnyScore = 0;
        allTests.forEach(t => {
            const pCount = Array.isArray(t.parameters) ? t.parameters.length : 0;
            const sc = scoreMatch(t.testName, t.subCategory, pCount);
            if (sc > bestAnyScore) {
                bestAnyScore = sc;
                bestAnyDb = t;
            }
        });

        if (bestAnyDb && bestAnyScore >= 40) {
            setIsAddingNewTest(false);
            setSelectedTestId(null);
            setTestName(bestAnyDb.testName || '');
            setCode(bestAnyDb.code || '');
            setSpecimen(bestAnyDb.specimen || 'BLOOD');
            if (bestAnyDb.price !== undefined) setPrice(String(bestAnyDb.price));
            if (Array.isArray(bestAnyDb.parameters) && bestAnyDb.parameters.length > 0) {
                setParameters(bestAnyDb.parameters.map((p: any, idx: number) => ({
                    sno: p.sno || idx + 1,
                    name: p.name || p.testName || '',
                    general: p.general || p.normalRange || p.range || '',
                    unit: p.unit || '',
                    male: p.male || '',
                    female: p.female || '',
                    children: p.children || '',
                    min: p.min,
                    max: p.max
                })));
            }
            return;
        }

        const allCatalogItems = Object.values(EXCEL_DIAGNOSTIC_CATALOG).flat();
        let bestCatItem: ExcelTestDefinition | null = null;
        let bestCatScore = 0;
        allCatalogItems.forEach(ct => {
            const sc = scoreMatch(ct.testName, undefined, ct.parameters.length);
            if (sc > bestCatScore) {
                bestCatScore = sc;
                bestCatItem = ct;
            }
        });
        if (bestCatItem && bestCatScore >= 40) {
            setIsAddingNewTest(false);
            handleSelectCatalogTest(bestCatItem);
            setSubCategory(newSubCat);
        }
    };

    // Confirm adding a new custom category
    const handleAddNewCategory = () => {
        const trimmed = newCategoryInput.trim();
        if (!trimmed) {
            toast.error('Please enter a category name');
            return;
        }
        if (!customCategories.includes(trimmed)) {
            setCustomCategories(prev => [...prev, trimmed]);
        }
        handleCategoryChange(trimmed);
        setIsAddingNewCategory(false);
        setNewCategoryInput('');
        toast.success(`Category "${trimmed}" added and selected`);
    };

    // Confirm adding a new custom sub-category
    const handleAddNewSubCategory = () => {
        const trimmed = newSubCategoryInput.trim();
        if (!trimmed) {
            toast.error('Please enter a sub-category name');
            return;
        }
        const exists = customSubCategories.some(
            c => c.category.toLowerCase().trim() === category.toLowerCase().trim() && c.name.toLowerCase() === trimmed.toLowerCase()
        );
        if (!exists) {
            setCustomSubCategories(prev => [...prev, { category, name: trimmed }]);
        }
        setSubCategory(trimmed);
        setIsAddingNewSubCategory(false);
        setNewSubCategoryInput('');
        toast.success(`Sub Category "${trimmed}" added for ${category}`);
    };

    // Apply template preset (CBC, RFT, LFT, etc.)
    const handleApplyPreset = (presetKey: string) => {
        const template = PRESET_TEMPLATES[presetKey];
        if (!template) return;
        setCategory(template.category);
        setSection(template.section);
        setSpecimen(template.specimen);
        if (!testName) setTestName(presetKey);
        setParameters(template.parameters.map((p, idx) => ({ ...p, sno: idx + 1 })));
        toast.success(`Loaded ${template.parameters.length} standard reference parameters for ${presetKey}`);
    };

    // Parameter rows
    const handleParamChange = (index: number, field: keyof SubTestParameter, val: string) => {
        setParameters(prev => {
            const next = [...prev];
            next[index] = { ...next[index], [field]: val };
            // If typing into the very last row's parameter name, auto-add a new empty row
            if (index === next.length - 1 && field === 'name' && val.trim().length > 0) {
                next.push({ sno: next.length + 1, name: '', general: '', unit: '', male: '', female: '' });
            }
            return next;
        });
    };

    const handleAddParamRow = () => {
        setParameters(prev => [
            ...prev,
            { sno: prev.length + 1, name: '', general: '', unit: '', male: '', female: '' }
        ]);
    };

    const handleRemoveParamRow = (index: number) => {
        setParameters(prev => {
            const next = prev.filter((_, i) => i !== index);
            if (next.length === 0) {
                return [{ sno: 1, name: '', general: '', unit: '', male: '', female: '' }];
            }
            return next.map((p, i) => ({ ...p, sno: i + 1 }));
        });
    };

    // Save Test
    const handleSave = async () => {
        const finalName = testName.trim();
        const finalCategory = category.trim();

        if (!finalName) {
            toast.error('Test Name is required');
            return;
        }
        if (!finalCategory) {
            toast.error('Category is required');
            return;
        }

        const priceVal = parseFloat(price);
        if (isNaN(priceVal) || priceVal < 0) {
            toast.error('Please enter a valid non-negative Price (₹)');
            return;
        }

        const cleanParams = parameters
            .filter(p => p.name && p.name.trim().length > 0)
            .map((p, idx) => ({
                sno: idx + 1,
                name: p.name.trim(),
                general: p.general?.trim() || '',
                unit: p.unit?.trim() || '',
                male: p.male?.trim() || '',
                female: p.female?.trim() || ''
            }));

        const payload = {
            code: code.trim() || null,
            testName: finalName,
            category: finalCategory,
            subCategory: subCategory.trim() || null,
            section: section.trim() || 'LABORATORY',
            specimen: specimen.trim() || 'BLOOD',
            price: priceVal,
            parameters: cleanParams
        };

        const existingDbMatch = allTests.find(
            t => t.category?.toLowerCase() === finalCategory.toLowerCase() &&
                 t.testName.toLowerCase() === finalName.toLowerCase()
        );
        const effectiveId = selectedTestId || existingDbMatch?.id;

        setSaving(true);
        const toastId = toast.loading(effectiveId ? 'Updating test...' : 'Saving new test...');

        try {
            const url = effectiveId ? `/api/admin/diagnostics/${effectiveId}` : '/api/admin/diagnostics';
            const method = effectiveId ? 'PATCH' : 'POST';

            const res = await fetch(url, {
                method,
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(payload)
            });

            const result = await res.json();
            if (result.success) {
                toast.success(
                    effectiveId
                        ? `✓ Updated "${finalName}" (Price: ₹${priceVal}, ${cleanParams.length} parameters)`
                        : `✓ Created "${finalName}" successfully`,
                    { id: toastId }
                );
                await fetchExistingTests();
                onSaved?.();
                onClose?.();
            } else {
                toast.error(result.error || 'Failed to save diagnostic test', { id: toastId });
            }
        } catch (e) {
            console.error('Error saving diagnostic test:', e);
            toast.error('Error saving diagnostic test', { id: toastId });
        } finally {
            setSaving(false);
        }
    };

    // Delete Test
    const handleDelete = async () => {
        if (!selectedTestId) return;
        if (!confirm(`Are you sure you want to permanently delete "${testName}"?`)) return;

        setSaving(true);
        const toastId = toast.loading('Deleting diagnostic test...');
        try {
            const res = await fetch(`/api/admin/diagnostics/${selectedTestId}`, { method: 'DELETE' });
            const result = await res.json();
            if (result.success) {
                toast.success(`Deleted "${testName}"`, { id: toastId });
                await fetchExistingTests();
                onSaved?.();
                onClose?.();
            } else {
                toast.error(result.error || 'Failed to delete test', { id: toastId });
            }
        } catch (e) {
            toast.error('Error deleting test', { id: toastId });
        } finally {
            setSaving(false);
        }
    };

    if (!isOpen && !embedded) return null;

    const modalBody = (
        <div className="bg-white rounded-lg w-full max-w-4xl shadow-2xl flex flex-col border border-slate-300 overflow-hidden font-sans text-slate-900 animate-in fade-in zoom-in-95 duration-150">
            {/* ── Top Header Banner (Standard Light Theme) ── */}
            <div className="bg-[#f8fafc] px-5 py-3.5 flex items-center justify-between border-b border-slate-200">
                <div className="flex items-center gap-2.5">
                    <FlaskConical size={18} className="text-teal-700 shrink-0" />
                    <div>
                        <h3 className="font-bold text-sm text-slate-900 flex items-center gap-2">
                            <span>{selectedTestId ? 'Edit Diagnostic Test & Normal Ranges' : 'Add New Diagnostic Test'}</span>
                            {selectedTestId && (
                                <span className="text-[10px] bg-teal-50 text-teal-800 border border-teal-200 px-2 py-0.5 rounded font-mono font-bold">
                                    ID: {selectedTestId.slice(0, 8)}
                                </span>
                            )}
                        </h3>
                        <p className="text-[11px] text-slate-500">
                            Configure test pricing, category, and biological reference intervals for patient lab reports.
                        </p>
                    </div>
                </div>
                {onClose && (
                    <button
                        type="button"
                        onClick={onClose}
                        className="p-1 text-slate-400 hover:text-slate-700 rounded transition cursor-pointer"
                        title="Close"
                    >
                        <X size={16} />
                    </button>
                )}
            </div>

            {/* ── Main Form Body ── */}
            <div className="p-5 space-y-5 overflow-y-auto max-h-[calc(90dvh-120px)]">
                {/* ── Card 1: Test & Pricing Information ── */}
                <div className="bg-slate-50/70 rounded-lg p-4 border border-slate-200 space-y-4">
                    <div className="flex items-center justify-between border-b border-slate-200 pb-2">
                        <h4 className="text-xs font-bold text-slate-800 uppercase tracking-wide flex items-center gap-1.5">
                            <Layers size={14} className="text-teal-700" />
                            <span>1. Test & Pricing Details</span>
                        </h4>
                        <span className="text-[11px] text-slate-500 font-medium">
                            Fields marked with <b className="text-rose-600">*</b> are required
                        </span>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-12 gap-3.5">
                        {/* Row 1: Category -> Sub Category -> Department (Matches PDF Hierarchy) */}
                        <div className="sm:col-span-4">
                            <div className="flex items-center justify-between mb-1">
                                <label className="text-xs font-bold text-slate-700 block">
                                    Category <span className="text-rose-600">*</span>
                                </label>
                                {!isAddingNewCategory ? (
                                    <button
                                        type="button"
                                        onClick={() => setIsAddingNewCategory(true)}
                                        className="text-[11px] font-bold text-teal-700 hover:text-teal-900 flex items-center gap-0.5 cursor-pointer"
                                    >
                                        <Plus size={11} /> New Category
                                    </button>
                                ) : (
                                    <button
                                        type="button"
                                        onClick={() => {
                                            setIsAddingNewCategory(false);
                                            setNewCategoryInput('');
                                        }}
                                        className="text-[11px] font-bold text-slate-500 hover:text-slate-700 cursor-pointer"
                                    >
                                        Cancel
                                    </button>
                                )}
                            </div>

                            {isAddingNewCategory ? (
                                <div className="flex items-center gap-1.5">
                                    <input
                                        type="text"
                                        placeholder="Type new category..."
                                        value={newCategoryInput}
                                        onChange={(e) => setNewCategoryInput(e.target.value)}
                                        onKeyDown={(e) => {
                                            if (e.key === 'Enter') {
                                                e.preventDefault();
                                                handleAddNewCategory();
                                            }
                                        }}
                                        className="w-full px-3 py-2 bg-white border border-teal-500 rounded text-xs font-bold text-slate-900 outline-none focus:ring-2 focus:ring-teal-500/30"
                                        autoFocus
                                    />
                                    <button
                                        type="button"
                                        onClick={handleAddNewCategory}
                                        className="px-3 py-2 bg-teal-700 hover:bg-teal-800 text-white rounded text-xs font-bold shrink-0 cursor-pointer"
                                    >
                                        Add
                                    </button>
                                </div>
                            ) : (
                                <select
                                    value={category}
                                    onChange={(e) => handleCategoryChange(e.target.value)}
                                    className="w-full px-3 py-2 bg-white border border-slate-300 rounded text-xs font-bold text-slate-800 outline-none focus:border-teal-600 shadow-2xs cursor-pointer"
                                >
                                    {categoryOptions.map(cat => (
                                        <option key={cat} value={cat}>{cat}</option>
                                    ))}
                                </select>
                            )}
                        </div>

                        {/* Sub Category Selector (Optional) */}
                        <div className="sm:col-span-5">
                            <div className="flex items-center justify-between mb-1">
                                <label className="text-xs font-bold text-slate-700 block">
                                    Sub Category <span className="text-[10px] text-slate-400 font-normal">(Optional)</span>
                                </label>
                                {!isAddingNewSubCategory ? (
                                    <button
                                        type="button"
                                        onClick={() => setIsAddingNewSubCategory(true)}
                                        className="text-[11px] font-bold text-teal-700 hover:text-teal-900 flex items-center gap-0.5 cursor-pointer"
                                    >
                                        <Plus size={11} /> New Sub Category
                                    </button>
                                ) : (
                                    <button
                                        type="button"
                                        onClick={() => {
                                            setIsAddingNewSubCategory(false);
                                            setNewSubCategoryInput('');
                                        }}
                                        className="text-[11px] font-bold text-slate-500 hover:text-slate-700 cursor-pointer"
                                    >
                                        Cancel
                                    </button>
                                )}
                            </div>

                            {isAddingNewSubCategory ? (
                                <div className="flex items-center gap-1.5">
                                    <input
                                        type="text"
                                        placeholder="e.g. Renal Function Test..."
                                        value={newSubCategoryInput}
                                        onChange={(e) => setNewSubCategoryInput(e.target.value)}
                                        onKeyDown={(e) => {
                                            if (e.key === 'Enter') {
                                                e.preventDefault();
                                                handleAddNewSubCategory();
                                            }
                                        }}
                                        className="w-full px-3 py-2 bg-white border border-teal-500 rounded text-xs font-bold text-slate-900 outline-none focus:ring-2 focus:ring-teal-500/30"
                                        autoFocus
                                    />
                                    <button
                                        type="button"
                                        onClick={handleAddNewSubCategory}
                                        className="px-3 py-2 bg-teal-700 hover:bg-teal-800 text-white rounded text-xs font-bold shrink-0 cursor-pointer"
                                    >
                                        Add
                                    </button>
                                </div>
                            ) : (
                                <select
                                    value={subCategory}
                                    onChange={(e) => handleSubCategoryChange(e.target.value)}
                                    className="w-full px-3 py-2 bg-white border border-slate-300 rounded text-xs font-bold text-slate-800 outline-none focus:border-teal-600 shadow-2xs cursor-pointer"
                                >
                                    <option value="">-- None (No Sub Category) --</option>
                                    {subCategoryOptions.map(sub => (
                                        <option key={sub} value={sub}>{sub}</option>
                                    ))}
                                </select>
                            )}
                        </div>

                        {/* Department / Section (Auto-aligned with Category) */}
                        <div className="sm:col-span-3">
                            <label className="text-xs font-bold text-slate-700 block mb-1">
                                Department
                            </label>
                            <select
                                value={section}
                                onChange={(e) => setSection(e.target.value)}
                                className="w-full px-3 py-2 bg-white border border-slate-300 rounded text-xs font-bold text-slate-800 outline-none focus:border-teal-600 shadow-2xs cursor-pointer"
                            >
                                <option value="LABORATORY">LABORATORY</option>
                                <option value="RADIOLOGY">RADIOLOGY</option>
                                <option value="IMAGING">IMAGING</option>
                            </select>
                        </div>

                        {/* Row 2: Test Name -> Sample / Specimen -> Price -> Test Code */}
                        <div className="sm:col-span-5">
                            <div className="flex items-center justify-between mb-1">
                                <label className="text-xs font-bold text-slate-700 block">
                                    Test Name <span className="text-rose-600">*</span>
                                </label>
                                {!isAddingNewTest ? (
                                    <button
                                        type="button"
                                        onClick={() => {
                                            setIsAddingNewTest(true);
                                            setSelectedTestId(null);
                                            setTestName('');
                                            setCode('');
                                            setPrice('0.00');
                                            setParameters([{ sno: 1, name: '', general: '', unit: '', male: '', female: '' }]);
                                        }}
                                        className="text-[11px] font-bold text-teal-700 hover:text-teal-900 flex items-center gap-0.5 cursor-pointer"
                                    >
                                        <Plus size={11} /> Create New Test
                                    </button>
                                ) : (
                                    testsInCategory.length > 0 && (
                                        <button
                                            type="button"
                                            onClick={() => setIsAddingNewTest(false)}
                                            className="text-[11px] font-bold text-slate-500 hover:text-slate-700 cursor-pointer"
                                        >
                                            Choose from list ({testsInCategory.length})
                                        </button>
                                    )
                                )}
                            </div>

                            {!isAddingNewTest && testsInCategory.length > 0 ? (
                                <select
                                    value={selectedTestId ? selectedTestId : (testsInCategory.find(t => t.name.toLowerCase() === testName.toLowerCase())?.id || testName)}
                                    onChange={(e) => {
                                        const val = e.target.value;
                                        if (!val) {
                                            setTestName('');
                                            return;
                                        }
                                        if (val === '__NEW__') {
                                            setIsAddingNewTest(true);
                                            setSelectedTestId(null);
                                            setTestName('');
                                            setCode('');
                                            setPrice('0.00');
                                            setParameters([{ sno: 1, name: '', general: '', unit: '', male: '', female: '' }]);
                                            return;
                                        }
                                        const found = testsInCategory.find(t => (t.id && t.id === val) || t.name === val);
                                        if (found) {
                                            if (found.isDb && found.testObj) {
                                                loadTest(found.testObj);
                                            } else if (found.catalogObj) {
                                                handleSelectCatalogTest(found.catalogObj);
                                            }
                                        }
                                    }}
                                    className="w-full px-3 py-2 bg-white border border-slate-300 rounded text-xs font-bold text-slate-800 outline-none focus:border-teal-600 shadow-2xs cursor-pointer"
                                >
                                    <option value="">-- Choose Existing Test in {category} ({testsInCategory.length}) --</option>
                                    {testsInCategory.map(t => (
                                        <option key={t.id || t.name} value={t.id || t.name}>
                                            {t.name} {t.paramCount > 0 ? `(${t.paramCount} params)` : ''}
                                        </option>
                                    ))}
                                    <option value="__NEW__">+ Type / Create New Test...</option>
                                </select>
                            ) : (
                                <div className="relative">
                                    <input
                                        type="text"
                                        list="category-catalog-tests"
                                        required
                                        placeholder="Type test name (e.g. Renal Function Test)..."
                                        value={testName}
                                        onChange={(e) => setTestName(e.target.value)}
                                        className="w-full px-3 py-2 bg-white border border-slate-300 rounded text-xs font-bold text-slate-900 outline-none focus:border-teal-600 shadow-2xs"
                                        autoFocus
                                    />
                                    <datalist id="category-catalog-tests">
                                        {testsInCategory.map(t => (
                                            <option key={t.id || t.name} value={t.name}>
                                                {t.paramCount > 0 ? `${t.paramCount} parameters` : 'Single Test'}
                                            </option>
                                        ))}
                                    </datalist>
                                </div>
                            )}
                        </div>

                        {/* Sample / Specimen */}
                        <div className="sm:col-span-3">
                            <label className="text-xs font-bold text-slate-700 block mb-1">
                                Sample / Specimen
                            </label>
                            <select
                                value={specimen}
                                onChange={(e) => setSpecimen(e.target.value)}
                                className="w-full px-3 py-2 bg-white border border-slate-300 rounded text-xs font-bold text-slate-800 outline-none focus:border-teal-600 shadow-2xs cursor-pointer"
                            >
                                {SPECIMENS.map(sp => (
                                    <option key={sp} value={sp}>{sp}</option>
                                ))}
                            </select>
                        </div>

                        {/* Price */}
                        <div className="sm:col-span-2">
                            <label className="text-xs font-bold text-slate-700 block mb-1">
                                Price (₹) <span className="text-rose-600">*</span>
                            </label>
                            <div className="relative">
                                <span className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 font-bold text-xs">₹</span>
                                <input
                                    type="number"
                                    step="10"
                                    min="0"
                                    required
                                    placeholder="0.00"
                                    value={price}
                                    onChange={(e) => setPrice(e.target.value)}
                                    className="w-full pl-7 pr-2 py-2 bg-white border border-slate-300 rounded text-xs font-bold text-slate-900 outline-none focus:border-teal-600 font-mono shadow-2xs"
                                />
                            </div>
                        </div>

                        {/* Test Code (Optional) */}
                        <div className="sm:col-span-2">
                            <label className="text-xs font-bold text-slate-700 block mb-1">
                                Code <span className="text-[10px] text-slate-400 font-normal">(Opt)</span>
                            </label>
                            <input
                                type="text"
                                placeholder="e.g. RFT"
                                value={code}
                                onChange={(e) => setCode(e.target.value)}
                                className="w-full px-2.5 py-2 bg-white border border-slate-300 rounded text-xs font-bold text-slate-900 outline-none focus:border-teal-600 font-mono shadow-2xs"
                            />
                        </div>
                    </div>
                </div>

                {/* ── Card 2: Laboratory Report Parameters & Reference Ranges ── */}
                <div className="bg-white rounded-lg border border-slate-200 overflow-hidden shadow-2xs">
                    <div className="bg-slate-100 px-4 py-2.5 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
                        <div>
                            <h4 className="text-xs font-bold text-slate-800 uppercase tracking-wide flex items-center gap-1.5">
                                <Activity size={14} className="text-teal-700" />
                                <span>2. Report Parameters & Biological Normal Reference Ranges</span>
                            </h4>
                            <p className="text-[11px] text-slate-500">
                                Configure sub-tests printed on patient lab reports (e.g. Haemoglobin, WBC for CBC).
                            </p>
                        </div>

                        <div className="flex items-center gap-2">
                            <button
                                type="button"
                                onClick={handleAddParamRow}
                                className="px-3 py-1.5 bg-teal-700 hover:bg-teal-800 text-white rounded text-xs font-bold flex items-center gap-1.5 shadow-2xs cursor-pointer transition"
                            >
                                <Plus size={13} />
                                <span>Add Parameter</span>
                            </button>
                        </div>
                    </div>

                    {/* Spreadsheet Table */}
                    <div className="overflow-x-auto max-h-72">
                        <table className="w-full text-left border-collapse text-xs">
                            <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 font-bold text-[11px] uppercase tracking-wider sticky top-0 z-10">
                                <tr>
                                    <th className="py-2 px-2.5 w-10 text-center border-r border-slate-200 bg-slate-100/70">#</th>
                                    <th className="py-2 px-3 min-w-[200px] border-r border-slate-200">Parameter Name *</th>
                                    <th className="py-2 px-3 min-w-[150px] border-r border-slate-200">General Normal Range *</th>
                                    <th className="py-2 px-2.5 min-w-[100px] border-r border-slate-200">Unit</th>
                                    <th className="py-2 px-2.5 min-w-[110px] border-r border-slate-200 text-slate-500 font-medium">Male (Optional)</th>
                                    <th className="py-2 px-2.5 min-w-[110px] border-r border-slate-200 text-slate-500 font-medium">Female (Optional)</th>
                                    <th className="py-2 px-2 w-10 text-center">Action</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-200 bg-white">
                                {parameters.length === 0 ? (
                                    <tr>
                                        <td colSpan={7} className="py-8 text-center bg-slate-50 text-slate-500">
                                            <p className="font-bold text-xs text-slate-700">No report parameters added</p>
                                            <p className="text-[11px] text-slate-400 mt-0.5">
                                                Click <strong>"+ Add Parameter"</strong> above to configure sub-test report parameters.
                                            </p>
                                        </td>
                                    </tr>
                                ) : (
                                    parameters.map((param, idx) => (
                                        <tr key={idx} className="hover:bg-teal-50/40 transition-colors">
                                            <td className="py-1 px-1.5 text-center font-bold font-mono text-slate-500 border-r border-slate-200 bg-slate-50">
                                                {idx + 1}
                                            </td>
                                            <td className="py-1 px-2 border-r border-slate-200">
                                                <input
                                                    type="text"
                                                    value={param.name}
                                                    onChange={(e) => handleParamChange(idx, 'name', e.target.value)}
                                                    placeholder="e.g. Haemoglobin, Total WBC..."
                                                    className="w-full px-2 py-1 bg-white border border-slate-300 rounded font-bold text-xs text-slate-900 focus:border-teal-600 outline-none"
                                                />
                                            </td>
                                            <td className="py-1 px-2 border-r border-slate-200">
                                                <input
                                                    type="text"
                                                    value={param.general}
                                                    onChange={(e) => handleParamChange(idx, 'general', e.target.value)}
                                                    placeholder="e.g. 11 - 16 / 4000 - 10000"
                                                    className="w-full px-2 py-1 bg-white border border-slate-300 rounded font-semibold text-xs text-slate-800 focus:border-teal-600 outline-none"
                                                />
                                            </td>
                                            <td className="py-1 px-1.5 border-r border-slate-200">
                                                <input
                                                    type="text"
                                                    value={param.unit}
                                                    onChange={(e) => handleParamChange(idx, 'unit', e.target.value)}
                                                    placeholder="e.g. g/dl, %"
                                                    className="w-full px-1.5 py-1 bg-white border border-slate-300 rounded text-xs font-mono text-center text-slate-700 focus:border-teal-600 outline-none"
                                                />
                                            </td>
                                            <td className="py-1 px-1.5 border-r border-slate-200">
                                                <input
                                                    type="text"
                                                    value={param.male || ''}
                                                    onChange={(e) => handleParamChange(idx, 'male', e.target.value)}
                                                    placeholder="e.g. 13 - 17"
                                                    className="w-full px-1.5 py-1 bg-white border border-slate-200 rounded text-xs text-center text-slate-600 focus:border-teal-600 outline-none"
                                                />
                                            </td>
                                            <td className="py-1 px-1.5 border-r border-slate-200">
                                                <input
                                                    type="text"
                                                    value={param.female || ''}
                                                    onChange={(e) => handleParamChange(idx, 'female', e.target.value)}
                                                    placeholder="e.g. 12 - 15"
                                                    className="w-full px-1.5 py-1 bg-white border border-slate-200 rounded text-xs text-center text-slate-600 focus:border-teal-600 outline-none"
                                                />
                                            </td>
                                            <td className="py-1 px-1 text-center">
                                                <button
                                                    type="button"
                                                    onClick={() => handleRemoveParamRow(idx)}
                                                    className="w-6 h-6 inline-flex items-center justify-center text-slate-400 hover:text-rose-700 hover:bg-rose-50 rounded transition cursor-pointer"
                                                    title="Delete row"
                                                >
                                                    <Trash2 size={13} />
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

            {/* ── Bottom Action Footer ── */}
            <div className="bg-slate-50 px-5 py-3 border-t border-slate-200 flex items-center justify-between gap-3">
                <div className="text-xs text-slate-500 font-medium">
                    Total Parameters: <strong className="text-slate-800">{parameters.filter(p => p.name.trim()).length}</strong>
                </div>

                <div className="flex items-center gap-2">
                    {selectedTestId && (
                        <button
                            type="button"
                            onClick={handleDelete}
                            disabled={saving}
                            className="px-4 py-2 bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-300 rounded-lg text-xs font-bold transition flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                        >
                            <Trash2 size={13} />
                            <span>Delete Test</span>
                        </button>
                    )}
                    {onClose && (
                        <button
                            type="button"
                            onClick={onClose}
                            className="px-4 py-2 bg-white hover:bg-slate-100 text-slate-700 border border-slate-300 rounded-lg text-xs font-bold transition cursor-pointer"
                        >
                            Cancel
                        </button>
                    )}
                    <button
                        type="button"
                        onClick={handleSave}
                        disabled={saving}
                        className="px-5 py-2 bg-teal-700 hover:bg-teal-800 text-white rounded text-xs font-bold shadow-xs transition flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                    >
                        <Save size={14} />
                        <span>{saving ? 'Saving...' : (selectedTestId ? 'Save Changes' : 'Create Diagnostic Test')}</span>
                    </button>
                </div>
            </div>
        </div>
    );

    if (embedded) {
        return modalBody;
    }

    return (
        <div
            className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs z-[120] flex items-center justify-center p-3 sm:p-6 overflow-y-auto"
            onClick={onClose}
        >
            <div onClick={(e) => e.stopPropagation()} className="w-full max-w-4xl">
                {modalBody}
            </div>
        </div>
    );
}
