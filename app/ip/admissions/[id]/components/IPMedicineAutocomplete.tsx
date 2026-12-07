'use client';

import React, { useState, useEffect, useRef, useCallback } from 'react';
import { createPortal } from 'react-dom';
import { Loader2, ChevronDown, Package, Check, Search, Pill, X } from 'lucide-react';

export interface MedicineOption {
  id: number | string;
  itemCode: string;
  itemName: string;
  genericName?: string;
  displayName: string;
  currentStock: number;
  unitName?: string;
  unitSymbol?: string;
  mrp?: string | number;
  saleRate?: string | number;
}

interface IPMedicineAutocompleteProps {
  value: string;
  onChange: (value: string) => void;
  onSelect: (med: MedicineOption) => void;
  onClear?: () => void;
  onKeyDown?: (e: React.KeyboardEvent<HTMLInputElement>) => void;
  placeholder?: string;
  className?: string;
  selectedStock?: { stock: number; unitName: string } | null;
  hideInlineStockBadge?: boolean;
}

export default function IPMedicineAutocomplete({
  value,
  onChange,
  onSelect,
  onClear,
  onKeyDown,
  placeholder = 'Search Pharmacy Medicine...',
  className = '',
  selectedStock,
  hideInlineStockBadge = false,
}: IPMedicineAutocompleteProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [searchTerm, setSearchTerm] = useState(value || '');
  const [options, setOptions] = useState<MedicineOption[]>([]);
  const [loading, setLoading] = useState(false);
  const [highlightedIndex, setHighlightedIndex] = useState(-1);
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
      const openUpward = spaceBelow < 280 && rect.top > 280;
      setCoords({
        top: openUpward ? Math.max(10, rect.top - 270) : rect.bottom + 4,
        left: Math.max(8, Math.min(rect.left, window.innerWidth - 390)),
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
        setHighlightedIndex(-1);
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
          setHighlightedIndex(-1);
        }
      } catch (err) {
        console.error('Error fetching pharmacy medicines:', err);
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
    setSearchTerm(med.itemName);
    setIsOpen(false);
    setHighlightedIndex(-1);
  };

  const handleInputKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (isOpen && options.length > 0) {
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        setHighlightedIndex((prev) => (prev < options.length - 1 ? prev + 1 : 0));
        return;
      }
      if (e.key === 'ArrowUp') {
        e.preventDefault();
        setHighlightedIndex((prev) => (prev > 0 ? prev - 1 : options.length - 1));
        return;
      }
      if (e.key === 'Enter' && highlightedIndex >= 0 && options[highlightedIndex]) {
        e.preventDefault();
        handleItemClick(options[highlightedIndex]);
        return;
      }
      if (e.key === 'Escape') {
        e.preventDefault();
        setIsOpen(false);
        setHighlightedIndex(-1);
        return;
      }
    }

    if (onKeyDown) {
      onKeyDown(e);
    }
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
          onKeyDown={handleInputKeyDown}
          placeholder={placeholder}
          className={className || "w-full px-3 py-2 border border-slate-300 rounded-none focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white text-xs font-medium pe-14"}
        />
        <div className="absolute right-2 top-1/2 -translate-y-1/2 flex items-center gap-1">
          {searchTerm && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                e.preventDefault();
                setSearchTerm('');
                onChange('');
                if (onClear) onClear();
                setIsOpen(false);
                setHighlightedIndex(-1);
                inputRef.current?.focus();
              }}
              className="p-1 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-none transition-colors cursor-pointer"
              title="Clear / Remove medicine"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
          {loading ? (
            <Loader2 className="w-3.5 h-3.5 animate-spin text-blue-500" />
          ) : (
            <ChevronDown
              className="w-3.5 h-3.5 text-slate-400 cursor-pointer hover:text-slate-600"
              onClick={(e) => {
                e.stopPropagation();
                if (!isOpen) {
                  setIsOpen(true);
                  updateCoords();
                  inputRef.current?.focus();
                } else {
                  setIsOpen(false);
                }
              }}
            />
          )}
        </div>
      </div>

      {/* Selected Stock Live Indicator */}
      {selectedStock && !hideInlineStockBadge && (
        <div className="mt-1 flex items-center gap-1">
          <span
            className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-bold border ${
              selectedStock.stock > 0
                ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                : 'bg-rose-50 text-rose-700 border-rose-200'
            }`}
          >
            <Package className="w-2.5 h-2.5" />
            {selectedStock.stock > 0
              ? `Stock: ${selectedStock.stock} ${selectedStock.unitName}`
              : 'Out of Stock'}
          </span>
        </div>
      )}

      {/* Floating Dropdown Portal */}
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
          className="max-h-64 overflow-y-auto bg-white rounded-xl shadow-2xl border border-slate-300 divide-y divide-slate-100 animate-in fade-in zoom-in-95 duration-100"
        >
          <div className="px-3 py-1.5 bg-slate-100 text-[10px] font-bold text-slate-600 uppercase tracking-wider flex items-center justify-between sticky top-0 z-10 border-b border-slate-200">
            <span className="flex items-center gap-1">
              <Pill className="w-3 h-3 text-blue-600" /> Pharmacy Medicines Master
            </span>
            <span className="bg-white px-1.5 py-0.5 rounded text-slate-500 border border-slate-200">
              {options.length} found
            </span>
          </div>

          {loading && options.length === 0 ? (
            <div className="p-4 text-center text-xs text-slate-500 flex items-center justify-center gap-2">
              <Loader2 className="w-4 h-4 animate-spin text-blue-600" />
              <span>Searching pharmacy inventory...</span>
            </div>
          ) : options.length === 0 ? (
            <div className="p-4 text-center text-xs text-slate-400">
              No matching medicines found in master
            </div>
          ) : (
            options.map((med, index) => {
              const inStock = Number(med.currentStock) > 0;
              const isHighlighted = highlightedIndex === index;

              return (
                <div
                  key={med.id}
                  onMouseDown={(e) => {
                    e.preventDefault();
                    handleItemClick(med);
                  }}
                  onMouseEnter={() => setHighlightedIndex(index)}
                  className={`px-3 py-2 cursor-pointer transition-colors flex items-center justify-between gap-2 text-left ${
                    isHighlighted ? 'bg-blue-100 text-blue-950' : 'hover:bg-blue-50/70 text-slate-900'
                  }`}
                >
                  <div className="flex-1 min-w-0">
                    <div className="text-xs font-bold truncate">
                      {med.itemName}
                    </div>
                    {med.genericName && (
                      <div className="text-[11px] text-slate-500 truncate">
                        Generic: {med.genericName}
                      </div>
                    )}
                    <div className="flex items-center gap-2 text-[10px] text-slate-400 font-mono mt-0.5">
                      <span>Code: {med.itemCode}</span>
                      {med.mrp != null && <span>MRP: ₹{Number(med.mrp).toFixed(2)}</span>}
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
