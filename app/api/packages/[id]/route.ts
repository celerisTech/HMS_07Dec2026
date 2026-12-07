import { withAuth } from '@/lib/api-auth';
import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/prisma';

async function _hms_PUT(request: NextRequest, { params }: { params: { id: string } }) {
    try {
        const body = await request.json();
        const { packageName, category, price, testsIncluded, description, isActive } = body;

        const id = params.id;
        const updates: string[] = [];
        const values: any[] = [];

        if (packageName) {
            updates.push('packageName = ?');
            values.push(packageName);
        }
        if (category) {
            updates.push('category = ?');
            values.push(category);
        }
        if (price !== undefined) {
            updates.push('price = ?');
            values.push(parseFloat(price.toString()));
        }
        if (testsIncluded !== undefined) {
            updates.push('testsIncluded = ?');
            const str = Array.isArray(testsIncluded) ? testsIncluded.join(', ') : testsIncluded;
            values.push(str);
        }
        if (description !== undefined) {
            updates.push('description = ?');
            values.push(description);
        }
        if (isActive !== undefined) {
            updates.push('isActive = ?');
            values.push(isActive ? 1 : 0);
        }

        if (updates.length > 0) {
            values.push(id);
            await prisma.$executeRawUnsafe(
                `UPDATE medical_packages SET ${updates.join(', ')}, updatedAt = NOW() WHERE id = ?`,
                ...values
            );
        }

        // Also update diagnostic_tests if packageName, category or price changed
        const diagUpdates: string[] = [];
        const diagValues: any[] = [];
        if (packageName) {
            diagUpdates.push('testName = ?');
            diagValues.push(packageName);
        }
        if (category) {
            diagUpdates.push('category = ?');
            diagValues.push(category);
        }
        if (price !== undefined) {
            diagUpdates.push('price = ?');
            diagValues.push(parseFloat(price.toString()));
        }

        if (diagUpdates.length > 0) {
            diagValues.push(id);
            await prisma.$executeRawUnsafe(
                `UPDATE diagnostic_tests SET ${diagUpdates.join(', ')}, updatedAt = NOW() WHERE id = ?`,
                ...diagValues
            );
        }

        return NextResponse.json({ success: true, message: 'Package updated successfully' });
    } catch (error: any) {
        console.error('Error updating package:', error);
        return NextResponse.json({ success: false, error: 'Failed to update package' }, { status: 500 });
    }
}

async function _hms_DELETE(request: NextRequest, { params }: { params: { id: string } }) {
    try {
        const id = params.id;
        await prisma.$executeRawUnsafe('DELETE FROM medical_packages WHERE id = ?', id);
        await prisma.$executeRawUnsafe('DELETE FROM diagnostic_tests WHERE id = ?', id);

        return NextResponse.json({ success: true, message: 'Package deleted successfully' });
    } catch (error: any) {
        console.error('Error deleting package:', error);
        return NextResponse.json({ success: false, error: 'Failed to delete package' }, { status: 500 });
    }
}

// Role-based authorization wrappers [C1, C2]
export const PUT = withAuth(_hms_PUT, ['ADMIN', 'CASHIER', 'BILLING_CLERK', 'DOCTOR']);
export const DELETE = withAuth(_hms_DELETE, ['ADMIN', 'CASHIER', 'BILLING_CLERK', 'DOCTOR']);
