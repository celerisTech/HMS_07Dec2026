'use client';
import { useState, useEffect, useMemo, Fragment } from 'react';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';
import {
    User, Users, Shield, Key, Mail, Phone, Trash2, Edit2, Plus,
    ArrowLeft, UserPlus, UserCheck, UserX, Search,
    Eye, EyeOff, Building2, Check, Layers, ShieldCheck,
    Calendar, ArrowUpDown, Printer, X, RefreshCw,
    ExternalLink, Sparkles, Filter
} from 'lucide-react';
import Link from 'next/link';
import StandardHeader from '@/app/components/StandardHeader';
import { formatDate } from '@/lib/utils/format';
import ConfirmDialog from '@/app/components/ConfirmDialog';
import AddRoleModal from '@/app/components/users/AddRoleModal';
import {
    APP_MODULES,
    DEFAULT_ROLE_PERMISSIONS,
    PermissionMatrix,
    ModulePermission,
    AppPermissionModule,
    ROLE_GROUPS,
    ALL_ROLE_OPTIONS,
    RoleOptionGroup,
    CustomRole,
    mergeRoleGroups,
} from '@/lib/permissions';
import { hmsStore } from '@/lib/services/store.service';

export interface UserManagementContentProps {
    embedded?: boolean;
    initialMode?: 'list' | 'create' | 'edit' | 'role_matrix';
    initialRoleForMatrix?: string;
}

export default function UserManagementContent(props?: UserManagementContentProps) {
    const embedded = Boolean(props?.embedded);
    const router = useRouter();
    const [viewMode, setViewMode] = useState<'list' | 'create' | 'edit' | 'role_matrix'>(props?.initialMode || 'list');
    const [selectedRoleForMatrix, setSelectedRoleForMatrix] = useState<string>(props?.initialRoleForMatrix || 'FRONT_DESK');
    const [storedRolePerms, setStoredRolePerms] = useState<Record<string, PermissionMatrix>>({});
    const [roleMatrixForm, setRoleMatrixForm] = useState<PermissionMatrix>({});
    const [syncUsersWithRole, setSyncUsersWithRole] = useState(true);
    const [isSavingRoleMatrix, setIsSavingRoleMatrix] = useState(false);
    const [isLoading, setIsLoading] = useState(false);
    const [users, setUsers] = useState<any[]>([]);
    const [searchTerm, setSearchTerm] = useState('');
    const [showPassword, setShowPassword] = useState(false);
    const [onlyShowActive, setOnlyShowActive] = useState(false);

    // Dynamic Pagination
    const [currentPage, setCurrentPage] = useState(1);
    const [pageSize, setPageSize] = useState(20);

    const [formData, setFormData] = useState({
        username: '',
        password: '',
        fullName: '',
        phone: '',
        email: '',
        role: 'EMPLOYEE' as 'DOCTOR' | 'EMPLOYEE' | 'ADMIN' | 'CASHIER',
        privilege: 'NURSE' as any,
        branch: 'All Branches (Full Access)',
        permissions: {} as PermissionMatrix,
    });

    const [editingUser, setEditingUser] = useState<any | null>(null);
    const [userToDelete, setUserToDelete] = useState<string | null>(null);
    const [isDeleting, setIsDeleting] = useState(false);

    const [roleGroups, setRoleGroups] = useState<RoleOptionGroup[]>(ROLE_GROUPS);
    const [customRoles, setCustomRoles] = useState<CustomRole[]>([]);
    const [categories, setCategories] = useState<string[]>(ROLE_GROUPS.map(g => g.category));
    const [showAddRoleModal, setShowAddRoleModal] = useState(false);
    const [selectedCategoryTab, setSelectedCategoryTab] = useState<string>('ALL');
    const [moduleFilterQuery, setModuleFilterQuery] = useState<string>('');

    const allRoleOptions = roleGroups.flatMap((g) => g.options);

    useEffect(() => {
        if (props?.initialMode) {
            setViewMode(props.initialMode);
        }
        if (props?.initialRoleForMatrix) {
            setSelectedRoleForMatrix(props.initialRoleForMatrix);
        }
    }, [props?.initialMode, props?.initialRoleForMatrix]);

    const fetchRolePermissions = async () => {
        try {
            const res = await fetch('/api/roles/permissions');
            const data = await res.json();
            if (data.success && data.permissions) {
                setStoredRolePerms(data.permissions);
            }
        } catch (error) {
            console.error('Error fetching stored role permissions:', error);
        }
    };

    const fetchRoles = async () => {
        try {
            const res = await fetch('/api/roles');
            const data = await res.json();
            if (data.success && data.roleGroups) {
                setRoleGroups(data.roleGroups);
                setCustomRoles(data.customRoles || []);
                setCategories(data.categories || Array.from(new Set(data.roleGroups.map((g: any) => g.category))));
            }
        } catch (error) {
            console.error('Error fetching custom roles:', error);
        }
    };

    const fetchUsers = async (showSpinner = false) => {
        try {
            if (showSpinner) setIsLoading(true);
            const res = await fetch('/api/auth/register');
            const data = await res.json();
            if (Array.isArray(data)) {
                setUsers(data);
                hmsStore.set('users_list', data, 60000);
            }
        } catch (error) {
            console.error('Error fetching users:', error);
        } finally {
            setIsLoading(false);
        }
    };

    useEffect(() => {
        const cached = hmsStore.get<any[]>('users_list');
        if (cached && cached.length > 0) {
            setUsers(cached);
            fetchUsers(false);
        } else {
            fetchUsers(true);
        }
        fetchRoles();
        fetchRolePermissions();
    }, []);

    // Reset pagination to first page when search changes
    useEffect(() => {
        setCurrentPage(1);
    }, [searchTerm, pageSize]);

    // Update role matrix form when selected role or stored permissions change
    useEffect(() => {
        const matrix = storedRolePerms[selectedRoleForMatrix] || getPermissionsForRole(selectedRoleForMatrix);
        setRoleMatrixForm(JSON.parse(JSON.stringify(matrix)));
    }, [selectedRoleForMatrix, storedRolePerms]);

    // Create a blank/default permissions map for a role
    const getPermissionsForRole = (roleKey: string): PermissionMatrix => {
        if (storedRolePerms[roleKey]) {
            return JSON.parse(JSON.stringify(storedRolePerms[roleKey]));
        }
        const alias = roleKey === 'FRONT_DESK' ? 'RECEPTIONIST' : (roleKey === 'RECEPTIONIST' ? 'FRONT_DESK' : roleKey);
        if (storedRolePerms[alias]) {
            return JSON.parse(JSON.stringify(storedRolePerms[alias]));
        }
        const customRole = customRoles.find(r => r.value === roleKey);
        const templateKey = customRole?.copyPermissionsFrom || customRole?.baseRole || roleKey;
        const preset = storedRolePerms[templateKey] || DEFAULT_ROLE_PERMISSIONS[roleKey] || DEFAULT_ROLE_PERMISSIONS[templateKey] || {};
        const matrix: PermissionMatrix = {};
        APP_MODULES.forEach((mod) => {
            matrix[mod.id] = preset[mod.id]
                ? { ...preset[mod.id] }
                : { view: false, create: false, edit: false, delete: false };
        });
        return matrix;
    };

    const handleOpenCreate = () => {
        const defaultPriv = 'NURSE';
        const initialPerms = getPermissionsForRole(defaultPriv);

        setFormData({
            username: '',
            password: '',
            fullName: '',
            phone: '',
            email: '',
            role: 'EMPLOYEE',
            privilege: defaultPriv,
            branch: 'All Branches (Full Access)',
            permissions: initialPerms,
        });
        setEditingUser(null);
        setShowPassword(false);
        setViewMode('create');
    };

    const handleEditClick = (user: any) => {
        setEditingUser(user);

        let parsedPerms: PermissionMatrix = {};
        if (user.permissions) {
            try {
                parsedPerms = typeof user.permissions === 'string'
                    ? JSON.parse(user.permissions)
                    : user.permissions;
            } catch (e) {
                parsedPerms = {};
            }
        }

        const fallbackPreset = DEFAULT_ROLE_PERMISSIONS[user.privilege] || DEFAULT_ROLE_PERMISSIONS[user.role] || {};

        const finalPerms: PermissionMatrix = {};
        APP_MODULES.forEach((mod) => {
            if (parsedPerms[mod.id]) {
                finalPerms[mod.id] = { ...parsedPerms[mod.id] };
            } else if (fallbackPreset[mod.id]) {
                finalPerms[mod.id] = { ...fallbackPreset[mod.id] };
            } else {
                finalPerms[mod.id] = { view: false, create: false, edit: false, delete: false };
            }
        });

        setFormData({
            username: user.username,
            password: user.plainPassword || 'hms123',
            fullName: user.fullName || '',
            phone: user.phone || '',
            email: user.email || '',
            role: user.role,
            privilege: user.privilege || 'NURSE',
            branch: user.branch || 'All Branches (Full Access)',
            permissions: finalPerms,
        });
        setShowPassword(false);
        setViewMode('edit');
    };

    const handleRoleChange = (newPriv: string) => {
        const customRole = customRoles.find(r => r.value === newPriv);
        let newRole: 'ADMIN' | 'DOCTOR' | 'CASHIER' | 'EMPLOYEE' = 'EMPLOYEE';
        if (customRole?.baseRole) {
            newRole = customRole.baseRole;
        } else if (newPriv === 'ADMIN') newRole = 'ADMIN';
        else if (newPriv === 'DOCTOR') newRole = 'DOCTOR';
        else if (newPriv === 'CASHIER') newRole = 'CASHIER';

        const newPerms = getPermissionsForRole(newPriv);

        setFormData(prev => ({
            ...prev,
            privilege: newPriv,
            role: newRole,
            permissions: newPerms,
        }));
    };

    // Permission Matrix Toggles
    const togglePermission = (moduleId: string, action: 'view' | 'create' | 'edit' | 'delete') => {
        setFormData(prev => {
            const currentMod = prev.permissions[moduleId] || { view: false, create: false, edit: false, delete: false };
            return {
                ...prev,
                permissions: {
                    ...prev.permissions,
                    [moduleId]: {
                        ...currentMod,
                        [action]: !currentMod[action],
                    },
                },
            };
        });
    };

    const toggleRow = (moduleId: string) => {
        setFormData(prev => {
            const cur = prev.permissions[moduleId] || { view: false, create: false, edit: false, delete: false };
            const allChecked = cur.view && cur.create && cur.edit && cur.delete;
            const target = !allChecked;
            return {
                ...prev,
                permissions: {
                    ...prev.permissions,
                    [moduleId]: {
                        view: target,
                        create: target,
                        edit: target,
                        delete: target,
                    },
                },
            };
        });
    };

    const toggleColumn = (action: 'view' | 'create' | 'edit' | 'delete') => {
        setFormData(prev => {
            const allChecked = APP_MODULES.every(m => prev.permissions[m.id]?.[action]);
            const target = !allChecked;
            const updated = { ...prev.permissions };
            APP_MODULES.forEach(m => {
                updated[m.id] = {
                    ...(updated[m.id] || { view: false, create: false, edit: false, delete: false }),
                    [action]: target,
                };
            });
            return {
                ...prev,
                permissions: updated,
            };
        });
    };

    const toggleCategory = (catName: string) => {
        const catMods = APP_MODULES.filter(m => m.category === catName);
        const allChecked = catMods.every(m => {
            const p = formData.permissions[m.id];
            return p?.view && p?.create && p?.edit && p?.delete;
        });
        const target = !allChecked;
        setFormData(prev => {
            const updated = { ...prev.permissions };
            catMods.forEach(m => {
                updated[m.id] = {
                    view: target,
                    create: target,
                    edit: target,
                    delete: target,
                };
            });
            return { ...prev, permissions: updated };
        });
    };

    const isCategoryAllChecked = (catName: string) => {
        const catMods = APP_MODULES.filter(m => m.category === catName);
        return catMods.length > 0 && catMods.every(m => {
            const p = formData.permissions[m.id];
            return p?.view && p?.create && p?.edit && p?.delete;
        });
    };

    const isCategorySomeChecked = (catName: string) => {
        const catMods = APP_MODULES.filter(m => m.category === catName);
        return catMods.some(m => {
            const p = formData.permissions[m.id];
            return p?.view || p?.create || p?.edit || p?.delete;
        });
    };

    const applyQuickPreset = (rolePresetKey: string) => {
        const preset = DEFAULT_ROLE_PERMISSIONS[rolePresetKey];
        if (preset) {
            setFormData(prev => ({
                ...prev,
                permissions: JSON.parse(JSON.stringify(preset)),
            }));
            toast.success(`Applied ${rolePresetKey} permission template`);
        }
    };

    const clearAllPermissions = () => {
        const cleared: PermissionMatrix = {};
        APP_MODULES.forEach(m => {
            cleared[m.id] = { view: false, create: false, edit: false, delete: false };
        });
        setFormData(prev => ({ ...prev, permissions: cleared }));
        toast.info('Cleared all permissions');
    };

    const toggleAllModules = () => {
        setFormData(prev => {
            const allChecked = APP_MODULES.every(m => {
                const c = prev.permissions[m.id];
                return c?.view && c?.create && c?.edit && c?.delete;
            });
            const target = !allChecked;
            const updated: PermissionMatrix = {};
            APP_MODULES.forEach(m => {
                updated[m.id] = {
                    view: target,
                    create: target,
                    edit: target,
                    delete: target,
                };
            });
            return {
                ...prev,
                permissions: updated,
            };
        });
    };

    const usersWithSelectedRole = useMemo(() => {
        const alias = selectedRoleForMatrix === 'FRONT_DESK' ? 'RECEPTIONIST' : (selectedRoleForMatrix === 'RECEPTIONIST' ? 'FRONT_DESK' : selectedRoleForMatrix);
        return users.filter(u => u.privilege === selectedRoleForMatrix || u.privilege === alias || u.role === selectedRoleForMatrix);
    }, [users, selectedRoleForMatrix]);

    const toggleRoleMatrixPermission = (moduleId: string, action: 'view' | 'create' | 'edit' | 'delete') => {
        setRoleMatrixForm(prev => {
            const currentMod = prev[moduleId] || { view: false, create: false, edit: false, delete: false };
            return {
                ...prev,
                [moduleId]: {
                    ...currentMod,
                    [action]: !currentMod[action],
                },
            };
        });
    };

    const toggleRoleMatrixRow = (moduleId: string) => {
        setRoleMatrixForm(prev => {
            const cur = prev[moduleId] || { view: false, create: false, edit: false, delete: false };
            const allChecked = cur.view && cur.create && cur.edit && cur.delete;
            const target = !allChecked;
            return {
                ...prev,
                [moduleId]: {
                    view: target,
                    create: target,
                    edit: target,
                    delete: target,
                },
            };
        });
    };

    const toggleRoleMatrixColumn = (action: 'view' | 'create' | 'edit' | 'delete') => {
        setRoleMatrixForm(prev => {
            const allChecked = APP_MODULES.every(m => prev[m.id]?.[action]);
            const target = !allChecked;
            const updated = { ...prev };
            APP_MODULES.forEach(m => {
                updated[m.id] = {
                    ...(updated[m.id] || { view: false, create: false, edit: false, delete: false }),
                    [action]: target,
                };
            });
            return updated;
        });
    };

    const toggleRoleMatrixCategory = (catName: string) => {
        const catMods = APP_MODULES.filter(m => m.category === catName);
        const allChecked = catMods.every(m => {
            const p = roleMatrixForm[m.id];
            return p?.view && p?.create && p?.edit && p?.delete;
        });
        const target = !allChecked;
        setRoleMatrixForm(prev => {
            const updated = { ...prev };
            catMods.forEach(m => {
                updated[m.id] = {
                    view: target,
                    create: target,
                    edit: target,
                    delete: target,
                };
            });
            return updated;
        });
    };

    const isRoleCategoryAllChecked = (catName: string) => {
        const catMods = APP_MODULES.filter(m => m.category === catName);
        return catMods.length > 0 && catMods.every(m => {
            const p = roleMatrixForm[m.id];
            return p?.view && p?.create && p?.edit && p?.delete;
        });
    };

    const isRoleColChecked = (action: 'view' | 'create' | 'edit' | 'delete') =>
        APP_MODULES.length > 0 && APP_MODULES.every(m => roleMatrixForm[m.id]?.[action]);

    const isRoleAllChecked = APP_MODULES.length > 0 && APP_MODULES.every(m => {
        const c = roleMatrixForm[m.id];
        return c?.view && c?.create && c?.edit && c?.delete;
    });

    const handleSaveRoleMatrix = async () => {
        setIsSavingRoleMatrix(true);
        try {
            const res = await fetch('/api/roles/permissions', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    role: selectedRoleForMatrix,
                    permissions: roleMatrixForm,
                    syncExistingUsers: syncUsersWithRole,
                }),
            });
            const data = await res.json();
            if (res.ok && data.success) {
                toast.success(
                    syncUsersWithRole
                        ? `Role master updated! Synced to ${data.updatedUsersCount || 0} existing account(s). New accounts will inherit this setup.`
                        : 'Role master permissions saved! All future accounts created with this role will inherit this setup.'
                );
                await fetchRolePermissions();
                await fetchUsers(false);
            } else {
                toast.error(data.error || 'Failed to save role permissions');
            }
        } catch (err: any) {
            toast.error('An error occurred while saving role permissions');
        } finally {
            setIsSavingRoleMatrix(false);
        }
    };

    const handleResetRoleMatrixToFactory = () => {
        const defaultPerms = DEFAULT_ROLE_PERMISSIONS[selectedRoleForMatrix] || {};
        const resetMatrix: PermissionMatrix = {};
        APP_MODULES.forEach(m => {
            resetMatrix[m.id] = defaultPerms[m.id]
                ? { ...defaultPerms[m.id] }
                : { view: false, create: false, edit: false, delete: false };
        });
        setRoleMatrixForm(resetMatrix);
        toast.info(`Reset to default factory template for ${selectedRoleForMatrix}`);
    };

    const handleSelectAllRoleMatrix = () => {
        const target = !isRoleAllChecked;
        const updated: PermissionMatrix = {};
        APP_MODULES.forEach(m => {
            updated[m.id] = {
                view: target,
                create: target,
                edit: target,
                delete: target,
            };
        });
        setRoleMatrixForm(updated);
    };

    const handleClearAllRoleMatrix = () => {
        const updated: PermissionMatrix = {};
        APP_MODULES.forEach(m => {
            updated[m.id] = { view: false, create: false, edit: false, delete: false };
        });
        setRoleMatrixForm(updated);
        toast.info('Cleared all permissions for this role');
    };

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        const cleanPhone = formData.phone ? formData.phone.trim().replace(/\D/g, '') : '';
        if (cleanPhone.length !== 10) {
            toast.error('A valid 10-digit mobile number is compulsory');
            return;
        }

        setIsLoading(true);
        try {
            if (editingUser) {
                const updatePayload: any = {
                    username: formData.username,
                    fullName: formData.fullName,
                    phone: cleanPhone,
                    email: formData.email,
                    role: formData.role,
                    privilege: formData.privilege,
                    branch: formData.branch,
                    permissions: formData.permissions,
                };
                if (formData.password.trim() !== '') {
                    updatePayload.password = formData.password;
                }
                const res = await fetch(`/api/users/${editingUser.id}`, {
                    method: 'PATCH',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify(updatePayload),
                });
                const data = await res.json();
                if (res.ok) {
                    toast.success('User and permissions updated successfully!');
                    setViewMode('list');
                    fetchUsers();
                } else {
                    toast.error(data.error || 'Failed to update user');
                }
            } else {
                const res = await fetch('/api/auth/register', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify(formData),
                });
                const data = await res.json();
                if (res.ok) {
                    toast.success('User account created with access permissions!');
                    setViewMode('list');
                    fetchUsers();
                } else {
                    toast.error(data.error || 'Failed to create user');
                }
            }
        } catch (error) {
            toast.error('An error occurred while saving user account');
        } finally {
            setIsLoading(false);
        }
    };

    const toggleStatus = async (userId: string, currentStatus: boolean) => {
        try {
            const res = await fetch(`/api/users/${userId}`, {
                method: 'PATCH',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ isActive: !currentStatus }),
            });
            if (res.ok) {
                toast.success('Status updated');
                fetchUsers();
            }
        } catch (error) {
            toast.error('Failed to update status');
        }
    };

    const deleteUser = async () => {
        if (!userToDelete) return;

        setIsDeleting(true);
        try {
            const res = await fetch(`/api/users/${userToDelete}`, {
                method: 'DELETE',
            });
            if (res.ok) {
                toast.success('User deleted');
                fetchUsers();
            } else {
                toast.error('Failed to delete user');
            }
        } catch (error) {
            toast.error('Failed to delete user');
        } finally {
            setIsDeleting(false);
            setUserToDelete(null);
        }
    };

    // Role badge styles matching Manage OP perfectly
    const getRoleBadgeStyle = (privilege: string, role: string) => {
        const found = allRoleOptions.find(r => r.value === privilege || r.value === role);
        const label = found ? found.label.split(' (')[0] : (privilege ? privilege.replace(/_/g, ' ') : (role || 'Staff'));

        const key = (privilege || role || '').toUpperCase();
        if (key === 'ADMIN') return { label, bg: 'bg-blue-50 text-blue-700 border-blue-200' };
        if (key === 'DOCTOR') return { label, bg: 'bg-purple-50 text-purple-700 border-purple-200' };
        if (key === 'NURSE') return { label, bg: 'bg-sky-50 text-sky-700 border-sky-200' };
        if (key === 'FRONT_DESK') return { label, bg: 'bg-teal-50 text-teal-700 border-teal-200' };
        if (['CASHIER', 'BILLING_CLERK', 'ACCOUNTANT'].includes(key)) return { label, bg: 'bg-violet-50 text-violet-700 border-violet-200' };
        if (key.startsWith('LAB_')) return { label, bg: 'bg-cyan-50 text-cyan-700 border-cyan-200' };
        if (key === 'WARD_MANAGEMENT') return { label, bg: 'bg-indigo-50 text-indigo-700 border-indigo-200' };
        if (key === 'ASSET_MANAGEMENT') return { label, bg: 'bg-emerald-50 text-emerald-700 border-emerald-200' };
        if (key === 'PHARMACIST') return { label, bg: 'bg-pink-50 text-pink-700 border-pink-200' };
        return { label, bg: 'bg-slate-50 text-slate-600 border-slate-200' };
    };

    const filteredUsers = users.filter(u =>
        u.username.toLowerCase().includes(searchTerm.toLowerCase()) ||
        (u.fullName && u.fullName.toLowerCase().includes(searchTerm.toLowerCase())) ||
        (u.email && u.email.toLowerCase().includes(searchTerm.toLowerCase())) ||
        (u.privilege && u.privilege.toLowerCase().includes(searchTerm.toLowerCase()))
    );

    const totalPages = Math.ceil(filteredUsers.length / pageSize) || 1;
    const paginatedUsers = filteredUsers.slice(
        (currentPage - 1) * pageSize,
        currentPage * pageSize
    );

    const categoriesList = useMemo(() => {
        return Array.from(new Set(APP_MODULES.map(m => m.category)));
    }, []);

    const filteredModules = useMemo(() => {
        return APP_MODULES.filter(m => {
            if (selectedCategoryTab !== 'ALL' && m.category !== selectedCategoryTab) {
                return false;
            }
            if (onlyShowActive) {
                const p = viewMode === 'role_matrix' ? roleMatrixForm[m.id] : formData.permissions[m.id];
                if (!p || (!p.view && !p.create && !p.edit && !p.delete)) return false;
            }
            if (moduleFilterQuery.trim()) {
                const q = moduleFilterQuery.toLowerCase();
                const matchName = m.name.toLowerCase().includes(q);
                const matchRoute = (m.route || '').toLowerCase().includes(q);
                const matchDesc = m.description.toLowerCase().includes(q);
                const matchCat = m.category.toLowerCase().includes(q);
                const matchBadge = (m.badge || '').toLowerCase().includes(q);
                return matchName || matchRoute || matchDesc || matchCat || matchBadge;
            }
            return true;
        });
    }, [selectedCategoryTab, onlyShowActive, moduleFilterQuery, formData.permissions, roleMatrixForm, viewMode]);

    const groupedModules = useMemo(() => {
        const groups: Record<string, typeof APP_MODULES> = {};
        filteredModules.forEach(m => {
            if (!groups[m.category]) groups[m.category] = [];
            groups[m.category].push(m);
        });
        return groups;
    }, [filteredModules]);

    const allModulesChecked = APP_MODULES.length > 0 && APP_MODULES.every(m => {
        const c = formData.permissions[m.id];
        return c?.view && c?.create && c?.edit && c?.delete;
    });

    const isColChecked = (action: 'view' | 'create' | 'edit' | 'delete') =>
        APP_MODULES.length > 0 && APP_MODULES.every(m => formData.permissions[m.id]?.[action]);

    const mainContent = (
        <div className="flex-1 min-h-0 flex flex-col space-y-2 overflow-hidden">
            <ConfirmDialog
                isOpen={!!userToDelete}
                title="Delete User Account"
                message="Are you sure you want to permanently delete this user account? This cannot be undone."
                onConfirm={deleteUser}
                onCancel={() => setUserToDelete(null)}
                isLoading={isDeleting}
            />

            {/* ========================================================================= */}
            {/* 1. MASTER ROLE PERMISSIONS MATRIX VIEW                                    */}
            {/* ========================================================================= */}
            {viewMode === 'role_matrix' ? (
                <div className="flex-1 min-h-0 bg-white border border-slate-300 rounded shadow-2xs flex flex-col overflow-hidden">
                    {/* Top Action Header */}
                    <div className="px-4 py-2.5 border-b border-slate-300 flex items-center justify-between bg-[#f8fafc] shrink-0">
                        <div className="flex items-center gap-2">
                            <ShieldCheck className="w-5 h-5 text-teal-600" />
                            <div>
                                <h2 className="text-xs font-bold tracking-wider text-slate-900 uppercase">
                                    Master Role Permissions Matrix
                                </h2>
                                <p className="text-[11px] text-slate-500 font-medium">
                                    Configure master permissions by role. Once saved, all future accounts created with this role inherit this setup automatically.
                                </p>
                            </div>
                        </div>
                        <div className="flex items-center gap-2">
                            <button
                                type="button"
                                onClick={() => setViewMode('list')}
                                className="text-xs font-bold text-slate-700 hover:text-slate-900 bg-white hover:bg-slate-100 px-3 py-1.5 rounded border border-slate-300 transition-colors uppercase tracking-wider flex items-center gap-1.5 cursor-pointer shadow-2xs"
                            >
                                <ArrowLeft size={13} />
                                <span>Back to User Accounts</span>
                            </button>
                        </div>
                    </div>

                    {/* Role Selection & Configuration Bar */}
                    <div className="bg-[#f0fdfa] border-b border-teal-200 p-3 sm:px-4 flex flex-wrap items-center justify-between gap-3 shrink-0">
                        <div className="flex items-center gap-3 flex-wrap">
                            <div className="flex items-center gap-2">
                                <label className="text-xs font-extrabold text-teal-950 uppercase tracking-wider whitespace-nowrap">
                                    Select Role:
                                </label>
                                <select
                                    value={selectedRoleForMatrix}
                                    onChange={(e) => setSelectedRoleForMatrix(e.target.value)}
                                    className="px-3 py-1.5 bg-white border-2 border-teal-600 rounded text-xs font-bold text-slate-900 focus:outline-teal-600 shadow-xs cursor-pointer min-w-[240px]"
                                >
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
                            </div>

                            <div className="flex items-center gap-2">
                                <span className="px-2.5 py-1 bg-white border border-teal-300 text-teal-800 rounded text-xs font-semibold shadow-2xs">
                                    👥 <strong>{usersWithSelectedRole.length}</strong> account(s) using this role
                                </span>
                                {usersWithSelectedRole.length > 0 && (
                                    <span className="text-[11px] text-slate-600 font-medium hidden md:inline">
                                        ({usersWithSelectedRole.map(u => u.username).join(', ')})
                                    </span>
                                )}
                            </div>
                        </div>

                        <div className="flex items-center gap-2.5 flex-wrap">
                            <label className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-800 bg-white px-2.5 py-1.5 rounded border border-teal-300 shadow-2xs cursor-pointer select-none">
                                <input
                                    type="checkbox"
                                    checked={syncUsersWithRole}
                                    onChange={(e) => setSyncUsersWithRole(e.target.checked)}
                                    className="w-4 h-4 rounded text-teal-600 focus:ring-teal-500 border-slate-300 cursor-pointer accent-teal-600"
                                />
                                <span>Sync to all {usersWithSelectedRole.length} existing account(s) on save</span>
                            </label>

                            <button
                                type="button"
                                onClick={handleSaveRoleMatrix}
                                disabled={isSavingRoleMatrix}
                                className="px-5 py-1.5 bg-[#0d9488] hover:bg-[#0f766e] text-white text-xs font-bold rounded shadow-xs transition-all active:scale-[0.99] disabled:opacity-50 flex items-center gap-1.5 cursor-pointer"
                            >
                                <ShieldCheck size={15} />
                                <span>{isSavingRoleMatrix ? 'Saving...' : 'Save Role Matrix'}</span>
                            </button>
                        </div>
                    </div>

                    {/* Department Navigation Strip */}
                    <div className="bg-white border-b border-slate-200 px-4 py-2 flex items-center gap-1 overflow-x-auto max-w-full text-xs shrink-0">
                        <button
                            type="button"
                            onClick={() => setSelectedCategoryTab('ALL')}
                            className={`px-2.5 py-0.5 text-[11px] font-bold rounded-full transition-colors whitespace-nowrap cursor-pointer shrink-0 border ${
                                selectedCategoryTab === 'ALL'
                                    ? 'bg-slate-800 text-white border-slate-800 shadow-2xs'
                                    : 'bg-white text-slate-700 hover:bg-slate-100 border-slate-300'
                            }`}
                        >
                            All ({APP_MODULES.length})
                        </button>
                            {categoriesList.map(cat => {
                                const count = APP_MODULES.filter(m => m.category === cat).length;
                                const isSelected = selectedCategoryTab === cat;
                                return (
                                    <button
                                        key={cat}
                                        type="button"
                                        onClick={() => setSelectedCategoryTab(cat)}
                                        className={`px-2.5 py-0.5 text-[11px] font-bold rounded-full transition-colors whitespace-nowrap cursor-pointer shrink-0 border ${
                                            isSelected
                                                ? 'bg-teal-600 text-white border-teal-600 shadow-2xs'
                                                : 'bg-white text-slate-700 hover:bg-teal-50 border-slate-300'
                                        }`}
                                    >
                                        <span>{cat}</span>
                                        <span className={`ml-1 text-[10px] px-1.5 py-0.2 rounded-full ${isSelected ? 'bg-teal-700 text-white' : 'bg-slate-100 text-slate-600'}`}>
                                            {count}
                                        </span>
                                    </button>
                                );
                            })}
                    </div>

                    {/* Search & Active Filter Strip */}
                    <div className="bg-[#f8fafc] border-b border-slate-200 px-4 py-2 flex items-center justify-between gap-2 shrink-0">
                        <div className="relative">
                            <Search size={12} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400" />
                            <input
                                type="text"
                                value={moduleFilterQuery}
                                onChange={(e) => setModuleFilterQuery(e.target.value)}
                                placeholder="Search screen, route (/op/register) or department..."
                                className="pl-7 pr-3 py-1 bg-white border border-slate-300 rounded text-xs text-slate-900 focus:outline-teal-600 placeholder:text-slate-400 w-64 sm:w-80"
                            />
                            {moduleFilterQuery && (
                                <button
                                    type="button"
                                    onClick={() => setModuleFilterQuery('')}
                                    className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
                                >
                                    <X size={12} />
                                </button>
                            )}
                        </div>

                        <label className="inline-flex items-center gap-1.5 text-[11px] font-bold text-slate-700 cursor-pointer select-none">
                            <input
                                type="checkbox"
                                checked={onlyShowActive}
                                onChange={(e) => setOnlyShowActive(e.target.checked)}
                                className="w-3.5 h-3.5 rounded text-teal-600 focus:ring-teal-500 border-slate-300 cursor-pointer accent-teal-600"
                            />
                            <span>SHOW ACTIVE PERMISSIONS ONLY</span>
                        </label>
                    </div>

                    {/* Matrix Table */}
                    <div className="flex-1 min-h-0 overflow-auto bg-white">
                        <table className="w-full text-left border-collapse text-xs">
                            <thead className="bg-[#f8fafc] border-b border-slate-300 text-slate-700 font-bold text-[11px] uppercase tracking-wider select-none sticky top-0 z-10 shadow-xs">
                                <tr>
                                    <th className="py-2.5 px-4 w-[52%]">
                                        <span>HOSPITAL MODULE & SCREEN NAVIGATION</span>
                                    </th>
                                    <th className="py-2.5 px-3 text-center w-[12%]">
                                        <div className="flex flex-col items-center justify-center gap-1 cursor-pointer">
                                            <span title="Can open / view this screen">VIEW</span>
                                            <input
                                                type="checkbox"
                                                checked={isRoleColChecked('view')}
                                                onChange={() => toggleRoleMatrixColumn('view')}
                                                title="Toggle VIEW across all modules"
                                                className="w-4 h-4 rounded text-teal-600 focus:ring-teal-500 border-slate-300 cursor-pointer accent-teal-600"
                                            />
                                        </div>
                                    </th>
                                    <th className="py-2.5 px-3 text-center w-[12%]">
                                        <div className="flex flex-col items-center justify-center gap-1 cursor-pointer">
                                            <span title="Can add new records / submit forms">CREATE</span>
                                            <input
                                                type="checkbox"
                                                checked={isRoleColChecked('create')}
                                                onChange={() => toggleRoleMatrixColumn('create')}
                                                title="Toggle CREATE across all modules"
                                                className="w-4 h-4 rounded text-teal-600 focus:ring-teal-500 border-slate-300 cursor-pointer accent-teal-600"
                                            />
                                        </div>
                                    </th>
                                    <th className="py-2.5 px-3 text-center w-[12%]">
                                        <div className="flex flex-col items-center justify-center gap-1 cursor-pointer">
                                            <span title="Can update existing entries">EDIT</span>
                                            <input
                                                type="checkbox"
                                                checked={isRoleColChecked('edit')}
                                                onChange={() => toggleRoleMatrixColumn('edit')}
                                                title="Toggle EDIT across all modules"
                                                className="w-4 h-4 rounded text-teal-600 focus:ring-teal-500 border-slate-300 cursor-pointer accent-teal-600"
                                            />
                                        </div>
                                    </th>
                                    <th className="py-2.5 px-3 text-center w-[12%]">
                                        <div className="flex flex-col items-center justify-center gap-1 cursor-pointer">
                                            <span title="Can delete or remove records">DELETE</span>
                                            <input
                                                type="checkbox"
                                                checked={isRoleColChecked('delete')}
                                                onChange={() => toggleRoleMatrixColumn('delete')}
                                                title="Toggle DELETE across all modules"
                                                className="w-4 h-4 rounded text-teal-600 focus:ring-teal-500 border-slate-300 cursor-pointer accent-teal-600"
                                            />
                                        </div>
                                    </th>
                                </tr>
                            </thead>

                            <tbody className="divide-y divide-slate-200 bg-white">
                                {Object.keys(groupedModules).length === 0 ? (
                                    <tr>
                                        <td colSpan={5} className="py-12 text-center text-slate-500 text-xs font-medium">
                                            No hospital modules match the selected filter criteria.
                                        </td>
                                    </tr>
                                ) : (
                                    Object.entries(groupedModules).map(([category, modules]) => {
                                        const catAllChecked = isRoleCategoryAllChecked(category);
                                        return (
                                            <Fragment key={`cat-frag-${category}`}>
                                                {/* Department / Category Section Header */}
                                                <tr key={`cat-${category}`} className="bg-slate-100/90 border-t-2 border-slate-300">
                                                    <td colSpan={5} className="py-2 px-4">
                                                        <div className="flex items-center justify-between">
                                                            <div className="flex items-center gap-2">
                                                                <span className="font-extrabold text-slate-800 text-xs uppercase tracking-wider">
                                                                    {category}
                                                                </span>
                                                                <span className="text-[10px] font-semibold px-2 py-0.2 rounded-full bg-white text-slate-600 border border-slate-200">
                                                                    {modules.length} {modules.length === 1 ? 'screen' : 'screens'}
                                                                </span>
                                                            </div>

                                                            <label className="inline-flex items-center gap-1.5 text-[11px] font-bold text-slate-700 cursor-pointer select-none bg-white px-2 py-0.5 rounded border border-slate-300 shadow-2xs hover:bg-slate-50">
                                                                <input
                                                                    type="checkbox"
                                                                    checked={catAllChecked}
                                                                    onChange={() => toggleRoleMatrixCategory(category)}
                                                                    className="w-3.5 h-3.5 rounded text-teal-600 focus:ring-teal-500 border-slate-300 cursor-pointer accent-teal-600"
                                                                />
                                                                <span>Select All in {category}</span>
                                                            </label>
                                                        </div>
                                                    </td>
                                                </tr>

                                                {/* Modules in this Department */}
                                                {modules.map((module) => {
                                                    const perm = roleMatrixForm[module.id] || {
                                                        view: false,
                                                        create: false,
                                                        edit: false,
                                                        delete: false,
                                                    };
                                                    const isRowAllChecked = perm.view && perm.create && perm.edit && perm.delete;
                                                    const isAnyChecked = perm.view || perm.create || perm.edit || perm.delete;

                                                    return (
                                                        <tr
                                                            key={module.id}
                                                            className={`transition-colors ${
                                                                isAnyChecked ? 'bg-teal-50/20 hover:bg-teal-50/40' : 'hover:bg-slate-50'
                                                            }`}
                                                        >
                                                            {/* Module Name & Details */}
                                                            <td className="py-2.5 px-4">
                                                                <div className="flex items-start gap-3">
                                                                    <input
                                                                        type="checkbox"
                                                                        checked={isRowAllChecked}
                                                                        onChange={() => toggleRoleMatrixRow(module.id)}
                                                                        title="Tick to enable/disable all permissions for this screen"
                                                                        className="w-4 h-4 rounded text-teal-600 focus:ring-teal-500 border-slate-300 cursor-pointer mt-0.5 accent-teal-600"
                                                                    />
                                                                    <div className="space-y-0.5">
                                                                        <div className="flex items-center gap-2 flex-wrap">
                                                                            <span className="font-bold text-slate-900 text-xs">
                                                                                {module.name}
                                                                            </span>
                                                                            {module.route && (
                                                                                <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-mono font-medium bg-teal-50 text-teal-700 border border-teal-200">
                                                                                    <ExternalLink size={10} className="shrink-0" />
                                                                                    {module.route}
                                                                                </span>
                                                                            )}
                                                                            {module.badge && (
                                                                                <span className="inline-flex items-center px-1.5 py-0.5 rounded text-[9px] font-bold uppercase tracking-wider bg-slate-100 text-slate-700 border border-slate-200">
                                                                                    {module.badge}
                                                                                </span>
                                                                            )}
                                                                        </div>
                                                                        <p className="text-[11px] text-slate-500 leading-relaxed">
                                                                            {module.description}
                                                                        </p>
                                                                    </div>
                                                                </div>
                                                            </td>

                                                            {/* VIEW Checkbox */}
                                                            <td className="py-2.5 px-3 text-center">
                                                                <input
                                                                    type="checkbox"
                                                                    checked={!!perm.view}
                                                                    onChange={() => toggleRoleMatrixPermission(module.id, 'view')}
                                                                    title={`View ${module.name}`}
                                                                    className="w-4 h-4 rounded text-teal-600 focus:ring-teal-500 border-slate-300 cursor-pointer accent-teal-600"
                                                                />
                                                            </td>

                                                            {/* CREATE Checkbox */}
                                                            <td className="py-2.5 px-3 text-center">
                                                                <input
                                                                    type="checkbox"
                                                                    checked={!!perm.create}
                                                                    onChange={() => toggleRoleMatrixPermission(module.id, 'create')}
                                                                    title={`Create in ${module.name}`}
                                                                    className="w-4 h-4 rounded text-teal-600 focus:ring-teal-500 border-slate-300 cursor-pointer accent-teal-600"
                                                                />
                                                            </td>

                                                            {/* EDIT Checkbox */}
                                                            <td className="py-2.5 px-3 text-center">
                                                                <input
                                                                    type="checkbox"
                                                                    checked={!!perm.edit}
                                                                    onChange={() => toggleRoleMatrixPermission(module.id, 'edit')}
                                                                    title={`Edit in ${module.name}`}
                                                                    className="w-4 h-4 rounded text-teal-600 focus:ring-teal-500 border-slate-300 cursor-pointer accent-teal-600"
                                                                />
                                                            </td>

                                                            {/* DELETE Checkbox */}
                                                            <td className="py-2.5 px-3 text-center">
                                                                <input
                                                                    type="checkbox"
                                                                    checked={!!perm.delete}
                                                                    onChange={() => toggleRoleMatrixPermission(module.id, 'delete')}
                                                                    title={`Delete in ${module.name}`}
                                                                    className="w-4 h-4 rounded text-teal-600 focus:ring-teal-500 border-slate-300 cursor-pointer accent-teal-600"
                                                                />
                                                            </td>
                                                        </tr>
                                                    );
                                                })}
                                            </Fragment>
                                        );
                                    })
                                )}
                            </tbody>
                        </table>
                    </div>

                    {/* Bottom Actions */}
                    <div className="flex items-center justify-between gap-3 p-3 px-4 border-t border-slate-300 bg-[#f8fafc] shrink-0">
                        <span className="text-xs text-slate-500 font-medium">
                            Changes saved to Master Role Matrix will apply to all future staff created with <strong>{selectedRoleForMatrix}</strong> role.
                        </span>
                        <div className="flex items-center gap-2">
                            <button
                                type="button"
                                onClick={() => setViewMode('list')}
                                className="px-4 py-1.5 bg-white hover:bg-slate-100 text-slate-700 text-xs font-semibold rounded border border-slate-300 transition-colors cursor-pointer shadow-2xs"
                            >
                                Back to Accounts
                            </button>
                            <button
                                type="button"
                                onClick={handleSaveRoleMatrix}
                                disabled={isSavingRoleMatrix}
                                className="px-6 py-1.5 bg-[#0d9488] hover:bg-[#0f766e] text-white text-xs font-bold rounded shadow-xs transition-all active:scale-[0.99] disabled:opacity-50 flex items-center gap-1.5 cursor-pointer"
                            >
                                <ShieldCheck size={14} />
                                <span>{isSavingRoleMatrix ? 'Saving...' : 'Save Role Matrix'}</span>
                            </button>
                        </div>
                    </div>
                </div>
            ) : viewMode !== 'list' ? (
                <div className="flex-1 min-h-0 bg-white border border-slate-300 rounded shadow-2xs flex flex-col overflow-hidden">
                    {/* Top Action Header */}
                    <div className="px-4 py-2.5 border-b border-slate-300 flex items-center justify-between bg-[#f8fafc] shrink-0">
                        <div className="flex items-center gap-2">
                            <Shield className="w-4 h-4 text-teal-600" />
                            <h2 className="text-xs font-bold tracking-wider text-slate-800 uppercase">
                                {editingUser ? 'Edit User Account & Permissions' : 'Create New User Account'}
                            </h2>
                        </div>
                        <button
                            type="button"
                            onClick={() => setViewMode('list')}
                            className="text-xs font-bold text-slate-700 hover:text-slate-900 bg-white hover:bg-slate-100 px-3 py-1 rounded border border-slate-300 transition-colors uppercase tracking-wider flex items-center gap-1.5 cursor-pointer shadow-2xs"
                        >
                            <ArrowLeft size={13} />
                            <span>Back to List</span>
                        </button>
                    </div>

                    <form onSubmit={handleSubmit} className="flex-1 min-h-0 overflow-y-auto p-4 sm:p-5 space-y-4">
                        {/* User Account Details Inputs */}
                        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                            {/* Row 1 */}
                            <div>
                                <label className="block text-[11px] font-bold text-slate-600 uppercase tracking-wider mb-1">
                                    Username / ID <span className="text-rose-500">*</span>
                                </label>
                                <input
                                    type="text"
                                    value={formData.username}
                                    onChange={(e) => setFormData({ ...formData, username: e.target.value })}
                                    placeholder="user123"
                                    required
                                    className="w-full px-3 py-1.5 bg-white border border-slate-300 rounded text-xs font-semibold text-slate-900 focus:outline-teal-600 shadow-2xs placeholder:text-slate-400"
                                />
                            </div>

                            <div>
                                <label className="block text-[11px] font-bold text-slate-600 uppercase tracking-wider mb-1">
                                    Login Password <span className="text-rose-500">*</span>
                                </label>
                                <div className="relative">
                                    <input
                                        type={showPassword ? 'text' : 'password'}
                                        value={formData.password}
                                        onChange={(e) => setFormData({ ...formData, password: e.target.value })}
                                        placeholder="••••••••"
                                        required
                                        className="w-full pl-3 pr-9 py-1.5 bg-white border border-slate-300 rounded text-xs font-semibold text-slate-900 focus:outline-teal-600 shadow-2xs placeholder:text-slate-400"
                                    />
                                    <button
                                        type="button"
                                        onClick={() => setShowPassword(!showPassword)}
                                        className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
                                    >
                                        {showPassword ? <EyeOff size={14} /> : <Eye size={14} />}
                                    </button>
                                </div>
                            </div>

                            <div>
                                <label className="block text-[11px] font-bold text-slate-600 uppercase tracking-wider mb-1">
                                    Full Name <span className="text-rose-500">*</span>
                                </label>
                                <input
                                    type="text"
                                    value={formData.fullName}
                                    onChange={(e) => setFormData({ ...formData, fullName: e.target.value })}
                                    placeholder="John Doe"
                                    required
                                    className="w-full px-3 py-1.5 bg-white border border-slate-300 rounded text-xs font-semibold text-slate-900 focus:outline-teal-600 shadow-2xs placeholder:text-slate-400"
                                />
                            </div>

                            {/* Row 2 */}
                            <div>
                                <label className="block text-[11px] font-bold text-slate-600 uppercase tracking-wider mb-1">
                                    Mobile Number <span className="text-rose-500">*</span>
                                </label>
                                <input
                                    type="tel"
                                    value={formData.phone}
                                    maxLength={10}
                                    onChange={(e) => setFormData({ ...formData, phone: e.target.value.replace(/\D/g, '').slice(0, 10) })}
                                    placeholder="10-digit mobile number"
                                    required
                                    className="w-full px-3 py-1.5 bg-white border border-slate-300 rounded text-xs font-semibold text-slate-900 focus:outline-teal-600 shadow-2xs placeholder:text-slate-400"
                                />
                            </div>

                            <div>
                                <label className="block text-[11px] font-bold text-slate-600 uppercase tracking-wider mb-1">
                                    Email Address
                                </label>
                                <input
                                    type="email"
                                    value={formData.email}
                                    onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                                    placeholder="email@example.com"
                                    className="w-full px-3 py-1.5 bg-white border border-slate-300 rounded text-xs font-semibold text-slate-900 focus:outline-teal-600 shadow-2xs placeholder:text-slate-400"
                                />
                            </div>

                            <div>
                                <label className="block text-[11px] font-bold text-slate-600 uppercase tracking-wider mb-1">
                                    User Role <span className="text-rose-500">*</span>
                                </label>
                                <div className="flex gap-1.5">
                                    <select
                                        value={formData.privilege}
                                        onChange={(e) => handleRoleChange(e.target.value)}
                                        className="w-full px-3 py-1.5 bg-white border border-slate-300 rounded text-xs font-semibold text-slate-900 focus:outline-teal-600 shadow-2xs"
                                    >
                                        {roleGroups.map((group) => (
                                            <optgroup key={group.category} label={group.category}>
                                                {group.options.map((opt) => (
                                                    <option key={opt.value} value={opt.value}>
                                                        {opt.label}
                                                    </option>
                                                ))}
                                            </optgroup>
                                        ))}
                                        {!allRoleOptions.some(o => o.value === formData.privilege) && formData.privilege && (
                                            <option value={formData.privilege}>
                                                {formData.privilege.replace(/_/g, ' ')}
                                            </option>
                                        )}
                                    </select>
                                    <button
                                        type="button"
                                        onClick={() => setShowAddRoleModal(true)}
                                        title="Add Custom Role"
                                        className="w-9 h-[34px] bg-[#ea580c] hover:bg-[#c2410c] text-white rounded flex items-center justify-center transition-colors shadow-2xs shrink-0 cursor-pointer"
                                    >
                                        <Plus className="w-4 h-4" />
                                    </button>
                                </div>
                            </div>

                            {/* Row 3 */}
                            <div className="md:col-span-3">
                                <label className="block text-[11px] font-bold text-slate-600 uppercase tracking-wider mb-1">
                                    Branch Assignment
                                </label>
                                <select
                                    value={formData.branch}
                                    onChange={(e) => setFormData({ ...formData, branch: e.target.value })}
                                    className="w-full md:w-1/3 px-3 py-1.5 bg-white border border-slate-300 rounded text-xs font-semibold text-slate-900 focus:outline-teal-600 shadow-2xs"
                                >
                                    <option value="All Branches (Full Access)">All Branches (Full Access)</option>
                                    <option value="Main Hospital Campus">Main Hospital Campus</option>
                                    <option value="Outpatient Annex Branch">Outpatient Annex Branch</option>
                                    <option value="Diagnostic Care Center">Diagnostic Care Center</option>
                                </select>
                                <p className="text-[11px] text-slate-500 mt-1 font-medium">
                                    User will have access across all selected branch operations.
                                </p>
                            </div>
                        </div>

                        {/* PERMISSIONS MATRIX SECTION */}
                        <div className="pt-3 border-t border-slate-200 space-y-3">
                            {/* Header & Quick Action Presets */}
                            <div className="flex flex-col md:flex-row md:items-center justify-between gap-2.5 bg-slate-50 p-2.5 rounded border border-slate-200">
                                <div>
                                    <div className="flex items-center gap-2">
                                        <h3 className="text-xs font-bold text-slate-800 uppercase tracking-wider">
                                            Permissions Matrix
                                        </h3>
                                        <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-blue-100 text-blue-800 border border-blue-200">
                                            {APP_MODULES.length} Hospital Screens & Submodules
                                        </span>
                                    </div>
                                    <p className="text-[11px] text-slate-500 mt-0.5">
                                        Configure exact screen access. Submodule names match the app navigation.
                                    </p>
                                </div>

                                {/* Quick Role Preset Buttons */}
                                <div className="flex items-center gap-1.5 flex-wrap">
                                    <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 mr-1 flex items-center gap-1">
                                        <Sparkles size={11} className="text-amber-500" />
                                        Presets:
                                    </span>
                                    <button
                                        type="button"
                                        onClick={() => applyQuickPreset('FRONT_DESK')}
                                        className="text-[10px] font-bold px-2 py-1 bg-white hover:bg-orange-50 text-orange-700 border border-orange-300 rounded shadow-2xs transition-colors cursor-pointer"
                                    >
                                        Front Desk / Rec
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => applyQuickPreset('DOCTOR')}
                                        className="text-[10px] font-bold px-2 py-1 bg-white hover:bg-blue-50 text-blue-700 border border-blue-300 rounded shadow-2xs transition-colors cursor-pointer"
                                    >
                                        Doctor
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => applyQuickPreset('NURSE')}
                                        className="text-[10px] font-bold px-2 py-1 bg-white hover:bg-teal-50 text-teal-700 border border-teal-300 rounded shadow-2xs transition-colors cursor-pointer"
                                    >
                                        Nurse
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => applyQuickPreset('CASHIER')}
                                        className="text-[10px] font-bold px-2 py-1 bg-white hover:bg-emerald-50 text-emerald-700 border border-emerald-300 rounded shadow-2xs transition-colors cursor-pointer"
                                    >
                                        Cashier / Billing
                                    </button>
                                    <button
                                        type="button"
                                        onClick={toggleAllModules}
                                        className="text-[10px] font-bold px-2 py-1 bg-slate-800 hover:bg-slate-900 text-white rounded shadow-2xs transition-colors cursor-pointer"
                                    >
                                        {allModulesChecked ? 'Uncheck All' : 'Select All'}
                                    </button>
                                    <button
                                        type="button"
                                        onClick={clearAllPermissions}
                                        className="text-[10px] font-bold px-2 py-1 bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-300 rounded shadow-2xs transition-colors cursor-pointer"
                                    >
                                        Clear
                                    </button>
                                </div>
                            </div>

                            {/* Search and Category Filter Strip */}
                            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                                {/* Category Navigation Pills */}
                                <div className="flex items-center gap-1 overflow-x-auto pb-1 max-w-full">
                                    <button
                                        type="button"
                                        onClick={() => setSelectedCategoryTab('ALL')}
                                        className={`px-2.5 py-1 text-[11px] font-bold rounded-full transition-colors whitespace-nowrap cursor-pointer shrink-0 border ${
                                            selectedCategoryTab === 'ALL'
                                                ? 'bg-slate-800 text-white border-slate-800 shadow-2xs'
                                                : 'bg-white text-slate-700 hover:bg-slate-100 border-slate-300'
                                        }`}
                                    >
                                        All Departments ({APP_MODULES.length})
                                    </button>
                                    {categoriesList.map(cat => {
                                        const count = APP_MODULES.filter(m => m.category === cat).length;
                                        const isSelected = selectedCategoryTab === cat;
                                        return (
                                            <button
                                                key={cat}
                                                type="button"
                                                onClick={() => setSelectedCategoryTab(cat)}
                                                className={`px-2.5 py-1 text-[11px] font-bold rounded-full transition-colors whitespace-nowrap cursor-pointer shrink-0 border ${
                                                    isSelected
                                                        ? 'bg-blue-600 text-white border-blue-600 shadow-2xs'
                                                        : 'bg-white text-slate-700 hover:bg-blue-50 border-slate-300'
                                                }`}
                                            >
                                                <span>{cat}</span>
                                                <span className={`ml-1 text-[10px] px-1.5 py-0.2 rounded-full ${isSelected ? 'bg-blue-700 text-white' : 'bg-slate-100 text-slate-600'}`}>
                                                    {count}
                                                </span>
                                            </button>
                                        );
                                    })}
                                </div>

                                {/* Search & Active Filter */}
                                <div className="flex items-center gap-2 shrink-0">
                                    <div className="relative">
                                        <Search size={12} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400" />
                                        <input
                                            type="text"
                                            value={moduleFilterQuery}
                                            onChange={(e) => setModuleFilterQuery(e.target.value)}
                                            placeholder="Search screen or route..."
                                            className="pl-7 pr-3 py-1 bg-white border border-slate-300 rounded text-xs text-slate-900 focus:outline-teal-600 placeholder:text-slate-400 w-44 sm:w-52"
                                        />
                                    </div>
                                    <label className="inline-flex items-center gap-1.5 text-[11px] font-bold text-slate-700 cursor-pointer select-none">
                                        <input
                                            type="checkbox"
                                            checked={onlyShowActive}
                                            onChange={(e) => setOnlyShowActive(e.target.checked)}
                                            className="w-3.5 h-3.5 rounded text-blue-600 focus:ring-blue-500 border-slate-300 cursor-pointer"
                                        />
                                        <span>ACTIVE ONLY</span>
                                    </label>
                                </div>
                            </div>

                            {/* Categorized Permissions Tables */}
                            <div className="border border-slate-300 rounded overflow-hidden shadow-2xs bg-white">
                                <div className="overflow-x-auto">
                                    <table className="w-full text-left border-collapse text-xs">
                                        <thead className="bg-[#f8fafc] border-b border-slate-300 text-slate-700 font-bold text-[11px] uppercase tracking-wider select-none sticky top-0 z-10 shadow-xs">
                                            <tr>
                                                <th className="py-2.5 px-4 w-[52%]">
                                                    <span>HOSPITAL MODULE & SCREEN NAVIGATION</span>
                                                </th>
                                                <th className="py-2.5 px-3 text-center w-[12%]">
                                                    <div className="flex flex-col items-center justify-center gap-1 cursor-pointer">
                                                        <span title="Can open / view this screen">VIEW</span>
                                                        <input
                                                            type="checkbox"
                                                            checked={isColChecked('view')}
                                                            onChange={() => toggleColumn('view')}
                                                            title="Toggle VIEW across all modules"
                                                            className="w-4 h-4 rounded text-blue-600 focus:ring-blue-500 border-slate-300 cursor-pointer"
                                                        />
                                                    </div>
                                                </th>
                                                <th className="py-2.5 px-3 text-center w-[12%]">
                                                    <div className="flex flex-col items-center justify-center gap-1 cursor-pointer">
                                                        <span title="Can add new records / submit forms">CREATE</span>
                                                        <input
                                                            type="checkbox"
                                                            checked={isColChecked('create')}
                                                            onChange={() => toggleColumn('create')}
                                                            title="Toggle CREATE across all modules"
                                                            className="w-4 h-4 rounded text-blue-600 focus:ring-blue-500 border-slate-300 cursor-pointer"
                                                        />
                                                    </div>
                                                </th>
                                                <th className="py-2.5 px-3 text-center w-[12%]">
                                                    <div className="flex flex-col items-center justify-center gap-1 cursor-pointer">
                                                        <span title="Can update existing entries">EDIT</span>
                                                        <input
                                                            type="checkbox"
                                                            checked={isColChecked('edit')}
                                                            onChange={() => toggleColumn('edit')}
                                                            title="Toggle EDIT across all modules"
                                                            className="w-4 h-4 rounded text-blue-600 focus:ring-blue-500 border-slate-300 cursor-pointer"
                                                        />
                                                    </div>
                                                </th>
                                                <th className="py-2.5 px-3 text-center w-[12%]">
                                                    <div className="flex flex-col items-center justify-center gap-1 cursor-pointer">
                                                        <span title="Can delete or remove records">DELETE</span>
                                                        <input
                                                            type="checkbox"
                                                            checked={isColChecked('delete')}
                                                            onChange={() => toggleColumn('delete')}
                                                            title="Toggle DELETE across all modules"
                                                            className="w-4 h-4 rounded text-blue-600 focus:ring-blue-500 border-slate-300 cursor-pointer"
                                                        />
                                                    </div>
                                                </th>
                                            </tr>
                                        </thead>

                                        <tbody className="divide-y divide-slate-200 bg-white">
                                            {Object.keys(groupedModules).length === 0 ? (
                                                <tr>
                                                    <td colSpan={5} className="py-8 text-center text-slate-500 text-xs font-medium">
                                                        No modules match the filter criteria.
                                                    </td>
                                                </tr>
                                            ) : (
                                                Object.entries(groupedModules).map(([category, modules]) => {
                                                    const catAllChecked = isCategoryAllChecked(category);
                                                    return (
                                                        <>
                                                            {/* Department / Category Section Header */}
                                                            <tr key={`cat-${category}`} className="bg-slate-100/90 border-t-2 border-slate-300">
                                                                <td colSpan={5} className="py-2 px-4">
                                                                    <div className="flex items-center justify-between">
                                                                        <div className="flex items-center gap-2">
                                                                            <span className="font-extrabold text-slate-800 text-xs uppercase tracking-wider">
                                                                                {category}
                                                                            </span>
                                                                            <span className="text-[10px] font-semibold px-2 py-0.2 rounded-full bg-white text-slate-600 border border-slate-200">
                                                                                {modules.length} {modules.length === 1 ? 'screen' : 'screens'}
                                                                            </span>
                                                                        </div>

                                                                        <label className="inline-flex items-center gap-1.5 text-[11px] font-bold text-slate-700 cursor-pointer select-none bg-white px-2 py-0.5 rounded border border-slate-300 shadow-2xs hover:bg-slate-50">
                                                                            <input
                                                                                type="checkbox"
                                                                                checked={catAllChecked}
                                                                                onChange={() => toggleCategory(category)}
                                                                                className="w-3.5 h-3.5 rounded text-blue-600 focus:ring-blue-500 border-slate-300 cursor-pointer"
                                                                            />
                                                                            <span>Select All in {category}</span>
                                                                        </label>
                                                                    </div>
                                                                </td>
                                                            </tr>

                                                            {/* Modules in this Department */}
                                                            {modules.map((module) => {
                                                                const perm = formData.permissions[module.id] || {
                                                                    view: false,
                                                                    create: false,
                                                                    edit: false,
                                                                    delete: false,
                                                                };
                                                                const isRowAllChecked = perm.view && perm.create && perm.edit && perm.delete;
                                                                const isAnyChecked = perm.view || perm.create || perm.edit || perm.delete;

                                                                return (
                                                                    <tr
                                                                        key={module.id}
                                                                        className={`transition-colors ${
                                                                            isAnyChecked ? 'bg-blue-50/20 hover:bg-blue-50/40' : 'hover:bg-slate-50'
                                                                        }`}
                                                                    >
                                                                        {/* Module Name & Details */}
                                                                        <td className="py-2.5 px-4">
                                                                            <div className="flex items-start gap-3">
                                                                                <input
                                                                                    type="checkbox"
                                                                                    checked={isRowAllChecked}
                                                                                    onChange={() => toggleRow(module.id)}
                                                                                    title="Tick to enable/disable all permissions for this screen"
                                                                                    className="w-4 h-4 rounded text-blue-600 focus:ring-blue-500 border-slate-300 cursor-pointer mt-0.5 accent-blue-600"
                                                                                />
                                                                                <div className="space-y-0.5">
                                                                                    <div className="flex items-center gap-2 flex-wrap">
                                                                                        <span className="font-bold text-slate-900 text-xs">
                                                                                            {module.name}
                                                                                        </span>
                                                                                        {module.route && (
                                                                                            <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-mono font-medium bg-blue-50 text-blue-700 border border-blue-200">
                                                                                                <ExternalLink size={10} className="shrink-0" />
                                                                                                {module.route}
                                                                                            </span>
                                                                                        )}
                                                                                        {module.badge && (
                                                                                            <span className="inline-flex items-center px-1.5 py-0.5 rounded text-[9px] font-bold uppercase tracking-wider bg-slate-100 text-slate-700 border border-slate-200">
                                                                                                {module.badge}
                                                                                            </span>
                                                                                        )}
                                                                                    </div>
                                                                                    <p className="text-[11px] text-slate-500 leading-relaxed">
                                                                                        {module.description}
                                                                                    </p>
                                                                                </div>
                                                                            </div>
                                                                        </td>

                                                                        {/* VIEW Checkbox */}
                                                                        <td className="py-2.5 px-3 text-center">
                                                                            <input
                                                                                type="checkbox"
                                                                                checked={!!perm.view}
                                                                                onChange={() => togglePermission(module.id, 'view')}
                                                                                title={`View ${module.name}`}
                                                                                className="w-4 h-4 rounded text-blue-600 focus:ring-blue-500 border-slate-300 cursor-pointer accent-blue-600"
                                                                            />
                                                                        </td>

                                                                        {/* CREATE Checkbox */}
                                                                        <td className="py-2.5 px-3 text-center">
                                                                            <input
                                                                                type="checkbox"
                                                                                checked={!!perm.create}
                                                                                onChange={() => togglePermission(module.id, 'create')}
                                                                                title={`Create in ${module.name}`}
                                                                                className="w-4 h-4 rounded text-blue-600 focus:ring-blue-500 border-slate-300 cursor-pointer accent-blue-600"
                                                                            />
                                                                        </td>

                                                                        {/* EDIT Checkbox */}
                                                                        <td className="py-2.5 px-3 text-center">
                                                                            <input
                                                                                type="checkbox"
                                                                                checked={!!perm.edit}
                                                                                onChange={() => togglePermission(module.id, 'edit')}
                                                                                title={`Edit in ${module.name}`}
                                                                                className="w-4 h-4 rounded text-blue-600 focus:ring-blue-500 border-slate-300 cursor-pointer accent-blue-600"
                                                                            />
                                                                        </td>

                                                                        {/* DELETE Checkbox */}
                                                                        <td className="py-2.5 px-3 text-center">
                                                                            <input
                                                                                type="checkbox"
                                                                                checked={!!perm.delete}
                                                                                onChange={() => togglePermission(module.id, 'delete')}
                                                                                title={`Delete in ${module.name}`}
                                                                                className="w-4 h-4 rounded text-blue-600 focus:ring-blue-500 border-slate-300 cursor-pointer accent-blue-600"
                                                                            />
                                                                        </td>
                                                                    </tr>
                                                                );
                                                            })}
                                                        </>
                                                    );
                                                })
                                            )}
                                        </tbody>
                                    </table>
                                </div>
                            </div>
                        </div>

                        {/* Bottom Actions */}
                        <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-slate-200">
                            <button
                                type="button"
                                onClick={() => setViewMode('list')}
                                className="px-4 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold rounded border border-slate-300 transition-colors cursor-pointer"
                            >
                                Cancel
                            </button>
                            <button
                                type="submit"
                                disabled={isLoading}
                                className="px-6 py-1.5 bg-[#ea580c] hover:bg-[#c2410c] text-white text-xs font-semibold rounded shadow-xs transition-all active:scale-[0.99] disabled:opacity-50 flex items-center gap-1.5 cursor-pointer"
                            >
                                <ShieldCheck size={14} />
                                <span>
                                    {isLoading
                                        ? 'Saving Account...'
                                        : editingUser
                                            ? 'Save User & Permissions'
                                            : 'Create User Account'}
                                </span>
                            </button>
                        </div>
                    </form>
                </div>
            ) : (
                /* ========================================================================= */
                /* 2. USER ACCOUNTS LIST VIEW (Matching Manage OP Grid System)               */
                /* ========================================================================= */
                <>
                    {/* Filter and Action Bar */}
                    <div className="bg-white border border-slate-300 rounded p-2 flex flex-wrap items-center justify-between gap-2 shadow-2xs shrink-0">
                        <div className="flex items-center gap-2">
                            <span className="bg-teal-50 text-teal-800 border border-teal-200 px-2.5 py-1 rounded text-xs font-bold shadow-2xs">
                                Total Accounts: {filteredUsers.length}
                            </span>
                            <span className="text-xs text-slate-500 font-medium hidden sm:inline">
                                System Login Credentials, Role Mappings & Module Authorization
                            </span>
                        </div>

                        {/* Action Buttons */}
                        <div className="flex flex-wrap items-center gap-2">
                            <button
                                type="button"
                                onClick={() => setViewMode('role_matrix')}
                                className="px-4 py-1.5 bg-[#0d9488] hover:bg-[#0f766e] text-white text-xs font-semibold rounded shadow-xs transition-colors cursor-pointer flex items-center gap-1.5"
                            >
                                <ShieldCheck size={14} />
                                <span>Role Permissions Matrix</span>
                            </button>
                            <button
                                type="button"
                                onClick={handleOpenCreate}
                                className="px-4 py-1.5 bg-[#ea580c] hover:bg-[#c2410c] text-white text-xs font-semibold rounded shadow-xs transition-colors cursor-pointer flex items-center gap-1.5"
                            >
                                <UserPlus size={14} />
                                <span>Create Staff Account</span>
                            </button>
                            <button
                                type="button"
                                onClick={() => fetchUsers(true)}
                                className="px-4 py-1.5 bg-[#16a34a] hover:bg-[#15803d] text-white text-xs font-semibold rounded shadow-xs transition-colors cursor-pointer flex items-center gap-1"
                            >
                                <RefreshCw size={12} className={isLoading ? 'animate-spin' : ''} />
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
                        <div className="flex items-center gap-1.5">
                            <span>Show</span>
                            <select
                                value={pageSize}
                                onChange={(e) => {
                                    setPageSize(Number(e.target.value));
                                    setCurrentPage(1);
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

                        <div className="flex items-center gap-2">
                            <span className="font-medium text-slate-600">Search:</span>
                            <div className="relative">
                                <input
                                    type="text"
                                    placeholder="Search staff accounts..."
                                    value={searchTerm}
                                    onChange={(e) => setSearchTerm(e.target.value)}
                                    className="border border-slate-300 rounded px-2 py-1 pr-6 text-xs bg-white text-slate-800 w-64 focus:outline-teal-600 shadow-2xs"
                                />
                                {searchTerm && (
                                    <button
                                        type="button"
                                        onClick={() => setSearchTerm('')}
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
                                        <th className="py-2.5 px-3 whitespace-nowrap min-w-[120px]">
                                            <div className="flex items-center gap-1">
                                                <span>Username</span>
                                                <ArrowUpDown size={10} className="opacity-40" />
                                            </div>
                                        </th>
                                        <th className="py-2.5 px-3 whitespace-nowrap min-w-[150px]">
                                            <div className="flex items-center gap-1">
                                                <span>Full Name</span>
                                                <ArrowUpDown size={10} className="opacity-40" />
                                            </div>
                                        </th>
                                        <th className="py-2.5 px-3 whitespace-nowrap min-w-[160px]">
                                            <div className="flex items-center gap-1">
                                                <span>Role / Department</span>
                                                <ArrowUpDown size={10} className="opacity-40" />
                                            </div>
                                        </th>
                                        <th className="py-2.5 px-3 whitespace-nowrap min-w-[110px]">
                                            <div className="flex items-center gap-1">
                                                <span>Contact No.</span>
                                                <ArrowUpDown size={10} className="opacity-40" />
                                            </div>
                                        </th>
                                        <th className="py-2.5 px-3 whitespace-nowrap min-w-[150px]">
                                            <div className="flex items-center gap-1">
                                                <span>Branch Assignment</span>
                                                <ArrowUpDown size={10} className="opacity-40" />
                                            </div>
                                        </th>
                                        <th className="py-2.5 px-3 text-center whitespace-nowrap min-w-[90px]">
                                            <div className="flex items-center justify-center gap-1">
                                                <span>Status</span>
                                                <ArrowUpDown size={10} className="opacity-40" />
                                            </div>
                                        </th>
                                        <th className="py-2.5 px-3 text-center whitespace-nowrap min-w-[160px] sticky right-0 bg-[#f8fafc] z-20 shadow-[-2px_0_4px_rgba(0,0,0,0.04)]">
                                            <span>Actions</span>
                                        </th>
                                    </tr>
                                </thead>

                                <tbody className="divide-y divide-slate-200 bg-white">
                                    {paginatedUsers.length === 0 ? (
                                        <tr>
                                            <td colSpan={8} className="py-12 text-center text-slate-500 font-medium">
                                                <p className="text-sm font-bold text-slate-700">No User Accounts Found</p>
                                                <p className="text-xs text-slate-500 mt-1">
                                                    {searchTerm ? `No staff accounts matched "${searchTerm}".` : 'No staff accounts configured yet.'}
                                                </p>
                                            </td>
                                        </tr>
                                    ) : (
                                        paginatedUsers.map((user, index) => {
                                            const rowNum = (currentPage - 1) * pageSize + index + 1;
                                            const isEven = index % 2 === 1;
                                            const roleStyle = getRoleBadgeStyle(user.privilege, user.role);

                                            return (
                                                <tr
                                                    key={user.id}
                                                    className={`divide-x divide-slate-100 transition-colors ${
                                                        isEven ? 'bg-slate-50/50' : 'bg-white'
                                                    } hover:bg-amber-50/20`}
                                                >
                                                    <td className="py-2.5 px-3 text-center font-mono text-[11px] font-semibold text-slate-500">
                                                        {rowNum}
                                                    </td>

                                                    <td className="py-2.5 px-3 whitespace-nowrap">
                                                        <span className="font-mono font-bold text-blue-800 bg-blue-50 border border-blue-200 px-2 py-0.5 rounded text-xs shadow-2xs">
                                                            {user.username}
                                                        </span>
                                                    </td>

                                                    <td className="py-2.5 px-3 whitespace-nowrap font-bold text-slate-900 text-xs">
                                                        {user.fullName || '—'}
                                                    </td>

                                                    <td className="py-2.5 px-3 whitespace-nowrap">
                                                        <span className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider border shadow-2xs ${roleStyle.bg}`}>
                                                            {roleStyle.label}
                                                        </span>
                                                    </td>

                                                    <td className="py-2.5 px-3 whitespace-nowrap font-mono text-slate-800 font-medium">
                                                        {user.phone || '—'}
                                                    </td>

                                                    <td className="py-2.5 px-3 whitespace-nowrap text-slate-600 font-medium">
                                                        {user.branch || 'All Branches'}
                                                    </td>

                                                    <td className="py-2.5 px-3 text-center whitespace-nowrap">
                                                        <button
                                                            type="button"
                                                            onClick={() => toggleStatus(user.id, user.isActive)}
                                                            className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider border shadow-2xs transition-colors cursor-pointer ${
                                                                user.isActive
                                                                    ? 'bg-emerald-50 text-emerald-700 border-emerald-200 hover:bg-rose-50 hover:text-rose-700 hover:border-rose-200'
                                                                    : 'bg-rose-50 text-rose-700 border-rose-200 hover:bg-emerald-50 hover:text-emerald-700 hover:border-emerald-200'
                                                            }`}
                                                            title="Click to toggle status"
                                                        >
                                                            <span className={`w-1.5 h-1.5 rounded-full ${user.isActive ? 'bg-emerald-500' : 'bg-rose-500'}`} />
                                                            <span>{user.isActive ? 'Active' : 'Disabled'}</span>
                                                        </button>
                                                    </td>

                                                    <td className="py-2.5 px-3 whitespace-nowrap text-center sticky right-0 bg-white z-10 shadow-[-2px_0_4px_rgba(0,0,0,0.04)]">
                                                        <div className="flex items-center justify-center gap-1.5">
                                                            <button
                                                                type="button"
                                                                onClick={() => {
                                                                    const r = user.privilege || user.role || 'FRONT_DESK';
                                                                    setSelectedRoleForMatrix(r);
                                                                    setViewMode('role_matrix');
                                                                }}
                                                                className="px-2.5 py-1 bg-teal-50 hover:bg-teal-600 text-teal-700 hover:text-white rounded text-[11px] font-bold border border-teal-200 transition shadow-2xs flex items-center gap-1 cursor-pointer"
                                                                title="Configure Master Permissions Matrix for this Role"
                                                            >
                                                                <Shield size={12} />
                                                                <span>Matrix</span>
                                                            </button>
                                                            <button
                                                                type="button"
                                                                onClick={() => handleEditClick(user)}
                                                                className="px-2 py-1 bg-slate-100 hover:bg-slate-700 text-slate-700 hover:text-white rounded text-[11px] font-bold border border-slate-300 transition shadow-2xs flex items-center gap-1 cursor-pointer"
                                                                title="Edit User Details"
                                                            >
                                                                <Edit2 size={12} />
                                                                <span>Edit</span>
                                                            </button>
                                                            <button
                                                                type="button"
                                                                onClick={() => setUserToDelete(user.id)}
                                                                className="px-2 py-1 bg-rose-50 hover:bg-rose-600 text-rose-700 hover:text-white rounded text-[11px] font-bold border border-rose-200 transition shadow-2xs flex items-center gap-1 cursor-pointer"
                                                                title="Delete User Account"
                                                            >
                                                                <Trash2 size={12} />
                                                                <span>Delete</span>
                                                            </button>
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
                                Showing {filteredUsers.length > 0 ? (currentPage - 1) * pageSize + 1 : 0} to{' '}
                                {Math.min(currentPage * pageSize, filteredUsers.length)} of {filteredUsers.length} entries
                            </div>

                            <div className="flex items-center gap-1">
                                <button
                                    type="button"
                                    onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                                    disabled={currentPage <= 1}
                                    className="px-2.5 py-1 bg-white border border-slate-300 rounded hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer font-semibold shadow-2xs"
                                >
                                    Previous
                                </button>

                                <span className="px-2.5 py-1 bg-teal-50 border border-teal-200 text-teal-800 rounded font-bold shadow-2xs">
                                    {currentPage} / {totalPages}
                                </span>

                                <button
                                    type="button"
                                    onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                                    disabled={currentPage >= totalPages}
                                    className="px-2.5 py-1 bg-white border border-slate-300 rounded hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer font-semibold shadow-2xs"
                                >
                                    Next
                                </button>
                            </div>
                        </div>
                    </div>
                </>
            )}

            {/* Modal for adding a new role with category & subcategory role */}
            <AddRoleModal
                isOpen={showAddRoleModal}
                onClose={() => setShowAddRoleModal(false)}
                categories={categories}
                customRoles={customRoles}
                onRoleCreated={(newRole, allGroups) => {
                    setRoleGroups(allGroups);
                    setCustomRoles(prev => [...prev.filter(r => r.value !== newRole.value), newRole]);
                    setCategories(Array.from(new Set(allGroups.map(g => g.category))));

                    // Immediately select the newly created role in the form
                    const newBaseRole = newRole.baseRole || 'EMPLOYEE';
                    const templateKey = newRole.copyPermissionsFrom || newRole.baseRole || newRole.value;
                    const initialPerms = getPermissionsForRole(templateKey);

                    setFormData(prev => ({
                        ...prev,
                        privilege: newRole.value,
                        role: newBaseRole,
                        permissions: initialPerms,
                    }));
                }}
                onRoleDeleted={(deletedValue, allGroups) => {
                    setRoleGroups(allGroups);
                    setCustomRoles(prev => prev.filter(r => r.value !== deletedValue));
                    setCategories(Array.from(new Set(allGroups.map(g => g.category))));
                    if (formData.privilege === deletedValue) {
                        handleRoleChange('NURSE');
                    }
                }}
            />
        </div>
    );

    if (embedded) {
        return mainContent;
    }

    return (
        <div className="h-screen bg-[#f8fafc] flex flex-col font-sans text-slate-800 overflow-hidden">
            <StandardHeader onSync={() => fetchUsers(true)} />

            {/* Sub-Navigation Strip */}
            <div className="bg-[#f1f5f9] border-b border-slate-300 px-4 pt-1 flex items-center justify-between text-xs shrink-0">
                <div className="flex items-center gap-1">
                    <Link
                        href="/employees?tab=directory"
                        className="px-4 py-1.5 text-slate-700 hover:text-slate-900 bg-transparent hover:bg-slate-200/50 font-medium transition-colors"
                    >
                        Staff Directory
                    </Link>
                    <button
                        type="button"
                        onClick={() => setViewMode('list')}
                        className={`px-4 py-1.5 font-semibold transition-colors cursor-pointer ${
                            viewMode !== 'role_matrix'
                                ? 'border-t-2 border-[#ea580c] bg-white text-[#ea580c] border-x border-slate-300 -mb-[1px] shadow-2xs'
                                : 'text-slate-700 hover:text-slate-900 bg-transparent hover:bg-slate-200/50 font-medium'
                        }`}
                    >
                        Role Privileges & User Accounts {filteredUsers.length > 0 && <span className="ml-1 text-[11px] font-bold">({filteredUsers.length})</span>}
                    </button>
                    <button
                        type="button"
                        onClick={() => setViewMode('role_matrix')}
                        className={`px-4 py-1.5 font-semibold transition-colors cursor-pointer ${
                            viewMode === 'role_matrix'
                                ? 'border-t-2 border-[#ea580c] bg-white text-[#ea580c] border-x border-slate-300 -mb-[1px] shadow-2xs'
                                : 'text-slate-700 hover:text-slate-900 bg-transparent hover:bg-slate-200/50 font-medium'
                        }`}
                    >
                        Role Permissions Matrix
                    </button>
                </div>
            </div>

            {/* Main Content Area */}
            <main className="flex-1 w-full max-w-[1600px] mx-auto p-3 flex flex-col space-y-2 overflow-hidden min-h-0">
                {mainContent}
            </main>
        </div>
    );
}

