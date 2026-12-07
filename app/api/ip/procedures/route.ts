import { withAuth } from '@/lib/api-auth';
/* eslint-disable @typescript-eslint/no-explicit-any, @typescript-eslint/no-unused-vars */
import { NextRequest, NextResponse } from 'next/server';
export const dynamic = 'force-dynamic';
import { prisma } from '@/lib/prisma';
import { ipServerCache } from '@/lib/services/ip-cache.service';
import crypto from 'crypto';

export interface IPProcedureRateItem {
  id: string;
  procedureName: string;
  billingType: 'QTY' | 'HOURLY';
  rate: number;
  isActive: boolean;
}

const DEFAULT_IP_PROCEDURE_RATES: IPProcedureRateItem[] = [
  { id: 'proc-nebulization', procedureName: 'NEBULIZATION', billingType: 'QTY', rate: 150, isActive: true },
  { id: 'proc-dressing', procedureName: 'WOUND DRESSING', billingType: 'QTY', rate: 300, isActive: true },
  { id: 'proc-catheterization', procedureName: 'FOLEYS CATHETERIZATION', billingType: 'QTY', rate: 500, isActive: true },
  { id: 'proc-ryles-tube', procedureName: 'RYLES TUBE INSERTION', billingType: 'QTY', rate: 400, isActive: true },
  { id: 'proc-phototherapy', procedureName: 'PHOTOTHERAPY', billingType: 'HOURLY', rate: 200, isActive: true },
];

let tableInitialized = false;

async function ensureTable() {
  if (tableInitialized) return;
  try {
    await prisma.$executeRawUnsafe(`
      CREATE TABLE IF NOT EXISTS ip_procedure_logs (
        id VARCHAR(36) PRIMARY KEY,
        admissionId VARCHAR(36) NOT NULL,
        patientId VARCHAR(36) NOT NULL,
        procedureName VARCHAR(255) NOT NULL,
        billingType VARCHAR(16) NOT NULL DEFAULT 'QTY',
        usageDate DATE NOT NULL,
        endDate DATE NULL,
        startTime VARCHAR(20) NULL,
        endTime VARCHAR(20) NULL,
        quantity DECIMAL(10, 2) NOT NULL DEFAULT 1.00,
        totalHours DECIMAL(10, 2) NOT NULL DEFAULT 0.00,
        unitRate DECIMAL(10, 2) NOT NULL DEFAULT 0.00,
        totalAmount DECIMAL(10, 2) NOT NULL DEFAULT 0.00,
        staffSign VARCHAR(255) NULL,
        remarks TEXT NULL,
        createdAt DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
        updatedAt DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        INDEX idx_proc_admission (admissionId),
        INDEX idx_proc_patient (patientId),
        INDEX idx_proc_date (usageDate)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
    `);
    tableInitialized = true;
  } catch (err) {
    console.warn('ensureTable warning (ip_procedure_logs):', err);
  }
}

async function getConfiguredRates(): Promise<IPProcedureRateItem[]> {
  try {
    const rows: any[] = await prisma.$queryRawUnsafe(
      "SELECT settingValue FROM hospital_settings WHERE settingKey = 'ip_procedure_rates' LIMIT 1"
    );
    if (rows && rows.length > 0 && rows[0].settingValue) {
      const parsed = typeof rows[0].settingValue === 'string'
        ? JSON.parse(rows[0].settingValue)
        : rows[0].settingValue;
      if (Array.isArray(parsed) && parsed.length > 0) {
        return parsed;
      }
    }
  } catch (err) {
    console.warn('Could not read ip_procedure_rates:', err);
  }
  return DEFAULT_IP_PROCEDURE_RATES;
}

function calculateDurationHours(startDate: string, startTime?: string | null, endDate?: string | null, endTime?: string | null): number {
  if (!startDate || !startTime || !endTime) return 0;
  try {
    const effEndDate = endDate || startDate;
    const start = new Date(`${startDate}T${startTime}`);
    const end = new Date(`${effEndDate}T${endTime}`);
    if (isNaN(start.getTime()) || isNaN(end.getTime())) return 0;
    const diffMs = end.getTime() - start.getTime();
    if (diffMs <= 0) return 0;
    return Math.round((diffMs / (1000 * 60 * 60)) * 100) / 100;
  } catch {
    return 0;
  }
}

async function _hms_GET(request: NextRequest) {
  try {
    await ensureTable();
    const { searchParams } = new URL(request.url);
    const admissionId = searchParams.get('admissionId');

    const rates = await getConfiguredRates();

    if (!admissionId) {
      return NextResponse.json({
        success: true,
        data: [],
        rates,
        summary: { totalAmount: 0, totalQty: 0, totalHours: 0, itemSummary: [] },
      });
    }

    const entries: any[] = await prisma.$queryRawUnsafe(
      `SELECT id, admissionId, patientId, procedureName, billingType,
              DATE_FORMAT(usageDate, '%Y-%m-%d') AS usageDate,
              DATE_FORMAT(endDate, '%Y-%m-%d') AS endDate,
              startTime, endTime, quantity, totalHours, unitRate, totalAmount, staffSign, remarks,
              createdAt, updatedAt
       FROM ip_procedure_logs
       WHERE admissionId = ?
       ORDER BY usageDate ASC, createdAt ASC`,
      admissionId
    );

    const normalizedEntries = (entries || []).map((e: any) => ({
      ...e,
      billingType: e.billingType === 'HOURLY' ? 'HOURLY' : 'QTY',
      quantity: Number(e.quantity || 0),
      totalHours: Number(e.totalHours || 0),
      unitRate: Number(e.unitRate || 0),
      totalAmount: Number(e.totalAmount || 0),
    }));

    const itemSummaryMap = new Map<
      string,
      { procedureName: string; billingType: string; totalQty: number; totalHours: number; unitRate: number; totalAmount: number; count: number }
    >();

    normalizedEntries.forEach((e: any) => {
      const key = `${(e.procedureName || '').trim().toUpperCase()}__${e.billingType}`;
      const existing = itemSummaryMap.get(key);
      if (existing) {
        existing.totalQty = Math.round((existing.totalQty + e.quantity) * 100) / 100;
        existing.totalHours = Math.round((existing.totalHours + e.totalHours) * 100) / 100;
        existing.totalAmount = Math.round((existing.totalAmount + e.totalAmount) * 100) / 100;
        existing.count += 1;
      } else {
        itemSummaryMap.set(key, {
          procedureName: e.procedureName,
          billingType: e.billingType,
          totalQty: e.quantity,
          totalHours: e.totalHours,
          unitRate: e.unitRate,
          totalAmount: e.totalAmount,
          count: 1,
        });
      }
    });

    const totalQty = Math.round(normalizedEntries.reduce((s: number, e: any) => s + (e.billingType === 'QTY' ? e.quantity : 0), 0) * 100) / 100;
    const totalHours = Math.round(normalizedEntries.reduce((s: number, e: any) => s + (e.billingType === 'HOURLY' ? e.totalHours : 0), 0) * 100) / 100;
    const totalAmount = Math.round(normalizedEntries.reduce((s: number, e: any) => s + e.totalAmount, 0) * 100) / 100;

    return NextResponse.json({
      success: true,
      data: normalizedEntries,
      rates,
      summary: {
        totalQty,
        totalHours,
        totalAmount,
        itemSummary: Array.from(itemSummaryMap.values()),
      },
    });
  } catch (error: any) {
    console.error('Error fetching IP procedures:', error);
    return NextResponse.json(
      { success: false, error: error?.message || 'Failed to fetch IP procedures' },
      { status: 500 }
    );
  }
}

async function _hms_POST(request: NextRequest) {
  try {
    await ensureTable();
    const body = await request.json();
    const {
      admissionId,
      patientId,
      procedureName,
      billingType: rawBillingType,
      usageDate,
      endDate,
      startTime,
      endTime,
      quantity: manualQty,
      totalHours: manualHours,
      unitRate: manualRate,
      staffSign,
      remarks,
    } = body;

    if (!admissionId || !patientId || !procedureName || !usageDate) {
      return NextResponse.json(
        { success: false, error: 'admissionId, patientId, procedureName, and usageDate are required' },
        { status: 400 }
      );
    }

    const billingType: 'QTY' | 'HOURLY' = rawBillingType === 'HOURLY' ? 'HOURLY' : 'QTY';
    if (billingType === 'HOURLY' && !startTime) {
      return NextResponse.json(
        { success: false, error: 'startTime is required for Hourly procedure billing' },
        { status: 400 }
      );
    }

    const rates = await getConfiguredRates();
    const matchedRate = rates.find(
      (r) => r.procedureName.trim().toLowerCase() === String(procedureName).trim().toLowerCase()
    );
    const unitRate = manualRate !== undefined && manualRate !== null && manualRate !== ''
      ? Number(manualRate)
      : (matchedRate ? Number(matchedRate.rate) : 0);

    let quantity = 1;
    let totalHours = 0;
    let totalAmount = 0;

    if (billingType === 'HOURLY') {
      totalHours = (manualHours !== undefined && manualHours !== null && Number(manualHours) > 0)
        ? Math.round(Number(manualHours) * 100) / 100
        : calculateDurationHours(usageDate, startTime, endDate, endTime);
      quantity = 0;
      totalAmount = Math.round(totalHours * unitRate * 100) / 100;
    } else {
      quantity = (manualQty !== undefined && manualQty !== null && Number(manualQty) > 0)
        ? Math.round(Number(manualQty) * 100) / 100
        : 1;
      totalHours = 0;
      totalAmount = Math.round(quantity * unitRate * 100) / 100;
    }

    const id = crypto.randomUUID();
    const effectiveEndDate = billingType === 'HOURLY' ? (endDate || (endTime ? usageDate : null)) : null;

    await prisma.$executeRawUnsafe(
      `INSERT INTO ip_procedure_logs
        (id, admissionId, patientId, procedureName, billingType, usageDate, endDate, startTime, endTime, quantity, totalHours, unitRate, totalAmount, staffSign, remarks, createdAt, updatedAt)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NOW(), NOW())`,
      id,
      admissionId,
      patientId,
      String(procedureName).trim(),
      billingType,
      usageDate,
      effectiveEndDate,
      startTime || null,
      billingType === 'HOURLY' ? (endTime || null) : null,
      quantity,
      totalHours,
      unitRate,
      totalAmount,
      staffSign || null,
      remarks || null
    );

    ipServerCache.invalidateBillingCalculation(admissionId);

    return NextResponse.json({
      success: true,
      data: {
        id,
        admissionId,
        patientId,
        procedureName: String(procedureName).trim(),
        billingType,
        usageDate,
        endDate: effectiveEndDate,
        startTime: startTime || null,
        endTime: billingType === 'HOURLY' ? (endTime || null) : null,
        quantity,
        totalHours,
        unitRate,
        totalAmount,
        staffSign: staffSign || null,
        remarks: remarks || null,
      },
    });
  } catch (error: any) {
    console.error('Error creating IP procedure log:', error);
    return NextResponse.json(
      { success: false, error: error?.message || 'Failed to save IP procedure log' },
      { status: 500 }
    );
  }
}

async function _hms_PUT(request: NextRequest) {
  try {
    await ensureTable();
    const body = await request.json();
    const {
      id,
      procedureName,
      billingType: rawBillingType,
      usageDate,
      endDate,
      startTime,
      endTime,
      quantity: manualQty,
      totalHours: manualHours,
      unitRate: manualRate,
      staffSign,
      remarks,
    } = body;

    if (!id) {
      return NextResponse.json({ success: false, error: 'Entry id is required' }, { status: 400 });
    }

    const existingRows: any[] = await prisma.$queryRawUnsafe(
      `SELECT id, admissionId, procedureName, billingType,
              DATE_FORMAT(usageDate, '%Y-%m-%d') AS usageDate,
              DATE_FORMAT(endDate, '%Y-%m-%d') AS endDate,
              startTime, endTime, quantity, totalHours, unitRate, staffSign, remarks
       FROM ip_procedure_logs WHERE id = ? LIMIT 1`,
      id
    );
    if (!existingRows || existingRows.length === 0) {
      return NextResponse.json({ success: false, error: 'Entry not found' }, { status: 404 });
    }

    const existing = existingRows[0];
    const nextName = procedureName ?? existing.procedureName;
    const nextBillingType: 'QTY' | 'HOURLY' = (rawBillingType ?? existing.billingType) === 'HOURLY' ? 'HOURLY' : 'QTY';
    const nextDate = usageDate ?? existing.usageDate;
    const nextStartTime = startTime !== undefined ? startTime : existing.startTime;
    const nextEndTime = endTime !== undefined ? endTime : existing.endTime;
    const nextEndDate = nextBillingType === 'HOURLY'
      ? (endDate !== undefined ? endDate : (existing.endDate || (nextEndTime ? nextDate : null)))
      : null;

    const rates = await getConfiguredRates();
    const matchedRate = rates.find(
      (r) => r.procedureName.trim().toLowerCase() === String(nextName).trim().toLowerCase()
    );
    const nextRate = manualRate !== undefined && manualRate !== null && manualRate !== ''
      ? Number(manualRate)
      : (matchedRate ? Number(matchedRate.rate) : Number(existing.unitRate || 0));

    let nextQty = 1;
    let nextHours = 0;
    let nextAmount = 0;

    if (nextBillingType === 'HOURLY') {
      nextHours = (manualHours !== undefined && manualHours !== null && Number(manualHours) > 0)
        ? Math.round(Number(manualHours) * 100) / 100
        : calculateDurationHours(nextDate, nextStartTime, nextEndDate, nextEndTime);
      nextQty = 0;
      nextAmount = Math.round(nextHours * nextRate * 100) / 100;
    } else {
      nextQty = (manualQty !== undefined && manualQty !== null && Number(manualQty) > 0)
        ? Math.round(Number(manualQty) * 100) / 100
        : Number(existing.quantity || 1);
      nextHours = 0;
      nextAmount = Math.round(nextQty * nextRate * 100) / 100;
    }

    await prisma.$executeRawUnsafe(
      `UPDATE ip_procedure_logs
       SET procedureName = ?, billingType = ?, usageDate = ?, endDate = ?, startTime = ?, endTime = ?,
           quantity = ?, totalHours = ?, unitRate = ?, totalAmount = ?, staffSign = ?, remarks = ?, updatedAt = NOW()
       WHERE id = ?`,
      nextName,
      nextBillingType,
      nextDate,
      nextEndDate,
      nextStartTime || null,
      nextBillingType === 'HOURLY' ? (nextEndTime || null) : null,
      nextQty,
      nextHours,
      nextRate,
      nextAmount,
      staffSign !== undefined ? staffSign : existing.staffSign,
      remarks !== undefined ? remarks : existing.remarks,
      id
    );

    ipServerCache.invalidateBillingCalculation(existing.admissionId);

    return NextResponse.json({
      success: true,
      data: {
        id,
        admissionId: existing.admissionId,
        procedureName: nextName,
        billingType: nextBillingType,
        usageDate: nextDate,
        endDate: nextEndDate,
        startTime: nextStartTime || null,
        endTime: nextBillingType === 'HOURLY' ? (nextEndTime || null) : null,
        quantity: nextQty,
        totalHours: nextHours,
        unitRate: nextRate,
        totalAmount: nextAmount,
        staffSign: staffSign !== undefined ? staffSign : existing.staffSign,
        remarks: remarks !== undefined ? remarks : existing.remarks,
      },
    });
  } catch (error: any) {
    console.error('Error updating IP procedure log:', error);
    return NextResponse.json(
      { success: false, error: error?.message || 'Failed to update IP procedure log' },
      { status: 500 }
    );
  }
}

async function _hms_DELETE(request: NextRequest) {
  try {
    await ensureTable();
    const { searchParams } = new URL(request.url);
    const id = searchParams.get('id');
    if (!id) {
      return NextResponse.json({ success: false, error: 'Entry id is required' }, { status: 400 });
    }

    const existingRows: any[] = await prisma.$queryRawUnsafe(
      'SELECT admissionId FROM ip_procedure_logs WHERE id = ? LIMIT 1',
      id
    );
    await prisma.$executeRawUnsafe('DELETE FROM ip_procedure_logs WHERE id = ?', id);

    if (existingRows && existingRows.length > 0 && existingRows[0].admissionId) {
      ipServerCache.invalidateBillingCalculation(existingRows[0].admissionId);
    }

    return NextResponse.json({ success: true });
  } catch (error: any) {
    console.error('Error deleting IP procedure log:', error);
    return NextResponse.json(
      { success: false, error: error?.message || 'Failed to delete IP procedure log' },
      { status: 500 }
    );
  }
}

export const GET = withAuth(_hms_GET, '*');
export const POST = withAuth(_hms_POST, ['ADMIN', 'DOCTOR', 'NURSE', 'WARD_MANAGEMENT', 'CONSULTANT']);
export const PUT = withAuth(_hms_PUT, ['ADMIN', 'DOCTOR', 'NURSE', 'WARD_MANAGEMENT', 'CONSULTANT']);
export const DELETE = withAuth(_hms_DELETE, ['ADMIN', 'DOCTOR', 'NURSE', 'WARD_MANAGEMENT']);
