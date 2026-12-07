import { withAuth } from '@/lib/api-auth';
import { NextRequest, NextResponse } from 'next/server';
import { PrismaClient } from 'prisma-client-custom';

const prisma = new PrismaClient();

// GET: Fetch all available room item types
async function _hms_GET() {
    try {
        const items = await prisma.roomItem.findMany({
            orderBy: { itemName: 'asc' },
        });

        return NextResponse.json(items);
    } catch (error) {
        console.error('Error fetching room items:', error);
        return NextResponse.json(
            { error: 'Failed to fetch room items' },
            { status: 500 }
        );
    }
}

// POST: Create a new room item type
async function _hms_POST(request: NextRequest) {
    try {
        const body = await request.json();
        const { itemName, description } = body;

        if (!itemName) {
            return NextResponse.json(
                { error: 'Item name is required' },
                { status: 400 }
            );
        }

        // Check if item already exists
        const existing = await prisma.roomItem.findFirst({
            where: { itemName },
        });

        if (existing) {
            return NextResponse.json(
                { error: 'Item already exists' },
                { status: 400 }
            );
        }

        const item = await prisma.roomItem.create({
            data: {
                itemName,
                description,
            },
        });

        return NextResponse.json(item, { status: 201 });
    } catch (error) {
        console.error('Error creating room item:', error);
        return NextResponse.json(
            { error: 'Failed to create room item' },
            { status: 500 }
        );
    }
}

// Role-based authorization wrappers [C1, C2]
export const GET = withAuth(_hms_GET, '*');
export const POST = withAuth(_hms_POST, ['ADMIN', 'NURSE', 'WARD_MANAGEMENT']);
