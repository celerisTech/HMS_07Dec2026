import { withAuth } from '@/lib/api-auth';
import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/prisma';

async function _hms_PATCH(request: NextRequest, { params }: { params: { id: string } }) {
    try {
        const body = await request.json();
        const { code, testName, category, subCategory, section, specimen, method, price, parameters } = body;

        const updates: string[] = [];
        const values: any[] = [];

        if (code !== undefined) {
            values.push(code ? String(code).trim().toUpperCase() : null);
            updates.push(`code = ?`);
        }
        if (testName !== undefined) {
            values.push(String(testName).trim());
            updates.push(`testName = ?`);
        }
        if (category !== undefined) {
            values.push(String(category).trim());
            updates.push(`category = ?`);
        }
        if (subCategory !== undefined) {
            values.push(subCategory ? String(subCategory).trim() : null);
            updates.push(`subCategory = ?`);
        }
        if (section !== undefined) {
            values.push(String(section).trim().toUpperCase());
            updates.push(`section = ?`);
        }
        if (specimen !== undefined) {
            values.push(String(specimen).trim().toUpperCase());
            updates.push(`specimen = ?`);
        }
        if (method !== undefined) {
            values.push(method ? String(method).trim() : null);
            updates.push(`method = ?`);
        }
        if (price !== undefined) {
            values.push(parseFloat(price.toString()));
            updates.push(`price = ?`);
        }
        if (parameters !== undefined) {
            const paramsJson = parameters ? (typeof parameters === 'string' ? parameters : JSON.stringify(parameters)) : null;
            values.push(paramsJson);
            updates.push(`parameters = ?`);
        }

        if (updates.length === 0) {
            return NextResponse.json({ success: false, error: 'No fields to update' }, { status: 400 });
        }

        values.push(params.id);
        const query = `UPDATE diagnostic_tests SET ${updates.join(', ')}, updatedAt = NOW() WHERE id = ?`;

        await prisma.$executeRawUnsafe(query, ...values);

        return NextResponse.json({ success: true, message: 'Updated successfully' });
    } catch (error: any) {
        console.error('Error updating diagnostic test:', error);
        return NextResponse.json({ success: false, error: 'Failed to update diagnostic test' }, { status: 500 });
    }
}

async function _hms_DELETE(request: NextRequest, { params }: { params: { id: string } }) {
    try {
        await prisma.$executeRawUnsafe(
            'DELETE FROM diagnostic_tests WHERE id = ?',
            params.id
        );

        return NextResponse.json({ success: true, message: 'Test deleted successfully' });
    } catch (error: any) {
        console.error('Error deleting diagnostic test:', error);
        return NextResponse.json({ success: false, error: 'Failed to delete diagnostic test' }, { status: 500 });
    }
}

// Role-based authorization wrappers [C1, C2]
export const PATCH = withAuth(_hms_PATCH, ['ADMIN']);
export const DELETE = withAuth(_hms_DELETE, ['ADMIN']);
