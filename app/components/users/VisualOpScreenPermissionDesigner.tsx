'use client';

import React, { useState } from 'react';
import {
    Eye, UserCheck, HeartPulse, Edit, Printer, FileText,
    Trash2, Pencil, Check, X, Shield, ArrowUpDown, MoreHorizontal,
    Search, RefreshCw, Calendar, Sparkles, Bed, CreditCard,
    Stethoscope, Plus, UserPlus, Lock, CheckSquare, Square,
    ChevronDown, IndianRupee, Clock, ArrowLeft, Building2, User
} from 'lucide-react';
import { PermissionMatrix, DEFAULT_ROLE_PERMISSIONS, APP_MODULES } from '@/lib/permissions';
import { toast } from 'sonner';

interface VisualOpScreenPermissionDesignerProps {
    roleMatrixForm: PermissionMatrix;
    selectedRole: string;
    onTogglePermission: (moduleId: string, action: 'view' | 'create' | 'edit' | 'delete') => void;
    onSetPermission: (moduleId: string, action: 'view' | 'create' | 'edit' | 'delete', value: boolean) => void;
    onBulkSet: (updates: Array<{ moduleId: string; action: 'view' | 'create' | 'edit' | 'delete'; value: boolean }>) => void;
}

export default function VisualOpScreenPermissionDesigner({
    roleMatrixForm,
    selectedRole,
    onTogglePermission,
    onSetPermission,
    onBulkSet,
}: VisualOpScreenPermissionDesignerProps) {
    const [activeScreenTab, setActiveScreenTab] = useState<string>('op_visits');
    const [ipSubTab, setIpSubTab] = useState<'admissions' | 'billing'>('admissions');

    // 1-Click Auto Setup
    const handleQuickPreset = () => {
        const alias = selectedRole === 'RECEPTIONIST' ? 'FRONT_DESK' : (selectedRole === 'FRONT_DESK' ? 'RECEPTIONIST' : selectedRole);
        const preset = DEFAULT_ROLE_PERMISSIONS[selectedRole] || DEFAULT_ROLE_PERMISSIONS[alias];

        if (!preset) {
            toast.error(`No default preset found for ${selectedRole}`);
            return;
        }

        const updates: Array<{ moduleId: string; action: 'view' | 'create' | 'edit' | 'delete'; value: boolean }> = [];
        APP_MODULES.forEach(m => {
            const p = preset[m.id] || { view: false, create: false, edit: false, delete: false };
            updates.push({ moduleId: m.id, action: 'view', value: Boolean(p.view) });
            updates.push({ moduleId: m.id, action: 'create', value: Boolean(p.create) });
            updates.push({ moduleId: m.id, action: 'edit', value: Boolean(p.edit) });
            updates.push({ moduleId: m.id, action: 'delete', value: Boolean(p.delete) });
        });

        onBulkSet(updates);
        toast.success(`Applied standard permissions for ${selectedRole}`);
    };

    // Permission getters
    const isAllowed = (moduleId: string, action: 'view' | 'create' | 'edit' | 'delete') =>
        Boolean(roleMatrixForm[moduleId]?.[action]);

    // Non-tech tick badge
    const PermTick = ({
        moduleId,
        action,
        label,
        size = 'md',
        className = ''
    }: {
        moduleId: string;
        action: 'view' | 'create' | 'edit' | 'delete';
        label?: string;
        size?: 'sm' | 'md';
        className?: string;
    }) => {
        const allowed = isAllowed(moduleId, action);
        return (
            <span
                onClick={(e) => {
                    e.stopPropagation();
                    onTogglePermission(moduleId, action);
                }}
                title={`Click to ${allowed ? 'disable' : 'enable'} for ${selectedRole}`}
                className={`inline-flex items-center gap-1 cursor-pointer select-none font-bold rounded transition-all ${size === 'sm' ? 'px-1.5 py-0.5 text-[10px]' : 'px-2 py-1 text-xs'
                    } ${allowed
                        ? 'bg-emerald-600 text-white shadow-2xs hover:bg-emerald-700'
                        : 'bg-rose-100 text-rose-700 hover:bg-rose-200 border border-rose-300'
                    } ${className}`}
            >
                <input
                    type="checkbox"
                    checked={allowed}
                    onChange={() => onTogglePermission(moduleId, action)}
                    className="cursor-pointer accent-white w-3 h-3 rounded"
                    onClick={(e) => e.stopPropagation()}
                />
                {label && <span>{label}</span>}
                {!label && <span>{allowed ? 'ON' : 'OFF'}</span>}
            </span>
        );
    };

    return (
        <div className="flex-1 min-h-0 flex flex-col space-y-2 overflow-y-auto p-3 bg-slate-100 select-none font-sans">
            {/* Top Clean Screen Selector Strip */}
            <div className="bg-white border border-slate-300 rounded-lg p-2 shadow-2xs flex flex-wrap items-center justify-between gap-2 shrink-0">
                <div className="flex items-center gap-1.5 overflow-x-auto max-w-full">
                    <span className="text-[11px] font-extrabold text-slate-500 uppercase tracking-wider mr-1 shrink-0">
                        Screen:
                    </span>
                    {[
                        { id: 'op_visits', label: 'Manage OP (Visits & Queue)', icon: '🏥' },
                        { id: 'op_register', label: 'OP Registration Desk', icon: '📝' },
                        { id: 'ip_admissions', label: 'Inpatient (IP) Admissions & Beds', icon: '🛏️' },
                        { id: 'investigation_billing', label: 'Investigation & Treatment Billing', icon: '🔬' },
                        { id: 'cashier_counter', label: 'Cashier Counter', icon: '💳' },
                        { id: 'doctor_consultation', label: 'Doctor Case Sheet', icon: '🩺' },
                    ].map(tab => (
                        <button
                            key={tab.id}
                            type="button"
                            onClick={() => setActiveScreenTab(tab.id)}
                            className={`px-3 py-1.5 rounded text-xs font-bold transition-all cursor-pointer shrink-0 flex items-center gap-1.5 border ${activeScreenTab === tab.id
                                ? 'bg-teal-700 text-white border-teal-800 shadow-xs'
                                : 'bg-slate-50 hover:bg-slate-100 text-slate-700 border-slate-200'
                                }`}
                        >
                            <span>{tab.icon}</span>
                            <span>{tab.label}</span>
                        </button>
                    ))}
                </div>

                {/* Quick Auto Setup Button */}
                <button
                    type="button"
                    onClick={handleQuickPreset}
                    className="px-3 py-1.5 bg-amber-50 hover:bg-amber-100 text-amber-900 border border-amber-300 rounded text-xs font-bold transition shadow-2xs cursor-pointer flex items-center gap-1.5 shrink-0"
                    title="Automatically apply recommended permissions for this role"
                >
                    <Sparkles size={13} className="text-amber-600" />
                    <span>Auto-Preset for {selectedRole}</span>
                </button>
            </div>

            {/* SCREEN CANVAS: Real Visual Screen Representation */}
            <div className="flex-1 min-h-0 bg-white border border-slate-300 rounded-lg shadow-sm overflow-hidden flex flex-col">

                {/* ========================================================================= */}
                {/* 1. MANAGE OP (VISITS & LIVE QUEUE)                                        */}
                {/* ========================================================================= */}
                {activeScreenTab === 'op_visits' && (
                    <div className="flex-1 flex flex-col overflow-hidden">
                        {/* Sub-nav strip */}
                        <div className="bg-[#f1f5f9] border-b border-slate-300 px-4 pt-1.5 flex items-center justify-between text-xs shrink-0">
                            <div className="flex items-center gap-2">
                                <div
                                    onClick={() => onTogglePermission('op_management', 'view')}
                                    className={`px-3 py-1 font-bold rounded-t border-t-2 border-x cursor-pointer flex items-center gap-2 transition ${isAllowed('op_management', 'view')
                                        ? 'bg-white text-[#ea580c] border-[#ea580c] shadow-2xs'
                                        : 'bg-slate-100 text-slate-400 border-transparent opacity-60'
                                        }`}
                                >
                                    <input
                                        type="checkbox"
                                        checked={isAllowed('op_management', 'view')}
                                        onChange={() => onTogglePermission('op_management', 'view')}
                                        className="w-3.5 h-3.5 rounded text-teal-600 accent-teal-600 cursor-pointer"
                                    />
                                    <span>OP Visits</span>
                                </div>

                                <div
                                    onClick={() => onTogglePermission('op_registration', 'view')}
                                    className={`px-3 py-1 font-bold rounded-t border-t-2 border-x cursor-pointer flex items-center gap-2 transition ${isAllowed('op_registration', 'view')
                                        ? 'bg-white text-[#ea580c] border-[#ea580c] shadow-2xs'
                                        : 'bg-slate-100 text-slate-400 border-transparent opacity-60'
                                        }`}
                                >
                                    <input
                                        type="checkbox"
                                        checked={isAllowed('op_registration', 'view')}
                                        onChange={() => onTogglePermission('op_registration', 'view')}
                                        className="w-3.5 h-3.5 rounded text-teal-600 accent-teal-600 cursor-pointer"
                                    />
                                    <span>OP Registration</span>
                                </div>
                            </div>
                            <span className="text-[11px] font-semibold text-slate-500">
                                Tick the buttons or menu items you want <strong>{selectedRole}</strong> to access
                            </span>
                        </div>

                        {/* Title */}
                        <div className="py-2 text-center bg-white border-b border-slate-100 shrink-0">
                            <h2 className="text-xs font-bold text-teal-700 tracking-wide uppercase">Manage OP</h2>
                        </div>

                        {/* Action Bar */}
                        <div className="p-2.5 bg-white border-b border-slate-200 flex flex-wrap items-center justify-between gap-2 text-xs shrink-0">
                            <div className="flex items-center gap-2 text-slate-600">
                                <span>Doctor: <strong className="text-slate-800">Show All ▾</strong></span>
                                <span>Date: <strong className="text-slate-800">Single Day ▾ ‹ Nov 25, 2026 ›</strong></span>
                            </div>

                            <div className="flex items-center gap-2 flex-wrap">
                                {/* New Checkin */}
                                <div
                                    onClick={() => onTogglePermission('op_management', 'create')}
                                    className={`flex items-center gap-1.5 px-3 py-1.5 rounded font-bold text-xs transition cursor-pointer border ${isAllowed('op_management', 'create')
                                        ? 'bg-[#ea580c] text-white border-orange-600 shadow-xs'
                                        : 'bg-slate-100 text-slate-400 border-slate-300 opacity-60'
                                        }`}
                                >
                                    <input
                                        type="checkbox"
                                        checked={isAllowed('op_management', 'create')}
                                        onChange={() => onTogglePermission('op_management', 'create')}
                                        className="w-3.5 h-3.5 rounded text-white accent-white cursor-pointer"
                                    />
                                    <span>New Checkin</span>
                                </div>

                                {/* Show Checkedout */}
                                <div
                                    onClick={() => onTogglePermission('op_management', 'view')}
                                    className={`flex items-center gap-1.5 px-3 py-1.5 rounded font-bold text-xs transition cursor-pointer border ${isAllowed('op_management', 'view')
                                        ? 'bg-[#581c87] text-white border-purple-800 shadow-xs'
                                        : 'bg-slate-100 text-slate-400 border-slate-300 opacity-60'
                                        }`}
                                >
                                    <input
                                        type="checkbox"
                                        checked={isAllowed('op_management', 'view')}
                                        onChange={() => onTogglePermission('op_management', 'view')}
                                        className="w-3.5 h-3.5 rounded text-white accent-white cursor-pointer"
                                    />
                                    <span>Show Checkedout</span>
                                </div>

                                {/* Show Not Paid */}
                                <div
                                    onClick={() => onTogglePermission('op_management', 'view')}
                                    className={`flex items-center gap-1.5 px-3 py-1.5 rounded font-bold text-xs transition cursor-pointer border ${isAllowed('op_management', 'view')
                                        ? 'bg-[#ca8a04] text-white border-amber-600 shadow-xs'
                                        : 'bg-slate-100 text-slate-400 border-slate-300 opacity-60'
                                        }`}
                                >
                                    <input
                                        type="checkbox"
                                        checked={isAllowed('op_management', 'view')}
                                        onChange={() => onTogglePermission('op_management', 'view')}
                                        className="w-3.5 h-3.5 rounded text-white accent-white cursor-pointer"
                                    />
                                    <span>Show Not Paid</span>
                                </div>

                                {/* Refresh */}
                                <div
                                    onClick={() => onTogglePermission('op_management', 'view')}
                                    className={`flex items-center gap-1.5 px-3 py-1.5 rounded font-bold text-xs transition cursor-pointer border ${isAllowed('op_management', 'view')
                                        ? 'bg-[#16a34a] text-white border-green-700 shadow-xs'
                                        : 'bg-slate-100 text-slate-400 border-slate-300 opacity-60'
                                        }`}
                                >
                                    <input
                                        type="checkbox"
                                        checked={isAllowed('op_management', 'view')}
                                        onChange={() => onTogglePermission('op_management', 'view')}
                                        className="w-3.5 h-3.5 rounded text-white accent-white cursor-pointer"
                                    />
                                    <span>Refresh</span>
                                </div>

                                {/* Print */}
                                <div
                                    onClick={() => onTogglePermission('op_management', 'view')}
                                    className={`flex items-center gap-1.5 px-3 py-1.5 rounded font-bold text-xs transition cursor-pointer border ${isAllowed('op_management', 'view')
                                        ? 'bg-[#475569] text-white border-slate-600 shadow-xs'
                                        : 'bg-slate-100 text-slate-400 border-slate-300 opacity-60'
                                        }`}
                                >
                                    <input
                                        type="checkbox"
                                        checked={isAllowed('op_management', 'view')}
                                        onChange={() => onTogglePermission('op_management', 'view')}
                                        className="w-3.5 h-3.5 rounded text-white accent-white cursor-pointer"
                                    />
                                    <span>Print ▾</span>
                                </div>
                            </div>
                        </div>

                        {/* Main Grid Area & Row Action Menu */}
                        <div className="flex-1 p-3 overflow-auto flex flex-col md:flex-row gap-4 bg-slate-50">
                            {/* Table */}
                            <div className="flex-1 overflow-auto bg-white border border-slate-200 rounded shadow-xs">
                                <table className="w-full text-left text-xs border-collapse">
                                    <thead className="bg-[#f8fafc] text-slate-700 border-b border-slate-300 font-bold text-[11px]">
                                        <tr>
                                            <th className="p-2 border-r">S.No</th>
                                            <th className="p-2 border-r">ID</th>
                                            <th className="p-2 border-r">Name</th>
                                            <th className="p-2 border-r">DOB/Age</th>
                                            <th className="p-2 border-r">Gender</th>
                                            <th className="p-2 border-r">Phone</th>
                                            <th className="p-2 border-r bg-amber-50/60">
                                                <div className="flex items-center justify-between gap-1">
                                                    <span>Dr</span>
                                                    <span
                                                        onClick={() => onTogglePermission('op_management', 'edit')}
                                                        className="cursor-pointer"
                                                        title="Tick to allow inline editing of Doctor"
                                                    >
                                                        <PermTick moduleId="op_management" action="edit" label="Inline Edit" size="sm" />
                                                    </span>
                                                </div>
                                            </th>
                                            <th className="p-2 border-r">Mode / Visit</th>
                                            <th className="p-2 border-r">Status</th>
                                            <th className="p-2 border-r">Check In</th>
                                            <th className="p-2 border-r">Session/Token</th>
                                            <th className="p-2 border-r">Bill Details</th>
                                            <th className="p-2 text-center">•••</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-slate-200 text-[11px]">
                                        <tr className="bg-white hover:bg-slate-50">
                                            <td className="p-2 border-r text-center">1</td>
                                            <td className="p-2 border-r font-mono text-[10px] text-slate-600 font-bold">PAT000056</td>
                                            <td className="p-2 border-r font-bold text-slate-900">Mr. Sindhu S</td>
                                            <td className="p-2 border-r">25/04/2004 / 22 y</td>
                                            <td className="p-2 border-r">F</td>
                                            <td className="p-2 border-r">4564555555</td>
                                            <td className="p-2 border-r bg-amber-50/20 font-medium flex items-center justify-between">
                                                <span>Dr. Nithish Kumar S</span>
                                                <span className={`p-1 rounded ${isAllowed('op_management', 'edit') ? 'text-amber-600 hover:bg-amber-100' : 'text-slate-300'}`}>
                                                    <Pencil size={11} />
                                                </span>
                                            </td>
                                            <td className="p-2 border-r">Appointment / NEW</td>
                                            <td className="p-2 border-r">
                                                <span className="px-1.5 py-0.5 rounded text-[10px] font-bold bg-emerald-100 text-emerald-800">
                                                    ● Completed
                                                </span>
                                            </td>
                                            <td className="p-2 border-r text-slate-500">25/11/2026</td>
                                            <td className="p-2 border-r text-center">
                                                <span className="px-2 py-0.5 rounded bg-emerald-600 text-white font-bold">1</span>
                                            </td>
                                            <td className="p-2 border-r">
                                                <div
                                                    onClick={() => onTogglePermission('investigation_billing', 'create')}
                                                    className={`px-2 py-1 rounded text-[10px] font-bold cursor-pointer border flex items-center justify-between ${isAllowed('investigation_billing', 'create')
                                                        ? 'bg-teal-700 text-white border-teal-800 shadow-2xs'
                                                        : 'bg-slate-100 text-slate-400 border-slate-200'
                                                        }`}
                                                >
                                                    <div className="flex items-center gap-1">
                                                        <FileText size={10} />
                                                        <span>Bill Tests (1)</span>
                                                    </div>
                                                    <input
                                                        type="checkbox"
                                                        checked={isAllowed('investigation_billing', 'create')}
                                                        onChange={() => onTogglePermission('investigation_billing', 'create')}
                                                        className="w-3 h-3 accent-white"
                                                    />
                                                </div>
                                            </td>
                                            <td className="p-2 text-center text-slate-700 font-bold">•••</td>
                                        </tr>
                                    </tbody>
                                </table>
                            </div>

                            {/* Floating Row Action Menu */}
                            <div className="w-full md:w-80 bg-white border-2 border-teal-500 rounded-lg shadow-lg p-3 shrink-0 flex flex-col justify-between">
                                <div>
                                    <div className="flex items-center justify-between pb-2 border-b border-slate-200 mb-2">
                                        <span className="font-extrabold text-xs text-slate-900 uppercase">
                                            Row Action Menu (•••)
                                        </span>
                                        <span className="text-[10px] font-bold text-teal-800 bg-teal-50 px-1.5 py-0.2 rounded border border-teal-200">
                                            {selectedRole}
                                        </span>
                                    </div>

                                    <div className="space-y-1 text-xs font-medium">
                                        {[
                                            { id: 'doctor_notes', action: 'view' as const, label: 'Doctor Consultation', icon: Eye, color: 'text-teal-600' },
                                            { id: 'patient_master', action: 'view' as const, label: 'Patient 360 View', icon: UserCheck, color: 'text-indigo-600' },
                                            { id: 'op_nurse_triage', action: 'create' as const, label: 'Nurse Triage • Vitals', icon: HeartPulse, color: 'text-teal-600' },
                                            { id: 'op_nurse_triage', action: 'edit' as const, label: 'Edit Vitals', icon: Edit, color: 'text-amber-600' },
                                            { id: 'doctor_notes', action: 'view' as const, label: 'Print Case Sheet', icon: Printer, color: 'text-red-700' },
                                            { id: 'op_management', action: 'view' as const, label: 'Print OP Bill', icon: Printer, color: 'text-teal-600' },
                                            { id: 'op_registration', action: 'view' as const, label: 'Print Token Slip', icon: Printer, color: 'text-slate-600' },
                                            { id: 'investigation_billing', action: 'view' as const, label: 'View Overall Bill', icon: FileText, color: 'text-purple-600' },
                                            { id: 'investigation_billing', action: 'create' as const, label: '🔬 Investigation Billing', icon: FileText, color: 'text-teal-600' },
                                            { id: 'op_management', action: 'delete' as const, label: 'Cancel Visit', icon: Trash2, color: 'text-rose-600' },
                                        ].map(item => {
                                            const allowed = isAllowed(item.id, item.action);
                                            const IconComp = item.icon;

                                            return (
                                                <div
                                                    key={`${item.id}-${item.action}-${item.label}`}
                                                    onClick={() => onTogglePermission(item.id, item.action)}
                                                    className={`px-2.5 py-1.5 rounded transition cursor-pointer flex items-center justify-between border ${allowed
                                                        ? 'bg-teal-50/70 border-teal-200 text-slate-800'
                                                        : 'bg-slate-50 border-slate-100 text-slate-400 opacity-50'
                                                        }`}
                                                >
                                                    <div className="flex items-center gap-2">
                                                        <IconComp size={13} className={allowed ? item.color : 'text-slate-400'} />
                                                        <span className={allowed ? 'font-semibold text-slate-900' : 'text-slate-400'}>
                                                            {item.label}
                                                        </span>
                                                    </div>
                                                    <input
                                                        type="checkbox"
                                                        checked={allowed}
                                                        onChange={() => onTogglePermission(item.id, item.action)}
                                                        className="w-3.5 h-3.5 rounded text-teal-600 accent-teal-600 cursor-pointer"
                                                    />
                                                </div>
                                            );
                                        })}
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>
                )}

                {/* ========================================================================= */}
                {/* 2. FULL REAL SCREEN: OP REGISTRATION DESK                                  */}
                {/* ========================================================================= */}
                {activeScreenTab === 'op_register' && (
                    <div className="flex-1 flex flex-col overflow-auto bg-[#f8fafc]">
                        {/* Subnav matching app */}
                        <div className="bg-[#f1f5f9] border-b border-slate-300 px-4 pt-1 flex items-center justify-between text-xs shrink-0">
                            <div className="flex items-center gap-1">
                                <span className="px-4 py-1.5 text-slate-500 font-medium">OP Visits</span>
                                <span className="px-4 py-1.5 border-t-2 border-[#ea580c] bg-white text-[#ea580c] border-x border-slate-300 font-semibold shadow-2xs flex items-center gap-2">
                                    <span>OP Registration</span>
                                    <PermTick moduleId="op_registration" action="view" label="View Screen" size="sm" />
                                </span>
                            </div>
                            <span className="text-[11px] font-semibold text-slate-500">
                                Tick the form fields & buttons below to configure <strong>{selectedRole}</strong> access
                            </span>
                        </div>

                        {/* Centered Heading matching screenshot */}
                        <div className="py-2.5 text-center shrink-0">
                            <h2 className="text-sm font-bold text-teal-700 tracking-wide">OP Registration</h2>
                            <p className="text-[11px] text-slate-500">Issue Token And Register Patient For Doctor Consultation</p>
                        </div>

                        {/* Real OP Registration Form Container */}
                        <div className="p-4 max-w-5xl mx-auto w-full">
                            <div className="bg-white border border-slate-300 rounded-lg p-5 shadow-2xs space-y-4">
                                {/* Row 1: Visit Date, Search Patient with Quick Register, Consulting Doctor */}
                                <div className="grid grid-cols-1 md:grid-cols-12 gap-3.5 items-end">
                                    {/* Visit Date */}
                                    <div className="md:col-span-3 space-y-1">
                                        <div className="flex items-center justify-between">
                                            <label className="text-xs font-bold text-slate-700">Visit Date *</label>
                                            <PermTick moduleId="op_registration" action="view" size="sm" />
                                        </div>
                                        <input
                                            type="text"
                                            readOnly
                                            value="25-11-2026"
                                            className="w-full bg-slate-50 border border-slate-300 rounded px-3 py-1.5 text-xs text-slate-800 font-medium"
                                        />
                                    </div>

                                    {/* Search Patient with + Quick Register */}
                                    <div className="md:col-span-5 space-y-1">
                                        <div className="flex items-center justify-between">
                                            <label className="text-xs font-bold text-slate-700">Search Patient *</label>
                                            <div className="flex items-center gap-1.5">
                                                <div
                                                    onClick={() => onTogglePermission('patient_master', 'create')}
                                                    className={`px-2 py-0.5 rounded text-[10px] font-bold cursor-pointer border flex items-center gap-1 transition ${isAllowed('patient_master', 'create')
                                                        ? 'bg-blue-50 text-blue-800 border-blue-300'
                                                        : 'bg-slate-100 text-slate-400 border-slate-200'
                                                        }`}
                                                >
                                                    <input
                                                        type="checkbox"
                                                        checked={isAllowed('patient_master', 'create')}
                                                        onChange={() => onTogglePermission('patient_master', 'create')}
                                                        className="w-3 h-3 accent-blue-600"
                                                    />
                                                    <span>+ Quick Register</span>
                                                </div>
                                                <PermTick moduleId="patient_master" action="view" size="sm" />
                                            </div>
                                        </div>
                                        <div className="relative">
                                            <input
                                                type="text"
                                                readOnly
                                                placeholder="Search by (Name/ID), Phone, Address..."
                                                className="w-full bg-white border border-slate-300 rounded px-3 py-1.5 text-xs text-slate-700 placeholder:text-slate-400"
                                            />
                                        </div>
                                    </div>

                                    {/* Consulting Doctor */}
                                    <div className="md:col-span-4 space-y-1">
                                        <div className="flex items-center justify-between">
                                            <label className="text-xs font-bold text-slate-700">Consulting Doctor *</label>
                                            <PermTick moduleId="op_registration" action="create" size="sm" />
                                        </div>
                                        <div className="flex items-center gap-2">
                                            <select
                                                disabled
                                                className="w-full bg-white border border-slate-300 rounded px-2.5 py-1.5 text-xs text-slate-800 font-medium"
                                            >
                                                <option>-- Select Doctor --</option>
                                            </select>
                                            <span className="bg-teal-50 text-teal-800 border border-teal-200 text-[10px] font-bold px-2 py-1 rounded shrink-0">
                                                4 Available
                                            </span>
                                        </div>
                                    </div>
                                </div>

                                {/* Row 2: Amount Summary */}
                                <div className="flex justify-end gap-6 text-xs py-1 border-t border-slate-100">
                                    <span className="font-bold text-slate-700">
                                        Amount Receivable: <strong className="text-slate-900">₹0.00</strong>
                                    </span>
                                    <div className="flex items-center gap-2">
                                        <span className="font-bold text-slate-700">Amount Received:</span>
                                        <input
                                            type="text"
                                            readOnly
                                            value="0.00"
                                            className="w-24 bg-slate-50 border border-slate-300 rounded px-2 py-1 text-right text-xs font-mono font-bold"
                                        />
                                    </div>
                                </div>

                                {/* Row 3: Payment Mode (Single / Multiple) */}
                                <div className="space-y-2 pt-2 border-t border-slate-100">
                                    <div className="flex items-center justify-between">
                                        <div className="flex items-center gap-4 text-xs font-semibold text-slate-700">
                                            <span>Payment Mode :</span>
                                            <label className="inline-flex items-center gap-1.5">
                                                <input type="radio" name="perm_pay_mode" disabled />
                                                <span>Single</span>
                                            </label>
                                            <label className="inline-flex items-center gap-1.5">
                                                <input type="radio" name="perm_pay_mode" checked readOnly />
                                                <span className="text-blue-700 font-bold">Multiple</span>
                                            </label>
                                        </div>
                                        <PermTick moduleId="cashier_counter" action="create" label="Payment Processing" size="sm" />
                                    </div>

                                    {/* Split Rows */}
                                    <div className="space-y-2 bg-slate-50 p-2.5 rounded border border-slate-200">
                                        <div className="grid grid-cols-1 md:grid-cols-12 gap-2 text-xs items-center">
                                            <span className="md:col-span-2 font-medium text-slate-700">Payment Type *:</span>
                                            <div className="md:col-span-4">
                                                <select disabled className="w-full bg-white border border-slate-300 rounded px-2 py-1 text-xs">
                                                    <option>Cash</option>
                                                </select>
                                            </div>
                                            <span className="md:col-span-2 text-right font-medium text-slate-700">Amount *:</span>
                                            <div className="md:col-span-4">
                                                <input type="text" readOnly value="0.00" className="w-full bg-white border border-slate-300 rounded px-2 py-1 text-xs" />
                                            </div>
                                        </div>

                                        <div className="grid grid-cols-1 md:grid-cols-12 gap-2 text-xs items-center">
                                            <span className="md:col-span-2 font-medium text-slate-700">Payment Type *:</span>
                                            <div className="md:col-span-4">
                                                <select disabled className="w-full bg-white border border-slate-300 rounded px-2 py-1 text-xs">
                                                    <option>UPI / QR</option>
                                                </select>
                                            </div>
                                            <span className="md:col-span-2 text-right font-medium text-slate-700">Amount *:</span>
                                            <div className="md:col-span-4">
                                                <input type="text" readOnly value="0.00" className="w-full bg-white border border-slate-300 rounded px-2 py-1 text-xs" />
                                            </div>
                                        </div>

                                        <div className="text-[11px] text-blue-700 font-bold cursor-pointer">
                                            + Add Another Payment Split
                                        </div>
                                    </div>
                                </div>

                                {/* Additional Note */}
                                <div className="space-y-1">
                                    <label className="text-xs font-semibold text-slate-700">Additional Note:</label>
                                    <input
                                        type="text"
                                        readOnly
                                        placeholder="Enter additional payment notes (optional)"
                                        className="w-full bg-white border border-slate-300 rounded px-3 py-1.5 text-xs placeholder:text-slate-400"
                                    />
                                </div>

                                {/* Bottom Action Buttons matching screenshot */}
                                <div className="pt-3 border-t border-slate-200 flex items-center justify-between">
                                    <div className="flex items-center gap-2">
                                        <div
                                            onClick={() => onTogglePermission('op_registration', 'create')}
                                            className={`px-5 py-2 rounded text-xs font-bold cursor-pointer transition flex items-center gap-2 shadow-xs ${isAllowed('op_registration', 'create')
                                                ? 'bg-[#ea580c] hover:bg-[#c2410c] text-white'
                                                : 'bg-slate-200 text-slate-400 opacity-60'
                                                }`}
                                        >
                                            <input
                                                type="checkbox"
                                                checked={isAllowed('op_registration', 'create')}
                                                onChange={() => onTogglePermission('op_registration', 'create')}
                                                className="w-3.5 h-3.5 accent-white cursor-pointer"
                                            />
                                            <span>Confirm Received</span>
                                        </div>

                                        <div className="px-4 py-2 bg-white border border-slate-300 rounded text-xs font-semibold text-slate-700">
                                            Cancel
                                        </div>
                                    </div>

                                    <div className="flex items-center gap-2">
                                        <span className="text-[11px] text-slate-500 font-semibold">Print Token Slip:</span>
                                        <PermTick moduleId="op_registration" action="view" label="Token Slip Print" size="sm" />
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>
                )}

                {/* ========================================================================= */}
                {/* 3. FULL REAL SCREEN: INPATIENT (IP) ADMISSIONS & BEDS                     */}
                {/* ========================================================================= */}
                {activeScreenTab === 'ip_admissions' && (
                    <div className="flex-1 flex flex-col overflow-auto bg-[#f8fafc]">
                        {/* Subnav & Mode Switcher */}
                        <div className="bg-[#f1f5f9] border-b border-slate-300 px-4 py-1.5 flex items-center justify-between text-xs shrink-0">
                            <div className="flex items-center gap-2">
                                <button
                                    type="button"
                                    onClick={() => setIpSubTab('admissions')}
                                    className={`px-3 py-1 rounded text-xs font-bold transition cursor-pointer border ${ipSubTab === 'admissions'
                                        ? 'bg-teal-700 text-white border-teal-800'
                                        : 'bg-white text-slate-700 hover:bg-slate-100 border-slate-300'
                                        }`}
                                >
                                    🛏️ IP Wards & Admissions Dashboard
                                </button>
                                <button
                                    type="button"
                                    onClick={() => setIpSubTab('billing')}
                                    className={`px-3 py-1 rounded text-xs font-bold transition cursor-pointer border ${ipSubTab === 'billing'
                                        ? 'bg-teal-700 text-white border-teal-800'
                                        : 'bg-white text-slate-700 hover:bg-slate-100 border-slate-300'
                                        }`}
                                >
                                    🔬 IP Investigation & Treatment Billing (From Screenshot)
                                </button>
                            </div>
                            <span className="text-[11px] font-semibold text-slate-500">
                                Non-tech visual designer for <strong>{selectedRole}</strong>
                            </span>
                        </div>

                        {ipSubTab === 'admissions' ? (
                            /* Sub-view A: Full IP Wards & Admissions Dashboard */
                            <div className="p-4 space-y-4">
                                {/* Top Stat Cards */}
                                <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                                    <div className="bg-white border border-slate-200 rounded-lg p-3 shadow-2xs flex items-center justify-between">
                                        <div>
                                            <p className="text-[10px] font-bold text-slate-500 uppercase">Total Admitted</p>
                                            <p className="text-xl font-black text-teal-800">24 Patients</p>
                                        </div>
                                        <PermTick moduleId="ip_management" action="view" size="sm" />
                                    </div>
                                    <div className="bg-white border border-slate-200 rounded-lg p-3 shadow-2xs flex items-center justify-between">
                                        <div>
                                            <p className="text-[10px] font-bold text-slate-500 uppercase">Bed Occupancy</p>
                                            <p className="text-xl font-black text-blue-800">78% (32/40)</p>
                                        </div>
                                        <PermTick moduleId="ip_management" action="view" size="sm" />
                                    </div>
                                    <div className="bg-white border border-slate-200 rounded-lg p-3 shadow-2xs flex items-center justify-between">
                                        <div>
                                            <p className="text-[10px] font-bold text-slate-500 uppercase">ICU Critical</p>
                                            <p className="text-xl font-black text-rose-700">5 Patients</p>
                                        </div>
                                        <PermTick moduleId="ip_management" action="view" size="sm" />
                                    </div>
                                    <div className="bg-white border border-slate-200 rounded-lg p-3 shadow-2xs flex items-center justify-between">
                                        <div>
                                            <p className="text-[10px] font-bold text-slate-500 uppercase">Discharges Today</p>
                                            <p className="text-xl font-black text-amber-700">3 Due</p>
                                        </div>
                                        <PermTick moduleId="ip_management" action="delete" label="Discharge" size="sm" />
                                    </div>
                                </div>

                                {/* Action Buttons Bar */}
                                <div className="bg-white border border-slate-300 rounded p-2.5 flex flex-wrap items-center justify-between gap-2 shadow-2xs">
                                    <div className="flex items-center gap-2">
                                        <input
                                            type="text"
                                            readOnly
                                            placeholder="Search Inpatient Name, UHID, Bed No..."
                                            className="px-3 py-1 bg-slate-50 border border-slate-300 rounded text-xs w-64"
                                        />
                                    </div>

                                    <div className="flex items-center gap-2 flex-wrap">
                                        {/* New IP Admission */}
                                        <div
                                            onClick={() => onTogglePermission('ip_management', 'create')}
                                            className={`px-3 py-1.5 rounded text-xs font-bold cursor-pointer transition flex items-center gap-1.5 border ${isAllowed('ip_management', 'create')
                                                ? 'bg-[#ea580c] text-white border-orange-600 shadow-xs'
                                                : 'bg-slate-100 text-slate-400 border-slate-200 opacity-60'
                                                }`}
                                        >
                                            <input
                                                type="checkbox"
                                                checked={isAllowed('ip_management', 'create')}
                                                onChange={() => onTogglePermission('ip_management', 'create')}
                                                className="w-3.5 h-3.5 accent-white"
                                            />
                                            <span>+ New Inpatient Admission</span>
                                        </div>

                                        {/* Bed Occupancy Map */}
                                        <div
                                            onClick={() => onTogglePermission('ip_management', 'edit')}
                                            className={`px-3 py-1.5 rounded text-xs font-bold cursor-pointer transition flex items-center gap-1.5 border ${isAllowed('ip_management', 'edit')
                                                ? 'bg-blue-600 text-white border-blue-700 shadow-xs'
                                                : 'bg-slate-100 text-slate-400 border-slate-200 opacity-60'
                                                }`}
                                        >
                                            <input
                                                type="checkbox"
                                                checked={isAllowed('ip_management', 'edit')}
                                                onChange={() => onTogglePermission('ip_management', 'edit')}
                                                className="w-3.5 h-3.5 accent-white"
                                            />
                                            <span>🛏️ Bed Transfer / Map</span>
                                        </div>

                                        {/* Consultant Doctor Rounds */}
                                        <div
                                            onClick={() => onTogglePermission('doctor_notes', 'create')}
                                            className={`px-3 py-1.5 rounded text-xs font-bold cursor-pointer transition flex items-center gap-1.5 border ${isAllowed('doctor_notes', 'create')
                                                ? 'bg-teal-700 text-white border-teal-800 shadow-xs'
                                                : 'bg-slate-100 text-slate-400 border-slate-200 opacity-60'
                                                }`}
                                        >
                                            <input
                                                type="checkbox"
                                                checked={isAllowed('doctor_notes', 'create')}
                                                onChange={() => onTogglePermission('doctor_notes', 'create')}
                                                className="w-3.5 h-3.5 accent-white"
                                            />
                                            <span>🩺 Consultant Rounds</span>
                                        </div>
                                    </div>
                                </div>

                                {/* Inpatients Table */}
                                <div className="bg-white border border-slate-300 rounded shadow-xs overflow-hidden">
                                    <table className="w-full text-left text-xs border-collapse">
                                        <thead className="bg-[#f8fafc] text-slate-700 border-b border-slate-300 font-bold text-[11px]">
                                            <tr>
                                                <th className="p-2.5 border-r">Bed / Ward</th>
                                                <th className="p-2.5 border-r">IP # & Date</th>
                                                <th className="p-2.5 border-r">Patient (UHID / Name)</th>
                                                <th className="p-2.5 border-r">Consultant Doctor</th>
                                                <th className="p-2.5 border-r">Diagnosis & Stay</th>
                                                <th className="p-2.5 border-r">Advance & Bill</th>
                                                <th className="p-2.5 text-center">Inpatient Actions</th>
                                            </tr>
                                        </thead>
                                        <tbody className="divide-y divide-slate-200 text-[11px]">
                                            <tr className="hover:bg-slate-50">
                                                <td className="p-2.5 border-r font-bold text-teal-800">
                                                    Room 102 (Bed 102-1)
                                                </td>
                                                <td className="p-2.5 border-r font-mono text-[10px] text-slate-600">
                                                    IP-140 / 25 Nov 2026
                                                </td>
                                                <td className="p-2.5 border-r">
                                                    <span className="font-bold text-slate-900 block">Mr. Sindhu S</span>
                                                    <span className="text-[10px] text-slate-500">22 Y / Male • PAT000056</span>
                                                </td>
                                                <td className="p-2.5 border-r font-medium text-slate-800">
                                                    Dr. Nithish Kumar S (Cardiology)
                                                </td>
                                                <td className="p-2.5 border-r">
                                                    <span className="font-semibold text-slate-800">Acute Bronchitis</span>
                                                    <span className="text-[10px] text-slate-500 block">Day 2 of Admission</span>
                                                </td>
                                                <td className="p-2.5 border-r">
                                                    <span className="text-emerald-700 font-bold block">Adv: ₹10,000</span>
                                                    <span className="text-slate-600 font-mono text-[10px]">Bill: ₹4,200</span>
                                                </td>
                                                <td className="p-2.5 text-center">
                                                    <div className="flex items-center justify-center gap-1.5 flex-wrap">
                                                        <PermTick moduleId="doctor_notes" action="create" label="Clinical Notes" size="sm" />
                                                        <PermTick moduleId="ip_management" action="edit" label="Bed Transfer" size="sm" />
                                                        <PermTick moduleId="investigation_billing" action="create" label="IP Bill" size="sm" />
                                                        <PermTick moduleId="ip_management" action="delete" label="Discharge" size="sm" />
                                                    </div>
                                                </td>
                                            </tr>
                                        </tbody>
                                    </table>
                                </div>
                            </div>
                        ) : (
                            /* Sub-view B: Exact Match to Screenshot: IP Investigation & Treatment Billing */
                            <div className="p-4 space-y-3">
                                <div className="text-center pb-2 border-b">
                                    <h2 className="text-sm font-bold text-teal-700">IP Investigation & Treatment Billing</h2>
                                    <p className="text-[11px] text-slate-500">Review Doctor Prescribed Investigations, Treatments & Procedures, And Collect Payment</p>
                                </div>

                                <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
                                    {/* Left Admission & Billing Details Form */}
                                    <div className="md:col-span-8 bg-white border border-teal-500/60 rounded-lg p-3 space-y-3 shadow-2xs">
                                        <div className="flex items-center justify-between pb-1.5 border-b text-xs font-bold text-teal-800">
                                            <span>+ INPATIENT ADMISSION & BILLING DETAILS</span>
                                            <PermTick moduleId="investigation_billing" action="create" label="Collect Payment" size="sm" />
                                        </div>

                                        <div className="grid grid-cols-3 gap-2 text-xs">
                                            <div>
                                                <label className="text-[11px] font-semibold text-slate-600 block">Patient Type</label>
                                                <select disabled className="w-full bg-slate-50 border border-slate-300 rounded px-2 py-1"><option>IP</option></select>
                                            </div>
                                            <div>
                                                <label className="text-[11px] font-semibold text-slate-600 block">Section</label>
                                                <select disabled className="w-full bg-slate-50 border border-slate-300 rounded px-2 py-1"><option>INVESTIGATION & TREATMENT</option></select>
                                            </div>
                                            <div>
                                                <label className="text-[11px] font-semibold text-slate-600 block">Bill No</label>
                                                <input type="text" readOnly value="140" className="w-full bg-slate-50 border border-slate-300 rounded px-2 py-1 font-mono" />
                                            </div>
                                        </div>

                                        <div className="grid grid-cols-4 gap-2 text-xs">
                                            <div>
                                                <label className="text-[11px] font-semibold text-slate-600 block">Ward / Room *</label>
                                                <input type="text" readOnly value="Room 102 (Bed 102-1)" className="w-full bg-slate-50 border border-slate-300 rounded px-2 py-1" />
                                            </div>
                                            <div>
                                                <label className="text-[11px] font-semibold text-slate-600 block">MRD / UHID No</label>
                                                <input type="text" readOnly value="MRD-8821" className="w-full bg-slate-50 border border-slate-300 rounded px-2 py-1" />
                                            </div>
                                            <div>
                                                <label className="text-[11px] font-semibold text-slate-600 block">Age / Sex</label>
                                                <input type="text" readOnly value="25 Y / M" className="w-full bg-slate-50 border border-slate-300 rounded px-2 py-1" />
                                            </div>
                                            <div>
                                                <label className="text-[11px] font-semibold text-slate-600 block">Consultant Doctor</label>
                                                <input type="text" readOnly value="Dr. Nithish Kumar" className="w-full bg-slate-50 border border-slate-300 rounded px-2 py-1" />
                                            </div>
                                        </div>

                                        {/* Prescribed tests table */}
                                        <div className="border border-slate-200 rounded p-2 bg-slate-50 text-xs">
                                            <p className="font-bold text-slate-700 mb-1">Prescribed Tests & Treatments To Bill (0 Items)</p>
                                            <p className="text-slate-400 text-center py-4">No tests in current bill. Pick patient from queue on the right.</p>
                                        </div>

                                        {/* Bottom Action */}
                                        <div className="flex items-center justify-between pt-2 border-t">
                                            <div className="flex items-center gap-2">
                                                <div
                                                    onClick={() => onTogglePermission('investigation_billing', 'create')}
                                                    className={`px-4 py-1.5 rounded text-xs font-bold cursor-pointer transition flex items-center gap-1.5 ${isAllowed('investigation_billing', 'create')
                                                        ? 'bg-teal-700 text-white'
                                                        : 'bg-slate-200 text-slate-400'
                                                        }`}
                                                >
                                                    <input
                                                        type="checkbox"
                                                        checked={isAllowed('investigation_billing', 'create')}
                                                        onChange={() => onTogglePermission('investigation_billing', 'create')}
                                                        className="w-3.5 h-3.5 accent-white"
                                                    />
                                                    <span>Confirm & Deduct From Advance (₹0.00) (F2)</span>
                                                </div>
                                            </div>
                                            <PermTick moduleId="investigation_billing" action="edit" label="Apply Discount" size="sm" />
                                        </div>
                                    </div>

                                    {/* Right Queue Panel */}
                                    <div className="md:col-span-4 bg-white border border-slate-300 rounded-lg p-3 space-y-2 shadow-2xs">
                                        <div className="flex items-center justify-between pb-1.5 border-b text-xs font-bold text-slate-800">
                                            <span>Inpatient Queue (14)</span>
                                            <PermTick moduleId="investigation_billing" action="view" label="Queue Access" size="sm" />
                                        </div>
                                        <div className="space-y-1.5 text-xs">
                                            {[
                                                { name: 'Sindhu S', bed: 'Bed W-201-1', items: '1 Item', time: '25 Nov, 10:32 AM' },
                                                { name: 'Lew E', bed: 'Bed W-205-3', items: '4 Items', time: '24 Nov, 08:23 PM' },
                                                { name: 'Nishanthi M', bed: 'Bed W-208-4', items: '3 Items', time: '24 Nov, 04:36 PM' },
                                            ].map(q => (
                                                <div key={q.name} className="p-2 rounded bg-slate-50 border border-slate-200 flex items-center justify-between">
                                                    <div>
                                                        <span className="font-bold text-slate-900 block">{q.name} ({q.bed})</span>
                                                        <span className="text-[10px] text-teal-700 font-semibold">{q.items} • {q.time}</span>
                                                    </div>
                                                    <span className="px-1.5 py-0.5 rounded text-[10px] font-bold bg-teal-100 text-teal-800">IP</span>
                                                </div>
                                            ))}
                                        </div>
                                    </div>
                                </div>
                            </div>
                        )}
                    </div>
                )}

                {/* ========================================================================= */}
                {/* 4. FULL REAL SCREEN: INVESTIGATION & TREATMENT BILLING                     */}
                {/* ========================================================================= */}
                {activeScreenTab === 'investigation_billing' && (
                    <div className="flex-1 flex flex-col overflow-auto bg-[#f8fafc]">
                        {/* Subnav matching screenshot */}
                        <div className="bg-[#f1f5f9] border-b border-slate-300 px-4 py-1.5 flex items-center justify-between text-xs shrink-0">
                            <div className="flex items-center gap-2">
                                <span className="text-slate-500 font-semibold">Dashboard / INVESTIGATION &amp; TREATMENT BILLING</span>
                                <span className="bg-slate-800 text-white text-[10px] font-bold px-2 py-0.5 rounded">Cashier Billing</span>
                            </div>
                            <span className="text-[11px] font-semibold text-slate-500">
                                Match doctor ordered tests with billing for <strong>{selectedRole}</strong>
                            </span>
                        </div>

                        {/* Title */}
                        <div className="py-2 text-center shrink-0">
                            <h2 className="text-sm font-bold text-teal-700">Investigation &amp; Treatment Billing</h2>
                            <p className="text-[11px] text-slate-500">Review Doctor Prescribed Investigations, Treatments &amp; Procedures, And Collect Payment</p>
                        </div>

                        {/* Form and Queue Container */}
                        <div className="p-4 grid grid-cols-1 md:grid-cols-12 gap-3.5">
                            {/* Left Billing Form */}
                            <div className="md:col-span-8 bg-white border border-slate-300 rounded-lg p-4 space-y-3 shadow-2xs">
                                <div className="grid grid-cols-3 gap-2.5 text-xs">
                                    <div>
                                        <label className="text-[11px] font-bold text-slate-600 block">Patient Type</label>
                                        <select disabled className="w-full bg-slate-50 border border-slate-300 rounded px-2.5 py-1 font-medium"><option>OP</option><option>IP</option></select>
                                    </div>
                                    <div>
                                        <label className="text-[11px] font-bold text-slate-600 block">Section</label>
                                        <select disabled className="w-full bg-slate-50 border border-slate-300 rounded px-2.5 py-1 font-medium"><option>INVESTIGATION & TREATMENT</option></select>
                                    </div>
                                    <div>
                                        <label className="text-[11px] font-bold text-slate-600 block">Bill No</label>
                                        <input type="text" readOnly value="e.g. 117" className="w-full bg-slate-50 border border-slate-300 rounded px-2.5 py-1 font-mono text-slate-500" />
                                    </div>
                                </div>

                                <div className="grid grid-cols-4 gap-2.5 text-xs">
                                    <div>
                                        <label className="text-[11px] font-bold text-slate-600 block">OP No.</label>
                                        <input type="text" readOnly value="e.g. T-1" className="w-full bg-slate-50 border border-slate-300 rounded px-2 py-1 text-slate-500" />
                                    </div>
                                    <div>
                                        <label className="text-[11px] font-bold text-slate-600 block">MRD / UHID No</label>
                                        <input type="text" readOnly value="MRD No" className="w-full bg-slate-50 border border-slate-300 rounded px-2 py-1 text-slate-500" />
                                    </div>
                                    <div>
                                        <label className="text-[11px] font-bold text-slate-600 block">Age / Sex</label>
                                        <input type="text" readOnly value="e.g. 25 Y / M" className="w-full bg-slate-50 border border-slate-300 rounded px-2 py-1 text-slate-500" />
                                    </div>
                                    <div>
                                        <label className="text-[11px] font-bold text-slate-600 block">Consultant Doctor</label>
                                        <input type="text" readOnly value="Doctor Name" className="w-full bg-slate-50 border border-slate-300 rounded px-2 py-1 text-slate-500" />
                                    </div>
                                </div>

                                {/* Tests Table */}
                                <div className="border border-slate-200 rounded p-2.5 bg-slate-50">
                                    <div className="flex items-center justify-between mb-1.5">
                                        <span className="text-xs font-bold text-slate-700">Prescribed Tests & Treatments To Bill</span>
                                        <PermTick moduleId="investigation_billing" action="create" label="Add Diagnostic Test" size="sm" />
                                    </div>
                                    <div className="border border-dashed border-teal-400 rounded p-2 bg-teal-50/50 text-xs text-teal-800 font-medium text-center">
                                        + Click or type here to add another diagnostic test...
                                    </div>
                                </div>

                                {/* Bottom Payment Strip */}
                                <div className="pt-3 border-t border-slate-200 flex flex-wrap items-center justify-between gap-3 text-xs">
                                    <div className="flex items-center gap-3">
                                        <div
                                            onClick={() => onTogglePermission('investigation_billing', 'create')}
                                            className={`px-5 py-2 rounded font-bold cursor-pointer transition flex items-center gap-2 shadow-xs ${isAllowed('investigation_billing', 'create')
                                                ? 'bg-[#ea580c] text-white hover:bg-[#c2410c]'
                                                : 'bg-slate-200 text-slate-400'
                                                }`}
                                        >
                                            <input
                                                type="checkbox"
                                                checked={isAllowed('investigation_billing', 'create')}
                                                onChange={() => onTogglePermission('investigation_billing', 'create')}
                                                className="w-3.5 h-3.5 accent-white cursor-pointer"
                                            />
                                            <span>Confirm Received (₹0.00) (F2)</span>
                                        </div>
                                    </div>

                                    <div className="flex items-center gap-3">
                                        <span className="font-bold text-slate-700">Discount Permission:</span>
                                        <PermTick moduleId="investigation_billing" action="edit" label="Discount %" size="sm" />
                                    </div>
                                </div>
                            </div>

                            {/* Right Queue */}
                            <div className="md:col-span-4 bg-white border border-slate-300 rounded-lg p-3 space-y-2 shadow-2xs">
                                <div className="flex items-center justify-between pb-1.5 border-b text-xs font-bold text-slate-800">
                                    <span>OP Queue (0)</span>
                                    <PermTick moduleId="investigation_billing" action="view" label="View Orders" size="sm" />
                                </div>
                                <input
                                    type="text"
                                    readOnly
                                    placeholder="Search Name / OP No / Test..."
                                    className="w-full bg-slate-50 border border-slate-300 rounded px-2.5 py-1 text-xs"
                                />
                                <div className="p-6 text-center text-xs text-slate-400">
                                    Waiting for doctor consultation test orders...
                                </div>
                            </div>
                        </div>
                    </div>
                )}

                {/* ========================================================================= */}
                {/* 5. FULL REAL SCREEN: CASHIER COUNTER                                      */}
                {/* ========================================================================= */}
                {activeScreenTab === 'cashier_counter' && (
                    <div className="flex-1 flex flex-col overflow-auto bg-[#f8fafc] p-4 space-y-4">
                        <div className="flex items-center justify-between pb-2 border-b">
                            <div>
                                <h3 className="text-xs font-bold text-teal-800 uppercase">Cashier Counter & Daily Collections</h3>
                                <p className="text-[11px] text-slate-500">Collect bill payments, issue receipts, and manage day-end cash balance</p>
                            </div>
                            <PermTick moduleId="cashier_counter" action="view" label="Access Cashier Desk" size="sm" />
                        </div>

                        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                            <div className="bg-white border border-slate-300 rounded-lg p-3.5 shadow-2xs flex flex-col justify-between">
                                <div>
                                    <div className="flex items-center justify-between mb-1">
                                        <h4 className="font-bold text-xs text-slate-900">Settle Invoices & Collect Cash</h4>
                                        <PermTick moduleId="cashier_counter" action="create" size="sm" />
                                    </div>
                                    <p className="text-[11px] text-slate-600">Can accept payments (Cash, UPI, Card) for OP, IP, and Pharmacy bills</p>
                                </div>
                            </div>

                            <div className="bg-white border border-slate-300 rounded-lg p-3.5 shadow-2xs flex flex-col justify-between">
                                <div>
                                    <div className="flex items-center justify-between mb-1">
                                        <h4 className="font-bold text-xs text-slate-900">Print Bill Receipts</h4>
                                        <PermTick moduleId="cashier_counter" action="view" size="sm" />
                                    </div>
                                    <p className="text-[11px] text-slate-600">Can generate and print formal hospital tax and collection receipts</p>
                                </div>
                            </div>

                            <div className="bg-white border border-slate-300 rounded-lg p-3.5 shadow-2xs flex flex-col justify-between">
                                <div>
                                    <div className="flex items-center justify-between mb-1">
                                        <h4 className="font-bold text-xs text-slate-900">Refunds & Reconciliations</h4>
                                        <PermTick moduleId="cashier_counter" action="edit" size="sm" />
                                    </div>
                                    <p className="text-[11px] text-slate-600">Can perform bill cancellations, refunds, or close shift reconciliations</p>
                                </div>
                            </div>
                        </div>
                    </div>
                )}

                {/* ========================================================================= */}
                {/* 6. FULL REAL SCREEN: DOCTOR CONSULTATION & CASE SHEET                     */}
                {/* ========================================================================= */}
                {activeScreenTab === 'doctor_consultation' && (
                    <div className="flex-1 flex flex-col overflow-auto bg-[#f8fafc] p-4 space-y-4">
                        <div className="flex items-center justify-between pb-2 border-b">
                            <div>
                                <h3 className="text-xs font-bold text-teal-800 uppercase">Doctor Consultation & Clinical Case Sheet</h3>
                                <p className="text-[11px] text-slate-500">Clinical notes, diagnosis, electronic prescriptions, and diagnostic orders</p>
                            </div>
                            <PermTick moduleId="doctor_notes" action="view" label="Doctor Desk Access" size="sm" />
                        </div>

                        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                            <div className="bg-white border border-slate-300 rounded-lg p-3.5 shadow-2xs flex flex-col justify-between">
                                <div>
                                    <div className="flex items-center justify-between mb-1">
                                        <h4 className="font-bold text-xs text-slate-900">Record Symptoms & Diagnosis</h4>
                                        <PermTick moduleId="doctor_notes" action="create" size="sm" />
                                    </div>
                                    <p className="text-[11px] text-slate-600">Can enter patient complaints, examination findings, and clinical diagnosis</p>
                                </div>
                            </div>

                            <div className="bg-white border border-slate-300 rounded-lg p-3.5 shadow-2xs flex flex-col justify-between">
                                <div>
                                    <div className="flex items-center justify-between mb-1">
                                        <h4 className="font-bold text-xs text-slate-900">Prescribe Medications (Rx)</h4>
                                        <PermTick moduleId="doctor_notes" action="create" size="sm" />
                                    </div>
                                    <p className="text-[11px] text-slate-600">Can write and edit electronic drug prescriptions sent to Pharmacy</p>
                                </div>
                            </div>

                            <div className="bg-white border border-slate-300 rounded-lg p-3.5 shadow-2xs flex flex-col justify-between">
                                <div>
                                    <div className="flex items-center justify-between mb-1">
                                        <h4 className="font-bold text-xs text-slate-900">Order Lab & Diagnostic Tests</h4>
                                        <PermTick moduleId="investigation_billing" action="create" size="sm" />
                                    </div>
                                    <p className="text-[11px] text-slate-600">Can order laboratory, x-ray, scans, and clinical procedures</p>
                                </div>
                            </div>
                        </div>
                    </div>
                )}
            </div>
        </div>
    );
}
