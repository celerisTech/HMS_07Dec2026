import { prisma } from '@/lib/prisma';
import { serverCache } from '@/lib/services/server-cache.service';

export interface BillingLedgerSyncInput {
    patientId: string;
    firstName: string;
    lastName: string;
    title?: string | null;
    phone?: string | null;
    email?: string | null;
    address?: string | null;
    city?: string | null;
    state?: string | null;
    pincode?: string | null;
    emergencyContactName?: string | null;
}

/**
 * Creates or updates a ledger in Billing's `billing_ledgers` table for an HMS patient.
 * Both systems reside in the same MySQL database (`sreevathsan_billing_saraswathi_hospital`).
 * The business_id for Saraswathi Hospital in Celeris Billing is 239.
 */
export async function syncPatientToBillingLedger(patient: BillingLedgerSyncInput) {
    try {
        // Ensure ledger name is always the clean patient full name without [IP] / [OP] / bed tags
        const fullName = `${patient.firstName} ${patient.lastName}`.replace(/\s*\[.*?\]/g, '').replace(/\s+/g, ' ').trim();
        const phone = patient.phone?.trim() || '';
        const email = patient.email?.trim() || null;
        const address = patient.address?.trim() || '';
        const city = patient.city?.trim() || null;
        const state = patient.state?.trim() || 'Tamil Nadu';
        const pincode = patient.pincode?.trim() || null;
        const contactPerson = patient.emergencyContactName?.trim() || fullName;

        // Fetch cached company business_id (239 for Saraswathi Hospital)
        let businessId = 239;
        try {
            businessId = await serverCache.getOrSet('billing:default_business_id', async () => {
                const bizRow: any[] = await prisma.$queryRawUnsafe(
                    `SELECT business_id FROM billing_companies WHERE is_default = 1 OR is_active = 1 ORDER BY id ASC LIMIT 1`
                );
                return (bizRow && bizRow.length > 0 && bizRow[0].business_id) ? Number(bizRow[0].business_id) : 239;
            }, { freshTtlMs: 300_000, staleTtlMs: 900_000 });
        } catch (_) {}

        // Check if ledger already exists for this patientId (ledger_code)
        const existing: any[] = await prisma.$queryRawUnsafe(
            `SELECT id FROM billing_ledgers WHERE ledger_code = ? LIMIT 1`,
            patient.patientId
        );

        if (existing && existing.length > 0) {
            const ledgerId = existing[0].id;
            await prisma.$executeRawUnsafe(
                `UPDATE billing_ledgers SET
                    ledger_name = ?,
                    ledger_group = 'Sundry Debtors',
                    ledger_type = 'Customer',
                    ledger_types = 'Customer',
                    phone_number = ?,
                    mobile = ?,
                    email = ?,
                    billing_address = ?,
                    shipping_address = ?,
                    city = ?,
                    state = ?,
                    pincode = ?,
                    shipping_city = ?,
                    shipping_state = ?,
                    shipping_pincode = ?,
                    contact_person_name = ?,
                    business_id = ?,
                    notes = ?,
                    is_active = 1,
                    updated_at = NOW()
                WHERE id = ?`,
                fullName,
                phone,
                phone,
                email,
                address,
                address,
                city,
                state,
                pincode,
                city,
                state,
                pincode,
                contactPerson,
                businessId,
                `Hospital Patient - ${patient.patientId}`,
                ledgerId
            );
            return { success: true, action: 'updated', ledgerId };
        } else {
            await prisma.$executeRawUnsafe(
                `INSERT INTO billing_ledgers (
                    ledger_name,
                    ledger_code,
                    ledger_group,
                    ledger_type,
                    ledger_types,
                    balance_type,
                    opening_balance,
                    current_balance,
                    contact_person_name,
                    phone_number,
                    mobile,
                    email,
                    billing_address,
                    shipping_address,
                    city,
                    state,
                    pincode,
                    shipping_city,
                    shipping_state,
                    shipping_pincode,
                    gst_registration_type,
                    default_gst_percentage,
                    credit_limit_amount,
                    credit_days,
                    is_active,
                    is_default,
                    default_payment_mode,
                    business_id,
                    notes
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
                fullName,
                patient.patientId,
                'Sundry Debtors',
                'Customer',
                'Customer',
                'Dr',
                0.00,
                0.00,
                contactPerson,
                phone,
                phone,
                email,
                address,
                address,
                city,
                state,
                pincode,
                city,
                state,
                pincode,
                'Unregistered',
                0.00,
                0.00,
                0,
                1,
                0,
                'Cash',
                businessId,
                `Hospital Patient - ${patient.patientId}`
            );
            return { success: true, action: 'created' };
        }
    } catch (error: any) {
        console.error(`[Billing Ledger Sync] Error syncing patient ${patient.patientId}:`, error);
        // Do not crash core patient flow if billing ledger table has a non-fatal error
        return { success: false, error: error?.message };
    }
}

export interface PaymentLedger {
    id: number;
    ledger_name: string;
    ledger_code: string | null;
    ledger_group: string | null;
    ledger_type: string;
    current_balance: string | number;
    is_default?: boolean;
}

/**
 * Retrieves all Cash and Bank ledgers available in Billing for Saraswathi Hospital (business_id: 239)
 */
export async function getPaymentLedgers(): Promise<PaymentLedger[]> {
    try {
        const businessId = 239;
        const rows: any[] = await prisma.$queryRawUnsafe(`
            SELECT id, ledger_name, ledger_code, ledger_group, ledger_type, ledger_types, current_balance, is_default
            FROM billing_ledgers
            WHERE business_id = ?
              AND (ledger_type IN ('Cash', 'Bank') OR ledger_types IN ('Cash', 'Bank') OR ledger_group LIKE '%Cash%' OR ledger_group LIKE '%Bank%')
              AND is_active = 1
            ORDER BY 
              is_default DESC,
              CASE WHEN ledger_type = 'Cash' OR ledger_types = 'Cash' THEN 1 ELSE 2 END,
              ledger_name ASC
        `, businessId);

        return rows.map(r => ({
            id: Number(r.id),
            ledger_name: r.ledger_name,
            ledger_code: r.ledger_code,
            ledger_group: r.ledger_group,
            ledger_type: r.ledger_type || r.ledger_types || 'Cash',
            current_balance: r.current_balance ? Number(r.current_balance) : 0,
            is_default: Boolean(r.is_default)
        }));
    } catch (error) {
        console.error('[Billing Ledger] Error fetching payment ledgers:', error);
        return [];
    }
}

export interface CreateReceiptVoucherInput {
    patientId?: string;
    patientName?: string | null;
    amount: number | any;
    paymentMode: 'CASH' | 'UPI' | string;
    ledgerId?: number;
    referenceNumber?: string;
    narration?: string;
}

let voucherPolicyCache: { enabled: boolean; ts: number } | null = null;
const VOUCHER_POLICY_TTL_MS = 30000;

export function invalidateBillingVoucherPolicyCache() {
    voucherPolicyCache = null;
}

export async function isBillingVoucherPostingEnabled(): Promise<boolean> {
    const now = Date.now();
    if (voucherPolicyCache && (now - voucherPolicyCache.ts < VOUCHER_POLICY_TTL_MS)) {
        return voucherPolicyCache.enabled;
    }
    try {
        const rows: any[] = await prisma.$queryRawUnsafe(
            `SELECT settingValue FROM hospital_settings WHERE settingKey = 'billing_voucher_policy' LIMIT 1`
        );
        if (rows && rows.length > 0 && rows[0].settingValue) {
            const parsed = typeof rows[0].settingValue === 'string'
                ? JSON.parse(rows[0].settingValue)
                : rows[0].settingValue;
            if (typeof parsed?.enabled === 'boolean') {
                voucherPolicyCache = { enabled: parsed.enabled, ts: now };
                return parsed.enabled;
            }
        }
    } catch {
        // Fallback to true if setting is not yet configured
    }
    voucherPolicyCache = { enabled: true, ts: now };
    return true;
}

/**
 * Creates a Receipt Voucher in billing_vouchers and billing_voucher_entries for Saraswathi Hospital.
 * It will immediately show up under "RECEIPT" in Celeris Billing's Voucher Repository!
 */
export async function createBillingReceiptVoucher(input: CreateReceiptVoucherInput) {
    try {
        const voucherEnabled = await isBillingVoucherPostingEnabled();
        if (!voucherEnabled) {
            console.log('[Billing Ledger] Voucher posting disabled by Hospital Settings. Skipping receipt voucher.');
            return null;
        }
        const businessId = 239;
        const now = new Date();
        const currentMonth = now.getMonth() + 1;
        const currentYear = now.getFullYear();
        const finYearStart = currentMonth >= 4 ? currentYear : currentYear - 1;
        const finYearEnd = (finYearStart + 1) % 100;
        const financialYear = `${finYearStart}-${finYearEnd}`;

        // 1. Determine next voucher number
        const lastVoucher: any[] = await prisma.$queryRawUnsafe(`
            SELECT voucher_number 
            FROM billing_vouchers 
            WHERE voucher_type = 'Receipt' AND financial_year = ? AND business_id = ?
            ORDER BY id DESC LIMIT 1
        `, financialYear, businessId);

        let nextSeq = 1;
        if (lastVoucher && lastVoucher.length > 0 && lastVoucher[0].voucher_number) {
            const parts = String(lastVoucher[0].voucher_number).split('-');
            const lastNum = parseInt(parts[parts.length - 1], 10);
            if (!isNaN(lastNum)) {
                nextSeq = lastNum + 1;
            }
        }
        const voucherNumber = `RV-${finYearStart}-${String(nextSeq).padStart(4, '0')}`;

        // 2. Determine Cash or Bank Ledger
        let cashOrBankLedgerId = input.ledgerId;
        if (!cashOrBankLedgerId) {
            // Find default Cash or Bank ledger based on payment mode
            const targetType = input.paymentMode?.toUpperCase() === 'CASH' ? 'Cash' : 'Bank';
            const defaultLedger: any[] = await prisma.$queryRawUnsafe(`
                SELECT id FROM billing_ledgers 
                WHERE business_id = ? AND (ledger_type = ? OR ledger_types = ?) AND is_active = 1
                LIMIT 1
            `, businessId, targetType, targetType);

            if (defaultLedger && defaultLedger.length > 0) {
                cashOrBankLedgerId = defaultLedger[0].id;
            } else {
                // Fallback: any Cash ledger
                const fallback: any[] = await prisma.$queryRawUnsafe(`
                    SELECT id FROM billing_ledgers 
                    WHERE business_id = ? AND (ledger_type IN ('Cash', 'Bank') OR ledger_types IN ('Cash', 'Bank'))
                    LIMIT 1
                `, businessId);
                cashOrBankLedgerId = fallback && fallback.length > 0 ? fallback[0].id : 19;
            }
        }

        // 3. Determine Patient Customer Ledger
        let customerLedgerId: number | null = null;
        let patCode = input.patientId && /^PAT\d+/i.test(input.patientId) ? input.patientId.toUpperCase() : null;
        if (!patCode && input.narration) {
            const patMatch = input.narration.match(/PAT\d+/i);
            if (patMatch) patCode = patMatch[0].toUpperCase();
        }

        if (patCode) {
            const custRow: any[] = await prisma.$queryRawUnsafe(`
                SELECT id FROM billing_ledgers 
                WHERE (business_id = ? OR business_id = 1 OR business_id IS NULL) AND ledger_code = ?
                LIMIT 1
            `, businessId, patCode);
            if (custRow && custRow.length > 0) {
                customerLedgerId = custRow[0].id;
            }
        }

        if (!customerLedgerId && input.patientId) {
            const custRow: any[] = await prisma.$queryRawUnsafe(`
                SELECT id FROM billing_ledgers 
                WHERE (business_id = ? OR business_id = 1 OR business_id IS NULL) AND ledger_code = ?
                LIMIT 1
            `, businessId, input.patientId);
            if (custRow && custRow.length > 0) {
                customerLedgerId = custRow[0].id;
            }
        }

        if (!customerLedgerId && input.patientName) {
            const cleanPatientName = input.patientName.replace(/\s*\[.*?\]/g, '').replace(/^Mr\s+|^Mrs\s+|^Ms\s+/i, '').replace(/\s+/g, ' ').trim();
            const custRow: any[] = await prisma.$queryRawUnsafe(`
                SELECT id FROM billing_ledgers 
                WHERE (business_id = ? OR business_id = 1 OR business_id IS NULL) AND (ledger_name = ? OR ledger_name LIKE ?)
                LIMIT 1
            `, businessId, cleanPatientName, `%${cleanPatientName}%`);
            if (custRow && custRow.length > 0) {
                customerLedgerId = custRow[0].id;
            }
        }

        // If patient ledger still does not exist, auto-create one for this patient
        if (!customerLedgerId && (input.patientName || patCode)) {
            const cleanName = (input.patientName || 'Patient').replace(/\s*\[.*?\]/g, '').replace(/^Mr\s+|^Mrs\s+|^Ms\s+/i, '').replace(/\s+/g, ' ').trim();
            const assignedCode = patCode || `PAT-${Date.now().toString().slice(-6)}`;
            try {
                await prisma.$executeRawUnsafe(`
                    INSERT INTO billing_ledgers (
                        ledger_name, ledger_code, ledger_group, ledger_type, ledger_types,
                        balance_type, opening_balance, current_balance, is_active, is_default,
                        default_payment_mode, business_id, notes
                    ) VALUES (?, ?, 'Sundry Debtors', 'Customer', 'Customer', 'Dr', 0.00, 0.00, 1, 0, 'Cash', ?, ?)
                `, cleanName, assignedCode, businessId, `Hospital Patient - ${assignedCode}`);

                const newRow: any[] = await prisma.$queryRawUnsafe(
                    `SELECT id FROM billing_ledgers WHERE ledger_code = ? AND business_id = ? LIMIT 1`,
                    assignedCode, businessId
                );
                if (newRow && newRow.length > 0) {
                    customerLedgerId = newRow[0].id;
                }
            } catch (createErr) {
                console.error('[Billing Voucher] Error auto-creating patient ledger:', createErr);
            }
        }

        const narration = input.narration || `Fee receipt for ${input.patientName || 'Patient'} (${input.paymentMode})`;
        const refNo = input.referenceNumber || `INV-${now.getTime().toString().slice(-6)}`;
        const amount = Number(input.amount);

        // 4. Insert into billing_vouchers
        await prisma.$executeRawUnsafe(`
            INSERT INTO billing_vouchers (
                voucher_number,
                voucher_type,
                voucher_date,
                reference_number,
                narration,
                total_amount,
                financial_year,
                status,
                is_posted,
                posted_at,
                business_id,
                branch_id,
                is_reconciled,
                created_at,
                updated_at
            ) VALUES (?, 'Receipt', CURRENT_DATE(), ?, ?, ?, ?, 'Posted', 1, NOW(), ?, 1, 0, NOW(), NOW())
        `, voucherNumber, refNo, narration, amount, financialYear, businessId);

        const vRow: any[] = await prisma.$queryRawUnsafe(
            `SELECT id FROM billing_vouchers WHERE voucher_number = ? LIMIT 1`,
            voucherNumber
        );
        const voucherId = vRow && vRow.length > 0 ? vRow[0].id : null;

        if (voucherId) {
            // Entry 1: Debit to Cash / Bank ledger
            await prisma.$executeRawUnsafe(`
                INSERT INTO billing_voucher_entries (
                    voucher_id, ledger_id, entry_type, amount, narration, financial_year, business_id, created_at
                ) VALUES (?, ?, 'Debit', ?, ?, ?, ?, NOW())
            `, voucherId, cashOrBankLedgerId, amount, `Payment received via ${input.paymentMode}`, financialYear, businessId);

            // Entry 2: Credit to Patient Customer ledger (if found)
            if (customerLedgerId) {
                await prisma.$executeRawUnsafe(`
                    INSERT INTO billing_voucher_entries (
                        voucher_id, ledger_id, entry_type, amount, narration, financial_year, business_id, created_at
                    ) VALUES (?, ?, 'Credit', ?, ?, ?, ?, NOW())
                `, voucherId, customerLedgerId, amount, narration, financialYear, businessId);
            }

            // Update current balance in Cash/Bank ledger
            await prisma.$executeRawUnsafe(`
                UPDATE billing_ledgers 
                SET current_balance = current_balance + ?, updated_at = NOW() 
                WHERE id = ?
            `, amount, cashOrBankLedgerId);

            console.log(`[Billing Voucher] Created Receipt Voucher ${voucherNumber} (ID: ${voucherId}) for ${input.patientName}`);
            return { success: true, voucherNumber, voucherId };
        }

        return { success: false, error: 'Could not obtain voucher id' };
    } catch (error: any) {
        console.error('[Billing Voucher] Error creating receipt voucher:', error);
        return { success: false, error: error?.message };
    }
}



export interface SupplierSyncInput {
    id: string;
    name: string;
    entityType?: string | null;
    parentOrganization?: string | null;
    accountingGroup?: string | null;
    accountCode?: string | null;
    billingAddress?: string | null;
    billingCity?: string | null;
    billingPincode?: string | null;
    billingState?: string | null;
    shippingAddress?: string | null;
    shippingCity?: string | null;
    shippingPincode?: string | null;
    shippingState?: string | null;
    contactPerson?: string | null;
    phone?: string | null;
    email?: string | null;
    gstinNumber?: string | null;
    panNumber?: string | null;
    registrationType?: string | null;
    taxPercentage?: number | null;
    openingBalance?: number | any;
    balanceType?: string | null;
    creditLimit?: number | any;
    creditDays?: number | null;
    enableOverdueWarning?: boolean;
    bankName?: string | null;
    accountNumber?: string | null;
    ifscCode?: string | null;
    branchName?: string | null;
    defaultPaymentMode?: string | null;
    notes?: string | null;
    isActive?: boolean;
}

/**
 * Creates or updates a Supplier / Vendor ledger in Billing's `billing_ledgers` table.
 * Places the vendor under 'Sundry Creditors' with ledger_type = 'Vendor'.
 */
export async function syncSupplierToBillingLedger(supplier: SupplierSyncInput) {
    try {
        const businessId = 239;
        const name = (supplier.name || '').trim();
        if (!name) return { success: false, error: 'Supplier name is required' };

        const phone = supplier.phone?.trim() || '';
        const email = supplier.email?.trim() || null;
        const contactPerson = supplier.contactPerson?.trim() || name;
        const billingAddress = supplier.billingAddress?.trim() || '';
        const shippingAddress = supplier.shippingAddress?.trim() || billingAddress;
        const city = supplier.billingCity?.trim() || null;
        const state = supplier.billingState?.trim() || 'Tamil Nadu';
        const pincode = supplier.billingPincode?.trim() || null;
        const shippingCity = supplier.shippingCity?.trim() || city;
        const shippingState = supplier.shippingState?.trim() || state;
        const shippingPincode = supplier.shippingPincode?.trim() || pincode;
        const gstin = supplier.gstinNumber?.trim() || null;
        const pan = supplier.panNumber?.trim() || null;
        const regType = supplier.registrationType || 'Regular';
        const taxPercent = supplier.taxPercentage ? Number(supplier.taxPercentage) : 0;
        const opBalance = supplier.openingBalance ? Number(supplier.openingBalance) : 0;
        const balType = (supplier.balanceType || '').includes('Debit') ? 'Dr' : 'Cr';
        const credLimit = supplier.creditLimit ? Number(supplier.creditLimit) : 0;
        const credDays = supplier.creditDays ? Number(supplier.creditDays) : 0;
        const bankName = supplier.bankName?.trim() || null;
        const accNo = supplier.accountNumber?.trim() || null;
        const ifsc = supplier.ifscCode?.trim() || null;
        const branchName = supplier.branchName?.trim() || null;
        const defaultPaymentMode = supplier.defaultPaymentMode || 'Cash';
        const notes = supplier.notes?.trim() || `HMS ${supplier.entityType || 'Supplier'}`;
        const isActive = supplier.isActive ?? true ? 1 : 0;
        const ledgerCode = supplier.accountCode?.trim() || supplier.id;

        // Check if ledger already exists by ledger_code or (name + Sundry Creditors)
        const existing: any[] = await prisma.$queryRawUnsafe(`
            SELECT id FROM billing_ledgers 
            WHERE business_id = ? AND (ledger_code = ? OR (ledger_name = ? AND ledger_group = 'Sundry Creditors'))
            LIMIT 1
        `, businessId, ledgerCode, name);

        if (existing && existing.length > 0) {
            const ledgerId = existing[0].id;
            await prisma.$executeRawUnsafe(`
                UPDATE billing_ledgers SET
                    ledger_name = ?,
                    ledger_code = ?,
                    ledger_group = 'Sundry Creditors',
                    ledger_type = 'Vendor',
                    ledger_types = 'Vendor',
                    balance_type = ?,
                    contact_person_name = ?,
                    phone_number = ?,
                    mobile = ?,
                    email = ?,
                    billing_address = ?,
                    shipping_address = ?,
                    city = ?,
                    state = ?,
                    pincode = ?,
                    shipping_city = ?,
                    shipping_state = ?,
                    shipping_pincode = ?,
                    gstin = ?,
                    pan_number = ?,
                    gst_registration_type = ?,
                    default_gst_percentage = ?,
                    credit_limit_amount = ?,
                    credit_days = ?,
                    bank_name = ?,
                    account_number = ?,
                    ifsc_code = ?,
                    branch_name = ?,
                    default_payment_mode = ?,
                    notes = ?,
                    is_active = ?,
                    business_id = ?,
                    updated_at = NOW()
                WHERE id = ?
            `,
                name,
                ledgerCode,
                balType,
                contactPerson,
                phone,
                phone,
                email,
                billingAddress,
                shippingAddress,
                city,
                state,
                pincode,
                shippingCity,
                shippingState,
                shippingPincode,
                gstin,
                pan,
                regType,
                taxPercent,
                credLimit,
                credDays,
                bankName,
                accNo,
                ifsc,
                branchName,
                defaultPaymentMode,
                notes,
                isActive,
                businessId,
                ledgerId
            );
            console.log(`[Billing Ledger Sync] Updated Vendor Ledger ${name} (ID: ${ledgerId})`);
            return { success: true, action: 'updated', ledgerId };
        } else {
            await prisma.$executeRawUnsafe(`
                INSERT INTO billing_ledgers (
                    ledger_name,
                    ledger_code,
                    ledger_group,
                    ledger_type,
                    ledger_types,
                    balance_type,
                    opening_balance,
                    current_balance,
                    contact_person_name,
                    phone_number,
                    mobile,
                    email,
                    billing_address,
                    shipping_address,
                    city,
                    state,
                    pincode,
                    shipping_city,
                    shipping_state,
                    shipping_pincode,
                    gstin,
                    pan_number,
                    gst_registration_type,
                    default_gst_percentage,
                    credit_limit_amount,
                    credit_days,
                    bank_name,
                    account_number,
                    ifsc_code,
                    branch_name,
                    default_payment_mode,
                    is_active,
                    is_default,
                    notes,
                    business_id,
                    created_at,
                    updated_at
                ) VALUES (
                    ?, ?, 'Sundry Creditors', 'Vendor', 'Vendor', ?, ?, ?, ?, ?,
                    ?, ?, ?, ?, ?, ?, ?, ?, ?, ?,
                    ?, ?, ?, ?, ?, ?, ?, ?, ?, ?,
                    ?, ?, 0, ?, ?, NOW(), NOW()
                )
            `,
                name,
                ledgerCode,
                balType,
                opBalance,
                opBalance,
                contactPerson,
                phone,
                phone,
                email,
                billingAddress,
                shippingAddress,
                city,
                state,
                pincode,
                shippingCity,
                shippingState,
                shippingPincode,
                gstin,
                pan,
                regType,
                taxPercent,
                credLimit,
                credDays,
                bankName,
                accNo,
                ifsc,
                branchName,
                defaultPaymentMode,
                isActive,
                notes,
                businessId
            );
            const insertedRow: any[] = await prisma.$queryRawUnsafe(
                `SELECT id FROM billing_ledgers WHERE ledger_name = ? AND business_id = ? ORDER BY id DESC LIMIT 1`,
                name, businessId
            );
            const ledgerId = insertedRow && insertedRow.length > 0 ? insertedRow[0].id : null;
            console.log(`[Billing Ledger Sync] Created Vendor Ledger ${name} under Sundry Creditors (ID: ${ledgerId})`);
            return { success: true, action: 'created', ledgerId };
        }
    } catch (err: any) {
        console.error('[Billing Ledger Sync] Error syncing supplier to billing ledger:', err);
        return { success: false, error: err?.message };
    }
}

export interface CreateAssetPaymentVoucherInput {
    assetId: string;
    assetCode?: string | null;
    assetName?: string | null;
    maintenanceRequestId?: string | null;
    amount: number;
    paymentMode?: 'CASH' | 'BANK' | 'UPI' | string | null;
    paymentLedgerId?: number | null;
    serviceCompanyId?: string | null;
    serviceCompanyName?: string | null;
    maintenanceType?: string | null;
    notes?: string | null;
}

/**
 * Creates a Payment Voucher in Billing's `billing_vouchers` and `billing_voucher_entries`
 * for Asset Maintenance / Service Cost.
 */
export async function createBillingPaymentVoucher(input: CreateAssetPaymentVoucherInput) {
    try {
        const voucherEnabled = await isBillingVoucherPostingEnabled();
        if (!voucherEnabled) {
            console.log('[Billing Ledger] Voucher posting disabled by Hospital Settings. Skipping payment voucher.');
            return null;
        }
        const businessId = 239;
        const now = new Date();
        const currentMonth = now.getMonth() + 1;
        const currentYear = now.getFullYear();
        const finYearStart = currentMonth >= 4 ? currentYear : currentYear - 1;
        const finYearEnd = (finYearStart + 1) % 100;
        const financialYear = `${finYearStart}-${finYearEnd}`;

        // 1. Determine next Payment Voucher sequence (PV-YYYY-XXXX)
        const lastVoucher: any[] = await prisma.$queryRawUnsafe(`
            SELECT voucher_number 
            FROM billing_vouchers 
            WHERE voucher_type = 'Payment' AND financial_year = ? AND business_id = ?
            ORDER BY id DESC LIMIT 1
        `, financialYear, businessId);

        let nextSeq = 1;
        if (lastVoucher && lastVoucher.length > 0 && lastVoucher[0].voucher_number) {
            const parts = String(lastVoucher[0].voucher_number).split('-');
            const lastNum = parseInt(parts[parts.length - 1], 10);
            if (!isNaN(lastNum)) {
                nextSeq = lastNum + 1;
            }
        }
        const voucherNumber = `PV-${finYearStart}-${String(nextSeq).padStart(4, '0')}`;

        // 2. Determine Debit Ledger (Vendor Ledger or Maintenance & Repairs Expense Ledger)
        let debitLedgerId: number | null = null;
        if (input.serviceCompanyId) {
            const row: any[] = await prisma.$queryRawUnsafe(`
                SELECT id FROM billing_ledgers 
                WHERE business_id = ? AND ledger_code = ? LIMIT 1
            `, businessId, input.serviceCompanyId);
            if (row && row.length > 0) debitLedgerId = row[0].id;
        }

        if (!debitLedgerId && input.serviceCompanyName) {
            const row: any[] = await prisma.$queryRawUnsafe(`
                SELECT id FROM billing_ledgers 
                WHERE business_id = ? AND ledger_name = ? LIMIT 1
            `, businessId, input.serviceCompanyName.trim());
            if (row && row.length > 0) debitLedgerId = row[0].id;
        }

        // Fallback to 'Maintenance & Repairs' Expense ledger (ID 93) or any Maintenance ledger
        if (!debitLedgerId) {
            const row: any[] = await prisma.$queryRawUnsafe(`
                SELECT id FROM billing_ledgers 
                WHERE business_id = ? AND (id = 93 OR ledger_name LIKE '%Maintenance & Repairs%' OR ledger_name LIKE '%Maintenance%')
                LIMIT 1
            `, businessId);
            debitLedgerId = row && row.length > 0 ? row[0].id : 93;
        }

        // 3. Determine Credit Ledger (Cash or Bank)
        let creditLedgerId: number | null = input.paymentLedgerId ? Number(input.paymentLedgerId) : null;
        let creditLedgerName = 'Cash';

        if (creditLedgerId) {
            const row: any[] = await prisma.$queryRawUnsafe(`
                SELECT ledger_name FROM billing_ledgers WHERE id = ? LIMIT 1
            `, creditLedgerId);
            if (row && row.length > 0) creditLedgerName = row[0].ledger_name;
        } else {
            const paymentModeStr = (input.paymentMode || 'Cash').toUpperCase();
            const targetType = (paymentModeStr === 'BANK' || paymentModeStr === 'UPI' || paymentModeStr === 'CHEQUE') ? 'Bank' : 'Cash';
            const cashOrBankRows: any[] = await prisma.$queryRawUnsafe(`
                SELECT id, ledger_name FROM billing_ledgers 
                WHERE business_id = ? AND (ledger_type = ? OR ledger_types = ?) AND is_active = 1
                ORDER BY is_default DESC, id ASC LIMIT 1
            `, businessId, targetType, targetType);
            if (cashOrBankRows && cashOrBankRows.length > 0) {
                creditLedgerId = cashOrBankRows[0].id;
                creditLedgerName = cashOrBankRows[0].ledger_name;
            } else {
                creditLedgerId = 19;
                creditLedgerName = 'Cash';
            }
        }

        let assetCode = input.assetCode;
        let assetName = input.assetName;
        if ((!assetCode || !assetName) && input.assetId) {
            try {
                const aRow: any[] = await prisma.$queryRawUnsafe(`SELECT assetCode, name FROM assets WHERE id = ? LIMIT 1`, input.assetId);
                if (aRow && aRow.length > 0) {
                    assetCode = assetCode || aRow[0].assetCode;
                    assetName = assetName || aRow[0].name;
                }
            } catch (_) {}
        }

        const refNo = `${input.maintenanceRequestId || ''} ${assetCode || ''}`.trim() || `AST-MNT-${now.getTime().toString().slice(-6)}`;
        const narration = `Asset Maintenance: ${assetName || 'Equipment'} (${assetCode || ''}) | Type: ${input.maintenanceType || 'Maintenance'} | Provider: ${input.serviceCompanyName || 'In-House'} | ${input.notes || ''}`.trim();
        const amount = Number(input.amount);

        // 4. Insert into billing_vouchers
        await prisma.$executeRawUnsafe(`
            INSERT INTO billing_vouchers (
                voucher_number,
                voucher_type,
                voucher_date,
                reference_number,
                narration,
                total_amount,
                financial_year,
                status,
                is_posted,
                posted_at,
                business_id,
                branch_id,
                is_reconciled,
                created_at,
                updated_at
            ) VALUES (?, 'Payment', CURRENT_DATE(), ?, ?, ?, ?, 'Posted', 1, NOW(), ?, 1, 0, NOW(), NOW())
        `, voucherNumber, refNo, narration, amount, financialYear, businessId);

        const vRow: any[] = await prisma.$queryRawUnsafe(
            `SELECT id FROM billing_vouchers WHERE voucher_number = ? LIMIT 1`,
            voucherNumber
        );
        const voucherId = vRow && vRow.length > 0 ? vRow[0].id : null;

        if (voucherId) {
            // Entry 1: Debit to Expense / Vendor ledger
            await prisma.$executeRawUnsafe(`
                INSERT INTO billing_voucher_entries (
                    voucher_id, ledger_id, entry_type, amount, narration, financial_year, business_id, created_at
                ) VALUES (?, ?, 'Debit', ?, ?, ?, ?, NOW())
            `, voucherId, debitLedgerId, amount, narration, financialYear, businessId);

            // Entry 2: Credit to Cash / Bank ledger
            await prisma.$executeRawUnsafe(`
                INSERT INTO billing_voucher_entries (
                    voucher_id, ledger_id, entry_type, amount, narration, financial_year, business_id, created_at
                ) VALUES (?, ?, 'Credit', ?, ?, ?, ?, NOW())
            `, voucherId, creditLedgerId, amount, `Paid via ${creditLedgerName}`, financialYear, businessId);

            // Deduct balance from Cash / Bank ledger
            await prisma.$executeRawUnsafe(`
                UPDATE billing_ledgers 
                SET current_balance = current_balance - ?, updated_at = NOW() 
                WHERE id = ?
            `, amount, creditLedgerId);

            console.log(`[Billing Voucher] Created Payment Voucher ${voucherNumber} (ID: ${voucherId}) for Asset Maintenance ${refNo}`);
            return { success: true, voucherNumber, voucherId };
        }

        return { success: false, error: 'Could not obtain voucher id' };
    } catch (err: any) {
        console.error('[Billing Voucher] Error creating payment voucher:', err);
        return { success: false, error: err?.message };
    }
}
