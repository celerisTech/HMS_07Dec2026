'use client';

import React, { useState, useEffect, Suspense, useCallback, useMemo, useRef } from 'react';
import { useSearchParams, useRouter } from 'next/navigation';
import { format } from 'date-fns';
import { RefreshCw, Search, CheckCircle, Clock, Stethoscope, User, Calendar, Eye, Edit2, Trash2, Filter, MoreVertical, ChevronRight, ChevronDown, ChevronUp, Users, List, X, Upload, Loader2, ArrowLeft, Paperclip, Maximize2, Download, ZoomIn, ZoomOut, RotateCw, Printer, Sparkles, FileText, Activity, Droplet, FileSpreadsheet } from 'lucide-react';
import { toast } from 'sonner';
import Link from 'next/link';
import StandardHeader from '@/app/components/StandardHeader';
import ConfirmDialog from '@/app/components/ConfirmDialog';
import PatientQuickView from '@/app/components/patient-hub/PatientQuickView';
import { authService } from '@/lib/services/auth.service';
import { hmsStore } from '@/lib/services/store.service';
import { getAllowedLabCategories } from '@/lib/permissions';
import EyeDiagnosticFulfillment from '@/app/components/op/EyeDiagnosticFulfillment';
import LabReportSheet, { generateLabReportPrintHtml, GenerateLabReportPrintHtmlOptions, printHtmlInCurrentWindow } from '@/app/components/diagnostics/LabReportSheet';
import BillDescriptionMasterModal from '@/app/components/diagnostics/BillDescriptionMasterModal';

// Standard Hospital Biological Reference Intervals & Units
const STANDARD_LAB_REFERENCES: Record<string, { unit: string; range: string; min?: number; max?: number }> = {
    'blood group': { unit: '', range: 'A / B / AB / O' },
    'rh factor': { unit: '', range: 'Positive / Negative' },
    'rh typing': { unit: '', range: 'Positive / Negative' },
    'serum chloride': { unit: 'mEq/L', range: '98 - 106 mEq/L', min: 98, max: 106 },
    'chloride': { unit: 'mEq/L', range: '98 - 106 mEq/L', min: 98, max: 106 },
    'serum bicarbonate': { unit: 'mEq/L', range: '22 - 29 mEq/L', min: 22, max: 29 },
    'bicarbonate': { unit: 'mEq/L', range: '22 - 29 mEq/L', min: 22, max: 29 },
    's. bilirubin (total)': { unit: 'mg/dL', range: '0.2 - 1.2 mg/dL', min: 0.2, max: 1.2 },
    's. bilirubin (direct)': { unit: 'mg/dL', range: '0.0 - 0.3 mg/dL', min: 0, max: 0.3 },
    'direct bilirubin': { unit: 'mg/dL', range: '0.0 - 0.3 mg/dL', min: 0, max: 0.3 },
    'sgot (ast)': { unit: 'U/L', range: '5 - 40 U/L', min: 5, max: 40 },
    'sgpt (alt)': { unit: 'U/L', range: '5 - 45 U/L', min: 5, max: 45 },
    'ast': { unit: 'U/L', range: '5 - 40 U/L', min: 5, max: 40 },
    'alt': { unit: 'U/L', range: '5 - 45 U/L', min: 5, max: 45 },
    'alkaline phosphatase': { unit: 'U/L', range: '30 - 120 U/L', min: 30, max: 120 },
    'alp': { unit: 'U/L', range: '30 - 120 U/L', min: 30, max: 120 },
    'total protein': { unit: 'g/dL', range: '6.0 - 8.3 g/dL', min: 6.0, max: 8.3 },
    's. protein (total)': { unit: 'g/dL', range: '6.0 - 8.3 g/dL', min: 6.0, max: 8.3 },
    'serum albumin': { unit: 'g/dL', range: '3.5 - 5.5 g/dL', min: 3.5, max: 5.5 },
    'albumin': { unit: 'g/dL', range: '3.5 - 5.5 g/dL', min: 3.5, max: 5.5 },
    'serum globulin': { unit: 'g/dL', range: '2.0 - 3.5 g/dL', min: 2.0, max: 3.5 },
    'globulin': { unit: 'g/dL', range: '2.0 - 3.5 g/dL', min: 2.0, max: 3.5 },
    'a/g ratio': { unit: '', range: '1.2 - 2.2', min: 1.2, max: 2.2 },
    'pus cells': { unit: '/hpf', range: '0 - 5 /hpf', max: 5 },
    'epithelial cells': { unit: '/hpf', range: '0 - 5 /hpf', max: 5 },
    'r.b.c': { unit: '/hpf', range: 'Nil / occasional', max: 2 },
    'casts': { unit: '', range: 'Nil' },
    'crystals': { unit: '', range: 'Nil' },
    'colour': { unit: '', range: 'Pale Yellow' },
    'appearance': { unit: '', range: 'Clear' },
    'reaction (ph)': { unit: '', range: '4.5 - 8.0' },
    'specific gravity': { unit: '', range: '1.005 - 1.030' },
    'protein / albumin': { unit: '', range: 'Nil' },
    'glucose / sugar': { unit: '', range: 'Nil' },
    'ketone bodies': { unit: '', range: 'Nil' },
    'bile salts': { unit: '', range: 'Negative' },
    'bile pigments': { unit: '', range: 'Negative' },
    'neutrophils': { unit: '%', range: '50 - 70 %', min: 50, max: 70 },
    'lymphocytes': { unit: '%', range: '20 - 40 %', min: 20, max: 40 },
    'eosinophils': { unit: '%', range: '3 - 15 %', min: 3, max: 15 },
    'monocytes': { unit: '%', range: '2 - 8 %', min: 2, max: 8 },
    'basophils': { unit: '%', range: '0 - 1 %', min: 0, max: 1 },
    'pcv': { unit: '%', range: '37 - 54 %', min: 37, max: 54 },
    'mcv': { unit: 'fl', range: '80 - 100 fl', min: 80, max: 100 },
    'mch': { unit: 'pg', range: '27 - 34 pg', min: 27, max: 34 },
    'mchc': { unit: 'g/dl', range: '32 - 36 g/dl', min: 32, max: 36 },
    'rdw - cv': { unit: '%', range: '11 - 16 %', min: 11, max: 16 },
    'rdw - sd': { unit: 'fl', range: '35 - 56 fl', min: 35, max: 56 },
    'mpv': { unit: 'fl', range: '6.5 - 12 fl', min: 6.5, max: 12 },
    'pdw': { unit: 'fl', range: '15 - 17 fl', min: 15, max: 17 },
    'pct': { unit: '%', range: '0.108 - 0.282 %', min: 0.108, max: 0.282 },
    'p-lcr': { unit: '%', range: '15 - 35 %', min: 15, max: 35 },
    'fasting blood sugar': { unit: 'mg/dL', range: '70 - 100 mg/dL', min: 70, max: 100 },
    'post prandial blood sugar': { unit: 'mg/dL', range: '70 - 140 mg/dL', min: 70, max: 140 },
    'random blood sugar': { unit: 'mg/dL', range: '70 - 140 mg/dL', min: 70, max: 140 },
    'blood sugar': { unit: 'mg/dL', range: '70 - 140 mg/dL', min: 70, max: 140 },
    'glucose': { unit: 'mg/dL', range: '70 - 100 mg/dL', min: 70, max: 100 },
    'hba1c': { unit: '%', range: '4.0 - 5.6 %', min: 4.0, max: 5.6 },
    'hemoglobin': { unit: 'g/dL', range: '12.0 - 17.0 g/dL', min: 12.0, max: 17.0 },
    'wbc': { unit: '/cumm', range: '4000 - 11000 /cumm', min: 4000, max: 11000 },
    'rbc': { unit: 'mil/cumm', range: '4.5 - 5.9 mil/cumm', min: 4.5, max: 5.9 },
    'platelets': { unit: 'Lakhs/cumm', range: '1.5 - 4.5 Lakhs/cumm', min: 1.5, max: 4.5 },
    'platelet count': { unit: 'Lakhs/cumm', range: '1.5 - 4.5 Lakhs/cumm', min: 1.5, max: 4.5 },
    'creatinine': { unit: 'mg/dL', range: '0.7 - 1.3 mg/dL', min: 0.7, max: 1.3 },
    'urea': { unit: 'mg/dL', range: '15 - 40 mg/dL', min: 15, max: 40 },
    'blood urea': { unit: 'mg/dL', range: '15 - 40 mg/dL', min: 15, max: 40 },
    'uric acid': { unit: 'mg/dL', range: '3.5 - 7.2 mg/dL', min: 3.5, max: 7.2 },
    'total cholesterol': { unit: 'mg/dL', range: '< 200 mg/dL', max: 200 },
    'cholesterol': { unit: 'mg/dL', range: '< 200 mg/dL', max: 200 },
    'triglycerides': { unit: 'mg/dL', range: '< 150 mg/dL', max: 150 },
    'hdl cholesterol': { unit: 'mg/dL', range: '> 40 mg/dL', min: 40 },
    'ldl cholesterol': { unit: 'mg/dL', range: '< 100 mg/dL', max: 100 },
    'total bilirubin': { unit: 'mg/dL', range: '0.2 - 1.2 mg/dL', min: 0.2, max: 1.2 },
    'bilirubin': { unit: 'mg/dL', range: '0.2 - 1.2 mg/dL', min: 0.2, max: 1.2 },
    'sgot': { unit: 'U/L', range: '5 - 40 U/L', min: 5, max: 40 },
    'sgpt': { unit: 'U/L', range: '5 - 45 U/L', min: 5, max: 45 },
    'tsh': { unit: 'µIU/mL', range: '0.4 - 4.5 µIU/mL', min: 0.4, max: 4.5 },
    'esr': { unit: 'mm/hr', range: '0 - 15 mm/hr', min: 0, max: 15 },
    'serum calcium': { unit: 'mg/dL', range: '8.5 - 10.5 mg/dL', min: 8.5, max: 10.5 },
    'calcium': { unit: 'mg/dL', range: '8.5 - 10.5 mg/dL', min: 8.5, max: 10.5 },
    'serum potassium': { unit: 'mEq/L', range: '3.5 - 5.1 mEq/L', min: 3.5, max: 5.1 },
    'potassium': { unit: 'mEq/L', range: '3.5 - 5.1 mEq/L', min: 3.5, max: 5.1 },
    'serum sodium': { unit: 'mEq/L', range: '135 - 145 mEq/L', min: 135, max: 145 },
    'sodium': { unit: 'mEq/L', range: '135 - 145 mEq/L', min: 135, max: 145 }
};

interface ParamRangeBounds {
    min?: number;
    max?: number;
    isTitre?: boolean;
    strictLt?: boolean;
    strictGt?: boolean;
}

const parseNumericRange = (rangeStr?: string): ParamRangeBounds => {
    const raw = String(rangeStr || '').replace(/,/g, '').trim();
    if (!raw) return {};

    // 1. Titre / Dilution ranges like "1:20 - 1:80"
    const titreRangeMatch = raw.match(/1\s*:\s*(\d+(?:\.\d+)?)\s*(?:-|–|—|to)\s*1\s*:\s*(\d+(?:\.\d+)?)/i);
    if (titreRangeMatch) {
        const min = parseFloat(titreRangeMatch[1]);
        const max = parseFloat(titreRangeMatch[2]);
        if (!isNaN(min) && !isNaN(max)) {
            return { min, max, isTitre: true };
        }
    }

    // 2. Titre upper bound like "< 1:80" or "<= 1:80"
    const titreLtMatch = raw.match(/^(<=?|<|less\s+than)\s*1\s*:\s*(\d+(?:\.\d+)?)/i);
    if (titreLtMatch) {
        const op = titreLtMatch[1].toLowerCase();
        const max = parseFloat(titreLtMatch[2]);
        if (!isNaN(max)) {
            return { max, isTitre: true, strictLt: op === '<' || op.includes('less') };
        }
    }

    // 3. Titre lower bound like "> 1:80" or ">= 1:80"
    const titreGtMatch = raw.match(/^(>=?|>|greater\s+than|more\s+than)\s*1\s*:\s*(\d+(?:\.\d+)?)/i);
    if (titreGtMatch) {
        const op = titreGtMatch[1].toLowerCase();
        const min = parseFloat(titreGtMatch[2]);
        if (!isNaN(min)) {
            return { min, isTitre: true, strictGt: op === '>' || op.includes('greater') || op.includes('more') };
        }
    }

    // 4. Match "min - max" or "min to max" (handles decimals and optional units)
    const rangeMatch = raw.match(/(-?\d+(?:\.\d+)?)\s*(?:-|–|—|to)\s*(-?\d+(?:\.\d+)?)/i);
    if (rangeMatch) {
        const min = parseFloat(rangeMatch[1]);
        const max = parseFloat(rangeMatch[2]);
        if (!isNaN(min) && !isNaN(max)) {
            return { min, max };
        }
    }

    // 5. Match "< max" or "<= max"
    const ltMatch = raw.match(/^(?:<=?|less\s+than)\s*(-?\d+(?:\.\d+)?)/i);
    if (ltMatch) {
        const max = parseFloat(ltMatch[1]);
        if (!isNaN(max)) return { max };
    }

    // 6. Match "> min" or ">= min"
    const gtMatch = raw.match(/^(?:>=?|greater\s+than|more\s+than)\s*(-?\d+(?:\.\d+)?)/i);
    if (gtMatch) {
        const min = parseFloat(gtMatch[1]);
        if (!isNaN(min)) return { min };
    }

    return {};
};

const getStandardLabInfo = (paramName: string) => {
    const clean = String(paramName || '').toLowerCase().trim();
    if (!clean) return { unit: '', range: 'Normal Biological Limits', min: undefined, max: undefined };

    // 1. Exact match first
    if (STANDARD_LAB_REFERENCES[clean]) {
        return STANDARD_LAB_REFERENCES[clean];
    }

    // 2. Longest-key word-boundary match (prevents 'mch' matching 'mchc', or 'neutrophils' matching 'absolute neutrophils')
    const isAbsolute = clean.includes('absolute');
    const sortedEntries = Object.entries(STANDARD_LAB_REFERENCES).sort((a, b) => b[0].length - a[0].length);
    for (const [key, info] of sortedEntries) {
        if (isAbsolute && !key.includes('absolute')) continue;
        const escaped = key.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        const wordRegex = new RegExp(`(^|[^a-z0-9])${escaped}([^a-z0-9]|$)`, 'i');
        if (wordRegex.test(clean)) {
            return info;
        }
    }

    return { unit: '', range: 'Normal Biological Limits', min: undefined, max: undefined };
};

const resolveParamBounds = (
    paramName: string,
    rangeStr?: string,
    explicitMin?: number,
    explicitMax?: number
): ParamRangeBounds => {
    if (explicitMin !== undefined || explicitMax !== undefined) {
        return { min: explicitMin, max: explicitMax };
    }
    const parsed = parseNumericRange(rangeStr);
    if (parsed.min !== undefined || parsed.max !== undefined) {
        return parsed;
    }
    const std = getStandardLabInfo(paramName);
    return { min: std.min, max: std.max };
};

const autoEvaluateStatus = (
    valStr: string,
    min?: number,
    max?: number,
    bounds?: ParamRangeBounds
): 'NORMAL' | 'HIGH' | 'LOW' => {
    const trimmed = String(valStr || '').trim();
    if (!trimmed) return 'NORMAL';

    // Handle dilution / titre ratios like "1:80", "1:160", "1:8011"
    const titreMatch = trimmed.match(/^1\s*:\s*(\d+(?:\.\d+)?)$/);
    if (titreMatch && bounds?.isTitre) {
        const denom = parseFloat(titreMatch[1]);
        if (!isNaN(denom)) {
            if (max !== undefined && (bounds.strictLt ? denom >= max : denom > max)) return 'HIGH';
            if (min !== undefined && (bounds.strictGt ? denom <= min : denom < min)) return 'LOW';
            return 'NORMAL';
        }
    }

    // Handle general numeric ratios like "2:1" -> 2 / 1 = 2
    const ratioMatch = trimmed.match(/^(-?\d+(?:\.\d+)?)\s*:\s*(-?\d+(?:\.\d+)?)$/);
    if (ratioMatch) {
        const a = parseFloat(ratioMatch[1]);
        const b = parseFloat(ratioMatch[2]);
        if (!isNaN(a) && !isNaN(b) && b !== 0) {
            const ratioVal = bounds?.isTitre && a === 1 ? b : a / b;
            if (max !== undefined && (bounds?.strictLt ? ratioVal >= max : ratioVal > max)) return 'HIGH';
            if (min !== undefined && (bounds?.strictGt ? ratioVal <= min : ratioVal < min)) return 'LOW';
            return 'NORMAL';
        }
    }

    const num = parseFloat(trimmed.replace(/,/g, ''));
    if (isNaN(num)) return 'NORMAL';
    if (max !== undefined && num > max) return 'HIGH';
    if (min !== undefined && num < min) return 'LOW';
    return 'NORMAL';
};

// Modality Department Classifications matching Doctor Consultation Breakdown
const getItemDepartment = (item: any): 'LABORATORY' | 'RADIOLOGY' | 'IMAGING' => {
    const s = String(item.scanType || '').toLowerCase();
    const b = String(item.bodyPart || '').toLowerCase();

    // 1. Radiology Check
    if (
        s.includes('ct scan') || s.includes('ct ') || s === 'ct' ||
        s.includes('mri') || s.includes('mr ') ||
        s.includes('x-ray') || s.includes('x ray') || s === 'xray' ||
        s.includes('ultrasound') || s.includes('usg') ||
        b.startsWith('ct ') || b.includes('ct scan') || b.includes('mri') ||
        b.includes('x-ray') || b.includes('x ray') || b.includes('usg') || b.includes('ultrasound')
    ) {
        return 'RADIOLOGY';
    }

    // 2. Imaging & Cardiac Check
    if (
        s.includes('imaging') || s.includes('eye') || s.includes('ecg') || s.includes('echo') || s.includes('doppler') ||
        b.includes('ecg') || b.includes('echo') || b.includes('doppler') || b.includes('eye') || b.includes('fundus')
    ) {
        return 'IMAGING';
    }

    // 3. Laboratory (default covers Blood Test, Haematology, Biochemistry, Electrolytes, Serology, etc.)
    return 'LABORATORY';
};

interface DiagnosticsBreakdownTag {
    id: string;
    label: string;
    department: 'LABORATORY' | 'RADIOLOGY' | 'IMAGING';
    match: (item: any) => boolean;
}

const DIAGNOSTICS_BREAKDOWN_TAGS: DiagnosticsBreakdownTag[] = [
    // ── LABORATORY BREAKDOWNS ──
    {
        id: 'Blood Test',
        label: 'Blood Test',
        department: 'LABORATORY',
        match: (item) => String(item.scanType || '').toLowerCase() === 'blood test'
    },
    {
        id: 'Haematology',
        label: 'Haematology',
        department: 'LABORATORY',
        match: (item) => {
            const s = String(item.scanType || '').toLowerCase();
            const b = String(item.bodyPart || '').toLowerCase();
            return s === 'haematology' || ['cbc', 'hb (', 'tc (', 'dc (', 'hct', 'esr', 'platelet', 'blood group', 'rh typing', 'aec', 'pss', 'mp/mf'].some(k => b.includes(k) || s.includes(k));
        }
    },
    {
        id: 'Biochemistry',
        label: 'Biochemistry',
        department: 'LABORATORY',
        match: (item) => {
            const s = String(item.scanType || '').toLowerCase();
            const b = String(item.bodyPart || '').toLowerCase();
            return s === 'biochemistry' || ['fbs', 'ppbs', 'rbs', 'fasting blood sugar', 'blood sugar', 'hba1c', 'urea', 'creatinine', 'cholesterol', 'lipid', 'triglycerides', 'bilirubin', 'liver function', 'lft', 'rft', 'protein', 'albumin', 'calcium', 'uric acid'].some(k => b.includes(k) || s.includes(k));
        }
    },
    {
        id: 'Electrolytes',
        label: 'Electrolytes',
        department: 'LABORATORY',
        match: (item) => {
            const s = String(item.scanType || '').toLowerCase();
            const b = String(item.bodyPart || '').toLowerCase();
            return s === 'electrolytes' || ['sodium', 'potassium', 'chloride', 'bicarbonate', 'electrolytes'].some(k => b.includes(k) || s.includes(k));
        }
    },
    {
        id: 'Enzymes Assay',
        label: 'Enzymes Assay',
        department: 'LABORATORY',
        match: (item) => {
            const s = String(item.scanType || '').toLowerCase();
            const b = String(item.bodyPart || '').toLowerCase();
            return s === 'enzymes assay' || s.includes('enzymes') || ['sgot', 'sgpt', 'alp', 'ggt', 'amylase', 'lipase', 'trop-i', 'trop-t', 'cpk', 'ldh'].some(k => b.includes(k) || s.includes(k));
        }
    },
    {
        id: 'Immuno - Serology',
        label: 'Immuno - Serology',
        department: 'LABORATORY',
        match: (item) => {
            const s = String(item.scanType || '').toLowerCase();
            const b = String(item.bodyPart || '').toLowerCase();
            return s.includes('serology') || ['widal', 'c.r.p', 'crp', 'r.a. factor', 'ra factor', 'aso', 'hiv', 'hbsag', 'hcv', 'procalcitonin', 'dengue', 'ns1'].some(k => b.includes(k) || s.includes(k));
        }
    },
    {
        id: 'Urine Analysis',
        label: 'Urine Analysis',
        department: 'LABORATORY',
        match: (item) => {
            const s = String(item.scanType || '').toLowerCase();
            const b = String(item.bodyPart || '').toLowerCase();
            return s.includes('urine') || b.includes('urine') || ['upt', 'ketones', 'pus cells', 'microalbumin', 'protein / creatinine'].some(k => b.includes(k) || s.includes(k));
        }
    },
    {
        id: 'Coagulation Assay',
        label: 'Coagulation Assay',
        department: 'LABORATORY',
        match: (item) => {
            const s = String(item.scanType || '').toLowerCase();
            const b = String(item.bodyPart || '').toLowerCase();
            return s === 'coagulation assay' || s.includes('coagulation') || ['bt (', 'ct (', 'clotting time', 'bleeding time', 'pt - inr', 'inr', 'aptt', 'd-dimer', 'd.dimer', 'fibrinogen'].some(k => b.includes(k) || s.includes(k));
        }
    },
    {
        id: 'Culture & Drug Sensitivity',
        label: 'Culture & Sensitivity',
        department: 'LABORATORY',
        match: (item) => {
            const s = String(item.scanType || '').toLowerCase();
            const b = String(item.bodyPart || '').toLowerCase();
            return s.includes('culture') || b.includes('culture') || b.includes('sensitivity');
        }
    },
    {
        id: 'Endocrinology',
        label: 'Endocrinology',
        department: 'LABORATORY',
        match: (item) => {
            const s = String(item.scanType || '').toLowerCase();
            const b = String(item.bodyPart || '').toLowerCase();
            return s === 'endocrinology' || ['t3', 't4', 'ft3', 'ft4', 'tsh', 'thyroid', 'anti-tpo', 'prolactin', 'cortisol', 'psa', 'vitamin'].some(k => b.includes(k) || s.includes(k));
        }
    },
    {
        id: 'Routine Packages',
        label: 'Routine Packages',
        department: 'LABORATORY',
        match: (item) => {
            const s = String(item.scanType || '').toLowerCase();
            const b = String(item.bodyPart || '').toLowerCase();
            return s === 'routine packages' || ['renal function', 'liver function profile', 'lipid profile', 'cardiac panel', 'diabetic panel', 'fever profile'].some(k => b.includes(k));
        }
    },
    {
        id: 'Master Health Packages',
        label: 'Master Health Packages',
        department: 'LABORATORY',
        match: (item) => {
            const s = String(item.scanType || '').toLowerCase();
            const b = String(item.bodyPart || '').toLowerCase();
            return s === 'master health packages' || b.includes('master health') || b.includes('executive health') || b.includes('package');
        }
    },

    // ── RADIOLOGY BREAKDOWNS ──
    {
        id: 'CT Scan',
        label: 'CT Scan',
        department: 'RADIOLOGY',
        match: (item) => {
            const s = String(item.scanType || '').toLowerCase();
            const b = String(item.bodyPart || '').toLowerCase();
            return s === 'ct scan' || s.includes('ct') || b.startsWith('ct ') || b.includes(' ct');
        }
    },
    {
        id: 'MRI Scan',
        label: 'MRI Scan',
        department: 'RADIOLOGY',
        match: (item) => {
            const s = String(item.scanType || '').toLowerCase();
            const b = String(item.bodyPart || '').toLowerCase();
            return s.includes('mri') || s.includes('mr ') || b.includes('mri');
        }
    },
    {
        id: 'X-Ray',
        label: 'X-Ray',
        department: 'RADIOLOGY',
        match: (item) => {
            const s = String(item.scanType || '').toLowerCase();
            const b = String(item.bodyPart || '').toLowerCase();
            return s.includes('x-ray') || s.includes('x ray') || s === 'xray' || b.includes('x-ray') || b.includes('x ray');
        }
    },
    {
        id: 'Ultrasound',
        label: 'Ultrasound',
        department: 'RADIOLOGY',
        match: (item) => {
            const s = String(item.scanType || '').toLowerCase();
            const b = String(item.bodyPart || '').toLowerCase();
            return s.includes('ultrasound') || s.includes('usg') || b.includes('ultrasound') || b.includes('usg');
        }
    },
    {
        id: 'Abdomen',
        label: 'Abdomen',
        department: 'RADIOLOGY',
        match: (item) => {
            const b = String(item.bodyPart || '').toLowerCase();
            return ['abdomen', 'liver', 'gallbladder', 'spleen', 'kub', 'kidney'].some(k => b.includes(k));
        }
    },
    {
        id: 'Brain',
        label: 'Brain / Neuro',
        department: 'RADIOLOGY',
        match: (item) => {
            const b = String(item.bodyPart || '').toLowerCase();
            return ['brain', 'neuro', 'cranial', 'head', 'skull', 'orbit', 'pns'].some(k => b.includes(k));
        }
    },
    {
        id: 'Spine',
        label: 'Spine',
        department: 'RADIOLOGY',
        match: (item) => {
            const b = String(item.bodyPart || '').toLowerCase();
            return ['spine', 'lumbar', 'cervical', 'dorsal', 'thoracic', 'ls spine'].some(k => b.includes(k));
        }
    },
    {
        id: 'Chest',
        label: 'Chest',
        department: 'RADIOLOGY',
        match: (item) => {
            const b = String(item.bodyPart || '').toLowerCase();
            return ['chest', 'thorax', 'lung', 'pleural'].some(k => b.includes(k));
        }
    },
    {
        id: 'Pelvis',
        label: 'Pelvis & Hip',
        department: 'RADIOLOGY',
        match: (item) => {
            const b = String(item.bodyPart || '').toLowerCase();
            return ['pelvis', 'hip', 'si joint'].some(k => b.includes(k));
        }
    },
    {
        id: 'Extremities',
        label: 'Knee / Extremities',
        department: 'RADIOLOGY',
        match: (item) => {
            const b = String(item.bodyPart || '').toLowerCase();
            return ['knee', 'shoulder', 'ankle', 'foot', 'wrist', 'hand', 'elbow', 'leg', 'arm'].some(k => b.includes(k));
        }
    },

    // ── IMAGING & CARDIAC BREAKDOWNS ──
    {
        id: 'ECG',
        label: 'ECG',
        department: 'IMAGING',
        match: (item) => {
            const s = String(item.scanType || '').toLowerCase();
            const b = String(item.bodyPart || '').toLowerCase();
            return s.includes('ecg') || b.includes('ecg') || b.includes('electrocardiogram');
        }
    },
    {
        id: 'ECHO',
        label: 'ECHO',
        department: 'IMAGING',
        match: (item) => {
            const s = String(item.scanType || '').toLowerCase();
            const b = String(item.bodyPart || '').toLowerCase();
            return s.includes('echo') || b.includes('echo') || b.includes('echocardiogram');
        }
    },
    {
        id: 'Color Doppler',
        label: 'Color Doppler',
        department: 'IMAGING',
        match: (item) => {
            const s = String(item.scanType || '').toLowerCase();
            const b = String(item.bodyPart || '').toLowerCase();
            return s.includes('doppler') || b.includes('doppler');
        }
    },
    {
        id: 'Eye',
        label: 'Eye / Ophthalmology',
        department: 'IMAGING',
        match: (item) => {
            const s = String(item.scanType || '').toLowerCase();
            const b = String(item.bodyPart || '').toLowerCase();
            return s.includes('eye') || b.includes('eye') || b.includes('fundus') || b.includes('vision');
        }
    },
    {
        id: 'General Imaging',
        label: 'General Imaging',
        department: 'IMAGING',
        match: (item) => {
            const s = String(item.scanType || '').toLowerCase();
            return s.includes('imaging');
        }
    }
];

// Departments will be derived dynamically from master tests and active orders

function DiagnosticsDashboardContent() {
    const [orders, setOrders] = useState<any[]>(() => hmsStore.get('diagnostics_orders') || []);
    const [labPrintOptions, setLabPrintOptions] = useState<GenerateLabReportPrintHtmlOptions | null>(null);
    const [labPrintPaperSize, setLabPrintPaperSize] = useState<'AUTO' | 'A4' | 'A5'>('AUTO');
    const labPrintIframeRef = useRef<HTMLIFrameElement>(null);
    const labPrintHtml = useMemo(() => {
        if (!labPrintOptions) return '';
        return generateLabReportPrintHtml({
            ...labPrintOptions,
            paperSize: labPrintPaperSize,
            autoPrint: false,
            hideToolbar: true,
        });
    }, [labPrintOptions, labPrintPaperSize]);
    const [masterTests, setMasterTests] = useState<any[]>(() => hmsStore.get('diagnostics_master_tests') || []);
    const [loading, setLoading] = useState<boolean>(() => !hmsStore.get('diagnostics_orders'));
    const [searchTerm, setSearchTerm] = useState('');
    const [selectedDepartment, setSelectedDepartment] = useState<'ALL' | 'LABORATORY' | 'RADIOLOGY' | 'IMAGING'>('ALL');
    const [patientTypeFilter, setPatientTypeFilter] = useState<'ALL' | 'IP' | 'OP'>('ALL');
    const [activeTab, setActiveTab] = useState('ALL');
    const [statusFilter, setStatusFilter] = useState('ALL');
    const [dateFilterMode, setDateFilterMode] = useState<'ALL' | 'SINGLE' | 'RANGE'>('ALL');
    const [filterDate, setFilterDate] = useState(format(new Date(), 'yyyy-MM-dd'));
    const [filterStartDate, setFilterStartDate] = useState('');
    const [filterEndDate, setFilterEndDate] = useState('');
    const [currentPage, setCurrentPage] = useState(1);
    const [pageSize, setPageSize] = useState(50);
    const [itemResults, setItemResults] = useState<Record<string, any>>({});
    const [selectedItem, setSelectedItem] = useState<any>(null);
    const [isViewModalOpen, setIsViewModalOpen] = useState(false);
    const [isEditModalOpen, setIsEditModalOpen] = useState(false);
    const [selectedBatchGroup, setSelectedBatchGroup] = useState<PatientGroup | null>(null);
    const [isBatchEditModalOpen, setIsBatchEditModalOpen] = useState(false);
    const [isBatchViewModalOpen, setIsBatchViewModalOpen] = useState(false);
    const [batchResults, setBatchResults] = useState<Record<string, any>>({});
    const [savingBatch, setSavingBatch] = useState(false);
    const [autosaveStatus, setAutosaveStatus] = useState<'idle' | 'saving' | 'saved' | 'error'>('idle');
    const hasBatchEditsRef = useRef(false);
    const autosaveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

    // Delete confirm state
    const [viewMode, setViewMode] = useState<'grouped' | 'flat'>('grouped');
    const [expandedPatientKeys, setExpandedPatientKeys] = useState<Set<string>>(new Set());

    const toggleExpandPatient = (key: string) => {
        setExpandedPatientKeys(prev => {
            const next = new Set(prev);
            if (next.has(key)) next.delete(key);
            else next.add(key);
            return next;
        });
    };

    const [itemToDelete, setItemToDelete] = useState<string | null>(null);
    const [isDeleting, setIsDeleting] = useState(false);
    const [uploading, setUploading] = useState(false);
    const [startingProcedure, setStartingProcedure] = useState(false);
    const [userPrivilege, setUserPrivilege] = useState<any>(null);
    const [zoomedScan, setZoomedScan] = useState<string | null>(null);
    const [zoomLevel, setZoomLevel] = useState(1);
    const [rotation, setRotation] = useState(0);
    const [quickViewPatientId, setQuickViewPatientId] = useState<string | null>(null);

    const handleOpenZoom = (url: string) => {
        setZoomLevel(1);
        setRotation(0);
        setZoomedScan(url);
    };

    const handleCloseZoom = () => {
        setZoomedScan(null);
        setZoomLevel(1);
        setRotation(0);
    };

    useEffect(() => {
        if (zoomedScan) {
            setZoomLevel(1);
            setRotation(0);
        }
    }, [zoomedScan]);

    const router = useRouter();
    const searchParams = useSearchParams();
    const patientIdParam = searchParams.get('patientId');
    const returnUrl = searchParams.get('returnUrl');
    const statusParam = searchParams.get('status');

    useEffect(() => {
        if (statusParam) {
            const upper = statusParam.toUpperCase();
            if (['ALL', 'PENDING', 'IN_PROGRESS', 'COMPLETED', 'CANCELLED'].includes(upper)) {
                setStatusFilter(upper);
                setCurrentPage(1);
            }
        }
    }, [statusParam]);

    const handleNavigateBack = useCallback(() => {
        if (returnUrl) {
            router.push(returnUrl);
        } else if (patientIdParam) {
            router.push(`/patients/${patientIdParam}?tab=investigations&returnUrl=${encodeURIComponent(returnUrl || '/diagnostics')}`);
        } else if (typeof window !== 'undefined' && window.history.length > 1) {
            router.back();
        } else {
            router.push('/dashboard');
        }
    }, [returnUrl, patientIdParam, router]);

    // Handle Escape key to close any active modal or navigate back to caller
    useEffect(() => {
        const handleKeyDown = (e: KeyboardEvent) => {
            if (e.key === 'Escape') {
                if (quickViewPatientId) {
                    setQuickViewPatientId(null);
                } else if (zoomedScan) {
                    handleCloseZoom();
                } else if (itemToDelete) {
                    setItemToDelete(null);
                } else if (isEditModalOpen) {
                    setIsEditModalOpen(false);
                } else if (isViewModalOpen) {
                    setIsViewModalOpen(false);
                } else if (isBatchEditModalOpen) {
                    setIsBatchEditModalOpen(false);
                } else if (isBatchViewModalOpen) {
                    setIsBatchViewModalOpen(false);
                } else {
                    const target = e.target as HTMLElement;
                    if (['INPUT', 'TEXTAREA', 'SELECT'].includes(target?.tagName)) {
                        target.blur();
                        return;
                    }
                    // No modal open: Esc navigates back to where the user entered from
                    handleNavigateBack();
                }
            }
        };
        window.addEventListener('keydown', handleKeyDown);
        return () => window.removeEventListener('keydown', handleKeyDown);
    }, [quickViewPatientId, zoomedScan, itemToDelete, isEditModalOpen, isViewModalOpen, isBatchEditModalOpen, isBatchViewModalOpen, handleNavigateBack]);

    useEffect(() => {
        const user = authService.getCurrentUser();
        if (user) {
            setUserPrivilege(user.privilege);
        }
    }, []);

    // Handle deep-linking search
    useEffect(() => {
        if (patientIdParam) {
            setSearchTerm(patientIdParam);
            setStatusFilter('ALL'); // Reset status filter to find all tests
        }
    }, [patientIdParam]);

    const fetchMasterTests = async () => {
        const cached = hmsStore.get<any[]>('diagnostics_master_tests');
        if (cached && cached.length > 0) {
            setMasterTests(cached);
            return;
        }
        try {
            const res = await fetch('/api/admin/diagnostics');
            const result = await res.json();
            if (result.success) {
                setMasterTests(result.data);
                hmsStore.set('diagnostics_master_tests', result.data, 600000);
            }
        } catch (e) {
            console.error('Error fetching master tests:', e);
        }
    };

    const fetchOrders = async (showSpinner = false) => {
        if (showSpinner) setLoading(true);
        try {
            const res = await fetch('/api/diagnostics');
            const result = await res.json();
            if (result.success) {
                setOrders(result.data);
                hmsStore.set('diagnostics_orders', result.data, 30000);
            } else {
                toast.error('Failed to load diagnostic orders');
            }
        } catch (error) {
            console.error(error);
            toast.error('Error fetching data');
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        const hasCached = !!hmsStore.get('diagnostics_orders');
        fetchMasterTests();
        fetchOrders(!hasCached);
        // Poll for updates every 30 seconds silently when tab is visible
        const interval = setInterval(() => {
            if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return;
            fetchOrders(false);
        }, 30000);
        const handleVisibility = () => {
            if (document.visibilityState === 'visible') fetchOrders(false);
        };
        document.addEventListener('visibilitychange', handleVisibility);
        return () => {
            clearInterval(interval);
            document.removeEventListener('visibilitychange', handleVisibility);
        };
    }, []);

    // Derive Dynamic Categories
    const derivedCategories = Array.from(new Set([
        ...masterTests.map(t => t.category),
        ...orders.flatMap(o => o.items.map((i: any) => i.scanType))
    ]))
        .filter(cat => {
            if (!userPrivilege) return true;
            const allowed = getAllowedLabCategories(userPrivilege);
            return allowed === null || allowed.includes(cat);
        })
        .sort();


    useEffect(() => {
        if (!activeTab) {
            setActiveTab('ALL');
        }
    }, [activeTab]);

    const updateItemStatus = async (itemId: string, newStatus: string, result?: string, attachmentUrl?: string) => {
        try {
            const res = await fetch(`/api/diagnostics/${itemId}`, {
                method: 'PATCH',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    status: newStatus,
                    ...(result !== undefined && { result }),
                    ...(attachmentUrl !== undefined && { attachmentUrl })
                })
            });
            const resultData = await res.json();
            if (resultData.success) {
                toast.success('Status updated');
                fetchOrders(); // refresh data
                return true;
            } else {
                toast.error(resultData.error || 'Failed to update status');
                return false;
            }
        } catch (error) {
            console.error(error);
            toast.error('Error updating status');
            return false;
        }
    };

    const handleStartProcedure = async () => {
        if (!selectedItem) return;
        setStartingProcedure(true);
        try {
            const success = await updateItemStatus(selectedItem.id, 'IN_PROGRESS');
            if (success) {
                setSelectedItem((prev: any) => prev ? { ...prev, status: 'IN_PROGRESS' } : null);
            }
        } catch (error) {
            console.error('Error starting procedure:', error);
        } finally {
            setStartingProcedure(false);
        }
    };

    const handlePrintLabReport = (item: any) => {
        let parsed: any = null;
        try {
            if (typeof item.result === 'string' && item.result.trim().startsWith('{')) {
                parsed = JSON.parse(item.result);
            }
        } catch { }

        const configuredParams = getOrderConfiguredParameters(item);
        const paramsList = (parsed?.parameters && Array.isArray(parsed.parameters) && parsed.parameters.length > 0)
            ? parsed.parameters
            : configuredParams.map((p: any) => ({
                name: p.name,
                value: parsed ? (parsed[p.name] !== undefined ? parsed[p.name] : '') : '',
                unit: p.unit || '',
                range: p.range || ''
            }));

        setLabPrintPaperSize('AUTO');
        setLabPrintOptions({
            patient: {
                firstName: item.patientName,
                patientId: item.patientId,
                age: item.patientAge || item.age,
                gender: item.patientGender || item.gender,
                primaryDoctor: { name: item.doctorName }
            },
            item,
            parsedResult: parsed,
            parameters: paramsList,
        });
    };

    const handleStatusToggle = (itemId: string, field: string, status: string) => {
        setItemResults(prev => ({
            ...prev,
            [itemId]: {
                ...(prev[itemId] || {}),
                [`${field}_status`]: status
            }
        }));
    };

    const findMasterDiagnosticTest = useCallback((item: any) => {
        if (!item || !masterTests || masterTests.length === 0) return null;
        const itemTestName = String(item.bodyPart || '').trim().toLowerCase();
        const itemScanType = String(item.scanType || '').trim().toLowerCase();

        // 1. Exact match on testName or code
        let match = masterTests.find((t: any) => 
            t.testName.toLowerCase() === itemTestName || 
            (t.code && t.code.toLowerCase() === itemTestName)
        );
        if (match) return match;

        // 2. Normalized match (strip parentheses, e.g. "CBC (Complete Blood Count)" -> "cbc", "complete blood count")
        const cleanItemName = itemTestName.replace(/\(.*?\)/g, '').trim();
        if (cleanItemName) {
            match = masterTests.find((t: any) => {
                const cleanTName = t.testName.toLowerCase().replace(/\(.*?\)/g, '').trim();
                return cleanTName === cleanItemName || (t.code && t.code.toLowerCase() === cleanItemName);
            });
            if (match) return match;
        }

        // 3. Substring matching for known packages / common aliases
        match = masterTests.find((t: any) => {
            const tLower = t.testName.toLowerCase();
            if (itemTestName.includes('cbc') && tLower.includes('cbc')) return true;
            if (itemTestName.includes('wbc') && !itemTestName.includes('cbc') && tLower.includes('wbc')) return true;
            if (itemTestName.includes('platelet') && tLower.includes('platelet')) return true;
            if (itemTestName.includes('esr') && tLower.includes('esr')) return true;
            if (itemTestName.includes('blood group') && tLower.includes('blood group')) return true;
            if (itemTestName.includes('renal') && tLower.includes('renal')) return true;
            if (itemTestName.includes('liver') && tLower.includes('liver')) return true;
            if (itemTestName.includes('lipid') && tLower.includes('lipid')) return true;
            if (itemTestName.includes('thyroid') && tLower.includes('thyroid')) return true;
            if (itemTestName.includes('urine complete') && tLower.includes('urine complete')) return true;
            if (itemTestName.includes('electrolytes') && tLower.includes('electrolytes')) return true;
            return false;
        });

        return match || null;
    }, [masterTests]);

    const getOrderConfiguredParameters = useCallback((item: any) => {
        if (!item) return [];
        const master = findMasterDiagnosticTest(item);
        if (master && Array.isArray(master.parameters) && master.parameters.length > 0) {
            return master.parameters.map((p: any) => {
                const rangeStr = p.general || p.normalRange || p.range || 'Normal Biological Limits';
                const parsedRange = parseNumericRange(rangeStr);
                return {
                    name: p.name || p.testName,
                    unit: p.unit || '',
                    range: rangeStr,
                    male: p.male || '',
                    female: p.female || '',
                    children: p.children || '',
                    min: p.min !== undefined ? p.min : parsedRange.min,
                    max: p.max !== undefined ? p.max : parsedRange.max,
                };
            });
        }

        const testNameLower = String(item.bodyPart || item.scanType || '').toLowerCase();

        // Smart fallbacks for common hospital lab investigations
        if (testNameLower.includes('blood group') || testNameLower.includes('rh typing')) {
            return [
                { name: 'Blood Group', unit: '', range: 'A / B / AB / O', male: '', female: '', children: '' },
                { name: 'Rh Factor', unit: '', range: 'Positive / Negative', male: '', female: '', children: '' }
            ];
        }
        if (testNameLower.includes('electrolytes')) {
            return [
                { name: 'Serum Sodium', unit: 'mEq/L', range: '135 - 145 mEq/L', min: 135, max: 145, male: '', female: '', children: '' },
                { name: 'Serum Potassium', unit: 'mEq/L', range: '3.5 - 5.1 mEq/L', min: 3.5, max: 5.1, male: '', female: '', children: '' },
                { name: 'Serum Chloride', unit: 'mEq/L', range: '98 - 106 mEq/L', min: 98, max: 106, male: '', female: '', children: '' },
                { name: 'Serum Bicarbonate', unit: 'mEq/L', range: '22 - 29 mEq/L', min: 22, max: 29, male: '', female: '', children: '' }
            ];
        }
        if (testNameLower.includes('urine complete') || testNameLower.includes('urine routine') || (testNameLower.includes('urine') && !testNameLower.includes('culture'))) {
            return [
                { name: 'Colour', unit: '', range: 'Pale Yellow', male: '', female: '', children: '' },
                { name: 'Appearance', unit: '', range: 'Clear', male: '', female: '', children: '' },
                { name: 'Reaction (pH)', unit: '', range: '4.5 - 8.0', male: '', female: '', children: '' },
                { name: 'Specific Gravity', unit: '', range: '1.005 - 1.030', male: '', female: '', children: '' },
                { name: 'Protein / Albumin', unit: '', range: 'Nil', male: '', female: '', children: '' },
                { name: 'Glucose / Sugar', unit: '', range: 'Nil', male: '', female: '', children: '' },
                { name: 'Ketone Bodies', unit: '', range: 'Nil', male: '', female: '', children: '' },
                { name: 'Bile Salts', unit: '', range: 'Negative', male: '', female: '', children: '' },
                { name: 'Bile Pigments', unit: '', range: 'Negative', male: '', female: '', children: '' },
                { name: 'Pus Cells', unit: '/hpf', range: '0 - 5 /hpf', max: 5, male: '', female: '', children: '' },
                { name: 'Epithelial Cells', unit: '/hpf', range: '0 - 5 /hpf', max: 5, male: '', female: '', children: '' },
                { name: 'R.B.C', unit: '/hpf', range: 'Nil / occasional', max: 2, male: '', female: '', children: '' },
                { name: 'Casts', unit: '', range: 'Nil', male: '', female: '', children: '' },
                { name: 'Crystals', unit: '', range: 'Nil', male: '', female: '', children: '' }
            ];
        }
        if (testNameLower.includes('complete blood count') || testNameLower.includes('cbc')) {
            return [
                { name: 'Haemoglobin', unit: 'g/dL', range: '11 - 16 g/dL', min: 11, max: 16, male: '', female: '', children: '' },
                { name: 'Total WBC Count', unit: 'cells/cumm', range: '4000 - 10000 cells/cumm', min: 4000, max: 10000, male: '', female: '', children: '' },
                { name: 'Neutrophils', unit: '%', range: '50 - 70 %', min: 50, max: 70, male: '', female: '', children: '' },
                { name: 'Lymphocytes', unit: '%', range: '20 - 40 %', min: 20, max: 40, male: '', female: '', children: '' },
                { name: 'Eosinophils', unit: '%', range: '3 - 15 %', min: 3, max: 15, male: '', female: '', children: '' },
                { name: 'Monocytes', unit: '%', range: '2 - 8 %', min: 2, max: 8, male: '', female: '', children: '' },
                { name: 'Basophils', unit: '%', range: '0 - 1 %', min: 0, max: 1, male: '', female: '', children: '' },
                { name: 'Red Blood Cell ( RBC ) Count', unit: 'million/cumm', range: '3.5 - 5.5 million/cumm', min: 3.5, max: 5.5, male: '', female: '', children: '' },
                { name: 'PCV', unit: '%', range: '37 - 54 %', min: 37, max: 54, male: '', female: '', children: '' },
                { name: 'MCV', unit: 'fl', range: '80 - 100 fl', min: 80, max: 100, male: '', female: '', children: '' },
                { name: 'MCH', unit: 'pg', range: '27 - 34 pg', min: 27, max: 34, male: '', female: '', children: '' },
                { name: 'MCHC', unit: 'g/dl', range: '32 - 36 g/dl', min: 32, max: 36, male: '', female: '', children: '' },
                { name: 'Platelet Count', unit: 'cells/cumm', range: '150000 - 400000 cells/cumm', min: 150000, max: 400000, male: '', female: '', children: '' },
                { name: 'Absolute Neutrophils', unit: 'cells/cumm', range: '2000 - 7000 cells/cumm', min: 2000, max: 7000, male: '', female: '', children: '' },
                { name: 'Absolute Lymphocytes', unit: 'cells/cumm', range: '800 - 4000 cells/cumm', min: 800, max: 4000, male: '', female: '', children: '' },
                { name: 'Absolute Eosinophils', unit: 'cells/cumm', range: '20 - 500 cells/cumm', min: 20, max: 500, male: '', female: '', children: '' },
                { name: 'RDW - CV', unit: '%', range: '11 - 16 %', min: 11, max: 16, male: '', female: '', children: '' },
                { name: 'RDW - SD', unit: 'fl', range: '35 - 56 fl', min: 35, max: 56, male: '', female: '', children: '' },
                { name: 'MPV', unit: 'fl', range: '6.5 - 12 fl', min: 6.5, max: 12, male: '', female: '', children: '' },
                { name: 'PDW', unit: 'fl', range: '15 - 17 fl', min: 15, max: 17, male: '', female: '', children: '' },
                { name: 'PCT', unit: '%', range: '0.108 - 0.282 %', min: 0.108, max: 0.282, male: '', female: '', children: '' },
                { name: 'P-LCR', unit: '%', range: '15 - 35 %', min: 15, max: 35, male: '', female: '', children: '' }
            ];
        }
        if (testNameLower.includes('lipid profile')) {
            return [
                { name: 'Total Cholesterol', unit: 'mg/dL', range: '< 200 mg/dL', max: 200, male: '', female: '', children: '' },
                { name: 'Triglycerides', unit: 'mg/dL', range: '< 150 mg/dL', max: 150, male: '', female: '', children: '' },
                { name: 'HDL Cholesterol', unit: 'mg/dL', range: '> 40 mg/dL', min: 40, male: '', female: '', children: '' },
                { name: 'LDL Cholesterol', unit: 'mg/dL', range: '< 100 mg/dL', max: 100, male: '', female: '', children: '' },
                { name: 'VLDL Cholesterol', unit: 'mg/dL', range: '5 - 40 mg/dL', min: 5, max: 40, male: '', female: '', children: '' }
            ];
        }
        if (testNameLower.includes('protein (total)') || testNameLower.includes('total protein')) {
            return [
                { name: 'Total Protein', unit: 'g/dL', range: '6.0 - 8.3 g/dL', min: 6.0, max: 8.3, male: '', female: '', children: '' },
                { name: 'Serum Albumin', unit: 'g/dL', range: '3.5 - 5.5 g/dL', min: 3.5, max: 5.5, male: '', female: '', children: '' },
                { name: 'Serum Globulin', unit: 'g/dL', range: '2.0 - 3.5 g/dL', min: 2.0, max: 3.5, male: '', female: '', children: '' },
                { name: 'A/G Ratio', unit: '', range: '1.2 - 2.2', min: 1.2, max: 2.2, male: '', female: '', children: '' }
            ];
        }

        // Fallback to comma-separated fields in item.bodyPart or scanType
        const isGeneral = !item.bodyPart || item.bodyPart === 'General' || item.bodyPart === 'N/A';
        const rawFields = isGeneral ? [] : (typeof item.bodyPart === 'string' ? item.bodyPart.split(',').map((s: string) => s.trim()) : []);
        const fields = rawFields.length > 0 ? rawFields : [item.scanType || 'Result'];
        return fields.map((f: string) => {
            const std = getStandardLabInfo(f);
            return {
                name: f,
                unit: std.unit || '',
                range: std.range || 'Normal Biological Limits',
                male: '',
                female: '',
                children: '',
                min: std.min,
                max: std.max
            };
        });
    }, [findMasterDiagnosticTest]);

    const getLiveReportSummary = (item: any) => {
        if (!item) return '';
        const current = itemResults[item.id] || {};
        const configuredParams = getOrderConfiguredParameters(item);
        const fields = configuredParams.map((p: any) => p.name);

        const filledParams = configuredParams
            .map((param: any) => {
                const f = param.name;
                const val = current[f] || (fields.length === 1 && current.value ? current.value : '');
                const std = getStandardLabInfo(f);
                const unit = current[`${f}_unit`] || param.unit || std.unit || '';
                const range = current[`${f}_range`] || param.range || std.range || '';
                const status = current[`${f}_status`] || autoEvaluateStatus(val, param.min ?? std.min, param.max ?? std.max);
                return { name: f, value: val, unit, range, status };
            })
            .filter((p: any) => String(p.value ?? '').trim().length > 0);

        const impression = String(current.impression ?? '').trim();
        const findings = String(current.findings ?? '').trim();

        let parts: string[] = [];
        if (filledParams.length > 0) {
            parts.push(filledParams.map((p: any) => `${p.name}: ${p.value} ${p.unit} [${p.status}] (Ref: ${p.range})`).join(' | '));
        }
        if (impression) {
            const cleanImpression = impression.replace(/^IMPRESSION:\s*/i, '');
            parts.push(`IMPRESSION: ${cleanImpression}`);
        }
        if (findings && !parts.some((p: string) => p.includes(findings))) {
            parts.push(`Technician Remarks: ${findings}`);
        }
        return parts.join('\n');
    };

    const handleAutoGenerateSummary = (item: any) => {
        const itemId = item.id;
        const current = itemResults[itemId] || {};
        const configuredParams = getOrderConfiguredParameters(item);
        const fields = configuredParams.map((p: any) => p.name);

        const isImaging = ['x-ray', 'ct scan', 'mri scan', 'ultrasound', 'imaging', 'scan'].some(t => item.scanType?.toLowerCase().includes(t));

        if (isImaging) {
            const imagingText = `Radiological examination of ${item.bodyPart && item.bodyPart !== 'N/A' ? item.bodyPart : item.scanType}: Evaluated anatomical structures demonstrate normal morphological contours. No acute focal lesion, structural defect, effusion, or pathological radiopacity identified. IMPRESSION: Examination is within expected normal radiological limits.`;
            setItemResults(prev => ({
                ...prev,
                [itemId]: {
                    ...(prev[itemId] || {}),
                    impression: imagingText
                }
            }));
            toast.success('Generated radiological report summary');
            return;
        }

        const structured = configuredParams.map((param: any) => {
            const f = param.name;
            const val = current[f] || (fields.length === 1 && current.value ? current.value : '');
            const std = getStandardLabInfo(f);
            const unit = current[`${f}_unit`] || param.unit || std.unit || '';
            const range = current[`${f}_range`] || param.range || std.range || '';
            const status = current[`${f}_status`] || autoEvaluateStatus(val, param.min ?? std.min, param.max ?? std.max);
            return { name: f, value: val, unit, range, status, min: param.min ?? std.min, max: param.max ?? std.max };
        });

        const withValues = structured.filter((p: any) => String(p.value ?? '').trim().length > 0);
        if (withValues.length === 0) {
            toast.error('Please enter observed test value first');
            return;
        }

        const paramLines = withValues.map((p: any) => {
            const flag = p.status === 'HIGH' ? 'High / Elevated' : p.status === 'LOW' ? 'Low / Decreased' : p.status === 'CRITICAL' ? 'Critical' : 'Within Normal Limits';
            return `${p.name}: ${p.value} ${p.unit} (Biological Reference: ${p.range}) - [${flag}]`;
        });

        const abnormalParams = withValues.filter((p: any) => p.status === 'HIGH' || p.status === 'LOW' || p.status === 'CRITICAL');
        let impressionSnippet = '';

        // Check for specific clinical tests to provide specialized hospital interpretation
        const fbs = withValues.find((p: any) => p.name.toLowerCase().includes('fasting blood sugar') || p.name.toLowerCase().includes('fbs'));
        const ppbs = withValues.find((p: any) => p.name.toLowerCase().includes('post prandial') || p.name.toLowerCase().includes('ppbs'));
        const hba1c = withValues.find((p: any) => p.name.toLowerCase().includes('hba1c'));

        if (fbs) {
            const fbsVal = parseFloat(fbs.value);
            if (!isNaN(fbsVal)) {
                if (fbsVal >= 126) {
                    impressionSnippet = `Fasting plasma glucose (${fbs.value} ${fbs.unit}) is elevated into the diabetic range (>= 126 mg/dL). Diagnostic of Diabetes Mellitus if confirmed on repeat testing. Advise clinical correlation, HbA1c review, and dietary counseling.`;
                } else if (fbsVal >= 100) {
                    impressionSnippet = `Fasting plasma glucose (${fbs.value} ${fbs.unit}) is in impaired fasting glucose / prediabetic range (100 - 125 mg/dL). Lifestyle intervention and periodic glycemic monitoring recommended.`;
                } else if (fbsVal < 70) {
                    impressionSnippet = `Fasting plasma glucose (${fbs.value} ${fbs.unit}) indicates hypoglycemia (< 70 mg/dL). Immediate clinical correction recommended.`;
                } else {
                    impressionSnippet = `Fasting plasma glucose (${fbs.value} ${fbs.unit}) is within normal physiological biological limits (70 - 100 mg/dL). Normal fasting glycemic status.`;
                }
            }
        } else if (hba1c) {
            const a1cVal = parseFloat(hba1c.value);
            if (!isNaN(a1cVal)) {
                if (a1cVal >= 6.5) {
                    impressionSnippet = `Glycated Hemoglobin (HbA1c: ${hba1c.value}%) indicates diabetic glycemic profile (>= 6.5%). Suboptimal glycemic control. Therapy review advised.`;
                } else if (a1cVal >= 5.7) {
                    impressionSnippet = `Glycated Hemoglobin (HbA1c: ${hba1c.value}%) is in prediabetes range (5.7 - 6.4%). Increased risk for metabolic complications.`;
                } else {
                    impressionSnippet = `Glycated Hemoglobin (HbA1c: ${hba1c.value}%) is within non-diabetic normal reference interval (< 5.7%).`;
                }
            }
        }

        if (!impressionSnippet) {
            if (abnormalParams.length > 0) {
                const abnormalDesc = abnormalParams.map((p: any) => `${p.status.toLowerCase()} ${p.name.toLowerCase()} (${p.value} ${p.unit})`).join(', ');
                impressionSnippet = `Biochemical analysis demonstrates ${abnormalDesc}. Suggestive of metabolic/clinical alteration. Clinical correlation, lifestyle review, and follow-up monitoring advised.`;
            } else {
                impressionSnippet = `All tested biochemical parameters are within expected physiological reference intervals. No acute metabolic or clinical deviation observed.`;
            }
        }

        const generated = impressionSnippet;

        setItemResults(prev => ({
            ...prev,
            [itemId]: {
                ...(prev[itemId] || {}),
                impression: generated
            }
        }));
        toast.success('Generated hospital clinical description & summary');
    };

    const handleOpenViewModal = async (item: any) => {
        setSelectedItem(item);
        setIsViewModalOpen(true);
        if (item.hasAttachment && !item.attachmentUrl) {
            try {
                const res = await fetch(`/api/diagnostics/${item.id}`);
                const data = await res.json();
                if (data.success && data.data?.attachmentUrl) {
                    setSelectedItem((prev: any) => prev && prev.id === item.id ? { ...prev, attachmentUrl: data.data.attachmentUrl } : prev);
                }
            } catch (err) {
                console.error('Error fetching attachment:', err);
            }
        }
    };

    const handleOpenResultEntry = async (item: any) => {
        setSelectedItem(item);
        const configuredParams = getOrderConfiguredParameters(item);
        const fields = configuredParams.map((p: any) => p.name);

        let baseResults: any = {};
        if (item.result) {
            if (typeof item.result === 'string' && item.result.trim().startsWith('{')) {
                try {
                    baseResults = JSON.parse(item.result);
                } catch (e) {
                    baseResults = { findings: item.result };
                }
            } else {
                baseResults = { findings: item.result };
            }
        }

        // Initialize structured parameters with standard units and biological ranges
        const initialFields: Record<string, any> = {};
        configuredParams.forEach((param: any) => {
            const f = param.name;
            const std = getStandardLabInfo(f);
            const existingVal = baseResults[f] || (baseResults.parameters?.find((p: any) => p.name === f)?.value) || '';
            const existingUnit = baseResults[`${f}_unit`] || (baseResults.parameters?.find((p: any) => p.name === f)?.unit) || param.unit || std.unit || '';
            const existingRange = baseResults[`${f}_range`] || (baseResults.parameters?.find((p: any) => p.name === f)?.range) || param.range || std.range || '';
            const existingStatus = baseResults[`${f}_status`] || (baseResults.parameters?.find((p: any) => p.name === f)?.status) || autoEvaluateStatus(existingVal, param.min ?? std.min, param.max ?? std.max);

            initialFields[f] = existingVal;
            initialFields[`${f}_unit`] = existingUnit;
            initialFields[`${f}_range`] = existingRange;
            initialFields[`${f}_status`] = existingStatus;
        });

        const initialImpression = baseResults.impression || '';
        const initialFindings = baseResults.findings || baseResults.notes || '';

        setItemResults(prev => ({
            ...prev,
            [item.id]: {
                ...initialFields,
                ...baseResults,
                impression: initialImpression,
                findings: initialFindings,
                attachmentUrl: item.attachmentUrl || baseResults.attachmentUrl || ''
            }
        }));

        setIsEditModalOpen(true);

        if (item.hasAttachment && !item.attachmentUrl) {
            try {
                const res = await fetch(`/api/diagnostics/${item.id}`);
                const data = await res.json();
                if (data.success && data.data?.attachmentUrl) {
                    setSelectedItem((prev: any) => prev && prev.id === item.id ? { ...prev, attachmentUrl: data.data.attachmentUrl } : prev);
                    handleResultChange(item.id, 'attachmentUrl', data.data.attachmentUrl);
                }
            } catch (err) {
                console.error('Error fetching attachment:', err);
            }
        }
    };

    const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>, itemId: string) => {
        const file = e.target.files?.[0];
        if (!file) return;

        if (file.size > 10 * 1024 * 1024) {
            toast.error('File size too large. Max 10MB');
            return;
        }

        setUploading(true);
        const reader = new FileReader();
        reader.onload = (event) => {
            const img = new Image();
            img.onload = () => {
                const canvas = document.createElement('canvas');
                let width = img.width;
                let height = img.height;
                const MAX_WIDTH = 1600;
                const MAX_HEIGHT = 1600;

                if (width > height) {
                    if (width > MAX_WIDTH) {
                        height *= MAX_WIDTH / width;
                        width = MAX_WIDTH;
                    }
                } else {
                    if (height > MAX_HEIGHT) {
                        width *= MAX_HEIGHT / height;
                        height = MAX_HEIGHT;
                    }
                }

                canvas.width = width;
                canvas.height = height;
                const ctx = canvas.getContext('2d');
                ctx?.drawImage(img, 0, 0, width, height);

                const dataUrl = canvas.toDataURL('image/jpeg', 0.8);
                handleResultChange(itemId, 'attachmentUrl', dataUrl);
                setUploading(false);
                toast.success('Scan attached successfully');
            };
            img.src = event.target?.result as string;
        };
        reader.readAsDataURL(file);
    };

    const buildBatchParameters = useCallback((items: any[], valuesMap: Record<string, any>) => {
        const categoryOrder = [
            'HAEMATOLOGY', 'BIOCHEMISTRY', 'ENZYMES ASSAY', 'ELECTROLYTES',
            'URINE ANALYSIS', 'ROUTINE PACKAGES', 'IMMUNO - SEROLOGY',
            'COAGULATION ASSAY', 'ENDOCRINOLOGY', 'RADIOLOGY', 'IMAGING'
        ];

        const sortedItems = [...items].sort((a, b) => {
            const masterA = findMasterDiagnosticTest(a);
            const masterB = findMasterDiagnosticTest(b);
            const catA = (a.department || masterA?.category || a.category || a.scanType || '').toUpperCase();
            const catB = (b.department || masterB?.category || b.category || b.scanType || '').toUpperCase();
            const idxA = categoryOrder.findIndex(c => catA.includes(c));
            const idxB = categoryOrder.findIndex(c => catB.includes(c));
            const sortA = idxA >= 0 ? idxA : 999;
            const sortB = idxB >= 0 ? idxB : 999;
            if (sortA !== sortB) return sortA - sortB;
            const subA = (masterA?.subCategory || '').toUpperCase();
            const subB = (masterB?.subCategory || '').toUpperCase();
            if (subA !== subB) {
                if (!subA) return 1;
                if (!subB) return -1;
                return subA.localeCompare(subB);
            }
            return (a.scanType || '').localeCompare(b.scanType || '');
        });

        const allParams: any[] = [];
        let lastDept = '';

        sortedItems.forEach(item => {
            const matchingMaster = findMasterDiagnosticTest(item);
            const dept = (matchingMaster?.category || item.department || item.category || item.scanType || 'LABORATORY').toUpperCase();
            const subCat = matchingMaster?.subCategory?.trim() ? matchingMaster.subCategory.trim().toUpperCase() : '';
            const testTitle = (item.bodyPart && item.bodyPart !== 'N/A' && item.bodyPart !== 'General' ? item.bodyPart : item.scanType).toUpperCase();
            const configuredParams = getOrderConfiguredParameters(item);
            const resolvedTestHeader = subCat || (configuredParams.length > 1 ? testTitle : undefined);

            let parsed: any = null;
            if (item.result) {
                try {
                    if (typeof item.result === 'string' && item.result.trim().startsWith('{')) {
                        parsed = JSON.parse(item.result);
                    }
                } catch {}
            }

            configuredParams.forEach((param: any, pIdx: number) => {
                const std = getStandardLabInfo(param.name);
                const itemKey = `${item.id}_${param.name}`;

                let existingVal = valuesMap[itemKey];
                if (existingVal === undefined && parsed) {
                    existingVal = parsed[param.name] ?? parsed.parameters?.find((p: any) => p.name === param.name)?.value ?? '';
                }
                if (existingVal === undefined) {
                    existingVal = '';
                }

                const resolvedUnit = valuesMap[`${itemKey}_unit`] || param.unit || std.unit || '';
                const resolvedRange = valuesMap[`${itemKey}_range`] || param.range || std.range || 'Normal Biological Limits';
                const bounds = resolveParamBounds(param.name, resolvedRange, param.min, param.max);
                const existingStatus = valuesMap[`${itemKey}_status`] ||
                    (parsed?.parameters?.find((p: any) => p.name === param.name)?.status) ||
                    autoEvaluateStatus(existingVal, bounds.min, bounds.max, bounds);

                allParams.push({
                    name: param.name,
                    unit: resolvedUnit,
                    range: resolvedRange,
                    status: existingStatus,
                    value: existingVal,
                    itemId: item.id,
                    groupHeader: (dept !== lastDept && pIdx === 0) ? dept : undefined,
                    testHeader: pIdx === 0 ? resolvedTestHeader : undefined
                });

                if (pIdx === 0 && dept !== lastDept) {
                    lastDept = dept;
                }
            });
        });

        return allParams;
    }, [findMasterDiagnosticTest, getOrderConfiguredParameters]);

    const handleOpenBatchResultEntry = (group: PatientGroup) => {
        setSelectedBatchGroup(group);

        const initialMap: Record<string, any> = {};
        group.items.forEach(item => {
            let parsed: any = null;
            if (item.result) {
                try {
                    if (typeof item.result === 'string' && item.result.trim().startsWith('{')) {
                        parsed = JSON.parse(item.result);
                    } else {
                        parsed = { findings: item.result };
                    }
                } catch {
                    parsed = { findings: item.result };
                }
            }

            const configuredParams = getOrderConfiguredParameters(item);
            configuredParams.forEach((p: any) => {
                const itemKey = `${item.id}_${p.name}`;
                const std = getStandardLabInfo(p.name);
                const val = parsed ? (parsed[p.name] ?? parsed.parameters?.find((param: any) => param.name === p.name)?.value ?? '') : '';
                const unit = parsed ? (parsed[`${p.name}_unit`] ?? parsed.parameters?.find((param: any) => param.name === p.name)?.unit ?? p.unit ?? std.unit ?? '') : (p.unit ?? std.unit ?? '');
                const range = parsed ? (parsed[`${p.name}_range`] ?? parsed.parameters?.find((param: any) => param.name === p.name)?.range ?? p.range ?? std.range ?? '') : (p.range ?? std.range ?? '');
                const bounds = resolveParamBounds(p.name, range, p.min, p.max);
                const status = parsed ? (parsed[`${p.name}_status`] ?? parsed.parameters?.find((param: any) => param.name === p.name)?.status ?? autoEvaluateStatus(val, bounds.min, bounds.max)) : autoEvaluateStatus(val, bounds.min, bounds.max);

                initialMap[itemKey] = val;
                initialMap[`${itemKey}_unit`] = unit;
                initialMap[`${itemKey}_range`] = range;
                initialMap[`${itemKey}_status`] = status;
            });

            if (parsed?.impression) {
                initialMap[`${item.id}_impression`] = parsed.impression;
            }
            if (parsed?.findings) {
                initialMap[`${item.id}_findings`] = parsed.findings;
            }
        });

        // Merge any unsaved localStorage draft for this patient sheet
        try {
            const draftRaw = localStorage.getItem(`diag_batch_draft_${group.patientKey}`);
            if (draftRaw) {
                const draft = JSON.parse(draftRaw);
                if (draft && typeof draft === 'object') {
                    Object.assign(initialMap, draft);
                }
            }
        } catch {
            // ignore storage errors
        }

        hasBatchEditsRef.current = false;
        setAutosaveStatus('idle');
        setBatchResults(initialMap);
        setIsBatchEditModalOpen(true);
    };

    // Debounced autosave for Consolidated Patient Lab Investigation Sheet
    useEffect(() => {
        if (!isBatchEditModalOpen || !selectedBatchGroup || !hasBatchEditsRef.current) return;

        // Immediately persist draft to localStorage
        try {
            localStorage.setItem(`diag_batch_draft_${selectedBatchGroup.patientKey}`, JSON.stringify(batchResults));
        } catch {
            // ignore storage errors
        }

        if (autosaveTimerRef.current) clearTimeout(autosaveTimerRef.current);
        setAutosaveStatus('saving');

        autosaveTimerRef.current = setTimeout(async () => {
            try {
                let anySaved = false;
                for (const item of selectedBatchGroup.items) {
                    const configuredParams = getOrderConfiguredParameters(item);
                    const matchingMaster = findMasterDiagnosticTest(item);

                    const paramList = configuredParams.map((param: any) => {
                        const itemKey = `${item.id}_${param.name}`;
                        const val = batchResults[itemKey] !== undefined ? String(batchResults[itemKey]) : '';
                        const std = getStandardLabInfo(param.name);
                        const unit = batchResults[`${itemKey}_unit`] || param.unit || std.unit || '';
                        const range = batchResults[`${itemKey}_range`] || param.range || std.range || '';
                        const status = batchResults[`${itemKey}_status`] || autoEvaluateStatus(val, param.min ?? std.min, param.max ?? std.max);
                        return { name: param.name, value: val, unit, range, status };
                    });

                    const hasValues = paramList.some((p: any) => p.value && p.value.trim().length > 0);
                    if (!hasValues && item.status !== 'COMPLETED') continue;

                    const testTitle = item.bodyPart && item.bodyPart !== 'N/A' && item.bodyPart !== 'General' ? item.bodyPart : item.scanType;
                    const liveSummary = paramList.filter((p: any) => p.value).map((p: any) => `${p.name}: ${p.value} ${p.unit}`.trim()).join(', ') || `${testTitle}: In Progress`;

                    const payload: Record<string, any> = {
                        parameters: paramList,
                        impression: batchResults[`${item.id}_impression`] || batchResults['batch_impression'] || liveSummary,
                        summary: liveSummary,
                        findings: batchResults[`${item.id}_findings`] || batchResults['batch_findings'] || '',
                        scanType: item.scanType,
                        bodyPart: item.bodyPart,
                        specimen: matchingMaster?.specimen || 'BLOOD',
                        section: matchingMaster?.section || 'LABORATORY',
                        method: matchingMaster?.method || undefined
                    };

                    paramList.forEach((p: any) => {
                        if (p.value) payload[p.name] = p.value;
                    });

                    const nextStatus = item.status === 'COMPLETED' ? 'COMPLETED' : 'IN_PROGRESS';
                    const res = await fetch(`/api/diagnostics/${item.id}`, {
                        method: 'PATCH',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({
                            status: nextStatus,
                            result: JSON.stringify(payload),
                            attachmentUrl: item.attachmentUrl || ''
                        })
                    });
                    if (res.ok) anySaved = true;
                }

                if (anySaved) {
                    setAutosaveStatus('saved');
                    fetchOrders(false);
                } else {
                    setAutosaveStatus('idle');
                }
            } catch {
                setAutosaveStatus('error');
            }
        }, 900);

        return () => {
            if (autosaveTimerRef.current) clearTimeout(autosaveTimerRef.current);
        };
    }, [batchResults, isBatchEditModalOpen, selectedBatchGroup, findMasterDiagnosticTest, getOrderConfiguredParameters]);

    const handleSaveBatchResults = async () => {
        if (!selectedBatchGroup) return;
        setSavingBatch(true);
        try {
            let savedCount = 0;
            for (const item of selectedBatchGroup.items) {
                const configuredParams = getOrderConfiguredParameters(item);
                const matchingMaster = findMasterDiagnosticTest(item);

                const paramList = configuredParams.map((param: any) => {
                    const itemKey = `${item.id}_${param.name}`;
                    const val = batchResults[itemKey] !== undefined ? String(batchResults[itemKey]) : '';
                    const std = getStandardLabInfo(param.name);
                    const unit = batchResults[`${itemKey}_unit`] || param.unit || std.unit || '';
                    const range = batchResults[`${itemKey}_range`] || param.range || std.range || '';
                    const status = batchResults[`${itemKey}_status`] || autoEvaluateStatus(val, param.min ?? std.min, param.max ?? std.max);
                    return { name: param.name, value: val, unit, range, status };
                });

                const hasValues = paramList.some((p: any) => p.value && p.value.trim().length > 0);
                if (!hasValues && item.status !== 'COMPLETED') {
                    continue;
                }

                const testTitle = item.bodyPart && item.bodyPart !== 'N/A' && item.bodyPart !== 'General' ? item.bodyPart : item.scanType;
                const liveSummary = paramList.filter((p: any) => p.value).map((p: any) => `${p.name}: ${p.value} ${p.unit}`.trim()).join(', ') || `${testTitle}: Completed`;

                const payload: Record<string, any> = {
                    parameters: paramList,
                    impression: batchResults[`${item.id}_impression`] || liveSummary,
                    summary: liveSummary,
                    findings: batchResults[`${item.id}_findings`] || '',
                    scanType: item.scanType,
                    bodyPart: item.bodyPart,
                    specimen: matchingMaster?.specimen || 'BLOOD',
                    section: matchingMaster?.section || 'LABORATORY',
                    method: matchingMaster?.method || undefined
                };

                paramList.forEach((p: any) => {
                    if (p.value) payload[p.name] = p.value;
                });

                const resultStr = JSON.stringify(payload);
                await updateItemStatus(item.id, 'COMPLETED', resultStr, item.attachmentUrl || '');
                savedCount++;
            }

            try {
                localStorage.removeItem(`diag_batch_draft_${selectedBatchGroup.patientKey}`);
            } catch {
                // ignore
            }
            hasBatchEditsRef.current = false;
            setAutosaveStatus('idle');
            toast.success(`Successfully saved results for ${savedCount} test(s) for ${selectedBatchGroup.patientName}`);
            setIsBatchEditModalOpen(false);
            fetchOrders(false);
        } catch (e) {
            console.error('Error saving batch lab results:', e);
            toast.error('Failed to save some test results. Please try again.');
        } finally {
            setSavingBatch(false);
        }
    };

    const handleOpenBatchReportView = (group: PatientGroup) => {
        setSelectedBatchGroup(group);

        const initialMap: Record<string, any> = {};
        group.items.forEach(item => {
            let parsed: any = null;
            if (item.result) {
                try {
                    if (typeof item.result === 'string' && item.result.trim().startsWith('{')) {
                        parsed = JSON.parse(item.result);
                    } else {
                        parsed = { findings: item.result };
                    }
                } catch {
                    parsed = { findings: item.result };
                }
            }

            const configuredParams = getOrderConfiguredParameters(item);
            configuredParams.forEach((p: any) => {
                const itemKey = `${item.id}_${p.name}`;
                const std = getStandardLabInfo(p.name);
                const val = parsed ? (parsed[p.name] ?? parsed.parameters?.find((param: any) => param.name === p.name)?.value ?? '') : '';
                const unit = parsed ? (parsed[`${p.name}_unit`] ?? parsed.parameters?.find((param: any) => param.name === p.name)?.unit ?? p.unit ?? std.unit ?? '') : (p.unit ?? std.unit ?? '');
                const range = parsed ? (parsed[`${p.name}_range`] ?? parsed.parameters?.find((param: any) => param.name === p.name)?.range ?? p.range ?? std.range ?? '') : (p.range ?? std.range ?? '');
                const bounds = resolveParamBounds(p.name, range, p.min, p.max);
                const status = parsed ? (parsed[`${p.name}_status`] ?? parsed.parameters?.find((param: any) => param.name === p.name)?.status ?? autoEvaluateStatus(val, bounds.min, bounds.max)) : autoEvaluateStatus(val, bounds.min, bounds.max);

                initialMap[itemKey] = val;
                initialMap[`${itemKey}_unit`] = unit;
                initialMap[`${itemKey}_range`] = range;
                initialMap[`${itemKey}_status`] = status;
            });

            if (parsed?.impression) {
                initialMap[`${item.id}_impression`] = parsed.impression;
            }
            if (parsed?.findings) {
                initialMap[`${item.id}_findings`] = parsed.findings;
            }
        });

        setBatchResults(initialMap);
        setIsBatchViewModalOpen(true);
    };

    const handlePrintBatchReport = (group: PatientGroup) => {
        const batchParams = buildBatchParameters(group.items, batchResults);
        const firstItem = group.items[0];

        setLabPrintPaperSize('AUTO');
        setLabPrintOptions({
            patient: {
                firstName: group.patientName,
                patientId: group.actualPatientId || group.patientId,
                age: firstItem?.patientAge || firstItem?.age || firstItem?.patient?.age,
                gender: firstItem?.patientGender || firstItem?.gender || firstItem?.patient?.gender,
                primaryDoctor: { name: group.doctorName || group.doctors?.join(', ') || firstItem?.doctorName }
            },
            item: firstItem,
            parsedResult: null,
            parameters: batchParams,
        });
    };


    const deleteItem = async () => {
        if (!itemToDelete) return;
        setIsDeleting(true);
        try {
            const res = await fetch(`/api/diagnostics/${itemToDelete}`, { method: 'DELETE' });
            const resultData = await res.json();
            if (resultData.success) {
                toast.success('Order deleted');
                fetchOrders();
            } else {
                toast.error(resultData.error || 'Failed to delete order');
            }
        } catch (error) {
            console.error(error);
            toast.error('Error deleting order');
        } finally {
            setIsDeleting(false);
            setItemToDelete(null);
        }
    };

    const handleResultChange = (itemId: string, field: string, value: string) => {
        setItemResults(prev => {
            const current = prev[itemId] || {};
            const next = { ...current, [field]: value };
            if (
                !['findings', 'impression', 'notes', 'attachmentUrl', 'value'].includes(field) &&
                !field.endsWith('_unit') &&
                !field.endsWith('_range') &&
                !field.endsWith('_status')
            ) {
                const matchedOrderItem = orders.flatMap((o: any) => o.items || []).find((it: any) => it.id === itemId);
                const configuredParam = matchedOrderItem
                    ? getOrderConfiguredParameters(matchedOrderItem).find((p: any) => p.name === field)
                    : undefined;
                const bounds = resolveParamBounds(
                    field,
                    current[`${field}_range`] || configuredParam?.range,
                    configuredParam?.min,
                    configuredParam?.max
                );
                next[`${field}_status`] = autoEvaluateStatus(value, bounds.min, bounds.max, bounds);
            }
            return {
                ...prev,
                [itemId]: next
            };
        });
    };

    // Flatten items for table view
    const allItems = useMemo(() => {
        return orders.flatMap(order =>
            (order.items || []).map((item: any) => {
                const pat = order.admission ? order.admission.patient : order.patient;
                return {
                    ...item,
                    orderDate: order.createdAt,
                    patientName: `${pat?.firstName || ''} ${pat?.lastName || ''}`.trim() || 'Patient',
                    patientId: pat?.patientId || '',
                    actualPatientId: pat?.id || '',
                    patientPhone: pat?.phone || '',
                    patientAge: pat?.age ?? null,
                    patientGender: pat?.gender ?? null,
                    patient: pat || null,
                    doctorName: order.admission
                        ? `Dr. ${order.admission.doctor?.firstName || ''} ${order.admission.doctor?.lastName || ''}`.trim()
                        : `Dr. ${order.doctor?.firstName || ''} ${order.doctor?.lastName || ''}`.trim(),
                    source: order.admissionId ? 'IP' : 'OP',
                    admissionInfo: (order.admission && (order.admission.ward || order.admission.room || order.admission.bed)) ? {
                        ward: order.admission.ward,
                        room: order.admission.room,
                        bed: order.admission.bed
                    } : null,
                    notes: order.notes
                };
            })
        ).filter(item => {
            if (!userPrivilege) return true;
            const allowed = getAllowedLabCategories(userPrivilege);
            return allowed === null || allowed.includes(item.scanType);
        });
    }, [orders, userPrivilege]);

    // Live counts per department (Modality)
    const deptCounts = useMemo(() => {
        return {
            ALL: allItems.length,
            LABORATORY: allItems.filter((i: any) => getItemDepartment(i) === 'LABORATORY').length,
            RADIOLOGY: allItems.filter((i: any) => getItemDepartment(i) === 'RADIOLOGY').length,
            IMAGING: allItems.filter((i: any) => getItemDepartment(i) === 'IMAGING').length,
        };
    }, [allItems]);

    // Live counts per breakdown tag
    const tagCounts = useMemo(() => {
        const counts: Record<string, number> = {};
        DIAGNOSTICS_BREAKDOWN_TAGS.forEach(tag => {
            counts[tag.id] = allItems.filter(item => tag.match(item)).length;
        });
        return counts;
    }, [allItems]);

    // Visible sub-category breakdown tags for selected department, with active tests ordered first
    const visibleTags = useMemo(() => {
        const tags = selectedDepartment === 'ALL'
            ? DIAGNOSTICS_BREAKDOWN_TAGS
            : DIAGNOSTICS_BREAKDOWN_TAGS.filter(t => t.department === selectedDepartment);

        return [...tags].sort((a, b) => {
            const countA = tagCounts[a.id] || 0;
            const countB = tagCounts[b.id] || 0;
            if (countA > 0 && countB === 0) return -1;
            if (countB > 0 && countA === 0) return 1;
            return countB - countA;
        });
    }, [selectedDepartment, tagCounts]);

    // Live counts per category
    const categoryCounts = useMemo(() => {
        const counts: Record<string, number> = { ALL: allItems.length };
        allItems.forEach((item: any) => {
            const cat = item.scanType || 'Other';
            counts[cat] = (counts[cat] || 0) + 1;
        });
        return counts;
    }, [allItems]);

    // Live counts per status
    const statusCounts = useMemo(() => {
        return {
            ALL: allItems.filter((i: any) => i.status !== 'CANCELLED').length,
            PENDING: allItems.filter((i: any) => i.status === 'PENDING' || i.status === 'BILLED' || i.status === 'PAID').length,
            IN_PROGRESS: allItems.filter((i: any) => i.status === 'IN_PROGRESS').length,
            COMPLETED: allItems.filter((i: any) => i.status === 'COMPLETED').length,
            CANCELLED: allItems.filter((i: any) => i.status === 'CANCELLED').length,
        };
    }, [allItems]);

    // Live counts per patient type (IP vs OP)
    const patientTypeCounts = useMemo(() => {
        return {
            ALL: allItems.length,
            IP: allItems.filter((i: any) => i.source === 'IP').length,
            OP: allItems.filter((i: any) => i.source === 'OP').length,
        };
    }, [allItems]);

    // Sorted categories with active count first
    const sortedCategories = useMemo(() => {
        return [...derivedCategories].sort((a: string, b: string) => {
            const countA = categoryCounts[a] || 0;
            const countB = categoryCounts[b] || 0;
            if (countA > 0 && countB === 0) return -1;
            if (countB > 0 && countA === 0) return 1;
            return a.localeCompare(b);
        });
    }, [derivedCategories, categoryCounts]);

    const filteredItems = useMemo(() => {
        return allItems.filter((item: any) => {
            const q = searchTerm.toLowerCase().trim();
            const matchesSearch = !q ||
                item.patientName.toLowerCase().includes(q) ||
                item.scanType.toLowerCase().includes(q) ||
                (item.bodyPart && String(item.bodyPart).toLowerCase().includes(q)) ||
                String(item.patientId || '').toLowerCase().includes(q) ||
                String(item.patientPhone || '').toLowerCase().includes(q) ||
                item.doctorName.toLowerCase().includes(q);

            // Modality Department Filter
            const itemDept = getItemDepartment(item);
            const matchesDept = (patientIdParam && item.patientId === patientIdParam)
                ? true
                : (selectedDepartment === 'ALL' || itemDept === selectedDepartment);

            // Patient Type Filter (ALL / IP / OP)
            const matchesPatientType = patientTypeFilter === 'ALL' || item.source === patientTypeFilter;

            // Breakdown Tag / Sub-category Filter
            const matchesTab = (patientIdParam && item.patientId === patientIdParam)
                ? true
                : (activeTab === 'ALL' || !activeTab
                    ? true
                    : (() => {
                        const tag = DIAGNOSTICS_BREAKDOWN_TAGS.find(t => t.id === activeTab);
                        if (tag) return tag.match(item);
                        return item.scanType === activeTab || item.bodyPart === activeTab;
                    })()
                );

            // Status filter: 'PENDING' includes BILLED, PAID, and PENDING; 'ALL' excludes CANCELLED
            const matchesStatus =
                (statusFilter === 'ALL' && item.status !== 'CANCELLED') ||
                (statusFilter === 'PENDING' && (item.status === 'PENDING' || item.status === 'BILLED' || item.status === 'PAID')) ||
                (statusFilter === 'IN_PROGRESS' && item.status === 'IN_PROGRESS') ||
                (statusFilter === 'COMPLETED' && item.status === 'COMPLETED') ||
                (statusFilter === 'CANCELLED' && item.status === 'CANCELLED');

            // Date filter
            const matchesDate = (() => {
                if (dateFilterMode === 'ALL') return true;
                if (!item.orderDate) return true;
                const dStr = format(new Date(item.orderDate), 'yyyy-MM-dd');
                if (dateFilterMode === 'SINGLE') {
                    return dStr === filterDate;
                }
                if (dateFilterMode === 'RANGE') {
                    if (filterStartDate && dStr < filterStartDate) return false;
                    if (filterEndDate && dStr > filterEndDate) return false;
                    return true;
                }
                return true;
            })();

            return matchesSearch && matchesDept && matchesPatientType && matchesTab && matchesStatus && matchesDate;
        });
    }, [allItems, searchTerm, selectedDepartment, patientTypeFilter, activeTab, statusFilter, patientIdParam, dateFilterMode, filterDate, filterStartDate, filterEndDate]);

    interface PatientGroup {
        patientKey: string;
        patientId: string;
        actualPatientId: string;
        patientName: string;
        orderDate: string;
        source: string;
        doctorName: string;
        doctors: string[];
        admissionInfo: any;
        items: any[];
        pendingCount: number;
        completedCount: number;
        inProgressCount: number;
    }

    // Group filtered items by Patient + Type (so IP and OP tests are cleanly separated)
    const groupedPatients = useMemo<PatientGroup[]>(() => {
        const groupsMap = new Map<string, PatientGroup>();

        filteredItems.forEach((item: any) => {
            const patientBaseId = item.actualPatientId || item.patientId || item.patientName;
            const key = `${patientBaseId}_${item.source || 'OP'}`;
            if (!groupsMap.has(key)) {
                groupsMap.set(key, {
                    patientKey: key,
                    patientId: item.patientId,
                    actualPatientId: item.actualPatientId,
                    patientName: item.patientName,
                    orderDate: item.orderDate,
                    source: item.source || 'OP',
                    doctorName: item.doctorName,
                    doctors: [item.doctorName].filter(Boolean),
                    admissionInfo: item.admissionInfo,
                    items: [],
                    pendingCount: 0,
                    completedCount: 0,
                    inProgressCount: 0,
                });
            }
            const grp = groupsMap.get(key)!;
            grp.items.push(item);

            if (item.status === 'COMPLETED') grp.completedCount++;
            else if (item.status === 'IN_PROGRESS') grp.inProgressCount++;
            else grp.pendingCount++;

            // Track latest order date
            if (item.orderDate && (!grp.orderDate || new Date(item.orderDate) > new Date(grp.orderDate))) {
                grp.orderDate = item.orderDate;
            }
            if (!grp.admissionInfo && item.admissionInfo) {
                grp.admissionInfo = item.admissionInfo;
            }
            if (item.doctorName && !grp.doctors.includes(item.doctorName)) {
                grp.doctors.push(item.doctorName);
            }
        });

        groupsMap.forEach(grp => {
            if (grp.doctors.length > 1) {
                grp.doctorName = grp.doctors.join(', ');
            }
        });

        return Array.from(groupsMap.values());
    }, [filteredItems]);

    // Pagination
    const totalItemsCount = viewMode === 'grouped' ? groupedPatients.length : filteredItems.length;
    const totalPages = Math.ceil(totalItemsCount / pageSize) || 1;

    const paginatedGroups = useMemo(() => {
        if (viewMode !== 'grouped') return [];
        const start = (currentPage - 1) * pageSize;
        return groupedPatients.slice(start, start + pageSize);
    }, [groupedPatients, viewMode, currentPage, pageSize]);

    const paginatedItems = useMemo(() => {
        if (viewMode === 'grouped') return [];
        const start = (currentPage - 1) * pageSize;
        return filteredItems.slice(start, start + pageSize);
    }, [filteredItems, viewMode, currentPage, pageSize]);

    // Auto-scroll to highlighted patient
    useEffect(() => {
        if (patientIdParam && filteredItems.length > 0) {
            const timer = setTimeout(() => {
                const element = document.getElementById(`patient-${patientIdParam}`);
                if (element) {
                    element.scrollIntoView({ behavior: 'smooth', block: 'center' });
                }
            }, 800);
            return () => clearTimeout(timer);
        }
    }, [patientIdParam, filteredItems.length]);

    return (
        <div className="min-h-screen bg-slate-200 flex flex-col font-sans">
            <StandardHeader onSync={() => fetchOrders(true)} isSyncing={loading} />

            {/* Sub-navigation tabs matching OP Manage standard theme */}
            <div className="bg-slate-100 border-b border-slate-300 px-4 pt-1 shrink-0">
                <div className="flex items-center gap-1 text-xs">
                    <span className="px-4 py-1.5 border-t-2 border-[#ea580c] bg-white text-[#ea580c] border-x border-slate-300 -mb-[1px] font-semibold shadow-2xs">
                        Diagnostics & Lab Services
                    </span>
                </div>
            </div>

            <main className="flex-1 w-full mx-auto px-4 py-2 flex flex-col min-h-0 space-y-2 overflow-hidden">
                {/* Filter and Action Bar (Row 1 matching Manage OP) */}
                <div className="bg-white border border-slate-300 rounded p-2 flex flex-wrap items-center justify-between gap-2 shadow-2xs shrink-0">
                    {/* Status Quick Filter Buttons & Date Filter */}
                    <div className="flex flex-wrap items-center gap-2">
                        {/* Status Filters */}
                        <div className="flex items-center gap-1 bg-slate-50 border border-slate-300 p-0.5 rounded">
                            <button
                                type="button"
                                onClick={() => { setStatusFilter(statusFilter === 'PENDING' ? 'ALL' : 'PENDING'); setCurrentPage(1); }}
                                className={`px-3 py-1 rounded text-xs font-semibold transition-colors cursor-pointer ${statusFilter === 'PENDING'
                                    ? 'bg-amber-600 text-white shadow-2xs'
                                    : 'text-slate-700 hover:bg-slate-200'}`}
                            >
                                Pending ({statusCounts.PENDING})
                            </button>
                            <button
                                type="button"
                                onClick={() => { setStatusFilter(statusFilter === 'IN_PROGRESS' ? 'ALL' : 'IN_PROGRESS'); setCurrentPage(1); }}
                                className={`px-3 py-1 rounded text-xs font-semibold transition-colors cursor-pointer ${statusFilter === 'IN_PROGRESS'
                                    ? 'bg-sky-600 text-white shadow-2xs'
                                    : 'text-slate-700 hover:bg-slate-200'}`}
                            >
                                In Progress ({statusCounts.IN_PROGRESS})
                            </button>
                            <button
                                type="button"
                                onClick={() => { setStatusFilter(statusFilter === 'COMPLETED' ? 'ALL' : 'COMPLETED'); setCurrentPage(1); }}
                                className={`px-3 py-1 rounded text-xs font-semibold transition-colors cursor-pointer ${statusFilter === 'COMPLETED'
                                    ? 'bg-emerald-600 text-white shadow-2xs'
                                    : 'text-slate-700 hover:bg-slate-200'}`}
                            >
                                Completed ({statusCounts.COMPLETED})
                            </button>
                            <button
                                type="button"
                                onClick={() => { setStatusFilter(statusFilter === 'CANCELLED' ? 'ALL' : 'CANCELLED'); setCurrentPage(1); }}
                                className={`px-3 py-1 rounded text-xs font-semibold transition-colors cursor-pointer ${statusFilter === 'CANCELLED'
                                    ? 'bg-rose-600 text-white shadow-2xs'
                                    : 'text-slate-700 hover:bg-slate-200'}`}
                            >
                                Cancelled ({statusCounts.CANCELLED})
                            </button>
                        </div>

                        {/* Date Filter */}
                        <div className="flex items-center gap-1.5 bg-slate-50 border border-slate-300 px-2 py-1 rounded text-xs">
                            <span className="font-semibold text-slate-700">Date:</span>
                            <select
                                value={dateFilterMode}
                                onChange={(e) => { setDateFilterMode(e.target.value as any); setCurrentPage(1); }}
                                className="px-2 py-0.5 bg-white border border-slate-300 text-xs text-slate-800 rounded font-semibold focus:outline-none focus:border-teal-500 cursor-pointer"
                            >
                                <option value="ALL">All Dates</option>
                                <option value="SINGLE">Single Day</option>
                                <option value="RANGE">Date Range</option>
                            </select>

                            {dateFilterMode === 'SINGLE' && (
                                <div className="flex items-center bg-white border border-slate-300 rounded shadow-2xs overflow-hidden">
                                    <button
                                        type="button"
                                        onClick={() => {
                                            const current = filterDate ? new Date(filterDate) : new Date();
                                            current.setDate(current.getDate() - 1);
                                            setFilterDate(format(current, 'yyyy-MM-dd'));
                                            setCurrentPage(1);
                                        }}
                                        className="px-2 py-0.5 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold border-r border-slate-300 transition-colors cursor-pointer text-xs"
                                        title="Previous Day"
                                    >
                                        &lt;
                                    </button>
                                    <label className="relative px-3 py-0.5 cursor-pointer flex items-center gap-1 hover:bg-slate-50 m-0">
                                        <span className="text-xs font-semibold text-slate-800 select-none">
                                            {filterDate ? format(new Date(filterDate), 'MMM dd, yyyy') : format(new Date(), 'MMM dd, yyyy')}
                                        </span>
                                        <input
                                            type="date"
                                            value={filterDate || format(new Date(), 'yyyy-MM-dd')}
                                            onChange={(e) => { setFilterDate(e.target.value); setCurrentPage(1); }}
                                            className="absolute inset-0 opacity-0 cursor-pointer w-full h-full"
                                        />
                                    </label>
                                    <button
                                        type="button"
                                        onClick={() => {
                                            const current = filterDate ? new Date(filterDate) : new Date();
                                            current.setDate(current.getDate() + 1);
                                            setFilterDate(format(current, 'yyyy-MM-dd'));
                                            setCurrentPage(1);
                                        }}
                                        className="px-2 py-0.5 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold border-l border-slate-300 transition-colors cursor-pointer text-xs"
                                        title="Next Day"
                                    >
                                        &gt;
                                    </button>
                                </div>
                            )}

                            {dateFilterMode === 'RANGE' && (
                                <div className="flex items-center gap-1 bg-white border border-slate-300 rounded px-2 py-0.5 text-xs shadow-2xs">
                                    <input
                                        type="date"
                                        value={filterStartDate}
                                        onChange={(e) => { setFilterStartDate(e.target.value); setCurrentPage(1); }}
                                        className="text-xs text-slate-800 bg-transparent focus:outline-none"
                                    />
                                    <span className="text-slate-400 font-medium text-[11px]">to</span>
                                    <input
                                        type="date"
                                        value={filterEndDate}
                                        onChange={(e) => { setFilterEndDate(e.target.value); setCurrentPage(1); }}
                                        className="text-xs text-slate-800 bg-transparent focus:outline-none"
                                    />
                                </div>
                            )}
                        </div>

                        {patientIdParam && (
                            <button
                                type="button"
                                onClick={handleNavigateBack}
                                className="inline-flex items-center gap-1.5 px-2.5 py-1 bg-teal-50 hover:bg-teal-100 text-teal-800 border border-teal-300 rounded text-xs font-bold transition-all shadow-2xs cursor-pointer"
                                title="Click or press Esc to return"
                            >
                                <ArrowLeft size={12} />
                                <span>Back to Workspace</span>
                                <span className="text-[10px] text-teal-600 font-normal">(Esc)</span>
                            </button>
                        )}
                    </div>

                    {/* Action Buttons matching OP Manage Theme */}
                    <div className="flex flex-wrap items-center gap-2">
                        <button
                            type="button"
                            onClick={() => fetchOrders(true)}
                            disabled={loading}
                            className="px-4 py-1.5 bg-[#16a34a] hover:bg-[#15803d] text-white text-xs font-semibold rounded shadow-xs inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                            title="Refresh Investigations"
                        >
                            <RefreshCw size={13} className={loading ? 'animate-spin' : ''} />
                            <span>Refresh</span>
                        </button>
                    </div>
                </div>

                {/* Department / Category Filter Tabs (Hierarchical Breakdown matching Doctor Investigation View) */}
                <div className="bg-white border border-slate-300 rounded p-2 space-y-2 shrink-0 shadow-2xs">
                    {/* Level 1: Modality Departments & Patient Type (IP / OP) */}
                    <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-3 sm:gap-6">
                            {/* Department */}
                            <div className="flex flex-wrap items-center gap-1.5">
                                <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider mr-1">Department:</span>
                                <div className="inline-flex flex-wrap items-center gap-1 bg-slate-100 p-1 rounded-md border border-slate-200">
                                    <button
                                        type="button"
                                        onClick={() => { setSelectedDepartment(selectedDepartment === 'LABORATORY' ? 'ALL' : 'LABORATORY'); setActiveTab('ALL'); setCurrentPage(1); }}
                                        className={`px-3 py-1 rounded text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 ${
                                            selectedDepartment === 'LABORATORY'
                                                ? 'bg-emerald-700 text-white shadow-2xs'
                                                : 'text-slate-700 hover:text-slate-900 hover:bg-white/80'
                                        }`}
                                    >
                                        <span>Laboratory</span>
                                        <span className={`px-1.5 py-0.2 rounded-full text-[10px] font-mono font-bold ${
                                            selectedDepartment === 'LABORATORY' ? 'bg-white/20 text-white' : 'bg-slate-200 text-slate-800'
                                        }`}>
                                            {deptCounts.LABORATORY}
                                        </span>
                                    </button>

                                    <button
                                        type="button"
                                        onClick={() => { setSelectedDepartment(selectedDepartment === 'RADIOLOGY' ? 'ALL' : 'RADIOLOGY'); setActiveTab('ALL'); setCurrentPage(1); }}
                                        className={`px-3 py-1 rounded text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 ${
                                            selectedDepartment === 'RADIOLOGY'
                                                ? 'bg-indigo-700 text-white shadow-2xs'
                                                : 'text-slate-700 hover:text-slate-900 hover:bg-white/80'
                                        }`}
                                    >
                                        <span>Radiology</span>
                                        <span className={`px-1.5 py-0.2 rounded-full text-[10px] font-mono font-bold ${
                                            selectedDepartment === 'RADIOLOGY' ? 'bg-white/20 text-white' : 'bg-slate-200 text-slate-800'
                                        }`}>
                                            {deptCounts.RADIOLOGY}
                                        </span>
                                    </button>

                                    <button
                                        type="button"
                                        onClick={() => { setSelectedDepartment(selectedDepartment === 'IMAGING' ? 'ALL' : 'IMAGING'); setActiveTab('ALL'); setCurrentPage(1); }}
                                        className={`px-3 py-1 rounded text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 ${
                                            selectedDepartment === 'IMAGING'
                                                ? 'bg-rose-700 text-white shadow-2xs'
                                                : 'text-slate-700 hover:text-slate-900 hover:bg-white/80'
                                        }`}
                                    >
                                        <span>Imaging & Cardiac</span>
                                        <span className={`px-1.5 py-0.2 rounded-full text-[10px] font-mono font-bold ${
                                            selectedDepartment === 'IMAGING' ? 'bg-white/20 text-white' : 'bg-slate-200 text-slate-800'
                                        }`}>
                                            {deptCounts.IMAGING}
                                        </span>
                                    </button>
                                </div>
                            </div>

                            {/* Patient Type Filter: IP / OP */}
                            <div className="flex flex-wrap items-center gap-1.5">
                                <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider mr-1">Patient Type:</span>
                                <div className="inline-flex flex-wrap items-center gap-1 bg-slate-100 p-1 rounded-md border border-slate-200">
                                    <button
                                        type="button"
                                        onClick={() => { setPatientTypeFilter(patientTypeFilter === 'IP' ? 'ALL' : 'IP'); setCurrentPage(1); }}
                                        className={`px-3 py-1 rounded text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 ${
                                            patientTypeFilter === 'IP'
                                                ? 'bg-rose-700 text-white shadow-2xs'
                                                : 'text-rose-800 hover:text-rose-950 hover:bg-rose-50'
                                        }`}
                                    >
                                        <span className={`w-2 h-2 rounded-full ${patientTypeFilter === 'IP' ? 'bg-white' : 'bg-rose-500'}`} />
                                        <span>In-Patient (IP)</span>
                                        <span className={`px-1.5 py-0.2 rounded-full text-[10px] font-mono font-bold ${
                                            patientTypeFilter === 'IP' ? 'bg-white/20 text-white' : 'bg-rose-100 text-rose-800 border border-rose-300'
                                        }`}>
                                            {patientTypeCounts.IP}
                                        </span>
                                    </button>

                                    <button
                                        type="button"
                                        onClick={() => { setPatientTypeFilter(patientTypeFilter === 'OP' ? 'ALL' : 'OP'); setCurrentPage(1); }}
                                        className={`px-3 py-1 rounded text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 ${
                                            patientTypeFilter === 'OP'
                                                ? 'bg-emerald-700 text-white shadow-2xs'
                                                : 'text-emerald-800 hover:text-emerald-950 hover:bg-emerald-50'
                                        }`}
                                    >
                                        <span className={`w-2 h-2 rounded-full ${patientTypeFilter === 'OP' ? 'bg-white' : 'bg-emerald-500'}`} />
                                        <span>Out-Patient (OP)</span>
                                        <span className={`px-1.5 py-0.2 rounded-full text-[10px] font-mono font-bold ${
                                            patientTypeFilter === 'OP' ? 'bg-white/20 text-white' : 'bg-emerald-100 text-emerald-800 border border-emerald-300'
                                        }`}>
                                            {patientTypeCounts.OP}
                                        </span>
                                    </button>
                                </div>
                            </div>
                        </div>

                        {activeTab !== 'ALL' && (
                            <button
                                type="button"
                                onClick={() => { setActiveTab('ALL'); setCurrentPage(1); }}
                                className="text-[11px] text-teal-700 hover:text-teal-900 font-semibold underline cursor-pointer"
                            >
                                Clear Sub-Category Filter
                            </button>
                        )}
                    </div>

                    {/* Level 2: Sub-Category Breakdown Pills (Clean flex-wrap, NEVER overflows screen) */}
                    <div className="pt-2 border-t border-slate-200">
                        <div className="flex flex-wrap items-center gap-1.5">
                            {visibleTags.map((tag) => {
                                const count = tagCounts[tag.id] || 0;
                                const isSelected = activeTab === tag.id;
                                return (
                                    <button
                                        key={tag.id}
                                        type="button"
                                        onClick={() => { setActiveTab(isSelected ? 'ALL' : tag.id); setCurrentPage(1); }}
                                        className={`px-2.5 py-1 rounded text-xs font-semibold whitespace-nowrap transition-all cursor-pointer flex items-center gap-1.5 border shadow-2xs ${
                                            isSelected
                                                ? 'bg-slate-900 text-white border-slate-900 shadow-xs'
                                                : count > 0
                                                    ? 'bg-white text-slate-800 border-slate-300 hover:bg-slate-100 hover:border-slate-400 font-bold'
                                                    : 'bg-white/60 text-slate-500 border-slate-200 hover:bg-white'
                                        }`}
                                    >
                                        <span>{tag.label}</span>
                                        <span className={`text-[10px] px-1.5 py-0.2 rounded-full font-mono font-bold ${
                                            isSelected
                                                ? 'bg-white/20 text-white'
                                                : count > 0
                                                    ? 'bg-teal-100 text-teal-800'
                                                    : 'bg-slate-100 text-slate-400'
                                        }`}>
                                            {count}
                                        </span>
                                    </button>
                                );
                            })}
                        </div>
                    </div>
                </div>

                {/* Sub-table Control Row (Entries, View Mode & Search - matching OP Manage standard) */}
                <div className="flex flex-wrap items-center justify-between gap-2 px-1 text-xs text-slate-600 shrink-0">
                    <div className="flex items-center gap-2">
                        <div className="flex items-center gap-1.5">
                            <span>Show</span>
                            <select
                                value={pageSize}
                                onChange={(e) => {
                                    setPageSize(Number(e.target.value));
                                    setCurrentPage(1);
                                }}
                                className="px-2 py-0.5 bg-white border border-slate-300 rounded text-xs font-semibold text-slate-800 focus:outline-none focus:border-teal-500 cursor-pointer shadow-2xs"
                            >
                                <option value={25}>25</option>
                                <option value={50}>50</option>
                                <option value={100}>100</option>
                            </select>
                            <span>entries</span>
                        </div>
                    </div>

                    <div className="flex items-center gap-1.5">
                        <span className="font-semibold text-slate-700">Search:</span>
                        <div className="relative">
                            <input
                                type="text"
                                placeholder="Search patient, MRD, phone, test name, doctor..."
                                value={searchTerm}
                                onChange={(e) => {
                                    setSearchTerm(e.target.value);
                                    setCurrentPage(1);
                                }}
                                className="px-3 py-1 pl-7 bg-white border border-slate-300 rounded text-xs w-72 sm:w-80 font-medium text-slate-900 focus:outline-none focus:border-teal-500 shadow-2xs placeholder:text-slate-400"
                            />
                            <Search className="absolute left-2 top-1/2 -translate-y-1/2 text-slate-400 w-3.5 h-3.5" />
                            {searchTerm && (
                                <button
                                    type="button"
                                    onClick={() => { setSearchTerm(''); setCurrentPage(1); }}
                                    className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 text-xs cursor-pointer"
                                >
                                    ✕
                                </button>
                            )}
                        </div>
                    </div>
                </div>

                {/* Investigations Table (Standard OP Manage Grid) */}
                <div className="bg-white border border-slate-300 rounded shadow-2xs overflow-hidden flex-1 flex flex-col min-h-0">
                    {loading && orders.length === 0 ? (
                        <div className="py-20 flex flex-col items-center justify-center space-y-3 flex-1">
                            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
                            <p className="text-slate-500 font-semibold animate-pulse text-xs">Syncing investigations...</p>
                        </div>
                    ) : (viewMode === 'grouped' ? groupedPatients.length === 0 : filteredItems.length === 0) ? (
                        <div className="py-16 text-center text-slate-500 font-medium bg-slate-50 flex-1 flex items-center justify-center">
                            <div className="max-w-xs mx-auto space-y-2">
                                <p className="text-sm font-bold text-slate-700">
                                    {statusFilter === 'ALL' ? 'No Investigations Found' : `No ${statusFilter.charAt(0) + statusFilter.slice(1).toLowerCase().replace('_', ' ')} Investigations`}
                                </p>
                                <p className="text-xs text-slate-500">
                                    {statusFilter === 'PENDING' || statusFilter === 'ALL'
                                        ? 'Orders will automatically appear here once doctor prescribes or patients pay at cashier.'
                                        : `There are currently no investigations marked as ${statusFilter.toLowerCase().replace('_', ' ')}.`}
                                </p>
                            </div>
                        </div>
                    ) : (
                        <div className="overflow-auto flex-1">
                            <table className="w-full border-collapse text-left divide-x divide-slate-200">
                                <thead className="bg-slate-200 border-b border-slate-300 sticky top-0 z-10">
                                    <tr className="divide-x divide-slate-300 text-[11px] font-bold text-slate-700 uppercase tracking-wider">
                                        <th className="px-2.5 py-2 text-center w-10 bg-slate-300/60">#</th>
                                        <th className="px-2.5 py-2 min-w-[110px]">Order Date</th>
                                        <th className="px-2.5 py-2 min-w-[95px]">Patient ID</th>
                                        <th className="px-3 py-2 min-w-[170px]">Patient Name</th>
                                        <th className="px-2 py-2 text-center w-14">Type</th>
                                        <th className="px-3 py-2 min-w-[140px]">Doctor / Dept</th>
                                        <th className="px-3 py-2 min-w-[200px]">Investigation</th>
                                        <th className="px-2.5 py-2 text-center min-w-[95px]">Status</th>
                                        <th className="px-2.5 py-2 text-center min-w-[150px] bg-slate-300/40">Actions</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-200 bg-white text-[12px]">
                                    {viewMode === 'grouped' ? (
                                        paginatedGroups.map((group: PatientGroup, index: number) => {
                                            const globalIndex = (currentPage - 1) * pageSize + index + 1;
                                            const isEven = index % 2 === 1;
                                            const isExpanded = expandedPatientKeys.has(group.patientKey);
                                            const orderDateFormatted = group.orderDate ? format(new Date(group.orderDate), 'dd/MM/yyyy HH:mm') : '--';

                                            return (
                                                <React.Fragment key={group.patientKey}>
                                                    <tr
                                                        id={group.patientId === patientIdParam ? `patient-${group.patientId}` : undefined}
                                                        className={`divide-x divide-slate-200 transition-colors cursor-pointer ${
                                                            group.patientId === patientIdParam
                                                                ? 'bg-amber-100 ring-2 ring-inset ring-amber-300'
                                                                : isExpanded
                                                                    ? 'bg-teal-50/70 border-l-4 border-l-teal-700'
                                                                    : isEven
                                                                        ? 'bg-slate-50/70'
                                                                        : 'bg-white'
                                                        } hover:bg-teal-50/60`}
                                                        onClick={() => toggleExpandPatient(group.patientKey)}
                                                    >
                                                        {/* SL # */}
                                                        <td className="px-2.5 py-2 text-center font-mono text-[11px] font-bold text-slate-500 bg-slate-100/60 align-middle">
                                                            {globalIndex}
                                                        </td>

                                                        {/* Order Date */}
                                                        <td className="px-2.5 py-2 whitespace-nowrap text-slate-700 font-medium text-[11px] align-middle">
                                                            {orderDateFormatted}
                                                        </td>

                                                        {/* Patient ID */}
                                                        <td className="px-2.5 py-2 whitespace-nowrap align-middle">
                                                            <span className="font-mono font-bold text-teal-800 bg-teal-50 border border-teal-200 px-2 py-0.5 rounded text-[11px] shadow-2xs">
                                                                {group.patientId}
                                                            </span>
                                                        </td>

                                                        {/* Patient Name */}
                                                        <td className="px-3 py-2 whitespace-nowrap align-middle">
                                                            <div className="flex items-center gap-1.5">
                                                                <span className="font-bold text-slate-900">{group.patientName}</span>
                                                                <span className="px-1.5 py-0.2 bg-teal-50 text-teal-800 border border-teal-200 rounded font-bold text-[10px] shadow-2xs shrink-0">
                                                                    {group.items.length} {group.items.length === 1 ? 'Test' : 'Tests'}
                                                                </span>
                                                            </div>
                                                            {group.admissionInfo && (group.admissionInfo.ward || group.admissionInfo.room) && (
                                                                <span className="text-[10px] text-teal-700 font-semibold block mt-0.5">
                                                                    {[group.admissionInfo.ward, group.admissionInfo.room].filter(Boolean).join(' • ')}
                                                                </span>
                                                            )}
                                                        </td>

                                                        {/* Type OP / IP */}
                                                        <td className="px-2 py-2 text-center whitespace-nowrap align-middle">
                                                            <span className={`px-1.5 py-0.5 rounded text-[10px] font-extrabold uppercase tracking-wider border shadow-2xs ${
                                                                group.source === 'IP'
                                                                    ? 'bg-rose-100 text-rose-800 border-rose-300'
                                                                    : 'bg-emerald-100 text-emerald-800 border-emerald-300'
                                                            }`}>
                                                                {group.source}
                                                            </span>
                                                        </td>

                                                        {/* Doctor */}
                                                        <td className="px-3 py-2 whitespace-nowrap text-slate-800 font-medium text-[11px] align-middle">
                                                            {group.doctorName}
                                                        </td>

                                                        {/* Investigation - Clean Compact Summary */}
                                                        <td className="px-3 py-2 align-middle">
                                                            <div className="flex items-center gap-2">
                                                                <span className="inline-flex items-center font-bold text-teal-800 bg-teal-50 border border-teal-200 px-2 py-0.5 rounded text-[11px] shrink-0">
                                                                    {group.items.length} {group.items.length === 1 ? 'Test' : 'Tests'}
                                                                </span>

                                                                <span className="text-[11px] text-slate-600 truncate max-w-[280px]" title={group.items.map((i: any) => i.bodyPart && i.bodyPart !== 'N/A' ? i.bodyPart : i.scanType).join(', ')}>
                                                                    {group.items.length === 1
                                                                        ? `${group.items[0].scanType}${group.items[0].bodyPart && group.items[0].bodyPart !== 'N/A' && group.items[0].bodyPart !== group.items[0].scanType ? ` (${group.items[0].bodyPart})` : ''}`
                                                                        : `${Array.from(new Set(group.items.map((i: any) => i.scanType))).slice(0, 2).join(', ')}${Array.from(new Set(group.items.map((i: any) => i.scanType))).length > 2 ? ` +${Array.from(new Set(group.items.map((i: any) => i.scanType))).length - 2} more` : ''}`
                                                                    }
                                                                </span>
                                                            </div>
                                                        </td>

                                                        {/* Status */}
                                                        <td className="px-2.5 py-2 text-center whitespace-nowrap align-middle">
                                                            {group.completedCount === group.items.length ? (
                                                                <span className="px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider border shadow-2xs bg-emerald-100 text-emerald-800 border-emerald-300">
                                                                    COMPLETED ({group.items.length})
                                                                </span>
                                                            ) : (group.inProgressCount > 0 || group.completedCount > 0) ? (
                                                                <span className="px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider border shadow-2xs bg-sky-100 text-sky-800 border-sky-300">
                                                                    IN PROGRESS ({group.completedCount > 0 ? `${group.completedCount}/${group.items.length}` : group.items.length})
                                                                </span>
                                                            ) : (
                                                                <span className="px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider border shadow-2xs bg-amber-100 text-amber-800 border-amber-300">
                                                                    PAID / PENDING ({group.items.length})
                                                                </span>
                                                            )}
                                                        </td>

                                                        {/* Actions */}
                                                        <td className="px-2.5 py-2 whitespace-nowrap text-center bg-slate-50/40 align-middle">
                                                            <div className="flex items-center justify-center gap-1">
                                                                {group.items.some((i: any) => i.status === 'COMPLETED') && (
                                                                    <button
                                                                        type="button"
                                                                        onClick={(e) => {
                                                                            e.stopPropagation();
                                                                            handleOpenBatchReportView(group);
                                                                        }}
                                                                        className="px-2 py-0.5 bg-emerald-50 hover:bg-emerald-600 text-emerald-700 hover:text-white rounded text-[11px] font-bold border border-emerald-200 transition shadow-2xs flex items-center gap-1 cursor-pointer"
                                                                        title="View & Print Consolidated Patient Lab Report"
                                                                    >
                                                                        <FileText size={11} />
                                                                        <span>Report</span>
                                                                    </button>
                                                                )}
                                                                <button
                                                                    type="button"
                                                                    onClick={(e) => {
                                                                        e.stopPropagation();
                                                                        handleOpenBatchResultEntry(group);
                                                                    }}
                                                                    className="px-2 py-0.5 bg-teal-50 hover:bg-teal-700 text-teal-800 hover:text-white rounded text-[11px] font-bold border border-teal-200 transition shadow-2xs flex items-center gap-1 cursor-pointer"
                                                                    title="Enter All Lab Results in Single Consolidated Sheet"
                                                                >
                                                                    <Edit2 size={11} />
                                                                    <span>Result</span>
                                                                </button>
                                                            </div>
                                                        </td>
                                                    </tr>

                                                    {/* Expanded Sub-table for Grouped Patient Tests */}
                                                    {false && isExpanded && (
                                                        <tr className="bg-slate-100/90 border-b-2 border-blue-300">
                                                            <td colSpan={9} className="p-3 pl-8">
                                                                <div className="bg-white border border-slate-300 rounded shadow-xs overflow-hidden">
                                                                    <div className="bg-slate-100/90 px-3 py-1.5 border-b border-slate-200 flex items-center justify-between text-xs font-bold text-slate-700">
                                                                        <span className="flex items-center gap-1.5 text-blue-900">
                                                                            <Activity size={13} className="text-blue-600" />
                                                                            <span>All Tests for {group.patientName} ({group.items.length} Tests Ordered)</span>
                                                                        </span>
                                                                        <span className="text-[11px] text-slate-500 font-semibold">
                                                                            Click "Result" on any test to enter lab values
                                                                        </span>
                                                                    </div>
                                                                    <table className="w-full text-xs text-left border-collapse">
                                                                        <thead className="bg-slate-50 text-[11px] font-bold text-slate-600 uppercase border-b border-slate-200">
                                                                            <tr>
                                                                                <th className="px-3 py-1.5 w-10 text-center">#</th>
                                                                                <th className="px-3 py-1.5 min-w-[120px]">Order Date</th>
                                                                                <th className="px-3 py-1.5 min-w-[170px]">Investigation / Scan Type</th>
                                                                                <th className="px-3 py-1.5 min-w-[130px]">Department</th>
                                                                                <th className="px-3 py-1.5 min-w-[130px]">Doctor</th>
                                                                                <th className="px-3 py-1.5 text-center min-w-[100px]">Status</th>
                                                                                <th className="px-3 py-1.5 text-center min-w-[140px]">Actions</th>
                                                                            </tr>
                                                                        </thead>
                                                                        <tbody className="divide-y divide-slate-100">
                                                                            {group.items.map((subItem: any, subIdx: number) => {
                                                                                const subDate = subItem.orderDate ? format(new Date(subItem.orderDate), 'dd/MM/yyyy HH:mm') : '--';
                                                                                return (
                                                                                    <tr key={subItem.id} className="hover:bg-blue-50/60 transition">
                                                                                        <td className="px-3 py-1.5 text-center font-mono text-[11px] font-bold text-slate-400">
                                                                                            {subIdx + 1}
                                                                                        </td>
                                                                                        <td className="px-3 py-1.5 whitespace-nowrap text-slate-600 text-[11px]">
                                                                                            {subDate}
                                                                                        </td>
                                                                                        <td className="px-3 py-1.5 font-bold text-slate-900">
                                                                                            <div className="flex items-center gap-1.5">
                                                                                                <span>{subItem.scanType}</span>
                                                                                                {subItem.bodyPart && subItem.bodyPart !== 'N/A' && subItem.bodyPart !== subItem.scanType && (
                                                                                                    <span className="text-[10px] text-slate-600 bg-slate-100 border border-slate-300 px-1.5 py-0.2 rounded font-medium shadow-2xs">
                                                                                                        {subItem.bodyPart}
                                                                                                    </span>
                                                                                                )}
                                                                                            </div>
                                                                                        </td>
                                                                                        <td className="px-3 py-1.5 text-slate-700 text-[11px]">
                                                                                            <span className="px-1.5 py-0.5 bg-slate-100 border border-slate-200 rounded text-[10px] font-semibold text-slate-700">
                                                                                                {getItemDepartment(subItem)}
                                                                                            </span>
                                                                                        </td>
                                                                                        <td className="px-3 py-1.5 text-slate-700 text-[11px]">
                                                                                            {subItem.doctorName}
                                                                                        </td>
                                                                                        <td className="px-3 py-1.5 text-center">
                                                                                            <span className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider border shadow-2xs ${
                                                                                                subItem.status === 'COMPLETED'
                                                                                                    ? 'bg-emerald-100 text-emerald-800 border-emerald-300'
                                                                                                    : subItem.status === 'IN_PROGRESS'
                                                                                                        ? 'bg-sky-100 text-sky-800 border-sky-300'
                                                                                                        : 'bg-amber-100 text-amber-800 border-amber-300'
                                                                                            }`}>
                                                                                                {subItem.status === 'BILLED' ? 'PAID / BILLED' : subItem.status.replace('_', ' ')}
                                                                                            </span>
                                                                                        </td>
                                                                                        <td className="px-3 py-1.5 text-center">
                                                                                            <div className="flex items-center justify-center gap-1">
                                                                                                <button
                                                                                                    type="button"
                                                                                                    onClick={(e) => {
                                                                                                        e.stopPropagation();
                                                                                                        handleOpenViewModal(subItem);
                                                                                                    }}
                                                                                                    className="px-2 py-0.5 bg-slate-100 hover:bg-slate-700 text-slate-700 hover:text-white rounded text-[11px] font-bold border border-slate-300 transition shadow-2xs flex items-center gap-1 cursor-pointer"
                                                                                                    title="View Details"
                                                                                                >
                                                                                                    <Eye size={11} />
                                                                                                    <span>View</span>
                                                                                                </button>
                                                                                                <button
                                                                                                    type="button"
                                                                                                    onClick={(e) => {
                                                                                                        e.stopPropagation();
                                                                                                        handleOpenResultEntry(subItem);
                                                                                                    }}
                                                                                                    className="px-2 py-0.5 bg-teal-50 hover:bg-teal-700 text-teal-800 hover:text-white rounded text-[11px] font-bold border border-teal-200 transition shadow-2xs flex items-center gap-1 cursor-pointer"
                                                                                                    title="Enter Results"
                                                                                                >
                                                                                                    <Edit2 size={11} />
                                                                                                    <span>Result</span>
                                                                                                </button>
                                                                                                <button
                                                                                                    type="button"
                                                                                                    onClick={(e) => {
                                                                                                        e.stopPropagation();
                                                                                                        setItemToDelete(subItem.id);
                                                                                                    }}
                                                                                                    className="px-2 py-0.5 bg-rose-50 hover:bg-rose-600 text-rose-700 hover:text-white rounded text-[11px] font-bold border border-rose-200 transition shadow-2xs flex items-center gap-1 cursor-pointer"
                                                                                                    title="Delete Test"
                                                                                                >
                                                                                                    <Trash2 size={11} />
                                                                                                    <span>Delete</span>
                                                                                                </button>
                                                                                            </div>
                                                                                        </td>
                                                                                    </tr>
                                                                                );
                                                                            })}
                                                                        </tbody>
                                                                    </table>
                                                                </div>
                                                            </td>
                                                        </tr>
                                                    )}
                                                </React.Fragment>
                                            );
                                        })
                                    ) : (
                                        paginatedItems.map((item: any, index: number) => {
                                            const globalIndex = (currentPage - 1) * pageSize + index + 1;
                                            const isEven = index % 2 === 1;
                                            const orderDateFormatted = item.orderDate ? format(new Date(item.orderDate), 'dd/MM/yyyy HH:mm') : '--';

                                            return (
                                                <tr
                                                    key={item.id}
                                                    id={item.patientId === patientIdParam ? `patient-${item.patientId}` : undefined}
                                                    className={`divide-x divide-slate-200 transition-colors cursor-pointer ${item.patientId === patientIdParam
                                                        ? 'bg-amber-100 ring-2 ring-inset ring-amber-300'
                                                        : isEven
                                                            ? 'bg-slate-50/70'
                                                            : 'bg-white'
                                                        } hover:bg-blue-50/80`}
                                                    onClick={() => handleOpenResultEntry(item)}
                                                >
                                                    {/* SL # */}
                                                    <td className="px-2.5 py-2 text-center font-mono text-[11px] font-bold text-slate-500 bg-slate-100/60 align-middle">
                                                        {globalIndex}
                                                    </td>

                                                    {/* Order Date */}
                                                    <td className="px-2.5 py-2 whitespace-nowrap text-slate-700 font-medium text-[11px] align-middle">
                                                        {orderDateFormatted}
                                                    </td>

                                                    {/* Patient ID */}
                                                    <td className="px-2.5 py-2 whitespace-nowrap align-middle">
                                                        <span className="font-mono font-bold text-blue-900 bg-blue-100 border border-blue-300 px-2 py-0.5 rounded text-[11px] shadow-2xs">
                                                            {item.patientId}
                                                        </span>
                                                    </td>

                                                    {/* Patient Name */}
                                                    <td className="px-3 py-2 whitespace-nowrap align-middle">
                                                        <div className="flex items-center justify-between gap-2">
                                                            {item.actualPatientId ? (
                                                                <button
                                                                    type="button"
                                                                    onClick={(e) => {
                                                                        e.stopPropagation();
                                                                        setQuickViewPatientId(item.actualPatientId);
                                                                    }}
                                                                    className="font-bold text-slate-900 hover:text-blue-700 hover:underline text-left cursor-pointer transition"
                                                                    title="Peek Patient 360"
                                                                >
                                                                    {item.patientName}
                                                                </button>
                                                            ) : (
                                                                <span className="font-bold text-slate-900">{item.patientName}</span>
                                                            )}
                                                        </div>
                                                        {item.admissionInfo && (item.admissionInfo.ward || item.admissionInfo.room) && (
                                                            <span className="text-[10px] text-blue-600 font-semibold block mt-0.5">
                                                                {[item.admissionInfo.ward, item.admissionInfo.room].filter(Boolean).join(' • ')}
                                                            </span>
                                                        )}
                                                    </td>

                                                    {/* Type OP / IP */}
                                                    <td className="px-2 py-2 text-center whitespace-nowrap align-middle">
                                                        <span className={`px-1.5 py-0.5 rounded text-[10px] font-extrabold uppercase tracking-wider border shadow-2xs ${item.source === 'IP'
                                                            ? 'bg-rose-100 text-rose-800 border-rose-300'
                                                            : 'bg-emerald-100 text-emerald-800 border-emerald-300'
                                                            }`}>
                                                            {item.source}
                                                        </span>
                                                    </td>

                                                    {/* Doctor */}
                                                    <td className="px-3 py-2 whitespace-nowrap text-slate-800 font-medium text-[11px] align-middle">
                                                        {item.doctorName}
                                                    </td>

                                                    {/* Investigation */}
                                                    <td className="px-3 py-2 whitespace-nowrap align-middle">
                                                        <div className="flex items-center gap-1.5">
                                                            <span className="font-bold text-slate-900">{item.scanType}</span>
                                                            {item.bodyPart && item.bodyPart !== 'N/A' && item.bodyPart !== item.scanType && (
                                                                <span className="text-[10.5px] text-slate-600 bg-slate-100 border border-slate-300 px-1.5 py-0.2 rounded font-medium shadow-2xs">
                                                                    {item.bodyPart}
                                                                </span>
                                                            )}
                                                        </div>
                                                    </td>

                                                    {/* Status */}
                                                    <td className="px-2.5 py-2 text-center whitespace-nowrap align-middle">
                                                        <span className={`px-2 py-0.5 rounded text-[10.5px] font-bold uppercase tracking-wider border shadow-2xs ${item.status === 'COMPLETED'
                                                            ? 'bg-emerald-100 text-emerald-800 border-emerald-300'
                                                            : item.status === 'IN_PROGRESS'
                                                                ? 'bg-sky-100 text-sky-800 border-sky-300'
                                                                : 'bg-amber-100 text-amber-800 border-amber-300'
                                                            }`}>
                                                            {item.status === 'BILLED' ? 'PAID / BILLED' : item.status.replace('_', ' ')}
                                                        </span>
                                                    </td>

                                                    {/* Actions */}
                                                    <td className="px-2.5 py-2 whitespace-nowrap text-center bg-slate-50/40 align-middle">
                                                        <div className="flex items-center justify-center gap-1">
                                                            <button
                                                                type="button"
                                                                onClick={(e) => {
                                                                    e.stopPropagation();
                                                                    handleOpenViewModal(item);
                                                                }}
                                                                className="px-2 py-0.5 bg-slate-100 hover:bg-slate-700 text-slate-700 hover:text-white rounded text-[11px] font-bold border border-slate-300 transition shadow-2xs flex items-center gap-1 cursor-pointer"
                                                                title="View Details"
                                                            >
                                                                <Eye size={11} />
                                                                <span>View</span>
                                                            </button>
                                                            <button
                                                                type="button"
                                                                onClick={(e) => {
                                                                    e.stopPropagation();
                                                                    handleOpenResultEntry(item);
                                                                }}
                                                                className="px-2 py-0.5 bg-blue-50 hover:bg-blue-600 text-blue-700 hover:text-white rounded text-[11px] font-bold border border-blue-200 transition shadow-2xs flex items-center gap-1 cursor-pointer"
                                                                title="Enter Results"
                                                            >
                                                                <Edit2 size={11} />
                                                                <span>Result</span>
                                                            </button>
                                                            <button
                                                                type="button"
                                                                onClick={(e) => {
                                                                    e.stopPropagation();
                                                                    setItemToDelete(item.id);
                                                                }}
                                                                className="px-2 py-0.5 bg-rose-50 hover:bg-rose-600 text-rose-700 hover:text-white rounded text-[11px] font-bold border border-rose-200 transition shadow-2xs flex items-center gap-1 cursor-pointer"
                                                                title="Delete Order"
                                                            >
                                                                <Trash2 size={11} />
                                                                <span>Delete</span>
                                                            </button>
                                                        </div>
                                                    </td>
                                                </tr>
                                            );
                                        })
                                    )}
                                </tbody>
                            </table>
                        </div>
                    )}

                    {/* Standard Grid Footer matching OP Manage */}
                    <div className="bg-slate-100 border-t border-slate-300 px-4 py-2 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs shrink-0">
                        <div className="text-slate-600 font-medium">
                            Showing <span className="font-bold text-slate-900">{totalItemsCount === 0 ? 0 : (currentPage - 1) * pageSize + 1}</span> to <span className="font-bold text-slate-900">{Math.min(currentPage * pageSize, totalItemsCount)}</span> of <span className="font-bold text-slate-900">{totalItemsCount}</span> {viewMode === 'grouped' ? `patients (${filteredItems.length} tests)` : 'entries'}
                        </div>
                        <div className="flex items-center gap-2">
                            <button
                                type="button"
                                disabled={currentPage <= 1}
                                onClick={() => setCurrentPage(p => Math.max(1, p - 1))}
                                className="px-2.5 py-1 bg-white border border-slate-300 rounded text-xs font-semibold text-slate-700 hover:bg-slate-100 disabled:opacity-40 disabled:cursor-not-allowed shadow-2xs cursor-pointer"
                            >
                                Previous
                            </button>
                            <span className="text-xs text-slate-600 font-bold">
                                {currentPage} / {totalPages}
                            </span>
                            <button
                                type="button"
                                disabled={currentPage >= totalPages}
                                onClick={() => setCurrentPage(p => Math.min(totalPages, p + 1))}
                                className="px-2.5 py-1 bg-white border border-slate-300 rounded text-xs font-semibold text-slate-700 hover:bg-slate-100 disabled:opacity-40 disabled:cursor-not-allowed shadow-2xs cursor-pointer"
                            >
                                Next
                            </button>
                        </div>
                    </div>
                </div>
            </main>

            <ConfirmDialog
                isOpen={!!itemToDelete}
                title="Delete Diagnostic Order"
                message="Are you sure you want to delete this diagnostic order? This action cannot be undone."
                onConfirm={deleteItem}
                onCancel={() => setItemToDelete(null)}
                isLoading={isDeleting}
            />

            {/* View Modal */}
            {isViewModalOpen && selectedItem && (
                <div
                    className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs z-[100] flex items-center justify-center p-3 sm:p-5 pt-[max(1rem,env(safe-area-inset-top))] pb-[max(1rem,env(safe-area-inset-bottom))] pl-[max(0.75rem,env(safe-area-inset-left))] pr-[max(0.75rem,env(safe-area-inset-right))] animate-in fade-in duration-200 overflow-y-auto"
                    onClick={() => setIsViewModalOpen(false)}
                >
                    <div
                        className="bg-slate-200/95 rounded-none w-full max-w-xl md:max-w-3xl max-h-[calc(100dvh-2.5rem)] sm:max-h-[calc(100dvh-3.5rem)] shadow-2xl overflow-hidden flex flex-col border border-slate-400 my-auto"
                        onClick={(e) => e.stopPropagation()}
                    >
                        {/* Pinned Sticky Header */}
                        <div className="px-4 py-3 sm:px-5 sm:py-3.5 border-b border-slate-300 flex justify-between items-center bg-slate-200/95 flex-shrink-0 sticky top-0 z-10">
                            <div className="flex items-center gap-2 min-w-0">
                                <FileText size={16} className="text-blue-600 flex-shrink-0" />
                                <div className="min-w-0">
                                    <h3 className="font-bold text-slate-900 text-sm leading-tight truncate">Diagnostic Details</h3>
                                    <p className="text-[10px] text-slate-600 font-bold uppercase tracking-wider truncate">{selectedItem.scanType} • {selectedItem.patientName} {selectedItem.patientId ? `(${selectedItem.patientId})` : ''}</p>
                                </div>
                            </div>
                            <button
                                type="button"
                                onClick={() => setIsViewModalOpen(false)}
                                className="w-8 h-8 rounded-none bg-slate-300 hover:bg-rose-600 hover:text-white text-slate-700 transition flex items-center justify-center border border-slate-400/60 cursor-pointer shadow-2xs group flex-shrink-0 ml-2"
                                title="Close Modal (Esc)"
                            >
                                <X size={16} className="group-hover:scale-110 transition-transform" />
                            </button>
                        </div>

                        {/* Scrollable Modal Content */}
                        <div className="p-4 sm:p-5 space-y-3 bg-slate-200/80 overflow-y-auto flex-1 min-h-0 overscroll-contain">
                            {/* Patient Info Card */}
                            <div className="flex items-center gap-3 bg-slate-100/90 p-3 rounded-none border border-slate-300 shadow-2xs">
                                <div className="w-10 h-10 bg-blue-600 text-white rounded-none flex items-center justify-center font-bold text-base flex-shrink-0 shadow-2xs">
                                    {selectedItem.patientName.charAt(0)}
                                </div>
                                <div className="min-w-0 flex-1">
                                    <p className="text-sm font-bold text-slate-900 leading-none truncate">{selectedItem.patientName}</p>
                                    <div className="flex flex-wrap items-center gap-1.5 mt-1">
                                        <p className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">{selectedItem.patientId}</p>
                                        <span className={`px-1.5 py-0.2 rounded-none text-[9px] font-bold ${selectedItem.source === 'IP'
                                            ? 'bg-rose-100 text-rose-800 border border-rose-300'
                                            : 'bg-emerald-100 text-emerald-800 border border-emerald-300'
                                            }`}>
                                            {selectedItem.source === 'IP' ? 'IN-PATIENT' : 'OUT-PATIENT'}
                                        </span>
                                    </div>
                                    {selectedItem.admissionInfo && (
                                        <p className="text-[10px] font-bold text-blue-800 mt-1 uppercase">
                                            Location: {selectedItem.admissionInfo.ward} • Room {selectedItem.admissionInfo.room} • Bed {selectedItem.admissionInfo.bed}
                                        </p>
                                    )}
                                </div>
                            </div>

                            {/* Test Meta Info */}
                            <div className="grid grid-cols-2 gap-2.5 bg-slate-100/90 p-3 rounded-none border border-slate-300 shadow-2xs">
                                <div>
                                    <p className="text-[10px] font-bold text-slate-600 uppercase tracking-wider">Test Type</p>
                                    <p className="text-xs font-bold text-slate-900 mt-0.5">{selectedItem.scanType}</p>
                                </div>
                                <div>
                                    <p className="text-[10px] font-bold text-slate-600 uppercase tracking-wider">Requested By</p>
                                    <p className="text-xs font-bold text-slate-900 mt-0.5">{selectedItem.doctorName}</p>
                                </div>
                            </div>

                            {/* Doctor's Notes */}
                            {selectedItem.notes && (
                                <div className="bg-slate-100/90 p-3 rounded-none border border-slate-300 shadow-2xs">
                                    <p className="text-[10px] font-bold text-slate-600 uppercase tracking-wider mb-1">Doctor's Notes</p>
                                    <p className="text-xs text-slate-700 italic">"{selectedItem.notes}"</p>
                                </div>
                            )}

                            {/* Attached Scan / Lab Report */}
                            {selectedItem.attachmentUrl && (
                                <div className="bg-slate-100/90 p-3 rounded-none border border-slate-300 shadow-2xs space-y-1.5">
                                    <div className="flex justify-between items-center">
                                        <p className="text-[10px] font-bold text-slate-700 uppercase tracking-wider flex items-center gap-1">
                                            <Paperclip size={12} className="text-blue-600" /> Attached Scan / Lab Report
                                        </p>
                                        <button
                                            type="button"
                                            onClick={() => handleOpenZoom(selectedItem.attachmentUrl)}
                                            className="text-[10px] font-bold text-blue-700 hover:text-blue-900 flex items-center gap-1 cursor-pointer hover:underline"
                                        >
                                            <Eye size={12} /> View Full Scan
                                        </button>
                                    </div>
                                    <div
                                        onClick={() => handleOpenZoom(selectedItem.attachmentUrl)}
                                        className="relative h-44 w-full bg-white rounded-none border border-slate-300 overflow-hidden cursor-pointer group hover:border-blue-500 transition-all flex items-center justify-center shadow-2xs"
                                    >
                                        <img
                                            src={selectedItem.attachmentUrl}
                                            alt="Attached scan"
                                            className="w-full h-full object-contain group-hover:scale-105 transition-transform duration-200"
                                        />
                                        <div className="absolute inset-0 bg-slate-900/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center text-white text-xs font-bold gap-1.5">
                                            <Maximize2 size={13} /> Click to Enlarge
                                        </div>
                                    </div>
                                </div>
                            )}

                            {/* Completed Result Display */}
                            {selectedItem.status === 'COMPLETED' && selectedItem.result && (
                                <div className="bg-slate-100/90 p-4 rounded-none border border-slate-300 shadow-2xs space-y-3">
                                    {(() => {
                                        let paramsList: any[] = [];
                                        let impression = '';
                                        let findings = '';
                                        try {
                                            const parsed = JSON.parse(selectedItem.result);
                                            if (typeof parsed === 'object' && parsed !== null) {
                                                paramsList = Array.isArray(parsed.parameters)
                                                    ? parsed.parameters
                                                    : Object.entries(parsed)
                                                        .filter(([k, v]) => !['findings', 'impression', 'summary', 'attachmentUrl', 'completedDate', 'scanType', 'testName', 'patientName', 'bodyPart', 'parameters'].includes(k) && !k.endsWith('_unit') && !k.endsWith('_range') && !k.endsWith('_status') && !k.endsWith('_manualStatus') && typeof v !== 'object')
                                                        .map(([k, v]) => {
                                                            const std = getStandardLabInfo(k);
                                                            return {
                                                                name: k,
                                                                value: String(v),
                                                                unit: parsed[`${k}_unit`] || std.unit || '',
                                                                range: parsed[`${k}_range`] || std.range || 'Normal Limits',
                                                                status: parsed[`${k}_status`] || autoEvaluateStatus(String(v), std.min, std.max)
                                                            };
                                                        });
                                                impression = typeof parsed.impression === 'string' ? parsed.impression.trim() : typeof parsed.summary === 'string' ? parsed.summary.trim() : '';
                                                findings = typeof parsed.findings === 'string' ? parsed.findings.trim() : typeof parsed.notes === 'string' ? parsed.notes.trim() : '';
                                            }
                                        } catch (e) {
                                            paramsList = [{
                                                name: selectedItem.bodyPart && selectedItem.bodyPart !== 'N/A' ? selectedItem.bodyPart : selectedItem.scanType,
                                                value: typeof selectedItem.result === 'object' ? JSON.stringify(selectedItem.result) : String(selectedItem.result),
                                                range: 'Normal Limits',
                                                unit: ''
                                            }];
                                        }

                                        const testTitle = selectedItem.bodyPart && selectedItem.bodyPart !== 'N/A' ? selectedItem.bodyPart : selectedItem.scanType;
                                        const patName = selectedItem.patient?.name || selectedItem.patientName || 'Patient';
                                        const patUhid = selectedItem.patient?.patientId || selectedItem.uhid || '—';
                                        const patAge = selectedItem.patient?.age || selectedItem.age || '';
                                        const patGender = selectedItem.patient?.gender || selectedItem.gender || '';
                                        const refDoctor = selectedItem.doctorName || 'Attending Physician';
                                        const dept = selectedItem.department || selectedItem.category || selectedItem.scanType || 'Laboratory';
                                        const reportDate = selectedItem.orderDate || new Date().toLocaleDateString('en-GB');

                                        return (
                                            <LabReportSheet
                                                uhid={patUhid}
                                                patientName={patName}
                                                age={patAge}
                                                gender={patGender}
                                                refDoctor={refDoctor}
                                                reportNo={selectedItem.id ? String(selectedItem.id).slice(-4) : '1547'}
                                                reportDate={reportDate}
                                                department={dept}
                                                testTitle={testTitle}
                                                specimen={selectedItem.specimen || 'BLOOD'}
                                                parameters={paramsList}
                                                impression={impression}
                                                findings={findings}
                                                onPrint={() => handlePrintLabReport(selectedItem)}
                                            />
                                        );
                                    })()}
                                </div>
                            )}
                        </div>
                        {/* Sticky Bottom Footer Bar with Prominent Close and Print Buttons */}
                        <div className="px-4 py-2.5 bg-slate-200/95 border-t border-slate-300 flex flex-wrap justify-between items-center gap-2 flex-shrink-0">
                            <div className="text-[11px] text-slate-600 font-medium">
                                Status: <span className="font-bold text-slate-900 uppercase">{selectedItem.status.replace('_', ' ')}</span>
                            </div>
                            <div className="flex items-center gap-2">
                                {selectedItem.status === 'COMPLETED' && selectedItem.result && (
                                    <button
                                        type="button"
                                        onClick={() => handlePrintLabReport(selectedItem)}
                                        className="px-3 py-1.5 bg-white hover:bg-slate-50 text-slate-800 border border-slate-300 text-xs font-bold shadow-2xs flex items-center gap-1.5 transition cursor-pointer"
                                    >
                                        <Printer size={13} className="text-blue-600" /> Print Report
                                    </button>
                                )}
                                <button
                                    type="button"
                                    onClick={() => setIsViewModalOpen(false)}
                                    className="px-4 py-1.5 bg-slate-800 hover:bg-slate-900 text-white text-xs font-bold shadow-2xs transition cursor-pointer"
                                >
                                    Close
                                </button>
                            </div>
                        </div>
                    </div>
                </div>
            )}
            {/* Edit/Result Entry Modal */}
            {isEditModalOpen && selectedItem && (() => {
                const scanType = selectedItem.scanType?.toLowerCase() || '';
                const isEyeTest = scanType.includes('eye') || scanType.includes('optical') || scanType.includes('refraction');
                const matchingMaster = findMasterDiagnosticTest(selectedItem);
                const configuredParams = getOrderConfiguredParameters(selectedItem);
                const fields = configuredParams.map((p: any) => p.name);

                const currentData = itemResults[selectedItem.id] || {};

                // Determine if submit button should be enabled
                const hasParamValues = fields.some((f: string) => {
                    const rawVal = currentData[f] ?? (fields.length === 1 ? currentData.value : undefined);
                    return rawVal !== undefined && rawVal !== null && String(rawVal).trim().length > 0;
                });
                const hasImpression = String(currentData.impression ?? '').trim().length > 0;
                const hasFindings = String(currentData.findings ?? '').trim().length > 0;
                const hasAttachment = !!currentData.attachmentUrl;
                const canSubmit = hasParamValues || hasImpression || hasFindings || hasAttachment;

                const handleCompleteAndSave = async () => {
                    const paramList = configuredParams.map((param: any) => {
                        const f = param.name;
                        const val = currentData[f] || (fields.length === 1 && currentData.value ? currentData.value : '');
                        const std = getStandardLabInfo(f);
                        const unit = currentData[`${f}_unit`] || param.unit || std.unit || '';
                        const range = currentData[`${f}_range`] || param.range || std.range || '';
                        const status = currentData[`${f}_status`] || autoEvaluateStatus(val, param.min ?? std.min, param.max ?? std.max);
                        return { name: f, value: val, unit, range, status };
                    });

                    const impression = String(currentData.impression ?? '').trim();
                    const findings = String(currentData.findings ?? '').trim();
                    const liveSummary = getLiveReportSummary(selectedItem) || `${selectedItem.scanType}: Completed`;

                    const payload: Record<string, any> = {
                        parameters: paramList,
                        impression: impression || liveSummary,
                        summary: liveSummary,
                        findings: findings,
                        scanType: selectedItem.scanType,
                        bodyPart: selectedItem.bodyPart,
                        specimen: matchingMaster?.specimen || 'BLOOD',
                        section: matchingMaster?.section || 'LABORATORY',
                        method: matchingMaster?.method || undefined
                    };
                    // Legacy flat keys
                    paramList.forEach((p: any) => {
                        if (p.value) payload[p.name] = p.value;
                    });

                    const resultStr = JSON.stringify(payload);
                    const attachUrl = currentData.attachmentUrl || '';
                    await updateItemStatus(selectedItem.id, 'COMPLETED', resultStr, attachUrl);
                    setIsEditModalOpen(false);
                };

                return (
                    <div
                        className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs z-[100] flex items-center justify-center p-3 sm:p-5 pt-[max(1rem,env(safe-area-inset-top))] pb-[max(1rem,env(safe-area-inset-bottom))] pl-[max(0.75rem,env(safe-area-inset-left))] pr-[max(0.75rem,env(safe-area-inset-right))] animate-in fade-in duration-200 overflow-y-auto"
                        onClick={() => setIsEditModalOpen(false)}
                    >
                        <div
                            className="bg-slate-200/95 rounded-none w-full max-w-2xl max-h-[calc(100dvh-2.5rem)] sm:max-h-[calc(100dvh-3.5rem)] shadow-2xl overflow-hidden flex flex-col border border-slate-400 my-auto"
                            onClick={(e) => e.stopPropagation()}
                        >
                            {/* Sticky Header */}
                            <div className="px-4 py-3 sm:px-5 sm:py-3.5 border-b border-slate-300 flex justify-between items-center bg-slate-200/95 flex-shrink-0 sticky top-0 z-10">
                                <div className="min-w-0">
                                    <h3 className="font-bold text-sm text-slate-900 truncate">Hospital Diagnostic Results Entry</h3>
                                    <p className="text-[10px] text-slate-600 font-bold uppercase tracking-wider truncate">{selectedItem.scanType} • {selectedItem.patientName} {selectedItem.patientId ? `(${selectedItem.patientId})` : ''}</p>
                                </div>
                                <button
                                    type="button"
                                    onClick={() => setIsEditModalOpen(false)}
                                    className="w-8 h-8 rounded-none bg-slate-300 hover:bg-rose-600 hover:text-white text-slate-700 transition flex items-center justify-center border border-slate-400/60 cursor-pointer shadow-2xs group flex-shrink-0 ml-2"
                                    title="Close Modal (Esc)"
                                >
                                    <X size={16} className="group-hover:scale-110 transition-transform" />
                                </button>
                            </div>
                            {/* Scrollable Body (Safe Area & Flex Overflow Bounded) */}
                            <div className="p-3.5 sm:p-5 overflow-y-auto flex-1 min-h-0 bg-slate-200/80 overscroll-contain">
                                {selectedItem.status === 'PENDING' ? (
                                    <div className="text-center py-8 bg-slate-100/90 rounded-none border border-slate-300 shadow-2xs p-6">
                                        <div className="w-12 h-12 bg-slate-200 rounded-none flex items-center justify-center mx-auto mb-3 border border-slate-300">
                                            <Clock size={24} className="text-slate-500" />
                                        </div>
                                        <h4 className="text-sm font-bold text-slate-900">Start Procedure First</h4>
                                        <p className="text-slate-600 text-xs mt-1 mb-4">Mark this procedure as "In Progress" to begin lab test result entry.</p>
                                        <button
                                            onClick={handleStartProcedure}
                                            disabled={startingProcedure}
                                            className="px-6 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-none text-xs font-bold shadow-sm transition-colors cursor-pointer inline-flex items-center gap-1.5 mx-auto disabled:opacity-60 disabled:cursor-not-allowed"
                                        >
                                            {startingProcedure ? (
                                                <>
                                                    <Loader2 size={14} className="animate-spin" />
                                                    <span>Starting...</span>
                                                </>
                                            ) : (
                                                <span>Start Procedure</span>
                                            )}
                                        </button>
                                    </div>
                                ) : isEyeTest ? (
                                    <EyeDiagnosticFulfillment
                                        visitId={selectedItem.opVisitId || selectedItem.opVisit?.id}
                                        testType={selectedItem.scanType}
                                        onCompleteAction={(summary) => {
                                            updateItemStatus(selectedItem.id, 'COMPLETED', summary);
                                            setIsEditModalOpen(false);
                                        }}
                                        onCancelAction={() => setIsEditModalOpen(false)}
                                    />
                                ) : (
                                    <div className="space-y-3.5">
                                        {/* Master Test Metadata Banner */}
                                        {matchingMaster && (
                                            <div className="bg-slate-100/90 px-3.5 py-2 border border-slate-300 shadow-2xs flex flex-wrap items-center justify-between gap-2 text-xs">
                                                <div className="flex flex-wrap items-center gap-2">
                                                    {matchingMaster.code && (
                                                        <span className="font-mono text-[10px] font-black bg-slate-900 text-white px-2 py-0.5 rounded-none">
                                                            {matchingMaster.code}
                                                        </span>
                                                    )}
                                                    <span className="font-bold text-slate-800">
                                                        {matchingMaster.testName}
                                                    </span>
                                                    <span className="text-[10px] font-bold text-slate-500">
                                                        ({matchingMaster.category} • {matchingMaster.section || 'LABORATORY'})
                                                    </span>
                                                </div>
                                                <div className="flex items-center gap-2">
                                                    <span className="text-[10px] font-bold bg-rose-50 text-rose-700 border border-rose-200 px-2 py-0.5 flex items-center gap-1">
                                                        <Droplet size={10} />
                                                        {matchingMaster.specimen || 'BLOOD'}
                                                    </span>
                                                    {matchingMaster.method && (
                                                        <span className="text-[10px] text-slate-500 italic">
                                                            {matchingMaster.method}
                                                        </span>
                                                    )}
                                                </div>
                                            </div>
                                        )}

                                        {/* Standard Hospital 4-Column Investigation Sheet (A4 Printed Report Format for Lab Technicians) */}
                                        <div className="border border-slate-300 shadow-sm">
                                            <LabReportSheet
                                                uhid={selectedItem.patient?.patientId || selectedItem.uhid || '—'}
                                                patientName={selectedItem.patient?.name || selectedItem.patientName || 'Patient'}
                                                age={selectedItem.patient?.age || selectedItem.age || ''}
                                                gender={selectedItem.patient?.gender || selectedItem.gender || ''}
                                                refDoctor={selectedItem.doctorName || 'Attending Physician'}
                                                reportNo={selectedItem.id ? String(selectedItem.id).slice(-4) : '1547'}
                                                reportDate={selectedItem.orderDate || new Date().toLocaleDateString('en-GB')}
                                                department={selectedItem.department || selectedItem.category || selectedItem.scanType || 'Laboratory'}
                                                testTitle={selectedItem.bodyPart && selectedItem.bodyPart !== 'N/A' ? selectedItem.bodyPart : selectedItem.scanType}
                                                specimen={selectedItem.specimen || 'BLOOD'}
                                                parameters={configuredParams.map((param: any) => {
                                                    const std = getStandardLabInfo(param.name);
                                                    const rangeStr = currentData[`${param.name}_range`] || param.range || std.range || 'Normal Limits';
                                                    const bounds = resolveParamBounds(param.name, rangeStr, param.min, param.max);
                                                    return {
                                                        name: param.name,
                                                        range: rangeStr,
                                                        unit: currentData[`${param.name}_unit`] || param.unit || std.unit || '',
                                                        status: currentData[`${param.name}_status`] || autoEvaluateStatus(currentData[param.name] || '', bounds.min, bounds.max),
                                                        value: currentData[param.name] || (fields.length === 1 && currentData.value ? currentData.value : '')
                                                    };
                                                })}
                                                isEntryMode={true}
                                                values={currentData}
                                                onValueChange={(field, val) => {
                                                    handleResultChange(selectedItem.id, field, val);
                                                    if (fields.length === 1) {
                                                        handleResultChange(selectedItem.id, 'value', val);
                                                    }
                                                }}
                                                onStatusToggle={(field, status) => {
                                                    handleStatusToggle(selectedItem.id, field, status);
                                                }}
                                                impression={currentData.impression || ''}
                                                findings={currentData.findings || ''}
                                                onImpressionChange={(val) => handleResultChange(selectedItem.id, 'impression', val)}
                                                onFindingsChange={(val) => handleResultChange(selectedItem.id, 'findings', val)}
                                                onAutoGenerateSummary={() => handleAutoGenerateSummary(selectedItem)}
                                                onPrint={() => handlePrintLabReport(selectedItem)}
                                            />
                                        </div>

                                        {/* Section 4: Attach Scans or Lab Reports */}
                                        <div className="bg-slate-100/90 border border-dashed border-slate-300 p-3 shadow-2xs">
                                            <p className="text-[10px] font-bold text-slate-700 uppercase tracking-wider mb-2">Attach Scans or Lab Reports</p>

                                            {currentData.attachmentUrl ? (
                                                <div className="space-y-2">
                                                    <div className="flex justify-between items-center mb-1">
                                                        <span className="text-[10px] font-bold text-slate-600 uppercase">Attached File Preview</span>
                                                        <button
                                                            type="button"
                                                            onClick={() => handleOpenZoom(currentData.attachmentUrl)}
                                                            className="text-[10px] font-bold text-blue-700 hover:text-blue-900 flex items-center gap-1 cursor-pointer"
                                                        >
                                                            <Eye size={12} /> View Full Size
                                                        </button>
                                                    </div>
                                                    <div
                                                        onClick={() => handleOpenZoom(currentData.attachmentUrl)}
                                                        className="relative aspect-video max-h-36 w-full overflow-hidden border border-slate-300 shadow-2xs bg-white cursor-pointer group"
                                                    >
                                                        <img
                                                            src={currentData.attachmentUrl}
                                                            alt="Attached scan"
                                                            className="object-contain w-full h-full"
                                                        />
                                                        <button
                                                            type="button"
                                                            onClick={(e) => { e.stopPropagation(); handleResultChange(selectedItem.id, 'attachmentUrl', ''); }}
                                                            className="absolute top-2 right-2 p-1.5 bg-rose-600 text-white hover:bg-rose-700 shadow-sm transition-colors cursor-pointer"
                                                        >
                                                            <Trash2 size={12} />
                                                        </button>
                                                    </div>
                                                </div>
                                            ) : (
                                                <div className="flex flex-col items-center justify-center py-2">
                                                    <label className="flex flex-col items-center gap-1.5 cursor-pointer group">
                                                        <div className="w-8 h-8 bg-white shadow-2xs border border-slate-300 flex items-center justify-center text-slate-500 group-hover:text-blue-600 group-hover:border-blue-400 transition-all">
                                                            {uploading ? <Loader2 size={16} className="animate-spin" /> : <Upload size={16} />}
                                                        </div>
                                                        <div className="text-center">
                                                            <span className="text-xs font-bold text-slate-700">Upload scan / report photo</span>
                                                            <p className="text-[9px] text-slate-500 font-semibold uppercase">Images only (Max 10MB)</p>
                                                        </div>
                                                        <input
                                                            type="file"
                                                            accept="image/*"
                                                            className="hidden"
                                                            onChange={(e) => handleImageUpload(e, selectedItem.id)}
                                                            disabled={uploading}
                                                        />
                                                    </label>
                                                </div>
                                            )}
                                        </div>

                                        {/* Section 5: Live Summary Preview */}
                                        <div className="bg-slate-100 border border-slate-300 p-2.5 shadow-2xs space-y-1">
                                            <div className="flex items-center justify-between">
                                                <span className="text-[10px] font-bold text-slate-700 uppercase tracking-wider flex items-center gap-1">
                                                    <Activity size={12} className="text-emerald-600" />
                                                    Live Report Summary (Auto-Syncs to Outpatient Consultation)
                                                </span>
                                                <span className="text-[9px] font-bold text-emerald-700 bg-emerald-50 px-1.5 py-0.5 border border-emerald-200 uppercase">
                                                    Active Auto-Sync
                                                </span>
                                            </div>
                                            <div className="p-2 bg-white border border-slate-200 text-[11px] font-mono text-slate-800 whitespace-pre-wrap leading-relaxed max-h-24 overflow-y-auto">
                                                {getLiveReportSummary(selectedItem) || '(Enter test parameter values or click Auto-Generate Summary above)'}
                                            </div>
                                        </div>
                                    </div>
                                )}
                            </div>

                            {/* Sticky Bottom Footer Bar with Always-Visible Action Buttons (Safe Area Protected) */}
                            {selectedItem.status !== 'PENDING' && !isEyeTest && (
                                <div className="px-3.5 py-2.5 sm:px-5 bg-slate-200/95 border-t border-slate-300 flex flex-wrap items-center justify-between gap-2.5 flex-shrink-0 z-10 shadow-xs">
                                    <div className="flex items-center gap-2 min-w-0">
                                        <span className="text-[11px] text-slate-600 font-medium hidden sm:inline truncate">
                                            Status: <span className="font-bold text-slate-800 uppercase">{selectedItem.status.replace('_', ' ')}</span>
                                        </span>
                                        {!canSubmit ? (
                                            <span className="text-[10px] font-bold text-amber-800 bg-amber-50 border border-amber-300 px-2 py-0.5 truncate">
                                                ⚠ Enter parameter, impression or scan
                                            </span>
                                        ) : (
                                            <span className="text-[10px] font-bold text-emerald-800 bg-emerald-50 border border-emerald-300 px-2 py-0.5 truncate">
                                                ✓ Ready to save
                                            </span>
                                        )}
                                    </div>

                                    <div className="flex items-center gap-2 ml-auto">
                                        <button
                                            type="button"
                                            onClick={() => setIsEditModalOpen(false)}
                                            className="px-3.5 py-1.5 bg-slate-300 hover:bg-slate-400 text-slate-800 text-xs font-bold transition cursor-pointer shadow-2xs"
                                        >
                                            Cancel
                                        </button>
                                        <button
                                            type="button"
                                            onClick={handleCompleteAndSave}
                                            disabled={uploading || !canSubmit}
                                            className={`px-4 py-1.5 text-white text-xs font-bold shadow-2xs transition-all flex items-center justify-center gap-1.5 cursor-pointer ${uploading || !canSubmit
                                                    ? 'bg-slate-400 text-slate-200 cursor-not-allowed opacity-60'
                                                    : 'bg-blue-600 hover:bg-blue-700 active:scale-[0.99]'
                                                }`}
                                        >
                                            {uploading ? (
                                                <>
                                                    <Loader2 size={13} className="animate-spin" />
                                                    <span>Processing File...</span>
                                                </>
                                            ) : (
                                                <>
                                                    <CheckCircle size={13} />
                                                    <span>Complete & Save Result</span>
                                                </>
                                            )}
                                        </button>
                                    </div>
                                </div>
                            )}
                        </div>
                    </div>
                );
            })()}

            {/* Batch Result Entry Modal for Consolidated Multi-Test Sheet */}
            {isBatchEditModalOpen && selectedBatchGroup && (() => {
                const firstItem = selectedBatchGroup.items[0];
                const batchParams = buildBatchParameters(selectedBatchGroup.items, batchResults);
                const completedItemsCount = selectedBatchGroup.items.filter((i: any) => i.status === 'COMPLETED').length;

                const handleBatchValueChange = (field: string, val: string, itemId?: string) => {
                    if (!itemId) return;
                    hasBatchEditsRef.current = true;
                    const itemKey = `${itemId}_${field}`;
                    const matchedParam = batchParams.find((p: any) => p.itemId === itemId && p.name === field);
                    const bounds = resolveParamBounds(field, batchResults[`${itemKey}_range`] || matchedParam?.range);
                    const autoStatus = autoEvaluateStatus(val, bounds.min, bounds.max, bounds);
                    setBatchResults(prev => ({
                        ...prev,
                        [itemKey]: val,
                        [`${itemKey}_status`]: autoStatus,
                    }));
                    handleResultChange(itemId, field, val);
                };

                const handleBatchStatusToggle = (field: string, status: string, itemId?: string) => {
                    if (!itemId) return;
                    hasBatchEditsRef.current = true;
                    const itemKey = `${itemId}_${field}`;
                    setBatchResults(prev => ({
                        ...prev,
                        [`${itemKey}_status`]: status,
                    }));
                    handleStatusToggle(itemId, field, status);
                };

                return (
                    <div
                        className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs z-[100] flex items-center justify-center p-2 sm:p-3 animate-in fade-in duration-200 overflow-y-auto"
                        onClick={() => setIsBatchEditModalOpen(false)}
                    >
                        <div
                            className="bg-white rounded-lg w-[96vw] max-w-[1440px] max-h-[96dvh] shadow-2xl overflow-hidden flex flex-col border border-slate-300 my-auto"
                            onClick={(e) => e.stopPropagation()}
                        >
                            {/* Scrollable Sheet Body (Header removed to maximize vertical data space) */}
                            <div className="overflow-y-auto flex-1 min-h-0 bg-white overscroll-contain">
                                <LabReportSheet
                                    uhid={selectedBatchGroup.patientId && !selectedBatchGroup.patientId.includes('-') ? selectedBatchGroup.patientId : '—'}
                                    patientName={selectedBatchGroup.patientName}
                                    age={firstItem?.patientAge || firstItem?.age || firstItem?.patient?.age || ''}
                                    gender={selectedBatchGroup.source === 'IP' ? (firstItem?.patientGender || firstItem?.gender || 'M') : (firstItem?.patientGender || firstItem?.gender || '')}
                                    refDoctor={selectedBatchGroup.doctorName || selectedBatchGroup.doctors?.join(', ') || firstItem?.doctorName || 'Attending Physician'}
                                    reportNo=""
                                    reportDate={selectedBatchGroup.orderDate || new Date().toLocaleDateString('en-GB')}
                                    department=""
                                    testTitle="CONSOLIDATED INVESTIGATION REPORT"
                                    specimen=""
                                    parameters={batchParams}
                                    isEntryMode={true}
                                    values={batchResults}
                                    onValueChange={handleBatchValueChange}
                                    onStatusToggle={handleBatchStatusToggle}
                                    impression={batchResults['batch_impression'] || ''}
                                    findings={batchResults['batch_findings'] || ''}
                                    onImpressionChange={(val) => {
                                        hasBatchEditsRef.current = true;
                                        setBatchResults(prev => ({ ...prev, batch_impression: val }));
                                    }}
                                    onFindingsChange={(val) => {
                                        hasBatchEditsRef.current = true;
                                        setBatchResults(prev => ({ ...prev, batch_findings: val }));
                                    }}
                                    onPrint={() => handlePrintBatchReport(selectedBatchGroup)}
                                    onClose={() => setIsBatchEditModalOpen(false)}
                                />
                            </div>

                            {/* Sticky Footer */}
                            <div className="px-3.5 py-2 sm:px-5 bg-slate-50 border-t border-slate-200 flex flex-wrap items-center justify-between gap-2.5 flex-shrink-0 z-10 shadow-xs">
                                <div className="flex items-center gap-2 text-xs">
                                    <span className="text-slate-600 font-semibold">
                                        Total Tests: <b className="text-slate-900">{selectedBatchGroup.items.length}</b>
                                    </span>
                                    <span className="text-slate-400">•</span>
                                    <span className="text-emerald-700 font-semibold">
                                        Completed: <b>{completedItemsCount} / {selectedBatchGroup.items.length}</b>
                                    </span>
                                    {autosaveStatus === 'saving' && (
                                        <span className="ml-2 px-2 py-0.5 rounded bg-amber-50 text-amber-700 border border-amber-200 text-[10px] font-bold flex items-center gap-1">
                                            <Loader2 size={10} className="animate-spin" />
                                            Autosaving...
                                        </span>
                                    )}
                                    {autosaveStatus === 'saved' && (
                                        <span className="ml-2 px-2 py-0.5 rounded bg-emerald-50 text-emerald-700 border border-emerald-200 text-[10px] font-bold flex items-center gap-1">
                                            <CheckCircle size={10} />
                                            Autosaved
                                        </span>
                                    )}
                                    {autosaveStatus === 'error' && (
                                        <span className="ml-2 px-2 py-0.5 rounded bg-rose-50 text-rose-700 border border-rose-200 text-[10px] font-bold">
                                            Draft saved locally
                                        </span>
                                    )}
                                </div>

                                <div className="flex items-center gap-2 ml-auto">
                                    <button
                                        type="button"
                                        onClick={() => handlePrintBatchReport(selectedBatchGroup)}
                                        className="px-3.5 py-1.5 bg-white hover:bg-slate-100 text-slate-800 text-xs font-bold rounded border border-slate-300 transition cursor-pointer shadow-2xs flex items-center gap-1.5"
                                    >
                                        <Printer size={13} className="text-slate-600" />
                                        <span>Print Preview</span>
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => setIsBatchEditModalOpen(false)}
                                        className="px-3.5 py-1.5 bg-slate-200 hover:bg-slate-300 text-slate-800 text-xs font-bold rounded transition cursor-pointer shadow-2xs"
                                    >
                                        Cancel
                                    </button>
                                    <button
                                        type="button"
                                        onClick={handleSaveBatchResults}
                                        disabled={savingBatch}
                                        className="px-4 py-1.5 bg-teal-700 hover:bg-teal-800 active:scale-[0.99] text-white text-xs font-bold rounded shadow-2xs transition-all flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed"
                                    >
                                        {savingBatch ? (
                                            <>
                                                <Loader2 size={13} className="animate-spin" />
                                                <span>Saving All {selectedBatchGroup.items.length} Tests...</span>
                                            </>
                                        ) : (
                                            <>
                                                <CheckCircle size={13} />
                                                <span>Complete & Save All Results</span>
                                            </>
                                        )}
                                    </button>
                                </div>
                            </div>
                        </div>
                    </div>
                );
            })()}

            {/* Batch Report View Modal for Completed Multi-test Patient Order */}
            {isBatchViewModalOpen && selectedBatchGroup && (() => {
                const firstItem = selectedBatchGroup.items[0];
                const batchParams = buildBatchParameters(selectedBatchGroup.items, batchResults);

                return (
                    <div
                        className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs z-[100] flex items-center justify-center p-2 sm:p-3 animate-in fade-in duration-200 overflow-y-auto"
                        onClick={() => setIsBatchViewModalOpen(false)}
                    >
                        <div
                            className="bg-white rounded-lg w-[96vw] max-w-[1440px] max-h-[96dvh] shadow-2xl overflow-hidden flex flex-col border border-slate-300 my-auto"
                            onClick={(e) => e.stopPropagation()}
                        >
                            {/* Sheet Body (View Mode - Header removed to maximize vertical data space) */}
                            <div className="overflow-y-auto flex-1 min-h-0 bg-white overscroll-contain">
                                <LabReportSheet
                                    uhid={selectedBatchGroup.patientId && !selectedBatchGroup.patientId.includes('-') ? selectedBatchGroup.patientId : '—'}
                                    patientName={selectedBatchGroup.patientName}
                                    age={firstItem?.patientAge || firstItem?.age || firstItem?.patient?.age || ''}
                                    gender={selectedBatchGroup.source === 'IP' ? (firstItem?.patientGender || firstItem?.gender || 'M') : (firstItem?.patientGender || firstItem?.gender || '')}
                                    refDoctor={selectedBatchGroup.doctorName || selectedBatchGroup.doctors?.join(', ') || firstItem?.doctorName || 'Attending Physician'}
                                    reportNo=""
                                    reportDate={selectedBatchGroup.orderDate || new Date().toLocaleDateString('en-GB')}
                                    department=""
                                    testTitle="CONSOLIDATED INVESTIGATION REPORT"
                                    specimen=""
                                    parameters={batchParams}
                                    isEntryMode={false}
                                    compactSheet={true}
                                    values={batchResults}
                                    impression={batchResults['batch_impression'] || ''}
                                    findings={batchResults['batch_findings'] || ''}
                                    onPrint={() => handlePrintBatchReport(selectedBatchGroup)}
                                    onClose={() => setIsBatchViewModalOpen(false)}
                                />
                            </div>

                            {/* Footer */}
                            <div className="px-3.5 py-2.5 sm:px-5 bg-slate-50 border-t border-slate-200 flex items-center justify-between gap-2.5 flex-shrink-0 z-10 shadow-xs">
                                <span className="text-xs text-slate-600 font-semibold">
                                    Ready to print or review official laboratory report sheet.
                                </span>

                                <div className="flex items-center gap-2">
                                    <button
                                        type="button"
                                        onClick={() => {
                                            setIsBatchViewModalOpen(false);
                                            handleOpenBatchResultEntry(selectedBatchGroup);
                                        }}
                                        className="px-3.5 py-1.5 bg-teal-50 hover:bg-teal-700 text-teal-800 hover:text-white rounded text-xs font-bold border border-teal-200 transition shadow-2xs flex items-center gap-1.5 cursor-pointer"
                                    >
                                        <Edit2 size={12} />
                                        <span>Edit Results</span>
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => handlePrintBatchReport(selectedBatchGroup)}
                                        className="px-4 py-1.5 bg-teal-700 hover:bg-teal-800 text-white text-xs font-bold rounded shadow-2xs transition flex items-center gap-1.5 cursor-pointer"
                                    >
                                        <Printer size={13} />
                                        <span>Print A4 Report</span>
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => setIsBatchViewModalOpen(false)}
                                        className="px-3.5 py-1.5 bg-slate-200 hover:bg-slate-300 text-slate-800 text-xs font-bold rounded transition cursor-pointer shadow-2xs"
                                    >
                                        Close
                                    </button>
                                </div>
                            </div>
                        </div>
                    </div>
                );
            })()}

            {/* Zoomed Scan / Full Image Lightbox Modal with Zoom In/Out & Rotate */}
            {zoomedScan && (
                <div
                    className="fixed inset-0 bg-slate-950/85 backdrop-blur-xs z-[110] flex items-center justify-center p-3 sm:p-5 pt-[max(1rem,env(safe-area-inset-top))] pb-[max(1rem,env(safe-area-inset-bottom))] pl-[max(0.75rem,env(safe-area-inset-left))] pr-[max(0.75rem,env(safe-area-inset-right))] animate-in fade-in duration-200"
                    onClick={handleCloseZoom}
                >
                    <div
                        className="bg-white rounded-none w-full max-w-5xl max-h-[calc(100dvh-2.5rem)] sm:max-h-[calc(100dvh-3.5rem)] shadow-2xl flex flex-col border border-slate-400 overflow-hidden my-auto"
                        onClick={(e) => e.stopPropagation()}
                    >
                        {/* Header with Zoom In / Out Controls */}
                        <div className="px-4 py-2 bg-slate-100 border-b border-slate-300 flex flex-wrap justify-between items-center gap-2 flex-shrink-0">
                            <div className="flex items-center gap-2">
                                <Paperclip size={14} className="text-blue-600" />
                                <span className="text-xs font-bold text-slate-800 uppercase tracking-wider">
                                    Attached Diagnostic Scan / Lab Report
                                </span>
                            </div>

                            <div className="flex items-center gap-1.5">
                                {/* Zoom Toolbar */}
                                <div className="flex items-center bg-white border border-slate-300 shadow-2xs divide-x divide-slate-300">
                                    <button
                                        type="button"
                                        onClick={() => setZoomLevel(prev => Math.max(Number((prev - 0.25).toFixed(2)), 0.5))}
                                        className="w-7 h-7 flex items-center justify-center text-slate-700 hover:bg-slate-100 hover:text-blue-700 transition cursor-pointer"
                                        title="Zoom Out (-)"
                                    >
                                        <ZoomOut size={13} />
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => { setZoomLevel(1); setRotation(0); }}
                                        className="px-2 h-7 text-[11px] font-bold text-slate-700 hover:bg-slate-100 hover:text-blue-700 transition cursor-pointer"
                                        title="Reset Zoom (100%)"
                                    >
                                        {Math.round(zoomLevel * 100)}%
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => setZoomLevel(prev => Math.min(Number((prev + 0.25).toFixed(2)), 4))}
                                        className="w-7 h-7 flex items-center justify-center text-slate-700 hover:bg-slate-100 hover:text-blue-700 transition cursor-pointer"
                                        title="Zoom In (+)"
                                    >
                                        <ZoomIn size={13} />
                                    </button>
                                </div>

                                {/* Rotate */}
                                <button
                                    type="button"
                                    onClick={() => setRotation(prev => (prev + 90) % 360)}
                                    className="w-7 h-7 bg-white hover:bg-slate-100 text-slate-700 border border-slate-300 shadow-2xs flex items-center justify-center transition cursor-pointer"
                                    title="Rotate 90°"
                                >
                                    <RotateCw size={13} />
                                </button>

                                {/* Download */}
                                <a
                                    href={zoomedScan}
                                    download="diagnostic-scan.jpg"
                                    target="_blank"
                                    rel="noreferrer"
                                    className="px-2.5 h-7 bg-white hover:bg-slate-200 text-slate-700 rounded-none text-xs font-bold border border-slate-300 shadow-2xs flex items-center gap-1 transition cursor-pointer"
                                    title="Open / Download Full Image"
                                >
                                    <Download size={13} />
                                    <span>Download</span>
                                </a>

                                {/* Close */}
                                <button
                                    type="button"
                                    onClick={handleCloseZoom}
                                    className="w-7 h-7 rounded-none bg-slate-200 hover:bg-rose-600 hover:text-white text-slate-700 transition flex items-center justify-center border border-slate-300 shadow-2xs cursor-pointer ml-1"
                                    title="Close Preview (ESC)"
                                >
                                    <X size={15} />
                                </button>
                            </div>
                        </div>

                        {/* Image Canvas Container with Smooth Pan & Zoom */}
                        <div
                            className="flex-1 overflow-auto p-4 flex items-center justify-center bg-slate-100 min-h-[350px] max-h-[82vh]"
                            onWheel={(e) => {
                                if (e.ctrlKey || e.metaKey) {
                                    e.preventDefault();
                                    if (e.deltaY < 0) {
                                        setZoomLevel(prev => Math.min(Number((prev + 0.15).toFixed(2)), 4));
                                    } else {
                                        setZoomLevel(prev => Math.max(Number((prev - 0.15).toFixed(2)), 0.5));
                                    }
                                }
                            }}
                        >
                            <div
                                className="inline-flex items-center justify-center transition-transform duration-150 ease-out m-auto"
                                style={{
                                    transform: `scale(${zoomLevel}) rotate(${rotation}deg)`,
                                    transformOrigin: 'center center',
                                }}
                            >
                                <img
                                    src={zoomedScan}
                                    alt="Diagnostic scan preview"
                                    className="max-w-[80vw] max-h-[76vh] object-contain shadow-md border border-slate-300 bg-white select-none"
                                />
                            </div>
                        </div>

                        {/* Footer hint */}
                        <div className="px-4 py-1.5 bg-slate-100 border-t border-slate-300 flex justify-between items-center text-[11px] text-slate-600 flex-shrink-0">
                            <span>Use <b>Zoom In (+)</b> and <b>Zoom Out (-)</b> to examine details, or <b>Ctrl + Mouse Scroll</b> to zoom smoothly.</span>
                            <span className="font-semibold">{Math.round(zoomLevel * 100)}% • {rotation}°</span>
                        </div>
                    </div>
                </div>
            )}

            {/* Patient 360 QuickView Drawer */}
            <PatientQuickView
                patientId={quickViewPatientId}
                isOpen={!!quickViewPatientId}
                onClose={() => setQuickViewPatientId(null)}
            />

            {/* In-App Lab Report Print Preview Modal (No extra Electron window) */}
            {labPrintOptions && (
                <div className="fixed inset-0 z-[10050] flex items-center justify-center bg-slate-900/70 p-3 sm:p-5">
                    <div className="w-full max-w-5xl h-[92vh] bg-white rounded-xl shadow-2xl border border-slate-200 flex flex-col overflow-hidden">
                        <div className="px-4 py-2.5 bg-slate-900 text-white flex flex-wrap items-center justify-between gap-2 shrink-0">
                            <div className="flex items-center gap-2 text-xs font-bold">
                                <Printer size={15} className="text-teal-400" />
                                <span>V.G.R Diagnostics Lab Report Preview</span>
                            </div>
                            <div className="flex items-center gap-2">
                                <button
                                    type="button"
                                    onClick={() => setLabPrintPaperSize('A5')}
                                    className={`px-2.5 py-1 rounded text-xs font-bold border cursor-pointer ${
                                        labPrintPaperSize === 'A5' || (labPrintPaperSize === 'AUTO' && (labPrintOptions.parameters?.length || 0) <= 5 && !labPrintOptions.impression && !labPrintOptions.findings)
                                            ? 'bg-teal-700 border-teal-400 text-white'
                                            : 'bg-slate-800 border-slate-600 text-slate-200 hover:bg-slate-700'
                                    }`}
                                >
                                    A5 Small Test
                                </button>
                                <button
                                    type="button"
                                    onClick={() => setLabPrintPaperSize('A4')}
                                    className={`px-2.5 py-1 rounded text-xs font-bold border cursor-pointer ${
                                        labPrintPaperSize === 'A4' || (labPrintPaperSize === 'AUTO' && ((labPrintOptions.parameters?.length || 0) > 5 || !!labPrintOptions.impression || !!labPrintOptions.findings))
                                            ? 'bg-teal-700 border-teal-400 text-white'
                                            : 'bg-slate-800 border-slate-600 text-slate-200 hover:bg-slate-700'
                                    }`}
                                >
                                    A4 Large Test
                                </button>
                                <button
                                    type="button"
                                    onClick={() => {
                                        if (labPrintIframeRef.current?.contentWindow) {
                                            labPrintIframeRef.current.contentWindow.focus();
                                            labPrintIframeRef.current.contentWindow.print();
                                        } else {
                                            printHtmlInCurrentWindow(labPrintHtml);
                                        }
                                    }}
                                    className="px-3.5 py-1 bg-teal-600 hover:bg-teal-500 text-white rounded text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                                >
                                    <Printer size={13} />
                                    <span>Print Report</span>
                                </button>
                                <button
                                    type="button"
                                    onClick={() => setLabPrintOptions(null)}
                                    className="px-2.5 py-1 bg-slate-700 hover:bg-slate-600 text-white rounded text-xs font-semibold cursor-pointer"
                                >
                                    Close
                                </button>
                            </div>
                        </div>
                        <div className="flex-1 bg-slate-200 overflow-hidden">
                            <iframe
                                ref={labPrintIframeRef}
                                srcDoc={labPrintHtml}
                                title="V.G.R Diagnostics Lab Report Preview"
                                className="w-full h-full border-0"
                            />
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}

export default function DiagnosticsDashboard() {
    return (
        <Suspense fallback={
            <div className="min-h-screen bg-slate-50 flex items-center justify-center">
                <div className="animate-spin rounded-full h-12 w-12 border-4 border-slate-200 border-t-blue-600"></div>
            </div>
        }>
            <DiagnosticsDashboardContent />
        </Suspense>
    );
}
