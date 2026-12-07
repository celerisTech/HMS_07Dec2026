import { withAuth } from '@/lib/api-auth';
import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/prisma';

async function _hms_GET(
    request: NextRequest,
    { params }: { params: { id: string } }
) {
    try {
        const id = params.id;
        const res: any[] = await prisma.$queryRawUnsafe(
            'SELECT * FROM surgery_packages WHERE id = ? LIMIT 1',
            id
        );

        if (!res || res.length === 0) {
            return NextResponse.json({ success: false, error: 'Surgery package not found' }, { status: 404 });
        }

        return NextResponse.json({ success: true, data: res[0] });
    } catch (error: any) {
        console.error('Error fetching surgery package:', error);
        return NextResponse.json({ success: false, error: 'Failed to fetch surgery package' }, { status: 500 });
    }
}

async function _hms_PUT(
    request: NextRequest,
    { params }: { params: { id: string } }
) {
    try {
        const id = params.id;
        const body = await request.json();
        const {
            packageName,
            category,
            packagePrice,
            includedDays,
            includedRoomType,
            includedConsumablesLimit,
            includedMedicinesLimit,
            inclusions,
            exclusions,
            description,
            isActive
        } = body;

        const priceNum = parseFloat(packagePrice?.toString() || '0');
        const daysNum = parseInt(includedDays?.toString() || '1') || 1;
        const consLimit = parseFloat(includedConsumablesLimit?.toString() || '0') || 0;
        const medsLimit = parseFloat(includedMedicinesLimit?.toString() || '0') || 0;
        const activeVal = isActive ? 1 : 0;

        await prisma.$executeRawUnsafe(
            `UPDATE surgery_packages SET
                packageName = ?,
                category = ?,
                packagePrice = ?,
                includedDays = ?,
                includedRoomType = ?,
                includedConsumablesLimit = ?,
                includedMedicinesLimit = ?,
                inclusions = ?,
                exclusions = ?,
                description = ?,
                isActive = ?,
                updatedAt = NOW()
            WHERE id = ?`,
            packageName,
            category,
            priceNum,
            daysNum,
            includedRoomType || 'General Ward',
            consLimit,
            medsLimit,
            inclusions || '',
            exclusions || '',
            description || '',
            activeVal,
            id
        );

        return NextResponse.json({ success: true, message: 'Surgery package updated successfully' });
    } catch (error: any) {
        console.error('Error updating surgery package:', error);
        return NextResponse.json({ success: false, error: error?.message || 'Failed to update package' }, { status: 500 });
    }
}

async function _hms_DELETE(
    request: NextRequest,
    { params }: { params: { id: string } }
) {
    try {
        const id = params.id;
        await prisma.$executeRawUnsafe('DELETE FROM surgery_packages WHERE id = ?', id);
        return NextResponse.json({ success: true, message: 'Surgery package deleted successfully' });
    } catch (error: any) {
        console.error('Error deleting surgery package:', error);
        return NextResponse.json({ success: false, error: 'Failed to delete surgery package' }, { status: 500 });
    }
}

// Role-based authorization wrappers [C1, C2]
export const GET = withAuth(_hms_GET, '*');
export const PUT = withAuth(_hms_PUT, ['ADMIN', 'CASHIER', 'BILLING_CLERK', 'DOCTOR']);
export const DELETE = withAuth(_hms_DELETE, ['ADMIN', 'CASHIER', 'BILLING_CLERK', 'DOCTOR']);
