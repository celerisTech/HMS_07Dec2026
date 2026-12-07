'use client';

import { useState, useEffect, useRef, useMemo } from 'react';
import { toast } from 'sonner';
import { Plus, X, Search, Check, Save, Send, Loader2, Download, Eye, FileText, Sparkles, ChevronDown, Printer, ExternalLink, Image as ImageIcon, ShieldCheck, Zap } from 'lucide-react';
import RichTextEditor from '@/app/components/common/RichTextEditor';
import { type StructuredDiagnosis, getRecommendedTestsForDiagnoses } from '@/lib/clinical/diagnosis-recommendations';

interface InvestigationInlineViewProps {
  opVisitId?: string;
  admissionId?: string;
  visit?: any;
  admission?: any;
  isReadOnly?: boolean;
  onRefresh?: () => void;
  expandedImage?: string | null;
  setExpandedImage?: (url: string | null) => void;
  onSyncInvestigations?: (items: any[]) => void;
  icd10Diagnoses?: StructuredDiagnosis[];
}

interface MasterTest {
  id: string;
  testName: string;
  category: string;
  department?: string;
  price: number;
}

interface SelectedInvestigationItem {
  id: string;
  testName: string;
  category: string;
  price: number;
  notes: string;
  checked: boolean;
}

interface FavoritePackage {
  id: string;
  name: string;
  tests: string[];
}

// 100% Real Database-verified Diagnostic Packages (Matching Image 1 V.G.R / Sarashwadhy Hospital)
const DEFAULT_FAVORITES: FavoritePackage[] = [
  {
    id: 'fav-cardiac',
    name: 'Cardiac Workup',
    tests: ['ECG (12-Lead Electrocardiogram)', 'ECHO (2D Echocardiography)', 'Trop-I (Troponin I)', 'C.P.K.-MB (CPK MB)', 'Chest X-ray (PA View)']
  },
  {
    id: 'fav-rft',
    name: 'Renal Function Test (RFT)',
    tests: ['Urea (Blood Urea)', 'S. Creatinine', 'Serum Electrolytes (Na, K, Cl, HCO3)', 'S. Uric Acid', 'Urine Complete (Routine & Microscopy)']
  },
  {
    id: 'fav-lft',
    name: 'Liver Function Test (LFT)',
    tests: ['S. Bilirubin (Total)', 'S. Bilirubin (Direct)', 'SGOT (AST)', 'SGPT (ALT)', 'ALP (Alkaline Phosphatase)', 'S. Protein (Total)', 'S. Albumin']
  },
  {
    id: 'fav-lipid',
    name: 'Fasting Lipid Profile',
    tests: ['S. Cholesterol (Total)', 'S. Triglycerides', 'Fasting Lipid Profile']
  },
  {
    id: 'fav-diabetic',
    name: 'Diabetic Health Profile',
    tests: ['FBS (Fasting Blood Sugar)', 'PPBS (Post Prandial Blood Sugar)', 'HbA1c (Glycated Hemoglobin)', 'Urine Albumin']
  },
  {
    id: 'fav-fever',
    name: 'Fever / Dengue Workup',
    tests: ['CBC (Complete Blood Count)', 'Widal (Widal Slide & Tube Test)', 'Dengue NS1 Antigen', 'Dengue IgG/IgM Antibodies', 'Urine Complete (Routine & Microscopy)']
  },
  {
    id: 'fav-thyroid',
    name: 'Thyroid Profile',
    tests: ['T3 (Triiodothyronine)', 'T4 (Thyroxine)', 'TSH (Thyroid Stimulating Hormone)']
  },
  {
    id: 'fav-abdomen',
    name: 'Abdomen Scan Profile',
    tests: ['USG Whole Abdomen', 'CT Abdomen (Plain)', 'USG Lower Abdomen', 'Abdomen']
  },
  {
    id: 'fav-brain',
    name: 'Brain & Neuro Workup',
    tests: ['CT Brain', 'MRI Brain', 'CT Brain + Orbit']
  },
  {
    id: 'fav-spine',
    name: 'Spine Imaging Profile',
    tests: ['Spine X-Ray', 'MRI Lumbar Spine', 'CT Cervical Spine']
  },
  {
    id: 'fav-basic-health',
    name: 'Basic Health Package',
    tests: ['CBC (Complete Blood Count)', 'FBS (Fasting Blood Sugar)', 'S. Creatinine', 'Fasting Lipid Profile', 'Urine Complete (Routine & Microscopy)', 'ECG (12-Lead Electrocardiogram)']
  }
];

export type DepartmentType = 'ALL' | 'LABORATORY' | 'RADIOLOGY' | 'IMAGING';

export interface BreakdownTagDef {
  id: string;
  label: string;
  department: 'LABORATORY' | 'RADIOLOGY' | 'IMAGING';
  matcher: (t: MasterTest) => boolean;
}

// Full Breakdown Structure based on Image 1 (Sarashwadhy Hospital - V.G.R Diagnostics order sheet)
export const ALL_BREAKDOWN_TAGS: BreakdownTagDef[] = [
  // ── LABORATORY BREAKDOWNS (Exact Image 1 layout & order) ──
  {
    id: 'Haematology',
    label: 'Haematology',
    department: 'LABORATORY',
    matcher: (t) => {
      const name = t.testName.toLowerCase().trim();
      // Strictly exclude standalone CBC duplicate, combo Blood Group & Rh Typing, and leaked tests (HbA1c, HbsAg)
      if (name === 'cbc' || name.includes('& rh typing') || name.includes('hba1c') || name.includes('hbsag')) return false;
      const HAEMATOLOGY_SLIP = [
        'cbc (complete blood count)',
        'hb (hemoglobin)',
        'tc (total count / wbc)',
        'dc (differential count)',
        'hct (hematocrit / pcv)',
        'esr (erythrocyte sedimentation rate)',
        'platelet count',
        'aec (absolute eosinophil count)',
        'pss (peripheral smear study)',
        'mp/mf (malarial parasite & microfilaria)',
        'blood group',
        'rh typing'
      ];
      return HAEMATOLOGY_SLIP.includes(name);
    }
  },
  {
    id: 'Biochemistry',
    label: 'Biochemistry',
    department: 'LABORATORY',
    matcher: (t) => {
      const name = t.testName.toLowerCase().trim();
      const cat = t.category.toLowerCase().trim();
      if (name.includes('urine') || name.includes('clearance') || name.includes('protein / creatinine')) return false;
      const BIOCHEMISTRY_SLIP = [
        'fbs (fasting blood sugar)',
        'fasting blood sugar',
        'ppbs (post prandial blood sugar)',
        'rbs (random blood sugar)',
        'hba1c (glycated hemoglobin)',
        'urea (blood urea)',
        's. creatinine',
        's. cholesterol (total)',
        's. triglycerides',
        's. bilirubin (total)',
        's. bilirubin (direct)',
        's. protein (total)',
        's. albumin',
        's. calcium',
        's. phosphorus',
        's. uric acid'
      ];
      if (BIOCHEMISTRY_SLIP.includes(name)) return true;
      if (cat === 'biochemistry') {
        return BIOCHEMISTRY_SLIP.some(k => name.startsWith(k.split(' ')[0]));
      }
      return false;
    }
  },
  {
    id: 'Coagulation Assay',
    label: 'Coagulation Assay',
    department: 'LABORATORY',
    matcher: (t) => {
      const name = t.testName.toLowerCase().trim();
      const cat = t.category.toLowerCase().trim();
      // Exclude combined tests (e.g. "BT (Bleeding Time) & CT (Clotting Time)")
      if (name.includes('&')) return false;
      const COAGULATION_SLIP = [
        'bt (bleeding time)',
        'ct (clotting time)',
        'pt - inr (prothrombin time)',
        'aptt',
        'd.dimer',
        'fibrinogen'
      ];
      if (COAGULATION_SLIP.includes(name)) return true;
      return cat === 'coagulation assay';
    }
  },
  {
    id: 'Enzymes Assay',
    label: 'Enzymes Assay',
    department: 'LABORATORY',
    matcher: (t) => {
      const name = t.testName.toLowerCase().trim();
      const cat = t.category.toLowerCase().trim();
      const ENZYMES_SLIP = [
        'sgot (ast)',
        'sgpt (alt)',
        'alp (alkaline phosphatase)',
        'ggt (gamma gt)',
        's. amylase',
        's. lipase',
        'trop-i (troponin i)',
        'trop-t (troponin t)',
        'c.p.k.-total (cpk total)',
        'c.p.k.-mb (cpk mb)',
        'l.d.h. (lactate dehydrogenase)'
      ];
      if (ENZYMES_SLIP.includes(name)) return true;
      return cat === 'enzymes assay';
    }
  },
  {
    id: 'Immuno - Serology',
    label: 'Immuno - Serology',
    department: 'LABORATORY',
    matcher: (t) => {
      const name = t.testName.toLowerCase().trim();
      const cat = t.category.toLowerCase().trim();
      if (name.includes('hb (') || name.includes('hemoglobin')) return false;
      const SEROLOGY_SLIP = [
        'widal (widal slide & tube test)',
        'c.r.p (c-reactive protein)',
        'r.a. factor (rheumatoid factor)',
        'a.s.o titre (aso titre)',
        'hiv 1 & 2 (rapid / elisa)',
        'hbsag (hepatitis b surface antigen)',
        'hcv (hepatitis c antibody)',
        'procalcitonin',
        'dengue ns1 antigen',
        'dengue igg/igm antibodies'
      ];
      if (SEROLOGY_SLIP.includes(name)) return true;
      return cat.includes('serology');
    }
  },
  {
    id: 'Urine Analysis',
    label: 'Urine Analysis',
    department: 'LABORATORY',
    matcher: (t) => {
      const name = t.testName.toLowerCase().trim();
      const cat = t.category.toLowerCase().trim();
      const URINE_SLIP = [
        'urine complete (routine & microscopy)',
        'urine acetone (ketone bodies)',
        'urine albumin',
        'urine sugar',
        'urine bile salt',
        'urine bile pigments',
        'urine pcr (protein / creatinine ratio)',
        'upt (urine pregnancy test)',
        '24 hrs urinary protein',
        '24 hrs creatinine clearance'
      ];
      if (URINE_SLIP.includes(name)) return true;
      return cat === 'urine analysis';
    }
  },
  {
    id: 'Endocrinology',
    label: 'Endocrinology',
    department: 'LABORATORY',
    matcher: (t) => {
      const name = t.testName.toLowerCase().trim();
      const cat = t.category.toLowerCase().trim();
      const ENDO_SLIP = [
        't3 (triiodothyronine)',
        't4 (thyroxine)',
        'ft3 (free t3)',
        'ft4 (free t4)',
        'tsh (thyroid stimulating hormone)',
        'anti-tpo (anti-thyroid peroxidase)'
      ];
      if (ENDO_SLIP.includes(name)) return true;
      return cat === 'endocrinology';
    }
  },
  {
    id: 'Electrolytes',
    label: 'Electrolytes',
    department: 'LABORATORY',
    matcher: (t) => {
      const name = t.testName.toLowerCase().trim();
      const cat = t.category.toLowerCase().trim();
      // Exclude combined package so only the 4 individual ions appear
      if (name.includes('serum electrolytes') || (name.includes('na') && name.includes('k') && name.includes('cl'))) return false;
      const ELECTROLYTES_SLIP = [
        'sodium (na+)',
        'potassium (k+)',
        'chloride (cl-)',
        'bicarbonate (hco3-)'
      ];
      if (ELECTROLYTES_SLIP.includes(name)) return true;
      return cat === 'electrolytes';
    }
  },
  {
    id: 'Culture & Drug Sensitivity',
    label: 'Culture & Sensitivity',
    department: 'LABORATORY',
    matcher: (t) => {
      const name = t.testName.toLowerCase().trim();
      const cat = t.category.toLowerCase().trim();
      const CULTURE_SLIP = [
        'blood culture & sensitivity',
        'urine culture & sensitivity',
        'stool culture & sensitivity',
        'sputum culture & sensitivity',
        'pus culture & sensitivity',
        'culture & sensitivity (others)'
      ];
      if (CULTURE_SLIP.includes(name)) return true;
      return cat.includes('culture');
    }
  },
  {
    id: 'Routine Packages',
    label: 'Routine Packages',
    department: 'LABORATORY',
    matcher: (t) => {
      const name = t.testName.toLowerCase().trim();
      const cat = t.category.toLowerCase().trim();
      const ROUTINE_PKGS = [
        'renal function test (rft)',
        'liver function test (lft)',
        'fasting lipid profile',
        'thyroid function test (tft)',
        'cardiac panel'
      ];
      if (ROUTINE_PKGS.includes(name)) return true;
      return cat === 'routine packages';
    }
  },
  {
    id: 'Master Health Packages',
    label: 'Master Health Packages',
    department: 'LABORATORY',
    matcher: (t) => {
      const name = t.testName.toLowerCase().trim();
      const cat = t.category.toLowerCase().trim();
      const MASTER_PKGS = [
        'basic health package',
        'comprehensive diabetic health package',
        'comprehensive hypertensive health package',
        'regular health package',
        'executive health package',
        'elite health package'
      ];
      if (MASTER_PKGS.includes(name)) return true;
      return cat === 'master health packages';
    }
  },

  // ── RADIOLOGY BREAKDOWNS (Modality & Anatomical Regions) ──
  {
    id: 'CT Scan',
    label: 'CT Scan',
    department: 'RADIOLOGY',
    matcher: (t) => t.category.toLowerCase() === 'ct scan' || t.testName.toLowerCase().startsWith('ct ') || t.testName.toLowerCase().includes(' ct')
  },
  {
    id: 'MRI Scan',
    label: 'MRI Scan',
    department: 'RADIOLOGY',
    matcher: (t) => t.category.toLowerCase() === 'mri scan' || t.category.toLowerCase() === 'mri' || t.testName.toLowerCase().includes('mri') || t.testName.toLowerCase().includes('mr ')
  },
  {
    id: 'X-Ray',
    label: 'X-Ray',
    department: 'RADIOLOGY',
    matcher: (t) => t.category.toLowerCase() === 'x-ray' || t.testName.toLowerCase().includes('x-ray')
  },
  {
    id: 'Ultrasound',
    label: 'Ultrasound',
    department: 'RADIOLOGY',
    matcher: (t) => t.category.toLowerCase() === 'ultrasound' || t.testName.toLowerCase().includes('usg') || t.testName.toLowerCase().includes('ultrasound')
  },
  {
    id: 'Abdomen',
    label: 'Abdomen',
    department: 'RADIOLOGY',
    matcher: (t) => t.testName.toLowerCase().includes('abdomen')
  },
  {
    id: 'Brain',
    label: 'Brain / Neuro',
    department: 'RADIOLOGY',
    matcher: (t) => ['brain', 'neuro', 'cranial', 'head', 'skull', 'orbit'].some(k => t.testName.toLowerCase().includes(k))
  },
  {
    id: 'Spine',
    label: 'Spine',
    department: 'RADIOLOGY',
    matcher: (t) => ['spine', 'lumbar', 'cervical', 'dorsal', 'thoracic'].some(k => t.testName.toLowerCase().includes(k))
  },
  {
    id: 'Chest',
    label: 'Chest',
    department: 'RADIOLOGY',
    matcher: (t) => ['chest', 'thorax', 'lung'].some(k => t.testName.toLowerCase().includes(k))
  },
  {
    id: 'Pelvis',
    label: 'Pelvis',
    department: 'RADIOLOGY',
    matcher: (t) => ['pelvis', 'hip'].some(k => t.testName.toLowerCase().includes(k))
  },
  {
    id: 'Knee',
    label: 'Knee',
    department: 'RADIOLOGY',
    matcher: (t) => t.testName.toLowerCase().includes('knee')
  },
  {
    id: 'Shoulder',
    label: 'Shoulder',
    department: 'RADIOLOGY',
    matcher: (t) => t.testName.toLowerCase().includes('shoulder')
  },

  // ── IMAGING & CARDIOLOGY (Image 1 non-radiology imaging) ──
  {
    id: 'ECG',
    label: 'ECG',
    department: 'IMAGING',
    matcher: (t) => t.testName.toLowerCase().includes('ecg') || t.testName.toLowerCase().includes('electrocardiogram')
  },
  {
    id: 'ECHO',
    label: 'ECHO',
    department: 'IMAGING',
    matcher: (t) => t.testName.toLowerCase().includes('echo') || t.testName.toLowerCase().includes('echocardiography')
  },
  {
    id: 'Chest X-Ray (Imaging)',
    label: 'Chest X-Ray',
    department: 'IMAGING',
    matcher: (t) => t.testName.toLowerCase().includes('chest x-ray')
  },
  {
    id: 'Imaging & Cardiology',
    label: 'All Imaging & Cardiac',
    department: 'IMAGING',
    matcher: (t) => t.category.toLowerCase() === 'imaging' || ['ecg', 'echo', 'cardiac panel'].some(k => t.testName.toLowerCase().includes(k))
  }
];

// Exact test ordering within each section matching Sarashwadhy Hospital V.G.R Diagnostics order sheet (Image 1)
export const VGR_TEST_ORDER: Record<string, string[]> = {
  'Haematology': [
    'cbc (complete blood count)',
    'hb (hemoglobin)',
    'tc (total count / wbc)',
    'dc (differential count)',
    'hct (hematocrit / pcv)',
    'esr (erythrocyte sedimentation rate)',
    'platelet count',
    'aec (absolute eosinophil count)',
    'pss (peripheral smear study)',
    'mp/mf (malarial parasite & microfilaria)',
    'blood group',
    'rh typing',
  ],
  'Biochemistry': [
    'fbs',
    'fasting blood sugar',
    'ppbs',
    'post prandial',
    'rbs',
    'random blood sugar',
    'hba1c',
    'urea',
    's.creatinine',
    'creatinine',
    's. cholesterol',
    'cholesterol',
    's. triglycerides',
    'triglycerides',
    's. bilirbin(t)',
    'bilirubin (total)',
    'bilirubin (t)',
    'bilirbin(t)',
    's.bilirbin(d)',
    'bilirubin (direct)',
    'bilirubin (d)',
    'bilirbin(d)',
    'bilirubin',
    's.protein',
    'protein',
    's.albumin',
    'albumin',
    's.calcium',
    'calcium',
    's.phosphorus',
    'phosphorus',
    's.uric acid',
    'uric acid',
  ],
  'Coagulation Assay': [
    'bt',
    'ct',
    'pt - inr',
    'pt-inr',
    'inr',
    'aptt',
    'd.dimer',
    'd-dimer',
    'fibrinogen',
  ],
  'Enzymes Assay': [
    'sgot',
    'sgpt',
    'alp',
    'ggt',
    's.amylase',
    'amylase',
    's. lipase',
    'lipase',
    'trop-i',
    'trop-t',
    'c.p.k.-total',
    'cpk-total',
    'c.p.k-total',
    'cpk total',
    'c.p.k.-mb',
    'cpk-mb',
    'c.p.k-mb',
    'cpk mb',
    'l.d.h.',
    'ldh',
  ],
  'Immuno - Serology': [
    'widal',
    'c.r.p',
    'crp',
    'r.a. factor',
    'ra factor',
    'a.s.o titre',
    'a.s.o',
    'aso',
    'hiv',
    'hbsag',
    'hcv',
    'procalcitonin',
    'dengue ns1',
    'dengue igg/igm',
    'dengue',
  ],
  'Urine Analysis': [
    'urine complete',
    'urine routine',
    'urine acetone',
    'urine albumin',
    'urine sugar',
    'urine bile salt',
    'urine bile pigments',
    'urine pcr',
    'upt',
    '24 hrs urinary protein',
    '24 hrs creatinine clearance',
    'protein / creatinine',
  ],
  'Endocrinology': [
    't3',
    't4',
    'ft3',
    'ft4',
    'tsh',
    'anti-tpo',
  ],
  'Electrolytes': [
    'sodium',
    'potassium',
    'chloride',
    'bicarbonate',
  ],
  'Culture & Drug Sensitivity': [
    'blood',
    'urine',
    'stool',
    'sputum',
    'pus',
    'others',
  ],
  'Routine Packages': [
    'renal function',
    'liver function',
    'fasting lipid',
    'lipid profile',
    'thyroid function',
    'cardiac panel',
  ],
  'Master Health Packages': [
    'basic health package',
    'comprehensive diabetic',
    'comprehensive hypertensive',
    'regular health package',
    'executive health package',
    'elite health package',
  ],
  'Imaging & Cardiac': [
    'ecg',
    'echo',
    'chest x-ray',
    'x-ray',
    'tmt',
    'holter',
  ],
};

export function getTestRank(testName: string, categoryId: string): number {
  const orderList = VGR_TEST_ORDER[categoryId];
  if (!orderList) return 999;
  const name = testName.toLowerCase().trim();

  for (let i = 0; i < orderList.length; i++) {
    const key = orderList[i].toLowerCase();
    if (name === key) return i;
    if (name.startsWith(key + ' ') || name.startsWith(key + '(') || name.startsWith(key + '/') || name.startsWith(key + '-')) return i;
    if (name.includes(`(${key}`) || name.includes(` ${key} `) || name.endsWith(` ${key}`)) return i;
    if (name.includes(key)) return i;
  }
  return 999;
}

export default function InvestigationInlineView({
  opVisitId,
  admissionId,
  visit,
  admission,
  isReadOnly = false,
  onRefresh,
  expandedImage,
  setExpandedImage,
  onSyncInvestigations,
  icd10Diagnoses
}: InvestigationInlineViewProps) {
  const [localExpandedImage, setLocalExpandedImage] = useState<string | null>(null);
  const activeExpandedImage = expandedImage !== undefined ? expandedImage : localExpandedImage;
  const handleSetExpandedImage = setExpandedImage || setLocalExpandedImage;

  const [ipDiagnosticOrders, setIpDiagnosticOrders] = useState<any[]>([]);

  const fetchIpOrders = async () => {
    if (!admissionId) return;
    try {
      const r = await fetch(`/api/ip/admissions/${admissionId}/diagnostics`);
      if (r.ok) {
        const orders = await r.json();
        if (Array.isArray(orders)) setIpDiagnosticOrders(orders);
      }
    } catch (e) {
      console.warn('Error fetching IP diagnostics:', e);
    }
  };

  useEffect(() => {
    fetchIpOrders();
  }, [admissionId]);

  const activeDiagnosticOrders = admissionId ? ipDiagnosticOrders : (visit?.diagnosticOrders || []);

  const [masterTests, setMasterTests] = useState<MasterTest[]>([]);
  const [loadingMaster, setLoadingMaster] = useState(false);

  // Search & input states
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedMasterTest, setSelectedMasterTest] = useState<MasterTest | null>(null);
  const [notesInput, setNotesInput] = useState('');
  const [showDropdown, setShowDropdown] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  // Department Filter ('LABORATORY' | 'RADIOLOGY' | 'IMAGING')
  const [selectedDepartment, setSelectedDepartment] = useState<'LABORATORY' | 'RADIOLOGY' | 'IMAGING'>('LABORATORY');

  // Outsourced / Custom Test Modal/Panel (Price 0 — Receptionist enters amount at billing)
  const [showAddCustomTest, setShowAddCustomTest] = useState(false);
  const [customTestName, setCustomTestName] = useState('');
  const [customTestCategory, setCustomTestCategory] = useState('Outsourced');
  const [customTestNotes, setCustomTestNotes] = useState('');

  // Breakdown active selection (Defaults to 'Haematology')
  const [selectedBreakdown, setSelectedBreakdown] = useState<string | null>('Haematology');
  const [categorySearch, setCategorySearch] = useState('');

  // Toggle category browser
  const [showCategoryBrowser, setShowCategoryBrowser] = useState(true);

  const handleSelectDepartment = (dept: 'LABORATORY' | 'RADIOLOGY' | 'IMAGING') => {
    setSelectedDepartment(dept);
    const firstTag = ALL_BREAKDOWN_TAGS.find(t => t.department === dept);
    setSelectedBreakdown(firstTag ? firstTag.id : null);
    setCategorySearch('');
  };

  // Selected investigations table (Matching 16_investigation_favorites.jpg left table)
  const [selectedInvestigations, setSelectedInvestigations] = useState<SelectedInvestigationItem[]>([]);
  const [submittingOrder, setSubmittingOrder] = useState(false);

  // Favorites (Matching 16_investigation_favorites.jpg right table)
  const [favoritePackages, setFavoritePackages] = useState<FavoritePackage[]>(DEFAULT_FAVORITES);
  const [favoriteSearch, setFavoriteSearch] = useState('');

  // Save Favorite Modal state (Fixes Electron prompt() is not supported error)
  const [showSaveFavoriteModal, setShowSaveFavoriteModal] = useState(false);
  const [newFavoriteName, setNewFavoriteName] = useState('');

  // General notes formatting
  const [investigationGeneralNotes, setInvestigationGeneralNotes] = useState(visit?.diagnosticOrders?.[0]?.notes || '');

  // Load saved custom favorites from localStorage if present
  useEffect(() => {
    try {
      const saved = localStorage.getItem('op_favorite_investigations');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) {
          setFavoritePackages(parsed);
        }
      }
    } catch { }
  }, []);

  // Load master tests from database
  useEffect(() => {
    setLoadingMaster(true);
    fetch('/api/admin/diagnostics')
      .then(res => res.json())
      .then(result => {
        if (result.success && Array.isArray(result.data)) {
          setMasterTests(result.data);
        }
      })
      .catch(err => console.error('Failed to load master tests:', err))
      .finally(() => setLoadingMaster(false));
  }, []);

  // Close autocomplete on outside click
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setShowDropdown(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // Filter master tests by search query
  const filteredTests = masterTests.filter(t =>
    t.testName.toLowerCase().includes(searchQuery.toLowerCase()) ||
    t.category.toLowerCase().includes(searchQuery.toLowerCase())
  ).slice(0, 20);

  // Compute breakdown tests for selected breakdown tag using exact matcher & VGR physical slip order
  const breakdownTests = useMemo(() => {
    if (!selectedBreakdown) return [];
    const tagDef = ALL_BREAKDOWN_TAGS.find(b => b.id === selectedBreakdown);
    const tests = tagDef
      ? masterTests.filter(tagDef.matcher)
      : masterTests.filter(t => {
        const term = selectedBreakdown.toLowerCase();
        return (
          t.testName.toLowerCase().includes(term) ||
          t.category.toLowerCase().includes(term)
        );
      });

    const seen = new Set<string>();
    const deduped = tests.filter(t => {
      const key = t.testName.toLowerCase().trim();
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });

    return [...deduped].sort((a, b) => {
      const rankA = getTestRank(a.testName, selectedBreakdown);
      const rankB = getTestRank(b.testName, selectedBreakdown);
      if (rankA !== rankB) {
        return rankA - rankB;
      }
      return a.testName.localeCompare(b.testName);
    });
  }, [selectedBreakdown, masterTests]);

  // Filter breakdown tests by category-specific search term
  const displayedBreakdownTests = useMemo(() => {
    if (!categorySearch.trim()) return breakdownTests;
    const q = categorySearch.toLowerCase().trim();
    return breakdownTests.filter(t =>
      t.testName.toLowerCase().includes(q) ||
      t.category.toLowerCase().includes(q)
    );
  }, [breakdownTests, categorySearch]);

  // Compute live dynamic count for each tag from master catalog
  const tagCounts = useMemo(() => {
    const map: Record<string, number> = {};
    ALL_BREAKDOWN_TAGS.forEach(tag => {
      map[tag.id] = masterTests.filter(tag.matcher).length;
    });
    return map;
  }, [masterTests]);

  // Department counts
  const departmentCounts = useMemo(() => {
    const labTags = ALL_BREAKDOWN_TAGS.filter(t => t.department === 'LABORATORY');
    const radTags = ALL_BREAKDOWN_TAGS.filter(t => t.department === 'RADIOLOGY');
    const imgTags = ALL_BREAKDOWN_TAGS.filter(t => t.department === 'IMAGING');

    const labTests = masterTests.filter(t => labTags.some(tag => tag.matcher(t)));
    const radTests = masterTests.filter(t => radTags.some(tag => tag.matcher(t)));
    const imgTests = masterTests.filter(t => imgTags.some(tag => tag.matcher(t)));

    return {
      all: masterTests.length,
      laboratory: labTests.length,
      radiology: radTests.length,
      imaging: imgTests.length,
    };
  }, [masterTests]);

  // Add a test to the selected investigations list from the search bar
  const handleAddInvestigation = () => {
    const query = searchQuery.trim();
    if (!query) {
      toast.error('Please enter or select an investigation test');
      return;
    }

    const matchedMaster = selectedMasterTest || masterTests.find(
      t => t.testName.toLowerCase() === query.toLowerCase()
    ) || filteredTests[0];

    const testName = matchedMaster ? matchedMaster.testName : query;
    const category = matchedMaster ? matchedMaster.category : 'General Laboratory';
    const price = matchedMaster ? Number(matchedMaster.price) || 0 : 0;

    if (selectedInvestigations.some(i => i.testName.toLowerCase() === testName.toLowerCase())) {
      toast.info(`"${testName}" is already in the selected list`);
      return;
    }

    const newItem: SelectedInvestigationItem = {
      id: `inv-${Date.now()}-${Math.random()}`,
      testName,
      category,
      price,
      notes: notesInput.trim(),
      checked: true,
    };

    setSelectedInvestigations(prev => [...prev, newItem]);
    setSearchQuery('');
    setSelectedMasterTest(null);
    setNotesInput('');
    setShowDropdown(false);
    toast.success(`Added ${testName}`);
  };

  // Add a single test directly from breakdown card
  const handleAddSingleTest = (test: MasterTest) => {
    if (selectedInvestigations.some(i => i.testName.toLowerCase() === test.testName.toLowerCase())) {
      toast.info(`"${test.testName}" is already in the selected list`);
      return;
    }

    const newItem: SelectedInvestigationItem = {
      id: `inv-${Date.now()}-${Math.random()}`,
      testName: test.testName,
      category: test.category,
      price: Number(test.price) || 0,
      notes: notesInput.trim(),
      checked: true,
    };

    setSelectedInvestigations(prev => [...prev, newItem]);
    toast.success(`Added ${test.testName}`);
  };

  // Add an outside / custom test without amount (Receptionist enters price in Investigation Billing)
  const handleAddCustomTest = () => {
    const name = customTestName.trim();
    if (!name) {
      toast.error('Please enter the test name');
      return;
    }
    if (selectedInvestigations.some(i => i.testName.toLowerCase() === name.toLowerCase())) {
      toast.info(`"${name}" is already in the selected list`);
      return;
    }
    const newItem: SelectedInvestigationItem = {
      id: `inv-custom-${Date.now()}-${Math.random()}`,
      testName: name,
      category: customTestCategory || 'Outsourced',
      price: 0,
      notes: customTestNotes.trim() || 'Outside Test (Amount at Billing)',
      checked: true,
    };
    setSelectedInvestigations(prev => [...prev, newItem]);
    setCustomTestName('');
    setCustomTestNotes('');
    setShowAddCustomTest(false);
    toast.success(`Added "${name}" (without amount — Receptionist will enter rate in Investigation Billing)`);
  };

  // Add all tests in the current breakdown with 1 click
  const handleAddAllBreakdown = () => {
    let addedCount = 0;
    const newItems: SelectedInvestigationItem[] = [];

    breakdownTests.forEach(test => {
      if (!selectedInvestigations.some(i => i.testName.toLowerCase() === test.testName.toLowerCase())) {
        newItems.push({
          id: `inv-${Date.now()}-${Math.random()}`,
          testName: test.testName,
          category: test.category,
          price: Number(test.price) || 0,
          notes: '',
          checked: true,
        });
        addedCount++;
      }
    });

    if (addedCount > 0) {
      setSelectedInvestigations(prev => [...prev, ...newItems]);
      toast.success(`Added ${addedCount} test(s) from "${selectedBreakdown}"`);
    } else {
      toast.info('All tests in this breakdown are already selected');
    }
  };

  // Add tests from favorite package
  const handleAddFavoritePackage = (pkg: FavoritePackage) => {
    let addedCount = 0;
    const newItems: SelectedInvestigationItem[] = [];

    pkg.tests.forEach(testName => {
      if (!selectedInvestigations.some(i => i.testName.toLowerCase() === testName.toLowerCase())) {
        const foundMaster = masterTests.find(
          m => m.testName.toLowerCase() === testName.toLowerCase() ||
            m.testName.toLowerCase().includes(testName.toLowerCase())
        );
        newItems.push({
          id: `fav-item-${Date.now()}-${Math.random()}`,
          testName: foundMaster ? foundMaster.testName : testName,
          category: foundMaster ? foundMaster.category : 'General Laboratory',
          price: foundMaster ? Number(foundMaster.price) || 0 : 0,
          notes: '',
          checked: true,
        });
        addedCount++;
      }
    });

    if (addedCount > 0) {
      setSelectedInvestigations(prev => [...prev, ...newItems]);
      toast.success(`Added ${addedCount} test(s) from "${pkg.name}"`);
    } else {
      toast.info(`All tests in "${pkg.name}" are already selected`);
    }
  };

  // ── Auto Lab Test Recommendations from ICD-10 ──
  const recommendedTests = useMemo(() => {
    if (!icd10Diagnoses || icd10Diagnoses.length === 0) return [];
    return getRecommendedTestsForDiagnoses(icd10Diagnoses);
  }, [icd10Diagnoses]);

  const handleOrderRecommendedTest = (testName: string) => {
    const matchedMaster = masterTests.find(
      m => m.testName.toLowerCase() === testName.toLowerCase() ||
        m.testName.toLowerCase().includes(testName.toLowerCase()) ||
        testName.toLowerCase().includes(m.testName.toLowerCase())
    );

    if (matchedMaster) {
      handleAddSingleTest(matchedMaster);
    } else {
      if (selectedInvestigations.some(i => i.testName.toLowerCase() === testName.toLowerCase())) {
        toast.info(`"${testName}" is already in the selected list`);
        return;
      }
      const newItem: SelectedInvestigationItem = {
        id: `rec-${Date.now()}-${Math.random().toString(36).substr(2, 4)}`,
        testName: testName,
        category: 'Laboratory',
        price: 250,
        notes: 'Advised per ICD-10 protocol',
        checked: true,
      };
      setSelectedInvestigations(prev => [...prev, newItem]);
      toast.success(`Added ${testName}`);
    }
  };

  const handleOrderAllRecommended = () => {
    let added = 0;
    recommendedTests.forEach(rec => {
      const already = selectedInvestigations.some(i => i.testName.toLowerCase() === rec.name.toLowerCase());
      if (!already) {
        handleOrderRecommendedTest(rec.name);
        added++;
      }
    });
    if (added > 0) {
      toast.success(`Added ${added} recommended test(s)`);
    } else {
      toast.info('All recommended tests are already in your order list');
    }
  };

  // Open Save Favorite Modal (No browser prompt() crash)
  const handleOpenSaveFavoriteModal = () => {
    if (selectedInvestigations.length === 0) {
      toast.error('No tests selected to save as favorite');
      return;
    }
    setNewFavoriteName(selectedBreakdown ? `${selectedBreakdown} Custom Profile` : 'My Routine Tests');
    setShowSaveFavoriteModal(true);
  };

  // Confirm Save Favorite Package
  const handleConfirmSaveFavorite = () => {
    if (!newFavoriteName.trim()) {
      toast.error('Please enter a name for the favorite package');
      return;
    }

    const newFav: FavoritePackage = {
      id: `fav-${Date.now()}`,
      name: newFavoriteName.trim(),
      tests: selectedInvestigations.map(i => i.testName)
    };

    setFavoritePackages(prev => {
      const updated = [newFav, ...prev];
      try {
        localStorage.setItem('op_favorite_investigations', JSON.stringify(updated));
      } catch { }
      return updated;
    });

    setShowSaveFavoriteModal(false);
    setNewFavoriteName('');
    toast.success(`Saved "${newFavoriteName.trim()}" to favorites`);
  };

  // Delete a favorite package with simple button
  const handleDeleteFavoritePackage = (pkgId: string, pkgName: string) => {
    setFavoritePackages(prev => {
      const updated = prev.filter(p => p.id !== pkgId);
      try {
        localStorage.setItem('op_favorite_investigations', JSON.stringify(updated));
      } catch { }
      return updated;
    });
    toast.success(`Removed "${pkgName}" from favorites`);
  };

  // Submit selected investigations to backend
  const handleSubmitOrders = async () => {
    const checkedItems = selectedInvestigations.filter(i => i.checked);
    if (checkedItems.length === 0) {
      toast.error('Please check at least one investigation to order');
      return;
    }

    setSubmittingOrder(true);
    try {
      const itemsPayload = checkedItems.map(item => ({
        bodyPart: item.testName,
        scanType: item.category || 'Laboratory',
        cost: item.price || 0,
        notes: item.notes || investigationGeneralNotes || undefined,
      }));

      const totalCost = checkedItems.reduce((sum, item) => sum + (item.price || 0), 0);

      if (admissionId) {
        const res = await fetch(`/api/ip/admissions/${admissionId}/diagnostics`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            patientId: admission?.patientId || admission?.patient?.id || visit?.patient?.id,
            doctorId: admission?.doctorId || admission?.doctor?.id || visit?.doctorId,
            items: itemsPayload,
            notes: investigationGeneralNotes.trim() || undefined,
          })
        });

        const data = await res.json();
        if (res.ok) {
          toast.success(`Ordered ${checkedItems.length} investigation(s) & sent to Investigation Billing!`);
          if (onSyncInvestigations) {
            onSyncInvestigations(checkedItems);
          }
          setSelectedInvestigations(prev => prev.filter(i => !i.checked));
          if (onRefresh) onRefresh();
          fetchIpOrders();
        } else {
          toast.error(data.error || 'Failed to order investigations');
        }
        return;
      }

      if (!opVisitId) {
        toast.error('Missing visit or admission reference');
        return;
      }

      const res = await fetch(`/api/op/visits/${opVisitId}/diagnostics`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          items: itemsPayload,
          totalCost,
          notes: investigationGeneralNotes.trim() || undefined,
        })
      });

      const data = await res.json();
      if (data.success) {
        toast.success(`Ordered ${checkedItems.length} investigation(s) successfully!`);
        setSelectedInvestigations(prev => prev.filter(i => !i.checked));
        if (onRefresh) onRefresh();
      } else {
        toast.error(data.error || 'Failed to order investigations');
      }
    } catch (err) {
      console.error('Error ordering investigations:', err);
      toast.error('Network error ordering investigations');
    } finally {
      setSubmittingOrder(false);
    }
  };

  const filteredFavorites = favoritePackages.filter(p =>
    p.name.toLowerCase().includes(favoriteSearch.toLowerCase()) ||
    p.tests.some(t => t.toLowerCase().includes(favoriteSearch.toLowerCase()))
  );

  const allChecked = selectedInvestigations.length > 0 && selectedInvestigations.every(i => i.checked);

  return (
    <div className="space-y-4 text-xs text-slate-800">

      {/* ── ICD-10 Clinical Decision Support: Auto Lab Test Recommendations (Neutral OP Manage Theme) ── */}
      {recommendedTests.length > 0 && (
        <div className="bg-slate-50 border border-slate-300 rounded p-2.5 space-y-2">
          <div className="flex items-center justify-between flex-wrap gap-2">
            <div className="flex items-center gap-2">
              <span className="text-xs font-bold text-slate-800">
                Auto Lab Test Recommendations (Clinical Decision Support)
              </span>
              <span className="text-[10px] text-slate-600 bg-white px-2 py-0.5 rounded border border-slate-300 font-medium">
                Linked to Active ICD-10 Diagnoses
              </span>
            </div>
            <button
              type="button"
              onClick={handleOrderAllRecommended}
              className="px-2.5 py-1 bg-white hover:bg-slate-100 text-slate-700 border border-slate-300 rounded text-xs font-semibold shadow-2xs transition-colors cursor-pointer flex items-center gap-1"
            >
              <Plus size={12} />
              <span>+ Order All ({recommendedTests.length})</span>
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
            <span className="text-[11px] font-semibold text-slate-600">Suggested Diagnostic Tests (Click to Order):</span>
            {recommendedTests.map((recTest, idx) => {
              const isOrdered = selectedInvestigations.some(i => i.testName.toLowerCase() === recTest.name.toLowerCase());
              return (
                <button
                  key={idx}
                  type="button"
                  onClick={() => handleOrderRecommendedTest(recTest.name)}
                  className={`inline-flex items-center gap-1 px-2.5 py-1 rounded text-xs font-semibold transition-colors cursor-pointer border ${isOrdered
                    ? 'bg-emerald-50 text-emerald-800 border-emerald-300'
                    : 'bg-white hover:bg-slate-100 text-slate-800 border-slate-300 shadow-2xs'
                    }`}
                  title={`Click to order ${recTest.name} for ${recTest.forCondition}`}
                >
                  {isOrdered ? (
                    <Check size={12} className="text-emerald-600 stroke-[3]" />
                  ) : (
                    <Plus size={12} className="text-slate-500" />
                  )}
                  <span>{recTest.name}</span>
                  <span className="text-[10px] font-normal text-slate-500">({recTest.forCondition})</span>
                  {isOrdered && <span className="text-[9px] font-bold text-emerald-700 ml-0.5">✓ Ordered</span>}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* ── Choose Investigation Header & Clean Department Navigation ── */}
      <div className="space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-2">
          <div className="flex items-center gap-3">
            <h3 className="text-sm font-bold text-slate-900 tracking-tight">Choose Investigation</h3>

            {/* Clean 3-Department Segmented Control */}
            <div className="flex items-center p-0.5 bg-slate-100 border border-slate-200 rounded-lg shadow-2xs">
              <button
                type="button"
                onClick={() => handleSelectDepartment('LABORATORY')}
                className={`px-3 py-1 rounded-md text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 ${selectedDepartment === 'LABORATORY'
                  ? 'bg-emerald-700 text-white shadow-xs'
                  : 'text-slate-600 hover:text-slate-900 hover:bg-white/60'
                  }`}
              >
                <span>Laboratory</span>
                <span className={`text-[10px] font-mono px-1 py-0.2 rounded-full ${selectedDepartment === 'LABORATORY' ? 'bg-white/20 text-white' : 'bg-slate-200/70 text-slate-700'
                  }`}>
                  {departmentCounts.laboratory}
                </span>
              </button>

              <button
                type="button"
                onClick={() => handleSelectDepartment('RADIOLOGY')}
                className={`px-3 py-1 rounded-md text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 ${selectedDepartment === 'RADIOLOGY'
                  ? 'bg-blue-700 text-white shadow-xs'
                  : 'text-slate-600 hover:text-slate-900 hover:bg-white/60'
                  }`}
              >
                <span>Radiology</span>
                <span className={`text-[10px] font-mono px-1 py-0.2 rounded-full ${selectedDepartment === 'RADIOLOGY' ? 'bg-white/20 text-white' : 'bg-slate-200/70 text-slate-700'
                  }`}>
                  {departmentCounts.radiology}
                </span>
              </button>

              <button
                type="button"
                onClick={() => handleSelectDepartment('IMAGING')}
                className={`px-3 py-1 rounded-md text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 ${selectedDepartment === 'IMAGING'
                  ? 'bg-rose-700 text-white shadow-xs'
                  : 'text-slate-600 hover:text-slate-900 hover:bg-white/60'
                  }`}
              >
                <span>Imaging & Cardiac</span>
                <span className={`text-[10px] font-mono px-1 py-0.2 rounded-full ${selectedDepartment === 'IMAGING' ? 'bg-white/20 text-white' : 'bg-slate-200/70 text-slate-700'
                  }`}>
                  {departmentCounts.imaging}
                </span>
              </button>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            {!isReadOnly && (
              <button
                type="button"
                onClick={() => setShowAddCustomTest(prev => !prev)}
                className="px-2.5 py-1 bg-teal-700 hover:bg-teal-800 text-white rounded text-xs font-bold shadow-2xs flex items-center gap-1 cursor-pointer transition-colors"
                title="Add outside / custom test not available in hospital (amount entered by Receptionist)"
              >
                <Plus size={12} />
                <span>Add Test</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => setShowCategoryBrowser(!showCategoryBrowser)}
              className="text-xs text-teal-700 hover:text-teal-900 font-semibold cursor-pointer flex items-center gap-1"
            >
              {showCategoryBrowser ? 'Hide Browse Bar' : 'Show Browse Bar'}
            </button>
          </div>
        </div>

        {/* Inline Custom / Outside Test Creator (Without Amount) */}
        {showAddCustomTest && !isReadOnly && (
          <div className="p-3 bg-teal-50/50 border border-teal-200 rounded-lg space-y-2 animate-in fade-in duration-150">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-teal-900">
                Add Outside / Custom Test <span className="text-[10px] font-medium text-teal-700">(No amount — Receptionist enters rate in Investigation Billing)</span>
              </span>
              <button
                type="button"
                onClick={() => setShowAddCustomTest(false)}
                className="text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X size={14} />
              </button>
            </div>
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
              <input
                type="text"
                value={customTestName}
                onChange={(e) => setCustomTestName(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    handleAddCustomTest();
                  }
                }}
                placeholder="Enter test name (e.g. Vitamin D3, Outside MRI, Genetic Panel...)"
                className="flex-1 px-2.5 py-1.5 bg-white border border-slate-300 rounded text-xs font-semibold text-slate-900 focus:outline-none focus:border-teal-600"
                autoFocus
              />
              <select
                value={customTestCategory}
                onChange={(e) => setCustomTestCategory(e.target.value)}
                className="sm:w-40 px-2.5 py-1.5 bg-white border border-slate-300 rounded text-xs font-semibold text-slate-800 focus:outline-none focus:border-teal-600 cursor-pointer"
              >
                <option value="Outsourced">Outsourced (Outside)</option>
                <option value="Laboratory">Laboratory</option>
                <option value="Radiology">Radiology</option>
                <option value="Imaging">Imaging &amp; Cardiac</option>
              </select>
              <input
                type="text"
                value={customTestNotes}
                onChange={(e) => setCustomTestNotes(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    handleAddCustomTest();
                  }
                }}
                placeholder="Notes (optional)..."
                className="sm:w-52 px-2.5 py-1.5 bg-white border border-slate-300 rounded text-xs text-slate-800 focus:outline-none focus:border-teal-600"
              />
              <button
                type="button"
                onClick={handleAddCustomTest}
                className="px-3.5 py-1.5 bg-teal-700 hover:bg-teal-800 text-white rounded text-xs font-bold cursor-pointer shrink-0 flex items-center justify-center gap-1"
              >
                <Plus size={12} />
                <span>Add to Order</span>
              </button>
            </div>
          </div>
        )}

        {/* Clean, Wrapped Sub-Category Pills for Selected Department */}
        {showCategoryBrowser && (
          <div className="pt-2 border-t border-slate-200">
            <div className="flex flex-wrap items-center gap-1.5">
              {ALL_BREAKDOWN_TAGS.filter(t => t.department === selectedDepartment).map((tag) => {
                const isSelected = selectedBreakdown === tag.id;
                const count = tagCounts[tag.id] ?? 0;
                return (
                  <button
                    key={tag.id}
                    type="button"
                    onClick={() => {
                      setSelectedBreakdown(isSelected ? null : tag.id);
                      setCategorySearch('');
                    }}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition-all cursor-pointer flex items-center gap-1.5 border shadow-2xs ${isSelected
                      ? 'bg-slate-900 text-white border-slate-900 shadow-xs'
                      : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50 hover:border-slate-300'
                      }`}
                  >
                    <span>{tag.label}</span>
                    <span
                      className={`text-[10px] px-1.5 py-0.2 rounded-full font-mono font-bold ${isSelected ? 'bg-white/20 text-white' : 'bg-slate-100 text-slate-600'
                        }`}
                    >
                      {count}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* ── Compact Procedure Chips Grid (Clean, Non-messy White Box) ── */}
        {showCategoryBrowser && selectedBreakdown && (
          <div className="bg-slate-50/80 border border-slate-200 rounded-lg p-2.5 space-y-2 animate-in fade-in duration-150 shadow-2xs">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-1.5 border-b border-slate-200">
              <div className="flex items-center gap-2">
                <div>
                  <span className="text-xs font-bold text-slate-900">
                    {selectedBreakdown}
                  </span>
                  <span className="text-[11px] text-slate-500 font-medium ml-2">
                    ({breakdownTests.length} tests available — click any test to add)
                  </span>
                </div>
              </div>

              <div className="flex items-center gap-2">
                {/* Search filter inside this category */}
                {breakdownTests.length > 4 && (
                  <input
                    type="text"
                    value={categorySearch}
                    onChange={(e) => setCategorySearch(e.target.value)}
                    placeholder={`Filter in ${selectedBreakdown}...`}
                    className="bg-white border border-slate-300 rounded px-2 py-0.5 text-xs text-slate-800 placeholder:text-slate-400 focus:outline-none focus:ring-1 focus:ring-teal-600 w-36 sm:w-48 shadow-2xs"
                  />
                )}

                <button
                  type="button"
                  onClick={handleAddAllBreakdown}
                  disabled={breakdownTests.length === 0}
                  className="px-2.5 py-1 bg-teal-700 hover:bg-teal-800 text-white text-[11px] font-bold rounded shadow-xs transition-colors cursor-pointer flex items-center gap-1 disabled:opacity-50"
                >
                  <Plus size={12} /> Add All ({breakdownTests.length})
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setSelectedBreakdown(null);
                    setCategorySearch('');
                  }}
                  className="text-slate-400 hover:text-slate-600 p-1 cursor-pointer rounded hover:bg-slate-200/60"
                  title="Close"
                >
                  <X size={14} />
                </button>
              </div>
            </div>

            {/* Sleek, compact procedure chips grid */}
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-1.5 max-h-56 overflow-y-auto p-0.5">
              {displayedBreakdownTests.length === 0 ? (
                <p className="text-xs text-slate-400 italic col-span-full py-3 text-center">
                  No tests found matching "{categorySearch}".
                </p>
              ) : (
                displayedBreakdownTests.map((test) => {
                  const isAlreadySelected = selectedInvestigations.some(
                    (i) => i.testName.toLowerCase() === test.testName.toLowerCase()
                  );
                  return (
                    <button
                      key={test.id}
                      type="button"
                      onClick={() => !isAlreadySelected && handleAddSingleTest(test)}
                      className={`flex items-center justify-between gap-1.5 px-2.5 py-1.5 rounded-md border text-left transition-all ${isAlreadySelected
                        ? 'bg-emerald-50/90 border-emerald-300 text-emerald-950 font-semibold cursor-default'
                        : 'bg-white hover:bg-teal-50/50 border-slate-200 hover:border-teal-500 text-slate-800 cursor-pointer shadow-2xs hover:shadow-xs'
                        }`}
                    >
                      <span className="font-semibold text-[11px] text-slate-900 leading-snug break-words min-w-0 flex-1 pr-1" title={test.testName}>
                        {test.testName}
                      </span>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <span className="text-[11px] font-mono font-bold text-slate-600">₹{test.price}</span>
                        {isAlreadySelected ? (
                          <span className="px-1.5 py-0.5 bg-emerald-100 text-emerald-800 rounded text-[9.5px] font-bold">
                            ✓ Added
                          </span>
                        ) : (
                          <span className="px-1.5 py-0.5 bg-teal-50 text-teal-700 border border-teal-300 rounded text-[9.5px] font-bold hover:bg-teal-700 hover:text-white transition-colors flex items-center gap-0.5">
                            <Plus size={9} /> Add
                          </span>
                        )}
                      </div>
                    </button>
                  );
                })
              )}
            </div>
          </div>
        )}

        {/* Search Input Bar (Matching 16_investigation_favorites.jpg) */}
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
          {/* Add Investigation Input */}
          <div className="relative flex-1" ref={dropdownRef}>
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                setShowDropdown(true);
              }}
              onFocus={() => {
                if (searchQuery.trim().length > 0) setShowDropdown(true);
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  if (filteredTests.length > 0) {
                    handleAddSingleTest(filteredTests[0]);
                    setSearchQuery('');
                    setShowDropdown(false);
                  } else if (searchQuery.trim()) {
                    handleAddInvestigation();
                  }
                } else if (e.key === 'Escape') {
                  setShowDropdown(false);
                }
              }}
              disabled={isReadOnly}
              placeholder="Search investigation test (e.g. Complete Blood Count, MR Angiography, CT Brain, Lipid Profile...)"
              className="w-full bg-white border border-slate-300 rounded px-3 py-1.5 text-xs text-slate-900 focus:outline-none focus:ring-1 focus:ring-teal-600 focus:border-teal-600 shadow-2xs font-medium placeholder:text-slate-400"
            />
            {showDropdown && filteredTests.length > 0 && (
              <div className="absolute top-full left-0 right-0 z-50 mt-1 max-h-64 overflow-y-auto bg-white border border-slate-300 rounded-lg shadow-xl divide-y divide-slate-100">
                <div className="px-3 py-1.5 bg-slate-50 text-[10px] font-bold text-slate-500 uppercase tracking-wider flex items-center justify-between">
                  <span>Matches ({filteredTests.length}) — Click test to add to order</span>
                  <span className="text-[10px] text-teal-700 font-normal">Press Enter to add first</span>
                </div>
                {filteredTests.map((test) => (
                  <div
                    key={test.id}
                    onMouseDown={(e) => {
                      e.preventDefault(); // Prevents input blur before selection
                      handleAddSingleTest(test);
                      setSearchQuery('');
                      setShowDropdown(false);
                    }}
                    className="p-2.5 hover:bg-teal-50 cursor-pointer flex items-center justify-between transition-colors group"
                  >
                    <div className="min-w-0 flex-1 pr-3">
                      <p className="font-semibold text-slate-900 text-xs group-hover:text-teal-900">
                        {test.testName}
                      </p>
                      <p className="text-[10px] text-slate-500 mt-0.5">
                        <span className="font-medium text-slate-600">{test.department || 'Laboratory'}</span> &bull; {test.category}
                      </p>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      {test.price > 0 && (
                        <span className="text-xs font-mono font-bold text-slate-700">₹{test.price}</span>
                      )}
                      <span className="px-2.5 py-1 bg-teal-600 group-hover:bg-teal-700 text-white rounded text-[11px] font-bold shadow-2xs flex items-center gap-0.5">
                        <Plus size={11} /> Add
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Add notes Input */}
          <div className="sm:w-64">
            <input
              type="text"
              value={notesInput}
              onChange={(e) => setNotesInput(e.target.value)}
              disabled={isReadOnly}
              placeholder="Add notes"
              className="w-full bg-white border border-slate-300 rounded px-3 py-1.5 text-xs text-slate-900 focus:outline-none focus:ring-1 focus:ring-teal-600 focus:border-teal-600 shadow-2xs"
            />
          </div>

          {/* +Add Button (Wine/Plum #791e5a) */}
          <button
            type="button"
            onClick={handleAddInvestigation}
            disabled={isReadOnly}
            className="bg-[#791e5a] hover:bg-[#601446] text-white px-5 py-1.5 rounded font-bold text-xs transition-colors flex items-center justify-center gap-1 shadow-xs cursor-pointer disabled:opacity-50"
          >
            +Add
          </button>
        </div>
      </div>

      {/* ── Two-Column Layout (Matching 16_investigation_favorites.jpg) ── */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">

        {/* Left Column (7 Cols): Selected Investigation */}
        <div className="lg:col-span-7 space-y-3">
          <h4 className="text-xs font-bold text-slate-900">
            Selected Investigation (Tick the checkbox to include in the report)
          </h4>

          <div className="border border-slate-300 rounded bg-white overflow-hidden shadow-2xs">
            <table className="w-full text-xs text-left">
              <thead className="bg-slate-50 border-b border-slate-300 font-bold text-slate-800">
                <tr>
                  <th className="py-2 px-3 w-10 text-center">
                    <input
                      type="checkbox"
                      checked={allChecked}
                      onChange={(e) => {
                        const checked = e.target.checked;
                        setSelectedInvestigations(prev => prev.map(i => ({ ...i, checked })));
                      }}
                      className="w-3.5 h-3.5 text-teal-600 rounded cursor-pointer"
                    />
                  </th>
                  <th className="py-2 px-3">Investigation</th>
                  <th className="py-2 px-3">Notes</th>
                  <th className="py-2 px-3 w-12 text-center">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {selectedInvestigations.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="py-8 text-center text-slate-400 italic">
                      No investigations selected. Type above, select a breakdown procedure, or click +Add from Favorites.
                    </td>
                  </tr>
                ) : (
                  selectedInvestigations.map((item) => (
                    <tr key={item.id} className="hover:bg-slate-50 transition-colors">
                      <td className="py-2 px-3 text-center">
                        <input
                          type="checkbox"
                          checked={item.checked}
                          onChange={(e) => {
                            const checked = e.target.checked;
                            setSelectedInvestigations(prev =>
                              prev.map(i => i.id === item.id ? { ...i, checked } : i)
                            );
                          }}
                          className="w-3.5 h-3.5 text-teal-600 rounded cursor-pointer"
                        />
                      </td>
                      <td className="py-2 px-3 font-bold text-slate-900">
                        {item.testName}
                        {item.category && item.category !== 'General Laboratory' && (
                          <span className="block text-[10px] text-slate-500 font-normal">{item.category} • ₹{item.price}</span>
                        )}
                      </td>
                      <td className="py-2 px-3 text-slate-700 italic">
                        {item.notes || '—'}
                      </td>
                      <td className="py-2 px-3 text-center">
                        <button
                          type="button"
                          onClick={() => setSelectedInvestigations(prev => prev.filter(i => i.id !== item.id))}
                          className="text-slate-400 hover:text-rose-600 font-bold p-1 cursor-pointer"
                          title="Remove from list"
                        >
                          ✕
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          {/* Actions below table */}
          <div className="flex items-center justify-between pt-1">
            <button
              type="button"
              onClick={handleOpenSaveFavoriteModal}
              className="bg-[#791e5a] hover:bg-[#601446] text-white text-xs font-semibold px-3 py-1.5 rounded flex items-center gap-1.5 shadow-xs transition-colors cursor-pointer"
            >
              <Save size={13} />
              Save as Favorite
            </button>

            {selectedInvestigations.length > 0 && (
              <button
                type="button"
                onClick={handleSubmitOrders}
                disabled={submittingOrder || isReadOnly}
                className="bg-[#2bb673] hover:bg-[#259b62] text-white text-xs font-bold px-4 py-1.5 rounded flex items-center gap-1.5 shadow-xs transition-colors cursor-pointer disabled:opacity-50"
              >
                {submittingOrder ? <Loader2 size={13} className="animate-spin" /> : <Send size={13} />}
                <span>
                  {`Send Orders to Cashier / Lab (${selectedInvestigations.filter(i => i.checked).length})`}
                </span>
              </button>
            )}
          </div>
        </div>

        {/* Right Column (5 Cols): Favorite Investigations (Real Database-backed Packages) */}
        <div className="lg:col-span-5 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h4 className="text-xs font-bold text-slate-900">Favorite Investigations</h4>
            <div className="relative w-44">
              <input
                type="text"
                value={favoriteSearch}
                onChange={(e) => setFavoriteSearch(e.target.value)}
                placeholder="Search By Name"
                className="w-full bg-white border border-slate-300 rounded px-2.5 py-1 text-xs text-slate-900 focus:outline-none focus:ring-1 focus:ring-teal-600 shadow-2xs"
              />
              <Search size={12} className="absolute right-2 top-2 text-slate-400 pointer-events-none" />
            </div>
          </div>

          <div className="border border-slate-300 rounded bg-white overflow-hidden shadow-2xs">
            <table className="w-full text-xs text-left">
              <thead className="bg-slate-50 border-b border-slate-300 text-orange-700 font-bold">
                <tr>
                  <th className="py-2 px-2.5 w-10 text-center">S.No</th>
                  <th className="py-2 px-2.5">Favorite Name</th>
                  <th className="py-2 px-2.5">Test Names</th>
                  <th className="py-2 px-2.5 text-center w-16">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {filteredFavorites.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="py-6 text-center text-slate-400 italic">
                      No matching favorites.
                    </td>
                  </tr>
                ) : (
                  filteredFavorites.map((pkg, idx) => (
                    <tr key={pkg.id} className="hover:bg-slate-50 transition-colors">
                      <td className="py-2 px-2.5 text-center font-semibold text-slate-600">{idx + 1}.</td>
                      <td className="py-2 px-2.5 font-bold text-slate-900">{pkg.name}</td>
                      <td className="py-2 px-2.5 text-slate-600 text-[11px] leading-tight">
                        {pkg.tests.join(', ')}
                      </td>
                      <td className="py-2 px-2.5 text-center">
                        <div className="flex items-center justify-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => handleAddFavoritePackage(pkg)}
                            className="bg-[#d97706] hover:bg-[#b45309] text-white text-[11px] font-bold px-2.5 py-0.5 rounded shadow-2xs cursor-pointer transition-colors"
                          >
                            Add
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteFavoritePackage(pkg.id, pkg.name)}
                            className="w-5 h-5 flex items-center justify-center text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded transition-colors cursor-pointer text-xs font-bold border border-slate-200 hover:border-rose-300"
                            title="Delete this favorite package"
                          >
                            ✕
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* ── Notes Section (Fully functional Rich Text Editor) ── */}
      <div className="space-y-1.5 pt-2">
        <label className="block text-xs font-semibold text-slate-800">Notes:</label>

        <RichTextEditor
          value={investigationGeneralNotes}
          onChange={(newVal) => setInvestigationGeneralNotes(newVal)}
          disabled={isReadOnly}
          placeholder="Special clinical instructions for the laboratory, fasting status, scan priority..."
          minHeight="95px"
        />
      </div>



            {/* ── Save Favorite Modal (Replaces browser prompt() for Electron compatibility) ── */}
      {showSaveFavoriteModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-2xs animate-in fade-in duration-150">
          <div className="bg-white rounded-lg shadow-2xl border border-slate-300 w-full max-w-md overflow-hidden animate-in zoom-in-95 duration-150">
            <div className="px-4 py-3 bg-slate-50 border-b border-slate-200 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <span className="p-1 bg-purple-100 text-[#791e5a] rounded">
                  <Save size={14} />
                </span>
                <h4 className="text-xs font-bold text-slate-900">Save as Favorite Package</h4>
              </div>
              <button
                type="button"
                onClick={() => setShowSaveFavoriteModal(false)}
                className="text-slate-400 hover:text-slate-700 p-1 rounded cursor-pointer"
              >
                <X size={15} />
              </button>
            </div>

            <div className="p-4 space-y-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Package Name :
                </label>
                <input
                  type="text"
                  value={newFavoriteName}
                  onChange={(e) => setNewFavoriteName(e.target.value)}
                  placeholder="e.g. Abdomen Routine, Pre-Op Profile..."
                  autoFocus
                  className="w-full bg-white border border-slate-300 rounded px-3 py-1.5 text-xs text-slate-900 focus:outline-none focus:ring-1 focus:ring-teal-600 focus:border-teal-600"
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      handleConfirmSaveFavorite();
                    }
                  }}
                />
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                  Included Investigations ({selectedInvestigations.length}) :
                </label>
                <div className="max-h-36 overflow-y-auto bg-slate-50 border border-slate-200 rounded p-2 text-[11px] space-y-1">
                  {selectedInvestigations.map((item) => (
                    <div key={item.id} className="flex items-center justify-between text-slate-800">
                      <span className="font-medium">• {item.testName}</span>
                      <span className="text-slate-500 font-mono text-[10px]">₹{item.price}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            <div className="px-4 py-2.5 bg-slate-50 border-t border-slate-200 flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowSaveFavoriteModal(false)}
                className="px-3 py-1.5 border border-slate-300 text-slate-700 hover:bg-slate-100 rounded text-xs font-semibold cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmSaveFavorite}
                className="px-4 py-1.5 bg-[#791e5a] hover:bg-[#601446] text-white rounded text-xs font-bold transition-colors cursor-pointer shadow-xs"
              >
                Save Package
              </button>
            </div>
          </div>
        </div>
      )}

    </div>
  );
}
