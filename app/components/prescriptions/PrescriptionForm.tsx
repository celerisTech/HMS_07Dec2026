'use client';

import { useState, useEffect, useRef, useCallback } from 'react';
import { createPortal } from 'react-dom';
import { useForm, useFieldArray } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { opPrescriptionSchema, type OPPrescriptionInput, type PrescriptionItemInput } from '@/lib/validations/prescription';
import { X, Save, Send, Plus, Trash2, Upload, Loader2, Search, Check, ChevronDown, Package, RefreshCw, AlertCircle } from 'lucide-react';
import { toast } from 'sonner';
import ConfirmDialog from '@/app/components/ConfirmDialog';

interface PrescriptionFormProps {
  opVisitId: string;
  prescriptionId?: string;
  initialData?: any;
  pastPrescriptions?: any[];
  onSuccessAction: () => void;
  onCloseAction: () => void;
}

interface MedicineOption {
  id: number | string;
  itemCode: string;
  itemName: string;
  genericName?: string;
  displayName: string;
  currentStock: number;
  unitName?: string;
  unitSymbol?: string;
  mrp?: string | number;
}

const ROUTE_OPTIONS = [
  { value: 'ORAL', label: 'Oral' },
  { value: 'IV', label: 'IV (Intravenous)' },
  { value: 'IM', label: 'IM (Intramuscular)' },
  { value: 'SC', label: 'SC (Subcutaneous)' },
  { value: 'TOPICAL', label: 'Topical' },
  { value: 'INHALATION', label: 'Inhalation' },
  { value: 'OTHER', label: 'Other' },
];

const FOOD_OPTIONS = [
  { value: 'Before food', label: 'Before food' },
  { value: 'After food', label: 'After food' },
  { value: 'With food', label: 'With food' },
  { value: 'Not specified', label: 'Not specified' },
];

function MedicineFieldAutocomplete({
  type,
  value,
  onSelect,
  onChange,
  error,
  placeholder,
}: {
  type: 'generic' | 'brand';
  value: string;
  onSelect: (med: MedicineOption) => void;
  onChange: (val: string) => void;
  error?: string;
  placeholder?: string;
}) {
  const [isOpen, setIsOpen] = useState(false);
  const [searchTerm, setSearchTerm] = useState(value || '');
  const [options, setOptions] = useState<MedicineOption[]>([]);
  const [loading, setLoading] = useState(false);
  const [coords, setCoords] = useState<{ top: number; left: number; width: number } | null>(null);

  const containerRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const dropdownRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setSearchTerm(value || '');
  }, [value]);

  const updateCoords = useCallback(() => {
    if (inputRef.current) {
      const rect = inputRef.current.getBoundingClientRect();
      const spaceBelow = window.innerHeight - rect.bottom;
      const openUpward = spaceBelow < 240 && rect.top > 240;
      setCoords({
        top: openUpward ? Math.max(10, rect.top - 235) : rect.bottom + 4,
        left: Math.max(8, Math.min(rect.left, window.innerWidth - 370)),
        width: Math.max(rect.width, 360),
      });
    }
  }, []);

  useEffect(() => {
    if (isOpen) {
      updateCoords();
      window.addEventListener('resize', updateCoords);
      window.addEventListener('scroll', updateCoords, true);
      return () => {
        window.removeEventListener('resize', updateCoords);
        window.removeEventListener('scroll', updateCoords, true);
      };
    }
  }, [isOpen, updateCoords]);

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      const target = event.target as Node;
      if (
        containerRef.current && !containerRef.current.contains(target) &&
        dropdownRef.current && !dropdownRef.current.contains(target)
      ) {
        setIsOpen(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  useEffect(() => {
    if (!isOpen) return;

    let isMounted = true;
    const fetchMedicines = async () => {
      try {
        setLoading(true);
        const url = searchTerm.trim()
          ? `/api/pharmacy/medicines?search=${encodeURIComponent(searchTerm.trim())}&_t=${Date.now()}`
          : `/api/pharmacy/medicines?_t=${Date.now()}`;
        const res = await fetch(url, { cache: 'no-store' });
        const json = await res.json();
        if (isMounted && json.success) {
          setOptions(json.data || []);
        }
      } catch (err) {
        console.error('Error fetching medicines:', err);
      } finally {
        if (isMounted) setLoading(false);
      }
    };

    const debounce = setTimeout(fetchMedicines, 150);
    return () => {
      isMounted = false;
      clearTimeout(debounce);
    };
  }, [searchTerm, isOpen]);

  const handleItemClick = (med: MedicineOption) => {
    onSelect(med);
    setIsOpen(false);
  };

  return (
    <div className="relative w-full" ref={containerRef}>
      <div className="relative">
        <input
          ref={inputRef}
          type="text"
          value={searchTerm}
          onChange={(e) => {
            const v = e.target.value;
            setSearchTerm(v);
            onChange(v);
            if (!isOpen) {
              setIsOpen(true);
              updateCoords();
            }
          }}
          onFocus={() => {
            setIsOpen(true);
            updateCoords();
          }}
          className="w-full px-2 py-1 text-xs border border-slate-300 rounded-lg bg-slate-50 focus:bg-white focus:ring-2 focus:ring-blue-500 font-medium text-slate-900 placeholder:text-slate-400 pe-6"
          placeholder={placeholder}
        />
        <div className="absolute right-2 top-1/2 -translate-y-1/2 pointer-events-none text-slate-400">
          {loading ? <Loader2 className="w-3 h-3 animate-spin text-blue-500" /> : <ChevronDown className="w-3 h-3" />}
        </div>
      </div>

      {error && <p className="mt-0.5 text-[10px] font-bold text-rose-600">{error}</p>}

      {isOpen && coords && typeof document !== 'undefined' && createPortal(
        <div
          ref={dropdownRef}
          style={{
            position: 'fixed',
            top: `${coords.top}px`,
            left: `${coords.left}px`,
            width: `${coords.width}px`,
            zIndex: 999999,
          }}
          className="max-h-56 overflow-y-auto bg-white rounded-xl shadow-2xl border border-slate-300 divide-y divide-slate-100"
        >
          <div className="px-2.5 py-1.5 bg-slate-100 text-[10px] font-bold text-slate-600 uppercase tracking-wider flex items-center justify-between sticky top-0 z-10 border-b border-slate-200">
            <span>{type === 'generic' ? 'Matching Generics' : 'Matching Brands'}</span>
            <span>{options.length} found</span>
          </div>

          {loading && options.length === 0 ? (
            <div className="p-3 text-center text-xs text-slate-500 flex items-center justify-center gap-2">
              <Loader2 className="w-3 h-3 animate-spin text-blue-600" />
              <span>Fetching live stock...</span>
            </div>
          ) : options.length === 0 ? (
            <div className="p-3 text-center text-xs text-slate-400">
              No matching medicines found in master
            </div>
          ) : (
            options.map((med) => {
              const inStock = Number(med.currentStock) > 0;
              const primary = type === 'generic' ? (med.genericName || med.itemName) : med.itemName;
              const secondary = type === 'generic' ? med.itemName : (med.genericName || '');

              return (
                <div
                  key={med.id}
                  onMouseDown={(e) => {
                    e.preventDefault();
                    handleItemClick(med);
                  }}
                  className="px-2.5 py-2 hover:bg-blue-50 active:bg-blue-100 cursor-pointer transition-colors flex items-center justify-between gap-2 text-left"
                >
                  <div className="flex-1 min-w-0">
                    <div className="text-xs font-bold text-slate-900 truncate">
                      {primary}
                    </div>
                    {secondary && (
                      <div className="text-[11px] text-slate-500 truncate">
                        {type === 'generic' ? `Brand: ${secondary}` : `Generic: ${secondary}`}
                      </div>
                    )}
                    <div className="flex items-center gap-2 text-[10px] text-slate-400 font-mono mt-0.5">
                      <span>Code: {med.itemCode}</span>
                      {med.mrp && <span>MRP: ₹{Number(med.mrp).toFixed(2)}</span>}
                    </div>
                  </div>

                  <div className="shrink-0 text-right">
                    <span
                      className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold border shadow-2xs ${
                        inStock
                          ? 'bg-emerald-50 text-emerald-700 border-emerald-300'
                          : 'bg-rose-50 text-rose-700 border-rose-300'
                      }`}
                    >
                      <Package className="w-2.5 h-2.5" />
                      {inStock ? `${med.currentStock} ${med.unitName || 'Nos'}` : '0 Out of Stock'}
                    </span>
                  </div>
                </div>
              );
            })
          )}
        </div>,
        document.body
      )}
    </div>
  );
}

function parseMedicine(rawName: string = '') {
  if (!rawName) return { genericName: '', brandName: '' };
  if (rawName.includes(' — ')) {
    const parts = rawName.split(' — ');
    return { genericName: parts[0]?.trim() || '', brandName: parts.slice(1).join(' — ').trim() };
  }
  return { genericName: '', brandName: rawName.trim() };
}

export default function PrescriptionForm({
  opVisitId,
  prescriptionId,
  initialData,
  pastPrescriptions,
  onSuccessAction,
  onCloseAction,
}: PrescriptionFormProps) {
  const onSuccess = onSuccessAction;
  const onClose = onCloseAction;
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitAction, setSubmitAction] = useState<'save' | 'send'>('send');
  const [uploading, setUploading] = useState(false);
  const [showRemoveImageConfirm, setShowRemoveImageConfirm] = useState(false);
  const [isRefreshingStock, setIsRefreshingStock] = useState(false);
  const [rowStocks, setRowStocks] = useState<Record<string, { stock: number; unitName: string; hasMaster: boolean }>>({});

  const isEditMode = !!prescriptionId;

  const {
    register,
    handleSubmit,
    control,
    formState: { errors },
    reset,
    setValue,
    watch,
  } = useForm<OPPrescriptionInput>({
    resolver: zodResolver(opPrescriptionSchema),
    defaultValues: {
      items: initialData?.items?.length > 0
        ? initialData.items.map((it: any) => {
            const parsed = parseMedicine(it.medicineName);
            return {
              ...it,
              genericName: it.genericName || parsed.genericName,
              brandName: it.brandName || parsed.brandName,
            };
          })
        : [{ medicineName: '', dosage: '', frequency: '', duration: '' } as any],
      generalInstructions: initialData?.generalInstructions || '',
      imageUrl: initialData?.imageUrl || '',
    },
  });

  const imageUrl = watch('imageUrl');

  const { fields, append, remove } = useFieldArray({
    control,
    name: 'items',
  });

  // Fetch live stocks for all current medicines
  const refreshLiveStock = useCallback(async () => {
    try {
      setIsRefreshingStock(true);
      const res = await fetch(`/api/pharmacy/medicines?_t=${Date.now()}`, { cache: 'no-store' });
      const json = await res.json();
      if (json.success && Array.isArray(json.data)) {
        const medMap = new Map<string, MedicineOption>();
        json.data.forEach((med: MedicineOption) => {
          if (med.genericName) medMap.set(med.genericName.toLowerCase().trim(), med);
          if (med.itemName) medMap.set(med.itemName.toLowerCase().trim(), med);
          if (med.displayName) medMap.set(med.displayName.toLowerCase().trim(), med);
        });

        const newRowStocks: Record<string, { stock: number; unitName: string; hasMaster: boolean }> = {};
        fields.forEach((field) => {
          const gen = (watch(`items.${fields.indexOf(field)}.genericName` as any) || '').toLowerCase().trim();
          const br = (watch(`items.${fields.indexOf(field)}.brandName` as any) || '').toLowerCase().trim();
          const full = (watch(`items.${fields.indexOf(field)}.medicineName`) || '').toLowerCase().trim();

          const found = medMap.get(br) || medMap.get(gen) || medMap.get(full);
          if (found) {
            newRowStocks[field.id] = {
              stock: found.currentStock,
              unitName: found.unitName || 'Nos',
              hasMaster: true,
            };
          }
        });

        setRowStocks((prev) => ({ ...prev, ...newRowStocks }));
        toast.success('Live pharmacy stock updated');
      }
    } catch (e) {
      console.error('Failed to refresh stock:', e);
    } finally {
      setIsRefreshingStock(false);
    }
  }, [fields, watch]);

  // Initial stock lookup on mount or initialData change
  useEffect(() => {
    if (initialData?.items?.length > 0) {
      refreshLiveStock();
    }
  }, [initialData, refreshLiveStock]);

  const addMedicine = () => {
    append({ medicineName: '', dosage: '', frequency: '', duration: '' } as any);
  };

  const handleMedicineSelected = (fieldId: string, index: number, med: MedicineOption) => {
    const generic = med.genericName || '';
    const brand = med.itemName || '';
    const combined = generic ? `${generic} — ${brand}` : brand;

    setValue(`items.${index}.genericName` as any, generic, { shouldValidate: true });
    setValue(`items.${index}.brandName` as any, brand, { shouldValidate: true });
    setValue(`items.${index}.medicineName`, combined, { shouldValidate: true });

    setRowStocks((prev) => ({
      ...prev,
      [fieldId]: {
        stock: med.currentStock,
        unitName: med.unitName || 'Nos',
        hasMaster: true,
      },
    }));
  };

  const handleGenericChange = (index: number, val: string) => {
    setValue(`items.${index}.genericName` as any, val);
    const brand = watch(`items.${index}.brandName` as any) || '';
    const combined = val && brand ? `${val} — ${brand}` : (brand || val);
    setValue(`items.${index}.medicineName`, combined, { shouldValidate: true });
  };

  const handleBrandChange = (index: number, val: string) => {
    setValue(`items.${index}.brandName` as any, val);
    const generic = watch(`items.${index}.genericName` as any) || '';
    const combined = generic && val ? `${generic} — ${val}` : (val || generic);
    setValue(`items.${index}.medicineName`, combined, { shouldValidate: true });
  };

  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (file.size > 5 * 1024 * 1024) {
      toast.error('File size too large. Max 5MB');
      return;
    }

    setUploading(true);
    const reader = new FileReader();
    reader.onload = (event) => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement('canvas');
        let width = img.width;
        let height = img.height;

        const MAX_WIDTH = 800;
        const MAX_HEIGHT = 800;

        if (width > height) {
          if (width > MAX_WIDTH) {
            height *= MAX_WIDTH / width;
            width = MAX_WIDTH;
          }
        } else {
          if (height > MAX_HEIGHT) {
            width *= MAX_HEIGHT / height;
            height = MAX_HEIGHT;
          }
        }

        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        ctx?.drawImage(img, 0, 0, width, height);

        const dataUrl = canvas.toDataURL('image/jpeg', 0.6);

        if (dataUrl.length > 60000) {
          const compressedMore = canvas.toDataURL('image/jpeg', 0.4);
          if (compressedMore.length > 64000) {
            toast.error('Image is too complex to compress. Please try a simpler image.');
            setUploading(false);
            return;
          }
          setValue('imageUrl', compressedMore);
        } else {
          setValue('imageUrl', dataUrl);
        }

        setUploading(false);
        toast.success('Image added successfully');
      };
      img.src = event.target?.result as string;
    };
    reader.onerror = () => {
      toast.error('Failed to read file');
      setUploading(false);
    };
    reader.readAsDataURL(file);

    e.target.value = '';
  };

  const onSubmit = async (data: OPPrescriptionInput, actionType: 'save' | 'send' = submitAction) => {
    try {
      setIsSubmitting(true);
      setSubmitAction(actionType);

      const url = isEditMode
        ? `/api/op/prescriptions/${prescriptionId}`
        : `/api/op/visits/${opVisitId}/prescriptions`;

      const method = isEditMode ? 'PUT' : 'POST';

      const validItems = data.items.map((item: any) => {
        const gen = (item.genericName || '').trim();
        const br = (item.brandName || '').trim();
        const combined = gen && br ? `${gen} — ${br}` : (br || gen || item.medicineName || '');
        return {
          ...item,
          medicineName: combined,
        };
      }).filter((item: any) => item.medicineName && item.medicineName.trim() !== '');

      const payload = {
        ...data,
        opVisitId,
        items: validItems,
        medicines: validItems,
        sentToPharmacy: actionType === 'send',
      };

      const response = await fetch(url, {
        method,
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(payload),
      });

      const result = await response.json();

      if (!response.ok || !result.success) {
        throw new Error(result.error || 'Failed to save prescription');
      }

      if (actionType === 'send') {
        toast.success(isEditMode ? 'Prescription updated and sent successfully' : 'Prescription sent to Hospital Pharmacy successfully');
      } else {
        toast.success(isEditMode ? 'Prescription updated successfully' : 'Prescription saved successfully');
      }
      onSuccess();
      onClose();
    } catch (error: any) {
      console.error('Error saving prescription:', error);
      toast.error(error.message || 'Failed to save prescription');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center z-50 p-3 overflow-y-auto animate-in fade-in duration-200">
      <div className="bg-slate-100 rounded-2xl shadow-2xl max-w-7xl w-full max-h-[92vh] flex flex-col my-3 border border-slate-300 overflow-hidden animate-in zoom-in-95 duration-200">
        {/* Top Gradient Ribbon */}
        <div className="h-1.5 w-full bg-gradient-to-r from-blue-600 via-indigo-600 to-sky-500" />

        {/* Header */}
        <div className="bg-slate-200/90 px-5 py-3 border-b border-slate-300 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="p-1.5 bg-blue-100 text-blue-700 rounded-lg border border-blue-300 shadow-2xs">
              <Save size={16} />
            </div>
            <div>
              <h2 className="text-sm font-bold text-slate-900 uppercase tracking-wider">
                {isEditMode ? 'Edit Prescription Rx' : 'Add New Prescription Rx'}
              </h2>
              <p className="text-[11px] text-slate-500 font-medium">Specify medications, dosages, timing & patient instructions</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 text-slate-400 hover:text-slate-700 hover:bg-slate-200 rounded-lg transition-colors cursor-pointer"
            aria-label="Close"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Form Content */}
        <form onSubmit={handleSubmit((data) => onSubmit(data, submitAction))} className="flex-1 overflow-y-auto p-4 space-y-4">
          {/* Medicines List Excel Grid */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between">
              <label className="text-xs font-bold text-slate-800 uppercase tracking-wider flex items-center gap-2">
                <span>Prescribed Medications List</span>
                <span className="font-mono text-[10px] text-blue-900 bg-blue-100 border border-blue-300 px-1.5 py-0.5 rounded font-bold">
                  {fields.length} {fields.length === 1 ? 'Item' : 'Items'}
                </span>
              </label>

              <button
                type="button"
                onClick={refreshLiveStock}
                disabled={isRefreshingStock}
                className="flex items-center gap-1.5 px-2.5 py-1 text-[11px] font-bold text-blue-700 bg-blue-50 hover:bg-blue-100 border border-blue-200 rounded-lg transition-all shadow-2xs cursor-pointer disabled:opacity-50"
                title="Fetch latest stock directly from pharmacy database"
              >
                <RefreshCw className={`w-3 h-3 ${isRefreshingStock ? 'animate-spin' : ''}`} />
                <span>{isRefreshingStock ? 'Refreshing...' : 'Live Stock Refresh'}</span>
              </button>
            </div>

            <div className="bg-slate-200/90 rounded-xl border border-slate-300 overflow-visible shadow-2xs">
              <div className="overflow-x-auto">
                <table className="w-full text-xs text-left min-w-[1200px]">
                  <thead className="bg-slate-200 border-b border-slate-300 divide-x divide-slate-300 text-[10px] font-bold text-slate-700 uppercase tracking-wider">
                    <tr>
                      <th className="px-2 py-2 w-8 text-center">#</th>
                      <th className="px-2.5 py-2 w-[18%] min-w-[170px]">Generic Name (Composition)</th>
                      <th className="px-2.5 py-2 w-[16%] min-w-[150px]">Brand Name (Medicine) <span className="text-rose-500">*</span></th>
                      <th className="px-2 py-2 w-[8%] min-w-[85px] text-center">Pharmacy Stock</th>
                      <th className="px-2 py-2 w-[6%] min-w-[65px]">Dosage</th>
                      <th className="px-2 py-2 w-[7%] min-w-[75px]">Route</th>
                      <th className="px-2 py-2 w-[5%] min-w-[60px]">Frequency</th>
                      <th className="px-2 py-2 w-[5%] min-w-[60px]">Duration</th>
                      <th className="px-2 py-2 w-[6%] min-w-[65px] text-center">Qty</th>
                      <th className="px-2 py-2 w-[10%] min-w-[115px]">Timing / Food</th>
                      <th className="px-2.5 py-2 w-[19%] min-w-[175px]">Instructions / Notes</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 bg-white">
                    {fields.map((field, index) => {
                      const stockInfo = rowStocks[field.id];
                      const brandVal = watch(`items.${index}.brandName` as any) || '';
                      const genericVal = watch(`items.${index}.genericName` as any) || '';

                      return (
                        <tr key={field.id} className="hover:bg-blue-50/40 group divide-x divide-slate-200">
                          <td className="px-2 py-1.5 text-center font-mono font-bold text-slate-500">{index + 1}</td>

                          {/* 1. Generic Name Field */}
                          <td className="p-1.5 align-top">
                            <MedicineFieldAutocomplete
                              type="generic"
                              value={genericVal}
                              onChange={(val) => handleGenericChange(index, val)}
                              onSelect={(med) => handleMedicineSelected(field.id, index, med)}
                              placeholder="e.g. Paracetamol 650mg"
                            />
                          </td>

                          {/* 2. Brand Name Field */}
                          <td className="p-1.5 align-top">
                            <MedicineFieldAutocomplete
                              type="brand"
                              value={brandVal}
                              onChange={(val) => handleBrandChange(index, val)}
                              onSelect={(med) => handleMedicineSelected(field.id, index, med)}
                              placeholder="e.g. Dolo 650"
                              error={errors.items?.[index]?.medicineName?.message}
                            />
                          </td>

                          {/* 3. Live Stock Display Column */}
                          <td className="p-1.5 align-top text-center">
                            {stockInfo ? (
                              <div className="flex flex-col items-center justify-center pt-0.5">
                                <span
                                  className={`inline-flex items-center gap-1 px-2 py-1 rounded-md text-[11px] font-bold border whitespace-nowrap shadow-2xs ${
                                    stockInfo.stock > 0
                                      ? 'bg-emerald-50 text-emerald-700 border-emerald-300'
                                      : 'bg-rose-50 text-rose-700 border-rose-300'
                                  }`}
                                  title={`Current Pharmacy Stock: ${stockInfo.stock} ${stockInfo.unitName}`}
                                >
                                  <Package className="w-3 h-3 shrink-0" />
                                  <span>{stockInfo.stock} {stockInfo.unitName}</span>
                                </span>
                              </div>
                            ) : (brandVal || genericVal) ? (
                              <div className="flex flex-col items-center justify-center pt-1">
                                <span className="text-[10px] text-slate-400 font-medium italic">Custom / Unlinked</span>
                              </div>
                            ) : (
                              <div className="flex flex-col items-center justify-center pt-1 text-slate-300 text-xs">—</div>
                            )}
                          </td>

                          {/* 4. Dosage */}
                          <td className="p-1.5 align-top">
                            <input
                              {...register(`items.${index}.dosage`)}
                              type="text"
                              className="w-full px-2 py-1 text-xs border border-slate-300 rounded-lg bg-slate-50 focus:bg-white focus:ring-2 focus:ring-blue-500 text-slate-900 placeholder:text-slate-400"
                              placeholder="1 Tab / 5ml"
                            />
                          </td>

                          {/* 5. Route */}
                          <td className="p-1.5 align-top">
                            <select
                              {...register(`items.${index}.route`)}
                              className="w-full px-2 py-1 text-xs border border-slate-300 rounded-lg bg-slate-50 focus:bg-white focus:ring-2 focus:ring-blue-500 text-slate-900 font-medium cursor-pointer"
                            >
                              <option value="">Route</option>
                              {ROUTE_OPTIONS.map((option) => (
                                <option key={option.value} value={option.value}>
                                  {option.label}
                                </option>
                              ))}
                            </select>
                          </td>

                          {/* 6. Frequency */}
                          <td className="p-1.5 align-top">
                            <input
                              {...register(`items.${index}.frequency`)}
                              type="text"
                              className="w-full px-2 py-1 text-xs border border-slate-300 rounded-lg bg-slate-50 focus:bg-white focus:ring-2 focus:ring-blue-500 text-slate-900 placeholder:text-slate-400"
                              placeholder="1-0-1"
                            />
                          </td>

                          {/* 7. Duration */}
                          <td className="p-1.5 align-top">
                            <input
                              {...register(`items.${index}.duration`)}
                              type="text"
                              onKeyDown={(e) => {
                                if (e.key === '-') e.preventDefault();
                              }}
                              className="w-full px-2 py-1 text-xs border border-slate-300 rounded-lg bg-slate-50 focus:bg-white focus:ring-2 focus:ring-blue-500 text-slate-900 placeholder:text-slate-400"
                              placeholder="0 Days"
                            />
                          </td>

                          {/* 8. Quantity */}
                          <td className="p-1.5 align-top">
                            <input
                              {...register(`items.${index}.quantity`, { valueAsNumber: true })}
                              type="number"
                              min="1"
                              className="w-full px-1.5 py-1 text-xs text-center border border-slate-300 rounded-lg bg-slate-50 focus:bg-white focus:ring-2 focus:ring-blue-500 text-slate-900 font-mono font-bold placeholder:text-slate-400 [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
                              placeholder="Qty"
                            />
                          </td>

                          {/* 9. Timing / Food */}
                          <td className="p-1.5 align-top">
                            <select
                              {...register(`items.${index}.beforeAfterFood`)}
                              className="w-full px-2 py-1 text-xs border border-slate-300 rounded-lg bg-slate-50 focus:bg-white focus:ring-2 focus:ring-blue-500 text-slate-900 font-medium cursor-pointer"
                            >
                              <option value="">Timing</option>
                              {FOOD_OPTIONS.map((option) => (
                                <option key={option.value} value={option.value}>
                                  {option.label}
                                </option>
                              ))}
                            </select>
                          </td>

                          {/* 10. Notes & Actions */}
                          <td className="p-1.5 align-top">
                            <div className="flex items-center gap-1.5">
                              <input
                                {...register(`items.${index}.instructions`)}
                                type="text"
                                className="flex-1 min-w-0 px-2 py-1 text-xs border border-slate-300 rounded-lg bg-slate-50 focus:bg-white focus:ring-2 focus:ring-blue-500 text-slate-900 placeholder:text-slate-400"
                                placeholder="e.g. SOS / With warm water"
                                title={watch(`items.${index}.instructions`) || ''}
                              />
                              {fields.length > 1 && (
                                <button
                                  type="button"
                                  onClick={() => remove(index)}
                                  className="p-1 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-colors cursor-pointer shrink-0"
                                  title="Remove row"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              <div className="bg-slate-100 px-4 py-2 border-t border-slate-300 flex items-center justify-between">
                <button
                  type="button"
                  onClick={addMedicine}
                  className="flex items-center gap-1.5 px-3 py-1 bg-white hover:bg-slate-200 text-blue-700 border border-slate-300 rounded-lg text-xs font-bold transition-colors cursor-pointer shadow-2xs"
                >
                  <Plus className="w-3.5 h-3.5" />
                  + Add Another Medicine
                </button>
                <span className="text-[10px] text-slate-500 font-medium">All medicines and quantities will be routed to Hospital Pharmacy</span>
              </div>
            </div>

            {errors.items && typeof errors.items === 'object' && 'message' in errors.items && (
              <p className="mt-1 text-xs font-bold text-rose-600">{errors.items.message as string}</p>
            )}
          </div>

          {/* General Instructions Card */}
          <div className="bg-white p-3.5 rounded-xl border border-slate-300 shadow-2xs space-y-1.5">
            <label className="block text-[11px] font-bold text-slate-700 uppercase tracking-wider">
              General Doctor Advice & Lifestyle Instructions
            </label>
            <textarea
              {...register('generalInstructions')}
              rows={2}
              className="w-full px-3 py-2 border border-slate-300 bg-slate-50 text-xs rounded-xl focus:ring-2 focus:ring-blue-500 focus:bg-white text-slate-900 placeholder:text-slate-400"
              placeholder="e.g. Drink plenty of water, avoid spicy food, review in 5 days if fever persists..."
            />
            {errors.generalInstructions && (
              <p className="text-[10px] font-bold text-rose-600">{errors.generalInstructions.message}</p>
            )}
          </div>

          {/* Handwritten Prescription Upload Card */}
          <div className="bg-white p-3.5 rounded-xl border border-slate-300 shadow-2xs space-y-2">
            <h4 className="text-[11px] font-bold text-slate-700 uppercase tracking-wider flex items-center gap-1.5">
              <span>Handwritten Prescription Attachment (Optional)</span>
            </h4>

            {imageUrl ? (
              <div className="space-y-2">
                <div className="relative aspect-video w-full max-w-sm rounded-xl overflow-hidden border border-slate-300 bg-slate-50">
                  <img
                    src={imageUrl}
                    alt="Handwritten prescription"
                    className="object-contain w-full h-full"
                  />
                </div>
                <button
                  type="button"
                  onClick={() => setShowRemoveImageConfirm(true)}
                  className="px-3 py-1 bg-rose-50 text-rose-700 border border-rose-200 rounded-lg text-xs font-bold hover:bg-rose-100 transition-colors cursor-pointer"
                >
                  Remove Attachment
                </button>
              </div>
            ) : (
              <div className="flex items-center gap-3">
                <label className="flex items-center gap-2 px-3 py-1.5 bg-slate-50 border border-slate-300 rounded-lg cursor-pointer hover:bg-slate-100 transition-colors shadow-2xs">
                  {uploading ? <Loader2 className="w-3.5 h-3.5 animate-spin text-blue-600" /> : <Upload className="w-3.5 h-3.5 text-slate-600" />}
                  <span className="text-xs font-bold text-slate-700">Attach Scanned Rx</span>
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={handleImageUpload}
                    disabled={uploading}
                  />
                </label>
                {uploading ? (
                  <span className="text-xs text-blue-600 font-medium">Uploading image...</span>
                ) : (
                  <span className="text-[11px] text-slate-400">JPG, PNG up to 5MB</span>
                )}
              </div>
            )}
          </div>

          {/* Actions Footer */}
          <div className="flex justify-between items-center pt-3 border-t border-slate-300">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 bg-slate-200 hover:bg-slate-300 text-slate-700 border border-slate-300 rounded-xl text-xs font-bold transition-colors cursor-pointer"
            >
              Cancel
            </button>
            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={() => {
                  setSubmitAction('save');
                  handleSubmit((data) => onSubmit(data, 'save'))();
                }}
                disabled={isSubmitting}
                className="px-4 py-2 bg-white hover:bg-slate-100 text-slate-700 border border-slate-300 rounded-xl text-xs font-bold shadow-2xs transition-all flex items-center gap-1.5 disabled:opacity-50 cursor-pointer"
              >
                {isSubmitting && submitAction === 'save' ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 animate-spin text-slate-600" />
                    <span>Saving...</span>
                  </>
                ) : (
                  <>
                    <Save className="w-3.5 h-3.5 text-slate-600" />
                    <span>{isEditMode ? 'Update Prescription' : 'Save Prescription'}</span>
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={() => {
                  setSubmitAction('send');
                  handleSubmit((data) => onSubmit(data, 'send'))();
                }}
                disabled={isSubmitting}
                className="px-6 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-bold shadow-md shadow-blue-500/20 hover:shadow-blue-500/30 transition-all flex items-center gap-1.5 disabled:opacity-50 cursor-pointer"
              >
                {isSubmitting && submitAction === 'send' ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    <span>Sending...</span>
                  </>
                ) : (
                  <>
                    <Send className="w-3.5 h-3.5" />
                    <span>Send Prescription</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </form>
      </div>

      <ConfirmDialog
        isOpen={showRemoveImageConfirm}
        title="Remove Image"
        message="Are you sure you want to remove the handwritten prescription image? This action cannot be undone."
        onConfirm={() => {
          setValue('imageUrl', '');
          setShowRemoveImageConfirm(false);
        }}
        onCancel={() => setShowRemoveImageConfirm(false)}
      />
    </div>
  );
}
