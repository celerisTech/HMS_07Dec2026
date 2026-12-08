'use client';

import { useEffect, useMemo, useRef, useState } from 'react';

export interface VirtualRowsResult<T> {
    containerRef: React.RefObject<HTMLDivElement>;
    visibleItems: T[];
    startIndex: number;
    topSpacerHeight: number;
    bottomSpacerHeight: number;
    isVirtualized: boolean;
}

/**
 * Lightweight zero-dependency row windowing hook for large HTML tables.
 * Activates automatically when `items.length > threshold` (default 80)
 * so tables render only visible rows + overscan buffer without altering CSS classes.
 */
export function useVirtualRows<T>(
    items: T[],
    options: {
        rowHeight?: number;
        overscan?: number;
        threshold?: number;
    } = {}
): VirtualRowsResult<T> {
    const rowHeight = options.rowHeight ?? 56;
    const overscan = options.overscan ?? 8;
    const threshold = options.threshold ?? 80;

    const containerRef = useRef<HTMLDivElement>(null);
    const [scrollTop, setScrollTop] = useState(0);
    const [viewportHeight, setViewportHeight] = useState(640);

    const isVirtualized = items.length > threshold;

    useEffect(() => {
        const el = containerRef.current;
        if (!el || !isVirtualized) return;

        let rafId: number | null = null;
        const measure = () => {
            setViewportHeight(el.clientHeight || 640);
        };
        measure();

        const onScroll = () => {
            if (rafId !== null) return;
            rafId = requestAnimationFrame(() => {
                rafId = null;
                setScrollTop(el.scrollTop);
            });
        };

        el.addEventListener('scroll', onScroll, { passive: true });
        window.addEventListener('resize', measure);

        return () => {
            el.removeEventListener('scroll', onScroll);
            window.removeEventListener('resize', measure);
            if (rafId !== null) cancelAnimationFrame(rafId);
        };
    }, [isVirtualized]);

    return useMemo(() => {
        if (!isVirtualized) {
            return {
                containerRef,
                visibleItems: items,
                startIndex: 0,
                topSpacerHeight: 0,
                bottomSpacerHeight: 0,
                isVirtualized: false,
            };
        }

        const total = items.length;
        const startIndex = Math.max(0, Math.floor(scrollTop / rowHeight) - overscan);
        const visibleCount = Math.ceil(viewportHeight / rowHeight) + overscan * 2;
        const endIndex = Math.min(total, startIndex + visibleCount);

        return {
            containerRef,
            visibleItems: items.slice(startIndex, endIndex),
            startIndex,
            topSpacerHeight: startIndex * rowHeight,
            bottomSpacerHeight: Math.max(0, (total - endIndex) * rowHeight),
            isVirtualized: true,
        };
    }, [isVirtualized, items, scrollTop, viewportHeight, rowHeight, overscan]);
}
