"use client";

import { useSearchParams } from 'next/navigation';
import { Suspense } from 'react';
import Link from 'next/link';
import PatientRegistrationForm from '@/app/components/patients/PatientRegistrationForm';
import StandardHeader from '@/app/components/StandardHeader';

function PatientRegistrationContent() {
    const searchParams = useSearchParams();
    const editPatientId = searchParams.get('edit') || searchParams.get('patientId') || undefined;

    return (
        <PatientRegistrationForm patientId={editPatientId} />
    );
}

export default function NewPatientPage() {
    return (
        <Suspense fallback={<div className="p-8 text-center text-slate-500 font-medium text-xs">Loading page...</div>}>
            <NewPatientPageInner />
        </Suspense>
    );
}

function NewPatientPageInner() {
    const searchParams = useSearchParams();
    const isEdit = Boolean(searchParams.get('edit') || searchParams.get('patientId'));

    return (
        <div className="min-h-screen bg-[#f8fafc] flex flex-col font-sans text-slate-800">
            <StandardHeader onSync={() => window.location.reload()} />

            {/* ── Sub Navigation Strip matching Manage OP ── */}
            <div className="bg-[#f1f5f9] border-b border-slate-300 px-4 pt-1 flex items-center justify-between text-xs shrink-0">
                <div className="flex items-center gap-1">
                    <span className="px-4 py-1.5 border-t-2 border-[#ea580c] bg-white text-[#ea580c] border-x border-slate-300 -mb-[1px] font-semibold shadow-2xs">
                        {isEdit ? 'Edit Patient' : 'Patient Registration'}
                    </span>
                    <Link
                        href="/patients"
                        className="px-4 py-1.5 text-slate-700 hover:text-slate-900 bg-transparent hover:bg-slate-200/50 font-medium transition-colors"
                    >
                        Patient Directory
                    </Link>
                </div>
            </div>

            <main className="flex-1 w-full max-w-[1400px] mx-auto px-4 py-2 flex flex-col space-y-2">
                <PatientRegistrationContent />
            </main>
        </div>
    );
}
