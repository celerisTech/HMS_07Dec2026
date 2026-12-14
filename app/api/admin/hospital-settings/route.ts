import { withAuth } from '@/lib/api-auth';
import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { DEFAULT_OP_CASESHEET_CONFIG } from '@/lib/config/op-casesheet-config';
import { DEFAULT_WARD_TYPES } from '@/lib/config/ward-types';
import { invalidateBillingVoucherPolicyCache } from '@/lib/services/billing-ledger.service';
import { invalidateHospitalTimeConfigCache } from '@/lib/services/hospital-time.service';
import { serverCache } from '@/lib/services/server-cache.service';

export const dynamic = 'force-dynamic';
export const revalidate = 0;

let isTableEnsured = false;

// Ensure hospital_settings table exists only once per process lifecycle
async function ensureTable() {
    if (isTableEnsured) return;
    try {
        await prisma.$executeRawUnsafe(`
            CREATE TABLE IF NOT EXISTS hospital_settings (
                settingKey VARCHAR(100) PRIMARY KEY,
                settingValue LONGTEXT NOT NULL,
                updatedAt DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
            )
        `);
        isTableEnsured = true;
    } catch (e) {
        console.warn('Could not ensure hospital_settings table (will use fallback defaults):', e);
    }
}

const DEFAULT_REGISTRATION_FEE = {
    isEnabled: true,
    amount: 200,
    validityDays: 30,
    autoApply: true,
    title: 'Hospital OP Registration Fee',
    notes: 'Standard new patient registration fee'
};

const DEFAULT_PHARMACY_PAYMENT_MODE = {
    collectionPoint: 'CASHIER', // 'CASHIER' | 'PHARMACY'
    description: 'Collect tablet payment at Cashier counter'
};

const DEFAULT_TIME_SETTINGS = {
    timezone: 'Asia/Kolkata',
    timeFormat: '24H', // '24H' (14:46) | '12H' (02:46 PM)
    dateFormat: 'DD/MM/YYYY',
    description: 'Indian Standard Time (IST UTC+05:30) with 24-Hour NABH Clinical Time'
};

const DEFAULT_OP_WORKFLOW_MODE = {
    mode: 'INTEGRATED', // 'INTEGRATED' | 'RECEPTIONIST_NURSE'
    description: 'OP Workflow Policy: Integrated Registration vs Split Receptionist + Nurse Triage'
};

const DEFAULT_BILLING_VOUCHER_POLICY = {
    enabled: true,
    description: 'Automatically post Receipt & Payment Vouchers to Billing Ledger for hospital transactions'
};

async function _hms_GET(request: NextRequest) {
    const forceFresh = request.nextUrl.searchParams.get('fresh') === 'true';
    try {
        const resultData = await serverCache.getOrSet(
            'settings:hospital:all',
            async () => {
                await ensureTable();
                const rows: any[] = await prisma.$queryRawUnsafe(
                    'SELECT settingKey, settingValue FROM hospital_settings'
                );
                const settingsMap: Record<string, any> = {};
                if (Array.isArray(rows)) {
                    rows.forEach((r: any) => {
                        try {
                            settingsMap[r.settingKey] = JSON.parse(r.settingValue);
                        } catch {
                            settingsMap[r.settingKey] = r.settingValue;
                        }
                    });
                }

                const registrationFee = settingsMap.registration_fee || DEFAULT_REGISTRATION_FEE;
                const pharmacyPaymentMode = settingsMap.pharmacy_payment_mode || DEFAULT_PHARMACY_PAYMENT_MODE;
                const timeSettings = settingsMap.time_settings || DEFAULT_TIME_SETTINGS;
                const opCasesheetConfig = settingsMap.op_casesheet_config || DEFAULT_OP_CASESHEET_CONFIG;
                const opWorkflowMode = settingsMap.op_workflow_mode || DEFAULT_OP_WORKFLOW_MODE;
                const billingVoucherPolicy = settingsMap.billing_voucher_policy || DEFAULT_BILLING_VOUCHER_POLICY;

                return {
                    ...settingsMap,
                    registration_fee: registrationFee,
                    pharmacy_payment_mode: pharmacyPaymentMode,
                    time_settings: timeSettings,
                    op_casesheet_config: opCasesheetConfig,
                    op_workflow_mode: opWorkflowMode,
                    billing_voucher_policy: billingVoucherPolicy,
                    ward_types: settingsMap.ward_types || DEFAULT_WARD_TYPES
                };
            },
            { freshTtlMs: 60_000, staleTtlMs: 300_000, forceFresh }
        );

        return NextResponse.json({
            success: true,
            data: resultData
        });
    } catch (error: any) {
        console.warn('Database unreachable or connection pool busy for hospital settings; using fallback defaults.');
        
        // Return 200 with fallback defaults so frontend never crashes or hangs for 20s
        return NextResponse.json({
            success: true,
            data: {
                registration_fee: DEFAULT_REGISTRATION_FEE,
                pharmacy_payment_mode: DEFAULT_PHARMACY_PAYMENT_MODE,
                time_settings: DEFAULT_TIME_SETTINGS,
                op_casesheet_config: DEFAULT_OP_CASESHEET_CONFIG,
                op_workflow_mode: DEFAULT_OP_WORKFLOW_MODE,
                billing_voucher_policy: DEFAULT_BILLING_VOUCHER_POLICY
            },
            fallback: true
        });
    }
}

async function _hms_POST(request: NextRequest) {
    try {
        await ensureTable();
        const body = await request.json();
        let key = body.key;
        let value = body.value;

        // Fallback for direct object keys like { op_casesheet_config: ... }
        if (!key && body.op_casesheet_config !== undefined) {
            key = 'op_casesheet_config';
            value = body.op_casesheet_config;
        }

        if (!key) {
            return NextResponse.json({ success: false, error: 'Setting key is required' }, { status: 400 });
        }

        const serialized = typeof value === 'object' ? JSON.stringify(value) : String(value);

        await prisma.$executeRawUnsafe(`
            INSERT INTO hospital_settings (settingKey, settingValue, updatedAt)
            VALUES (?, ?, CURRENT_TIMESTAMP)
            ON DUPLICATE KEY UPDATE settingValue = VALUES(settingValue), updatedAt = CURRENT_TIMESTAMP
        `, key, serialized);

        // Invalidate cache on write across L1 & Redis
        serverCache.invalidatePrefix('settings:');
        serverCache.invalidatePrefix('master:');
        if (key === 'billing_voucher_policy') {
            invalidateBillingVoucherPolicyCache();
        }
        if (key === 'time_settings') {
            invalidateHospitalTimeConfigCache();
        }

        // Also sync pharmacy setting to billing_settings for all billing businesses
        if (key === 'pharmacy_payment_mode') {
            try {
                await prisma.$executeRawUnsafe(`
                    INSERT INTO billing_settings (business_id, setting_key, setting_value, updated_at)
                    SELECT id, 'pharmacy_payment_mode', ?, CURRENT_TIMESTAMP FROM billing_companies
                    ON DUPLICATE KEY UPDATE setting_value = VALUES(setting_value), updated_at = CURRENT_TIMESTAMP
                `, serialized);
            } catch (syncErr) {
                console.warn('Could not sync pharmacy_payment_mode to billing_companies:', syncErr);
            }
        }

        return NextResponse.json({
            success: true,
            message: `Setting '${key}' updated successfully`
        });
    } catch (error: any) {
        console.error('Error saving hospital setting:', error);
        return NextResponse.json(
            { success: false, error: error?.message || 'Failed to save hospital setting' },
            { status: 500 }
        );
    }
}

// Role-based authorization wrappers [C1, C2]
export const GET = withAuth(_hms_GET, '*');
export const POST = withAuth(_hms_POST, ['ADMIN']);
