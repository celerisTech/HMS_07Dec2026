'use client';

import React from 'react';
import { BarChart3 } from 'lucide-react';

export interface ChartItem {
    name: string;
    count: number;
    color?: string;
}

const DEFAULT_BAR_COLORS = ['#0d9488', '#2563eb', '#f59e0b', '#8b5cf6', '#ec4899'];
const DEFAULT_PIE_COLORS = ['#0d9488', '#f97316', '#2563eb', '#dc2626', '#8b5cf6'];

/**
 * Modern horizontal ranked bar list — much easier to read full doctor, test, and medicine names.
 */
export function DashboardBarChart({
    items,
    emptyText = 'No activity recorded for this date',
    axisLabel = 'Summary',
}: {
    items: ChartItem[];
    emptyText?: string;
    axisLabel?: string;
}) {
    const [hoveredIndex, setHoveredIndex] = React.useState<number | null>(null);

    if (!items || items.length === 0) {
        return (
            <div className="h-44 flex flex-col items-center justify-center text-center px-4 bg-slate-50/60 rounded border border-dashed border-slate-200">
                <div className="w-9 h-9 rounded bg-slate-100 text-slate-400 flex items-center justify-center mb-2">
                    <BarChart3 size={18} />
                </div>
                <p className="text-xs font-medium text-slate-500">{emptyText}</p>
            </div>
        );
    }

    const maxVal = Math.max(...items.map(i => i.count), 1);
    const total = items.reduce((s, i) => s + i.count, 0) || 1;

    return (
        <div
            className="space-y-2 pt-1 relative"
            onMouseLeave={() => setHoveredIndex(null)}
        >
            {items.map((item, idx) => {
                const widthPct = Math.max(12, Math.round((item.count / maxVal) * 100));
                const sharePct = Math.round((item.count / total) * 100);
                const color = item.color || DEFAULT_BAR_COLORS[idx % DEFAULT_BAR_COLORS.length];
                const isHovered = hoveredIndex === idx;
                const isDimmed = hoveredIndex !== null && !isHovered;

                return (
                    <div
                        key={item.name}
                        onMouseEnter={() => setHoveredIndex(idx)}
                        className={`space-y-1 px-1.5 py-1 -mx-1.5 rounded cursor-pointer transition-all duration-150 ${
                            isHovered ? 'bg-teal-50/80 ring-1 ring-teal-300' : ''
                        } ${isDimmed ? 'opacity-50' : 'opacity-100'}`}
                    >
                        <div className="flex items-center justify-between gap-2 text-xs">
                            <div className="flex items-center gap-2 min-w-0">
                                <span
                                    className="w-4 h-4 rounded-full text-[9px] font-black text-white flex items-center justify-center shrink-0"
                                    style={{ backgroundColor: color }}
                                >
                                    {idx + 1}
                                </span>
                                <span className="font-semibold text-slate-800 truncate" title={item.name}>
                                    {item.name}
                                </span>
                            </div>
                            <div className="flex items-center gap-1 shrink-0">
                                <span className="font-bold font-mono text-slate-900 text-[11px] bg-slate-100 px-1.5 py-0.5 rounded">
                                    {item.count}
                                </span>
                                {isHovered && (
                                    <span className="text-[9px] font-bold font-mono text-teal-700">
                                        {sharePct}%
                                    </span>
                                )}
                            </div>
                        </div>
                        <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden">
                            <div
                                className="h-full rounded-full transition-all duration-300"
                                style={{ width: `${widthPct}%`, backgroundColor: color }}
                            />
                        </div>
                    </div>
                );
            })}

            {hoveredIndex !== null && (
                <div className="absolute right-0 bottom-full mb-2 z-30 w-60 bg-slate-900 text-white rounded-lg shadow-lg border border-slate-700 p-2.5 pointer-events-none">
                    <div className="text-[10px] font-bold uppercase tracking-wider text-slate-300 border-b border-slate-700 pb-1 mb-1.5 flex items-center justify-between">
                        <span>{axisLabel} List</span>
                        <span className="font-mono text-white">{total.toLocaleString('en-IN')}</span>
                    </div>
                    <div className="space-y-1">
                        {items.map((item, idx) => {
                            const color = item.color || DEFAULT_BAR_COLORS[idx % DEFAULT_BAR_COLORS.length];
                            const pct = Math.round((item.count / total) * 100);
                            const isActive = hoveredIndex === idx;
                            return (
                                <div
                                    key={item.name}
                                    className={`flex items-center justify-between gap-2 text-[11px] px-1.5 py-0.5 rounded ${
                                        isActive ? 'bg-white/15 font-bold' : 'text-slate-200'
                                    }`}
                                >
                                    <span className="flex items-center gap-1.5 min-w-0">
                                        <span className="w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: color }} />
                                        <span className="truncate">{item.name}</span>
                                    </span>
                                    <span className="font-mono shrink-0">
                                        {item.count} <span className="text-slate-400 text-[9px]">({pct}%)</span>
                                    </span>
                                </div>
                            );
                        })}
                    </div>
                </div>
            )}
        </div>
    );
}

/**
 * Modern SVG Ring Donut Chart with centered total readout and clean legend.
 */
export function DashboardDonutChart({
    items,
    emptyText = 'No activity recorded for this date',
    valuePrefix = '',
    centerLabel = 'Total',
}: {
    items: ChartItem[];
    emptyText?: string;
    valuePrefix?: string;
    centerLabel?: string;
}) {
    const [hoveredIndex, setHoveredIndex] = React.useState<number | null>(null);

    const valid = (items || []).filter(i => i.count > 0);
    const total = valid.reduce((s, i) => s + i.count, 0);

    if (total === 0) {
        return (
            <div className="h-44 flex flex-col items-center justify-center text-center px-4 bg-slate-50/60 rounded border border-dashed border-slate-200">
                <div className="w-9 h-9 rounded bg-slate-100 text-slate-400 flex items-center justify-center mb-2">
                    <BarChart3 size={18} />
                </div>
                <p className="text-xs font-medium text-slate-500">{emptyText}</p>
            </div>
        );
    }

    const radius = 46;
    const strokeWidth = 14;
    const circumference = 2 * Math.PI * radius;
    let offsetAccum = 0;

    const hoveredItem = hoveredIndex !== null ? valid[hoveredIndex] : null;
    const hoveredPct = hoveredItem ? Math.round((hoveredItem.count / total) * 100) : 0;

    return (
        <div className="h-44 flex items-center justify-between gap-3 px-1 relative">
            <div
                className="relative w-32 h-32 shrink-0 flex items-center justify-center"
                onMouseLeave={() => setHoveredIndex(null)}
            >
                <svg width="128" height="128" viewBox="0 0 128 128" className="-rotate-90 overflow-visible">
                    <circle
                        cx="64"
                        cy="64"
                        r={radius}
                        fill="transparent"
                        stroke="#f1f5f9"
                        strokeWidth={strokeWidth}
                    />
                    {valid.map((item, idx) => {
                        const dash = (item.count / total) * circumference;
                        const color = item.color || DEFAULT_PIE_COLORS[idx % DEFAULT_PIE_COLORS.length];
                        const isHovered = hoveredIndex === idx;
                        const isDimmed = hoveredIndex !== null && !isHovered;
                        const el = (
                            <circle
                                key={item.name}
                                cx="64"
                                cy="64"
                                r={radius}
                                fill="transparent"
                                stroke={color}
                                strokeWidth={isHovered ? strokeWidth + 3 : strokeWidth}
                                strokeDasharray={`${dash} ${circumference - dash}`}
                                strokeDashoffset={-offsetAccum}
                                opacity={isDimmed ? 0.35 : 1}
                                className="cursor-pointer transition-all duration-150"
                                onMouseEnter={() => setHoveredIndex(idx)}
                                onMouseLeave={() => setHoveredIndex(null)}
                            />
                        );
                        offsetAccum += dash;
                        return el;
                    })}
                </svg>
                <div className="absolute inset-0 flex flex-col items-center justify-center text-center pointer-events-none px-2">
                    <span className="text-[9px] font-bold uppercase tracking-wider text-slate-400 truncate max-w-[76px]">
                        {hoveredItem ? hoveredItem.name : centerLabel}
                    </span>
                    <span className="text-xs font-black font-mono text-slate-900 truncate max-w-[76px]">
                        {valuePrefix}{(hoveredItem ? hoveredItem.count : total).toLocaleString('en-IN')}
                    </span>
                    {hoveredItem && (
                        <span className="text-[9px] font-bold font-mono text-teal-700">
                            {hoveredPct}%
                        </span>
                    )}
                </div>

                {hoveredItem && (
                    <div className="absolute -top-2 left-1/2 -translate-x-1/2 -translate-y-full z-30 bg-slate-900 text-white rounded-md shadow-md border border-slate-700 px-2.5 py-1.5 pointer-events-none whitespace-nowrap flex items-center gap-2 text-[11px]">
                        <span
                            className="w-2 h-2 rounded-full shrink-0"
                            style={{ backgroundColor: hoveredItem.color || DEFAULT_PIE_COLORS[hoveredIndex! % DEFAULT_PIE_COLORS.length] }}
                        />
                        <span className="font-semibold">{hoveredItem.name}</span>
                        <span className="font-mono font-bold text-teal-300">
                            {valuePrefix}{hoveredItem.count.toLocaleString('en-IN')}
                        </span>
                        <span className="font-mono text-[10px] text-slate-400">({hoveredPct}%)</span>
                    </div>
                )}
            </div>

            <div className="space-y-1.5 min-w-0 flex-1">
                {valid.map((item, idx) => {
                    const color = item.color || DEFAULT_PIE_COLORS[idx % DEFAULT_PIE_COLORS.length];
                    const pct = Math.round((item.count / total) * 100);
                    const isHovered = hoveredIndex === idx;
                    return (
                        <div
                            key={item.name}
                            onMouseEnter={() => setHoveredIndex(idx)}
                            onMouseLeave={() => setHoveredIndex(null)}
                            className={`flex items-center justify-between gap-2 text-[11px] py-0.5 px-1.5 rounded cursor-pointer transition-colors ${
                                isHovered ? 'bg-teal-50 ring-1 ring-teal-300' : 'hover:bg-slate-50'
                            }`}
                        >
                            <div className="flex items-center gap-1.5 min-w-0">
                                <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: color }} />
                                <span className="font-semibold text-slate-700 truncate">{item.name}</span>
                            </div>
                            <div className="flex items-center gap-1.5 shrink-0">
                                <span className="font-bold font-mono text-slate-900">
                                    {valuePrefix}{item.count.toLocaleString('en-IN')}
                                </span>
                                <span className="text-[9px] font-bold text-slate-400 font-mono">
                                    {pct}%
                                </span>
                            </div>
                        </div>
                    );
                })}
            </div>
        </div>
    );
}
