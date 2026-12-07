"use client";

import { useSearchParams, useRouter } from 'next/navigation';
import { Suspense } from 'react';
import Link from 'next/link';
import EmployeeForm from '@/app/components/employees/EmployeeForm';
import StandardHeader from '@/app/components/StandardHeader';

function NewEmployeePageInner() {
    const router = useRouter();
    const searchParams = useSearchParams();
    const editId = searchParams?.get('edit') || searchParams?.get('employeeId') || undefined;

    return (
        <div className="h-screen bg-[#f8fafc] flex flex-col font-sans text-slate-800 overflow-hidden">
            <StandardHeader onSync={() => window.location.reload()} />

            {/* ── Sub Navigation Strip matching Manage OP & Patient Management ── */}
            <div className="bg-[#f1f5f9] border-b border-slate-300 px-4 pt-1 flex items-center justify-between text-xs shrink-0">
                <div className="flex items-center gap-1">
                    <Link
                        href="/employees?tab=directory"
                        className="px-4 py-1.5 text-slate-700 hover:text-slate-900 bg-transparent hover:bg-slate-200/50 font-medium transition-colors"
                    >
                        Staff Directory
                    </Link>
                    <span className="px-4 py-1.5 border-t-2 border-[#ea580c] bg-white text-[#ea580c] border-x border-slate-300 -mb-[1px] font-semibold shadow-2xs">
                        {editId ? 'Edit Employee' : 'Staff Registration'}
                    </span>
                    <Link
                        href="/employees?tab=roles"
                        className="px-4 py-1.5 text-slate-700 hover:text-slate-900 bg-transparent hover:bg-slate-200/50 font-medium transition-colors"
                    >
                        Role Privileges & User Accounts
                    </Link>
                </div>
            </div>

            <main className="flex-1 w-full max-w-[1600px] mx-auto p-3 flex flex-col space-y-2 overflow-y-auto min-h-0">
                <div className="w-full max-w-[1400px] mx-auto">
                    <EmployeeForm
                        employeeId={editId}
                        onSuccess={() => router.push('/employees?tab=directory')}
                        onCancel={() => router.push('/employees?tab=directory')}
                    />
                </div>
            </main>
        </div>
    );
}

export default function NewEmployeePage() {
    return (
        <Suspense fallback={
            <div className="h-screen bg-[#f8fafc] flex flex-col font-sans">
                <StandardHeader />
                <div className="flex-1 flex items-center justify-center text-xs font-bold text-slate-500 uppercase tracking-widest">
                    Loading Employee Registration...
                </div>
            </div>
        }>
            <NewEmployeePageInner />
        </Suspense>
    );
}

