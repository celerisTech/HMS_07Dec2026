import { withAuth } from '@/lib/api-auth';
import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';

async function _hms_GET(request: Request, { params }: { params: { id: string } }) {
    try {
        console.log(`[IP Diagnostics] Fetching orders for admission: ${params.id}`);
        const adm = await prisma.admission.findUnique({ where: { id: params.id }, select: { patientId: true } });
        const orders = await prisma.diagnosticOrder.findMany({
            where: adm?.patientId ? { OR: [{ admissionId: params.id }, { patientId: adm.patientId, status: { not: 'CANCELLED' } }] } : { admissionId: params.id },
            include: {
                items: true,
                doctor: true
            },
            orderBy: { createdAt: 'desc' }
        });
        return NextResponse.json(orders);
    } catch (error: any) {
        console.error('Error fetching IP diagnostics:', error.message || error);
        return NextResponse.json({
            error: 'Failed to fetch diagnostics',
            details: error.message
        }, { status: 500 });
    }
}

async function _hms_POST(request: Request, { params }: { params: { id: string } }) {
    try {
        const body = await request.json();
        const { patientId, doctorId, items, notes } = body;

        console.log(`[IP Diagnostics] Placing order for admission: ${params.id}`, { patientId, doctorId, itemCount: items?.length });

        if (!items || !Array.isArray(items)) {
            return NextResponse.json({ error: 'Invalid items data' }, { status: 400 });
        }

        const admission = await prisma.admission.findUnique({
            where: { id: params.id },
            include: { patient: true, doctor: true }
        });

        if (!admission) {
            return NextResponse.json({ error: 'Admission not found' }, { status: 404 });
        }

        // Use provided IDs or fall back to admission defaults
        const finalPatientId = patientId || admission.patientId;
        const finalDoctorId = doctorId || admission.doctorId;

        if (!finalDoctorId) {
            return NextResponse.json({ error: 'No attending doctor assigned to this admission' }, { status: 400 });
        }

        // Fetch dynamic prices from the Master table via raw SQL
        let priceMap = new Map<string, number>();
        let categoryMap = new Map<string, number>();
        try {
            const testMaster = await prisma.$queryRawUnsafe('SELECT testName, category, price FROM diagnostic_tests');
            if (testMaster && Array.isArray(testMaster)) {
                testMaster.forEach((t: any) => {
                    const price = Number(t.price);
                    priceMap.set(t.testName, price);
                    if (!categoryMap.has(t.category)) {
                        categoryMap.set(t.category, price);
                    }
                });
            }
        } catch (e) {
            console.warn('Could not load diagnostic pricing master:', e);
        }

        let calculatedTotal = 0;
        const itemsWithPrices = items.map((item: any) => {
            const cost = priceMap.get(item.bodyPart) || priceMap.get(item.scanType) || categoryMap.get(item.scanType) || item.cost || 0;
            calculatedTotal += cost;
            return {
                bodyPart: item.bodyPart || 'General',
                scanType: item.scanType || 'Generic',
                cost: cost,
                status: 'PENDING'
            };
        });

        const order = await prisma.diagnosticOrder.create({
            data: {
                admissionId: params.id,
                patientId: finalPatientId,
                doctorId: finalDoctorId,
                notes: notes || '',
                status: 'PENDING_PAYMENT',
                items: {
                    create: itemsWithPrices
                }
            },
            include: {
                items: true
            }
        });

        return NextResponse.json({
            order,
            message: 'Diagnostic order created and approved for technician fulfillment'
        });
    } catch (error: any) {
        console.error('Error creating IP diagnostic order:', error.message || error);
        return NextResponse.json({
            error: 'Failed to create diagnostic order',
            details: error.message
        }, { status: 500 });
    }
}

// Role-based authorization wrappers [C1, C2]
export const GET = withAuth(_hms_GET, '*');
export const POST = withAuth(_hms_POST, ['ADMIN', 'DOCTOR', 'NURSE', 'CONSULTANT', 'WARD_MANAGEMENT', 'CASHIER']);
