import { withAuth } from '@/lib/api-auth';
import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { updateOPVisitStatusSchema } from '@/lib/validations/op-visit';

async function _hms_PUT(
    request: NextRequest,
    { params }: { params: { id: string } }
) {
    try {
        const body = await request.json();
        const validatedData = updateOPVisitStatusSchema.parse(body);

        // Check if visit exists
        // Type assertion needed until Prisma client is regenerated
        const existingVisit = await prisma.oPVisit.findUnique({
            where: { id: params.id },
        });

        if (!existingVisit) {
            return NextResponse.json(
                { success: false, error: 'OP visit not found' },
                { status: 404 }
            );
        }

        // Update visit status
        // Type assertion needed until Prisma client is regenerated
        const visit = await prisma.oPVisit.update({
            where: { id: params.id },
            data: {
                status: validatedData.status,
                notes: validatedData.notes || existingVisit.notes,
            },
            include: {
                patient: {
                    select: {
                        id: true,
                        patientId: true,
                        firstName: true,
                        lastName: true,
                        phone: true,
                    },
                },
                doctor: {
                    select: {
                        id: true,
                        employeeCode: true,
                        firstName: true,
                        lastName: true,
                        specialization: true,
                    },
                },
            },
        });

        return NextResponse.json({
            success: true,
            data: visit,
            message: 'Visit status updated successfully',
        });
    } catch (error: any) {
        console.error('Error updating visit status:', error);

        if (error?.name === 'ZodError') {
            return NextResponse.json(
                {
                    success: false,
                    error: 'Validation error',
                    details: error.errors,
                },
                { status: 400 }
            );
        }

        return NextResponse.json(
            {
                success: false,
                error: error?.message || 'Failed to update visit status',
            },
            { status: 500 }
        );
    }
}

// Role-based authorization wrappers [C1, C2]
export const PUT = withAuth(_hms_PUT, ['ADMIN', 'DOCTOR', 'NURSE', 'FRONT_DESK', 'RECEPTIONIST', 'CASHIER', 'BILLING_CLERK']);
