import { withAuth } from '@/lib/api-auth';
import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';

// Get items for an admission
async function _hms_GET(request: Request, { params }: { params: { id: string } }) {
    try {
        const items = await prisma.iPItem.findMany({
            where: { admissionId: params.id },
            orderBy: { createdAt: 'desc' }
        });

        // Also fetch returns
        const returns = await prisma.iPReturn.findMany({
            where: { admissionId: params.id },
            orderBy: { createdAt: 'desc' }
        });

        return NextResponse.json({ items, returns });
    } catch (error) {
        return NextResponse.json({ error: 'Failed to fetch items' }, { status: 500 });
    }
}

// Issue an item
async function _hms_POST(request: Request, { params }: { params: { id: string } }) {
    try {
        const body = await request.json();
        const { type } = body; // 'ISSUE' or 'RETURN'

        if (type === 'RETURN') {
            const { itemName, quantity, returnedTo, notes } = body;
            const itemReturn = await prisma.iPReturn.create({
                data: {
                    admissionId: params.id,
                    itemName,
                    quantity: Number(quantity),
                    returnDate: new Date(),
                    returnedTo,
                    notes
                }
            });
            return NextResponse.json(itemReturn);
        } else {
            const { itemName, quantity, issuedBy, notes } = body;
            const item = await prisma.iPItem.create({
                data: {
                    admissionId: params.id,
                    itemName,
                    quantity: Number(quantity),
                    issuedDate: new Date(),
                    issuedBy,
                    notes
                }
            });
            return NextResponse.json(item);
        }
    } catch (error) {
        return NextResponse.json({ error: 'Failed to process item' }, { status: 500 });
    }
}

// Role-based authorization wrappers [C1, C2]
export const GET = withAuth(_hms_GET, '*');
export const POST = withAuth(_hms_POST, ['ADMIN', 'DOCTOR', 'NURSE', 'CONSULTANT', 'WARD_MANAGEMENT', 'CASHIER']);
