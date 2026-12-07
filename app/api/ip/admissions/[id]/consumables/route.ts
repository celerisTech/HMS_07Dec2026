import { withAuth } from '@/lib/api-auth';
import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';

async function _hms_GET(request: Request, { params }: { params: { id: string } }) {
    try {
        const consumables = await prisma.iPConsumable.findMany({
            where: { admissionId: params.id },
            orderBy: { createdAt: 'desc' }
        });
        return NextResponse.json(consumables);
    } catch (error) {
        return NextResponse.json({ error: 'Failed to fetch consumables' }, { status: 500 });
    }
}

async function _hms_POST(request: Request, { params }: { params: { id: string } }) {
    try {
        const body = await request.json();
        const { itemName, quantity, unitCost, notes } = body;

        const totalCost = Number(quantity) * Number(unitCost);

        const consumable = await prisma.iPConsumable.create({
            data: {
                admissionId: params.id,
                itemName,
                quantity: Number(quantity),
                unitCost: Number(unitCost),
                totalCost,
                dateUsed: new Date(),
                notes
            }
        });
        return NextResponse.json(consumable);
    } catch (error) {
        return NextResponse.json({ error: 'Failed to record consumable' }, { status: 500 });
    }
}

// Role-based authorization wrappers [C1, C2]
export const GET = withAuth(_hms_GET, '*');
export const POST = withAuth(_hms_POST, ['ADMIN', 'DOCTOR', 'NURSE', 'CONSULTANT', 'WARD_MANAGEMENT', 'CASHIER']);
