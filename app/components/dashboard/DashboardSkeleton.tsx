'use client';

import React from 'react';

export default function DashboardSkeleton() {
    return (
        <div className="animate-pulse space-y-4 sm:space-y-5">
            {/* Analytics Grid Skeleton */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5 sm:gap-4">
                {[...Array(3)].map((_, i) => (
                    <div key={i} className={`h-24 bg-white rounded-none shadow-[0_1px_3px_rgba(0,0,0,0.04)] p-4 sm:p-5 flex items-center gap-3.5 sm:gap-4 border border-slate-200/90 ${i === 2 ? 'sm:col-span-2 lg:col-span-1' : ''}`}>
                        <div className="w-11 h-11 sm:w-12 sm:h-12 rounded-none bg-slate-100 shrink-0"></div>
                        <div className="space-y-2 flex-1">
                            <div className="h-3 bg-slate-100 rounded-none w-24"></div>
                            <div className="h-6 bg-slate-100 rounded-none w-16"></div>
                            <div className="h-2.5 bg-slate-50 rounded-none w-28"></div>
                        </div>
                    </div>
                ))}
            </div>

            {/* Quick Actions Header Skeleton */}
            <div className="h-6 bg-slate-200/60 rounded-none w-36 mb-3"></div>

            {/* Quick Actions Grid Skeleton */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-2 xl:grid-cols-4 gap-3.5 sm:gap-4 mb-3.5 sm:mb-4">
                {[...Array(4)].map((_, i) => (
                    <div key={i} className="h-44 bg-white rounded-none shadow-[0_1px_3px_rgba(0,0,0,0.04)] p-4 sm:p-5 flex flex-col justify-between border border-slate-200/90">
                        <div>
                            <div className="w-10 h-10 rounded-none bg-slate-100 mb-3"></div>
                            <div className="h-4 bg-slate-100 rounded-none w-32 mb-2"></div>
                            <div className="h-3 bg-slate-50 rounded-none w-44"></div>
                        </div>
                        <div className="flex gap-2 pt-3 border-t border-slate-100">
                            <div className="h-7 bg-slate-100 rounded-none flex-1"></div>
                            <div className="h-7 bg-slate-50 rounded-none flex-1"></div>
                        </div>
                    </div>
                ))}
            </div>

            {/* Additional Links Skeleton */}
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 xl:grid-cols-4 gap-3 sm:gap-3.5">
                {[...Array(7)].map((_, i) => (
                    <div key={i} className="h-20 bg-white rounded-none shadow-[0_1px_3px_rgba(0,0,0,0.04)] p-3.5 sm:p-4 flex items-center justify-between border border-slate-200/90">
                        <div className="flex items-center gap-3 sm:gap-3.5">
                            <div className="w-10 h-10 rounded-none bg-slate-100 shrink-0"></div>
                            <div className="space-y-1.5">
                                <div className="h-4 bg-slate-100 rounded-none w-24"></div>
                                <div className="h-3 bg-slate-50 rounded-none w-32"></div>
                            </div>
                        </div>
                        <div className="w-4 h-4 bg-slate-100 rounded-none shrink-0"></div>
                    </div>
                ))}
            </div>
        </div>
    );
}
