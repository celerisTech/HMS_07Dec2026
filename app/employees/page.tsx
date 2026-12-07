'use client';

import { useEffect, useState, Suspense } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { toast } from 'sonner';
import { EmployeeType, EmploymentStatus } from 'prisma-client-custom';
import EmployeeDetailsModal from '@/app/components/employees/EmployeeDetailsModal';
import EmployeeForm from '@/app/components/employees/EmployeeForm';
import ConfirmDialog from '@/app/components/ConfirmDialog';
import StandardHeader from '../components/StandardHeader';
import UserManagementContent from '@/app/components/users/UserManagementContent';
import { Plus, ArrowLeft, Search, RefreshCw, Eye, Edit2, Trash2, X, Users, UserCheck, Stethoscope, ShieldCheck, Calendar, ArrowUpDown, Printer } from 'lucide-react';
import { formatDate } from '@/lib/utils/format';
import { ROLE_GROUPS, ALL_ROLE_OPTIONS } from '@/lib/permissions';
import { hmsStore } from '@/lib/services/store.service';

interface Employee {
    id: string;
    employeeCode: string;
    firstName: string;
    lastName: string;
    employeeType: EmployeeType;
    phone: string;
    email?: string;
    employmentStatus: EmploymentStatus;
    photoUrl?: string;
    specialization?: string;
    dateOfJoining: string;
    _count?: {
        availability: number;
    };
}

function EmployeesContent() {
    const router = useRouter();
    const searchParams = useSearchParams();
    const tabParam = searchParams.get('tab');
    const editParam = searchParams.get('edit') || searchParams.get('employeeId');
    const [activeTab, setActiveTab] = useState<'directory' | 'registration' | 'roles' | 'matrix'>(
        tabParam === 'matrix' ? 'matrix' : (tabParam === 'roles' || tabParam === 'users' ? 'roles' : (tabParam === 'registration' || tabParam === 'new' || editParam ? 'registration' : 'directory'))
    );

    useEffect(() => {
        if (tabParam === 'matrix') {
            setActiveTab('matrix');
        } else if (tabParam === 'roles' || tabParam === 'users') {
            setActiveTab('roles');
        } else if (tabParam === 'registration' || tabParam === 'new') {
            setActiveTab('registration');
            if (editParam) setEditingEmployeeId(editParam);
        } else if (editParam) {
            setActiveTab('registration');
            setEditingEmployeeId(editParam);
        } else if (tabParam === 'directory') {
            setActiveTab('directory');
            setEditingEmployeeId(null);
        }
    }, [tabParam, editParam]);

    const [roleGroups, setRoleGroups] = useState(ROLE_GROUPS);

    useEffect(() => {
        fetch('/api/roles')
            .then(res => res.json())
            .then(data => {
                if (data.success && data.roleGroups) {
                    setRoleGroups(data.roleGroups);
                }
            })
            .catch(() => {});
    }, []);

    const [employees, setEmployees] = useState<Employee[]>([]);
    const [loading, setLoading] = useState(false);
    const [search, setSearch] = useState('');
    const [typeFilter, setTypeFilter] = useState<string>('all');
    const [statusFilter, setStatusFilter] = useState<string>('all');
    const [page, setPage] = useState(1);
    const [pageSize, setPageSize] = useState(20);
    const [totalPages, setTotalPages] = useState(1);
    const [total, setTotal] = useState(0);
    const [stats, setStats] = useState({
        total: 0,
        active: 0,
        doctors: 0,
    });

    // Modal states
    const [selectedEmployeeId, setSelectedEmployeeId] = useState<string | null>(null);
    const [editingEmployeeId, setEditingEmployeeId] = useState<string | null>(null);
    // Delete confirmation state
    const [employeeToDelete, setEmployeeToDelete] = useState<string | null>(null);
    const [isDeleting, setIsDeleting] = useState(false);

    useEffect(() => {
        const cacheKey = `employees_${search}_${typeFilter}_${statusFilter}_${page}_${pageSize}`;
        const cached = hmsStore.get<{ employees: Employee[]; total: number; totalPages: number }>(cacheKey);
        if (cached) {
            setEmployees(cached.employees);
            setTotal(cached.total);
            setTotalPages(cached.totalPages);
            setLoading(false);
            fetchEmployees(false);
        } else {
            setLoading(true);
            fetchEmployees(true);
        }
    }, [search, typeFilter, statusFilter, page, pageSize]);

    const fetchEmployees = async (showSpinner = true) => {
        try {
            if (showSpinner) setLoading(true);
            const params = new URLSearchParams({
                page: page.toString(),
                limit: pageSize.toString(),
            });
            if (search) params.append('search', search);
            if (typeFilter !== 'all') params.append('type', typeFilter);
            if (statusFilter !== 'all') params.append('status', statusFilter);
            const response = await fetch(`/api/employees?${params.toString()}`);
            if (!response.ok) {
                const errorData = await response.json().catch(() => ({ error: 'Failed to load employees' }));
                if (showSpinner) toast.error(errorData.error || 'Failed to load employees');
                return;
            }
            const result = await response.json();

            if (result.success) {
                setEmployees(result.data);
                const pages = result.pagination.totalPages || 1;
                const totalCount = result.pagination.total || 0;
                setTotalPages(pages);
                setTotal(totalCount);

                const cacheKey = `employees_${search}_${typeFilter}_${statusFilter}_${page}_${pageSize}`;
                hmsStore.set(cacheKey, { employees: result.data, total: totalCount, totalPages: pages }, 120000);

                if (typeFilter === 'all' && statusFilter === 'all' && !search) {
                    setStats({
                        total: result.pagination.total || result.data.length,
                        active: result.data.filter((e: Employee) => e.employmentStatus === 'ACTIVE').length,
                        doctors: result.data.filter((e: Employee) => e.employeeType === 'DOCTOR').length,
                    });
                }
            } else {
                if (showSpinner) toast.error(result.error || 'Failed to load employees');
            }
        } catch (error: any) {
            console.error('Error fetching employees:', error);
            if (showSpinner) toast.error('Failed to load employees');
        } finally {
            setLoading(false);
        }
    };

    const [modalInitialStep, setModalInitialStep] = useState(1);

    const handleView = (id: string) => {
        setSelectedEmployeeId(id);
    };

    const handleEdit = (id: string, step: number = 1) => {
        setSelectedEmployeeId(null);
        setEditingEmployeeId(id);
        setModalInitialStep(step);
        setActiveTab('registration');
        router.replace(`/employees?tab=registration&edit=${id}`, { scroll: false });
    };

    const handleCreate = () => {
        setSelectedEmployeeId(null);
        setEditingEmployeeId(null);
        setModalInitialStep(1);
        setActiveTab('registration');
        router.replace('/employees?tab=registration', { scroll: false });
    };

    const handleModalClose = () => {
        setSelectedEmployeeId(null);
        setEditingEmployeeId(null);
        setActiveTab('directory');
        router.replace('/employees?tab=directory', { scroll: false });
    };

    const confirmDelete = async () => {
        if (!employeeToDelete) return;
        setIsDeleting(true);
        try {
            const response = await fetch(`/api/employees/${employeeToDelete}`, { method: 'DELETE' });
            const result = await response.json();
            if (result.success) {
                toast.success('Employee deleted successfully');
                handleModalClose();
                fetchEmployees();
            } else {
                toast.error(result.error || 'Failed to delete');
            }
        } catch (error) {
            toast.error('Error deleting employee');
        } finally {
            setIsDeleting(false);
            setEmployeeToDelete(null);
        }
    };

    const handleDelete = (id: string) => {
        setEmployeeToDelete(id);
    };

    const handleSuccess = () => {
        handleModalClose();
        fetchEmployees();
    };

    const statusTypes: Array<{ value: string; label: string }> = [
        { value: 'all', label: 'All Status' },
        { value: 'ACTIVE', label: 'Active' },
        { value: 'INACTIVE', label: 'Inactive' },
        { value: 'ON_LEAVE', label: 'On Leave' },
        { value: 'TERMINATED', label: 'Terminated' },
    ];

    return (
        <div className="h-screen bg-[#f8fafc] flex flex-col font-sans text-slate-800 overflow-hidden">
            <StandardHeader onSync={() => fetchEmployees()} />

            {/* ── Sub Navigation Strip matching Manage OP ── */}
            <div className="bg-[#f1f5f9] border-b border-slate-300 px-4 pt-1 flex items-center justify-between text-xs shrink-0">
                <div className="flex items-center gap-1">
                    <button
                        type="button"
                        onClick={() => {
                            setActiveTab('directory');
                            setEditingEmployeeId(null);
                            router.replace('/employees?tab=directory', { scroll: false });
                        }}
                        className={`px-4 py-1.5 font-semibold transition-colors cursor-pointer ${
                            activeTab === 'directory'
                                ? 'border-t-2 border-[#ea580c] bg-white text-[#ea580c] border-x border-slate-300 -mb-[1px] shadow-2xs'
                                : 'text-slate-700 hover:text-slate-900 bg-transparent hover:bg-slate-200/50 font-medium'
                        }`}
                    >
                        Staff Directory {total > 0 && <span className="ml-1 text-[11px] font-bold">({total})</span>}
                    </button>
                    <button
                        type="button"
                        onClick={() => {
                            setActiveTab('registration');
                            router.replace(editingEmployeeId ? `/employees?tab=registration&edit=${editingEmployeeId}` : '/employees?tab=registration', { scroll: false });
                        }}
                        className={`px-4 py-1.5 font-semibold transition-colors cursor-pointer ${
                            activeTab === 'registration'
                                ? 'border-t-2 border-[#ea580c] bg-white text-[#ea580c] border-x border-slate-300 -mb-[1px] shadow-2xs'
                                : 'text-slate-700 hover:text-slate-900 bg-transparent hover:bg-slate-200/50 font-medium'
                        }`}
                    >
                        {editingEmployeeId ? 'Edit Employee' : 'Staff Registration'}
                    </button>
                    <button
                        type="button"
                        onClick={() => {
                            setActiveTab('roles');
                            setEditingEmployeeId(null);
                            router.replace('/employees?tab=roles', { scroll: false });
                        }}
                        className={`px-4 py-1.5 font-semibold transition-colors cursor-pointer ${
                            activeTab === 'roles'
                                ? 'border-t-2 border-[#ea580c] bg-white text-[#ea580c] border-x border-slate-300 -mb-[1px] shadow-2xs'
                                : 'text-slate-700 hover:text-slate-900 bg-transparent hover:bg-slate-200/50 font-medium'
                        }`}
                    >
                        Role Privileges & User Accounts
                    </button>
                    <button
                        type="button"
                        onClick={() => {
                            setActiveTab('matrix');
                            setEditingEmployeeId(null);
                            router.replace('/employees?tab=matrix', { scroll: false });
                        }}
                        className={`px-4 py-1.5 font-semibold transition-colors cursor-pointer ${
                            activeTab === 'matrix'
                                ? 'border-t-2 border-[#ea580c] bg-white text-[#ea580c] border-x border-slate-300 -mb-[1px] shadow-2xs'
                                : 'text-slate-700 hover:text-slate-900 bg-transparent hover:bg-slate-200/50 font-medium'
                        }`}
                    >
                        Role Permissions Matrix
                    </button>
                </div>
            </div>

            {/* ── Main Content Area matching Manage OP ── */}
            <main className="flex-1 w-full max-w-[1600px] mx-auto p-3 flex flex-col space-y-2 overflow-hidden min-h-0">
                {activeTab === 'roles' ? (
                    <UserManagementContent embedded={true} initialMode="list" />
                ) : activeTab === 'matrix' ? (
                    <UserManagementContent embedded={true} initialMode="role_matrix" />
                ) : activeTab === 'registration' ? (
                    <div className="flex-1 w-full max-w-[1400px] mx-auto flex flex-col space-y-2 overflow-y-auto min-h-0">
                        <EmployeeForm
                            employeeId={editingEmployeeId ?? undefined}
                            initialStep={modalInitialStep}
                            onSuccess={handleSuccess}
                            onCancel={handleModalClose}
                        />
                    </div>
                ) : (
                    <>
                        {/* Filter and Action Bar */}
                        <div className="bg-white border border-slate-300 rounded p-2 flex flex-wrap items-center justify-between gap-2 shadow-2xs shrink-0">
                            <div className="flex items-center gap-2">
                                <span className="bg-teal-50 text-teal-800 border border-teal-200 px-2.5 py-1 rounded text-xs font-bold shadow-2xs">
                                    Total Staff: {total}
                                </span>
                                <span className="text-xs text-slate-500 font-medium hidden sm:inline">
                                    Comprehensive Employee Profiles, Medical Credentials & Hospital Roles
                                </span>
                            </div>

                            {/* Action Buttons */}
                            <div className="flex flex-wrap items-center gap-2">
                                <button
                                    type="button"
                                    onClick={handleCreate}
                                    className="px-4 py-1.5 bg-[#ea580c] hover:bg-[#c2410c] text-white text-xs font-semibold rounded shadow-xs transition-colors cursor-pointer flex items-center gap-1.5"
                                >
                                    <Plus size={14} />
                                    <span>Add New Employee</span>
                                </button>
                                <button
                                    type="button"
                                    onClick={() => fetchEmployees()}
                                    className="px-4 py-1.5 bg-[#16a34a] hover:bg-[#15803d] text-white text-xs font-semibold rounded shadow-xs transition-colors cursor-pointer flex items-center gap-1"
                                >
                                    <RefreshCw size={12} className={loading ? 'animate-spin' : ''} />
                                    <span>Refresh</span>
                                </button>
                                <button
                                    type="button"
                                    onClick={() => window.print()}
                                    className="px-4 py-1.5 bg-[#475569] hover:bg-[#334155] text-white text-xs font-semibold rounded shadow-xs transition-colors cursor-pointer flex items-center gap-1"
                                >
                                    <Printer size={12} />
                                    <span>Print</span>
                                </button>
                            </div>
                        </div>

                        {/* Entries and Search controls */}
                        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-700 px-1 shrink-0">
                            <div className="flex items-center gap-2 flex-wrap">
                                <div className="flex items-center gap-1.5">
                                    <span>Show</span>
                                    <select
                                        value={pageSize}
                                        onChange={(e) => {
                                            setPageSize(Number(e.target.value));
                                            setPage(1);
                                        }}
                                        className="border border-slate-300 rounded px-2 py-0.5 bg-white text-xs text-slate-800 font-medium"
                                    >
                                        <option value={10}>10</option>
                                        <option value={20}>20</option>
                                        <option value={50}>50</option>
                                        <option value={100}>100</option>
                                    </select>
                                    <span>entries</span>
                                </div>

                                <div className="h-4 w-px bg-slate-300 hidden sm:block" />

                                <select
                                    value={typeFilter}
                                    onChange={(e) => {
                                        setTypeFilter(e.target.value);
                                        setPage(1);
                                    }}
                                    className="border border-slate-300 rounded px-2 py-0.5 bg-white text-xs font-medium text-slate-800 focus:outline-teal-600 shadow-2xs cursor-pointer"
                                >
                                    <option value="all">All Roles</option>
                                    {roleGroups.map((group) => (
                                        <optgroup key={group.category} label={group.category}>
                                            {group.options.map((opt) => (
                                                <option key={opt.value} value={opt.value}>
                                                    {opt.label}
                                                </option>
                                            ))}
                                        </optgroup>
                                    ))}
                                </select>

                                <select
                                    value={statusFilter}
                                    onChange={(e) => {
                                        setStatusFilter(e.target.value);
                                        setPage(1);
                                    }}
                                    className="border border-slate-300 rounded px-2 py-0.5 bg-white text-xs font-medium text-slate-800 focus:outline-teal-600 shadow-2xs cursor-pointer"
                                >
                                    {statusTypes.map((status) => (
                                        <option key={status.value} value={status.value}>
                                            {status.label}
                                        </option>
                                    ))}
                                </select>
                            </div>

                            <div className="flex items-center gap-2">
                                <span className="font-medium text-slate-600">Search:</span>
                                <div className="relative">
                                    <input
                                        type="text"
                                        placeholder="Name, code (DOC-001), phone..."
                                        value={search}
                                        onChange={(e) => {
                                            setSearch(e.target.value);
                                            setPage(1);
                                        }}
                                        className="border border-slate-300 rounded px-2 py-1 pr-6 text-xs bg-white text-slate-800 w-64 focus:outline-teal-600 shadow-2xs"
                                    />
                                    {search && (
                                        <button
                                            type="button"
                                            onClick={() => { setSearch(''); setPage(1); }}
                                            className="absolute right-1.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
                                        >
                                            <X size={12} />
                                        </button>
                                    )}
                                </div>
                            </div>
                        </div>

                        {/* Table Container matching Manage OP */}
                        <div className="flex-1 min-h-0 bg-white border border-slate-300 rounded shadow-2xs flex flex-col overflow-hidden">
                            <div className="flex-1 min-h-0 overflow-auto">
                                <table className="w-full text-left text-xs border-collapse">
                                    {/* Header with Amber/Brown text matching Manage OP */}
                                    <thead className="bg-[#f8fafc] border-b border-slate-300 text-[#b45309] font-bold text-[11px] uppercase tracking-wider select-none sticky top-0 z-10 shadow-xs">
                                        <tr className="divide-x divide-slate-200">
                                            <th className="py-2.5 px-3 text-center whitespace-nowrap w-12">
                                                <div className="flex items-center justify-center gap-1">
                                                    <span>#</span>
                                                    <ArrowUpDown size={10} className="opacity-40" />
                                                </div>
                                            </th>
                                            <th className="py-2.5 px-3 whitespace-nowrap min-w-[110px]">
                                                <div className="flex items-center gap-1">
                                                    <span>Employee Code</span>
                                                    <ArrowUpDown size={10} className="opacity-40" />
                                                </div>
                                            </th>
                                            <th className="py-2.5 px-3 whitespace-nowrap min-w-[160px]">
                                                <div className="flex items-center gap-1">
                                                    <span>Staff Name</span>
                                                    <ArrowUpDown size={10} className="opacity-40" />
                                                </div>
                                            </th>
                                            <th className="py-2.5 px-3 whitespace-nowrap min-w-[130px]">
                                                <div className="flex items-center gap-1">
                                                    <span>Role / Designation</span>
                                                    <ArrowUpDown size={10} className="opacity-40" />
                                                </div>
                                            </th>
                                            <th className="py-2.5 px-3 whitespace-nowrap min-w-[140px]">
                                                <div className="flex items-center gap-1">
                                                    <span>Specialization / Dept</span>
                                                    <ArrowUpDown size={10} className="opacity-40" />
                                                </div>
                                            </th>
                                            <th className="py-2.5 px-3 whitespace-nowrap min-w-[120px]">
                                                <div className="flex items-center gap-1">
                                                    <span>Phone Number</span>
                                                    <ArrowUpDown size={10} className="opacity-40" />
                                                </div>
                                            </th>
                                            <th className="py-2.5 px-3 text-center whitespace-nowrap min-w-[90px]">
                                                <div className="flex items-center justify-center gap-1">
                                                    <span>Status</span>
                                                    <ArrowUpDown size={10} className="opacity-40" />
                                                </div>
                                            </th>
                                            <th className="py-2.5 px-3 whitespace-nowrap min-w-[110px]">
                                                <div className="flex items-center gap-1">
                                                    <span>Joining Date</span>
                                                    <ArrowUpDown size={10} className="opacity-40" />
                                                </div>
                                            </th>
                                            <th className="py-2.5 px-3 text-center whitespace-nowrap min-w-[160px] sticky right-0 bg-[#f8fafc] z-20 shadow-[-2px_0_4px_rgba(0,0,0,0.04)]">
                                                <span>Actions</span>
                                            </th>
                                        </tr>
                                    </thead>

                                    <tbody className="divide-y divide-slate-200 bg-white">
                                        {loading ? (
                                            Array.from({ length: 8 }).map((_, i) => (
                                                <tr key={i} className="divide-x divide-slate-100 animate-pulse">
                                                    <td className="py-2.5 px-3 text-center"><div className="h-3 bg-slate-200 rounded w-4 mx-auto" /></td>
                                                    <td className="py-2.5 px-3"><div className="h-4 bg-slate-200 rounded w-16" /></td>
                                                    <td className="py-2.5 px-3"><div className="h-4 bg-slate-200 rounded w-32" /></td>
                                                    <td className="py-2.5 px-3"><div className="h-4 bg-slate-200 rounded w-20" /></td>
                                                    <td className="py-2.5 px-3"><div className="h-4 bg-slate-200 rounded w-20" /></td>
                                                    <td className="py-2.5 px-3"><div className="h-4 bg-slate-200 rounded w-20" /></td>
                                                    <td className="py-2.5 px-3 text-center"><div className="h-4 bg-slate-200 rounded w-14 mx-auto" /></td>
                                                    <td className="py-2.5 px-3"><div className="h-4 bg-slate-200 rounded w-16" /></td>
                                                    <td className="py-2.5 px-3 text-center sticky right-0 bg-white"><div className="h-5 bg-slate-200 rounded w-28 mx-auto" /></td>
                                                </tr>
                                            ))
                                        ) : employees.length === 0 ? (
                                            <tr>
                                                <td colSpan={9} className="py-12 text-center text-slate-500 font-medium">
                                                    <p className="text-sm font-bold text-slate-700">No Employees Found</p>
                                                    <p className="text-xs text-slate-500 mt-1">
                                                        {search || typeFilter !== 'all' || statusFilter !== 'all'
                                                            ? 'No staff members matched your filter criteria.'
                                                            : 'No employee records found in system.'}
                                                    </p>
                                                </td>
                                            </tr>
                                        ) : (
                                            employees.map((employee, index) => {
                                                const rowNum = (page - 1) * pageSize + index + 1;
                                                const isEven = index % 2 === 1;

                                                return (
                                                    <tr
                                                        key={employee.id}
                                                        className={`divide-x divide-slate-100 transition-colors ${
                                                            isEven ? 'bg-slate-50/50' : 'bg-white'
                                                        } hover:bg-amber-50/20`}
                                                    >
                                                        <td className="py-2.5 px-3 text-center font-mono text-[11px] font-semibold text-slate-500">
                                                            {rowNum}
                                                        </td>

                                                        <td className="py-2.5 px-3 whitespace-nowrap">
                                                            <button
                                                                type="button"
                                                                onClick={() => handleView(employee.id)}
                                                                className="font-mono font-bold text-blue-800 bg-blue-50 hover:bg-blue-100 border border-blue-200 px-2 py-0.5 rounded text-xs transition shadow-2xs cursor-pointer"
                                                            >
                                                                {employee.employeeCode}
                                                            </button>
                                                        </td>

                                                        <td className="py-2.5 px-3 whitespace-nowrap">
                                                            <button
                                                                type="button"
                                                                onClick={() => handleView(employee.id)}
                                                                className="text-left font-bold text-slate-900 hover:text-blue-700 transition cursor-pointer block"
                                                            >
                                                                {employee.employeeType === 'DOCTOR' ? 'Dr. ' : ''}{employee.firstName} {employee.lastName}
                                                            </button>
                                                            {employee.email && (
                                                                <span className="text-[10px] text-slate-500 font-medium block">
                                                                    {employee.email}
                                                                </span>
                                                            )}
                                                        </td>

                                                        <td className="py-2.5 px-3 whitespace-nowrap">
                                                            <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-slate-100 text-slate-800 border border-slate-200">
                                                                {ALL_ROLE_OPTIONS.find(r => r.value === employee.employeeType)?.label.split(' (')[0] || employee.employeeType.replace(/_/g, ' ')}
                                                            </span>
                                                        </td>

                                                        <td className="py-2.5 px-3 whitespace-nowrap text-slate-700 font-medium">
                                                            {employee.specialization || '—'}
                                                        </td>

                                                        <td className="py-2.5 px-3 whitespace-nowrap font-mono text-slate-800 font-medium">
                                                            {employee.phone || '—'}
                                                        </td>

                                                        <td className="py-2.5 px-3 text-center whitespace-nowrap">
                                                            <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider border shadow-2xs ${
                                                                employee.employmentStatus === 'ACTIVE'
                                                                    ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                                                    : employee.employmentStatus === 'ON_LEAVE'
                                                                        ? 'bg-amber-50 text-amber-700 border-amber-200'
                                                                        : 'bg-rose-50 text-rose-700 border-rose-200'
                                                            }`}>
                                                                <span className={`w-1.5 h-1.5 rounded-full ${
                                                                    employee.employmentStatus === 'ACTIVE' ? 'bg-emerald-500' : employee.employmentStatus === 'ON_LEAVE' ? 'bg-amber-500' : 'bg-rose-500'
                                                                }`} />
                                                                <span>{employee.employmentStatus}</span>
                                                            </span>
                                                        </td>

                                                        <td className="py-2.5 px-3 whitespace-nowrap text-slate-600 font-medium text-[11px]">
                                                            {employee.dateOfJoining ? formatDate(employee.dateOfJoining) : '—'}
                                                        </td>

                                                        <td className="py-2.5 px-3 whitespace-nowrap text-center sticky right-0 bg-white z-10 shadow-[-2px_0_4px_rgba(0,0,0,0.04)]">
                                                            <div className="flex items-center justify-center gap-1.5">
                                                                <button
                                                                    type="button"
                                                                    onClick={() => handleView(employee.id)}
                                                                    className="px-2.5 py-1 bg-blue-50 hover:bg-blue-600 text-blue-700 hover:text-white rounded text-[11px] font-bold border border-blue-200 transition shadow-2xs flex items-center gap-1 cursor-pointer"
                                                                    title="View Profile"
                                                                >
                                                                    <Eye size={12} />
                                                                    <span>View</span>
                                                                </button>
                                                                <button
                                                                    type="button"
                                                                    onClick={() => handleEdit(employee.id, 1)}
                                                                    className="px-2 py-1 bg-slate-100 hover:bg-slate-700 text-slate-700 hover:text-white rounded text-[11px] font-bold border border-slate-300 transition shadow-2xs flex items-center gap-1 cursor-pointer"
                                                                    title="Edit Employee"
                                                                >
                                                                    <Edit2 size={12} />
                                                                    <span>Edit</span>
                                                                </button>
                                                                <button
                                                                    type="button"
                                                                    onClick={() => handleDelete(employee.id)}
                                                                    className="px-2 py-1 bg-rose-50 hover:bg-rose-600 text-rose-700 hover:text-white rounded text-[11px] font-bold border border-rose-200 transition shadow-2xs flex items-center gap-1 cursor-pointer"
                                                                    title="Delete Record"
                                                                >
                                                                    <Trash2 size={12} />
                                                                    <span>Delete</span>
                                                                </button>
                                                                {employee.employeeType === 'DOCTOR' ? (
                                                                    <button
                                                                        type="button"
                                                                        onClick={() => handleEdit(employee.id, 5)}
                                                                        className="p-1 bg-amber-50 hover:bg-amber-600 text-amber-800 hover:text-white rounded border border-amber-300 transition shadow-2xs flex items-center justify-center cursor-pointer"
                                                                        title="Doctor Availability Schedule"
                                                                    >
                                                                        <Calendar size={13} />
                                                                    </button>
                                                                ) : (
                                                                    <span className="w-[23px] inline-block" />
                                                                )}
                                                            </div>
                                                        </td>
                                                    </tr>
                                                );
                                            })
                                        )}
                                    </tbody>
                                </table>
                            </div>

                            {/* Pagination Toolbar matching Manage OP */}
                            <div className="bg-[#f8fafc] border-t border-slate-300 px-4 py-2 flex items-center justify-between text-xs text-slate-700 shrink-0">
                                <div>
                                    Showing {employees.length > 0 ? (page - 1) * pageSize + 1 : 0} to{' '}
                                    {Math.min(page * pageSize, total)} of {total} entries
                                </div>

                                <div className="flex items-center gap-1">
                                    <button
                                        type="button"
                                        onClick={() => setPage((p) => Math.max(1, p - 1))}
                                        disabled={page <= 1}
                                        className="px-2.5 py-1 bg-white border border-slate-300 rounded hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer font-semibold shadow-2xs"
                                    >
                                        Previous
                                    </button>

                                    <span className="px-2.5 py-1 bg-teal-50 border border-teal-200 text-teal-800 rounded font-bold shadow-2xs">
                                        {page} / {totalPages}
                                    </span>

                                    <button
                                        type="button"
                                        onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                                        disabled={page >= totalPages}
                                        className="px-2.5 py-1 bg-white border border-slate-300 rounded hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer font-semibold shadow-2xs"
                                    >
                                        Next
                                    </button>
                                </div>
                            </div>
                        </div>
                    </>
                )}

                {/* View Details Modal */}
                {selectedEmployeeId && (
                    <EmployeeDetailsModal
                        employeeId={selectedEmployeeId}
                        onClose={handleModalClose}
                        onEdit={() => handleEdit(selectedEmployeeId, 1)}
                    />
                )}

                {/* Delete Confirmation Modal */}
                <ConfirmDialog
                    isOpen={!!employeeToDelete}
                    title="Delete Employee"
                    message="Are you sure you want to delete this employee? This action cannot be undone."
                    onConfirm={confirmDelete}
                    onCancel={() => setEmployeeToDelete(null)}
                    isLoading={isDeleting}
                />
            </main>
        </div>
    );
}

export default function EmployeesPage() {
    return (
        <Suspense fallback={
            <div className="h-screen bg-[#f8fafc] text-slate-900 flex flex-col font-sans">
                <StandardHeader />
                <div className="flex-1 flex items-center justify-center text-xs font-bold text-slate-500 uppercase tracking-widest">
                    Loading Staff Management...
                </div>
            </div>
        }>
            <EmployeesContent />
        </Suspense>
    );
}
