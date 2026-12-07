'use client';

import React, { useState, useEffect, useRef } from 'react';
import { Search, X, Check, BookOpen, AlertCircle, Loader2 } from 'lucide-react';

export interface ICD10Item {
  id: string;
  code: string;
  description: string;
  category: string;
  isCommon?: boolean;
}

interface ICD10SearchProps {
  onSelect: (item: ICD10Item) => void;
  placeholder?: string;
  className?: string;
}

const CATEGORIES = [
  'All',
  'Cardiovascular',
  'Endocrine / Metabolic',
  'Respiratory',
  'Infectious Diseases',
  'Gastrointestinal',
  'Trauma / Surgery',
  'Symptoms & Signs'
];

export default function ICD10Search({
  onSelect,
  placeholder = 'Search ICD-10 code (e.g. I10, E11, Dengue, Appendicitis)...',
  className = ''
}: ICD10SearchProps) {
  const [query, setQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('All');
  const [results, setResults] = useState<ICD10Item[]>([]);
  const [loading, setLoading] = useState(false);
  const [isOpen, setIsOpen] = useState(false);
  const [highlightIndex, setHighlightIndex] = useState(-1);
  const containerRef = useRef<HTMLDivElement>(null);

  // Close dropdown on outside click
  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // Fetch ICD-10 codes with debounce
  useEffect(() => {
    if (!query.trim() && selectedCategory === 'All' && !isOpen) {
      setResults([]);
      return;
    }

    const timer = setTimeout(async () => {
      setLoading(true);
      try {
        const catParam = selectedCategory !== 'All' ? `&category=${encodeURIComponent(selectedCategory)}` : '';
        const res = await fetch(`/api/clinical/icd10?q=${encodeURIComponent(query.trim())}${catParam}&limit=25`);
        if (res.ok) {
          const data = await res.json();
          if (data.success) {
            setResults(data.data || []);
            setHighlightIndex(-1);
          }
        }
      } catch (err) {
        console.error('ICD10 search error:', err);
      } finally {
        setLoading(false);
      }
    }, 200);

    return () => clearTimeout(timer);
  }, [query, selectedCategory, isOpen]);

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (!isOpen || results.length === 0) return;

    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setHighlightIndex(prev => (prev < results.length - 1 ? prev + 1 : 0));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setHighlightIndex(prev => (prev > 0 ? prev - 1 : results.length - 1));
    } else if (e.key === 'Enter') {
      e.preventDefault();
      if (highlightIndex >= 0 && highlightIndex < results.length) {
        handleSelectItem(results[highlightIndex]);
      }
    } else if (e.key === 'Escape') {
      setIsOpen(false);
    }
  };

  const handleSelectItem = (item: ICD10Item) => {
    onSelect(item);
    setQuery('');
    setIsOpen(false);
  };

  return (
    <div ref={containerRef} className={`relative ${className}`}>
      {/* Search Input Bar */}
      <div className="relative flex items-center">
        <div className="absolute left-3 text-slate-400 pointer-events-none">
          {loading ? (
            <Loader2 size={16} className="animate-spin text-blue-600" />
          ) : (
            <Search size={16} />
          )}
        </div>
        <input
          type="text"
          value={query}
          onChange={e => {
            setQuery(e.target.value);
            setIsOpen(true);
          }}
          onFocus={() => setIsOpen(true)}
          onKeyDown={handleKeyDown}
          placeholder={placeholder}
          className="w-full pl-9 pr-8 py-2 bg-white border border-slate-300 rounded-none text-xs font-medium text-slate-800 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-600 shadow-2xs"
        />
        {query && (
          <button
            type="button"
            onClick={() => {
              setQuery('');
              setIsOpen(false);
            }}
            className="absolute right-2.5 text-slate-400 hover:text-slate-600 p-0.5"
          >
            <X size={14} />
          </button>
        )}
      </div>

      {/* Dropdown Menu */}
      {isOpen && (
        <div className="absolute top-full left-0 right-0 mt-1 bg-white border border-slate-300 rounded-none shadow-xl z-50 max-h-80 overflow-y-auto">
          {/* Category Chips Bar */}
          <div className="px-3 py-2 bg-slate-50 border-b border-slate-200 flex items-center gap-1.5 overflow-x-auto no-scrollbar">
            <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider shrink-0 flex items-center gap-1 mr-1">
              <BookOpen size={11} /> Filter:
            </span>
            {CATEGORIES.map(cat => (
              <button
                key={cat}
                type="button"
                onClick={() => setSelectedCategory(cat)}
                className={`text-[11px] px-2 py-0.5 whitespace-nowrap rounded-none font-semibold transition ${
                  selectedCategory === cat
                    ? 'bg-blue-600 text-white'
                    : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-100'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>

          {/* List of matched ICD-10 items */}
          {results.length > 0 ? (
            <div className="py-1 divide-y divide-slate-100">
              {results.map((item, idx) => {
                const isHighlighted = idx === highlightIndex;
                return (
                  <div
                    key={item.id || item.code}
                    onClick={() => handleSelectItem(item)}
                    onMouseEnter={() => setHighlightIndex(idx)}
                    className={`px-3 py-2 text-left cursor-pointer transition flex items-start justify-between gap-3 ${
                      isHighlighted ? 'bg-blue-50/80 text-blue-900' : 'hover:bg-slate-50 text-slate-800'
                    }`}
                  >
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="inline-block px-1.5 py-0.5 bg-blue-100 text-blue-800 font-mono font-bold text-[11px] rounded-none border border-blue-200">
                          {item.code}
                        </span>
                        <span className="text-xs font-semibold text-slate-900 truncate">
                          {item.description}
                        </span>
                      </div>
                      <span className="text-[10px] text-slate-400 font-medium ml-1">
                        {item.category}
                      </span>
                    </div>
                    <span className="text-[11px] text-blue-600 font-bold shrink-0 self-center">
                      + Insert
                    </span>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="p-4 text-center text-xs text-slate-500">
              {loading ? (
                <div className="flex items-center justify-center gap-2">
                  <Loader2 size={14} className="animate-spin text-blue-600" />
                  <span>Searching WHO ICD-10 index...</span>
                </div>
              ) : (
                <div className="flex items-center justify-center gap-2 text-slate-400">
                  <AlertCircle size={14} />
                  <span>No ICD-10 codes found. Try typing diagnosis or code.</span>
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
