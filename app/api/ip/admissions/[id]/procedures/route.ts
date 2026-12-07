import { withAuth } from '@/lib/api-auth';
import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';

async function _hms_GET(request: Request, { params }: { params: { id: string } }) {
    try {
        const procedures = await prisma.iPProcedure.findMany({
            where: { admissionId: params.id },
            orderBy: { procedureDate: 'desc' }
        });
        return NextResponse.json(procedures);
    } catch (error: any) {
        console.error('Error fetching procedures:', error);
        return NextResponse.json({ error: 'Failed to fetch procedures', details: error.message }, { status: 500 });
    }
}

async function _hms_POST(request: Request, { params }: { params: { id: string } }) {
    try {
        const body = await request.json();
        const { procedureName, procedureCode, procedureDate, performedBy, cost, notes, status } = body;

        const procedure = await prisma.iPProcedure.create({
            data: {
                admissionId: params.id,
                procedureName,
                procedureCode,
                procedureDate: new Date(procedureDate),
                performedBy,
                cost: cost ? Number(cost) : undefined,
                status: status || 'COMPLETED',
                notes
            }
        });
        return NextResponse.json(procedure);
    } catch (error) {
        return NextResponse.json({ error: 'Failed to record procedure' }, { status: 500 });
    }
}

// Role-based authorization wrappers [C1, C2]
export const GET = withAuth(_hms_GET, '*');
export const POST = withAuth(_hms_POST, ['ADMIN', 'DOCTOR', 'NURSE', 'CONSULTANT', 'WARD_MANAGEMENT', 'CASHIER']);
