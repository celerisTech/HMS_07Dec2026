import { withAuth } from '@/lib/api-auth';
import { NextRequest, NextResponse } from 'next/server';
export const dynamic = 'force-dynamic';
import prisma from '@/lib/prisma';
import { serverCache } from '@/lib/services/server-cache.service';

function invalidateMasterDiagnosticsCache() {
    serverCache.invalidatePrefix('master:diagnostics');
}

function parseTestRecord(test: any) {
    if (!test) return test;
    let parsedParams = null;
    if (test.parameters) {
        if (typeof test.parameters === 'string') {
            try {
                parsedParams = JSON.parse(test.parameters);
            } catch {
                parsedParams = [];
            }
        } else {
            parsedParams = test.parameters;
        }
    }
    return {
        ...test,
        subCategory: test.subCategory || null,
        section: test.section || 'LABORATORY',
        specimen: test.specimen || 'BLOOD',
        parameters: parsedParams
    };
}

async function _hms_GET(request: NextRequest) {
    try {
        const searchParams = request.nextUrl.searchParams;
        const category = searchParams.get('category');
        const search = searchParams.get('search');
        const forceFresh = searchParams.get('fresh') === 'true';

        // Default query without filters is heavily used across pages (L1 + Redis cached)
        const isDefault = !category && !search;
        if (isDefault) {
            const responsePayload = await serverCache.getOrSet(
                'master:diagnostics:all',
                async () => {
                    const rawTests: any[] = await prisma.$queryRawUnsafe(
                        'SELECT id, code, testName, category, subCategory, section, specimen, method, price, parameters, createdAt, updatedAt FROM diagnostic_tests ORDER BY category ASC, testName ASC'
                    );
                    return { success: true, data: rawTests.map(parseTestRecord) };
                },
                { freshTtlMs: 120_000, staleTtlMs: 600_000, forceFresh }
            );
            return NextResponse.json(responsePayload);
        }

        let query = 'SELECT id, code, testName, category, subCategory, section, specimen, method, price, parameters, createdAt, updatedAt FROM diagnostic_tests WHERE 1=1';
        const params: any[] = [];

        if (category) {
            params.push(category);
            query += ` AND category = ?`;
        }

        if (search) {
            params.push(`%${search}%`);
            query += ` AND (testName LIKE ? OR category LIKE ? OR subCategory LIKE ? OR code LIKE ? OR section LIKE ?)`;
            params.push(`%${search}%`);
            params.push(`%${search}%`);
            params.push(`%${search}%`);
            params.push(`%${search}%`);
        }

        query += ' ORDER BY category ASC, testName ASC';

        const rawTests: any[] = await prisma.$queryRawUnsafe(query, ...params);
        const tests = rawTests.map(parseTestRecord);
        const responsePayload = { success: true, data: tests };

        return NextResponse.json(responsePayload);
    } catch (error: any) {
        console.error('Error fetching diagnostic tests Master:', error);
        return NextResponse.json({ success: false, error: 'Failed to fetch diagnostic tests' }, { status: 500 });
    }
}

async function _hms_POST(request: NextRequest) {
    try {
        const body = await request.json();
        const { code, testName, category, subCategory, section, specimen, method, price, parameters } = body;

        const trimmedName = String(testName || '').trim();
        const trimmedCategory = String(category || '').trim();
        const trimmedSubCategory = subCategory ? String(subCategory).trim() : null;
        const trimmedCode = code ? String(code).trim().toUpperCase() : null;
        const trimmedSection = section ? String(section).trim().toUpperCase() : 'LABORATORY';
        const trimmedSpecimen = specimen ? String(specimen).trim().toUpperCase() : 'BLOOD';
        const trimmedMethod = method ? String(method).trim() : null;

        if (!trimmedName || !trimmedCategory || price === undefined || price === null || price === '') {
            return NextResponse.json({ success: false, error: 'Test name, category, and price are required' }, { status: 400 });
        }

        const priceVal = parseFloat(price.toString());
        if (isNaN(priceVal) || priceVal < 0) {
            return NextResponse.json({ success: false, error: 'Please enter a valid non-negative price' }, { status: 400 });
        }

        // Check if duplicate test already exists under this category
        const existing: any[] = await prisma.$queryRawUnsafe(
            'SELECT id, testName, category, price FROM diagnostic_tests WHERE LOWER(testName) = LOWER(?) AND LOWER(category) = LOWER(?) LIMIT 1',
            trimmedName, trimmedCategory
        );

        if (existing.length > 0) {
            return NextResponse.json({
                success: false,
                error: `Test "${existing[0].testName}" already exists in the "${existing[0].category}" category (Price: ₹${existing[0].price}). You can edit its details directly in the list.`
            }, { status: 409 });
        }

        const id = crypto.randomUUID();
        const paramsJson = parameters ? (typeof parameters === 'string' ? parameters : JSON.stringify(parameters)) : null;

        await prisma.$executeRawUnsafe(
            'INSERT INTO diagnostic_tests (id, code, testName, category, subCategory, section, specimen, method, price, parameters, createdAt, updatedAt) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)',
            id, trimmedCode, trimmedName, trimmedCategory, trimmedSubCategory, trimmedSection, trimmedSpecimen, trimmedMethod, priceVal, paramsJson
        );

        invalidateMasterDiagnosticsCache();

        return NextResponse.json({
            success: true,
            data: {
                id,
                code: trimmedCode,
                testName: trimmedName,
                category: trimmedCategory,
                subCategory: trimmedSubCategory,
                section: trimmedSection,
                specimen: trimmedSpecimen,
                method: trimmedMethod,
                price: priceVal,
                parameters: parameters ? (typeof parameters === 'string' ? JSON.parse(parameters) : parameters) : null
            }
        });
    } catch (error: any) {
        console.error('Error creating diagnostic test:', error);
        const errMsg = String(error?.message || '');
        if (errMsg.includes('Duplicate entry') || errMsg.includes('1062') || error?.code === 'P2002') {
            return NextResponse.json({
                success: false,
                error: 'A diagnostic test with this name already exists in this category.'
            }, { status: 409 });
        }
        return NextResponse.json({
            success: false,
            error: error?.message || 'Failed to create diagnostic test'
        }, { status: 500 });
    }
}

// Role-based authorization wrappers [C1, C2]
export const GET = withAuth(_hms_GET, '*');
export const POST = withAuth(_hms_POST, ['ADMIN']);
