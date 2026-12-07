import { withAuth } from '@/lib/api-auth';
import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { getSession } from '@/lib/session';

// POST - Create or update OP visit billing items
async function _hms_POST(request: NextRequest) {
    try {
        const body = await request.json();
        const { opVisitId, items, doctorId } = body;

        if (!opVisitId || !items || !Array.isArray(items) || items.length === 0) {
            return NextResponse.json(
                {
                    success: false,
                    error: 'Missing required fields: opVisitId and items are required',
                },
                { status: 400 }
            );
        }

        // Check if visit exists
        const visit = await prisma.oPVisit.findUnique({
            where: { id: opVisitId },
            select: { id: true, patientId: true },
        });

        if (!visit) {
            return NextResponse.json(
                {
                    success: false,
                    error: 'OP Visit not found',
                },
                { status: 404 }
            );
        }

        // Update doctor if provided
        if (doctorId) {
            await prisma.oPVisit.update({
                where: { id: opVisitId },
                data: { doctorId },
            });
        }

        // Delete existing billing items for this visit using raw SQL
        await prisma.$executeRawUnsafe(
            'DELETE FROM op_billing_items WHERE opVisitId = ?',
            opVisitId
        );

        // Create new billing items using raw SQL
        const now = new Date();
        const billingItems = [];

        // Get current user session
        const session = await getSession();
        const userId = session?.id || null;

        for (const item of items) {
            const itemId = crypto.randomUUID();
            await prisma.$executeRawUnsafe(
                `INSERT INTO op_billing_items 
        (id, opVisitId, description, amount, paymentMode, createdAt, updatedAt, userId)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
                itemId,
                opVisitId,
                item.description,
                parseFloat(item.amount),
                item.paymentMode,
                now,
                now,
                userId  // Use logged-in user's ID
            );

            billingItems.push({
                id: itemId,
                opVisitId,
                description: item.description,
                amount: parseFloat(item.amount),
                paymentMode: item.paymentMode,
                createdAt: now,
                updatedAt: now,
            });
        }

        // Calculate total
        const total = billingItems.reduce((sum, item) => {
            return sum + parseFloat(item.amount.toString());
        }, 0);

        return NextResponse.json({
            success: true,
            data: {
                items: billingItems,
                total,
            },
        });
    } catch (error: any) {
        console.error('Error creating/updating billing items:', error);
        return NextResponse.json(
            {
                success: false,
                error: error?.message || 'Failed to create/update billing items',
            },
            { status: 500 }
        );
    }
}

// Role-based authorization wrappers [C1, C2]
export const POST = withAuth(_hms_POST, ['ADMIN', 'DOCTOR', 'NURSE', 'FRONT_DESK', 'RECEPTIONIST', 'CASHIER', 'BILLING_CLERK']);
