import { isValid, parseISO } from 'date-fns';
import {
    getActiveHospitalTimezone,
    getActiveHospitalDateFormat,
    getHospitalDateParts,
    getHospitalCurrentTime,
    getHospitalFormattedDate,
} from './time';

/**
 * Formats a date using the Hospital Timezone & Standard Date Format (defaults to DD/MM/YYYY in Asia/Kolkata).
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
        // DD-MM-YYYY -> formatted
        const dmyDash = trimmed.match(/^(\d{2})-(\d{2})-(\d{4})$/);
        if (dmyDash) {
            const fmt = getActiveHospitalDateFormat();
            if (fmt === 'MM/DD/YYYY') return `${dmyDash[2]}/${dmyDash[1]}/${dmyDash[3]}`;
            if (fmt === 'YYYY-MM-DD') return `${dmyDash[3]}-${dmyDash[2]}-${dmyDash[1]}`;
            return `${dmyDash[1]}/${dmyDash[2]}/${dmyDash[3]}`;
        }
        // Pure YYYY-MM-DD (date-only) -> formatted without timezone shift
        const ymdDash = trimmed.match(/^(\d{4})-(\d{2})-(\d{2})$/);
        if (ymdDash) {
            const fmt = getActiveHospitalDateFormat();
            if (fmt === 'MM/DD/YYYY') return `${ymdDash[2]}/${ymdDash[3]}/${ymdDash[1]}`;
            if (fmt === 'YYYY-MM-DD') return `${ymdDash[1]}-${ymdDash[2]}-${ymdDash[3]}`;
            return `${ymdDash[3]}/${ymdDash[2]}/${ymdDash[1]}`;
        }
    }
    
    let d = typeof date === 'string' ? parseISO(date) : date;
    if (!isValid(d)) {
        d = new Date(date as any);
    }
    
    if (!isValid(d)) return typeof date === 'string' ? date : '-';
    
    return getHospitalFormattedDate(d, getActiveHospitalDateFormat(), getActiveHospitalTimezone());
};

/**
 * Formats a date with time in the configured Hospital Timezone & Clock Format.
 * Example: 2024-03-18T09:50 -> 18/03/2024 15:20
 */
export const formatDateTime = (date: Date | string | null | undefined): string => {
    if (!date) return '-';
    
    let d = typeof date === 'string' ? parseISO(date) : date;
    if (!isValid(d)) {
        d = new Date(date as any);
    }
    
    if (!isValid(d)) return '-';
    
    const tz = getActiveHospitalTimezone();
    const { year, month, day } = getHospitalDateParts(d, tz);
    const dd = String(day).padStart(2, '0');
    const mm = String(month).padStart(2, '0');
    const datePart = `${dd}/${mm}/${year}`;
    const timePart = getHospitalCurrentTime(d, undefined, tz);
    return `${datePart} ${timePart}`;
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
