'use client';

import UserManagementContent from '@/app/components/users/UserManagementContent';

export default function UserManagementPage({
    searchParams
}: {
    searchParams?: Record<string, string | string[] | undefined>;
}) {
    const mode = typeof searchParams?.mode === 'string' && ['list', 'create', 'edit', 'role_matrix'].includes(searchParams.mode)
        ? (searchParams.mode as 'list' | 'create' | 'edit' | 'role_matrix')
        : 'list';
    const role = typeof searchParams?.role === 'string' ? searchParams.role : undefined;

    return <UserManagementContent embedded={false} initialMode={mode} initialRoleForMatrix={role} />;
}
