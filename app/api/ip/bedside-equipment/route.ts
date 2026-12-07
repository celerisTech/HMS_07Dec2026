import { withAuth } from '@/lib/api-auth';
/* eslint-disable @typescript-eslint/no-explicit-any, @typescript-eslint/no-unused-vars */
import { NextRequest, NextResponse } from 'next/server';
export const dynamic = 'force-dynamic';
import { prisma } from '@/lib/prisma';
import { ipServerCache } from '@/lib/services/ip-cache.service';
import crypto from 'crypto';

interface BedsideEquipmentRateItem {
  id: string;
  itemName: string;
  hourlyRate: number;
  unit?: string;
  isActive: boolean;
}

const DEFAULT_BEDSIDE_EQUIPMENT_RATES: BedsideEquipmentRateItem[] = [
  { id: 'equip-monitor', itemName: 'MONITOR', hourlyRate: 100, unit: 'Hour', isActive: true },
  { id: 'equip-infusion-pump', itemName: 'INFUSION PUMP / SYRINGE PUMP', hourlyRate: 50, unit: 'Hour', isActive: true },
  { id: 'equip-oxygen', itemName: 'OXYGEN', hourlyRate: 80, unit: 'Hour', isActive: true },
];

let tableInitialized = false;

async function ensureTable() {
  if (tableInitialized) return;
  try {
    await prisma.$executeRawUnsafe(`
      CREATE TABLE IF NOT EXISTS ip_bedside_equipment_usage (
        id VARCHAR(36) PRIMARY KEY,
        admissionId VARCHAR(36) NOT NULL,
        patientId VARCHAR(36) NOT NULL,
        itemName VARCHAR(255) NOT NULL,
        usageDate DATE NOT NULL,
        endDate DATE NULL,
        startTime VARCHAR(20) NOT NULL,
        endTime VARCHAR(20) NULL,
        totalHours DECIMAL(10, 2) NOT NULL DEFAULT 0.00,
        hourlyRate DECIMAL(10, 2) NOT NULL DEFAULT 0.00,
        totalAmount DECIMAL(10, 2) NOT NULL DEFAULT 0.00,
        staffSign VARCHAR(255) NULL,
        remarks TEXT NULL,
        createdAt DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
        updatedAt DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        INDEX idx_admission (admissionId),
        INDEX idx_patient (patientId),
        INDEX idx_usageDate (usageDate)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
    `);
    tableInitialized = true;
  } catch (err) {
    console.warn('ensureTable warning (ip_bedside_equipment_usage):', err);
  }
}

async function getConfiguredRates(): Promise<BedsideEquipmentRateItem[]> {
  try {
    const rows: any[] = await prisma.$queryRawUnsafe(
      "SELECT settingValue FROM hospital_settings WHERE settingKey = 'bedside_equipment_rates' LIMIT 1"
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
    console.warn('Could not read bedside_equipment_rates:', err);
  }
  return DEFAULT_BEDSIDE_EQUIPMENT_RATES;
}

function calculateDurationHours(startDate: string, startTime: string, endDate?: string | null, endTime?: string | null): number {
  if (!startDate || !startTime || !endTime) return 0;
  try {
    const effectiveEndDate = endDate || startDate;
    const startDt = new Date(`${startDate}T${startTime}`);
    let endDt = new Date(`${effectiveEndDate}T${endTime}`);
    if (isNaN(startDt.getTime()) || isNaN(endDt.getTime())) return 0;
    // If same date and endTime < startTime, assume overnight (next day)
    if (endDt.getTime() < startDt.getTime() && (!endDate || endDate === startDate)) {
      endDt = new Date(endDt.getTime() + 24 * 60 * 60 * 1000);
    }
    const diffHours = (endDt.getTime() - startDt.getTime()) / (1000 * 60 * 60);
    return Math.max(0, Math.round(diffHours * 100) / 100);
  } catch {
    return 0;
  }
}

async function _hms_GET(request: NextRequest) {
  try {
    await ensureTable();
    const { searchParams } = new URL(request.url);
    const admissionId = searchParams.get('admissionId');

    if (!admissionId) {
      const rates = await getConfiguredRates();
      return NextResponse.json({ success: true, rates, data: [] });
    }

    const [entries, rates] = await Promise.all([
      prisma.$queryRawUnsafe(
        `SELECT 
          id, admissionId, patientId, itemName,
          DATE_FORMAT(usageDate, '%Y-%m-%d') AS usageDate,
          DATE_FORMAT(endDate, '%Y-%m-%d') AS endDate,
          startTime, endTime, totalHours, hourlyRate, totalAmount,
          staffSign, remarks, createdAt, updatedAt
        FROM ip_bedside_equipment_usage
        WHERE admissionId = ?
        ORDER BY usageDate ASC, startTime ASC, createdAt ASC`,
        admissionId
      ) as Promise<any[]>,
      getConfiguredRates()
    ]);

    const normalizedEntries = (entries || []).map((e: any) => ({
      ...e,
      totalHours: Number(e.totalHours || 0),
      hourlyRate: Number(e.hourlyRate || 0),
      totalAmount: Number(e.totalAmount || 0),
    }));

    const itemSummaryMap = new Map<string, { itemName: string; totalHours: number; hourlyRate: number; totalAmount: number; count: number }>();
    normalizedEntries.forEach((e: any) => {
      const key = (e.itemName || '').trim().toUpperCase();
      const existing = itemSummaryMap.get(key);
      if (existing) {
        existing.totalHours = Math.round((existing.totalHours + e.totalHours) * 100) / 100;
        existing.totalAmount = Math.round((existing.totalAmount + e.totalAmount) * 100) / 100;
        existing.count += 1;
      } else {
        itemSummaryMap.set(key, {
          itemName: e.itemName,
          totalHours: e.totalHours,
          hourlyRate: e.hourlyRate,
          totalAmount: e.totalAmount,
          count: 1,
        });
      }
    });

    const totalHours = Math.round(normalizedEntries.reduce((s: number, e: any) => s + e.totalHours, 0) * 100) / 100;
    const totalAmount = Math.round(normalizedEntries.reduce((s: number, e: any) => s + e.totalAmount, 0) * 100) / 100;

    return NextResponse.json({
      success: true,
      data: normalizedEntries,
      rates,
      summary: {
        totalHours,
        totalAmount,
        itemSummary: Array.from(itemSummaryMap.values()),
      },
    });
  } catch (error: any) {
    console.error('Error fetching bedside equipment usage:', error);
    return NextResponse.json(
      { success: false, error: error?.message || 'Failed to fetch bedside equipment usage' },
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
      itemName,
      usageDate,
      endDate,
      startTime,
      endTime,
      totalHours: manualHours,
      hourlyRate: manualRate,
      staffSign,
      remarks,
    } = body;

    if (!admissionId || !patientId || !itemName || !usageDate || !startTime) {
      return NextResponse.json(
        { success: false, error: 'admissionId, patientId, itemName, usageDate, and startTime are required' },
        { status: 400 }
      );
    }

    const rates = await getConfiguredRates();
    const matchedRate = rates.find(
      (r) => r.itemName.trim().toLowerCase() === String(itemName).trim().toLowerCase()
    );
    const hourlyRate = manualRate !== undefined && manualRate !== null && manualRate !== ''
      ? Number(manualRate)
      : (matchedRate ? Number(matchedRate.hourlyRate) : 0);

    const computedHours = (manualHours !== undefined && manualHours !== null && Number(manualHours) > 0)
      ? Math.round(Number(manualHours) * 100) / 100
      : calculateDurationHours(usageDate, startTime, endDate, endTime);

    const totalAmount = Math.round(computedHours * hourlyRate * 100) / 100;
    const id = crypto.randomUUID();
    const effectiveEndDate = endDate || (endTime ? usageDate : null);

    await prisma.$executeRawUnsafe(
      `INSERT INTO ip_bedside_equipment_usage
        (id, admissionId, patientId, itemName, usageDate, endDate, startTime, endTime, totalHours, hourlyRate, totalAmount, staffSign, remarks, createdAt, updatedAt)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NOW(), NOW())`,
      id,
      admissionId,
      patientId,
      String(itemName).trim(),
      usageDate,
      effectiveEndDate,
      startTime,
      endTime || null,
      computedHours,
      hourlyRate,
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
        itemName: String(itemName).trim(),
        usageDate,
        endDate: effectiveEndDate,
        startTime,
        endTime: endTime || null,
        totalHours: computedHours,
        hourlyRate,
        totalAmount,
        staffSign: staffSign || null,
        remarks: remarks || null,
      },
    });
  } catch (error: any) {
    console.error('Error creating bedside equipment usage:', error);
    return NextResponse.json(
      { success: false, error: error?.message || 'Failed to save bedside equipment usage' },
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
      admissionId,
      itemName,
      usageDate,
      endDate,
      startTime,
      endTime,
      totalHours: manualHours,
      hourlyRate: manualRate,
      staffSign,
      remarks,
    } = body;

    if (!id) {
      return NextResponse.json({ success: false, error: 'Entry id is required' }, { status: 400 });
    }

    const existingRows: any[] = await prisma.$queryRawUnsafe(
      `SELECT id, admissionId, itemName, DATE_FORMAT(usageDate, '%Y-%m-%d') AS usageDate, DATE_FORMAT(endDate, '%Y-%m-%d') AS endDate, startTime, endTime, hourlyRate
       FROM ip_bedside_equipment_usage WHERE id = ? LIMIT 1`,
      id
    );
    if (!existingRows || existingRows.length === 0) {
      return NextResponse.json({ success: false, error: 'Entry not found' }, { status: 404 });
    }
    const existing = existingRows[0];

    const finalItemName = itemName ? String(itemName).trim() : existing.itemName;
    const finalUsageDate = usageDate || existing.usageDate;
    const finalStartTime = startTime || existing.startTime;
    const finalEndTime = endTime !== undefined ? endTime : existing.endTime;
    const finalEndDate = endDate !== undefined ? endDate : (finalEndTime ? (existing.endDate || finalUsageDate) : null);

    let hourlyRate = Number(existing.hourlyRate || 0);
    if (manualRate !== undefined && manualRate !== null && manualRate !== '') {
      hourlyRate = Number(manualRate);
    } else if (itemName && itemName !== existing.itemName) {
      const rates = await getConfiguredRates();
      const matchedRate = rates.find(
        (r) => r.itemName.trim().toLowerCase() === finalItemName.toLowerCase()
      );
      if (matchedRate) hourlyRate = Number(matchedRate.hourlyRate);
    }

    const computedHours = (manualHours !== undefined && manualHours !== null && Number(manualHours) > 0)
      ? Math.round(Number(manualHours) * 100) / 100
      : calculateDurationHours(finalUsageDate, finalStartTime, finalEndDate, finalEndTime);

    const totalAmount = Math.round(computedHours * hourlyRate * 100) / 100;

    await prisma.$executeRawUnsafe(
      `UPDATE ip_bedside_equipment_usage
       SET itemName = ?, usageDate = ?, endDate = ?, startTime = ?, endTime = ?,
           totalHours = ?, hourlyRate = ?, totalAmount = ?, staffSign = ?, remarks = ?, updatedAt = NOW()
       WHERE id = ?`,
      finalItemName,
      finalUsageDate,
      finalEndDate,
      finalStartTime,
      finalEndTime || null,
      computedHours,
      hourlyRate,
      totalAmount,
      staffSign !== undefined ? staffSign : null,
      remarks !== undefined ? remarks : null,
      id
    );

    const admId = admissionId || existing.admissionId;
    if (admId) {
      ipServerCache.invalidateBillingCalculation(admId);
    }

    return NextResponse.json({
      success: true,
      data: {
        id,
        admissionId: admId,
        itemName: finalItemName,
        usageDate: finalUsageDate,
        endDate: finalEndDate,
        startTime: finalStartTime,
        endTime: finalEndTime || null,
        totalHours: computedHours,
        hourlyRate,
        totalAmount,
        staffSign: staffSign ?? null,
        remarks: remarks ?? null,
      },
    });
  } catch (error: any) {
    console.error('Error updating bedside equipment usage:', error);
    return NextResponse.json(
      { success: false, error: error?.message || 'Failed to update bedside equipment usage' },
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
      'SELECT admissionId FROM ip_bedside_equipment_usage WHERE id = ? LIMIT 1',
      id
    );
    await prisma.$executeRawUnsafe('DELETE FROM ip_bedside_equipment_usage WHERE id = ?', id);

    if (existingRows && existingRows.length > 0 && existingRows[0].admissionId) {
      ipServerCache.invalidateBillingCalculation(existingRows[0].admissionId);
    }

    return NextResponse.json({ success: true });
  } catch (error: any) {
    console.error('Error deleting bedside equipment usage:', error);
    return NextResponse.json(
      { success: false, error: error?.message || 'Failed to delete bedside equipment usage' },
      { status: 500 }
    );
  }
}

export const GET = withAuth(_hms_GET, '*');
export const POST = withAuth(_hms_POST, ['ADMIN', 'DOCTOR', 'NURSE', 'WARD_MANAGEMENT', 'CONSULTANT']);
export const PUT = withAuth(_hms_PUT, ['ADMIN', 'DOCTOR', 'NURSE', 'WARD_MANAGEMENT', 'CONSULTANT']);
export const DELETE = withAuth(_hms_DELETE, ['ADMIN', 'DOCTOR', 'NURSE', 'WARD_MANAGEMENT']);
