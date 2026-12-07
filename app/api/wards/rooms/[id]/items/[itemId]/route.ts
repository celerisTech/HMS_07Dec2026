import { withAuth } from '@/lib/api-auth';
import { NextRequest, NextResponse } from 'next/server';
import { PrismaClient } from 'prisma-client-custom';

const prisma = new PrismaClient();

// DELETE: Remove an item assignment from a room
async function _hms_DELETE(
    request: NextRequest,
    { params }: { params: { id: string; itemId: string } }
) {
    try {
        const { id: roomId, itemId } = params;

        // Find the assignment
        const assignment = await prisma.roomItemAssignment.findFirst({
            where: {
                roomId,
                id: itemId,
            },
        });

        if (!assignment) {
            return NextResponse.json(
                { error: 'Item assignment not found' },
                { status: 404 }
            );
        }

        // Delete the assignment
        await prisma.roomItemAssignment.delete({
            where: { id: assignment.id },
        });

        return NextResponse.json(
            { message: 'Item removed successfully' },
            { status: 200 }
        );
    } catch (error) {
        console.error('Error deleting room item:', error);
        return NextResponse.json(
            { error: 'Failed to delete room item' },
            { status: 500 }
        );
    }
}

// PATCH: Update an item assignment
async function _hms_PATCH(
    request: NextRequest,
    { params }: { params: { id: string; itemId: string } }
) {
    try {
        const { id: roomId, itemId } = params;
        const body = await request.json();
        const { quantity, status, notes } = body;

        // Find the assignment
        const assignment = await prisma.roomItemAssignment.findFirst({
            where: {
                roomId,
                id: itemId,
            },
        });

        if (!assignment) {
            return NextResponse.json(
                { error: 'Item assignment not found' },
                { status: 404 }
            );
        }

        // Update the assignment
        const updated = await prisma.roomItemAssignment.update({
            where: { id: assignment.id },
            data: {
                quantity: quantity !== undefined ? quantity : assignment.quantity,
                status: status || assignment.status,
                notes: notes !== undefined ? notes : assignment.notes,
            },
            include: {
                item: true,
            },
        });

        return NextResponse.json(updated);
    } catch (error) {
        console.error('Error updating room item:', error);
        return NextResponse.json(
            { error: 'Failed to update room item' },
            { status: 500 }
        );
    }
}

// Role-based authorization wrappers [C1, C2]
export const PATCH = withAuth(_hms_PATCH, ['ADMIN', 'NURSE', 'WARD_MANAGEMENT']);
export const DELETE = withAuth(_hms_DELETE, ['ADMIN', 'NURSE', 'WARD_MANAGEMENT']);
