import { withAuth } from '@/lib/api-auth';
export const dynamic = 'force-dynamic';
import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/prisma';

async function _hms_GET() {
  try {
    const row: any = await (prisma as any).$queryRawUnsafe(
      `SELECT settingValue FROM hospital_settings WHERE settingKey = 'doctor_prescription_packages' LIMIT 1`
    );

    if (!row || row.length === 0 || !row[0].settingValue) {
      return NextResponse.json({ success: true, data: [] });
    }

    try {
      const data = JSON.parse(row[0].settingValue);
      // Clean out any legacy mock packages if they ever existed
      const cleaned = Array.isArray(data)
        ? data.filter((p: any) => !['fav-med-1', 'fav-med-2', 'fav-med-3'].includes(p.id))
        : [];
      return NextResponse.json({ success: true, data: cleaned });
    } catch {
      return NextResponse.json({ success: true, data: [] });
    }
  } catch (error: any) {
    console.error('Error fetching doctor packages:', error);
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}

async function _hms_POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { name, genericName, medicines, items } = body;

    if (!name || !items || !Array.isArray(items) || items.length === 0) {
      return NextResponse.json(
        { success: false, error: 'Package name and at least one medication item are required' },
        { status: 400 }
      );
    }

    // Get current packages
    const row: any = await (prisma as any).$queryRawUnsafe(
      `SELECT settingValue FROM hospital_settings WHERE settingKey = 'doctor_prescription_packages' LIMIT 1`
    );

    let currentList: any[] = [];
    if (row && row.length > 0 && row[0].settingValue) {
      try {
        currentList = JSON.parse(row[0].settingValue);
        if (!Array.isArray(currentList)) currentList = [];
      } catch {}
    }

    const newPackage = {
      id: `pkg-${Date.now()}-${Math.random().toString(36).substr(2, 5)}`,
      name: name.trim(),
      genericName: genericName || items.map((it: any) => it.genericName || it.name).join(' / '),
      medicines: medicines || items.map((it: any) => `${it.name} ${it.dosage}`).join(', '),
      items: items,
      createdAt: new Date().toISOString()
    };

    const updated = [newPackage, ...currentList.filter((p: any) => !['fav-med-1', 'fav-med-2', 'fav-med-3'].includes(p.id))];

    await (prisma as any).$executeRawUnsafe(
      `INSERT INTO hospital_settings (settingKey, settingValue, updatedAt)
       VALUES ('doctor_prescription_packages', ?, CURRENT_TIMESTAMP)
       ON DUPLICATE KEY UPDATE settingValue = VALUES(settingValue), updatedAt = CURRENT_TIMESTAMP`,
      JSON.stringify(updated)
    );

    return NextResponse.json({ success: true, data: newPackage, all: updated });
  } catch (error: any) {
    console.error('Error saving doctor package:', error);
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}

async function _hms_DELETE(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const id = searchParams.get('id');

    if (!id) {
      return NextResponse.json({ success: false, error: 'Package ID required' }, { status: 400 });
    }

    const row: any = await (prisma as any).$queryRawUnsafe(
      `SELECT settingValue FROM hospital_settings WHERE settingKey = 'doctor_prescription_packages' LIMIT 1`
    );

    let currentList: any[] = [];
    if (row && row.length > 0 && row[0].settingValue) {
      try {
        currentList = JSON.parse(row[0].settingValue);
        if (!Array.isArray(currentList)) currentList = [];
      } catch {}
    }

    const updated = currentList.filter((p: any) => p.id !== id);

    await (prisma as any).$executeRawUnsafe(
      `INSERT INTO hospital_settings (settingKey, settingValue, updatedAt)
       VALUES ('doctor_prescription_packages', ?, CURRENT_TIMESTAMP)
       ON DUPLICATE KEY UPDATE settingValue = VALUES(settingValue), updatedAt = CURRENT_TIMESTAMP`,
      JSON.stringify(updated)
    );

    return NextResponse.json({ success: true, message: 'Package deleted successfully', all: updated });
  } catch (error: any) {
    console.error('Error deleting doctor package:', error);
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}

// Role-based authorization wrappers [C1, C2]
export const GET = withAuth(_hms_GET, '*');
export const POST = withAuth(_hms_POST, ['ADMIN', 'DOCTOR', 'NURSE', 'CONSULTANT']);
export const DELETE = withAuth(_hms_DELETE, ['ADMIN', 'DOCTOR', 'NURSE', 'CONSULTANT']);
