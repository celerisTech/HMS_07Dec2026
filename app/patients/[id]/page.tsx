'use client';

import React, { Suspense } from 'react';
import { useParams } from 'next/navigation';
import StandardHeader from '@/app/components/StandardHeader';
import PatientWorkspace from '@/app/components/patient-hub/workspace/PatientWorkspace';

function PatientWorkspaceSkeleton() {
  return (
    <div className="w-full flex-1 bg-slate-100/60 pb-12 flex flex-col animate-pulse">
      {/* 0. Top Bar Skeleton */}
      <div className="bg-slate-800 px-4 sm:px-6 py-2.5 border-b border-slate-700 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <div className="w-28 h-6 bg-slate-700 rounded" />
          <div className="w-36 h-6 bg-slate-700/60 rounded" />
        </div>
        <div className="w-32 h-6 bg-slate-700 rounded" />
      </div>

      {/* 1. Patient Context Bar Skeleton */}
      <div className="bg-white border-b border-slate-200 px-4 sm:px-6 py-3 shadow-xs">
        <div className="w-full max-w-[1550px] mx-auto flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-full bg-slate-200 shrink-0" />
            <div className="space-y-1.5">
              <div className="w-52 h-5 bg-slate-200 rounded" />
              <div className="flex items-center gap-2">
                <div className="w-20 h-4 bg-slate-100 rounded" />
                <div className="w-16 h-4 bg-slate-100 rounded" />
                <div className="w-28 h-4 bg-slate-100 rounded" />
              </div>
            </div>
          </div>
          <div className="hidden md:flex items-center gap-3">
            <div className="w-24 h-8 bg-slate-100 rounded-lg" />
            <div className="w-24 h-8 bg-slate-100 rounded-lg" />
            <div className="w-28 h-8 bg-slate-100 rounded-lg" />
          </div>
        </div>
      </div>

      {/* 2. Quick Actions Bar Skeleton */}
      <div className="bg-white/80 border-b border-slate-200 px-4 sm:px-6 py-2">
        <div className="w-full max-w-[1550px] mx-auto flex items-center gap-2">
          <div className="w-24 h-7 bg-slate-100 rounded" />
          <div className="w-28 h-7 bg-slate-100 rounded" />
          <div className="w-28 h-7 bg-slate-100 rounded" />
          <div className="w-28 h-7 bg-slate-100 rounded" />
        </div>
      </div>

      {/* 3. Navigation Tabs Skeleton */}
      <div className="bg-white border-b border-slate-200 px-4 sm:px-6 py-2">
        <div className="w-full max-w-[1550px] mx-auto flex items-center gap-2 overflow-hidden">
          <div className="w-24 h-8 bg-blue-100 rounded-lg" />
          <div className="w-24 h-8 bg-slate-100 rounded-lg" />
          <div className="w-20 h-8 bg-slate-100 rounded-lg" />
          <div className="w-24 h-8 bg-slate-100 rounded-lg" />
          <div className="w-28 h-8 bg-slate-100 rounded-lg" />
          <div className="w-20 h-8 bg-slate-100 rounded-lg" />
        </div>
      </div>

      {/* 4. Tab Body Skeleton */}
      <div className="w-full max-w-[1550px] mx-auto p-4 sm:p-6">
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 space-y-4">
            <div className="h-44 bg-white rounded-xl border border-slate-200/80 p-4 space-y-3">
              <div className="w-40 h-4 bg-slate-200 rounded" />
              <div className="w-full h-8 bg-slate-100 rounded" />
              <div className="w-3/4 h-8 bg-slate-100 rounded" />
            </div>
            <div className="h-64 bg-white rounded-xl border border-slate-200/80 p-4 space-y-3">
              <div className="w-48 h-4 bg-slate-200 rounded" />
              <div className="w-full h-10 bg-slate-100 rounded" />
              <div className="w-full h-10 bg-slate-100 rounded" />
              <div className="w-full h-10 bg-slate-100 rounded" />
            </div>
          </div>
          <div className="space-y-4">
            <div className="h-40 bg-white rounded-xl border border-slate-200/80 p-4 space-y-2">
              <div className="w-32 h-4 bg-slate-200 rounded" />
              <div className="w-full h-16 bg-slate-100 rounded" />
            </div>
            <div className="h-56 bg-white rounded-xl border border-slate-200/80 p-4 space-y-2">
              <div className="w-36 h-4 bg-slate-200 rounded" />
              <div className="w-full h-12 bg-slate-100 rounded" />
              <div className="w-full h-12 bg-slate-100 rounded" />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export default function PatientWorkspacePage({ params }: { params?: { id?: string } }) {
  const routeParams = useParams();
  const rawId = (routeParams?.id as string) || params?.id || '';
  const patientId = Array.isArray(rawId) ? rawId[0] : rawId;

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col">
      <StandardHeader
        title="Patient Workspace"
        description="Comprehensive 360° patient clinical history, encounters, vitals, and billing"
      />
      <Suspense fallback={<PatientWorkspaceSkeleton />}>
        <PatientWorkspace patientId={patientId} />
      </Suspense>
    </div>
  );
}
