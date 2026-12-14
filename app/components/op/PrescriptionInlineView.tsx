-'use client';

import { useState, useEffect, useRef, useMemo } from 'react';
import { toast } from 'sonner';
import {
  Plus, X, Search, Check, Save, Printer, Mail, Trash2, Edit2,
  Loader2, History, Pill, AlertCircle, FileText, ChevronDown,
  Activity, Heart, Thermometer, ShieldAlert, FileSpreadsheet,
  Sparkles, Stethoscope, RefreshCw, Layers, Settings
} from 'lucide-react';
import { DEFAULT_DIAGNOSIS_GROUPS } from './DiagnosisPicklistModal';
import RichTextEditor from '@/app/components/common/RichTextEditor';
import VitalChartsModal from './prescription/VitalChartsModal';
import PharmacyBillsModal from './prescription/PharmacyBillsModal';
import SavePackageModal from './prescription/SavePackageModal';


interface PrescriptionInlineViewProps {
  opVisitId?: string;
  admissionId?: string;
  visitStatus?: string;
  patient?: any;
  admission?: any;
  visitVitals?: {
    weight?: string | null;
    height?: string | null;
    bloodPressure?: string | null;
    saturation?: string | null;
    temperature?: string | null;
    pulseRate?: string | null;
  };
  patientAllergies?: any[];
  diagnosis?: string | null;
  adviceText?: string;
  isReadOnly?: boolean;
  onAdviceChange?: (val: string) => void;
  onCompleteConsultation?: () => void;
  onUpdateVitals?: (data: any) => Promise<void>;
  initialItems?: any[];
  onSyncPrescriptions?: (items: any[]) => void;
  onClose?: () => void;
}

interface MedicineItem {
  id: string;
  isDbRecord?: boolean;
  type: string;
  name: string;
  genericName: string;
  dosage: string;
  route?: string;
  frequency: string;
  duration: string;
  beforeAfterFood: string;
  laterality: string;
  instruction: string;
  notes: string;
  status?: 'ACTIVE' | 'STOPPED' | string;
  stoppedReason?: string;
  stoppedDate?: string;
  replacementDrug?: string;
  isIvFluid?: boolean;
  quantity?: number;
  cost?: number;
  itemId?: string | number;
}

interface FavoriteMedPackage {
  id: string;
  name: string;
  medicines: string;
  genericName: string;
  items: MedicineItem[];
}

interface DraftEntryRow {
  id: string;
  genericName: string;
  name: string;
  dosage: string;
  route: 'PO' | 'IV' | 'IM' | 'SC' | 'ID' | 'PN';
  morn: string;
  noon: string;
  eve: string;
  night: string;
  quickFreq: string;
  foodTiming: 'Before Food' | 'After Food' | 'With Food' | 'N/A';
  durationNum: string;
  durationUnit: string;
  notes: string;
  showDropdown?: boolean;
}

const createBlankRow = (): DraftEntryRow => ({
  id: `row-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`,
  genericName: '',
  name: '',
  dosage: '',
  route: 'PO',
  morn: '0',
  noon: '0',
  eve: '0',
  night: '0',
  quickFreq: '',
  foodTiming: 'After Food',
  durationNum: '',
  durationUnit: 'Days',
  notes: '',
  showDropdown: false,
});

interface DiagnosisTreatmentProtocol {
  id: string;
  diagnosis: string;
  category: string;
  description: string;
  items: MedicineItem[];
}

const normalizeToMedicineItem = (m: any, idx: number): MedicineItem => {
  const cleanNote = (m.instructions || m.instruction || m.notes || '').replace(/\[PHARMA_DEDUCT:[^\]]+\]/g, '').trim();
  const rawDur = m.duration || '';
  const formattedDur = rawDur ? (rawDur.startsWith('×') ? rawDur : `× ${rawDur}`) : '—';
  const name = (m.name || m.medicineName || 'Medication').trim();
  const isStopped = m.status === 'STOPPED' || !!m.stoppedReason || m.isStopped;
  return {
    id: m.id || `med-item-${idx}-${Date.now()}`,
    isDbRecord: !!m.isDbRecord || (!!m.id && !String(m.id).startsWith('sub-') && !String(m.id).startsWith('med-') && !String(m.id).startsWith('draft-')),
    type: m.type || (m.route?.toLowerCase().includes('inj') ? 'Injection' : (m.route?.toLowerCase().includes('iv') ? 'IV Infusion' : 'Tablet')),
    name,
    genericName: m.genericName || name,
    dosage: m.dosage || m.dose || '1 Tab',
    route: m.route || (m.type === 'Injection' ? 'IM' : (m.type === 'IV Infusion' ? 'IV' : 'PO')),
    frequency: m.frequency || m.interval || '1 - 0 - 0 - 1',
    duration: isStopped ? 'Stopped' : formattedDur,
    beforeAfterFood: m.beforeAfterFood || (cleanNote.toLowerCase().includes('before') ? 'Before Food' : 'After Food'),
    laterality: m.laterality || 'N/A',
    instruction: cleanNote || 'After Food',
    notes: cleanNote || '—',
    status: isStopped ? 'STOPPED' : (m.status || 'ACTIVE'),
    stoppedReason: m.stoppedReason || (isStopped ? 'Discontinued / Adverse Reaction' : undefined),
    stoppedDate: m.stoppedDate,
    replacementDrug: m.replacementDrug
  };
};

export default function PrescriptionInlineView({
  opVisitId,
  admissionId,
  visitStatus = 'ACTIVE',
  patient,
  admission,
  visitVitals,
  patientAllergies = [],
  diagnosis,
  adviceText = '',
  isReadOnly = false,
  initialItems,
  onAdviceChange,
  onCompleteConsultation,
  onUpdateVitals,
  onSyncPrescriptions
}: PrescriptionInlineViewProps) {
  const [prescriptions, setPrescriptions] = useState<any[]>([]);
  const [pastPrescriptions, setPastPrescriptions] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [savingRx, setSavingRx] = useState(false);

  // Modals & Panels for NABH Compliance
  const [showVitalModal, setShowVitalModal] = useState(false);
  const [showPharmacyBillsModal, setShowPharmacyBillsModal] = useState(false);
  const [showDiagnosisMedicinesModal, setShowDiagnosisMedicinesModal] = useState(false);
  const [showFavorites, setShowFavorites] = useState(false);
  const [showPastPrescriptions, setShowPastPrescriptions] = useState(false);
  const [showSavePackageModal, setShowSavePackageModal] = useState(false);
  const [newPackageName, setNewPackageName] = useState('');
  const [favoriteSearch, setFavoriteSearch] = useState('');
  const [activeMedIndex, setActiveMedIndex] = useState<Record<string, number>>({});
  const medOptionRefs = useRef<Record<string, (HTMLDivElement | null)[]>>({});

  // Pharmacy Bills State
  const [pharmacyBills, setPharmacyBills] = useState<any[]>([]);
  const [loadingBills, setLoadingBills] = useState(false);

  // Local vitals state
  const [localVitals, setLocalVitals] = useState({
    bloodPressure: visitVitals?.bloodPressure || '',
    pulseRate: visitVitals?.pulseRate || '',
    temperature: visitVitals?.temperature || '',
    saturation: visitVitals?.saturation || '',
    weight: visitVitals?.weight || '',
    height: visitVitals?.height || '',
  });
  const [savingVitals, setSavingVitals] = useState(false);

  useEffect(() => {
    if (visitVitals) {
      setLocalVitals({
        bloodPressure: visitVitals.bloodPressure || '',
        pulseRate: visitVitals.pulseRate || '',
        temperature: visitVitals.temperature || '',
        saturation: visitVitals.saturation || '',
        weight: visitVitals.weight || '',
        height: visitVitals.height || '',
      });
    }
  }, [visitVitals]);

  // Doctor Packages / Favorites loaded dynamically from backend API & localStorage (no handcoded presets)
  const [customFavorites, setCustomFavorites] = useState<FavoriteMedPackage[]>([]);
  const [loadingPackages, setLoadingPackages] = useState(false);

  // Helper to parse individual diagnoses from composite strings or narrative notes
  function parseDiagnosisTerms(raw: string): string[] {
    if (!raw || !raw.trim()) return [];
    let parts: string[] = [];
    if (raw.includes('•')) {
      parts = raw.split('•')
        .map(p => p.replace(/(Additional Observations:|Patient.*Complaints Of:|Complaints Of:)/gi, '').trim());
    } else {
      parts = raw.split(/[\n,;]+/).map(p => p.trim());
    }
    const cleaned = parts
      .map(p => p.replace(/^[,\.\-\s]+|[,\.\-\s]+$/g, '').trim())
      .filter(p => p.length > 2 && !/^(patient|male|female|presents|with|complaints|additional|observations)/i.test(p));

    const seen = new Set<string>();
    const result: string[] = [];
    for (const item of cleaned) {
      const lower = item.toLowerCase();
      if (!seen.has(lower)) {
        seen.add(lower);
        result.push(item);
      }
    }
    return result;
  }

  // Dynamic Diagnosis Protocols state loaded from database & real visit prescriptions (no handcoded presets)
  const [savedProtocols, setSavedProtocols] = useState<DiagnosisTreatmentProtocol[]>([]);
  const [historicalVisits, setHistoricalVisits] = useState<any[]>([]);
  const [loadingProtocols, setLoadingProtocols] = useState(false);
  const [protocolSearch, setProtocolSearch] = useState('');
  const [savingProtocol, setSavingProtocol] = useState(false);

  // Extracted diagnoses for active visit
  const extractedDiagnoses = useMemo(() => parseDiagnosisTerms(diagnosis || ''), [diagnosis]);
  const [selectedCondition, setSelectedCondition] = useState<string>('');

  // All standard diagnoses from master catalog + hospital custom master for autocomplete / suggestions
  const allMasterDiagnoses = useMemo(() => {
    let sourceGroups = DEFAULT_DIAGNOSIS_GROUPS;
    try {
      if (typeof window !== 'undefined') {
        const saved = localStorage.getItem('hms_diagnosis_master');
        if (saved) {
          const parsed = JSON.parse(saved);
          if (Array.isArray(parsed) && parsed.length > 0) {
            sourceGroups = parsed;
          }
        }
      }
    } catch {}
    return Array.from(new Set(sourceGroups.flatMap(g => g.diagnoses))).sort();
  }, []);

  // Protocol Mapping Editor state
  const [showMappingEditor, setShowMappingEditor] = useState(false);
  const [mapDiagnosisName, setMapDiagnosisName] = useState('');
  const [mapCategoryName, setMapCategoryName] = useState('General OPD');
  const [mapDescription, setMapDescription] = useState('');
  const [mapItems, setMapItems] = useState<MedicineItem[]>([]);

  // Diagnosis & Medicine combobox states for protocol mapping (scrollable & searchable)
  const [isDiagnosisDropdownOpen, setIsDiagnosisDropdownOpen] = useState(false);
  const [isMedicineDropdownOpen, setIsMedicineDropdownOpen] = useState(false);
  const diagnosisDropdownRef = useRef<HTMLDivElement>(null);
  const medicineDropdownRef = useRef<HTMLDivElement>(null);

  const filteredMasterDiagnoses = useMemo(() => {
    if (!mapDiagnosisName.trim()) return allMasterDiagnoses;
    const q = mapDiagnosisName.toLowerCase();
    return allMasterDiagnoses.filter(d => d.toLowerCase().includes(q));
  }, [allMasterDiagnoses, mapDiagnosisName]);

  // Drug input state within mapping editor
  const [mapDrugName, setMapDrugName] = useState('');
  const [mapDrugGeneric, setMapDrugGeneric] = useState('');
  const [mapDrugDosage, setMapDrugDosage] = useState('500mg');
  const [mapDrugFrequency, setMapDrugFrequency] = useState('1 - 0 - 0 - 1');
  const [mapDrugDuration, setMapDrugDuration] = useState('0 days');
  const [mapDrugTiming, setMapDrugTiming] = useState('After Food');
  const [mapDrugInstructions, setMapDrugInstructions] = useState('After Food');
  const [mapDrugRoute, setMapDrugRoute] = useState('Tablet');

  const fetchPackages = async () => {
    setLoadingPackages(true);
    try {
      const res = await fetch('/api/clinical/prescription-packages');
      const data = await res.json();
      if (data.success && Array.isArray(data.data)) {
        setCustomFavorites(data.data);
      }
    } catch {
      try {
        const saved = localStorage.getItem('op_doctor_med_packages');
        if (saved) {
          const parsed = JSON.parse(saved);
          if (Array.isArray(parsed)) {
            setCustomFavorites(parsed.filter((p: any) => !['fav-med-1', 'fav-med-2', 'fav-med-3'].includes(p.id)));
          }
        }
      } catch {}
    } finally {
      setLoadingPackages(false);
    }
  };

  useEffect(() => {
    fetchPackages();
  }, []);

  const fetchDiagnosisProtocols = async (diagQuery?: string) => {
    setLoadingProtocols(true);
    try {
      const q = diagQuery !== undefined ? diagQuery : (selectedCondition || (extractedDiagnoses[0] || diagnosis || ''));
      const res = await fetch(`/api/clinical/diagnosis-protocols?diagnosis=${encodeURIComponent(q)}`);
      const result = await res.json();
      if (result.success) {
        setSavedProtocols(result.savedProtocols || []);
        setHistoricalVisits(result.historicalVisits || []);
      }
    } catch (e) {
      console.error('Error loading diagnosis protocols:', e);
    } finally {
      setLoadingProtocols(false);
    }
  };

  useEffect(() => {
    if (showDiagnosisMedicinesModal) {
      const initial = extractedDiagnoses.length > 0 ? extractedDiagnoses[0] : (diagnosis || '');
      setSelectedCondition(initial);
      setProtocolSearch(initial);
      fetchDiagnosisProtocols(initial);
    }
  }, [showDiagnosisMedicinesModal, diagnosis, extractedDiagnoses]);



  const draftStorageKey = opVisitId
    ? `hms_rx_draft_op_${opVisitId}`
    : admissionId
    ? `hms_rx_draft_ip_${admissionId}`
    : null;

  // Draft prescription items for the current session (pre-filled from initialItems or saved localStorage draft)
  const [draftItems, setDraftItems] = useState<MedicineItem[]>(() => {
    if (Array.isArray(initialItems) && initialItems.length > 0) {
      return initialItems.map(normalizeToMedicineItem);
    }
    if (draftStorageKey && typeof window !== 'undefined') {
      try {
        const saved = localStorage.getItem(draftStorageKey);
        if (saved) {
          const parsed = JSON.parse(saved);
          if (Array.isArray(parsed) && parsed.length > 0) {
            return parsed.map(normalizeToMedicineItem);
          }
        }
      } catch {
        // Ignore storage errors
      }
    }
    return [];
  });

  // Persist unsaved draft items to localStorage so leaving the page never loses added medicines
  useEffect(() => {
    if (!draftStorageKey || typeof window === 'undefined') return;
    try {
      if (draftItems.length > 0) {
        localStorage.setItem(draftStorageKey, JSON.stringify(draftItems));
      } else {
        localStorage.removeItem(draftStorageKey);
      }
    } catch {
      // Ignore storage errors
    }
  }, [draftItems, draftStorageKey]);

  // Multi-row entry state
  const [entryRows, setEntryRows] = useState<DraftEntryRow[]>([
    createBlankRow(),
    createBlankRow(),
  ]);

  const updateRow = (id: string, updates: Partial<DraftEntryRow>) => {
    setEntryRows(prev => prev.map(r => r.id === id ? { ...r, ...updates } : r));
  };

  const addRow = () => {
    setEntryRows(prev => [...prev, createBlankRow()]);
  };

  const removeRow = (id: string) => {
    setEntryRows(prev => {
      const filtered = prev.filter(r => r.id !== id);
      return filtered.length > 0 ? filtered : [createBlankRow()];
    });
  };

  const getCatalogMatches = (q: string) => {
    if (!q || !q.trim()) return masterMedicines.slice(0, 15);
    const lower = q.toLowerCase().trim();
    return masterMedicines.filter((m: any) =>
      (m.genericName || '').toLowerCase().includes(lower) ||
      (m.itemName || '').toLowerCase().includes(lower) ||
      (m.itemCode || '').toLowerCase().includes(lower)
    ).slice(0, 20);
  };

  // Current Input Form state (Matching 21_prescription_form_and_table.jpg)
  const [medType, setMedType] = useState('Tablet');
  const [medName, setMedName] = useState('');
  const [genericName, setGenericName] = useState('');
  const [dosage, setDosage] = useState('');
  
  // Timing box states
  const [morn, setMorn] = useState('0');
  const [noon, setNoon] = useState('0');
  const [eve, setEve] = useState('0');
  const [night, setNight] = useState('0');
  const [quickFreq, setQuickFreq] = useState('');

  const [foodTiming, setFoodTiming] = useState<'Before Food' | 'After Food' | 'With Food' | 'N/A'>('After Food');
  const [laterality, setLaterality] = useState<'Left' | 'Right' | 'Both' | 'N/A'>('N/A');
  const [route, setRoute] = useState<'PO' | 'IV' | 'IM' | 'SC' | 'ID' | 'PN'>('PO');
  const [durationNum, setDurationNum] = useState('0');
  const [durationUnit, setDurationUnit] = useState('Days');
  const [instruction, setInstruction] = useState('After Food');
  const [itemNotes, setItemNotes] = useState('');

  // Pharmacy Autocomplete state
  const [masterMedicines, setMasterMedicines] = useState<any[]>([]);
  const [searchResults, setSearchResults] = useState<any[]>([]);
  const [searching, setSearching] = useState(false);
  const [showDropdown, setShowDropdown] = useState(false);
  const searchContainerRef = useRef<HTMLDivElement>(null);

  // Edit states for pencil icons
  const [inlineEdit, setInlineEdit] = useState<{ itemId: string; field: string } | null>(null);
  const [inlineEditValue, setInlineEditValue] = useState('');
  const [editingItemId, setEditingItemId] = useState<string | null>(null);

  // Inpatient IV Fluids & Blood Prescription state
  const [ivFluidItems, setIvFluidItems] = useState<Array<{ id: string; name: string; totalVolume: string; rateMlHr: string; additives: string; qty: number; amount: number; date: string }>>([]);
  const [ivFluidName, setIvFluidName] = useState('');
  const [ivFluidVolume, setIvFluidVolume] = useState('');
  const [ivFluidRate, setIvFluidRate] = useState('');
  const [ivFluidAdditives, setIvFluidAdditives] = useState('');
  const [selectedIvMed, setSelectedIvMed] = useState<any>(null);
  const [showIvDropdown, setShowIvDropdown] = useState(false);
  const [savingIvFluid, setSavingIvFluid] = useState(false);

  const canEdit = visitStatus !== 'COMPLETED' && visitStatus !== 'CANCELLED' && !isReadOnly;

  // Fetch current and past prescriptions from API
  const fetchPrescriptions = async () => {
    try {
      if (admissionId) {
        const res = await fetch(`/api/ip/admissions/${admissionId}/medications?fresh=true`);
        if (res.ok) {
          const meds = await res.json();
          if (Array.isArray(meds)) {
            const isIvFluid = (it: any) =>
              it.duration === 'IV Fluid' ||
              String(it.notes || '').includes('[IV_FLUID]') ||
              String(it.frequency || '').startsWith('IV_FLUID');

            const parsedIvFluids = meds.filter(isIvFluid).map((it: any) => {
              const rawNote = String(it.notes || '');
              const volMatch = rawNote.match(/Volume:\s*([^|]+)/i);
              const rateMatch = rawNote.match(/Rate:\s*([^|]+)/i);
              const addMatch = rawNote.match(/Additives:\s*([^|\[]+)/i);
              const qtyMatch = rawNote.match(/Qty:\s*(\d+)/i);
              return {
                id: it.id,
                name: it.medicineName,
                totalVolume: volMatch ? volMatch[1].trim() : (it.dosage || '500 ml'),
                rateMlHr: rateMatch ? rateMatch[1].trim() : '75 ml/hr',
                additives: addMatch ? addMatch[1].trim() : 'Nil',
                qty: qtyMatch ? parseInt(qtyMatch[1], 10) : 1,
                amount: Number(it.cost || 0),
                date: it.startDate ? new Date(it.startDate).toLocaleDateString('en-GB') : new Date().toLocaleDateString('en-GB'),
              };
            });
            setIvFluidItems(parsedIvFluids);

            const loadedItems: MedicineItem[] = meds.filter((it: any) => !isIvFluid(it)).map((it: any) => {
              const cleanNote = (it.notes || '').replace(/\[PHARMA_DEDUCT:[^\]]+\]/g, '').trim();
              return {
                id: it.id,
                isDbRecord: true,
                type: it.route?.toLowerCase().includes('inj') ? 'Injection' : (it.route?.toLowerCase().includes('iv') ? 'IV Infusion' : 'Tablet'),
                name: it.medicineName,
                genericName: it.medicineName,
                dosage: it.dosage || '—',
                route: it.route || (it.route?.toLowerCase().includes('inj') ? 'IM' : (it.route?.toLowerCase().includes('iv') ? 'IV' : 'PO')),
                frequency: it.frequency || '1 - 0 - 0 - 1',
                duration: it.duration ? `× ${it.duration}` : '—',
                beforeAfterFood: 'After Food',
                laterality: 'N/A',
                instruction: cleanNote || 'After Food',
                notes: cleanNote || '—',
              };
            });
            // If initialItems was provided from the active form (e.g. today's active round prescriptions),
            // preserve them in draftItems so the doctor sees all currently prescribed items!
            if (Array.isArray(initialItems) && initialItems.length > 0) {
              setDraftItems(initialItems.map(normalizeToMedicineItem));
            } else if (!initialItems && draftItems.length === 0) {
              setDraftItems([]);
            }
            // Store loaded historical meds into pastPrescriptions so doctor can view/repeat with "Show / Hide Past Prescription"
            setPastPrescriptions([{
              id: `adm-${admissionId}`,
              visitDate: new Date(),
              doctorFirstName: admission?.doctor?.firstName || 'Attending',
              doctorLastName: admission?.doctor?.lastName || 'Doctor',
              items: loadedItems
            }]);
          }
        }
        return;
      }

      if (!opVisitId) return;

      const res = await fetch(`/api/op/visits/${opVisitId}/prescriptions`);
      if (res.ok) {
        const result = await res.json();
        if (result.success && Array.isArray(result.data)) {
          const current = result.data.filter((p: any) => p.opVisitId === opVisitId);
          const past = result.data.filter((p: any) => p.opVisitId !== opVisitId);
          setPrescriptions(current);
          setPastPrescriptions(past);

          // If current visit already has items in DB, load them into draft if draft is empty
          if (current.length > 0 && draftItems.length === 0) {
            const loadedItems: MedicineItem[] = current.flatMap((rx: any) =>
              (rx.items || []).map((it: any) => ({
                id: it.id,
                type: 'Tablet',
                name: it.medicineName,
                genericName: it.medicineName,
                dosage: it.dosage || '—',
                route: it.route || 'PO',
                frequency: it.frequency || '1 - 0 - 0 - 1',
                duration: it.duration ? `× ${it.duration}` : '—',
                beforeAfterFood: it.beforeAfterFood || 'After Food',
                laterality: 'N/A',
                instruction: it.instructions || it.beforeAfterFood || 'After Food',
                notes: '',
              }))
            );
            if (loadedItems.length > 0) {
              setDraftItems(loadedItems);
            }
          }
        }
      }
    } catch (err) {
      console.error('Error fetching prescriptions:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchPrescriptions();
  }, [opVisitId, admissionId]);

  // Load all pharmacy catalog medicines on mount
  useEffect(() => {
    fetch('/api/pharmacy/medicines')
      .then(res => res.json())
      .then(result => {
        if (result.success && Array.isArray(result.data)) {
          setMasterMedicines(result.data);
        }
      })
      .catch(err => console.error('Error loading pharmacy medicines:', err));
  }, []);

  // Filtered medicines for instant dropdown response
  const displayedMedicines = useMemo(() => {
    if (!medName || !medName.trim()) {
      return masterMedicines.slice(0, 15);
    }
    const q = medName.toLowerCase().trim();
    return masterMedicines.filter((m: any) =>
      (m.itemName || '').toLowerCase().includes(q) ||
      (m.genericName || '').toLowerCase().includes(q) ||
      (m.itemCode || '').toLowerCase().includes(q)
    ).slice(0, 20);
  }, [medName, masterMedicines]);

  const filteredMasterMedicinesForMapping = useMemo(() => {
    if (!mapDrugName || !mapDrugName.trim()) {
      return masterMedicines.slice(0, 30);
    }
    const q = mapDrugName.toLowerCase().trim();
    return masterMedicines.filter((m: any) =>
      (m.itemName || '').toLowerCase().includes(q) ||
      (m.name || '').toLowerCase().includes(q) ||
      (m.genericName || '').toLowerCase().includes(q) ||
      (m.itemCode || '').toLowerCase().includes(q)
    ).slice(0, 50);
  }, [mapDrugName, masterMedicines]);

  // Close dropdown on outside click
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (searchContainerRef.current && !searchContainerRef.current.contains(e.target as Node)) {
        setShowDropdown(false);
      }
      if (diagnosisDropdownRef.current && !diagnosisDropdownRef.current.contains(e.target as Node)) {
        setIsDiagnosisDropdownOpen(false);
      }
      if (medicineDropdownRef.current && !medicineDropdownRef.current.contains(e.target as Node)) {
        setIsMedicineDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

// Distinct amber pencil edit icon matching docdoc UI (21_prescription_form_and_table.jpg)
function PencilEditIcon({ onClick, title = 'Edit' }: { onClick?: () => void; title?: string }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="inline-flex items-center justify-center p-0.5 text-[#b45309] hover:text-[#78350f] hover:bg-amber-100 rounded cursor-pointer transition-colors"
      title={title}
    >
      <svg
        width="11"
        height="11"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.5"
        strokeLinecap="round"
        strokeLinejoin="round"
        className="pointer-events-none"
      >
        <path d="M17 3a2.85 2.83 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5Z" />
        <path d="m15 5 4 4" />
      </svg>
    </button>
  );
}

  // Save inline cell edit
  const handleSaveInlineEdit = (itemId: string, field: string, value: string) => {
    setDraftItems(prev =>
      prev.map(it => {
        if (it.id === itemId) {
          return { ...it, [field]: value };
        }
        return it;
      })
    );
    setInlineEdit(null);
    toast.success('Updated');
  };

  // Load item into form for comprehensive editing
  const handleLoadItemForFullEdit = (item: MedicineItem) => {
    setEditingItemId(item.id);
    const durMatch = item.duration.match(/(\d+)\s*(days|weeks|months)/i);
    const parts = item.frequency.split(/[\s-]+/).filter(Boolean);
    let m = '0', noon = '0', ev = '0', n = '0', qf = '';
    if (parts.length === 4) {
      m = parts[0]; noon = parts[1]; ev = parts[2]; n = parts[3];
    } else if (item.frequency === '1-0-1' || item.frequency === '1-1-1' || item.frequency === 'SOS') {
      qf = item.frequency;
    }

    const loadedRow: DraftEntryRow = {
      id: `edit-${item.id}`,
      genericName: item.genericName || item.name || '',
      name: item.name || '',
      dosage: item.dosage || '',
      route: (['PO', 'IV', 'IM', 'SC', 'ID', 'PN'].includes((item.route || '').toUpperCase()) ? (item.route?.toUpperCase() as any) : 'PO'),
      morn: m,
      noon: noon,
      eve: ev,
      night: n,
      quickFreq: qf,
      foodTiming: (['Before Food', 'After Food', 'With Food', 'N/A'].includes(item.beforeAfterFood) ? (item.beforeAfterFood as any) : 'After Food'),
      durationNum: durMatch ? durMatch[1] : '0',
      durationUnit: durMatch ? (durMatch[2].charAt(0).toUpperCase() + durMatch[2].slice(1).toLowerCase()) : 'Days',
      notes: item.notes || '',
      showDropdown: false,
    };
    setEntryRows([loadedRow]);
    toast.info(`Editing ${item.genericName || item.name} in the form above`);
    if (searchContainerRef.current) {
      searchContainerRef.current.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  };

  // Cancel full edit
  const handleCancelFullEdit = () => {
    setEditingItemId(null);
    setEntryRows([createBlankRow(), createBlankRow()]);
  };

  // Add or update medicine to draft table (Multi-row support)
  const handleAddAllMedicines = () => {
    if (editingItemId) {
      const row = entryRows[0];
      if (!row || (!row.genericName.trim() && !row.name.trim())) {
        toast.error('Please enter a medicine generic name');
        return;
      }
      const formattedFrequency = row.quickFreq || `${row.morn || '0'} - ${row.noon || '0'} - ${row.eve || '0'} - ${row.night || '0'}`;
      const name = (row.genericName || row.name || 'Medication').trim();

      const next = draftItems.map(it => {
        if (it.id === editingItemId) {
          return {
            ...it,
            name: row.name.trim() || name,
            genericName: row.genericName.trim() || name,
            dosage: row.dosage.trim() || '1 Tab',
            route: row.route || 'PO',
            frequency: formattedFrequency,
            duration: `× ${row.durationNum || '0'} ${row.durationUnit.toLowerCase()}`,
            beforeAfterFood: row.foodTiming,
            instruction: row.notes.trim() || row.foodTiming,
            notes: row.notes.trim(),
          };
        }
        return it;
      });
      setDraftItems(next);
      if (onSyncPrescriptions) onSyncPrescriptions(next);
      toast.success(`Updated ${name}`);
      handleCancelFullEdit();
      return;
    }

    const filledRows = entryRows.filter(r => r.genericName.trim() || r.name.trim());
    if (filledRows.length === 0) {
      toast.error('Please enter at least one medication generic name');
      return;
    }

    const newItems: MedicineItem[] = filledRows.map((r, idx) => {
      const formattedFrequency = r.quickFreq || `${r.morn || '0'} - ${r.noon || '0'} - ${r.eve || '0'} - ${r.night || '0'}`;
      const name = (r.genericName || r.name || 'Medication').trim();
      return {
        id: `med-${Date.now()}-${idx}-${Math.random()}`,
        isDbRecord: false,
        type: r.route === 'IV' ? 'IV Infusion' : (r.route === 'IM' ? 'Injection' : 'Tablet'),
        name: r.genericName.trim() || r.name.trim() || name,
        genericName: r.genericName.trim() || name,
        dosage: r.dosage.trim() || '1 Tab',
        route: r.route || 'PO',
        frequency: formattedFrequency,
        duration: `× ${r.durationNum || '0'} ${r.durationUnit.toLowerCase()}`,
        beforeAfterFood: r.foodTiming,
        laterality: 'N/A',
        instruction: r.notes.trim() || r.foodTiming,
        notes: r.notes.trim(),
      };
    });

    const next = [...draftItems, ...newItems];
    setDraftItems(next);
    if (onSyncPrescriptions) onSyncPrescriptions(next);

    toast.success(`Added ${newItems.length} medication(s) to prescription`);
    setEntryRows([createBlankRow(), createBlankRow()]);
  };

  const handleAddMedicine = handleAddAllMedicines;

  // Add items from a Favorite Package
  const handleAddFavorite = (fav: FavoriteMedPackage) => {
    const freshItems = fav.items.map(it => ({
      ...it,
      id: `med-fav-${Date.now()}-${Math.random()}`
    }));
    const next = [...draftItems, ...freshItems];
    setDraftItems(next);
    if (onSyncPrescriptions) onSyncPrescriptions(next);
    toast.success(`Added ${freshItems.length} medicine(s) from "${fav.name}"`);
  };

  // Add items from a Past Prescription
  const handleAddPastPrescription = (pastRx: any) => {
    const pastItems = (pastRx.items || []).map((it: any) => ({
      id: `med-past-${Date.now()}-${Math.random()}`,
      type: it.route === 'TOPICAL' ? 'Drops' : 'Tablet',
      name: it.medicineName,
      genericName: it.medicineName,
      dosage: it.dosage || '1 Tab',
      route: it.route || 'PO',
      frequency: it.frequency || '1 - 0 - 0 - 1',
      duration: it.duration ? (it.duration.startsWith('×') ? it.duration : `× ${it.duration}`) : '× 0 days',
      beforeAfterFood: it.beforeAfterFood || 'After Food',
      laterality: 'N/A',
      instruction: it.instructions || it.beforeAfterFood || 'After Food',
      notes: '',
    }));
    if (pastItems.length > 0) {
      setDraftItems(prev => {
        const next = [...prev, ...pastItems];
        if (onSyncPrescriptions) onSyncPrescriptions(next);
        return next;
      });
      toast.success(`Re-prescribed ${pastItems.length} medication(s) from past prescription`);
    } else {
      toast.info('No medications found in this past prescription');
    }
  };

  // Save Vitals to Backend
  const handleSaveVitals = async () => {
    if (!onUpdateVitals) {
      toast.info('Vitals updated');
      setShowVitalModal(false);
      return;
    }
    setSavingVitals(true);
    try {
      await onUpdateVitals(localVitals);
      setShowVitalModal(false);
    } catch {
      toast.error('Failed to save vitals');
    } finally {
      setSavingVitals(false);
    }
  };

  // Fetch Pharmacy Invoices for Patient
  const handleOpenPharmacyBills = async () => {
    setShowPharmacyBillsModal(true);
    const pId = patient?.id || admission?.patientId || admission?.patient?.id;
    if (!pId) return;
    setLoadingBills(true);
    try {
      const res = await fetch(`/api/patients/${pId}/bills`);
      const resJson = await res.json();
      if (resJson.success && Array.isArray(resJson.data)) {
        setPharmacyBills(resJson.data);
      }
    } catch (e) {
      console.error('Failed to load pharmacy bills:', e);
      toast.error('Could not load pharmacy bills');
    } finally {
      setLoadingBills(false);
    }
  };

  // Save Current Draft as a Reusable Package (Dynamic API + local)
  const handleSaveCurrentAsPackage = async () => {
    if (!newPackageName.trim()) {
      toast.error('Please enter a package name');
      return;
    }
    if (draftItems.length === 0) {
      toast.error('Draft table is empty. Add at least one medication first.');
      return;
    }

    const payload = {
      name: newPackageName.trim(),
      medicines: draftItems.map(it => `${it.name} ${it.dosage}`).join(', '),
      genericName: draftItems.map(it => it.genericName || it.name).join(' / '),
      items: draftItems,
    };

    try {
      const res = await fetch('/api/clinical/prescription-packages', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      const data = await res.json();
      if (data.success) {
        toast.success(`Saved "${newPackageName}" package (${draftItems.length} items)`);
        if (data.all) {
          setCustomFavorites(data.all);
          try { localStorage.setItem('op_doctor_med_packages', JSON.stringify(data.all)); } catch {}
        } else {
          fetchPackages();
        }
      } else {
        toast.error(data.error || 'Failed to save package');
      }
    } catch {
      const newPkg: FavoriteMedPackage = {
        id: `pkg-${Date.now()}`,
        ...payload
      };
      const updated = [newPkg, ...customFavorites];
      setCustomFavorites(updated);
      try { localStorage.setItem('op_doctor_med_packages', JSON.stringify(updated)); } catch {}
      toast.success(`Saved "${newPkg.name}" package (${draftItems.length} items)`);
    }

    setNewPackageName('');
    setShowSavePackageModal(false);
  };

  // Delete a Custom Package
  const handleDeletePackage = async (pkgId: string) => {
    try {
      await fetch(`/api/clinical/prescription-packages?id=${encodeURIComponent(pkgId)}`, {
        method: 'DELETE'
      });
    } catch {}
    const updated = customFavorites.filter(p => p.id !== pkgId);
    setCustomFavorites(updated);
    try { localStorage.setItem('op_doctor_med_packages', JSON.stringify(updated)); } catch {}
    toast.success('Package removed');
  };

  // Open Protocol Mapping Editor
  const handleOpenMappingEditor = (prefillDiag?: string) => {
    const d = prefillDiag || selectedCondition || protocolSearch || (extractedDiagnoses[0] || diagnosis || '');
    setMapDiagnosisName(d);
    setMapCategoryName('General OPD');
    setMapDescription(`Standard clinical treatment guideline for ${d}`);
    setMapItems([]);
    setMapDrugName('');
    setMapDrugGeneric('');
    setShowMappingEditor(true);
  };

  // Add drug item to current mapping editor draft
  const handleAddDrugToMapping = () => {
    if (!mapDrugName.trim()) {
      toast.error('Please enter a medicine name');
      return;
    }
    const newItem: MedicineItem = {
      id: `map-${Date.now()}-${Math.random()}`,
      type: mapDrugRoute,
      name: mapDrugName.trim(),
      genericName: mapDrugGeneric.trim() || mapDrugName.trim(),
      dosage: mapDrugDosage.trim() || '1 Tab',
      frequency: mapDrugFrequency.trim() || '1 - 0 - 0 - 1',
      duration: `× ${mapDrugDuration.trim()}`,
      beforeAfterFood: mapDrugTiming,
      laterality: 'N/A',
      instruction: mapDrugInstructions.trim() || mapDrugTiming,
      notes: ''
    };
    setMapItems(prev => [...prev, newItem]);
    setMapDrugName('');
    setMapDrugGeneric('');
    toast.success(`Added ${newItem.name} to protocol`);
  };

  // Save complete protocol mapping to database
  const handleSaveProtocolMapping = async () => {
    if (!mapDiagnosisName.trim()) {
      toast.error('Please enter a diagnosis name');
      return;
    }
    if (mapItems.length === 0) {
      toast.error('Please add at least one medication to the protocol');
      return;
    }

    setSavingProtocol(true);
    try {
      const res = await fetch('/api/clinical/diagnosis-protocols', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          diagnosis: mapDiagnosisName.trim(),
          category: mapCategoryName.trim(),
          description: mapDescription.trim() || `Protocol for ${mapDiagnosisName.trim()}`,
          items: mapItems
        })
      });
      const data = await res.json();
      if (data.success) {
        toast.success(`Protocol mapped for "${mapDiagnosisName.trim()}" (${mapItems.length} medicines)`);
        setShowMappingEditor(false);
        fetchDiagnosisProtocols(selectedCondition || mapDiagnosisName.trim());
      } else {
        toast.error(data.error || 'Failed to save protocol');
      }
    } catch {
      toast.error('Network error saving protocol');
    } finally {
      setSavingProtocol(false);
    }
  };

  // Map current prescription draft directly to a target diagnosis
  const handleMapCurrentDraftToDiagnosis = async (targetDiag: string) => {
    if (!targetDiag) return;
    if (draftItems.length === 0) {
      toast.error('Prescription draft is empty. Add medicines in table first.');
      return;
    }
    setSavingProtocol(true);
    try {
      const res = await fetch('/api/clinical/diagnosis-protocols', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          diagnosis: targetDiag.trim(),
          category: 'Standard Clinical Regimen',
          description: `Treatment protocol for ${targetDiag.trim()} (${draftItems.length} medications)`,
          items: draftItems
        })
      });
      const data = await res.json();
      if (data.success) {
        toast.success(`Mapped current prescription to "${targetDiag.trim()}"`);
        fetchDiagnosisProtocols(targetDiag.trim());
      } else {
        toast.error(data.error || 'Failed to save protocol');
      }
    } catch {
      toast.error('Error saving clinical protocol');
    } finally {
      setSavingProtocol(false);
    }
  };

  // Save current prescription draft as clinical protocol for diagnosis
  const handleSaveCurrentAsProtocol = async () => {
    const diag = selectedCondition || protocolSearch.trim() || (extractedDiagnoses[0] || diagnosis || '').trim();
    if (!diag) {
      toast.error('Please enter a diagnosis name to save this protocol');
      return;
    }
    handleMapCurrentDraftToDiagnosis(diag);
  };

  // Delete dynamic diagnosis protocol
  const handleDeleteProtocol = async (protoId: string) => {
    try {
      await fetch(`/api/clinical/diagnosis-protocols?id=${encodeURIComponent(protoId)}`, {
        method: 'DELETE'
      });
      setSavedProtocols(prev => prev.filter(p => p.id !== protoId));
      toast.success('Protocol removed');
    } catch {
      toast.error('Failed to remove protocol');
    }
  };


  // Clinical Vitals Calculation
  const weightNum = parseFloat(localVitals.weight || '0');
  const heightNum = parseFloat(localVitals.height || '0');
  const calculatedBmi = weightNum > 0 && heightNum > 0 ? (weightNum / Math.pow(heightNum / 100, 2)).toFixed(1) : null;
  const calculatedBsa = weightNum > 0 && heightNum > 0 ? Math.sqrt((weightNum * heightNum) / 3600).toFixed(2) : null;

  const bpMatch = (localVitals.bloodPressure || '').match(/^(\d+)\s*\/\s*(\d+)$/);
  const systolic = bpMatch ? parseInt(bpMatch[1], 10) : null;
  const diastolic = bpMatch ? parseInt(bpMatch[2], 10) : null;
  const isHighBP = (systolic && systolic >= 140) || (diastolic && diastolic >= 90);
  const isFever = parseFloat(localVitals.temperature || '0') > 99.5;
  const isLowSpO2 = parseFloat(localVitals.saturation || '100') < 95;

  // Helper to commit currently pending input in the form into items list
  const getDraftItemsWithPending = (): MedicineItem[] => {
    let current = [...draftItems];
    const filledRows = entryRows.filter(r => r.genericName.trim() || r.name.trim());
    if (filledRows.length > 0) {
      const autoItems: MedicineItem[] = filledRows.map((r, idx) => {
        const formattedFrequency = r.quickFreq || `${r.morn || '0'} - ${r.noon || '0'} - ${r.eve || '0'} - ${r.night || '0'}`;
        const name = (r.genericName || r.name || 'Medication').trim();
        return {
          id: `med-${Date.now()}-${idx}-${Math.random()}`,
          isDbRecord: false,
          type: r.route === 'IV' ? 'IV Infusion' : (r.route === 'IM' ? 'Injection' : 'Tablet'),
          name: r.name.trim() || name,
          genericName: r.genericName.trim() || name,
          dosage: r.dosage.trim() || '1 Tab',
          route: r.route || 'PO',
          frequency: formattedFrequency,
          duration: `× ${r.durationNum || '0'} ${r.durationUnit.toLowerCase()}`,
          beforeAfterFood: r.foodTiming,
          laterality: 'N/A',
          instruction: r.notes.trim() || r.foodTiming,
          notes: r.notes.trim(),
        };
      });
      current.push(...autoItems);
      setDraftItems(current);
      setEntryRows([createBlankRow(), createBlankRow()]);
    }
    return current;
  };


  const handleAddIvFluidOrder = (preset?: { name: string; totalVolume: string; rateMlHr: string; additives: string }) => {
    if (!admissionId) return;
    const finalName = (preset?.name ?? ivFluidName).trim();
    const finalVolume = (preset?.totalVolume ?? ivFluidVolume).trim() || '500 ml';
    const finalRate = (preset?.rateMlHr ?? ivFluidRate).trim() || '75 ml/hr';
    const finalAdditives = (preset?.additives ?? ivFluidAdditives).trim() || 'Nil';

    if (!finalName) {
      toast.error('Please enter or select an IV Fluid / Blood product name');
      return;
    }

    const matchedCatalog = selectedIvMed || masterMedicines.find((m: any) =>
      (m.itemName || '').toLowerCase() === finalName.toLowerCase() ||
      (m.genericName || '').toLowerCase() === finalName.toLowerCase()
    );

    const newIvItem: MedicineItem = {
      id: `iv-draft-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      isDbRecord: false,
      isIvFluid: true,
      type: 'IV Infusion',
      name: finalName,
      genericName: finalName,
      dosage: finalVolume,
      route: 'IV',
      frequency: finalRate,
      duration: 'IV Fluid',
      beforeAfterFood: 'N/A',
      laterality: 'N/A',
      instruction: `[IV_FLUID] Volume: ${finalVolume} | Rate: ${finalRate} | Additives: ${finalAdditives}`,
      notes: `Additives: ${finalAdditives}`,
      quantity: 1,
      cost: undefined,
      itemId: matchedCatalog?.id,
    };

    const nextDrafts = [...draftItems, newIvItem];
    setDraftItems(nextDrafts);
    if (onSyncPrescriptions) onSyncPrescriptions(nextDrafts);

    if (!preset) {
      setIvFluidName('');
      setIvFluidVolume('');
      setIvFluidRate('');
      setIvFluidAdditives('');
      setSelectedIvMed(null);
    }
    toast.success(`Added ${finalName} to Prescription. Click "Send To Pharmacy" to confirm.`);
  };

  const handleRemoveIvFluidOrder = async (id: string, name: string) => {
    if (!admissionId) return;
    try {
      await fetch(`/api/ip/admissions/${admissionId}/medications?medId=${id}`, { method: 'DELETE' });
      setIvFluidItems(prev => prev.filter(item => item.id !== id));
      toast.success(`Removed IV Fluid: ${name}`);
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent('ip-iv-fluid-updated', { detail: { admissionId } }));
      }
    } catch (e) {
      toast.error('Failed to remove IV Fluid order');
    }
  };

  // Save full prescription to backend
  const handleSavePrescription = async (sentToPharmacy: boolean = false) => {
    const itemsToSave = getDraftItemsWithPending();
    if (itemsToSave.length === 0) {
      toast.error('Please search or add at least one medication before saving');
      return;
    }

    setSavingRx(true);
    try {
      const itemsPayload = itemsToSave.map(it => ({
        medicineName: it.name,
        dosage: it.dosage,
        frequency: it.frequency,
        duration: it.duration.replace(/^×\s*/, ''),
        beforeAfterFood: it.beforeAfterFood,
        instructions: it.instruction,
        route: it.route || 'PO',
      }));

      if (admissionId) {
        // Exclude stopped / discontinued medications from being billed or posted to IP bill!
        const newItemsToSave = itemsToSave.filter(it => !it.isDbRecord && it.status !== 'STOPPED' && !it.stoppedReason);
        if (newItemsToSave.length === 0) {
          toast.info('Medications synchronized. Discontinued drugs remain stopped and not billed.');
          if (onSyncPrescriptions) onSyncPrescriptions(itemsToSave);
          return;
        }

        let savedCount = 0;
        let lastError = '';
        for (const it of newItemsToSave) {
          try {
            const res = await fetch(`/api/ip/admissions/${admissionId}/medications`, {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                medicineName: it.name,
                dosage: it.dosage && it.dosage !== '—' ? it.dosage : 'N/A',
                frequency: it.isIvFluid ? 'IV_FLUID' : (it.frequency && it.frequency !== '—' ? it.frequency : '1 - 0 - 0 - 1'),
                duration: it.isIvFluid ? 'IV Fluid' : (it.duration ? it.duration.replace(/^×\s*/, '') : '1'),
                route: it.isIvFluid ? 'IV' : (it.type === 'Injection' ? 'IV' : (it.type === 'IV Infusion' ? 'IV Infusion' : (it.type || 'ORAL'))),
                quantity: it.quantity,
                itemId: it.itemId,
                cost: it.isIvFluid ? null : it.cost,
                notes: it.instruction || it.notes || '',
                prescribedBy: admission?.doctor ? `Dr. ${admission.doctor.firstName} ${admission.doctor.lastName}` : 'Attending Doctor'
              })
            });
            if (res.ok) {
              savedCount++;
            } else {
              const errData = await res.json().catch(() => ({}));
              console.error('Failed to post medication:', it.name, errData);
              lastError = errData.error || errData.details || 'Save failed';
            }
          } catch (postErr: any) {
            console.error('Error posting medication:', postErr);
            lastError = postErr.message;
          }
        }

        if (savedCount > 0) {
          if (sentToPharmacy) {
            try {
              await fetch(`/api/ip/admissions/${admissionId}/send-to-pharmacy`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                  items: newItemsToSave.map((it) => ({
                    medicineName: it.name,
                    dosage: it.dosage,
                    route: it.route || it.type || 'PO',
                    frequency: it.isIvFluid ? 'IV_FLUID' : it.frequency,
                    duration: it.isIvFluid ? 'IV Fluid' : it.duration,
                    quantity: it.quantity,
                    beforeAfterFood: it.beforeAfterFood,
                    instructions: it.instruction || it.notes || 'IP Billing',
                  })),
                  advice: adviceText || '',
                }),
              });
            } catch (pharmaErr) {
              console.warn('Could not sync IP prescription to pharmacy billing queue:', pharmaErr);
            }
          }
          if (draftStorageKey && typeof window !== 'undefined') {
            try { localStorage.removeItem(draftStorageKey); } catch {}
          }
          toast.success(`✓ Sent ${savedCount} medication(s) to Pharmacy & Drug Chart!`);
          if (typeof window !== 'undefined') {
            window.dispatchEvent(new CustomEvent('ip-iv-fluid-updated', { detail: { admissionId } }));
          }
          if (onSyncPrescriptions) onSyncPrescriptions(itemsToSave);
          await fetchPrescriptions();
        } else {
          toast.error(`Could not save medication: ${lastError || 'Server error'}`);
        }
        return;
      }

      if (!opVisitId) {
        toast.error('Missing visit or admission reference');
        return;
      }

      const res = await fetch(`/api/op/visits/${opVisitId}/prescriptions`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          items: itemsPayload,
          generalInstructions: adviceText || '',
          sentToPharmacy,
          actionType: sentToPharmacy ? 'send' : 'save',
        })
      });

      const data = await res.json();
      if (data.success) {
        if (draftStorageKey && typeof window !== 'undefined') {
          try { localStorage.removeItem(draftStorageKey); } catch {}
        }
        toast.success('Prescription saved & sent to Pharmacy!');
        fetchPrescriptions();
      } else {
        toast.error(data.error || 'Failed to save prescription');
      }
    } catch (err) {
      console.error('Error saving prescription:', err);
      toast.error('Network error saving prescription');
    } finally {
      setSavingRx(false);
    }
  };

  return (
    <div className="space-y-4 text-xs text-slate-800">

      {/* ── Top Button Strip (Matching 22_add_medicines_favorites_past_rx.jpg) ── */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-2.5">
        <div className="flex items-center gap-2 flex-wrap">
          <span className="font-bold text-slate-900 text-sm">Add Medicines</span>
          <button
            type="button"
            onClick={() => setShowVitalModal(true)}
            className="bg-[#2bb673] hover:bg-[#259b62] text-white text-[11px] font-bold px-2.5 py-1 rounded cursor-pointer transition-colors flex items-center gap-1.5 shadow-xs"
            title="NABH Clinical Assessment: View & Record Patient Vitals"
          >
            <Activity size={12} />
            <span>Vital Charts</span>
            {(isHighBP || isFever || isLowSpO2) && (
              <span className="w-2 h-2 rounded-full bg-rose-300 animate-ping" />
            )}
          </button>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <button
            type="button"
            onClick={handleOpenPharmacyBills}
            className="bg-[#791e5a] hover:bg-[#601446] text-white text-xs font-semibold px-2.5 py-1 rounded shadow-xs cursor-pointer transition-colors flex items-center gap-1.5"
            title="NABH MOM.6: View patient pharmacy purchase & dispensing history"
          >
            <FileSpreadsheet size={12} />
            <span>Open Past Pharmacy Bills</span>
          </button>
          <button
            type="button"
            onClick={() => setShowDiagnosisMedicinesModal(true)}
            className="bg-[#791e5a] hover:bg-[#601446] text-white text-xs font-semibold px-2.5 py-1 rounded shadow-xs cursor-pointer transition-colors flex items-center gap-1.5"
            title="NABH STG: Standard Treatment Guidelines mapped to diagnosis"
          >
            <Stethoscope size={12} />
            <span>Diagnosis Specific Medicines</span>
          </button>
          <button
            type="button"
            onClick={() => setShowFavorites(!showFavorites)}
            className={`${showFavorites ? 'bg-[#b45309]' : 'bg-[#d97706] hover:bg-[#b45309]'} text-white text-xs font-bold px-3 py-1 rounded shadow-xs cursor-pointer transition-colors flex items-center gap-1.5`}
            title="Doctor Pre-saved Medication Packages & Favorites"
          >
            <Sparkles size={12} />
            <span>{showFavorites ? 'Hide Packages & Favorites' : 'Doctor Packages & Favorites'}</span>
            {customFavorites.length > 0 && (
              <span className="bg-white text-amber-900 text-[10px] font-extrabold px-1.5 py-0.2 rounded-full ml-0.5">
                {customFavorites.length}
              </span>
            )}
          </button>
          <button
            type="button"
            onClick={() => setShowPastPrescriptions(!showPastPrescriptions)}
            className={`${showPastPrescriptions ? 'bg-[#b45309]' : 'bg-[#d97706] hover:bg-[#b45309]'} text-white text-xs font-bold px-3 py-1 rounded shadow-xs cursor-pointer transition-colors flex items-center gap-1.5`}
            title="NABH MOM.1 & MOM.3: Medication Reconciliation from past visits"
          >
            <History size={12} />
            <span>{showPastPrescriptions ? 'Hide Past Rx' : 'Show / Hide Past Prescription'}</span>
            {pastPrescriptions.length > 0 && (
              <span className="bg-white text-amber-900 text-[10px] font-extrabold px-1.5 py-0.2 rounded-full ml-0.5">
                {pastPrescriptions.length}
              </span>
            )}
          </button>
        </div>
      </div>

      {/* ── Collapsible Favorites & Past Prescriptions Panels (Matching 22_add_medicines_favorites_past_rx.jpg) ── */}
      {(showFavorites || showPastPrescriptions) && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 p-3 bg-slate-50 border border-slate-300 rounded animate-in fade-in duration-150">
          
          {/* Favorites / Order Sets Panel */}
          {showFavorites && (
            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <div className="flex items-center gap-1.5">
                  <h4 className="font-bold text-slate-800 text-xs flex items-center gap-1">
                    <Sparkles size={12} className="text-amber-600" />
                    Doctor Favorites & Packages
                  </h4>
                  <span className="text-[10px] text-slate-500 font-mono">({customFavorites.length})</span>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      if (draftItems.length === 0) {
                        toast.error('Add at least one medicine in table first to save as package');
                        return;
                      }
                      setShowSavePackageModal(true);
                    }}
                    className="bg-[#2bb673] hover:bg-[#259b62] text-white text-[10px] font-bold px-2 py-0.5 rounded cursor-pointer transition-colors"
                  >
                    + Save Draft as Package
                  </button>
                  <input
                    type="text"
                    value={favoriteSearch}
                    onChange={(e) => setFavoriteSearch(e.target.value)}
                    placeholder="Search package..."
                    className="w-32 bg-white border border-slate-300 rounded px-2 py-0.5 text-xs text-slate-900"
                  />
                </div>
              </div>
              <div className="border border-slate-300 rounded bg-white overflow-hidden max-h-56 overflow-y-auto shadow-2xs">
                {loadingPackages ? (
                  <div className="py-8 text-center text-slate-500 flex items-center justify-center gap-2">
                    <Loader2 size={16} className="animate-spin text-amber-600" />
                    <span>Loading saved packages...</span>
                  </div>
                ) : customFavorites.length === 0 ? (
                  <div className="py-7 px-4 text-center">
                    <Sparkles size={20} className="mx-auto text-amber-500 mb-1.5 opacity-80" />
                    <p className="font-bold text-slate-700 text-xs">No Custom Packages Saved Yet</p>
                    <p className="text-[11px] text-slate-500 mt-1 max-w-sm mx-auto leading-relaxed">
                      Add medications to your prescription draft below, then click <strong className="text-emerald-700 font-bold">+ Save Draft as Package</strong> to create reusable templates.
                    </p>
                  </div>
                ) : (
                  <table className="w-full text-xs text-left">
                    <thead className="bg-slate-100 border-b border-slate-300 text-orange-700 font-bold">
                      <tr>
                        <th className="py-1 px-2 w-10">S.No</th>
                        <th className="py-1 px-2">Package Name</th>
                        <th className="py-1 px-2">Included Medications</th>
                        <th className="py-1 px-2 text-center w-20">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200">
                      {customFavorites
                        .filter(f => !favoriteSearch || f.name.toLowerCase().includes(favoriteSearch.toLowerCase()) || f.medicines.toLowerCase().includes(favoriteSearch.toLowerCase()))
                        .map((fav, idx) => (
                          <tr key={fav.id} className="hover:bg-slate-50 transition-colors">
                            <td className="py-1.5 px-2 font-semibold text-slate-600">{idx + 1}</td>
                            <td className="py-1.5 px-2">
                              <span className="font-bold text-slate-900 block">{fav.name}</span>
                              {fav.genericName && (
                                <span className="text-[10px] text-slate-500 block truncate max-w-[120px]">{fav.genericName}</span>
                              )}
                            </td>
                            <td className="py-1.5 px-2 text-[11px] text-slate-700 leading-tight">
                              {fav.medicines}
                            </td>
                            <td className="py-1.5 px-2 text-center">
                              <div className="flex items-center justify-center gap-1">
                                <button
                                  type="button"
                                  onClick={() => handleAddFavorite(fav)}
                                  className="bg-[#d97706] hover:bg-[#b45309] text-white text-[10px] font-bold px-2 py-0.5 rounded cursor-pointer transition-colors"
                                  title="Add all medications from this package"
                                >
                                  + Add
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleDeletePackage(fav.id)}
                                  className="text-slate-400 hover:text-rose-600 font-bold p-0.5 text-xs cursor-pointer"
                                  title="Delete package"
                                >
                                  ✕
                                </button>
                              </div>
                            </td>
                          </tr>
                        ))}
                    </tbody>
                  </table>
                )}
              </div>
            </div>
          )}

          {/* Past Prescriptions Panel (NABH MOM.1 & MOM.3 - Medication Reconciliation) */}
          {showPastPrescriptions && (
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-1.5">
                  <h4 className="font-bold text-slate-800 text-xs flex items-center gap-1">
                    <History size={12} className="text-amber-600" />
                    Medication Reconciliation (Past OP Visits)
                  </h4>
                  <span className="text-[10px] text-slate-500 font-mono">({pastPrescriptions.length})</span>
                </div>
                <span className="text-[10px] text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded font-semibold border border-emerald-200">
                  NABH MOM Compliant
                </span>
              </div>
              <div className="border border-slate-300 rounded bg-white overflow-hidden max-h-56 overflow-y-auto shadow-2xs">
                {pastPrescriptions.length === 0 ? (
                  <div className="py-8 text-center text-slate-400 italic text-xs">
                    No prior prescriptions found on file for this patient.
                  </div>
                ) : (
                  <div className="divide-y divide-slate-200">
                    {pastPrescriptions.map((prx, idx) => (
                      <div key={prx.id} className="p-2 hover:bg-slate-50 transition-colors">
                        <div className="flex items-center justify-between mb-1.5">
                          <div className="flex items-center gap-2">
                            <span className="font-bold text-slate-800 text-xs">
                              Visit #{idx + 1}: {prx.visitDate ? new Date(prx.visitDate).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }) : 'Previous Visit'}
                            </span>
                            <span className="text-[10px] text-slate-500">
                              (Dr. {prx.doctorFirstName || ''} {prx.doctorLastName || ''})
                            </span>
                          </div>
                          <button
                            type="button"
                            onClick={() => handleAddPastPrescription(prx)}
                            className="bg-[#2bb673] hover:bg-[#259b62] text-white text-[10px] font-bold px-2 py-0.5 rounded cursor-pointer transition-colors flex items-center gap-1"
                            title="Re-prescribe all medications from this visit"
                          >
                            <span>+ Repeat All ({prx.items?.length || 0})</span>
                          </button>
                        </div>
                        <div className="flex flex-wrap gap-1.5">
                          {(prx.items || []).map((it: any) => (
                            <button
                              key={it.id}
                              type="button"
                              onClick={() => {
                                const singleItem: MedicineItem = {
                                  id: `med-single-${Date.now()}-${Math.random()}`,
                                  type: it.route === 'TOPICAL' ? 'Drops' : 'Tablet',
                                  name: it.medicineName,
                                  genericName: it.medicineName,
                                  dosage: it.dosage || '1 Tab',
                                  frequency: it.frequency || '1 - 0 - 0 - 1',
                                  duration: it.duration ? `× ${it.duration}` : '× 5 days',
                                  beforeAfterFood: it.beforeAfterFood || 'After Food',
                                  laterality: 'N/A',
                                  instruction: it.instructions || it.beforeAfterFood || 'After Food',
                                  notes: '',
                                };
                                setDraftItems(prev => [...prev, singleItem]);
                                toast.success(`Added ${it.medicineName}`);
                              }}
                              className="inline-flex items-center gap-1 bg-slate-100 hover:bg-amber-100 border border-slate-200 hover:border-amber-300 text-slate-800 px-2 py-0.5 rounded text-[10px] cursor-pointer transition-colors"
                              title="Click to add this specific medicine"
                            >
                              <span className="font-semibold">{it.medicineName}</span>
                              <span className="text-slate-500 font-mono">{it.dosage || ''}</span>
                              <span className="text-emerald-700 font-bold ml-0.5">+</span>
                            </button>
                          ))}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

        </div>
      )}

      {/* ── Inline Add Medicine Form (Multi-Row Entry matching clinical flow) ── */}
      <div className={`border rounded p-3 bg-white space-y-3 shadow-2xs transition-all ${
        editingItemId ? 'border-amber-400 ring-2 ring-amber-100' : 'border-slate-300'
      }`} ref={searchContainerRef}>
        {editingItemId && (
          <div className="bg-amber-50 border border-amber-300 rounded px-3 py-1.5 flex items-center justify-between text-xs text-amber-900 font-medium">
            <div className="flex items-center gap-2">
              <PencilEditIcon />
              <span>
                Editing: <strong className="text-amber-950 font-bold">{entryRows[0]?.genericName || entryRows[0]?.name || 'Medication'}</strong>
                <span className="text-amber-700 ml-1.5 font-normal">(Make changes below and click &quot;✓ Update Medicine&quot;)</span>
              </span>
            </div>
            <button
              type="button"
              onClick={handleCancelFullEdit}
              className="text-xs text-amber-800 hover:text-amber-950 underline font-semibold cursor-pointer"
            >
              Cancel Edit
            </button>
          </div>
        )}

        <div className="space-y-3">
          {entryRows.map((row, idx) => (
            <div key={row.id} className="p-2.5 bg-slate-50/70 border border-slate-200 rounded relative space-y-2">
              <div className="flex items-center justify-between pb-1 border-b border-slate-200">
                <div className="flex items-center gap-2">
                  <span className="bg-teal-700 text-white font-mono text-[10px] font-bold px-1.5 py-0.5 rounded">
                    #{idx + 1}
                  </span>
                  <span className="text-xs font-bold text-slate-800">
                    {row.genericName || row.name ? (
                      <span className="text-teal-900">{row.genericName || row.name}</span>
                    ) : (
                      <span className="text-slate-400 font-normal">New Medicine Entry</span>
                    )}
                  </span>
                </div>
                {entryRows.length > 1 && !editingItemId && (
                  <button
                    type="button"
                    onClick={() => removeRow(row.id)}
                    className="text-slate-400 hover:text-rose-600 text-xs font-bold px-1.5 py-0.5 rounded cursor-pointer transition-colors"
                    title="Remove this row"
                  >
                    ✕ Remove Row
                  </button>
                )}
              </div>

              <div className="grid grid-cols-1 md:grid-cols-12 gap-2.5 items-start">
                {/* 1. Generic Name (Searchable with live catalog autocomplete) */}
                <div className="md:col-span-3 relative">
                  <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                    Generic Name <span className="text-rose-500">*</span>
                  </label>
                  <div className="relative">
                    <input
                      type="text"
                      value={row.genericName}
                      onChange={(e) => {
                        updateRow(row.id, { genericName: e.target.value, showDropdown: true });
                        setActiveMedIndex((prev) => ({ ...prev, [row.id]: 0 }));
                      }}
                      onFocus={() => {
                        updateRow(row.id, { showDropdown: true });
                        setActiveMedIndex((prev) => ({ ...prev, [row.id]: prev[row.id] ?? 0 }));
                      }}
                      onKeyDown={(e) => {
                        const matches = getCatalogMatches(row.genericName);
                        if (!row.showDropdown) {
                          if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
                            e.preventDefault();
                            updateRow(row.id, { showDropdown: true });
                            setActiveMedIndex((prev) => ({ ...prev, [row.id]: 0 }));
                          }
                          return;
                        }
                        if (e.key === 'ArrowDown') {
                          e.preventDefault();
                          if (matches.length === 0) return;
                          const curr = activeMedIndex[row.id] ?? -1;
                          const nextIdx = curr < matches.length - 1 ? curr + 1 : 0;
                          setActiveMedIndex((prev) => ({ ...prev, [row.id]: nextIdx }));
                          medOptionRefs.current[row.id]?.[nextIdx]?.scrollIntoView({ block: 'nearest' });
                        } else if (e.key === 'ArrowUp') {
                          e.preventDefault();
                          if (matches.length === 0) return;
                          const curr = activeMedIndex[row.id] ?? 0;
                          const nextIdx = curr > 0 ? curr - 1 : matches.length - 1;
                          setActiveMedIndex((prev) => ({ ...prev, [row.id]: nextIdx }));
                          medOptionRefs.current[row.id]?.[nextIdx]?.scrollIntoView({ block: 'nearest' });
                        } else if (e.key === 'Enter' && matches.length > 0) {
                          e.preventDefault();
                          const idx = activeMedIndex[row.id] ?? 0;
                          const item = matches[idx] || matches[0];
                          if (item) {
                            const generic = item.genericName || item.itemName || item.name || '';
                            const brand = item.itemName || item.name || '';
                            const match = (brand + ' ' + generic).match(/(\d+\s*(?:mg|g|ml|mcg|%))/i);
                            const lower = (brand + ' ' + (item.category || '')).toLowerCase();
                            let autoRoute: 'PO' | 'IV' | 'IM' | 'SC' | 'ID' | 'PN' = 'PO';
                            if (lower.includes('iv') || lower.includes('infusion')) autoRoute = 'IV';
                            else if (lower.includes('inj')) autoRoute = 'IM';
                            updateRow(row.id, {
                              genericName: generic,
                              name: brand,
                              dosage: match && !row.dosage ? match[1] : (row.dosage || '1 Tab'),
                              route: autoRoute,
                              showDropdown: false,
                            });
                          }
                        } else if (e.key === 'Escape') {
                          e.preventDefault();
                          updateRow(row.id, { showDropdown: false });
                        }
                      }}
                      disabled={!canEdit}
                      placeholder="Search Generic Name (e.g. Paracetamol...)"
                      className={`w-full border border-slate-300 rounded pl-2.5 py-1.5 text-xs text-slate-900 focus:outline-none focus:ring-1 focus:ring-teal-600 font-medium bg-white ${
                        (row.genericName || row.name) && canEdit ? 'pr-11' : 'pr-6'
                      }`}
                    />
                    {(row.genericName || row.name) && canEdit && (
                      <button
                        type="button"
                        onClick={() =>
                          updateRow(row.id, {
                            genericName: '',
                            name: '',
                            dosage: '',
                            notes: '',
                            showDropdown: false,
                          })
                        }
                        className="absolute right-6 top-1/2 -translate-y-1/2 text-slate-400 hover:text-rose-600 cursor-pointer p-0.5 transition-colors"
                        title="Clear medicine"
                      >
                        <X size={13} />
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => updateRow(row.id, { showDropdown: !row.showDropdown })}
                      className="absolute right-1.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 cursor-pointer p-0.5"
                    >
                      <ChevronDown size={13} className={`transition-transform ${row.showDropdown ? 'rotate-180' : ''}`} />
                    </button>
                  </div>

                  {row.showDropdown && (
                    <div className="absolute top-full left-0 right-0 z-50 mt-1 max-h-56 overflow-y-auto bg-white border border-slate-300 rounded shadow-xl divide-y divide-slate-100 animate-in fade-in duration-100">
                      <div className="p-1 bg-slate-50 border-b border-slate-200 text-[9px] font-bold text-slate-500 uppercase flex items-center justify-between">
                        <span>Pharmacy Catalog</span>
                        <span>Stock</span>
                      </div>
                      {getCatalogMatches(row.genericName).length === 0 ? (
                        <div className="p-2 text-center text-slate-400 italic text-[10px]">
                          No matches found. Enter custom generic medication.
                        </div>
                      ) : (
                        getCatalogMatches(row.genericName).map((item: any, idx: number) => {
                          const isActive = (activeMedIndex[row.id] ?? 0) === idx;
                          return (
                          <div
                            key={item.id}
                            ref={(el) => {
                              if (!medOptionRefs.current[row.id]) medOptionRefs.current[row.id] = [];
                              medOptionRefs.current[row.id][idx] = el;
                            }}
                            onMouseEnter={() => setActiveMedIndex((prev) => ({ ...prev, [row.id]: idx }))}
                            onMouseDown={(e) => {
                              e.preventDefault();
                              const generic = item.genericName || item.itemName || item.name || '';
                              const brand = item.itemName || item.name || '';
                              const match = (brand + ' ' + generic).match(/(\d+\s*(?:mg|g|ml|mcg|%))/i);
                              const lower = (brand + ' ' + (item.category || '')).toLowerCase();
                              let autoRoute: 'PO' | 'IV' | 'IM' | 'SC' | 'ID' | 'PN' = 'PO';
                              if (lower.includes('iv') || lower.includes('infusion')) autoRoute = 'IV';
                              else if (lower.includes('inj')) autoRoute = 'IM';

                              updateRow(row.id, {
                                genericName: generic,
                                name: brand,
                                dosage: match && !row.dosage ? match[1] : (row.dosage || '1 Tab'),
                                route: autoRoute,
                                showDropdown: false,
                              });
                            }}
                            className={`p-1.5 cursor-pointer flex items-center justify-between text-xs transition-colors ${
                              isActive
                                ? 'bg-teal-50 border-l-2 border-l-teal-600'
                                : 'hover:bg-teal-50'
                            }`}
                          >
                            <div>
                              <p className="font-bold text-slate-900 text-[11px]">{item.genericName || item.itemName}</p>
                              {item.itemName && item.itemName !== item.genericName && (
                                <p className="text-[9px] text-slate-500">Brand: {item.itemName}</p>
                              )}
                            </div>
                            <div className="text-right">
                              {item.currentStock !== undefined && (
                                <span className={`inline-block text-[9px] px-1 py-0.2 rounded font-mono font-bold ${
                                  item.currentStock > 0 ? 'bg-emerald-100 text-emerald-800' : 'bg-rose-100 text-rose-800'
                                }`}>
                                  {item.currentStock > 0 ? `${item.currentStock} in stock` : 'Out of stock'}
                                </span>
                              )}
                            </div>
                          </div>
                          );
                        })
                      )}
                    </div>
                  )}
                </div>

                {/* 2. Dosage */}
                <div className="md:col-span-2">
                  <label className="block text-[11px] font-semibold text-slate-700 mb-1">Dosage</label>
                  <input
                    type="text"
                    value={row.dosage}
                    onChange={(e) => updateRow(row.id, { dosage: e.target.value })}
                    disabled={!canEdit}
                    placeholder="e.g. 500mg, 1 Tab"
                    className="w-full border border-slate-300 rounded px-2.5 py-1.5 text-xs text-slate-900 focus:outline-none focus:ring-1 focus:ring-teal-600 bg-white font-medium"
                  />
                </div>

                {/* 3. Route (Right after Dosage with tick options matching Image 2) */}
                <div className="md:col-span-2">
                  <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                    Route: <span className="text-teal-700 font-bold">[{row.route}]</span>
                  </label>
                  <div className="border border-slate-300 rounded p-1 bg-white shadow-2xs">
                    <div className="grid grid-cols-2 gap-x-1.5 gap-y-0.5 text-[11px]">
                      {(['IV', 'IM', 'SC', 'ID', 'PO', 'PN'] as const).map((r) => {
                        const isChecked = row.route === r;
                        return (
                          <label key={r} className="inline-flex items-center gap-1 cursor-pointer select-none py-0.5 px-1 rounded hover:bg-teal-50">
                            <input
                              type="checkbox"
                              checked={isChecked}
                              onChange={() => updateRow(row.id, { route: r })}
                              className="accent-teal-700 w-3.5 h-3.5 rounded cursor-pointer"
                            />
                            <span className={`text-[10px] font-bold ${isChecked ? 'text-teal-800' : 'text-slate-600'}`}>
                              {r}
                            </span>
                          </label>
                        );
                      })}
                    </div>
                  </div>
                </div>

                {/* 4. Frequency / Timing (4-box Morn, Noon, Eve, Night + Quick Presets + Food Radios) */}
                <div className="md:col-span-3 border border-slate-200 rounded p-1.5 bg-white space-y-1">
                  <label className="block text-[10px] font-bold text-slate-700 uppercase">Frequency / Timing</label>
                  <div className="grid grid-cols-4 gap-1 text-center">
                    <div>
                      <span className="block text-[9px] text-slate-500 font-semibold">M</span>
                      <input
                        type="text"
                        value={row.morn}
                        onChange={(e) => updateRow(row.id, { morn: e.target.value, quickFreq: '' })}
                        className="w-full bg-slate-50 border border-slate-300 rounded text-center text-xs py-0.5 font-bold"
                      />
                    </div>
                    <div>
                      <span className="block text-[9px] text-slate-500 font-semibold">A</span>
                      <input
                        type="text"
                        value={row.noon}
                        onChange={(e) => updateRow(row.id, { noon: e.target.value, quickFreq: '' })}
                        className="w-full bg-slate-50 border border-slate-300 rounded text-center text-xs py-0.5 font-bold"
                      />
                    </div>
                    <div>
                      <span className="block text-[9px] text-slate-500 font-semibold">E</span>
                      <input
                        type="text"
                        value={row.eve}
                        onChange={(e) => updateRow(row.id, { eve: e.target.value, quickFreq: '' })}
                        className="w-full bg-slate-50 border border-slate-300 rounded text-center text-xs py-0.5 font-bold"
                      />
                    </div>
                    <div>
                      <span className="block text-[9px] text-slate-500 font-semibold">N</span>
                      <input
                        type="text"
                        value={row.night}
                        onChange={(e) => updateRow(row.id, { night: e.target.value, quickFreq: '' })}
                        className="w-full bg-slate-50 border border-slate-300 rounded text-center text-xs py-0.5 font-bold"
                      />
                    </div>
                  </div>
                  <div className="flex items-center gap-1 pt-0.5">
                    <select
                      value={row.quickFreq}
                      onChange={(e) => {
                        const v = e.target.value;
                        let m = row.morn, a = row.noon, ev = row.eve, n = row.night;
                        if (v === '1-0-1') { m = '1'; a = '0'; ev = '0'; n = '1'; }
                        else if (v === '1-1-1') { m = '1'; a = '1'; ev = '0'; n = '1'; }
                        else if (v === '1-1-1-1') { m = '1'; a = '1'; ev = '1'; n = '1'; }
                        else if (v === '1-0-0') { m = '1'; a = '0'; ev = '0'; n = '0'; }
                        else if (v === '0-0-1') { m = '0'; a = '0'; ev = '0'; n = '1'; }
                        updateRow(row.id, { quickFreq: v, morn: m, noon: a, eve: ev, night: n });
                      }}
                      className="flex-1 bg-slate-50 border border-slate-300 rounded text-[10px] py-0.5 px-1"
                    >
                      <option value="">Pattern...</option>
                      <option value="1-0-1">1-0-1</option>
                      <option value="1-1-1">1-1-1</option>
                      <option value="1-1-1-1">1-1-1-1</option>
                      <option value="1-0-0">1-0-0</option>
                      <option value="0-0-1">0-0-1</option>
                      <option value="SOS">SOS</option>
                    </select>
                    <div className="flex items-center gap-1 text-[9px]">
                      {(['Before Food', 'After Food', 'With Food'] as const).map((opt) => (
                        <label key={opt} className="inline-flex items-center gap-0.5 cursor-pointer">
                          <input
                            type="radio"
                            name={`food_${row.id}`}
                            value={opt}
                            checked={row.foodTiming === opt}
                            onChange={() => updateRow(row.id, { foodTiming: opt })}
                            className="accent-teal-700 w-3 h-3"
                          />
                          <span className="font-semibold text-slate-700">{opt === 'Before Food' ? 'B/F' : opt === 'After Food' ? 'A/F' : 'W/F'}</span>
                        </label>
                      ))}
                    </div>
                  </div>
                </div>

                {/* 5. Duration & Notes */}
                <div className="md:col-span-2 space-y-1.5">
                  {!admissionId && (
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-700 mb-0.5">Duration</label>
                      <div className="flex gap-1">
                        <input
                          type="number"
                          min="0"
                          placeholder="0"
                          value={row.durationNum}
                          onFocus={(e) => e.target.select()}
                          onChange={(e) =>
                            updateRow(row.id, {
                              durationNum: e.target.value.replace(/^0+(?=\d)/, ''),
                            })
                          }
                          className="w-12 bg-white border border-slate-300 rounded px-1.5 py-1 text-xs text-center font-bold placeholder:text-slate-400"
                        />
                        <select
                          value={row.durationUnit}
                          onChange={(e) => updateRow(row.id, { durationUnit: e.target.value })}
                          className="flex-1 bg-white border border-slate-300 rounded px-1 py-1 text-[11px]"
                        >
                          <option value="Days">Days</option>
                          <option value="Weeks">Weeks</option>
                          <option value="Months">Months</option>
                        </select>
                      </div>
                    </div>
                  )}
                  <div>
                    {admissionId && (
                      <label className="block text-[11px] font-semibold text-slate-700 mb-0.5">Notes</label>
                    )}
                    <input
                      type="text"
                      value={row.notes}
                      onChange={(e) => updateRow(row.id, { notes: e.target.value })}
                      placeholder="Notes..."
                      className={`w-full bg-white border border-slate-300 rounded px-2 text-xs text-slate-900 ${admissionId ? 'py-1.5' : 'py-0.5'}`}
                    />
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>

        {/* Form Bottom Action Buttons: Add More Row and Add to Prescription */}
        <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-200">
          {!editingItemId && (
            <button
              type="button"
              onClick={addRow}
              disabled={!canEdit}
              className="bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-bold px-3 py-1.5 rounded border border-slate-300 shadow-2xs cursor-pointer transition-colors flex items-center gap-1.5"
            >
              <Plus size={13} className="text-teal-700" />
              <span>+ Add Another Medicine Row</span>
            </button>
          )}

          {editingItemId ? (
            <div className="flex items-center gap-2 ml-auto">
              <button
                type="button"
                onClick={handleCancelFullEdit}
                className="px-3 py-1.5 bg-slate-200 hover:bg-slate-300 text-slate-700 text-xs font-semibold rounded cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleAddAllMedicines}
                className="bg-[#2bb673] hover:bg-[#259b62] text-white text-xs font-bold px-5 py-1.5 rounded shadow-xs cursor-pointer transition-colors"
              >
                ✓ Update Medicine
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={handleAddAllMedicines}
              disabled={!canEdit}
              className="bg-[#791e5a] hover:bg-[#601446] text-white text-xs font-bold px-5 py-2 rounded shadow-xs cursor-pointer transition-colors flex items-center gap-1.5 ml-auto"
            >
              <Plus size={14} />
              <span>Add Medicines to Prescription</span>
            </button>
          )}
        </div>
      </div>

      {/* ── Inpatient IV Fluids & Blood Prescription (Above Prescription Table; adds to Prescription & syncs to RH/012 Page 3/3) ── */}
      {Boolean(admissionId) && (
        <div className="border border-sky-200 rounded-lg bg-sky-50/40 p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h4 className="text-sm font-bold text-sky-950 flex items-center gap-2">
                <span>💧 IV Fluids &amp; Blood Prescription</span>
                <span className="text-[10px] font-semibold bg-sky-100 text-sky-800 border border-sky-200 px-2 py-0.5 rounded">
                  Syncs to Drug Chart RH/012 Page 3/3
                </span>
              </h4>
            </div>
            <div className="flex items-center gap-1.5 flex-wrap">
              <button
                type="button"
                disabled={!canEdit || savingIvFluid}
                onClick={() => handleAddIvFluidOrder({ name: 'Normal Saline (0.9% NaCl)', totalVolume: '500 ml', rateMlHr: '75 ml/hr', additives: 'Nil' })}
                className="px-2 py-1 bg-white hover:bg-sky-100 border border-sky-300 rounded text-sky-900 font-semibold text-[11px] cursor-pointer disabled:opacity-50"
              >
                + NS 500ml @ 75 ml/hr
              </button>
              <button
                type="button"
                disabled={!canEdit || savingIvFluid}
                onClick={() => handleAddIvFluidOrder({ name: 'Ringer Lactate (RL)', totalVolume: '500 ml', rateMlHr: '100 ml/hr', additives: 'Nil' })}
                className="px-2 py-1 bg-white hover:bg-sky-100 border border-sky-300 rounded text-sky-900 font-semibold text-[11px] cursor-pointer disabled:opacity-50"
              >
                + RL 500ml @ 100 ml/hr
              </button>
              <button
                type="button"
                disabled={!canEdit || savingIvFluid}
                onClick={() => handleAddIvFluidOrder({ name: 'Dextrose Normal Saline (DNS)', totalVolume: '500 ml', rateMlHr: '75 ml/hr', additives: '10 mEq KCl' })}
                className="px-2 py-1 bg-white hover:bg-sky-100 border border-sky-300 rounded text-sky-900 font-semibold text-[11px] cursor-pointer disabled:opacity-50"
              >
                + DNS 500ml + 10 mEq KCl
              </button>
              <button
                type="button"
                disabled={!canEdit || savingIvFluid}
                onClick={() => handleAddIvFluidOrder({ name: 'Packed Red Blood Cells (PRBC)', totalVolume: '1 Unit (350 ml)', rateMlHr: '100 ml/hr', additives: 'Nil (Post-transfusion vitals check)' })}
                className="px-2 py-1 bg-white hover:bg-rose-50 border border-rose-300 rounded text-rose-900 font-semibold text-[11px] cursor-pointer disabled:opacity-50"
              >
                + PRBC 1 Unit (Blood)
              </button>
            </div>
          </div>

          {canEdit && (
            <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5 items-end bg-white p-3 rounded border border-sky-200">
              <div className="sm:col-span-6 relative">
                <label className="block text-[11px] font-semibold text-slate-700 mb-0.5">Fluid / Blood Product Name *</label>
                <div className="relative flex items-center">
                  <input
                    type="text"
                    value={ivFluidName}
                    onChange={(e) => {
                      const val = e.target.value;
                      setIvFluidName(val);
                      setSelectedIvMed(null);
                      setShowIvDropdown(true);
                    }}
                    onFocus={() => setShowIvDropdown(true)}
                    onBlur={() => setTimeout(() => setShowIvDropdown(false), 180)}
                    placeholder="Search IV Fluid / Blood (e.g. NS, RL, DNS, PRBC)..."
                    className="w-full pl-2.5 pr-7 py-1.5 border border-slate-300 rounded text-xs font-medium bg-white focus:outline-none focus:border-sky-500"
                  />
                  {ivFluidName && (
                    <button
                      type="button"
                      onClick={() => {
                        setIvFluidName('');
                        setSelectedIvMed(null);
                        setIvFluidVolume('');
                        setIvFluidRate('');
                        setIvFluidAdditives('');
                        setShowIvDropdown(false);
                      }}
                      className="absolute right-2 text-slate-400 hover:text-rose-600 cursor-pointer"
                      title="Clear"
                    >
                      <X size={13} />
                    </button>
                  )}
                </div>
                {showIvDropdown && (() => {
                  const q = ivFluidName.toLowerCase().trim();
                  const stdFluids = [
                    { name: 'Normal Saline (0.9% NaCl)', totalVolume: '500 ml', rateMlHr: '75 ml/hr', additives: 'Nil' },
                    { name: 'Ringer Lactate (RL)', totalVolume: '500 ml', rateMlHr: '100 ml/hr', additives: 'Nil' },
                    { name: 'Dextrose Normal Saline (DNS)', totalVolume: '500 ml', rateMlHr: '75 ml/hr', additives: '10 mEq KCl' },
                    { name: 'Dextrose 5% (D5W)', totalVolume: '500 ml', rateMlHr: '80 ml/hr', additives: 'Nil' },
                    { name: 'Dextrose 10% (D10W)', totalVolume: '500 ml', rateMlHr: '50 ml/hr', additives: 'Nil' },
                    { name: 'Mannitol 20%', totalVolume: '100 ml', rateMlHr: '200 ml/hr', additives: 'Nil' },
                    { name: 'Packed Red Blood Cells (PRBC)', totalVolume: '1 Unit (350 ml)', rateMlHr: '100 ml/hr', additives: 'Nil (Post-transfusion vitals check)' },
                    { name: 'Fresh Frozen Plasma (FFP)', totalVolume: '1 Unit (200 ml)', rateMlHr: '150 ml/hr', additives: 'Nil' },
                  ];
                  const inferFluidDefaults = (rawName: string) => {
                    const lower = rawName.toLowerCase();
                    const volInName = rawName.match(/(\d+\s*(?:ml|l|unit))/i);
                    const matchedStd = stdFluids.find(s =>
                      lower.includes(s.name.toLowerCase().split('(')[0].trim()) ||
                      (lower.includes('rl') && s.name.includes('(RL)')) ||
                      (lower.includes('dns') && s.name.includes('(DNS)')) ||
                      (lower.includes('ns') && s.name.includes('NaCl'))
                    );
                    return {
                      totalVolume: volInName ? volInName[1] : (matchedStd?.totalVolume || '500 ml'),
                      rateMlHr: matchedStd?.rateMlHr || '75 ml/hr',
                      additives: matchedStd?.additives || 'Nil',
                    };
                  };
                  const catalogMatches = masterMedicines
                    .filter((m: any) => {
                      const name = (m.itemName || m.genericName || '').toLowerCase();
                      if (!q) {
                        return ['ns', 'saline', 'ringer', 'dextrose', 'dns', 'mannitol', 'iv', 'fluid'].some(k => name.includes(k));
                      }
                      return name.includes(q) || (m.itemCode || '').toLowerCase().includes(q);
                    })
                    .slice(0, 10);
                  const stdMatches = stdFluids.filter(f => !q || f.name.toLowerCase().includes(q));
                  if (catalogMatches.length === 0 && stdMatches.length === 0) return null;

                  return (
                    <div className="absolute left-0 right-0 top-full mt-1 bg-white border border-slate-300 rounded shadow-lg z-50 max-h-52 overflow-y-auto divide-y divide-slate-100">
                      {catalogMatches.map((m: any) => {
                        const rate = Number(m.saleRate || m.sale_rate || m.mrp || 0);
                        return (
                          <div
                            key={`cat-${m.id}`}
                            onMouseDown={(e) => {
                              e.preventDefault();
                              const chosenName = m.itemName || m.genericName;
                              const defaults = inferFluidDefaults(chosenName);
                              setIvFluidName(chosenName);
                              setSelectedIvMed(m);
                              setIvFluidVolume(defaults.totalVolume);
                              setIvFluidRate(defaults.rateMlHr);
                              setIvFluidAdditives(defaults.additives);
                              setShowIvDropdown(false);
                            }}
                            className="p-2 hover:bg-sky-50 text-xs cursor-pointer flex items-center justify-between gap-2"
                          >
                            <div>
                              <span className="font-bold text-slate-900">{m.itemName || m.genericName}</span>
                              <span className="ml-1.5 text-[10px] text-emerald-700 font-semibold">
                                {m.currentStock !== undefined ? `(${m.currentStock} in stock)` : ''}
                              </span>
                            </div>
                            <span className="font-mono font-bold text-sky-800 text-[11px] shrink-0">
                              {rate > 0 ? `₹${rate.toFixed(2)}` : 'Pharmacy'}
                            </span>
                          </div>
                        );
                      })}
                      {stdMatches.map((f) => (
                        <div
                          key={`std-${f.name}`}
                          onMouseDown={(e) => {
                            e.preventDefault();
                            setIvFluidName(f.name);
                            setSelectedIvMed(null);
                            setIvFluidVolume(f.totalVolume);
                            setIvFluidRate(f.rateMlHr);
                            setIvFluidAdditives(f.additives);
                            setShowIvDropdown(false);
                          }}
                          className="p-2 hover:bg-sky-50 text-xs cursor-pointer flex items-center justify-between gap-2"
                        >
                          <div>
                            <span className="font-semibold text-slate-800">{f.name}</span>
                            <span className="ml-2 text-[10px] text-sky-700 font-medium">
                              {f.totalVolume} @ {f.rateMlHr}
                            </span>
                          </div>
                          <span className="text-[10px] text-slate-400 bg-slate-100 px-1.5 py-0.5 rounded shrink-0">Standard</span>
                        </div>
                      ))}
                    </div>
                  );
                })()}
              </div>
              <div className="sm:col-span-2">
                <label className="block text-[11px] font-semibold text-slate-700 mb-0.5">Total Volume</label>
                <input
                  type="text"
                  value={ivFluidVolume}
                  onChange={(e) => setIvFluidVolume(e.target.value)}
                  placeholder="e.g. 500 ml"
                  className="w-full px-2.5 py-1.5 border border-slate-300 rounded text-xs font-medium bg-white focus:outline-none focus:border-sky-500"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-[11px] font-semibold text-slate-700 mb-0.5">Rate (ml/hr)</label>
                <input
                  type="text"
                  value={ivFluidRate}
                  onChange={(e) => setIvFluidRate(e.target.value)}
                  placeholder="e.g. 75 ml/hr"
                  className="w-full px-2.5 py-1.5 border border-slate-300 rounded text-xs font-medium bg-white focus:outline-none focus:border-sky-500"
                />
              </div>
              <div className="sm:col-span-2">
                <button
                  type="button"
                  disabled={savingIvFluid}
                  onClick={() => handleAddIvFluidOrder()}
                  className="w-full py-1.5 px-3 bg-sky-600 hover:bg-sky-700 text-white text-xs font-bold rounded shadow-2xs cursor-pointer transition-colors disabled:opacity-50"
                >
                  + Add IV Fluid
                </button>
              </div>
              <div className="sm:col-span-12">
                <input
                  type="text"
                  value={ivFluidAdditives}
                  onChange={(e) => setIvFluidAdditives(e.target.value)}
                  placeholder="Additives (e.g. Nil, 10 mEq KCl, MVI)..."
                  className="w-full px-2.5 py-1 border border-slate-200 rounded text-[11px] text-slate-700 bg-slate-50/70 focus:outline-none focus:border-sky-500"
                />
              </div>
            </div>
          )}
        </div>
      )}

      {/* ── Prescription Table (Matching 21_prescription_form_and_table.jpg) ── */}
      <div className="space-y-2">
        <h4 className="text-sm font-bold text-slate-900">Prescription</h4>

        <div className="border border-slate-300 rounded overflow-hidden shadow-2xs bg-white">
          <table className="w-full text-xs text-left">
            {/* Signature Teal Header (Matching 21_prescription_form_and_table.jpg) */}
            <thead className="bg-[#2bb673] text-white font-bold">
              <tr>
                <th className="py-2 px-3 w-12">S. No</th>
                <th className="py-2 px-3">Type</th>
                <th className="py-2 px-3">Generic Name</th>
                <th className="py-2 px-3">Dosage</th>
                <th className="py-2 px-3">Route</th>
                <th className="py-2 px-3">Frequency</th>
                {!admissionId && <th className="py-2 px-3">Duration</th>}
                <th className="py-2 px-3">Notes</th>
                <th className="py-2 px-3 text-center w-12">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {draftItems.length === 0 ? (
                <tr>
                  <td colSpan={admissionId ? 8 : 9} className="py-8 text-center text-slate-400 italic">
                    No medications prescribed yet. Search above to add medications.
                  </td>
                </tr>
              ) : (
                draftItems.map((item, idx) => {
                  const isStopped = item.status === 'STOPPED' || !!item.stoppedReason;
                  return (
                  <tr key={item.id} className={`transition-colors ${isStopped ? 'bg-rose-50/80 border-l-4 border-l-rose-500' : 'hover:bg-slate-50'}`}>
                    {/* S.No + Full Edit Pencil */}
                    <td className="py-2.5 px-3 font-semibold text-slate-700">
                      <div className="flex items-center gap-1">
                        <span>{idx + 1}.</span>
                        {!isStopped ? (
                          <PencilEditIcon
                            onClick={() => handleLoadItemForFullEdit(item)}
                            title="Click pencil to edit full prescription in form above"
                          />
                        ) : (
                          <span
                            className="inline-flex items-center justify-center w-4 h-4 rounded-full bg-rose-200 text-rose-800 text-[10px] font-bold"
                            title="Discontinued / Stopped by Doctor"
                          >
                            ✕
                          </span>
                        )}
                      </div>
                    </td>

                    {/* Type + Pencil Edit */}
                    <td className="py-2.5 px-3 font-medium text-slate-800">
                      {isStopped ? (
                        <span className="text-slate-400 line-through text-xs font-semibold">{item.type}</span>
                      ) : inlineEdit?.itemId === item.id && inlineEdit.field === 'type' ? (
                        <select
                          value={inlineEditValue}
                          onChange={(e) => handleSaveInlineEdit(item.id, 'type', e.target.value)}
                          autoFocus
                          onBlur={() => setInlineEdit(null)}
                          className="px-1.5 py-0.5 border border-teal-500 rounded text-xs bg-white"
                        >
                          {['Tablet', 'Capsule', 'Syrup', 'Injection', 'Ointment', 'Drops', 'Inhaler', 'Gel', 'Powder'].map((t) => (
                            <option key={t} value={t}>{t}</option>
                          ))}
                        </select>
                      ) : (
                        <div className="flex items-center gap-1">
                          <span>{item.type}</span>
                          <PencilEditIcon
                            onClick={() => {
                              setInlineEdit({ itemId: item.id, field: 'type' });
                              setInlineEditValue(item.type);
                            }}
                            title="Click to edit medicine type"
                          />
                        </div>
                      )}
                    </td>

                    {/* Generic Name */}
                    <td className="py-2.5 px-3 font-bold text-slate-900">
                      <div className="flex flex-col">
                        <div className="flex items-center gap-1">
                          <span className={isStopped ? 'line-through text-slate-500 font-bold' : 'text-slate-900 font-bold'}>
                            {item.genericName || item.name}
                          </span>
                          {item.name && item.name.toLowerCase().trim() !== (item.genericName || '').toLowerCase().trim() && (
                            <span className="text-[10px] text-slate-500 font-normal">({item.name})</span>
                          )}
                          <span className="text-[10px] text-teal-600 font-normal">ℹ</span>
                        </div>
                        {isStopped && (
                          <div className="mt-1 flex flex-col gap-0.5">
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-rose-100 text-rose-800 border border-rose-300 text-[10px] font-bold w-fit shadow-2xs">
                              <span>⛔ Discontinued:</span>
                              <span className="font-semibold">{item.stoppedReason || 'Adverse Reaction / Doctor Stopped'}</span>
                            </span>
                            {item.replacementDrug && (
                              <span className="inline-flex items-center gap-1 text-[10px] text-emerald-800 bg-emerald-50 border border-emerald-200 px-1.5 py-0.5 rounded font-medium w-fit">
                                <span>🔄 Replaced with:</span>
                                <strong className="font-bold">{item.replacementDrug}</strong>
                              </span>
                            )}
                          </div>
                        )}
                      </div>
                    </td>

                    {/* Dosage + Pencil Edit */}
                    <td className={`py-2.5 px-3 ${isStopped ? 'line-through text-slate-400' : 'font-semibold text-slate-900'}`}>
                      {isStopped ? (
                        <span>{item.dosage}</span>
                      ) : inlineEdit?.itemId === item.id && inlineEdit.field === 'dosage' ? (
                        <div className="flex items-center gap-1">
                          <input
                            type="text"
                            value={inlineEditValue}
                            onChange={(e) => setInlineEditValue(e.target.value)}
                            autoFocus
                            onBlur={() => handleSaveInlineEdit(item.id, 'dosage', inlineEditValue)}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') handleSaveInlineEdit(item.id, 'dosage', inlineEditValue);
                              if (e.key === 'Escape') setInlineEdit(null);
                            }}
                            className="w-20 px-1.5 py-0.5 border border-teal-500 rounded text-xs bg-white"
                          />
                          <button
                            type="button"
                            onClick={() => handleSaveInlineEdit(item.id, 'dosage', inlineEditValue)}
                            className="p-0.5 bg-emerald-600 text-white rounded hover:bg-emerald-700"
                          >
                            <Check size={11} />
                          </button>
                        </div>
                      ) : (
                        <div className="flex items-center gap-1">
                          <span>{item.dosage}</span>
                          <PencilEditIcon
                            onClick={() => {
                              setInlineEdit({ itemId: item.id, field: 'dosage' });
                              setInlineEditValue(item.dosage);
                            }}
                            title="Click to edit dosage"
                          />
                        </div>
                      )}
                    </td>

                    {/* Route + Pencil Edit */}
                    <td className="py-2.5 px-3 font-semibold text-slate-800">
                      {isStopped ? (
                        <span className="text-slate-400 line-through text-xs font-bold">{item.route || 'PO'}</span>
                      ) : inlineEdit?.itemId === item.id && inlineEdit.field === 'route' ? (
                        <select
                          value={inlineEditValue}
                          onChange={(e) => handleSaveInlineEdit(item.id, 'route', e.target.value)}
                          autoFocus
                          onBlur={() => setInlineEdit(null)}
                          className="px-1.5 py-0.5 border border-teal-500 rounded text-xs bg-white font-bold"
                        >
                          {['PO', 'IV', 'IM', 'SC', 'ID', 'PN'].map((rOpt) => (
                            <option key={rOpt} value={rOpt}>{rOpt}</option>
                          ))}
                        </select>
                      ) : (
                        <div className="flex items-center gap-1">
                          <span className="font-extrabold text-teal-800 bg-teal-50 px-1.5 py-0.5 rounded border border-teal-200 text-[10px]">
                            {item.route || 'PO'}
                          </span>
                          <PencilEditIcon
                            onClick={() => {
                              setInlineEdit({ itemId: item.id, field: 'route' });
                              setInlineEditValue(item.route || 'PO');
                            }}
                            title="Click to change Route (PO, IV, IM, SC, ID, PN)"
                          />
                        </div>
                      )}
                    </td>

                    {/* Frequency + Pencil Edit */}
                    <td className={`py-2.5 px-3 font-mono ${isStopped ? 'line-through text-slate-400' : 'font-bold text-slate-800'}`}>
                      {isStopped ? (
                        <span>{item.frequency}</span>
                      ) : inlineEdit?.itemId === item.id && inlineEdit.field === 'frequency' ? (
                        <div className="flex items-center gap-1">
                          <select
                            value={inlineEditValue}
                            onChange={(e) => handleSaveInlineEdit(item.id, 'frequency', e.target.value)}
                            autoFocus
                            onBlur={() => setInlineEdit(null)}
                            className="px-1.5 py-0.5 border border-teal-500 rounded text-xs bg-white font-mono"
                          >
                            <option value="1 - 0 - 0 - 1">1 - 0 - 0 - 1 (Twice Daily)</option>
                            <option value="1 - 0 - 1">1 - 0 - 1 (Twice Daily)</option>
                            <option value="1 - 1 - 1">1 - 1 - 1 (Thrice Daily)</option>
                            <option value="1 - 0 - 0">1 - 0 - 0 (Morning)</option>
                            <option value="0 - 0 - 1">0 - 0 - 1 (Night)</option>
                            <option value="SOS">SOS (As needed)</option>
                          </select>
                        </div>
                      ) : (
                        <div className="flex items-center gap-1">
                          <span>{item.frequency}</span>
                          <PencilEditIcon
                            onClick={() => {
                              setInlineEdit({ itemId: item.id, field: 'frequency' });
                              setInlineEditValue(item.frequency);
                            }}
                            title="Click to edit frequency"
                          />
                        </div>
                      )}
                      {item.laterality && item.laterality !== 'N/A' && (
                        <div className="text-[10px] text-slate-500 font-normal flex items-center gap-1 mt-0.5">
                          <span>Laterality: {item.laterality}</span>
                          {!isStopped && inlineEdit?.itemId === item.id && inlineEdit.field === 'laterality' ? (
                            <select
                              value={inlineEditValue}
                              onChange={(e) => handleSaveInlineEdit(item.id, 'laterality', e.target.value)}
                              autoFocus
                              onBlur={() => setInlineEdit(null)}
                              className="px-1 py-0.5 border border-teal-500 rounded text-[10px] bg-white"
                            >
                              <option value="N/A">N/A</option>
                              <option value="Left">Left</option>
                              <option value="Right">Right</option>
                              <option value="Both">Both</option>
                            </select>
                          ) : !isStopped ? (
                            <PencilEditIcon
                              onClick={() => {
                                setInlineEdit({ itemId: item.id, field: 'laterality' });
                                setInlineEditValue(item.laterality);
                              }}
                              title="Click to edit laterality"
                            />
                          ) : null}
                        </div>
                      )}
                    </td>

                    {/* Duration + Pencil Edit (OP only) */}
                    {!admissionId && (
                    <td className="py-2.5 px-3 text-slate-700 font-medium">
                      {isStopped ? (
                        <span className="inline-block px-2 py-0.5 bg-rose-100 text-rose-700 border border-rose-300 rounded text-[11px] font-bold">
                          Stopped / Discontinued
                        </span>
                      ) : inlineEdit?.itemId === item.id && inlineEdit.field === 'duration' ? (
                        <div className="flex items-center gap-1">
                          <input
                            type="text"
                            value={inlineEditValue}
                            onChange={(e) => setInlineEditValue(e.target.value)}
                            autoFocus
                            onBlur={() => handleSaveInlineEdit(item.id, 'duration', inlineEditValue)}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') handleSaveInlineEdit(item.id, 'duration', inlineEditValue);
                              if (e.key === 'Escape') setInlineEdit(null);
                            }}
                            className="w-24 px-1.5 py-0.5 border border-teal-500 rounded text-xs bg-white"
                          />
                          <button
                            type="button"
                            onClick={() => handleSaveInlineEdit(item.id, 'duration', inlineEditValue)}
                            className="p-0.5 bg-emerald-600 text-white rounded hover:bg-emerald-700"
                          >
                            <Check size={11} />
                          </button>
                        </div>
                      ) : (
                        <div className="flex items-center gap-1">
                          <span>{item.duration}</span>
                          <PencilEditIcon
                            onClick={() => {
                              setInlineEdit({ itemId: item.id, field: 'duration' });
                              setInlineEditValue(item.duration);
                            }}
                            title="Click to edit duration"
                          />
                        </div>
                      )}
                    </td>
                    )}


                    {/* Notes + Pencil Edit */}
                    <td className="py-2.5 px-3 text-slate-500 italic">
                      {inlineEdit?.itemId === item.id && inlineEdit.field === 'notes' ? (
                        <div className="flex items-center gap-1">
                          <input
                            type="text"
                            value={inlineEditValue}
                            onChange={(e) => setInlineEditValue(e.target.value)}
                            autoFocus
                            onBlur={() => handleSaveInlineEdit(item.id, 'notes', inlineEditValue)}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') handleSaveInlineEdit(item.id, 'notes', inlineEditValue);
                              if (e.key === 'Escape') setInlineEdit(null);
                            }}
                            className="w-24 px-1.5 py-0.5 border border-teal-500 rounded text-xs bg-white"
                          />
                          <button
                            type="button"
                            onClick={() => handleSaveInlineEdit(item.id, 'notes', inlineEditValue)}
                            className="p-0.5 bg-emerald-600 text-white rounded hover:bg-emerald-700"
                          >
                            <Check size={11} />
                          </button>
                        </div>
                      ) : (
                        <div className="flex items-center gap-1">
                          <span>{item.notes || '—'}</span>
                          <PencilEditIcon
                            onClick={() => {
                              setInlineEdit({ itemId: item.id, field: 'notes' });
                              setInlineEditValue(item.notes || '');
                            }}
                            title="Click to edit notes"
                          />
                        </div>
                      )}
                    </td>

                    {/* Action: Cancel / Remove */}
                    <td className="py-2.5 px-3 text-center">
                      <button
                        type="button"
                        onClick={async () => {
                          if (admissionId && item.isDbRecord) {
                            try {
                              await fetch(`/api/ip/admissions/${admissionId}/medications?medId=${item.id}`, { method: 'DELETE' });
                            } catch (e) {
                              console.warn('Error deleting IP medication:', e);
                            }
                          }
                          const next = draftItems.filter(it => it.id !== item.id);
                          setDraftItems(next);
                          if (onSyncPrescriptions) onSyncPrescriptions(next);
                          toast.success(`Cancelled ${item.name}`);
                        }}
                        className="inline-flex items-center gap-1 px-2 py-0.5 bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 rounded text-[11px] font-bold cursor-pointer transition-colors"
                        title="Cancel medication"
                      >
                        ✕ Cancel
                      </button>
                    </td>
                  </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* ── Table Action Buttons & Dynamic Allergies (Matching 23_prescription_table_action_buttons.jpg) ── */}
      <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
        <div className="flex items-center gap-2 flex-wrap">
          <button
            type="button"
            onClick={() => handleSavePrescription(true)}
            disabled={savingRx || !canEdit || (draftItems.length === 0 && entryRows.every(r => !r.genericName.trim() && !r.name.trim()))}
            className="bg-[#2bb673] hover:bg-[#259b62] text-white text-xs font-bold px-4 py-1.5 rounded shadow-xs cursor-pointer transition-colors disabled:opacity-50 flex items-center gap-1.5"
            title="Save prescription and send directly to Hospital Pharmacy"
          >
            {savingRx ? <Loader2 size={13} className="animate-spin" /> : <Save size={13} />}
            <span>{admissionId ? 'Send To Pharmacy' : 'Save & Send to Pharmacy'}</span>
          </button>


          <button
            type="button"
            onClick={() => {
              const currentItems = getDraftItemsWithPending();
              if (currentItems.length === 0) {
                toast.error('Please search or add at least one medicine before saving as favorite');
                return;
              }
              setShowSavePackageModal(true);
            }}
            className="bg-[#791e5a] hover:bg-[#601446] text-white text-xs font-semibold px-3 py-1.5 rounded shadow-xs cursor-pointer transition-colors flex items-center gap-1"
          >
            <Sparkles size={12} />
            <span>Save as Favorite</span>
          </button>

          <button
            type="button"
            onClick={() => window.print()}
            className="bg-[#791e5a] hover:bg-[#601446] text-white text-xs font-semibold px-3 py-1.5 rounded shadow-xs cursor-pointer transition-colors flex items-center gap-1"
          >
            <Printer size={12} /> Print
          </button>

          <button
            type="button"
            onClick={() => toast.info('Emailing prescription to patient...')}
            className="bg-[#791e5a] hover:bg-[#601446] text-white text-xs font-semibold px-3 py-1.5 rounded shadow-xs cursor-pointer transition-colors flex items-center gap-1"
          >
            <Mail size={12} /> Email
          </button>
        </div>

        {/* Dynamic Allergy Alert (Matching 22_add_medicines_favorites_past_rx.jpg footer) */}
        <div>
          {patientAllergies && patientAllergies.length > 0 ? (
            <div className="flex items-center gap-1.5 bg-rose-50 border border-rose-300 text-rose-800 px-3 py-1 rounded text-xs font-bold">
              <span className="w-2 h-2 rounded-full bg-rose-600 animate-pulse"></span>
              <span>Allergies: {patientAllergies.map((a: any) => `${a.allergenName}${a.reaction ? ` (${a.reaction})` : ''}`).join(', ')}</span>
            </div>
          ) : (
            <div className="text-xs text-rose-700 bg-rose-50 border border-rose-200 px-3 py-1 rounded font-semibold">
              Allergies: No known allergies
            </div>
          )}
        </div>
      </div>

      {/* ── Advice Section with Rich Formatting Toolbar ── */}
      <div className="space-y-1.5 pt-3 border-t border-slate-200">
        <label className="block text-xs font-bold text-slate-800">Advice</label>

        <RichTextEditor
          value={adviceText || ''}
          onChange={(newVal) => onAdviceChange && onAdviceChange(newVal)}
          disabled={!canEdit}
          placeholder="General advice, dietary instructions, precautions, lifestyle guidance, follow-up..."
          minHeight="95px"
        />
      </div>

      {/* ══════════════════════════════════════════════════════════════════
          NABH MODAL 1: VITAL CHARTS & CLINICAL CORRELATION (AAC.2 & MOM.2)
      ══════════════════════════════════════════════════════════════════ */}
      <VitalChartsModal
        isOpen={showVitalModal}
        onClose={() => setShowVitalModal(false)}
        patient={patient}
        localVitals={localVitals}
        setLocalVitals={setLocalVitals}
        handleSaveVitals={handleSaveVitals}
        savingVitals={savingVitals}
        isHighBP={!!isHighBP}
        isFever={isFever}
        isLowSpO2={isLowSpO2}
        bmi={calculatedBmi || '—'}
      />

      <PharmacyBillsModal
        isOpen={showPharmacyBillsModal}
        onClose={() => setShowPharmacyBillsModal(false)}
        loadingBills={loadingBills}
        pharmacyBills={pharmacyBills}
      />

      {/* ══════════════════════════════════════════════════════════════════
          NABH MODAL 3: DIAGNOSIS SPECIFIC MEDICINES (STG / PROTOCOLS)
      ══════════════════════════════════════════════════════════════════ */}
      {showDiagnosisMedicinesModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 animate-in fade-in">
          <div className="bg-white rounded-lg shadow-2xl border border-slate-300 max-w-4xl w-full max-h-[88vh] flex flex-col overflow-hidden">
            
            {/* Modal Header */}
            <div className="bg-[#791e5a] px-4 py-3 text-white flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Stethoscope size={18} />
                <div>
                  <h3 className="font-bold text-sm">Diagnosis Specific Medication Protocols</h3>
                  <p className="text-[10px] text-purple-200">NABH Standard Treatment Guidelines (STG) & Clinical Decision Support</p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    if (showMappingEditor) {
                      setShowMappingEditor(false);
                    } else {
                      handleOpenMappingEditor();
                    }
                  }}
                  className="bg-white/20 hover:bg-white/30 text-white text-xs font-semibold px-2.5 py-1 rounded transition cursor-pointer flex items-center gap-1.5"
                  title="Define new diagnosis-to-medication protocol mappings"
                >
                  <Settings size={13} />
                  <span>{showMappingEditor ? '← Back to Protocols' : '⚙ Define / Map Protocol'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setShowDiagnosisMedicinesModal(false);
                    setShowMappingEditor(false);
                  }}
                  className="text-white hover:text-purple-200 p-1 text-sm font-bold cursor-pointer"
                >
                  ✕
                </button>
              </div>
            </div>

            <div className="p-4 overflow-y-auto space-y-3 flex-1">

              {/* ── IF MAPPING EDITOR IS ACTIVE: Full Clinical Protocol Builder ── */}
              {showMappingEditor ? (
                <div className="space-y-4 bg-slate-50 border border-purple-200 rounded-lg p-4 animate-in fade-in">
                  <div className="flex items-center justify-between border-b border-purple-200 pb-2">
                    <div>
                      <h4 className="font-bold text-slate-800 text-xs flex items-center gap-1.5">
                        <Sparkles size={14} className="text-[#791e5a]" />
                        Define Clinical Protocol & Medication Mapping
                      </h4>
                      <p className="text-[10px] text-slate-500">
                        Map any diagnosis to a standard set of medications, dosages, and administration guidelines.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setShowMappingEditor(false)}
                      className="text-xs text-slate-500 hover:text-slate-800 font-semibold"
                    >
                      Cancel
                    </button>
                  </div>

                  {/* Diagnosis & Category Inputs */}
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
                    <div className="relative" ref={diagnosisDropdownRef}>
                      <label className="block font-semibold text-slate-700 mb-1">
                        Diagnosis to Map <span className="text-rose-500">*</span>
                      </label>
                      <div className="relative">
                        <input
                          type="text"
                          value={mapDiagnosisName}
                          onChange={(e) => {
                            setMapDiagnosisName(e.target.value);
                            setIsDiagnosisDropdownOpen(true);
                          }}
                          onFocus={() => setIsDiagnosisDropdownOpen(true)}
                          placeholder="e.g. Viral Fever, UTI, Hypertension"
                          className="w-full bg-white border border-slate-300 rounded px-2.5 py-1.5 pr-8 text-xs text-slate-900 focus:outline-none focus:ring-1 focus:ring-[#791e5a]"
                        />
                        <button
                          type="button"
                          onClick={() => setIsDiagnosisDropdownOpen(!isDiagnosisDropdownOpen)}
                          className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 p-0.5 cursor-pointer"
                          title="Toggle diagnosis list"
                        >
                          <ChevronDown size={14} className={isDiagnosisDropdownOpen ? 'rotate-180 transition-transform' : 'transition-transform'} />
                        </button>
                      </div>

                      {isDiagnosisDropdownOpen && (
                        <div className="absolute top-full left-0 right-0 mt-1 z-50 bg-white border border-slate-300 rounded shadow-xl max-h-56 overflow-y-auto text-xs py-1">
                          {filteredMasterDiagnoses.length === 0 ? (
                            <div className="px-3 py-2 text-slate-400 italic">No matching diagnoses found. You can type a new one.</div>
                          ) : (
                            filteredMasterDiagnoses.map((d) => (
                              <div
                                key={d}
                                onClick={() => {
                                  setMapDiagnosisName(d);
                                  setIsDiagnosisDropdownOpen(false);
                                }}
                                className={`px-3 py-1.5 hover:bg-purple-50 hover:text-[#791e5a] cursor-pointer flex items-center justify-between ${
                                  mapDiagnosisName.toLowerCase() === d.toLowerCase() ? 'bg-purple-50 font-bold text-[#791e5a]' : 'text-slate-800'
                                }`}
                              >
                                <span>{d}</span>
                                {mapDiagnosisName.toLowerCase() === d.toLowerCase() && <Check size={12} className="text-[#791e5a]" />}
                              </div>
                            ))
                          )}
                        </div>
                      )}
                    </div>

                    <div>
                      <label className="block font-semibold text-slate-700 mb-1">Clinical Category</label>
                      <input
                        type="text"
                        value={mapCategoryName}
                        onChange={(e) => setMapCategoryName(e.target.value)}
                        placeholder="e.g. Infectious / Fever, Cardiology"
                        className="w-full bg-white border border-slate-300 rounded px-2.5 py-1.5 text-xs text-slate-900 focus:outline-none focus:ring-1 focus:ring-[#791e5a]"
                      />
                    </div>

                    <div>
                      <label className="block font-semibold text-slate-700 mb-1">Guideline Description</label>
                      <input
                        type="text"
                        value={mapDescription}
                        onChange={(e) => setMapDescription(e.target.value)}
                        placeholder="e.g. Standard first-line empirical protocol"
                        className="w-full bg-white border border-slate-300 rounded px-2.5 py-1.5 text-xs text-slate-900 focus:outline-none focus:ring-1 focus:ring-[#791e5a]"
                      />
                    </div>
                  </div>

                  {/* Add Medication Subform */}
                  <div className="bg-white border border-slate-300 rounded-md p-3 space-y-2">
                    <span className="font-bold text-[11px] text-[#791e5a] uppercase tracking-wide block">
                      + Add Medication to this Protocol
                    </span>

                    <div className="grid grid-cols-2 md:grid-cols-6 gap-2 text-xs">
                      <div className="col-span-2 relative" ref={medicineDropdownRef}>
                        <label className="block text-[10px] font-semibold text-slate-600 mb-0.5">
                          Medicine Name <span className="text-rose-500">*</span>
                        </label>
                        <div className="relative">
                          <input
                            type="text"
                            value={mapDrugName}
                            onChange={(e) => {
                              const val = e.target.value;
                              setMapDrugName(val);
                              setIsMedicineDropdownOpen(true);
                              const found = masterMedicines.find((m: any) =>
                                (m.itemName || '').toLowerCase() === val.toLowerCase() ||
                                (m.name || '').toLowerCase() === val.toLowerCase()
                              );
                              if (found) {
                                if (found.genericName) setMapDrugGeneric(found.genericName);
                                if (found.unitName && !mapDrugDosage) setMapDrugDosage(found.unitName);
                              }
                            }}
                            onFocus={() => setIsMedicineDropdownOpen(true)}
                            placeholder="Search billing items or type medicine..."
                            className="w-full border border-slate-300 rounded px-2 py-1 pr-7 text-xs text-slate-900 focus:outline-none focus:ring-1 focus:ring-[#791e5a]"
                          />
                          <button
                            type="button"
                            onClick={() => setIsMedicineDropdownOpen(!isMedicineDropdownOpen)}
                            className="absolute right-1.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 p-0.5 cursor-pointer"
                            title="Toggle medicine list"
                          >
                            <ChevronDown size={14} className={isMedicineDropdownOpen ? 'rotate-180 transition-transform' : 'transition-transform'} />
                          </button>
                        </div>

                        {isMedicineDropdownOpen && (
                          <div className="absolute top-full left-0 right-0 mt-1 z-50 bg-white border border-slate-300 rounded shadow-xl max-h-56 overflow-y-auto text-xs py-1">
                            {filteredMasterMedicinesForMapping.length === 0 ? (
                              <div className="px-3 py-2 text-slate-400 italic">No matching medicines found. You can type custom.</div>
                            ) : (
                              filteredMasterMedicinesForMapping.map((m: any, idx: number) => {
                                const displayName = m.itemName || m.name || '';
                                const extra = [m.genericName, m.unitName].filter(Boolean).join(' · ');
                                const isSelected = mapDrugName.toLowerCase() === displayName.toLowerCase();
                                return (
                                  <div
                                    key={m.id || idx}
                                    onClick={() => {
                                      setMapDrugName(displayName);
                                      if (m.genericName) setMapDrugGeneric(m.genericName);
                                      if (m.unitName && !mapDrugDosage) setMapDrugDosage(m.unitName);
                                      setIsMedicineDropdownOpen(false);
                                    }}
                                    className={`px-3 py-1.5 hover:bg-purple-50 hover:text-[#791e5a] cursor-pointer flex items-center justify-between ${
                                      isSelected ? 'bg-purple-50 font-bold text-[#791e5a]' : 'text-slate-800'
                                    }`}
                                  >
                                    <div>
                                      <div>{displayName}</div>
                                      {extra && <div className="text-[10px] text-slate-400 font-normal">{extra}</div>}
                                    </div>
                                    {isSelected && <Check size={12} className="text-[#791e5a]" />}
                                  </div>
                                );
                              })
                            )}
                          </div>
                        )}
                      </div>
                      <div>
                        <label className="block text-[10px] font-semibold text-slate-600 mb-0.5">Dosage</label>
                        <input
                          type="text"
                          value={mapDrugDosage}
                          onChange={(e) => setMapDrugDosage(e.target.value)}
                          placeholder="650mg"
                          className="w-full border border-slate-300 rounded px-2 py-1 text-xs text-slate-900"
                        />
                      </div>
                      <div>
                        <label className="block text-[10px] font-semibold text-slate-600 mb-0.5">Frequency</label>
                        <select
                          value={mapDrugFrequency}
                          onChange={(e) => setMapDrugFrequency(e.target.value)}
                          className="w-full border border-slate-300 rounded px-2 py-1 text-xs text-slate-900 bg-white"
                        >
                          <option value="1 - 0 - 0 - 1">1 - 0 - 0 - 1 (BD)</option>
                          <option value="1 - 0 - 0 - 0">1 - 0 - 0 - 0 (OD Morning)</option>
                          <option value="0 - 0 - 0 - 1">0 - 0 - 0 - 1 (OD Night)</option>
                          <option value="1 - 1 - 1">1 - 1 - 1 (TID)</option>
                          <option value="SOS">SOS (When needed)</option>
                        </select>
                      </div>
                      <div>
                        <label className="block text-[10px] font-semibold text-slate-600 mb-0.5">Duration</label>
                        <input
                          type="text"
                          value={mapDrugDuration}
                          onChange={(e) => setMapDrugDuration(e.target.value)}
                          placeholder="5 days"
                          className="w-full border border-slate-300 rounded px-2 py-1 text-xs text-slate-900"
                        />
                      </div>
                      <div>
                        <label className="block text-[10px] font-semibold text-slate-600 mb-0.5">Timing</label>
                        <select
                          value={mapDrugTiming}
                          onChange={(e) => {
                            setMapDrugTiming(e.target.value);
                            setMapDrugInstructions(e.target.value);
                          }}
                          className="w-full border border-slate-300 rounded px-2 py-1 text-xs text-slate-900 bg-white"
                        >
                          <option value="After Food">After Food</option>
                          <option value="Before Food">Before Food</option>
                          <option value="With Food">With Food</option>
                          <option value="N/A">N/A</option>
                        </select>
                      </div>
                    </div>

                    <div className="flex items-center justify-between pt-1">
                      <input
                        type="text"
                        value={mapDrugInstructions}
                        onChange={(e) => setMapDrugInstructions(e.target.value)}
                        placeholder="Additional instruction (e.g. SOS for fever > 100°F, 30 mins before breakfast)..."
                        className="flex-1 max-w-md border border-slate-300 rounded px-2 py-1 text-xs text-slate-900 mr-2"
                      />
                      <button
                        type="button"
                        onClick={handleAddDrugToMapping}
                        className="bg-[#2bb673] hover:bg-[#259b62] text-white text-xs font-bold px-3 py-1 rounded cursor-pointer transition shadow-2xs whitespace-nowrap"
                      >
                        + Add Medicine
                      </button>
                    </div>
                  </div>

                  {/* List of Medicines Added to this Protocol */}
                  <div className="space-y-1.5">
                    <span className="font-bold text-[11px] text-slate-700 block">
                      Medications in this Protocol ({mapItems.length}):
                    </span>
                    {mapItems.length === 0 ? (
                      <p className="text-xs text-slate-400 italic bg-white border border-slate-200 rounded p-3 text-center">
                        No medications added yet. Use the form above to add medications to this protocol.
                      </p>
                    ) : (
                      <div className="border border-slate-200 rounded bg-white overflow-hidden divide-y divide-slate-100">
                        {mapItems.map((item, idx) => (
                          <div key={item.id} className="p-2 flex items-center justify-between text-xs">
                            <div className="flex items-center gap-2">
                              <span className="font-bold text-slate-500 w-5">{idx + 1}.</span>
                              <span className="font-bold text-slate-900">{item.name} {item.dosage}</span>
                              <span className="text-slate-500 font-mono">({item.frequency})</span>
                              <span className="text-slate-500">{item.duration}</span>
                              <span className="text-emerald-700 font-semibold">{item.instruction}</span>
                            </div>
                            <button
                              type="button"
                              onClick={() => setMapItems(prev => prev.filter(it => it.id !== item.id))}
                              className="text-slate-400 hover:text-rose-600 font-bold p-1 text-xs cursor-pointer"
                              title="Remove medicine"
                            >
                              ✕
                            </button>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Mapping Actions */}
                  <div className="flex items-center justify-end gap-2 pt-2 border-t border-purple-200">
                    <button
                      type="button"
                      onClick={() => setShowMappingEditor(false)}
                      className="px-3.5 py-1.5 bg-slate-200 hover:bg-slate-300 text-slate-700 rounded text-xs font-semibold cursor-pointer"
                    >
                      Cancel
                    </button>
                    <button
                      type="button"
                      onClick={handleSaveProtocolMapping}
                      disabled={savingProtocol}
                      className="px-4 py-1.5 bg-[#791e5a] hover:bg-[#601446] text-white rounded text-xs font-bold shadow-xs cursor-pointer flex items-center gap-1.5"
                    >
                      {savingProtocol ? <Loader2 size={13} className="animate-spin" /> : <Save size={13} />}
                      <span>✓ Save & Map Protocol</span>
                    </button>
                  </div>
                </div>
              ) : (
                /* ── STANDARD VIEW: Detected Conditions Pills & Evidence-Based Regimens ── */
                <>
                  {/* Detected Patient Diagnoses Tabs / Pills */}
                  {extractedDiagnoses.length > 0 && (
                    <div className="bg-purple-100/70 border border-purple-200 px-3 py-2 rounded flex flex-col gap-1.5">
                      <div className="flex items-center justify-between">
                        <span className="text-[10px] font-bold text-purple-900 uppercase tracking-wider">
                          Diagnoses Detected in Current Visit ({extractedDiagnoses.length}):
                        </span>
                        <span className="text-[10px] text-purple-700 italic">
                          Click condition to see its mapped regimen
                        </span>
                      </div>
                      <div className="flex flex-wrap items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedCondition('');
                            setProtocolSearch('');
                            fetchDiagnosisProtocols('');
                          }}
                          className={`text-xs font-bold px-2.5 py-1 rounded-full cursor-pointer transition-colors shadow-2xs ${
                            !selectedCondition ? 'bg-[#791e5a] text-white' : 'bg-white text-purple-900 hover:bg-purple-200 border border-purple-200'
                          }`}
                        >
                          ⭐ All Conditions ({extractedDiagnoses.length})
                        </button>
                        {extractedDiagnoses.map((cond) => {
                          const isSelected = selectedCondition === cond;
                          return (
                            <button
                              key={cond}
                              type="button"
                              onClick={() => {
                                setSelectedCondition(cond);
                                setProtocolSearch(cond);
                                fetchDiagnosisProtocols(cond);
                              }}
                              className={`text-xs px-2.5 py-1 rounded-full cursor-pointer transition-colors shadow-2xs flex items-center gap-1 ${
                                isSelected
                                  ? 'bg-[#791e5a] text-white ring-2 ring-purple-300 font-bold'
                                  : 'bg-white text-purple-900 hover:bg-purple-200 border border-purple-200 font-semibold'
                              }`}
                            >
                              <span>• {cond}</span>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {/* Diagnosis Search Bar */}
                  <div className="bg-purple-50 border border-purple-200 rounded p-2.5 flex flex-wrap items-center justify-between gap-2">
                    <div className="flex-1 min-w-[200px]">
                      <span className="text-xs text-purple-900 block font-semibold">
                        Active Condition: <strong className="font-bold text-[#791e5a]">{selectedCondition || 'All Visit Conditions'}</strong>
                      </span>
                      <span className="text-[10px] text-purple-700">
                        {diagnosis ? `Visit Diagnosis: ${diagnosis}` : 'Showing hospital clinical protocols'}
                      </span>
                    </div>
                    <div className="flex items-center gap-2">
                      <input
                        type="text"
                        value={protocolSearch}
                        onChange={(e) => {
                          setProtocolSearch(e.target.value);
                          fetchDiagnosisProtocols(e.target.value);
                        }}
                        placeholder="Search any diagnosis..."
                        className="w-48 bg-white border border-purple-300 rounded px-2.5 py-1 text-xs text-slate-900 focus:outline-none focus:ring-1 focus:ring-[#791e5a]"
                      />
                      <button
                        type="button"
                        onClick={() => handleOpenMappingEditor(selectedCondition || protocolSearch)}
                        className="bg-[#791e5a] hover:bg-[#601446] text-white text-[11px] font-bold px-2.5 py-1 rounded shadow-xs cursor-pointer transition flex items-center gap-1 whitespace-nowrap"
                      >
                        <Plus size={12} />
                        <span>+ Define Protocol</span>
                      </button>
                    </div>
                  </div>

                  {/* Protocols & Historical Prescriptions List */}
                  {loadingProtocols ? (
                    <div className="py-12 text-center text-slate-500 flex flex-col items-center justify-center gap-2">
                      <Loader2 size={24} className="animate-spin text-[#791e5a]" />
                      <span className="text-xs">Loading clinical protocols & database prescriptions...</span>
                    </div>
                  ) : savedProtocols.length === 0 && historicalVisits.length === 0 ? (
                    <div className="py-10 text-center bg-slate-50 border border-slate-200 rounded p-5 space-y-3">
                      <Stethoscope size={28} className="mx-auto text-purple-400 opacity-80" />
                      <div>
                        <p className="font-bold text-slate-800 text-xs">
                          No protocol or past prescription found for &quot;{selectedCondition || protocolSearch || diagnosis || 'General OPD Consultation'}&quot;
                        </p>
                        <p className="text-[11px] text-slate-500 mt-1 max-w-md mx-auto leading-relaxed">
                          Define standard treatment guidelines for this diagnosis so doctors can automatically load evidence-based regimens in future consultations.
                        </p>
                      </div>

                      <div className="flex items-center justify-center gap-2 pt-1 flex-wrap">
                        <button
                          type="button"
                          onClick={() => handleOpenMappingEditor(selectedCondition || protocolSearch)}
                          className="bg-[#791e5a] hover:bg-[#601446] text-white text-xs font-bold px-3.5 py-1.5 rounded shadow-xs cursor-pointer transition flex items-center gap-1.5"
                        >
                          <Settings size={13} />
                          <span>+ Define Protocol for &quot;{selectedCondition || protocolSearch || 'this condition'}&quot;</span>
                        </button>
                        {draftItems.length > 0 && (
                          <button
                            type="button"
                            onClick={() => handleMapCurrentDraftToDiagnosis(selectedCondition || protocolSearch || (extractedDiagnoses[0] || diagnosis || 'General OPD'))}
                            disabled={savingProtocol}
                            className="bg-[#2bb673] hover:bg-[#259b62] text-white text-xs font-bold px-3.5 py-1.5 rounded shadow-xs cursor-pointer transition flex items-center gap-1.5"
                          >
                            <Save size={13} />
                            <span>Map Current Prescription ({draftItems.length} meds)</span>
                          </button>
                        )}
                      </div>
                    </div>
                  ) : (
                    <div className="space-y-3">
                      {/* Doctor/Hospital Saved Protocols */}
                      {savedProtocols.map((proto) => (
                        <div
                          key={proto.id}
                          className="border rounded-lg p-3 bg-amber-50/70 border-amber-300 ring-1 ring-amber-200 transition-colors"
                        >
                          <div className="flex items-center justify-between mb-2">
                            <div>
                              <div className="flex items-center gap-2">
                                <span className="font-bold text-slate-900 text-xs">{proto.diagnosis}</span>
                                <span className="bg-amber-200 text-amber-900 text-[9px] font-bold px-1.5 py-0.2 rounded uppercase">
                                  {proto.category || 'Clinical Protocol'}
                                </span>
                                <span className="bg-emerald-600 text-white text-[9px] font-bold px-1.5 py-0.2 rounded">
                                  Hospital Guideline
                                </span>
                              </div>
                              <p className="text-[10px] text-slate-500 mt-0.5">{proto.description}</p>
                            </div>
                            <div className="flex items-center gap-2">
                              <button
                                type="button"
                                onClick={() => {
                                  const fresh = (proto.items || []).map((it: any) => ({
                                    ...it,
                                    id: `stg-${Date.now()}-${Math.random()}`
                                  }));
                                  setDraftItems(prev => [...prev, ...fresh]);
                                  toast.success(`Applied ${fresh.length} medications for ${proto.diagnosis}`);
                                  setShowDiagnosisMedicinesModal(false);
                                }}
                                className="bg-[#2bb673] hover:bg-[#259b62] text-white text-xs font-bold px-3 py-1 rounded cursor-pointer transition-colors shadow-2xs whitespace-nowrap"
                              >
                                + Apply Regimen
                              </button>
                              <button
                                type="button"
                                onClick={() => handleDeleteProtocol(proto.id)}
                                className="text-slate-400 hover:text-rose-600 font-bold p-1 text-xs cursor-pointer"
                                title="Delete protocol"
                              >
                                ✕
                              </button>
                            </div>
                          </div>

                          <div className="grid grid-cols-1 md:grid-cols-3 gap-1.5">
                            {(proto.items || []).map((m: any, idx: number) => (
                              <div key={m.id || idx} className="bg-white border border-slate-200 rounded p-1.5 text-[11px]">
                                <span className="font-bold text-slate-900 block">{m.name} {m.dosage}</span>
                                <span className="text-[10px] text-slate-500 block">{m.frequency} ({m.duration})</span>
                                <span className="text-[10px] text-emerald-700 block">{m.instruction}</span>
                              </div>
                            ))}
                          </div>
                        </div>
                      ))}

                      {/* Real Historical Prescriptions from Other Visits with this Diagnosis */}
                      {historicalVisits.map((visit) => (
                        <div
                          key={visit.visitId}
                          className="border rounded-lg p-3 bg-slate-50 border-slate-200 hover:border-slate-300 transition-colors"
                        >
                          <div className="flex items-center justify-between mb-2">
                            <div>
                              <div className="flex items-center gap-2">
                                <span className="font-bold text-slate-900 text-xs">{visit.diagnosis}</span>
                                <span className="bg-purple-100 text-purple-800 text-[9px] font-bold px-1.5 py-0.2 rounded">
                                  Real Visit Prescription
                                </span>
                                {visit.doctorName && (
                                  <span className="text-[10px] text-slate-500 font-medium">
                                    ({visit.doctorName})
                                  </span>
                                )}
                              </div>
                              <p className="text-[10px] text-slate-500 mt-0.5">
                                Visit Date: {visit.visitDate ? new Date(visit.visitDate).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }) : 'Previous Visit'}
                              </p>
                            </div>
                            <button
                              type="button"
                              onClick={() => {
                                const fresh = (visit.items || []).map((it: any) => ({
                                  ...it,
                                  id: `hist-${Date.now()}-${Math.random()}`
                                }));
                                setDraftItems(prev => [...prev, ...fresh]);
                                toast.success(`Applied ${fresh.length} medications from visit prescription`);
                                setShowDiagnosisMedicinesModal(false);
                              }}
                              className="bg-[#2bb673] hover:bg-[#259b62] text-white text-xs font-bold px-3 py-1 rounded cursor-pointer transition-colors shadow-2xs whitespace-nowrap"
                            >
                              + Apply Regimen
                            </button>
                          </div>

                          <div className="grid grid-cols-1 md:grid-cols-3 gap-1.5">
                            {(visit.items || []).map((m: any, idx: number) => (
                              <div key={m.id || idx} className="bg-white border border-slate-200 rounded p-1.5 text-[11px]">
                                <span className="font-bold text-slate-900 block">{m.name} {m.dosage}</span>
                                <span className="text-[10px] text-slate-500 block">{m.frequency} ({m.duration})</span>
                                <span className="text-[10px] text-emerald-700 block">{m.instruction}</span>
                              </div>
                            ))}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </>
              )}
            </div>

            <div className="bg-slate-100 border-t border-slate-300 px-4 py-2.5 text-right">
              <button
                type="button"
                onClick={() => setShowDiagnosisMedicinesModal(false)}
                className="px-4 py-1.5 bg-[#791e5a] hover:bg-[#601446] text-white rounded text-xs font-semibold cursor-pointer"
              >
                Close
              </button>
            </div>

          </div>
        </div>
      )}

      {/* ══════════════════════════════════════════════════════════════════
          MODAL 4: SAVE AS CUSTOM PACKAGE (IN-APP DIALOG)
      ══════════════════════════════════════════════════════════════════ */}
      <SavePackageModal
        isOpen={showSavePackageModal}
        onClose={() => setShowSavePackageModal(false)}
        newPackageName={newPackageName}
        setNewPackageName={setNewPackageName}
        draftItems={draftItems}
        handleSaveCurrentAsPackage={handleSaveCurrentAsPackage}
      />

      </div>
  );
}
