'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';

export default function WardsPage() {
  const router = useRouter();

  useEffect(() => {
    router.replace('/ip/dashboard?tab=wards');
  }, [router]);

  return (
    <div className="min-h-screen bg-[#f8fafc] flex items-center justify-center font-sans">
      <div className="flex items-center gap-3 text-slate-600 text-xs font-semibold">
        <div className="w-5 h-5 border-2 border-teal-600 border-t-transparent rounded-full animate-spin" />
        <span>Loading Ward & Beds Occupancy...</span>
      </div>
    </div>
  );
}
