import { format, isValid, parseISO } from 'date-fns';

/**
 * Formats a date as standard Excel date DD/MM/YYYY.
 * Handles ISO, Date objects, DD-MM-YYYY, YYYY-MM-DD, and English string formats.
 * Example: 2026-11-07 -> 07/11/2026
 */
export const formatDate = (date: Date | string | null | undefined): string => {
    if (!date) return '-';
    
    if (typeof date === 'string') {
        const trimmed = date.trim();
        if (!trimmed) return '-';
        // Already DD/MM/YYYY
        if (/^\d{2}\/\d{2}\/\d{4}$/.test(trimmed)) return trimmed;
        // DD-MM-YYYY -> DD/MM/YYYY
        const dmyDash = trimmed.match(/^(\d{2})-(\d{2})-(\d{4})$/);
        if (dmyDash) return `${dmyDash[1]}/${dmyDash[2]}/${dmyDash[3]}`;
        // Pure YYYY-MM-DD (date-only) -> DD/MM/YYYY without timezone shift
        const ymdDash = trimmed.match(/^(\d{4})-(\d{2})-(\d{2})$/);
        if (ymdDash) return `${ymdDash[3]}/${ymdDash[2]}/${ymdDash[1]}`;
    }
    
    let d = typeof date === 'string' ? parseISO(date) : date;
    if (!isValid(d)) {
        d = new Date(date as any);
    }
    
    if (!isValid(d)) return typeof date === 'string' ? date : '-';
    
    return format(d, 'dd/MM/yyyy');
};

/**
 * Formats a date with time as DD/MM/YYYY HH:mm.
 * Example: 2024-03-18T09:50 -> 18/03/2024 09:50
 */
export const formatDateTime = (date: Date | string | null | undefined): string => {
    if (!date) return '-';
    
    const d = typeof date === 'string' ? parseISO(date) : date;
    
    if (!isValid(d)) return '-';
    
    return format(d, 'dd/MM/yyyy HH:mm');
};

/**
 * Formats a number as Indian Rupee (INR) currency using the Indian numbering system.
 * Example: 123456.78 -> ₹1,2,3,456.78
 */
export const formatCurrency = (amount: number | string | null | undefined): string => {
    if (amount === null || amount === undefined || amount === '') return '₹0.00';

    const value = typeof amount === 'string' ? parseFloat(amount) : amount;

    if (isNaN(value)) return '₹0.00';

    return new Intl.NumberFormat('en-IN', {
        style: 'currency',
        currency: 'INR',
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
    }).format(value);
};

/**
 * Formats a number as an Indian separator string without the currency symbol.
 * Example: 123456.78 -> 1,23,456.78
 */
export const formatNumberIndian = (amount: number | string | null | undefined): string => {
    if (amount === null || amount === undefined || amount === '') return '0.00';

    const value = typeof amount === 'string' ? parseFloat(amount) : amount;

    if (isNaN(value)) return '0.00';

    return new Intl.NumberFormat('en-IN', {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
    }).format(value);
};
