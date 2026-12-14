'use client';

import { useState, useEffect, useMemo } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import {
    Package, Plus, Search, Edit2, Trash2, ArrowLeft,
    CheckCircle, X, Loader2, RefreshCw,
    Filter, Scissors, ShieldCheck, AlertTriangle,
    Building2, FlaskConical, Pill, Syringe, Check, Layers, ChevronRight, Sparkles, Bed
} from 'lucide-react';
import { toast } from 'sonner';
import StandardHeader from '@/app/components/StandardHeader';
import ConfirmDialog from '@/app/components/ConfirmDialog';
import { formatCurrency } from '@/lib/utils/format';

const STANDARD_SURGERY_MEDICINES: { name: string; category: string }[] = [];

const STANDARD_SURGERY_CONSUMABLES = [
    { name: 'Surgical Gloves (Sterile Pair)', category: 'Protective' },
    { name: 'IV Cannula & Infusion Set', category: 'Infusion' },
    { name: 'Disposable Syringes & Needles', category: 'Injection' },
    { name: 'Suture Material (Vicryl / Silk)', category: 'Surgical' },
    { name: 'Surgical Blade & Scalpel', category: 'Surgical' },
    { name: 'Sterile Surgical Drapes & Gown Kit', category: 'Apparel' },
    { name: 'Cotton, Gauze & Roller Bandage', category: 'Dressing' },
    { name: 'Microscopic Eye Drape', category: 'Ophthalmic' },
    { name: 'Viscoelastic Substance (OVD)', category: 'Ophthalmic' },
    { name: 'Foldable Intraocular Lens (IOL)', category: 'Implant' },
    { name: 'Suction Tubing & Cautery Tip', category: 'Surgical' },
    { name: 'Antiseptic Betadine Scrub Solution', category: 'Antiseptic' },
    { name: 'Sterile Adhesive Dressing & Micropore', category: 'Dressing' },
    { name: 'Foley Catheter & Urine Bag', category: 'Catheter' }
];

const STANDARD_SURGERY_INCLUSIONS = [
    'Surgeon Operative Fee',
    'Anesthetist Charges',
    'Operation Theatre (OT) Charges',
    'Nursing Care & Duty Doctor Charges',
    'Post-Op Follow-up (1st Week)'
];

const STANDARD_SURGERY_EXCLUSIONS = [
    'Blood Transfusion & Crossmatching Charges',
    'ICU / HDU Stay Beyond Package Limit',
    'Special Implants & Imported Prostheses',
    'High-End / Reserve Antibiotics & Injections',
    'Specialist Cross-Consultation Fees',
    'Emergency Additional Surgical Procedures'
];

const CONSUMABLE_LIMIT_PRESETS = [0, 1000, 2000, 3500, 5000, 7500, 10000];
const MEDICINE_LIMIT_PRESETS = [0, 1000, 2500, 5000, 7500, 10000, 15000];
const STAY_DAYS_PRESETS = [0, 1, 2, 3, 5, 7];

interface MedicalPackage {
    id: string;
    packageName: string;
    category: string;
    price: number | string;
    testsIncluded: string;
    description: string;
    isActive: boolean | number;
    createdAt?: string;
    updatedAt?: string;
}

interface SurgeryPackage {
    id: string;
    packageName: string;
    category: string;
    packagePrice: number | string;
    includedDays: number;
    includedRoomType: string;
    includedConsumablesLimit: number | string;
    includedMedicinesLimit: number | string;
    inclusions: string;
    exclusions: string;
    description: string;
    isActive: boolean | number;
    createdAt?: string;
    updatedAt?: string;
}

export default function PackagesPage() {
    const router = useRouter();
    const [activeTab, setActiveTab] = useState<'SURGERY' | 'DIAGNOSTIC'>('SURGERY');

    // Diagnostic Packages state
    const [diagPackages, setDiagPackages] = useState<MedicalPackage[]>([]);
    const [diagLoading, setDiagLoading] = useState(true);

    // Surgery Packages state
    const [surgeryPackages, setSurgeryPackages] = useState<SurgeryPackage[]>([]);
    const [surgeryLoading, setSurgeryLoading] = useState(true);

    const [searchTerm, setSearchTerm] = useState('');
    const [selectedCategory, setSelectedCategory] = useState('All');

    // Diagnostic Modal state
    const [isDiagModalOpen, setIsDiagModalOpen] = useState(false);
    const [editingDiagPackage, setEditingDiagPackage] = useState<MedicalPackage | null>(null);
    const [diagSaving, setDiagSaving] = useState(false);
    const [diagFormData, setDiagFormData] = useState({
        packageName: '',
        category: '',
        price: '',
        testsIncluded: '',
        description: '',
        isActive: true
    });

    // Surgery Modal state
    const [isSurgeryModalOpen, setIsSurgeryModalOpen] = useState(false);
    const [editingSurgeryPackage, setEditingSurgeryPackage] = useState<SurgeryPackage | null>(null);
    const [surgerySaving, setSurgerySaving] = useState(false);
    const [surgeryModalTab, setSurgeryModalTab] = useState<'ROOM_WARD' | 'TESTS' | 'MEDS' | 'INCLUSIONS'>('ROOM_WARD');
    const [testSearchTerm, setTestSearchTerm] = useState('');
    const [testCategoryFilter, setTestCategoryFilter] = useState('All');
    const [medSearchTerm, setMedSearchTerm] = useState('');
    const [consSearchTerm, setConsSearchTerm] = useState('');
    const [customTestInput, setCustomTestInput] = useState('');
    const [billingMedicines, setBillingMedicines] = useState<any[]>([]);
    const [billingMedicinesCache, setBillingMedicinesCache] = useState<Record<string, any>>({});
    const [isMedicinesLoading, setIsMedicinesLoading] = useState(false);
    const [customConsInput, setCustomConsInput] = useState('');
    const [masterDiagnosticTests, setMasterDiagnosticTests] = useState<any[]>([]);

    const [surgeryFormData, setSurgeryFormData] = useState({
        packageName: '',
        category: '',
        packagePrice: '',
        includedDays: '1',
        includedRoomType: 'General Ward',
        selectedWardId: '',
        includedConsumablesLimit: '',
        includedMedicinesLimit: '',
        inclusions: '',
        exclusions: '',
        description: '',
        isActive: true
    });

    // Delete confirm state
    const [deleteTarget, setDeleteTarget] = useState<{ id: string; type: 'SURGERY' | 'DIAGNOSTIC' } | null>(null);
    const [isDeleting, setIsDeleting] = useState(false);

    // Inline validation errors for surgery form
    const [surgeryFormErrors, setSurgeryFormErrors] = useState<{ packageName?: string; packagePrice?: string; category?: string }>({});

    // Fetch diagnostic packages
    const fetchDiagPackages = async () => {
        setDiagLoading(true);
        try {
            const res = await fetch('/api/packages');
            const result = await res.json();
            if (result.success) {
                setDiagPackages(result.data || []);
            }
        } catch (error) {
            console.error('Error fetching diagnostic packages:', error);
        } finally {
            setDiagLoading(false);
        }
    };

    // Fetch surgery packages
    const fetchSurgeryPackages = async () => {
        setSurgeryLoading(true);
        try {
            const res = await fetch('/api/surgery-packages');
            const result = await res.json();
            if (result.success) {
                setSurgeryPackages(result.data || []);
            }
        } catch (error) {
            console.error('Error fetching surgery packages:', error);
        } finally {
            setSurgeryLoading(false);
        }
    };

    // Hospital Wards & Room Types from Database
    const [hospitalWards, setHospitalWards] = useState<any[]>([]);

    const fetchWards = async () => {
        try {
            const res = await fetch('/api/wards');
            if (res.ok) {
                const data = await res.json();
                setHospitalWards(Array.isArray(data) ? data : []);
            }
        } catch (e) {
            console.warn('Could not load wards:', e);
        }
    };

    // Fetch Master Diagnostic Tests
    const fetchDiagnosticTests = async () => {
        try {
            const res = await fetch('/api/admin/diagnostics');
            if (res.ok) {
                const data = await res.json();
                if (data.success && Array.isArray(data.data)) {
                    setMasterDiagnosticTests(data.data);
                }
            }
        } catch (e) {
            console.warn('Could not load diagnostic tests master:', e);
        }
    };

    // Fetch Billing Medicines Live from Billing Master
    const fetchBillingMedicines = async (search = '') => {
        try {
            setIsMedicinesLoading(true);
            const url = search.trim()
                ? `/api/pharmacy/medicines?search=${encodeURIComponent(search.trim())}&_t=${Date.now()}`
                : `/api/pharmacy/medicines?_t=${Date.now()}`;
            const res = await fetch(url);
            if (res.ok) {
                const data = await res.json();
                if (data.success && Array.isArray(data.data)) {
                    setBillingMedicines(data.data);
                    setBillingMedicinesCache(prev => {
                        const next = { ...prev };
                        data.data.forEach((item: any) => {
                            if (item.itemName) {
                                next[item.itemName.trim().toLowerCase()] = item;
                            }
                        });
                        return next;
                    });
                }
            }
        } catch (e) {
            console.warn('Could not load billing medicines:', e);
        } finally {
            setIsMedicinesLoading(false);
        }
    };

    const fetchAll = () => {
        fetchDiagPackages();
        fetchSurgeryPackages();
        fetchWards();
        fetchDiagnosticTests();
        fetchBillingMedicines();
    };

    useEffect(() => {
        fetchAll();
    }, []);

    // ESC key: close modals or go back to dashboard
    useEffect(() => {
        const handleEsc = (e: KeyboardEvent) => {
            if (e.key !== 'Escape') return;
            e.stopImmediatePropagation();
            if (isSurgeryModalOpen) {
                setIsSurgeryModalOpen(false);
            } else if (isDiagModalOpen) {
                setIsDiagModalOpen(false);
            } else if (deleteTarget) {
                setDeleteTarget(null);
            } else {
                router.push('/dashboard');
            }
        };
        window.addEventListener('keydown', handleEsc, true);
        return () => window.removeEventListener('keydown', handleEsc, true);
    }, [isSurgeryModalOpen, isDiagModalOpen, deleteTarget, router]);

    // Live debounced search for billing medicines
    useEffect(() => {
        const timer = setTimeout(() => {
            fetchBillingMedicines(medSearchTerm);
        }, 300);
        return () => clearTimeout(timer);
    }, [medSearchTerm]);

    // Available Room Types dynamically derived from Hospital Wards & Rooms
    const availableRoomTypes = useMemo(() => {
        const set = new Set<string>();
        hospitalWards.forEach(w => {
            if (w.wardType && w.wardType.trim()) set.add(w.wardType.trim());
            if (w.rooms && Array.isArray(w.rooms)) {
                w.rooms.forEach((r: any) => {
                    if (r.roomType && r.roomType.trim()) set.add(r.roomType.trim());
                });
            }
        });
        if (set.size === 0) {
            set.add('GENERAL');
            set.add('ICU');
            set.add('SEMI-PRIVATE');
            set.add('PRIVATE');
        }
        return Array.from(set);
    }, [hospitalWards]);

    // Categories strictly loaded from Database + user additions (No hardcoded values)
    const [customSurgeryCategories, setCustomSurgeryCategories] = useState<string[]>([]);
    const [isAddingSurgeryCategory, setIsAddingSurgeryCategory] = useState(false);
    const [newSurgeryCategoryInput, setNewSurgeryCategoryInput] = useState('');

    const allSurgeryCategories = useMemo(() => {
        const set = new Set<string>();
        surgeryPackages.forEach(p => { if (p.category && p.category.trim()) set.add(p.category.trim()); });
        customSurgeryCategories.forEach(c => { if (c && c.trim()) set.add(c.trim()); });
        return Array.from(set);
    }, [customSurgeryCategories, surgeryPackages]);

    const [customDiagCategories, setCustomDiagCategories] = useState<string[]>([]);
    const [isAddingDiagCategory, setIsAddingDiagCategory] = useState(false);
    const [newDiagCategoryInput, setNewDiagCategoryInput] = useState('');

    const allDiagCategories = useMemo(() => {
        const set = new Set<string>();
        diagPackages.forEach(p => { if (p.category && p.category.trim()) set.add(p.category.trim()); });
        customDiagCategories.forEach(c => { if (c && c.trim()) set.add(c.trim()); });
        return Array.from(set);
    }, [customDiagCategories, diagPackages]);

    // Handle adding custom surgery category
    const handleAddSurgeryCategory = () => {
        const cat = newSurgeryCategoryInput.trim();
        if (!cat) {
            toast.error('Please enter a category name');
            return;
        }
        if (!customSurgeryCategories.includes(cat)) {
            setCustomSurgeryCategories(prev => [...prev, cat]);
        }
        setSurgeryFormData(prev => ({ ...prev, category: cat }));
        setIsAddingSurgeryCategory(false);
        setNewSurgeryCategoryInput('');
        toast.success(`Category "${cat}" added and selected`);
    };

    // Handle adding custom diagnostic category
    const handleAddDiagCategory = () => {
        const cat = newDiagCategoryInput.trim();
        if (!cat) {
            toast.error('Please enter a category name');
            return;
        }
        if (!customDiagCategories.includes(cat)) {
            setCustomDiagCategories(prev => [...prev, cat]);
        }
        setDiagFormData(prev => ({ ...prev, category: cat }));
        setIsAddingDiagCategory(false);
        setNewDiagCategoryInput('');
        toast.success(`Category "${cat}" added and selected`);
    };

    // Open Diagnostic Add Modal
    const handleOpenDiagAdd = () => {
        setEditingDiagPackage(null);
        const hasExisting = allDiagCategories.length > 0;
        setIsAddingDiagCategory(!hasExisting);
        setNewDiagCategoryInput('');
        setDiagFormData({
            packageName: '',
            category: hasExisting ? allDiagCategories[0] : '',
            price: '',
            testsIncluded: '',
            description: '',
            isActive: true
        });
        setIsDiagModalOpen(true);
    };

    // Open Diagnostic Edit Modal
    const handleOpenDiagEdit = (pkg: MedicalPackage) => {
        setEditingDiagPackage(pkg);
        setIsAddingDiagCategory(false);
        setNewDiagCategoryInput('');
        setDiagFormData({
            packageName: pkg.packageName,
            category: pkg.category,
            price: pkg.price.toString(),
            testsIncluded: pkg.testsIncluded || '',
            description: pkg.description || '',
            isActive: Boolean(pkg.isActive)
        });
        setIsDiagModalOpen(true);
    };

    // Inclusion & Exclusion Helpers for Interactive Multi-Select
    const currentInclusionsList = useMemo(() => {
        return surgeryFormData.inclusions
            ? surgeryFormData.inclusions.split(',').map(s => s.trim()).filter(Boolean)
            : [];
    }, [surgeryFormData.inclusions]);

    const isItemIncluded = (name: string) => {
        return currentInclusionsList.some(item => item.toLowerCase() === name.trim().toLowerCase());
    };

    const toggleInclusionItem = (name: string) => {
        const trimmed = name.trim();
        if (!trimmed) return;
        const exists = currentInclusionsList.some(item => item.toLowerCase() === trimmed.toLowerCase());
        let nextList: string[];
        if (exists) {
            nextList = currentInclusionsList.filter(item => item.toLowerCase() !== trimmed.toLowerCase());
        } else {
            nextList = [...currentInclusionsList, trimmed];
        }
        setSurgeryFormData(prev => ({ ...prev, inclusions: nextList.join(', ') }));
    };

    const removeInclusionItem = (name: string) => {
        const nextList = currentInclusionsList.filter(item => item.toLowerCase() !== name.trim().toLowerCase());
        setSurgeryFormData(prev => ({ ...prev, inclusions: nextList.join(', ') }));
    };

    const currentExclusionsList = useMemo(() => {
        return surgeryFormData.exclusions
            ? surgeryFormData.exclusions.split(',').map(s => s.trim()).filter(Boolean)
            : [];
    }, [surgeryFormData.exclusions]);

    const isItemExcluded = (name: string) => {
        return currentExclusionsList.some(item => item.toLowerCase() === name.trim().toLowerCase());
    };

    const toggleExclusionItem = (name: string) => {
        const trimmed = name.trim();
        if (!trimmed) return;
        const exists = currentExclusionsList.some(item => item.toLowerCase() === trimmed.toLowerCase());
        let nextList: string[];
        if (exists) {
            nextList = currentExclusionsList.filter(item => item.toLowerCase() !== trimmed.toLowerCase());
        } else {
            nextList = [...currentExclusionsList, trimmed];
        }
        setSurgeryFormData(prev => ({ ...prev, exclusions: nextList.join(', ') }));
    };

    // Diagnostic Tests Filtering
    const testCategories = useMemo(() => {
        const set = new Set<string>();
        masterDiagnosticTests.forEach(t => {
            if (t.category && t.category.trim()) set.add(t.category.trim());
        });
        return ['All', ...Array.from(set)];
    }, [masterDiagnosticTests]);

    const filteredDiagnosticTests = useMemo(() => {
        return masterDiagnosticTests.filter(t => {
            const matchesCategory = testCategoryFilter === 'All' || t.category === testCategoryFilter;
            const matchesSearch = !testSearchTerm.trim() ||
                (t.testName && t.testName.toLowerCase().includes(testSearchTerm.toLowerCase())) ||
                (t.testCode && t.testCode.toLowerCase().includes(testSearchTerm.toLowerCase()));
            return matchesCategory && matchesSearch;
        });
    }, [masterDiagnosticTests, testCategoryFilter, testSearchTerm]);

    // Medicines Filtering from Billing Master
    const filteredMedicines = useMemo(() => {
        if (!medSearchTerm.trim()) return billingMedicines;
        const query = medSearchTerm.toLowerCase();
        return billingMedicines.filter(m =>
            (m.itemName && m.itemName.toLowerCase().includes(query)) ||
            (m.genericName && m.genericName.toLowerCase().includes(query)) ||
            (m.itemCode && m.itemCode.toLowerCase().includes(query))
        );
    }, [billingMedicines, medSearchTerm]);

    // Consumables Filtering
    const filteredConsumables = useMemo(() => {
        if (!consSearchTerm.trim()) return STANDARD_SURGERY_CONSUMABLES;
        const query = consSearchTerm.toLowerCase();
        return STANDARD_SURGERY_CONSUMABLES.filter(c =>
            c.name.toLowerCase().includes(query) || c.category.toLowerCase().includes(query)
        );
    }, [consSearchTerm]);

    // Selected counts for badges
    const selectedTestsCount = useMemo(() => {
        return currentInclusionsList.filter(item =>
            masterDiagnosticTests.some(t => t.testName?.toLowerCase() === item.toLowerCase())
        ).length;
    }, [currentInclusionsList, masterDiagnosticTests]);

    const selectedMedsList = useMemo(() => {
        return currentInclusionsList.filter(item => {
            const key = item.toLowerCase();
            return billingMedicinesCache[key] || billingMedicines.some(m => (m.itemName || '').toLowerCase() === key);
        });
    }, [currentInclusionsList, billingMedicines, billingMedicinesCache]);

    const selectedMedsCount = selectedMedsList.length;

    const selectedConsCount = useMemo(() => {
        return currentInclusionsList.filter(item =>
            STANDARD_SURGERY_CONSUMABLES.some(c => c.name.toLowerCase() === item.toLowerCase())
        ).length;
    }, [currentInclusionsList]);

    // Open Surgery Add Modal
    const handleOpenSurgeryAdd = () => {
        setEditingSurgeryPackage(null);
        const hasExisting = allSurgeryCategories.length > 0;
        setIsAddingSurgeryCategory(!hasExisting);
        setNewSurgeryCategoryInput('');
        setSurgeryModalTab('ROOM_WARD');
        setTestSearchTerm('');
        setTestCategoryFilter('All');
        setMedSearchTerm('');
        setConsSearchTerm('');
        setCustomTestInput('');
                setCustomConsInput('');
        setSurgeryFormData({
            packageName: '',
            category: hasExisting ? allSurgeryCategories[0] : '',
            packagePrice: '',
            includedDays: '1',
            includedRoomType: availableRoomTypes[0] || 'GENERAL',
            selectedWardId: hospitalWards[0]?.id?.toString() || '',
            includedConsumablesLimit: '',
            includedMedicinesLimit: '',
            inclusions: '',
            exclusions: '',
            description: '',
            isActive: true
        });
        setIsSurgeryModalOpen(true);
    };

    // Open Surgery Edit Modal
    const handleOpenSurgeryEdit = (pkg: SurgeryPackage) => {
        setEditingSurgeryPackage(pkg);
        setIsAddingSurgeryCategory(false);
        setNewSurgeryCategoryInput('');
        setSurgeryModalTab('ROOM_WARD');
        setTestSearchTerm('');
        setTestCategoryFilter('All');
        setMedSearchTerm('');
        setConsSearchTerm('');
        setCustomTestInput('');
        setCustomConsInput('');
        const matchingWard = hospitalWards.find(w =>
            w.wardType?.toUpperCase() === pkg.includedRoomType?.toUpperCase() ||
            w.name?.toUpperCase() === pkg.includedRoomType?.toUpperCase()
        );
        setSurgeryFormData({
            packageName: pkg.packageName,
            category: pkg.category,
            packagePrice: pkg.packagePrice.toString(),
            includedDays: pkg.includedDays?.toString() || '1',
            includedRoomType: pkg.includedRoomType || availableRoomTypes[0] || 'GENERAL',
            selectedWardId: matchingWard ? matchingWard.id.toString() : (hospitalWards[0]?.id?.toString() || ''),
            includedConsumablesLimit: pkg.includedConsumablesLimit ? pkg.includedConsumablesLimit.toString() : '',
            includedMedicinesLimit: pkg.includedMedicinesLimit ? pkg.includedMedicinesLimit.toString() : '',
            inclusions: pkg.inclusions || '',
            exclusions: pkg.exclusions || '',
            description: pkg.description || '',
            isActive: Boolean(pkg.isActive)
        });
        setIsSurgeryModalOpen(true);
    };

    // Save Diagnostic Package
    const handleSaveDiagPackage = async (e: React.FormEvent) => {
        e.preventDefault();
        const finalCategory = diagFormData.category.trim();

        if (!diagFormData.packageName.trim()) {
            toast.error('Please enter a package name');
            return;
        }

        if (!finalCategory) {
            toast.error('Please specify a category');
            return;
        }

        const priceNum = parseFloat(diagFormData.price);
        if (isNaN(priceNum) || priceNum < 0) {
            toast.error('Please enter a valid price');
            return;
        }

        setDiagSaving(true);
        try {
            const payload = {
                packageName: diagFormData.packageName.trim(),
                category: finalCategory,
                price: priceNum,
                testsIncluded: diagFormData.testsIncluded.trim(),
                description: diagFormData.description.trim(),
                isActive: diagFormData.isActive
            };

            const url = editingDiagPackage ? `/api/packages/${editingDiagPackage.id}` : '/api/packages';
            const method = editingDiagPackage ? 'PUT' : 'POST';

            const res = await fetch(url, {
                method,
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(payload)
            });

            const result = await res.json();
            if (result.success) {
                toast.success(editingDiagPackage ? 'Package updated' : 'Package created & added to requisitions');
                setIsDiagModalOpen(false);
                fetchDiagPackages();
            } else {
                toast.error(result.error || 'Failed to save package');
            }
        } catch {
            toast.error('Network error saving package');
        } finally {
            setDiagSaving(false);
        }
    };

    // Save Surgery Package
    const handleSaveSurgeryPackage = async (e: React.FormEvent) => {
        e.preventDefault();
        const finalCategory = surgeryFormData.category.trim();

        if (!surgeryFormData.packageName.trim()) {
            toast.error('Please enter surgery package name');
            return;
        }

        if (!finalCategory) {
            toast.error('Please specify a category');
            return;
        }

        const priceNum = parseFloat(surgeryFormData.packagePrice);
        if (isNaN(priceNum) || priceNum < 0) {
            toast.error('Please enter a valid agreed package price');
            return;
        }

        setSurgerySaving(true);
        try {
            const payload = {
                packageName: surgeryFormData.packageName.trim(),
                category: finalCategory,
                packagePrice: priceNum,
                includedDays: parseInt(surgeryFormData.includedDays) || 1,
                includedRoomType: surgeryFormData.includedRoomType,
                includedConsumablesLimit: parseFloat(surgeryFormData.includedConsumablesLimit) || 0,
                includedMedicinesLimit: parseFloat(surgeryFormData.includedMedicinesLimit) || 0,
                inclusions: surgeryFormData.inclusions.trim(),
                exclusions: surgeryFormData.exclusions.trim(),
                description: surgeryFormData.description.trim(),
                isActive: surgeryFormData.isActive
            };

            const url = editingSurgeryPackage ? `/api/surgery-packages/${editingSurgeryPackage.id}` : '/api/surgery-packages';
            const method = editingSurgeryPackage ? 'PUT' : 'POST';

            const res = await fetch(url, {
                method,
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(payload)
            });

            const result = await res.json();
            if (result.success) {
                toast.success(editingSurgeryPackage ? 'Surgery package updated' : 'Predefined Surgery Package created');
                setIsSurgeryModalOpen(false);
                fetchSurgeryPackages();
            } else {
                toast.error(result.error || 'Failed to save surgery package');
            }
        } catch {
            toast.error('Network error saving surgery package');
        } finally {
            setSurgerySaving(false);
        }
    };

    // Confirm Delete
    const handleDeleteConfirmed = async () => {
        if (!deleteTarget) return;
        setIsDeleting(true);
        try {
            const url = deleteTarget.type === 'SURGERY'
                ? `/api/surgery-packages/${deleteTarget.id}`
                : `/api/packages/${deleteTarget.id}`;

            const res = await fetch(url, { method: 'DELETE' });
            const result = await res.json();
            if (result.success) {
                toast.success('Package deleted');
                setDeleteTarget(null);
                if (deleteTarget.type === 'SURGERY') {
                    fetchSurgeryPackages();
                } else {
                    fetchDiagPackages();
                }
            } else {
                toast.error(result.error || 'Failed to delete package');
            }
        } catch {
            toast.error('Error deleting package');
        } finally {
            setIsDeleting(false);
        }
    };

    // Filter categories & packages
    const currentList = activeTab === 'SURGERY' ? surgeryPackages : diagPackages;
    const allCategories = ['All', ...Array.from(new Set(currentList.map(p => p.category).filter(Boolean)))];

    const filteredList = currentList.filter(pkg => {
        const matchesCategory = selectedCategory === 'All' || pkg.category === selectedCategory;
        const searchLower = searchTerm.toLowerCase();
        const matchesSearch =
            pkg.packageName.toLowerCase().includes(searchLower) ||
            pkg.category.toLowerCase().includes(searchLower) ||
            (activeTab === 'SURGERY'
                ? ((pkg as SurgeryPackage).inclusions && (pkg as SurgeryPackage).inclusions.toLowerCase().includes(searchLower))
                : ((pkg as MedicalPackage).testsIncluded && (pkg as MedicalPackage).testsIncluded.toLowerCase().includes(searchLower)));
        return matchesCategory && matchesSearch;
    });

    const isGlobalLoading = activeTab === 'SURGERY' ? surgeryLoading : diagLoading;

    return (
        <div className="min-h-screen bg-slate-50 flex flex-col font-sans">
            <StandardHeader onSync={fetchAll} isSyncing={diagLoading || surgeryLoading} />

            <main className="flex-1 max-w-7xl w-full mx-auto p-4 sm:p-6 space-y-4">
                {/* Header Strip */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white p-4 rounded-none shadow-[0_2px_10px_rgba(0,0,0,0.04)] border border-slate-300">
                    <div className="flex items-center gap-3">
                        <Link
                            href="/dashboard"
                            className="p-2 text-slate-600 hover:text-slate-900 bg-slate-100 hover:bg-slate-200 rounded-none transition-all shadow-2xs cursor-pointer"
                            title="Back to Dashboard"
                        >
                            <ArrowLeft size={18} />
                        </Link>
                        <div>
                            <div className="flex items-center gap-2">
                                <h1 className="text-xl font-bold text-slate-900 tracking-tight">Surgery Billing Packages Master</h1>
                                <span className="bg-rose-100 text-rose-800 border border-rose-300 px-2 py-0.5 rounded-none text-xs font-bold shadow-2xs">
                                    {surgeryPackages.length} Surgery Packages
                                </span>
                            </div>
                            <p className="text-slate-500 text-xs font-medium mt-0.5">
                                Add & Manage Predefined Surgery Billing Packages & Inclusions
                            </p>
                        </div>
                    </div>
                    <div className="flex items-center gap-2">
                        <button
                            onClick={fetchAll}
                            disabled={isGlobalLoading}
                            className="p-2 bg-slate-100 hover:bg-slate-200 text-slate-700 hover:text-slate-900 rounded-none border border-slate-300 shadow-2xs transition-colors cursor-pointer"
                            title="Refresh Packages"
                        >
                            <RefreshCw size={15} className={isGlobalLoading ? 'animate-spin' : ''} />
                        </button>
                        <button
                            onClick={handleOpenSurgeryAdd}
                            className="px-3.5 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-none text-xs font-bold transition flex items-center gap-1.5 shadow-2xs cursor-pointer"
                        >
                            <Plus size={14} />
                            <span>Add Surgery Package</span>
                        </button>
                    </div>
                </div>

                {/* Tab Switcher */}
                <div className="flex border-b border-slate-300 bg-white">
                    <button
                        onClick={() => { setActiveTab('SURGERY'); setSelectedCategory('All'); }}
                        className="px-5 py-2.5 text-xs font-bold transition-all border-b-2 border-rose-600 text-rose-700 bg-rose-50/40 flex items-center gap-2 cursor-pointer"
                    >
                        <Scissors size={14} className="text-rose-600" />
                        <span>Surgery Billing Packages</span>
                        <span className="ml-1 px-1.5 py-0.2 text-[10px] bg-rose-100 text-rose-800 rounded-none font-bold">
                            {surgeryPackages.length}
                        </span>
                    </button>
                </div>

                {/* Filter & Search Bar */}
                <div className="bg-white border border-slate-300 shadow-2xs rounded-none p-3 flex flex-col md:flex-row gap-3 items-stretch md:items-center justify-between">
                    <div className="flex flex-wrap gap-1.5 items-center">
                        <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider flex items-center gap-1 mr-1">
                            <Filter size={12} /> Category:
                        </span>
                        {allCategories.map(cat => (
                            <button
                                key={cat}
                                onClick={() => setSelectedCategory(cat)}
                                className={`px-2.5 py-1 text-xs font-bold rounded-none border transition-colors cursor-pointer ${
                                    selectedCategory === cat
                                        ? 'bg-slate-900 text-white border-slate-900 shadow-2xs'
                                        : 'bg-slate-50 text-slate-700 border-slate-300 hover:bg-slate-100'
                                }`}
                            >
                                {cat}
                            </button>
                        ))}
                    </div>

                    <div className="relative min-w-[240px]">
                        <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                        <input
                            type="text"
                            value={searchTerm}
                            onChange={(e) => setSearchTerm(e.target.value)}
                            placeholder="Search by package name or category..."
                            className="w-full pl-8 pr-3 py-1.5 text-xs bg-slate-50 border border-slate-300 rounded-none focus:outline-none focus:border-blue-500 focus:bg-white text-slate-900"
                        />
                        {searchTerm && (
                            <button onClick={() => setSearchTerm('')} className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600">
                                <X size={12} />
                            </button>
                        )}
                    </div>
                </div>

                {/* Content Cards Grid */}
                {isGlobalLoading ? (
                    <div className="py-20 text-center bg-white border border-slate-300 shadow-2xs rounded-none">
                        <Loader2 size={28} className="animate-spin text-blue-600 mx-auto mb-2" />
                        <p className="text-xs font-bold text-slate-600 uppercase tracking-wider">Loading Packages...</p>
                    </div>
                ) : filteredList.length === 0 ? (
                    <div className="py-16 text-center bg-white border border-dashed border-slate-300 rounded-none p-6">
                        <Package size={36} className="text-slate-300 mx-auto mb-2" />
                        <h4 className="text-sm font-bold text-slate-800">No Packages Found</h4>
                        <p className="text-xs text-slate-500 mt-1 max-w-sm mx-auto">
                            {searchTerm || selectedCategory !== 'All'
                                ? 'No packages match your search criteria.'
                                : 'Get started by creating your first package using the button below.'}
                        </p>
                        <button
                            onClick={activeTab === 'SURGERY' ? handleOpenSurgeryAdd : handleOpenDiagAdd}
                            className="mt-4 px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-none text-xs font-bold transition shadow-2xs inline-flex items-center gap-1.5 cursor-pointer"
                        >
                            <Plus size={14} /> Create Package
                        </button>
                    </div>
                ) : activeTab === 'SURGERY' ? (
                    /* Surgery Packages Grid */
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        {(filteredList as SurgeryPackage[]).map(pkg => {
                            const inclusions = pkg.inclusions
                                ? pkg.inclusions.split(',').map(s => s.trim()).filter(Boolean)
                                : [];
                            const exclusions = pkg.exclusions
                                ? pkg.exclusions.split(',').map(s => s.trim()).filter(Boolean)
                                : [];

                            return (
                                <div
                                    key={pkg.id}
                                    className="bg-white border border-slate-300 shadow-2xs hover:shadow-md transition-shadow flex flex-col justify-between rounded-none overflow-hidden group"
                                >
                                    <div>
                                        {/* Card Header */}
                                        <div className="p-3.5 border-b border-slate-200 bg-slate-50/80 flex items-start justify-between gap-3">
                                            <div className="flex-1">
                                                <div className="flex items-center gap-2 mb-1 flex-wrap">
                                                    <span className="px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-wider bg-rose-100 text-rose-800 border border-rose-300 shadow-2xs flex items-center gap-1">
                                                        <Scissors size={10} /> {pkg.category}
                                                    </span>
                                                    {Boolean(pkg.isActive) ? (
                                                        <span className="text-[9px] font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 px-1.5 py-0.2">
                                                            Active for Billing
                                                        </span>
                                                    ) : (
                                                        <span className="text-[9px] font-bold text-slate-500 bg-slate-100 border border-slate-300 px-1.5 py-0.2">
                                                            Inactive
                                                        </span>
                                                    )}
                                                </div>
                                                <h4 className="font-bold text-slate-900 text-base group-hover:text-rose-700 transition-colors">
                                                    {pkg.packageName}
                                                </h4>
                                                {pkg.description && (
                                                    <p className="text-xs text-slate-500 mt-1 line-clamp-2">
                                                        {pkg.description}
                                                    </p>
                                                )}
                                            </div>
                                            <div className="text-right">
                                                <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Agreed Price</span>
                                                <span className="font-mono text-xl font-black text-rose-700 block">
                                                    ₹{Number(pkg.packagePrice).toLocaleString('en-IN')}
                                                </span>
                                            </div>
                                        </div>

                                        {/* Package Allowances Matrix */}
                                        <div className="grid grid-cols-2 divide-x divide-slate-200 border-b border-slate-200 bg-slate-100/60 text-xs">
                                            <div className="p-2 text-center">
                                                <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Room Stay</span>
                                                <span className="font-bold text-slate-800">
                                                    {pkg.includedDays} Day{pkg.includedDays !== 1 ? 's' : ''}
                                                </span>
                                                <span className="text-[10px] text-slate-500 block truncate">{pkg.includedRoomType || 'General Ward'}</span>
                                            </div>
                                            <div className="p-2 text-center">
                                                <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Medicines</span>
                                                <span className="font-bold text-slate-800">
                                                    {Number(pkg.includedMedicinesLimit) > 0 ? `₹${Number(pkg.includedMedicinesLimit).toLocaleString('en-IN')}` : 'Routine'}
                                                </span>
                                                <span className="text-[10px] text-emerald-600 block font-semibold">Included</span>
                                            </div>
                                        </div>

                                        {/* Inclusions & Exclusions */}
                                        <div className="p-3 space-y-2.5">
                                            {inclusions.length > 0 && (
                                                <div>
                                                    <p className="text-[10px] font-bold text-emerald-700 uppercase tracking-wider mb-1 flex items-center gap-1">
                                                        <CheckCircle size={11} className="text-emerald-600" /> Package Inclusions:
                                                    </p>
                                                    <div className="flex flex-wrap gap-1">
                                                        {inclusions.map((item, idx) => (
                                                            <span
                                                                key={idx}
                                                                className="text-[11px] font-medium bg-emerald-50 border border-emerald-200 text-emerald-900 px-2 py-0.5 rounded-none"
                                                            >
                                                                {item}
                                                            </span>
                                                        ))}
                                                    </div>
                                                </div>
                                            )}

                                            {exclusions.length > 0 && (
                                                <div>
                                                    <p className="text-[10px] font-bold text-amber-700 uppercase tracking-wider mb-1 flex items-center gap-1">
                                                        <AlertTriangle size={11} className="text-amber-600" /> Exclusions / Extra Charges:
                                                    </p>
                                                    <div className="flex flex-wrap gap-1">
                                                        {exclusions.map((item, idx) => (
                                                            <span
                                                                key={idx}
                                                                className="text-[11px] font-medium bg-amber-50 border border-amber-200 text-amber-900 px-2 py-0.5 rounded-none"
                                                            >
                                                                {item}
                                                            </span>
                                                        ))}
                                                    </div>
                                                </div>
                                            )}
                                        </div>
                                    </div>

                                    {/* Footer Actions */}
                                    <div className="p-2.5 bg-slate-50 border-t border-slate-200 flex items-center justify-between">
                                        <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider flex items-center gap-1">
                                            <ShieldCheck size={13} className="text-blue-600" /> Agreed Package Rate
                                        </span>
                                        <div className="flex items-center gap-1.5">
                                            <button
                                                onClick={() => handleOpenSurgeryEdit(pkg)}
                                                className="px-2.5 py-1 bg-white hover:bg-blue-600 text-slate-700 hover:text-white rounded-none text-xs font-bold border border-slate-300 transition-colors shadow-2xs flex items-center gap-1 cursor-pointer"
                                            >
                                                <Edit2 size={12} />
                                                <span>Edit</span>
                                            </button>
                                            <button
                                                onClick={() => setDeleteTarget({ id: pkg.id, type: 'SURGERY' })}
                                                className="px-2.5 py-1 bg-white hover:bg-rose-600 text-rose-700 hover:text-white rounded-none text-xs font-bold border border-rose-200 transition-colors shadow-2xs flex items-center gap-1 cursor-pointer"
                                            >
                                                <Trash2 size={12} />
                                                <span>Delete</span>
                                            </button>
                                        </div>
                                    </div>
                                </div>
                            );
                        })}
                    </div>
                ) : (
                    /* Diagnostic Packages Grid */
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                        {(filteredList as MedicalPackage[]).map(pkg => {
                            const testsList = pkg.testsIncluded
                                ? pkg.testsIncluded.split(',').map(s => s.trim()).filter(Boolean)
                                : [];

                            return (
                                <div
                                    key={pkg.id}
                                    className="bg-white border border-slate-300 shadow-2xs hover:shadow-md transition-shadow flex flex-col justify-between rounded-none overflow-hidden group"
                                >
                                    <div>
                                        <div className="p-3.5 border-b border-slate-200 bg-slate-50/70 flex items-start justify-between gap-2">
                                            <div className="flex-1">
                                                <div className="flex items-center gap-1.5 mb-1">
                                                    <span className="px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-wider border shadow-2xs bg-blue-100 text-blue-800 border-blue-300">
                                                        {pkg.category}
                                                    </span>
                                                    {Boolean(pkg.isActive) ? (
                                                        <span className="text-[9px] font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 px-1.5 py-0.2">
                                                            Active
                                                        </span>
                                                    ) : (
                                                        <span className="text-[9px] font-bold text-slate-500 bg-slate-100 border border-slate-300 px-1.5 py-0.2">
                                                            Inactive
                                                        </span>
                                                    )}
                                                </div>
                                                <h4 className="font-bold text-slate-900 text-sm group-hover:text-blue-700 transition-colors">
                                                    {pkg.packageName}
                                                </h4>
                                            </div>
                                            <div className="text-right">
                                                <span className="font-mono text-base font-extrabold text-blue-900 block">
                                                    ₹{Number(pkg.price).toLocaleString('en-IN')}
                                                </span>
                                            </div>
                                        </div>

                                        <div className="p-3.5 space-y-2.5">
                                            {pkg.description && (
                                                <p className="text-xs text-slate-600 line-clamp-2">
                                                    {pkg.description}
                                                </p>
                                            )}

                                            <div>
                                                <p className="text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-1.5">
                                                    Tests & Procedures Included:
                                                </p>
                                                {testsList.length > 0 ? (
                                                    <div className="flex flex-wrap gap-1">
                                                        {testsList.map((test, idx) => (
                                                            <span
                                                                key={idx}
                                                                className="text-[11px] font-medium bg-slate-100 border border-slate-300 text-slate-800 px-2 py-0.5 rounded-none"
                                                            >
                                                                {test}
                                                            </span>
                                                        ))}
                                                    </div>
                                                ) : (
                                                    <span className="text-[11px] text-slate-400 italic">No specific tests listed</span>
                                                )}
                                            </div>
                                        </div>
                                    </div>

                                    <div className="p-3 bg-slate-50 border-t border-slate-200 flex items-center justify-between">
                                        <span className="text-[10px] font-bold text-emerald-800 bg-emerald-50 border border-emerald-200 px-1.5 py-0.5 rounded-none">
                                            Ready in OP/IP
                                        </span>
                                        <div className="flex items-center gap-1.5">
                                            <button
                                                onClick={() => handleOpenDiagEdit(pkg)}
                                                className="px-2.5 py-1 bg-white hover:bg-blue-600 text-slate-700 hover:text-white rounded-none text-xs font-bold border border-slate-300 transition-colors shadow-2xs flex items-center gap-1 cursor-pointer"
                                            >
                                                <Edit2 size={12} />
                                                <span>Edit</span>
                                            </button>
                                            <button
                                                onClick={() => setDeleteTarget({ id: pkg.id, type: 'DIAGNOSTIC' })}
                                                className="px-2.5 py-1 bg-white hover:bg-rose-600 text-rose-700 hover:text-white rounded-none text-xs font-bold border border-rose-200 transition-colors shadow-2xs flex items-center gap-1 cursor-pointer"
                                            >
                                                <Trash2 size={12} />
                                                <span>Delete</span>
                                            </button>
                                        </div>
                                    </div>
                                </div>
                            );
                        })}
                    </div>
                )}
            </main>
            {/* ── Modal: Surgery Package (Interactive Multi-Select Interface) ── */}
            {isSurgeryModalOpen && (
                <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs z-50 flex items-center justify-center p-2 sm:p-4 animate-in fade-in duration-200">
                    <div className="bg-white rounded-none w-full max-w-5xl max-h-[92vh] shadow-2xl flex flex-col border border-slate-400 overflow-hidden my-auto">
                        
                        {/* Modal Top Header */}
                        <div className="px-5 py-3 border-b border-slate-300 flex justify-between items-center bg-slate-100 shrink-0">
                            <div>
                                <div className="flex items-center gap-2">
                                    <h3 className="font-bold text-sm text-slate-900">
                                        {editingSurgeryPackage ? 'Edit Surgery Billing Package' : 'Create Predefined Surgery Package'}
                                    </h3>
                                    <span className="px-2 py-0.5 text-[10px] font-bold bg-rose-100 text-rose-800 border border-rose-200">
                                        Surgery Package Builder
                                    </span>
                                </div>
                                <p className="text-[10px] text-slate-600 font-bold uppercase tracking-wider mt-0.5">
                                    Interactive Selection for Room & Ward, Master Diagnostic Tests, & Medicines
                                </p>
                            </div>
                            <button
                                onClick={() => setIsSurgeryModalOpen(false)}
                                className="w-7 h-7 rounded-none bg-slate-200 hover:bg-slate-300 text-slate-700 flex items-center justify-center border border-slate-300 cursor-pointer transition-colors"
                            >
                                <X size={14} />
                            </button>
                        </div>

                        {/* Interactive Selection Navigation Tabs */}
                        <div className="bg-slate-50 border-b border-slate-200 px-3 py-1.5 flex flex-wrap gap-1 shrink-0 overflow-x-auto">
                            <button
                                type="button"
                                onClick={() => setSurgeryModalTab('ROOM_WARD')}
                                className={`px-3 py-1.5 text-xs font-bold rounded-none flex items-center gap-1.5 cursor-pointer transition-all ${
                                    surgeryModalTab === 'ROOM_WARD'
                                        ? 'bg-rose-600 text-white shadow-xs'
                                        : 'bg-white text-slate-700 hover:bg-slate-200 border border-slate-300'
                                }`}
                            >
                                <Building2 size={13} />
                                <span>1. Room & Ward</span>
                                <span className={`text-[10px] px-1 py-0.2 rounded-none font-mono ${surgeryModalTab === 'ROOM_WARD' ? 'bg-rose-800 text-white' : 'bg-slate-100 text-slate-600'}`}>
                                    {surgeryFormData.includedDays}D
                                </span>
                            </button>

                            <button
                                type="button"
                                onClick={() => setSurgeryModalTab('TESTS')}
                                className={`px-3 py-1.5 text-xs font-bold rounded-none flex items-center gap-1.5 cursor-pointer transition-all ${
                                    surgeryModalTab === 'TESTS'
                                        ? 'bg-rose-600 text-white shadow-xs'
                                        : 'bg-white text-slate-700 hover:bg-slate-200 border border-slate-300'
                                }`}
                            >
                                <FlaskConical size={13} />
                                <span>2. Diagnostic Tests</span>
                                <span className={`text-[10px] px-1.5 py-0.2 rounded-none font-bold ${
                                    selectedTestsCount > 0 
                                        ? (surgeryModalTab === 'TESTS' ? 'bg-white text-rose-700' : 'bg-emerald-100 text-emerald-800 border border-emerald-300')
                                        : 'bg-slate-200 text-slate-600'
                                }`}>
                                    {selectedTestsCount}
                                </span>
                            </button>

                            <button
                                type="button"
                                onClick={() => setSurgeryModalTab('MEDS')}
                                className={`px-3 py-1.5 text-xs font-bold rounded-none flex items-center gap-1.5 cursor-pointer transition-all ${
                                    surgeryModalTab === 'MEDS'
                                        ? 'bg-rose-600 text-white shadow-xs'
                                        : 'bg-white text-slate-700 hover:bg-slate-200 border border-slate-300'
                                }`}
                            >
                                <Pill size={13} />
                                <span>3. Medicines & Limit</span>
                                <span className={`text-[10px] px-1.5 py-0.2 rounded-none font-bold ${
                                    selectedMedsCount > 0 || (surgeryFormData.includedMedicinesLimit && Number(surgeryFormData.includedMedicinesLimit) > 0)
                                        ? (surgeryModalTab === 'MEDS' ? 'bg-white text-rose-700' : 'bg-blue-100 text-blue-800 border border-blue-300')
                                        : 'bg-slate-200 text-slate-600'
                                }`}>
                                    {surgeryFormData.includedMedicinesLimit ? `₹${Number(surgeryFormData.includedMedicinesLimit).toLocaleString('en-IN')}` : `${selectedMedsCount}`}
                                </span>
                            </button>

                            <button
                                type="button"
                                onClick={() => setSurgeryModalTab('INCLUSIONS')}
                                className={`px-3 py-1.5 text-xs font-bold rounded-none flex items-center gap-1.5 cursor-pointer transition-all ${
                                    surgeryModalTab === 'INCLUSIONS'
                                        ? 'bg-rose-600 text-white shadow-xs'
                                        : 'bg-white text-slate-700 hover:bg-slate-200 border border-slate-300'
                                }`}
                            >
                                <Layers size={13} />
                                <span>4. Inclusions & Review</span>
                                <span className={`text-[10px] px-1.5 py-0.2 rounded-none font-bold ${
                                    currentInclusionsList.length > 0 
                                        ? (surgeryModalTab === 'INCLUSIONS' ? 'bg-white text-rose-700' : 'bg-amber-100 text-amber-800 border border-amber-300')
                                        : 'bg-slate-200 text-slate-600'
                                }`}>
                                    {currentInclusionsList.length} Total
                                </span>
                            </button>
                        </div>

                        {/* Modal Body & Form */}
                        <form onSubmit={handleSaveSurgeryPackage} className="flex-1 overflow-y-auto flex flex-col justify-start">
                            
                            <div className="p-3 sm:p-4 space-y-3">

                                {/* ────────── TAB 1: ROOM & WARD + BASIC INFO ────────── */}
                                {surgeryModalTab === 'ROOM_WARD' && (
                                    <div className="space-y-3 animate-in fade-in duration-150">
                                        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                                            {/* Package Name */}
                                            <div className="md:col-span-2">
                                                <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                                                    Surgery Package Name <span className="text-rose-600">*</span>
                                                </label>
                                                <input
                                                    type="text"
                                                    required
                                                    value={surgeryFormData.packageName}
                                                    onChange={(e) => {
                                                        setSurgeryFormData(prev => ({ ...prev, packageName: e.target.value }));
                                                        if (e.target.value.trim()) setSurgeryFormErrors(prev => ({ ...prev, packageName: undefined }));
                                                    }}
                                                    placeholder="e.g. Cataract Phaco with Foldable IOL / Appendectomy Surgery"
                                                    className={`w-full px-3 py-1.5 bg-slate-50 border rounded-none text-xs font-semibold text-slate-900 focus:outline-none focus:bg-white ${surgeryFormErrors.packageName ? 'border-rose-500 focus:border-rose-500 bg-rose-50/30' : 'border-slate-300 focus:border-rose-500'}`}
                                                />
                                                {surgeryFormErrors.packageName && (
                                                    <p className="text-[11px] text-rose-600 font-semibold mt-1">⚠ {surgeryFormErrors.packageName}</p>
                                                )}
                                            </div>

                                            {/* Agreed Package Price */}
                                            <div>
                                                <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                                                    Agreed Package Price (₹) <span className="text-rose-600">*</span>
                                                </label>
                                                <div className="relative">
                                                    <span className="absolute left-3 top-1/2 -translate-y-1/2 font-bold text-slate-500 text-xs">₹</span>
                                                    <input
                                                        type="number"
                                                        min="0"
                                                        step="0.01"
                                                        required
                                                        value={surgeryFormData.packagePrice}
                                                        onChange={(e) => {
                                                            setSurgeryFormData(prev => ({ ...prev, packagePrice: e.target.value }));
                                                            if (e.target.value && Number(e.target.value) > 0) setSurgeryFormErrors(prev => ({ ...prev, packagePrice: undefined }));
                                                        }}
                                                        placeholder="25000"
                                                        className={`w-full pl-7 pr-3 py-1.5 bg-slate-50 border rounded-none text-xs font-bold font-mono text-slate-900 focus:outline-none focus:bg-white ${surgeryFormErrors.packagePrice ? 'border-rose-500 focus:border-rose-500 bg-rose-50/30' : 'border-slate-300 focus:border-rose-500'}`}
                                                    />
                                                </div>
                                                {surgeryFormErrors.packagePrice && (
                                                    <p className="text-[11px] text-rose-600 font-semibold mt-1">⚠ {surgeryFormErrors.packagePrice}</p>
                                                )}
                                            </div>
                                        </div>

                                        {/* Category with + Add Custom Category */}
                                        <div className="bg-slate-50 p-2 border border-slate-200">
                                            <div className="flex items-center justify-between mb-1.5">
                                                <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider">
                                                    Category / Department <span className="text-rose-600">*</span>
                                                </label>
                                                <button
                                                    type="button"
                                                    onClick={() => {
                                                        setIsAddingSurgeryCategory(!isAddingSurgeryCategory);
                                                        setNewSurgeryCategoryInput('');
                                                    }}
                                                    className="text-xs font-bold text-blue-600 hover:text-blue-800 hover:underline cursor-pointer flex items-center gap-1"
                                                >
                                                    <span>{isAddingSurgeryCategory ? '← Choose from database categories' : '+ Add Custom Category'}</span>
                                                </button>
                                            </div>

                                            {isAddingSurgeryCategory ? (
                                                <div className="flex gap-1.5">
                                                    <input
                                                        type="text"
                                                        value={newSurgeryCategoryInput}
                                                        onChange={(e) => setNewSurgeryCategoryInput(e.target.value)}
                                                        placeholder="Type new category name (e.g. Ophthalmology, Orthopedics)..."
                                                        className="flex-1 px-3 py-1.5 bg-white border border-rose-500 rounded-none text-xs font-semibold text-slate-900 focus:outline-none"
                                                        autoFocus
                                                        onKeyDown={(e) => {
                                                            if (e.key === 'Enter') {
                                                                e.preventDefault();
                                                                handleAddSurgeryCategory();
                                                            }
                                                        }}
                                                    />
                                                    <button
                                                        type="button"
                                                        onClick={handleAddSurgeryCategory}
                                                        className="px-3.5 py-1.5 bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold rounded-none cursor-pointer"
                                                    >
                                                        Add
                                                    </button>
                                                    <button
                                                        type="button"
                                                        onClick={() => setIsAddingSurgeryCategory(false)}
                                                        className="px-2.5 py-1.5 bg-slate-200 hover:bg-slate-300 text-slate-700 text-xs font-semibold rounded-none cursor-pointer"
                                                    >
                                                        Cancel
                                                    </button>
                                                </div>
                                            ) : (
                                                <select
                                                    value={surgeryFormData.category}
                                                    onChange={(e) => {
                                                        setSurgeryFormData(prev => ({ ...prev, category: e.target.value }));
                                                        if (e.target.value.trim()) setSurgeryFormErrors(prev => ({ ...prev, category: undefined }));
                                                    }}
                                                    required
                                                    className={`w-full px-3 py-2 bg-white border rounded-none text-xs font-semibold text-slate-900 focus:outline-none shadow-2xs ${surgeryFormErrors.category ? 'border-rose-500 focus:border-rose-500 bg-rose-50/30' : 'border-slate-300 focus:border-rose-500'}`}
                                                >
                                                    {allSurgeryCategories.length === 0 ? (
                                                        <option value="">No categories in DB yet - click '+ Add Custom Category'</option>
                                                    ) : (
                                                        <>
                                                            <option value="">-- Select Category / Department --</option>
                                                            {allSurgeryCategories.map(c => (
                                                                <option key={c} value={c}>{c}</option>
                                                            ))}
                                                        </>
                                                    )}
                                                </select>
                                            )}
                                            {surgeryFormErrors.category && (
                                                <p className="text-[11px] text-rose-600 font-semibold mt-1">⚠ {surgeryFormErrors.category}</p>
                                            )}
                                        </div>

                                        {/* Room & Ward Selection Section */}
                                        <div className="bg-blue-50/50 border border-blue-200 p-3 space-y-3">
                                            <div className="flex items-center justify-between border-b border-blue-200/80 pb-2">
                                                <div className="flex items-center gap-2">
                                                    <Bed size={16} className="text-blue-700" />
                                                    <h4 className="text-xs font-bold text-blue-900 uppercase tracking-wider">
                                                        Select Room & Ward Included in Package
                                                    </h4>
                                                </div>
                                                <span className="text-[11px] font-semibold text-blue-700">
                                                    Loaded from Hospital Wards Master
                                                </span>
                                            </div>

                                            {/* Ward Dropdown Picker */}
                                            {hospitalWards.length > 0 ? (
                                                <div>
                                                    <label className="block text-[11px] font-bold text-slate-700 uppercase tracking-wider mb-1">
                                                        Select Hospital Ward:
                                                    </label>
                                                    <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2">
                                                        {hospitalWards.map((w: any) => {
                                                            const isWardSelected = surgeryFormData.selectedWardId === w.id.toString() || 
                                                                (w.wardType && surgeryFormData.includedRoomType.toLowerCase() === w.wardType.toLowerCase());
                                                            return (
                                                                <button
                                                                    key={w.id}
                                                                    type="button"
                                                                    onClick={() => {
                                                                        const targetType = w.wardType || w.name;
                                                                        setSurgeryFormData(prev => ({
                                                                            ...prev,
                                                                            selectedWardId: w.id.toString(),
                                                                            includedRoomType: targetType
                                                                        }));
                                                                    }}
                                                                    className={`p-2.5 text-left border rounded-none cursor-pointer transition-all ${
                                                                        isWardSelected
                                                                            ? 'bg-blue-100 border-blue-600 shadow-xs'
                                                                            : 'bg-white border-slate-300 hover:bg-slate-50'
                                                                    }`}
                                                                >
                                                                    <div className="flex items-center justify-between">
                                                                        <span className="font-bold text-xs text-slate-900">{w.wardName || w.name || w.wardType}</span>
                                                                        {isWardSelected && (
                                                                            <Check size={14} className="text-blue-700" />
                                                                        )}
                                                                    </div>
                                                                    <div className="flex items-center justify-between mt-1 text-[11px]">
                                                                        <span className="px-1.5 py-0.2 bg-blue-50 text-blue-800 font-bold border border-blue-200">
                                                                            {w.wardType || 'GENERAL'}
                                                                        </span>
                                                                        {w.dailyRoomCharge ? (
                                                                            <span className="font-mono text-slate-600 font-semibold">
                                                                                ₹{Number(w.dailyRoomCharge).toLocaleString('en-IN')}/day
                                                                            </span>
                                                                        ) : null}
                                                                    </div>
                                                                </button>
                                                            );
                                                        })}
                                                    </div>
                                                </div>
                                            ) : (
                                                <div className="p-2 bg-slate-100 text-xs text-slate-500 italic">
                                                    No wards configured in hospital wards master yet. Select room type below.
                                                </div>
                                            )}

                                            {/* Room Type Selector with Quick Chips */}
                                            <div className="pt-2 border-t border-blue-200/60">
                                                <label className="block text-[11px] font-bold text-slate-700 uppercase tracking-wider mb-1.5">
                                                    Included Room Type (Select or Customize):
                                                </label>
                                                <div className="flex flex-wrap gap-1.5 mb-2">
                                                    {availableRoomTypes.map(rt => (
                                                        <button
                                                            key={rt}
                                                            type="button"
                                                            onClick={() => setSurgeryFormData(prev => ({ ...prev, includedRoomType: rt }))}
                                                            className={`px-3 py-1 text-xs font-bold rounded-none cursor-pointer border transition-colors ${
                                                                surgeryFormData.includedRoomType.toLowerCase() === rt.toLowerCase()
                                                                    ? 'bg-blue-700 text-white border-blue-800 shadow-2xs'
                                                                    : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-100'
                                                            }`}
                                                        >
                                                            {rt}
                                                        </button>
                                                    ))}
                                                </div>
                                                <input
                                                    type="text"
                                                    value={surgeryFormData.includedRoomType}
                                                    onChange={(e) => setSurgeryFormData(prev => ({ ...prev, includedRoomType: e.target.value }))}
                                                    placeholder="e.g. GENERAL, ICU, SEMI-PRIVATE, PRIVATE"
                                                    className="w-full sm:w-80 px-3 py-1.5 bg-white border border-slate-300 rounded-none text-xs font-bold text-slate-900 focus:outline-none focus:border-blue-500"
                                                />
                                            </div>

                                            {/* Included Stay Days with Quick Presets */}
                                            <div className="pt-2 border-t border-blue-200/60">
                                                <label className="block text-[11px] font-bold text-slate-700 uppercase tracking-wider mb-1.5">
                                                    Included Stay (Days) - Quick Select:
                                                </label>
                                                <div className="flex flex-wrap items-center gap-1.5 mb-2">
                                                    {STAY_DAYS_PRESETS.map(days => (
                                                        <button
                                                            key={days}
                                                            type="button"
                                                            onClick={() => setSurgeryFormData(prev => ({ ...prev, includedDays: days.toString() }))}
                                                            className={`px-3 py-1 text-xs font-bold rounded-none cursor-pointer border transition-colors ${
                                                                surgeryFormData.includedDays === days.toString()
                                                                    ? 'bg-blue-700 text-white border-blue-800 shadow-2xs'
                                                                    : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-100'
                                                            }`}
                                                        >
                                                            {days === 0 ? '0 Days (Day Care)' : `${days} ${days === 1 ? 'Day' : 'Days'}`}
                                                        </button>
                                                    ))}
                                                    <div className="flex items-center gap-1 ml-2">
                                                        <span className="text-xs text-slate-500 font-semibold">Custom Days:</span>
                                                        <input
                                                            type="number"
                                                            min="0"
                                                            value={surgeryFormData.includedDays}
                                                            onChange={(e) => setSurgeryFormData(prev => ({ ...prev, includedDays: e.target.value }))}
                                                            className="w-20 px-2 py-1 bg-white border border-slate-300 rounded-none text-xs font-bold text-slate-900 text-center"
                                                        />
                                                    </div>
                                                </div>
                                            </div>
                                        </div>
                                    </div>
                                )}

                                {/* ────────── TAB 2: DIAGNOSTIC TESTS (SELECTABLE) ────────── */}
                                {surgeryModalTab === 'TESTS' && (
                                    <div className="space-y-3 animate-in fade-in duration-150">
                                        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2 bg-slate-50 p-3 border border-slate-200">
                                            <div>
                                                <h4 className="font-bold text-xs text-slate-900 uppercase tracking-wider flex items-center gap-1.5">
                                                    <FlaskConical size={14} className="text-rose-600" />
                                                    Select Master Diagnostic Tests to Include
                                                </h4>
                                                <p className="text-[11px] text-slate-600">
                                                    Click any diagnostic test to include or remove it from this surgery package.
                                                </p>
                                            </div>

                                            {/* Search Bar */}
                                            <div className="relative w-full sm:w-64">
                                                <Search size={13} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400" />
                                                <input
                                                    type="text"
                                                    value={testSearchTerm}
                                                    onChange={(e) => setTestSearchTerm(e.target.value)}
                                                    placeholder="Search 130+ tests..."
                                                    className="w-full pl-8 pr-2 py-1 bg-white border border-slate-300 rounded-none text-xs text-slate-900 focus:outline-none focus:border-rose-500"
                                                />
                                            </div>
                                        </div>

                                        {/* Category Filter Pills */}
                                        <div className="flex flex-wrap gap-1 items-center">
                                            <span className="text-[11px] font-bold text-slate-500 uppercase mr-1">Category:</span>
                                            {testCategories.map(cat => (
                                                <button
                                                    key={cat}
                                                    type="button"
                                                    onClick={() => setTestCategoryFilter(cat)}
                                                    className={`px-2.5 py-0.5 text-[11px] font-bold rounded-none cursor-pointer border transition-colors ${
                                                        testCategoryFilter === cat
                                                            ? 'bg-rose-600 text-white border-rose-700'
                                                            : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-100'
                                                    }`}
                                                >
                                                    {cat}
                                                </button>
                                            ))}
                                        </div>

                                        {/* Currently Selected Tests Strip */}
                                        {selectedTestsCount > 0 && (
                                            <div className="bg-emerald-50 border border-emerald-200 p-2.5 space-y-1">
                                                <div className="flex items-center justify-between">
                                                    <span className="text-[11px] font-bold text-emerald-900 uppercase tracking-wider flex items-center gap-1">
                                                        <CheckCircle size={13} className="text-emerald-700" />
                                                        Selected Diagnostic Tests ({selectedTestsCount}):
                                                    </span>
                                                    <span className="text-[10px] text-emerald-700 font-semibold">
                                                        Covered under package price
                                                    </span>
                                                </div>
                                                <div className="flex flex-wrap gap-1.5 pt-1">
                                                    {currentInclusionsList
                                                        .filter(item => masterDiagnosticTests.some(t => t.testName?.toLowerCase() === item.toLowerCase()))
                                                        .map((testName, idx) => (
                                                            <span
                                                                key={idx}
                                                                className="inline-flex items-center gap-1 bg-white border border-emerald-400 text-emerald-900 px-2 py-0.5 text-xs font-semibold shadow-2xs"
                                                            >
                                                                <span>{testName}</span>
                                                                <button
                                                                    type="button"
                                                                    onClick={() => removeInclusionItem(testName)}
                                                                    className="text-emerald-700 hover:text-rose-700 font-bold ml-1 cursor-pointer"
                                                                >
                                                                    ×
                                                                </button>
                                                            </span>
                                                        ))}
                                                </div>
                                            </div>
                                        )}

                                        {/* Diagnostic Tests Grid */}
                                        <div className="max-h-64 overflow-y-auto border border-slate-300 bg-slate-50/50 p-2">
                                            {filteredDiagnosticTests.length === 0 ? (
                                                <div className="p-6 text-center text-xs text-slate-500">
                                                    No diagnostic tests found matching your search.
                                                </div>
                                            ) : (
                                                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-1.5">
                                                    {filteredDiagnosticTests.map((t: any) => {
                                                        const isSelected = isItemIncluded(t.testName);
                                                        return (
                                                            <button
                                                                key={t.id}
                                                                type="button"
                                                                onClick={() => toggleInclusionItem(t.testName)}
                                                                className={`p-2 text-left border rounded-none transition-all flex items-start justify-between gap-1.5 cursor-pointer ${
                                                                    isSelected
                                                                        ? 'bg-emerald-100/80 border-emerald-600 shadow-2xs'
                                                                        : 'bg-white border-slate-200 hover:border-slate-400 hover:bg-slate-50'
                                                                }`}
                                                            >
                                                                <div className="flex-1 min-w-0">
                                                                    <div className="flex items-center gap-1">
                                                                        <span className="text-[9px] font-bold px-1 py-0.2 bg-slate-100 text-slate-700 border border-slate-200">
                                                                            {t.category}
                                                                        </span>
                                                                    </div>
                                                                    <p className="text-xs font-bold text-slate-900 truncate mt-1">
                                                                        {t.testName}
                                                                    </p>
                                                                    {t.price && (
                                                                        <p className="text-[10px] text-slate-600 font-mono">
                                                                            Ref: ₹{Number(t.price).toLocaleString('en-IN')}
                                                                        </p>
                                                                    )}
                                                                </div>
                                                                <div className={`w-4 h-4 rounded-none border flex items-center justify-center shrink-0 mt-0.5 ${
                                                                    isSelected
                                                                        ? 'bg-emerald-600 border-emerald-700 text-white'
                                                                        : 'border-slate-300 bg-white'
                                                                }`}>
                                                                    {isSelected && <Check size={11} strokeWidth={3} />}
                                                                </div>
                                                            </button>
                                                        );
                                                    })}
                                                </div>
                                            )}
                                        </div>

                                        {/* Add Custom Test Field */}
                                        <div className="flex gap-1.5 pt-1">
                                            <input
                                                type="text"
                                                value={customTestInput}
                                                onChange={(e) => setCustomTestInput(e.target.value)}
                                                placeholder="Add any specific diagnostic test not listed above..."
                                                className="flex-1 px-3 py-1 bg-white border border-slate-300 rounded-none text-xs font-medium text-slate-900 focus:outline-none focus:border-rose-500"
                                                onKeyDown={(e) => {
                                                    if (e.key === 'Enter') {
                                                        e.preventDefault();
                                                        if (customTestInput.trim()) {
                                                            toggleInclusionItem(customTestInput.trim());
                                                            setCustomTestInput('');
                                                        }
                                                    }
                                                }}
                                            />
                                            <button
                                                type="button"
                                                onClick={() => {
                                                    if (customTestInput.trim()) {
                                                        toggleInclusionItem(customTestInput.trim());
                                                        setCustomTestInput('');
                                                    }
                                                }}
                                                className="px-3 py-1 bg-slate-800 hover:bg-slate-900 text-white text-xs font-bold rounded-none cursor-pointer"
                                            >
                                                + Add Test
                                            </button>
                                        </div>
                                    </div>
                                )}

                                {/* ────────── TAB 3: MEDICINES & LIMIT (SELECTABLE) ────────── */}
                                {surgeryModalTab === 'MEDS' && (
                                    <div className="space-y-4 animate-in fade-in duration-150">
                                        
                                        {/* Medicines Limit Preset Bar */}
                                        <div className="bg-blue-50 border border-blue-200 p-3.5 space-y-2">
                                            <div className="flex items-center justify-between">
                                                <label className="block text-xs font-bold text-blue-900 uppercase tracking-wider flex items-center gap-1.5">
                                                    <Pill size={14} className="text-blue-700" />
                                                    Included Medicines Limit (₹) - Click Presets to Select
                                                </label>
                                                <span className="text-[11px] font-semibold text-blue-700">
                                                    Pharmacy coverage cap
                                                </span>
                                            </div>

                                            <div className="flex flex-wrap items-center gap-1.5">
                                                {MEDICINE_LIMIT_PRESETS.map(amt => (
                                                    <button
                                                        key={amt}
                                                        type="button"
                                                        onClick={() => setSurgeryFormData(prev => ({ ...prev, includedMedicinesLimit: amt.toString() }))}
                                                        className={`px-3 py-1.5 text-xs font-bold rounded-none cursor-pointer border transition-all ${
                                                            surgeryFormData.includedMedicinesLimit === amt.toString()
                                                                ? 'bg-blue-700 text-white border-blue-800 shadow-xs'
                                                                : 'bg-white text-slate-800 border-slate-300 hover:bg-blue-100/60'
                                                        }`}
                                                    >
                                                        {amt === 0 ? 'Unlimited (₹0)' : `₹${amt.toLocaleString('en-IN')}`}
                                                    </button>
                                                ))}
                                                <div className="flex items-center gap-1.5 ml-2">
                                                    <span className="text-xs text-slate-600 font-semibold">Custom Limit (₹):</span>
                                                    <input
                                                        type="number"
                                                        min="0"
                                                        value={surgeryFormData.includedMedicinesLimit}
                                                        onChange={(e) => setSurgeryFormData(prev => ({ ...prev, includedMedicinesLimit: e.target.value }))}
                                                        placeholder="0 if unlimited"
                                                        className="w-28 px-2 py-1 bg-white border border-slate-300 rounded-none text-xs font-bold font-mono text-slate-900"
                                                    />
                                                </div>
                                            </div>
                                        </div>

                                        {/* Search & Select Medicine from Billing Master */}
                                        <div className="space-y-3">
                                            <div>
                                                <h4 className="font-bold text-xs text-slate-900 uppercase tracking-wider flex items-center gap-1.5">
                                                    <Search size={14} className="text-blue-600" />
                                                    Search & Add Medicines from Billing Master
                                                </h4>
                                                <p className="text-[11px] text-slate-600">
                                                    Type to search medicines by brand name, generic name, or item code and add them to this package.
                                                </p>
                                            </div>

                                            {/* Search Input Box */}
                                            <div className="relative">
                                                <div className="relative flex items-center">
                                                    <Search size={14} className="absolute left-3 text-slate-400 pointer-events-none" />
                                                    <input
                                                        type="text"
                                                        value={medSearchTerm}
                                                        onChange={(e) => setMedSearchTerm(e.target.value)}
                                                        placeholder="Type medicine name, generic or code (e.g. Paracetamol, Dolo, Augmentin)..."
                                                        className="w-full pl-9 pr-8 py-2 bg-white border border-slate-300 rounded-none text-xs font-semibold text-slate-900 focus:outline-none focus:border-blue-600 focus:ring-1 focus:ring-blue-600 shadow-2xs"
                                                    />
                                                    {medSearchTerm && (
                                                        <button
                                                            type="button"
                                                            onClick={() => setMedSearchTerm('')}
                                                            className="absolute right-2.5 text-slate-400 hover:text-slate-700 text-sm font-bold cursor-pointer"
                                                        >
                                                            ✕
                                                        </button>
                                                    )}
                                                </div>

                                                {/* Autocomplete / Live Search Results Dropdown */}
                                                {medSearchTerm.trim().length > 0 && (
                                                    <div className="absolute z-30 left-0 right-0 mt-1 max-h-60 overflow-y-auto bg-white border border-slate-300 shadow-xl divide-y divide-slate-100">
                                                        {isMedicinesLoading ? (
                                                            <div className="py-5 text-center text-xs text-slate-500 flex items-center justify-center gap-2">
                                                                <Loader2 size={15} className="animate-spin text-blue-600" />
                                                                <span>Searching Billing Master...</span>
                                                            </div>
                                                        ) : filteredMedicines.length === 0 ? (
                                                            <div className="py-5 text-center text-xs text-slate-500">
                                                                No medicines found matching <span className="font-bold text-slate-800">"{medSearchTerm}"</span> in Billing Master.
                                                            </div>
                                                        ) : (
                                                            filteredMedicines.map(m => {
                                                                const isSelected = isItemIncluded(m.itemName);
                                                                return (
                                                                    <div
                                                                        key={m.id || m.itemName}
                                                                        onClick={() => toggleInclusionItem(m.itemName)}
                                                                        className={`p-2.5 flex items-center justify-between cursor-pointer transition-colors ${
                                                                            isSelected ? 'bg-blue-50/90 hover:bg-blue-100/80' : 'hover:bg-slate-50'
                                                                        }`}
                                                                    >
                                                                        <div className="flex-1 min-w-0 pr-3">
                                                                            <div className="flex items-center gap-2">
                                                                                <span className="text-[10px] font-bold px-1.5 py-0.5 bg-slate-100 text-slate-700 border border-slate-200">
                                                                                    {m.itemCode || 'ITEM'}
                                                                                </span>
                                                                                <span className="text-xs font-bold text-slate-900 truncate">
                                                                                    {m.itemName}
                                                                                </span>
                                                                                {m.genericName && (
                                                                                    <span className="text-[11px] text-slate-500 truncate hidden sm:inline">
                                                                                        • {m.genericName}
                                                                                    </span>
                                                                                )}
                                                                            </div>
                                                                            {m.genericName && (
                                                                                <p className="text-[10px] text-slate-500 truncate sm:hidden mt-0.5">
                                                                                    {m.genericName}
                                                                                </p>
                                                                            )}
                                                                        </div>
                                                                        <div className="flex items-center gap-3 shrink-0">
                                                                            {m.saleRate && (
                                                                                <span className="text-xs font-bold text-emerald-700">
                                                                                    ₹{Number(m.saleRate).toLocaleString('en-IN')}
                                                                                </span>
                                                                            )}
                                                                            {m.currentStock !== undefined && (
                                                                                <span className="text-[10px] text-slate-400 font-mono hidden md:inline">
                                                                                    Stock: {m.currentStock}
                                                                                </span>
                                                                            )}
                                                                            <button
                                                                                type="button"
                                                                                className={`px-2.5 py-1 text-xs font-bold rounded-none border transition-colors cursor-pointer ${
                                                                                    isSelected
                                                                                        ? 'bg-blue-600 border-blue-700 text-white shadow-2xs'
                                                                                        : 'bg-white border-slate-300 text-blue-700 hover:bg-blue-50 hover:border-blue-500'
                                                                                }`}
                                                                            >
                                                                                {isSelected ? '✓ Included' : '+ Add to Package'}
                                                                            </button>
                                                                        </div>
                                                                    </div>
                                                                );
                                                            })
                                                        )}
                                                    </div>
                                                )}
                                            </div>

                                            {/* Selected Medicines List / Table (No big grid by default) */}
                                            <div className="border border-slate-300 bg-white">
                                                <div className="bg-slate-100 px-3 py-2 border-b border-slate-200 flex items-center justify-between">
                                                    <span className="text-xs font-bold text-slate-900 uppercase tracking-wider flex items-center gap-1.5">
                                                        <CheckCircle size={14} className={selectedMedsCount > 0 ? "text-blue-700" : "text-slate-400"} />
                                                        Selected Medicines in Package ({selectedMedsCount})
                                                    </span>
                                                    {selectedMedsCount > 0 && (
                                                        <button
                                                            type="button"
                                                            onClick={() => {
                                                                const toRemove = new Set(selectedMedsList.map(s => s.toLowerCase()));
                                                                const remaining = currentInclusionsList.filter(item => !toRemove.has(item.toLowerCase()));
                                                                setSurgeryFormData(prev => ({ ...prev, inclusions: remaining.join(', ') }));
                                                            }}
                                                            className="text-[11px] font-bold text-rose-600 hover:text-rose-800 cursor-pointer"
                                                        >
                                                            Clear All Medicines
                                                        </button>
                                                    )}
                                                </div>

                                                {selectedMedsCount === 0 ? (
                                                    <div className="p-8 text-center bg-slate-50/50">
                                                        <Pill size={28} className="mx-auto text-slate-300 mb-2" />
                                                        <p className="text-xs font-bold text-slate-700">
                                                            No Medicines Added Yet
                                                        </p>
                                                        <p className="text-[11px] text-slate-500 mt-1 max-w-md mx-auto">
                                                            Type in the search box above to find medicines from Billing Master, and click <span className="font-semibold text-slate-700">"+ Add to Package"</span>.
                                                        </p>
                                                    </div>
                                                ) : (
                                                    <div className="max-h-56 overflow-y-auto divide-y divide-slate-100">
                                                        {selectedMedsList.map((medName, idx) => {
                                                            const medDetail = billingMedicinesCache[medName.toLowerCase()] ||
                                                                billingMedicines.find(m => (m.itemName || '').toLowerCase() === medName.toLowerCase());
                                                            return (
                                                                <div
                                                                    key={idx}
                                                                    className="p-2.5 flex items-center justify-between hover:bg-slate-50 transition-colors"
                                                                >
                                                                    <div className="flex items-center gap-2.5 min-w-0 pr-2">
                                                                        <span className="w-5 h-5 bg-blue-100 text-blue-700 font-bold text-[10px] flex items-center justify-center shrink-0">
                                                                            {idx + 1}
                                                                        </span>
                                                                        {medDetail?.itemCode && (
                                                                            <span className="text-[10px] font-bold px-1.5 py-0.5 bg-slate-100 text-slate-700 border border-slate-200 shrink-0">
                                                                                {medDetail.itemCode}
                                                                            </span>
                                                                        )}
                                                                        <div className="min-w-0">
                                                                            <p className="text-xs font-bold text-slate-900 truncate">
                                                                                {medName}
                                                                            </p>
                                                                            {medDetail?.genericName && (
                                                                                <p className="text-[10px] text-slate-500 truncate">
                                                                                    {medDetail.genericName}
                                                                                </p>
                                                                            )}
                                                                        </div>
                                                                    </div>
                                                                    <div className="flex items-center gap-3 shrink-0">
                                                                        {medDetail?.saleRate && (
                                                                            <span className="text-xs font-bold text-emerald-700">
                                                                                ₹{Number(medDetail.saleRate).toLocaleString('en-IN')}
                                                                            </span>
                                                                        )}
                                                                        <button
                                                                            type="button"
                                                                            onClick={() => removeInclusionItem(medName)}
                                                                            className="px-2 py-0.5 text-xs font-bold text-rose-600 hover:text-white hover:bg-rose-600 border border-rose-200 transition-colors cursor-pointer"
                                                                            title="Remove medicine"
                                                                        >
                                                                            Remove ✕
                                                                        </button>
                                                                    </div>
                                                                </div>
                                                            );
                                                        })}
                                                    </div>
                                                )}
                                            </div>
                                        </div>
                                    </div>
                                )}

                                {/* ────────── TAB 4: INCLUSIONS, EXCLUSIONS & REVIEW ────────── */}
                                {surgeryModalTab === 'INCLUSIONS' && (
                                    <div className="space-y-4 animate-in fade-in duration-150">
                                        
                                        {/* Standard OT & Surgical Charges Quick Chips */}
                                        <div className="bg-emerald-50/70 border border-emerald-200 p-3 space-y-2">
                                            <label className="block text-xs font-bold text-emerald-900 uppercase tracking-wider">
                                                Quick-Add Standard Surgery Services (Click to Include):
                                            </label>
                                            <div className="flex flex-wrap gap-1.5">
                                                {STANDARD_SURGERY_INCLUSIONS.map(svc => {
                                                    const isSelected = isItemIncluded(svc);
                                                    return (
                                                        <button
                                                            key={svc}
                                                            type="button"
                                                            onClick={() => toggleInclusionItem(svc)}
                                                            className={`px-3 py-1 text-xs font-bold rounded-none cursor-pointer border transition-all flex items-center gap-1.5 ${
                                                                isSelected
                                                                    ? 'bg-emerald-600 text-white border-emerald-700 shadow-2xs'
                                                                    : 'bg-white text-emerald-900 border-emerald-300 hover:bg-emerald-100'
                                                            }`}
                                                        >
                                                            {isSelected && <Check size={12} />}
                                                            <span>{svc}</span>
                                                        </button>
                                                    );
                                                })}
                                            </div>
                                        </div>

                                        {/* Standard Exclusions Quick Chips */}
                                        <div className="bg-amber-50/70 border border-amber-200 p-3 space-y-2">
                                            <label className="block text-xs font-bold text-amber-900 uppercase tracking-wider">
                                                Quick-Add Standard Package Exclusions (Click to Exclude):
                                            </label>
                                            <div className="flex flex-wrap gap-1.5">
                                                {STANDARD_SURGERY_EXCLUSIONS.map(ex => {
                                                    const isSelected = isItemExcluded(ex);
                                                    return (
                                                        <button
                                                            key={ex}
                                                            type="button"
                                                            onClick={() => toggleExclusionItem(ex)}
                                                            className={`px-3 py-1 text-xs font-bold rounded-none cursor-pointer border transition-all flex items-center gap-1.5 ${
                                                                isSelected
                                                                    ? 'bg-amber-600 text-white border-amber-700 shadow-2xs'
                                                                    : 'bg-white text-amber-900 border-amber-300 hover:bg-amber-100'
                                                            }`}
                                                        >
                                                            {isSelected && <Check size={12} />}
                                                            <span>{ex}</span>
                                                        </button>
                                                    );
                                                })}
                                            </div>
                                        </div>

                                        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                                            {/* Synchronized Inclusions Textarea */}
                                            <div>
                                                <div className="flex items-center justify-between mb-1">
                                                    <label className="block text-xs font-bold text-emerald-800 uppercase tracking-wider">
                                                        Package Inclusions ({currentInclusionsList.length} items)
                                                    </label>
                                                    <span className="text-[10px] text-slate-400 font-semibold">Synchronized Live</span>
                                                </div>
                                                <textarea
                                                    value={surgeryFormData.inclusions}
                                                    onChange={(e) => setSurgeryFormData(prev => ({ ...prev, inclusions: e.target.value }))}
                                                    rows={4}
                                                    placeholder="All selected tests, medicines, consumables and services appear here..."
                                                    className="w-full p-2 bg-slate-50 border border-slate-300 rounded-none text-xs font-medium text-slate-900 focus:outline-none focus:border-rose-500 focus:bg-white resize-y"
                                                />
                                            </div>

                                            {/* Synchronized Exclusions Textarea */}
                                            <div>
                                                <div className="flex items-center justify-between mb-1">
                                                    <label className="block text-xs font-bold text-amber-800 uppercase tracking-wider">
                                                        Package Exclusions ({currentExclusionsList.length} items)
                                                    </label>
                                                    <span className="text-[10px] text-slate-400 font-semibold">Billed as Extra Charges</span>
                                                </div>
                                                <textarea
                                                    value={surgeryFormData.exclusions}
                                                    onChange={(e) => setSurgeryFormData(prev => ({ ...prev, exclusions: e.target.value }))}
                                                    rows={4}
                                                    placeholder="Items not covered under agreed package price..."
                                                    className="w-full p-2 bg-slate-50 border border-slate-300 rounded-none text-xs font-medium text-slate-900 focus:outline-none focus:border-rose-500 focus:bg-white resize-y"
                                                />
                                            </div>
                                        </div>

                                        {/* Description / Clinical Notes */}
                                        <div>
                                            <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                                                Description / Clinical Indications & Notes
                                            </label>
                                            <textarea
                                                value={surgeryFormData.description}
                                                onChange={(e) => setSurgeryFormData(prev => ({ ...prev, description: e.target.value }))}
                                                rows={2}
                                                placeholder="Summary of surgical procedure, indications, pre-op prerequisites..."
                                                className="w-full p-2 bg-slate-50 border border-slate-300 rounded-none text-xs font-medium text-slate-900 focus:outline-none focus:border-rose-500 focus:bg-white resize-none"
                                            />
                                        </div>

                                        {/* Active Status Checkbox */}
                                        <div className="flex items-center gap-2 pt-1 bg-slate-50 p-2.5 border border-slate-200">
                                            <input
                                                type="checkbox"
                                                id="isActiveSurgeryCheckbox"
                                                checked={surgeryFormData.isActive}
                                                onChange={(e) => setSurgeryFormData(prev => ({ ...prev, isActive: e.target.checked }))}
                                                className="w-4 h-4 text-rose-600 border-slate-300 rounded-none cursor-pointer"
                                            />
                                            <label htmlFor="isActiveSurgeryCheckbox" className="text-xs font-bold text-slate-800 cursor-pointer">
                                                Active For IP Surgery Billing & Admission Selection
                                            </label>
                                        </div>
                                    </div>
                                )}
                            </div>
                            {/* Modal Bottom Status & Action Bar */}
                            <div className="px-4 py-3 bg-slate-100 border-t border-slate-300 flex flex-col sm:flex-row items-center justify-between gap-3 shrink-0">                               
                                {/* Live Package Summary Badges */}
                                <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-semibold text-slate-600 w-full sm:w-auto">
                                    <span className="px-2 py-0.5 bg-blue-100 text-blue-900 border border-blue-300">
                                        Stay: <b>{surgeryFormData.includedDays} Days</b> ({surgeryFormData.includedRoomType})
                                    </span>
                                    <span className="px-2 py-0.5 bg-amber-100 text-amber-900 border border-amber-300">
                                        Meds: <b>{surgeryFormData.includedMedicinesLimit ? `₹${Number(surgeryFormData.includedMedicinesLimit).toLocaleString('en-IN')}` : 'Unlimited'}</b>
                                    </span>
                                    <span className="px-2 py-0.5 bg-emerald-100 text-emerald-900 border border-emerald-300">
                                        <b>{currentInclusionsList.length}</b> Inclusions
                                    </span>
                                </div>
                                {/* Step Navigation and Submission Buttons */}
                                <div className="flex items-center gap-2 self-end sm:self-auto">
                                    {surgeryModalTab !== 'ROOM_WARD' && (
                                        <button
                                            type="button"
                                            onClick={() => {
                                                if (surgeryModalTab === 'TESTS') setSurgeryModalTab('ROOM_WARD');
                                                else if (surgeryModalTab === 'MEDS') setSurgeryModalTab('TESTS');
                                                else if (surgeryModalTab === 'INCLUSIONS') setSurgeryModalTab('MEDS');
                                            }}
                                            className="px-3 py-1.5 bg-white hover:bg-slate-200 text-slate-700 rounded-none text-xs font-bold border border-slate-300 cursor-pointer"
                                        >
                                            ← Back
                                        </button>
                                    )}
                                    {surgeryModalTab !== 'INCLUSIONS' ? (
                                        <button
                                            type="button"
                                            onClick={() => {
                                                // Validate mandatory fields on Step 1 before proceeding
                                                if (surgeryModalTab === 'ROOM_WARD') {
                                                    const errors: { packageName?: string; packagePrice?: string; category?: string } = {};
                                                    if (!surgeryFormData.packageName.trim()) {
                                                        errors.packageName = 'Surgery Package Name is required';
                                                    }
                                                    if (!surgeryFormData.packagePrice || isNaN(Number(surgeryFormData.packagePrice)) || Number(surgeryFormData.packagePrice) <= 0) {
                                                        errors.packagePrice = 'Agreed Package Price is required';
                                                    }
                                                    if (!surgeryFormData.category.trim()) {
                                                        errors.category = 'Please select a Category / Department';
                                                    }
                                                    if (Object.keys(errors).length > 0) {
                                                        setSurgeryFormErrors(errors);
                                                        return;
                                                    }
                                                    setSurgeryFormErrors({});
                                                    setSurgeryModalTab('TESTS');
                                                } else if (surgeryModalTab === 'TESTS') {
                                                    setSurgeryModalTab('MEDS');
                                                } else if (surgeryModalTab === 'MEDS') {
                                                    setSurgeryModalTab('INCLUSIONS');
                                                }
                                            }}
                                            className="px-4 py-1.5 bg-slate-800 hover:bg-slate-900 text-white rounded-none text-xs font-bold cursor-pointer flex items-center gap-1"
                                        >
                                            <span>Next Step</span>
                                            <ChevronRight size={14} />
                                        </button>
                                    ) : null}
                                    <button
                                        type="button"
                                        onClick={() => setIsSurgeryModalOpen(false)}
                                        className="px-3 py-1.5 bg-slate-200 hover:bg-slate-300 text-slate-700 rounded-none text-xs font-bold cursor-pointer"
                                    >
                                        Cancel
                                    </button>
                                    <button
                                        type="submit"
                                        disabled={surgerySaving}
                                        className="px-5 py-1.5 bg-rose-600 hover:bg-rose-700 text-white rounded-none text-xs font-bold transition flex items-center gap-1.5 cursor-pointer disabled:opacity-50 shadow-xs"
                                    >
                                        {surgerySaving ? (
                                            <>
                                                <Loader2 size={13} className="animate-spin" />
                                                <span>Saving...</span>
                                            </>
                                        ) : (
                                            <span>{editingSurgeryPackage ? 'Update Surgery Package' : 'Save Surgery Package'}</span>
                                        )}
                                    </button>
                                </div>
                            </div>
                        </form>
                    </div>
                </div>
            )}
            {/* ── Modal: Diagnostic Package (Wide & Compact Responsive Layout) ── */}
            {isDiagModalOpen && (
                <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs z-50 flex items-center justify-center p-3 sm:p-4 animate-in fade-in duration-200">
                    <div className="bg-white rounded-none w-full max-w-4xl max-h-[88vh] shadow-2xl flex flex-col border border-slate-400 overflow-hidden my-auto">
                        <div className="px-5 py-3 border-b border-slate-300 flex justify-between items-center bg-slate-100 shrink-0">
                            <div>
                                <h3 className="font-bold text-sm text-slate-900">
                                    {editingDiagPackage ? 'Edit Diagnostic Package' : 'Create Diagnostic Package'}
                                </h3>
                                <p className="text-[10px] text-slate-600 font-bold uppercase tracking-wider">
                                    Define Package Name, Category & Tests Included
                                </p>
                            </div>
                            <button
                                onClick={() => setIsDiagModalOpen(false)}
                                className="w-7 h-7 rounded-none bg-slate-200 hover:bg-slate-300 text-slate-700 flex items-center justify-center border border-slate-300 cursor-pointer"
                            >
                                <X size={14} />
                            </button>
                        </div>
                        <form onSubmit={handleSaveDiagPackage} className="p-4 sm:p-5 overflow-y-auto space-y-4">
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                {/* LEFT COLUMN */}
                                <div className="space-y-3">
                                    {/* Package Name */}
                                    <div>
                                        <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                                            Package Name <span className="text-rose-600">*</span>
                                        </label>
                                        <input
                                            type="text"
                                            required
                                            value={diagFormData.packageName}
                                            onChange={(e) => setDiagFormData(prev => ({ ...prev, packageName: e.target.value }))}
                                            placeholder="Enter Package Name..."
                                            className="w-full px-3 py-1.5 bg-slate-50 border border-slate-300 rounded-none text-xs font-medium text-slate-900 focus:outline-none focus:border-blue-500 focus:bg-white"
                                        />
                                    </div>

                                    {/* Category with + Add Custom Category */}
                                    <div>
                                        <div className="flex items-center justify-between mb-1.5">
                                            <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider">
                                                Category <span className="text-rose-600">*</span>
                                            </label>
                                            <button
                                                type="button"
                                                onClick={() => {
                                                    setIsAddingDiagCategory(!isAddingDiagCategory);
                                                    setNewDiagCategoryInput('');
                                                }}
                                                className="text-xs font-bold text-blue-600 hover:text-blue-800 hover:underline cursor-pointer flex items-center gap-1"
                                            >
                                                <span>{isAddingDiagCategory ? '← Choose from list' : '+ Add Custom Category'}</span>
                                            </button>
                                        </div>

                                        {isAddingDiagCategory ? (
                                            <div className="flex gap-1.5">
                                                <input
                                                    type="text"
                                                    value={newDiagCategoryInput}
                                                    onChange={(e) => setNewDiagCategoryInput(e.target.value)}
                                                    placeholder="Type new category name..."
                                                    className="flex-1 px-3 py-1.5 bg-white border border-blue-500 rounded-none text-xs font-medium text-slate-900 focus:outline-none"
                                                    autoFocus
                                                    onKeyDown={(e) => {
                                                        if (e.key === 'Enter') {
                                                            e.preventDefault();
                                                            handleAddDiagCategory();
                                                        }
                                                    }}
                                                />
                                                <button
                                                    type="button"
                                                    onClick={handleAddDiagCategory}
                                                    className="px-3.5 py-1.5 bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold rounded-none cursor-pointer"
                                                >
                                                    Add
                                                </button>
                                                <button
                                                    type="button"
                                                    onClick={() => setIsAddingDiagCategory(false)}
                                                    className="px-2.5 py-1.5 bg-slate-200 hover:bg-slate-300 text-slate-700 text-xs font-semibold rounded-none cursor-pointer"
                                                >
                                                    Cancel
                                                </button>
                                            </div>
                                        ) : (
                                            <select
                                                value={diagFormData.category}
                                                onChange={(e) => setDiagFormData(prev => ({ ...prev, category: e.target.value }))}
                                                required
                                                className="w-full px-3 py-2 bg-white border border-slate-300 rounded-none text-xs font-medium text-slate-900 focus:outline-none focus:border-blue-500 shadow-2xs"
                                            >
                                                {allDiagCategories.length === 0 ? (
                                                    <option value="">No categories in DB yet - click '+ Add Custom Category'</option>
                                                ) : (
                                                    <>
                                                        <option value="">-- Select Category --</option>
                                                        {allDiagCategories.map(c => (
                                                            <option key={c} value={c}>{c}</option>
                                                        ))}
                                                    </>
                                                )}
                                            </select>
                                        )}
                                    </div>

                                    {/* Price */}
                                    <div>
                                        <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                                            Package Price / Fee (₹) <span className="text-rose-600">*</span>
                                        </label>
                                        <div className="relative">
                                            <span className="absolute left-3 top-1/2 -translate-y-1/2 font-bold text-slate-500 text-xs">₹</span>
                                            <input
                                                type="number"
                                                min="0"
                                                step="0.01"
                                                required
                                                value={diagFormData.price}
                                                onChange={(e) => setDiagFormData(prev => ({ ...prev, price: e.target.value }))}
                                                placeholder="Enter Package Price..."
                                                className="w-full pl-7 pr-3 py-1.5 bg-slate-50 border border-slate-300 rounded-none text-xs font-bold font-mono text-slate-900 focus:outline-none focus:border-blue-500 focus:bg-white"
                                            />
                                        </div>
                                    </div>

                                    {/* Status */}
                                    <div className="flex items-center gap-2 pt-1">
                                        <input
                                            type="checkbox"
                                            id="isActiveDiagCheckbox"
                                            checked={diagFormData.isActive}
                                            onChange={(e) => setDiagFormData(prev => ({ ...prev, isActive: e.target.checked }))}
                                            className="w-4 h-4 text-blue-600 border-slate-300 rounded-none cursor-pointer"
                                        />
                                        <label htmlFor="isActiveDiagCheckbox" className="text-xs font-bold text-slate-700 cursor-pointer">
                                            Active for Doctor Requisitions (OP / IP)
                                        </label>
                                    </div>
                                </div>

                                {/* RIGHT COLUMN */}
                                <div className="space-y-3">
                                    {/* Tests Included */}
                                    <div>
                                        <div className="flex justify-between items-center mb-1">
                                            <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider">
                                                Tests & Procedures Included
                                            </label>
                                            <span className="text-[10px] text-slate-400">Comma-separated</span>
                                        </div>
                                        <textarea
                                            value={diagFormData.testsIncluded}
                                            onChange={(e) => setDiagFormData(prev => ({ ...prev, testsIncluded: e.target.value }))}
                                            rows={3}
                                            placeholder="Enter tests separated by commas..."
                                            className="w-full p-2 bg-slate-50 border border-slate-300 rounded-none text-xs font-medium text-slate-900 focus:outline-none focus:border-blue-500 focus:bg-white resize-none"
                                        />
                                    </div>

                                    {/* Description */}
                                    <div>
                                        <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                                            Description / Clinical Notes
                                        </label>
                                        <textarea
                                            value={diagFormData.description}
                                            onChange={(e) => setDiagFormData(prev => ({ ...prev, description: e.target.value }))}
                                            rows={3}
                                            placeholder="Summary of tests covered..."
                                            className="w-full p-2 bg-slate-50 border border-slate-300 rounded-none text-xs font-medium text-slate-900 focus:outline-none focus:border-blue-500 focus:bg-white resize-none"
                                        />
                                    </div>
                                </div>
                            </div>

                            <div className="pt-3 border-t border-slate-200 flex justify-end gap-2 shrink-0">
                                <button
                                    type="button"
                                    onClick={() => setIsDiagModalOpen(false)}
                                    className="px-4 py-1.5 bg-slate-200 hover:bg-slate-300 text-slate-700 rounded-none text-xs font-bold cursor-pointer"
                                >
                                    Cancel
                                </button>
                                <button
                                    type="submit"
                                    disabled={diagSaving}
                                    className="px-5 py-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded-none text-xs font-bold transition flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                                >
                                    {diagSaving ? (
                                        <>
                                            <Loader2 size={13} className="animate-spin" />
                                            <span>Saving...</span>
                                        </>
                                    ) : (
                                        <span>{editingDiagPackage ? 'Update Package' : 'Save Package'}</span>
                                    )}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}

            {/* Confirm Delete Dialog */}
            <ConfirmDialog
                isOpen={!!deleteTarget}
                title={deleteTarget?.type === 'SURGERY' ? 'Delete Surgery Package' : 'Delete Diagnostic Package'}
                message="Are you sure you want to delete this package?"
                onConfirm={handleDeleteConfirmed}
                onCancel={() => setDeleteTarget(null)}
                isLoading={isDeleting}
            />
        </div>
    );
}
