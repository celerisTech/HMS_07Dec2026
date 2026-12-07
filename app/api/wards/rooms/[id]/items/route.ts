import { withAuth } from '@/lib/api-auth';
import { NextRequest, NextResponse } from 'next/server';
import { PrismaClient } from 'prisma-client-custom';

const prisma = new PrismaClient();

// GET: Fetch all room items for a specific room
async function _hms_GET(
    request: NextRequest,
    { params }: { params: { id: string } }
) {
    try {
        const roomId = params.id;

        const roomItems = await prisma.roomItemAssignment.findMany({
            where: { roomId },
            include: {
                item: true,
            },
            orderBy: { createdAt: 'asc' },
        });

        return NextResponse.json(roomItems);
    } catch (error) {
        console.error('Error fetching room items:', error);
        return NextResponse.json(
            { error: 'Failed to fetch room items' },
            { status: 500 }
        );
    }
}

// POST: Add or update an item to a room
async function _hms_POST(
    request: NextRequest,
    { params }: { params: { id: string } }
) {
    try {
        const roomId = params.id;
        const body = await request.json();
        const { itemName, quantity, status, notes } = body;

        // Check if the room exists
        const room = await prisma.room.findUnique({
            where: { id: roomId },
        });

        if (!room) {
            return NextResponse.json(
                { error: 'Room not found' },
                { status: 404 }
            );
        }

        // Find or create the room item type
        let roomItem = await prisma.roomItem.findFirst({
            where: { itemName },
        });

        if (!roomItem) {
            roomItem = await prisma.roomItem.create({
                data: { itemName },
            });
        }

        // Check if this item is already assigned to the room
        const existingAssignment = await prisma.roomItemAssignment.findUnique({
            where: {
                roomId_itemId: {
                    roomId,
                    itemId: roomItem.id,
                },
            },
        });

        let assignment;
        if (existingAssignment) {
            // Update existing assignment
            assignment = await prisma.roomItemAssignment.update({
                where: { id: existingAssignment.id },
                data: {
                    quantity: quantity || existingAssignment.quantity,
                    status: status || existingAssignment.status,
                    notes: notes !== undefined ? notes : existingAssignment.notes,
                },
                include: {
                    item: true,
                },
            });
        } else {
            // Create new assignment
            assignment = await prisma.roomItemAssignment.create({
                data: {
                    roomId,
                    itemId: roomItem.id,
                    quantity: quantity || 1,
                    status: status || 'GOOD',
                    notes,
                },
                include: {
                    item: true,
                },
            });
        }

        return NextResponse.json(assignment, { status: 201 });
    } catch (error) {
        console.error('Error adding room item:', error);
        return NextResponse.json(
            { error: 'Failed to add room item' },
            { status: 500 }
        );
    }
}

// Role-based authorization wrappers [C1, C2]
export const GET = withAuth(_hms_GET, '*');
export const POST = withAuth(_hms_POST, ['ADMIN', 'NURSE', 'WARD_MANAGEMENT']);
