'use client';

import React, { useState, useEffect, useRef, useMemo } from 'react';
import { useRouter } from 'next/navigation';
import { Search, X, ChevronRight, Compass } from 'lucide-react';
import { APP_MODULES, hasModulePermission } from '@/lib/permissions';
import { authService } from '@/lib/services/auth.service';

interface ModuleSearchItem {
    id: string;
    name: string;
    category: string;
    route: string;
    badge?: string;
    description: string;
    keywords?: string;
}

const EXTRA_QUICK_MODULES: ModuleSearchItem[] = [
    {
        id: 'dashboard_cards',
        name: 'Main Dashboard',
        category: 'Overview',
        route: '/dashboard',
        badge: 'Home',
        description: 'Hospital overview, quick actions & live counters',
        keywords: 'home dashboard main overview',
    },
    {
        id: 'ip_admission_new',
        name: 'IP Admission (New)',
        category: 'Inpatient (IP)',
        route: '/ip/admissions/new',
        badge: 'Admit Patient',
        description: 'Admit new inpatient & allocate ward/bed',
        keywords: 'ip admission admit bed ward',
    },
    {
        id: 'patient_register_new',
        name: 'Patient Register (New UHID)',
        category: 'Patient Records',
        route: '/patients/new',
        badge: 'UHID Intake',
        description: 'Register a new patient & generate UHID',
        keywords: 'patient register new uhid intake',
    },
];

interface ModuleGlobalSearchProps {
    dark?: boolean;
    className?: string;
}

export default function ModuleGlobalSearch({ dark = false, className = '' }: ModuleGlobalSearchProps) {
    const router = useRouter();
    const [query, setQuery] = useState('');
    const [isOpen, setIsOpen] = useState(false);
    const [selectedIndex, setSelectedIndex] = useState(0);
    const [currentUser, setCurrentUser] = useState<any>(null);

    const containerRef = useRef<HTMLDivElement>(null);
    const inputRef = useRef<HTMLInputElement>(null);

    useEffect(() => {
        setCurrentUser(authService.getCurrentUser());
    }, []);

    // Global keyboard shortcuts (/ and Ctrl+K / Cmd+K)
    useEffect(() => {
        function handleGlobalKeyDown(e: KeyboardEvent) {
            const tag = (e.target as HTMLElement)?.tagName;
            if ((e.key === '/' && tag !== 'INPUT' && tag !== 'TEXTAREA' && tag !== 'SELECT') ||
                ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k')) {
                e.preventDefault();
                inputRef.current?.focus();
                setIsOpen(true);
            }
        }
        window.addEventListener('keydown', handleGlobalKeyDown);
        return () => window.removeEventListener('keydown', handleGlobalKeyDown);
    }, []);

    // Click outside to close
    useEffect(() => {
        function handleClickOutside(e: MouseEvent) {
            if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
                setIsOpen(false);
            }
        }
        document.addEventListener('mousedown', handleClickOutside);
        return () => document.removeEventListener('mousedown', handleClickOutside);
    }, []);

    const accessibleModules = useMemo(() => {
        const isAdmin = !currentUser || currentUser.role === 'ADMIN' || currentUser.privilege === 'ADMIN';
        const seenRoutes = new Set<string>();
        const list: ModuleSearchItem[] = [];

        const canView = (modId: string) => {
            if (isAdmin) return true;
            if (modId === 'ip_admission_new') return hasModulePermission(currentUser, 'ip_management', 'create');
            if (modId === 'patient_register_new') return hasModulePermission(currentUser, 'patient_master', 'create');
            return hasModulePermission(currentUser, modId, 'view');
        };

        for (const item of [...EXTRA_QUICK_MODULES, ...APP_MODULES]) {
            if (!canView(item.id)) continue;
            if (seenRoutes.has(item.route)) continue;
            seenRoutes.add(item.route);
            list.push(item);
        }
        return list;
    }, [currentUser]);

    const filteredModules = useMemo(() => {
        const q = query.trim().toLowerCase();
        if (!q) return accessibleModules.slice(0, 8);
        return accessibleModules.filter(m =>
            m.name.toLowerCase().includes(q) ||
            m.category.toLowerCase().includes(q) ||
            (m.badge && m.badge.toLowerCase().includes(q)) ||
            m.route.toLowerCase().includes(q) ||
            m.description.toLowerCase().includes(q) ||
            (m.keywords && m.keywords.toLowerCase().includes(q))
        );
    }, [accessibleModules, query]);

    useEffect(() => {
        setSelectedIndex(0);
    }, [query, isOpen]);

    const handleSelect = (item: ModuleSearchItem) => {
        setIsOpen(false);
        setQuery('');
        router.push(item.route);
    };

    const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
        if (!isOpen && (e.key === 'ArrowDown' || e.key === 'Enter')) {
            setIsOpen(true);
            return;
        }
        if (e.key === 'ArrowDown') {
            e.preventDefault();
            setSelectedIndex(prev => (filteredModules.length > 0 ? (prev + 1) % filteredModules.length : 0));
        } else if (e.key === 'ArrowUp') {
            e.preventDefault();
            setSelectedIndex(prev => (filteredModules.length > 0 ? (prev - 1 + filteredModules.length) % filteredModules.length : 0));
        } else if (e.key === 'Enter') {
            e.preventDefault();
            if (filteredModules[selectedIndex]) {
                handleSelect(filteredModules[selectedIndex]);
            }
        } else if (e.key === 'Escape') {
            setIsOpen(false);
            inputRef.current?.blur();
        }
    };

    return (
        <div ref={containerRef} className={`relative w-full ${className}`}>
            <div className="relative flex items-center">
                <Search
                    size={14}
                    className={`absolute left-3 pointer-events-none ${dark ? 'text-slate-400' : 'text-slate-500'}`}
                />
                <input
                    ref={inputRef}
                    type="text"
                    value={query}
                    onFocus={() => setIsOpen(true)}
                    onChange={(e) => {
                        setQuery(e.target.value);
                        setIsOpen(true);
                    }}
                    onKeyDown={handleKeyDown}
                    placeholder="Search module: OP, IP, Billing, Labs... (/ or Ctrl+K)"
                    className={`w-full pl-8 pr-14 py-1.5 text-xs rounded border transition-colors focus:outline-none ${
                        dark
                            ? 'bg-slate-800/90 border-slate-700 text-slate-100 placeholder-slate-400 focus:border-teal-500 focus:bg-slate-800'
                            : 'bg-white border-slate-300 text-slate-800 placeholder-slate-400 focus:border-teal-600'
                    }`}
                />
                <div className="absolute right-2 flex items-center gap-1">
                    {query ? (
                        <button
                            type="button"
                            onClick={() => {
                                setQuery('');
                                inputRef.current?.focus();
                            }}
                            className="p-0.5 text-slate-400 hover:text-slate-200 cursor-pointer"
                            title="Clear search"
                        >
                            <X size={13} />
                        </button>
                    ) : (
                        <kbd className={`px-1.5 py-0.5 text-[10px] font-mono rounded border ${
                            dark
                                ? 'bg-slate-700/80 border-slate-600 text-slate-300'
                                : 'bg-slate-100 border-slate-300 text-slate-500'
                        }`}>
                            /
                        </kbd>
                    )}
                </div>
            </div>

            {isOpen && (
                <div className="absolute left-0 right-0 mt-1.5 bg-white border border-slate-300 rounded-lg shadow-2xl z-[120] overflow-hidden max-h-[380px] flex flex-col">
            
                    <div className="overflow-y-auto divide-y divide-slate-100">
                        {filteredModules.length === 0 ? (
                            <div className="px-4 py-6 text-center text-xs text-slate-500">
                                No matching module found for &ldquo;{query}&rdquo;
                            </div>
                        ) : (
                            filteredModules.map((mod, idx) => {
                                const isActive = idx === selectedIndex;
                                return (
                                    <button
                                        key={`${mod.id}-${mod.route}`}
                                        type="button"
                                        onMouseEnter={() => setSelectedIndex(idx)}
                                        onClick={() => handleSelect(mod)}
                                        className={`w-full px-3 py-2 text-left flex items-center justify-between gap-2 transition-colors cursor-pointer ${
                                            isActive ? 'bg-teal-50/90' : 'hover:bg-slate-50'
                                        }`}
                                    >
                                        <div className="min-w-0 flex-1">
                                            <div className="flex items-center gap-2">
                                                <span className={`text-xs font-bold truncate ${isActive ? 'text-teal-900' : 'text-slate-900'}`}>
                                                    {mod.name}
                                                </span>
                                                <span className="px-1.5 py-0.2 rounded text-[9.5px] font-bold bg-slate-100 text-slate-600 border border-slate-200 shrink-0">
                                                    {mod.category}
                                                </span>
                                            </div>
                                            <p className="text-[10.5px] text-slate-500 truncate mt-0.5">
                                                {mod.description}
                                            </p>
                                        </div>
                                        <ChevronRight size={14} className={isActive ? 'text-teal-700 shrink-0' : 'text-slate-300 shrink-0'} />
                                    </button>
                                );
                            })
                        )}
                    </div>
                </div>
            )}
        </div>
    );
}
