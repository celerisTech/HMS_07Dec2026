'use client';

import React, { useState, useEffect } from 'react';
import {
    X,
    Plus,
    Layers,
    ChevronDown,
    Trash2,
    Settings2,
    Check
} from 'lucide-react';
import { toast } from 'sonner';
import { CustomRole, RoleOptionGroup } from '@/lib/permissions';

interface AddRoleModalProps {
    isOpen: boolean;
    onClose: () => void;
    categories?: string[];
    customRoles?: CustomRole[];
    onRoleCreated: (newRole: CustomRole, allGroups: RoleOptionGroup[]) => void;
    onRoleDeleted?: (deletedValue: string, allGroups: RoleOptionGroup[]) => void;
}

export default function AddRoleModal({
    isOpen,
    onClose,
    categories = [],
    customRoles = [],
    onRoleCreated,
    onRoleDeleted,
}: AddRoleModalProps) {
    const [selectedCategory, setSelectedCategory] = useState<string>('');
    const [isCreatingNewCategory, setIsCreatingNewCategory] = useState(false);
    const [newCategoryName, setNewCategoryName] = useState('');
    const [roleLabel, setRoleLabel] = useState('');
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [showAdvanced, setShowAdvanced] = useState(false);
    const [customCode, setCustomCode] = useState('');
    const [baseRole, setBaseRole] = useState<'EMPLOYEE' | 'DOCTOR' | 'CASHIER' | 'ADMIN'>('EMPLOYEE');

    // Default categories if none provided
    const defaultCategories = [
        'Core Staff & Clinical',
        'Financial & Billing',
        'Diagnostics & Labs',
        'Operations & Hospital Support',
    ];

    const allCategories = Array.from(new Set([...defaultCategories, ...categories]));

    // Initialize selected category
    useEffect(() => {
        if (!selectedCategory && allCategories.length > 0) {
            setSelectedCategory(allCategories[0]);
        }
    }, [allCategories, selectedCategory]);

    // Handle Escape key
    useEffect(() => {
        if (!isOpen) return;
        const handleKeyDown = (e: KeyboardEvent) => {
            if (e.key === 'Escape') onClose();
        };
        window.addEventListener('keydown', handleKeyDown);
        return () => window.removeEventListener('keydown', handleKeyDown);
    }, [isOpen, onClose]);

    if (!isOpen) return null;

    const handleCategorySelectChange = (val: string) => {
        if (val === '__NEW__') {
            setIsCreatingNewCategory(true);
            setNewCategoryName('');
        } else {
            setIsCreatingNewCategory(false);
            setSelectedCategory(val);
        }
    };

    const handleCreateRole = async (e: React.FormEvent) => {
        e.preventDefault();

        const category = isCreatingNewCategory
            ? newCategoryName.trim()
            : selectedCategory.trim();

        if (!category) {
            toast.error(isCreatingNewCategory ? 'Please enter a category name' : 'Please select a category');
            return;
        }

        if (!roleLabel.trim()) {
            toast.error('Please enter the subcategory / role name');
            return;
        }

        // Auto determine base role if not set manually
        let inferredBaseRole = baseRole;
        const lowerLabel = roleLabel.toLowerCase();
        if (!showAdvanced) {
            if (lowerLabel.includes('doctor') || lowerLabel.includes('physician') || lowerLabel.includes('surgeon')) {
                inferredBaseRole = 'DOCTOR';
            } else if (lowerLabel.includes('cashier') || lowerLabel.includes('billing') || lowerLabel.includes('accountant')) {
                inferredBaseRole = 'CASHIER';
            } else if (lowerLabel.includes('admin') || lowerLabel.includes('director')) {
                inferredBaseRole = 'ADMIN';
            } else {
                inferredBaseRole = 'EMPLOYEE';
            }
        }

        setIsSubmitting(true);
        try {
            const res = await fetch('/api/roles', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    category,
                    label: roleLabel.trim(),
                    value: customCode.trim() || undefined,
                    baseRole: inferredBaseRole,
                }),
            });

            const data = await res.json();

            if (!res.ok) {
                toast.error(data.error || 'Failed to create role');
                return;
            }

            toast.success(`Role "${data.role.label}" added under "${data.role.category}"!`);

            // Reset
            setRoleLabel('');
            setCustomCode('');
            setNewCategoryName('');
            setIsCreatingNewCategory(false);
            setShowAdvanced(false);

            onRoleCreated(data.role, data.roleGroups);
            onClose();
        } catch (err: any) {
            toast.error(err?.message || 'Failed to add role');
        } finally {
            setIsSubmitting(false);
        }
    };

    return (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center z-[120] p-4 animate-in fade-in duration-150">
            <div
                className="bg-white rounded-none w-full max-w-md shadow-2xl border border-slate-200 overflow-hidden relative flex flex-col animate-in zoom-in-95 duration-150"
                onClick={(e) => e.stopPropagation()}
            >
                {/* Modal Header */}
                <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between bg-gradient-to-r from-blue-50/80 via-white to-white">
                    <div className="flex items-center gap-2.5">
                        <div className="w-9 h-9 rounded-none bg-blue-600 text-white flex items-center justify-center shadow-sm">
                            <Layers className="w-4 h-4" />
                        </div>
                        <div>
                            <h2 className="text-sm font-bold text-slate-900">Add New Role</h2>
                            <p className="text-[11px] text-slate-500 font-medium">Select category and add role name</p>
                        </div>
                    </div>
                    <button
                        type="button"
                        onClick={onClose}
                        className="w-7 h-7 rounded-none text-slate-400 hover:text-slate-600 hover:bg-slate-100 flex items-center justify-center transition-colors"
                        title="Close (Esc)"
                    >
                        <X className="w-4 h-4" />
                    </button>
                </div>

                {/* Form */}
                <form onSubmit={handleCreateRole} className="p-5 space-y-4">
                    {/* 1. Category */}
                    <div>
                        <div className="flex items-center justify-between mb-1.5">
                            <label className="block text-[11px] font-bold text-slate-700 uppercase tracking-wider">
                                1. Category <span className="text-rose-500">*</span>
                            </label>
                            {isCreatingNewCategory ? (
                                <button
                                    type="button"
                                    onClick={() => setIsCreatingNewCategory(false)}
                                    className="text-[11px] font-semibold text-blue-600 hover:underline"
                                >
                                    Select Existing Category
                                </button>
                            ) : (
                                <button
                                    type="button"
                                    onClick={() => {
                                        setIsCreatingNewCategory(true);
                                        setNewCategoryName('');
                                    }}
                                    className="inline-flex items-center gap-0.5 text-[11px] font-semibold text-blue-600 hover:underline"
                                >
                                    <Plus className="w-3 h-3" />
                                    <span>New Category</span>
                                </button>
                            )}
                        </div>

                        {!isCreatingNewCategory ? (
                            <select
                                value={selectedCategory}
                                onChange={(e) => handleCategorySelectChange(e.target.value)}
                                className="w-full px-3 py-2 bg-white border border-slate-300 rounded-none text-xs font-semibold text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500 shadow-2xs"
                            >
                                {allCategories.map((cat) => (
                                    <option key={cat} value={cat}>
                                        {cat}
                                    </option>
                                ))}
                                <option value="__NEW__" className="text-blue-600 font-bold">
                                    + Create New Category...
                                </option>
                            </select>
                        ) : (
                            <div className="relative">
                                <input
                                    type="text"
                                    value={newCategoryName}
                                    onChange={(e) => setNewCategoryName(e.target.value)}
                                    placeholder="Type new category (e.g. Pharmacy, Ambulance, Support)"
                                    className="w-full px-3 py-2 bg-white border border-blue-400 rounded-none text-xs font-semibold text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500 shadow-2xs placeholder:text-slate-400"
                                    autoFocus
                                    required
                                />
                            </div>
                        )}
                    </div>

                    {/* 2. Subcategory / Role Name (athuku kela) */}
                    <div>
                        <label className="block text-[11px] font-bold text-slate-700 uppercase tracking-wider mb-1.5">
                            2. Subcategory Role Name <span className="text-rose-500">*</span>
                        </label>
                        <input
                            type="text"
                            value={roleLabel}
                            onChange={(e) => setRoleLabel(e.target.value)}
                            placeholder="e.g. Pediatric Nurse, ICU Doctor, Phlebotomist"
                            className="w-full px-3 py-2 bg-white border border-slate-300 rounded-none text-xs font-semibold text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500 shadow-2xs placeholder:text-slate-400"
                            required
                            autoFocus={!isCreatingNewCategory}
                        />
                    </div>

                    {/* Optional: Advanced settings toggle */}
                    <div className="pt-1">
                        <button
                            type="button"
                            onClick={() => setShowAdvanced(!showAdvanced)}
                            className="inline-flex items-center gap-1 text-[11px] font-medium text-slate-500 hover:text-slate-800"
                        >
                            <Settings2 className="w-3.5 h-3.5" />
                            <span>{showAdvanced ? 'Hide Advanced Options' : 'Advanced Options (Optional)'}</span>
                            <ChevronDown className={`w-3 h-3 transition-transform ${showAdvanced ? 'rotate-180' : ''}`} />
                        </button>

                        {showAdvanced && (
                            <div className="mt-2.5 p-3 bg-slate-50 border border-slate-200 rounded-none space-y-2.5 animate-in fade-in duration-150">
                                <div>
                                    <label className="block text-[10px] font-bold text-slate-600 uppercase tracking-wider mb-1">
                                        Base Access Level
                                    </label>
                                    <select
                                        value={baseRole}
                                        onChange={(e) => setBaseRole(e.target.value as any)}
                                        className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded-none text-xs font-medium text-slate-800"
                                    >
                                        <option value="EMPLOYEE">EMPLOYEE (Standard Staff)</option>
                                        <option value="DOCTOR">DOCTOR (Clinical / OP / IP)</option>
                                        <option value="CASHIER">CASHIER (Billing & Receipts)</option>
                                        <option value="ADMIN">ADMIN (Full Master Access)</option>
                                    </select>
                                </div>
                                <div>
                                    <label className="block text-[10px] font-bold text-slate-600 uppercase tracking-wider mb-1">
                                        Custom Code (System ID)
                                    </label>
                                    <input
                                        type="text"
                                        value={customCode}
                                        onChange={(e) => setCustomCode(e.target.value.toUpperCase().replace(/[^A-Z0-9_]/g, '_'))}
                                        placeholder="Auto-generated if left blank"
                                        className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded-none text-xs font-mono font-medium text-slate-800"
                                    />
                                </div>
                            </div>
                        )}
                    </div>

                    {/* Footer Actions */}
                    <div className="pt-3 border-t border-slate-100 flex items-center justify-end gap-2">
                        <button
                            type="button"
                            onClick={onClose}
                            className="px-3.5 py-1.5 text-xs font-semibold text-slate-600 hover:text-slate-800 hover:bg-slate-100 rounded-none transition-colors cursor-pointer"
                        >
                            Cancel
                        </button>
                        <button
                            type="submit"
                            disabled={isSubmitting}
                            className="px-4 py-1.5 bg-blue-600 hover:bg-blue-700 active:bg-blue-800 text-white text-xs font-bold rounded-none transition-all shadow-xs flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                        >
                            {isSubmitting ? (
                                <div className="w-3.5 h-3.5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                            ) : (
                                <Plus className="w-3.5 h-3.5" />
                            )}
                            <span>Add Role</span>
                        </button>
                    </div>
                </form>
            </div>
        </div>
    );
}
