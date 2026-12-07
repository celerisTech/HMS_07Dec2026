import { withAuth } from '@/lib/api-auth';
import { NextRequest, NextResponse } from 'next/server';
export const dynamic = 'force-dynamic';
import prisma from '@/lib/prisma';
import { EXCEL_DIAGNOSTIC_CATALOG } from '@/lib/data/excelDiagnosticCatalog';

async function _hms_POST(request: NextRequest) {
    try {
        let insertedCount = 0;
        let updatedCount = 0;

        for (const [category, testList] of Object.entries(EXCEL_DIAGNOSTIC_CATALOG)) {
            for (const testDef of testList) {
                const paramsJson = JSON.stringify(testDef.parameters);

                // Check if test exists
                const existing: any[] = await prisma.$queryRawUnsafe(
                    'SELECT id, testName, category, parameters, price FROM diagnostic_tests WHERE LOWER(testName) = LOWER(?) AND LOWER(category) = LOWER(?) LIMIT 1',
                    testDef.testName, testDef.category
                );

                if (existing.length === 0) {
                    const id = crypto.randomUUID();
                    await prisma.$executeRawUnsafe(
                        'INSERT INTO diagnostic_tests (id, code, testName, category, section, specimen, method, price, parameters, createdAt, updatedAt) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)',
                        id,
                        testDef.code || null,
                        testDef.testName,
                        testDef.category,
                        testDef.section,
                        testDef.specimen,
                        null,
                        testDef.defaultPrice,
                        paramsJson
                    );
                    insertedCount++;
                } else {
                    // If exists but parameters are empty or fewer, update with the standard Excel parameters
                    const currentParams = existing[0].parameters;
                    let shouldUpdateParams = false;
                    if (!currentParams || currentParams.length < 10) {
                        shouldUpdateParams = true;
                    }
                    if (shouldUpdateParams) {
                        await prisma.$executeRawUnsafe(
                            'UPDATE diagnostic_tests SET parameters = ?, section = ?, specimen = ?, updatedAt = CURRENT_TIMESTAMP WHERE id = ?',
                            paramsJson, testDef.section, testDef.specimen, existing[0].id
                        );
                        updatedCount++;
                    }
                }
            }
        }

        return NextResponse.json({
            success: true,
            message: `Synced Excel catalog: ${insertedCount} new tests created, ${updatedCount} tests updated with parameters.`,
            insertedCount,
            updatedCount
        });
    } catch (error: any) {
        console.error('Error seeding excel diagnostic tests:', error);
        return NextResponse.json({ success: false, error: error.message || 'Failed to seed excel diagnostics' }, { status: 500 });
    }
}

export const POST = withAuth(_hms_POST, ['ADMIN']);
