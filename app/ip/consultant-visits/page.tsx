'use client';

import React, { Suspense } from 'react';
import ConsultantVisitsView from '@/app/ip/components/ConsultantVisitsView';

export default function ConsultantVisitsPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-slate-50 flex items-center justify-center text-slate-500">Loading consultant visits...</div>}>
      <ConsultantVisitsView embedded={false} />
    </Suspense>
  );
}
