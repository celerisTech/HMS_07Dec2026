import { withAuth } from '@/lib/api-auth';
export const dynamic = 'force-dynamic';
import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/prisma';

// Ensure table exists once per process lifetime
let tableEnsured = false;
async function ensureTable() {
    if (tableEnsured) return;
    try {
        await prisma.$executeRawUnsafe(`
            CREATE TABLE IF NOT EXISTS medical_packages (
                id VARCHAR(36) PRIMARY KEY,
                packageName VARCHAR(255) NOT NULL,
                category VARCHAR(100) NOT NULL,
                price DECIMAL(10,2) NOT NULL,
                testsIncluded TEXT,
                description TEXT,
                isActive BOOLEAN DEFAULT TRUE,
                createdAt DATETIME DEFAULT CURRENT_TIMESTAMP,
                updatedAt DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
            )
        `);
        tableEnsured = true;
    } catch (e) {
        tableEnsured = true;
    }
}

// In-memory cache for medical packages (30s TTL)
const packagesCache = new Map<string, { data: any; expiry: number }>();

function invalidatePackagesCache() {
    packagesCache.clear();
}

async function _hms_GET(request: NextRequest) {
    try {
        await ensureTable();
        const searchParams = request.nextUrl.searchParams;
        const cacheKey = searchParams.toString();
        const now = Date.now();
        const cached = packagesCache.get(cacheKey);
        if (cached && cached.expiry > now) {
            return NextResponse.json(cached.data);
        }

        const category = searchParams.get('category');
        const search = searchParams.get('search');

        let query = 'SELECT * FROM medical_packages WHERE 1=1';
        const params: any[] = [];

        if (category && category !== 'All') {
            params.push(category);
            query += ' AND category = ?';
        }

        if (search) {
            params.push(`%${search}%`);
            params.push(`%${search}%`);
            params.push(`%${search}%`);
            query += ' AND (packageName LIKE ? OR category LIKE ? OR testsIncluded LIKE ?)';
        }

        query += ' ORDER BY category ASC, packageName ASC';

        const packages: any[] = await prisma.$queryRawUnsafe(query, ...params);

        const payload = { success: true, data: packages };
        packagesCache.set(cacheKey, { data: payload, expiry: now + 30000 });

        return NextResponse.json(payload);
    } catch (error: any) {
        console.error('Error fetching medical packages:', error);
        return NextResponse.json({ success: false, error: 'Failed to fetch packages' }, { status: 500 });
    }
}

async function _hms_POST(request: NextRequest) {
    try {
        await ensureTable();
        const body = await request.json();
        const { packageName, category, price, testsIncluded, description, isActive = true } = body;

        if (!packageName || !category || price === undefined) {
            return NextResponse.json({ success: false, error: 'Package name, category and price are required' }, { status: 400 });
        }

        const id = crypto.randomUUID();
        const priceVal = parseFloat(price.toString());
        const testsIncStr = Array.isArray(testsIncluded) ? testsIncluded.join(', ') : (testsIncluded || '');
        const descStr = description || '';
        const activeVal = isActive ? 1 : 0;

        // 1. Insert into medical_packages
        await prisma.$executeRawUnsafe(
            `INSERT INTO medical_packages (id, packageName, category, price, testsIncluded, description, isActive, createdAt, updatedAt) 
             VALUES (?, ?, ?, ?, ?, ?, ?, NOW(), NOW())`,
            id, packageName, category, priceVal, testsIncStr, descStr, activeVal
        );

        // 2. Synchronize with diagnostic_tests so OP / IP Diagnostic requisition automatically picks it up!
        await prisma.$executeRawUnsafe(
            `INSERT INTO diagnostic_tests (id, testName, category, price, createdAt, updatedAt) 
             VALUES (?, ?, ?, ?, NOW(), NOW()) 
             ON DUPLICATE KEY UPDATE testName = VALUES(testName), category = VALUES(category), price = VALUES(price), updatedAt = NOW()`,
            id, packageName, category, priceVal
        );

        invalidatePackagesCache();

        return NextResponse.json({
            success: true,
            data: {
                id,
                packageName,
                category,
                price: priceVal,
                testsIncluded: testsIncStr,
                description: descStr,
                isActive: !!activeVal
            }
        });
    } catch (error: any) {
        console.error('Error creating medical package:', error);
        return NextResponse.json({ success: false, error: error?.message || 'Failed to create package' }, { status: 500 });
    }
}

// Role-based authorization wrappers [C1, C2]
export const GET = withAuth(_hms_GET, '*');
export const POST = withAuth(_hms_POST, ['ADMIN', 'CASHIER', 'BILLING_CLERK', 'DOCTOR']);
