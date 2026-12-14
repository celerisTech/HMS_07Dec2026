import { withAuth } from '@/lib/api-auth';
import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { ipServerCache } from '@/lib/services/ip-cache.service';

async function _hms_GET(
    request: NextRequest,
    { params }: { params: { id: string } }
) {
    try {
        const admissionId = params.id;

        const admRes: any[] = await prisma.$queryRawUnsafe(
            'SELECT id, surgeryPackageId, surgeryPackageName, surgeryPackagePrice FROM admissions WHERE id = ? LIMIT 1',
            admissionId
        );

        if (!admRes || admRes.length === 0) {
            return NextResponse.json({ success: false, error: 'Admission not found' }, { status: 404 });
        }

        const admission = admRes[0];
        let packageDetails = null;

        if (admission.surgeryPackageId) {
            const pkgRes: any[] = await prisma.$queryRawUnsafe(
                'SELECT * FROM surgery_packages WHERE id = ? LIMIT 1',
                admission.surgeryPackageId
            );
            if (pkgRes && pkgRes.length > 0) {
                packageDetails = pkgRes[0];
            }
        }

        return NextResponse.json({
            success: true,
            data: {
                surgeryPackageId: admission.surgeryPackageId,
                surgeryPackageName: admission.surgeryPackageName,
                surgeryPackagePrice: admission.surgeryPackagePrice ? parseFloat(admission.surgeryPackagePrice.toString()) : null,
                packageDetails
            }
        });
    } catch (error: any) {
        console.error('Error fetching admission surgery package:', error);
        return NextResponse.json({ success: false, error: 'Failed to fetch surgery package' }, { status: 500 });
    }
}

async function _hms_POST(
    request: NextRequest,
    { params }: { params: { id: string } }
) {
    try {
        const admissionId = params.id;
        const body = await request.json();
        const { surgeryPackageId } = body;

        if (!surgeryPackageId) {
            // Remove package from admission
            await prisma.$executeRawUnsafe(
                `UPDATE admissions 
                 SET surgeryPackageId = NULL, surgeryPackageName = NULL, surgeryPackagePrice = NULL 
                 WHERE id = ?`,
                admissionId
            );
            ipServerCache.invalidateBillingCalculation(admissionId);
            ipServerCache.invalidateAdmissionDetails(admissionId);
            return NextResponse.json({ success: true, message: 'Surgery package removed from admission' });
        }

        // Fetch package
        const pkgRes: any[] = await prisma.$queryRawUnsafe(
            'SELECT * FROM surgery_packages WHERE id = ? LIMIT 1',
            surgeryPackageId
        );

        if (!pkgRes || pkgRes.length === 0) {
            return NextResponse.json({ success: false, error: 'Selected surgery package not found' }, { status: 404 });
        }

        const pkg = pkgRes[0];
        const price = parseFloat(pkg.packagePrice.toString());

        await prisma.$executeRawUnsafe(
            `UPDATE admissions 
             SET surgeryPackageId = ?, surgeryPackageName = ?, surgeryPackagePrice = ? 
             WHERE id = ?`,
            pkg.id,
            pkg.packageName,
            price,
            admissionId
        );
        ipServerCache.invalidateBillingCalculation(admissionId);
        ipServerCache.invalidateAdmissionDetails(admissionId);

        return NextResponse.json({
            success: true,
            data: {
                surgeryPackageId: pkg.id,
                surgeryPackageName: pkg.packageName,
                surgeryPackagePrice: price,
                packageDetails: pkg
            },
            message: `Surgery package "${pkg.packageName}" applied at agreed price ₹${price.toLocaleString('en-IN')}`
        });
    } catch (error: any) {
        console.error('Error applying surgery package to admission:', error);
        return NextResponse.json({ success: false, error: error?.message || 'Failed to apply package' }, { status: 500 });
    }
}

// Role-based authorization wrappers [C1, C2]
export const GET = withAuth(_hms_GET, '*');
export const POST = withAuth(_hms_POST, ['ADMIN', 'DOCTOR', 'NURSE', 'CONSULTANT', 'WARD_MANAGEMENT', 'CASHIER']);
