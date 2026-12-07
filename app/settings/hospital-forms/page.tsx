'use client';

import React from 'react';
import Link from 'next/link';
import { ArrowLeft, Settings } from 'lucide-react';
import StandardHeader from '@/app/components/StandardHeader';
import HospitalFormsManagerView from '@/app/components/settings/HospitalFormsManagerView';

export default function HospitalFormsManagerPage() {
  return (
    <div className="min-h-screen bg-slate-100 flex flex-col font-sans">
      <StandardHeader />

      <main className="flex-1 max-w-7xl w-full mx-auto p-4 sm:p-6 space-y-5">
        <div className="flex items-center justify-between">
          <Link
            href="/settings?tab=forms"
            className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-600 hover:text-slate-900 bg-white border border-slate-300 rounded px-3 py-1.5 shadow-2xs hover:bg-slate-50 transition"
          >
            <ArrowLeft size={14} />
            Back to Master Settings
          </Link>
        </div>

        <HospitalFormsManagerView />
      </main>
    </div>
  );
}

