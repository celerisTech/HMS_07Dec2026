import { withAuth } from '@/lib/api-auth';
export const dynamic = 'force-dynamic';
import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import crypto from 'crypto';

let tableEnsured = false;
async function ensureTable() {
    if (tableEnsured) return;
    try {
        await prisma.$executeRawUnsafe(`
            CREATE TABLE IF NOT EXISTS surgery_packages (
                id VARCHAR(36) PRIMARY KEY,
                packageName VARCHAR(255) NOT NULL,
                category VARCHAR(100) DEFAULT 'Ophthalmology',
                packagePrice DECIMAL(10,2) NOT NULL,
                includedDays INT DEFAULT 1,
                includedRoomType VARCHAR(100) DEFAULT 'General Ward',
                includedConsumablesLimit DECIMAL(10,2) DEFAULT 0,
                includedMedicinesLimit DECIMAL(10,2) DEFAULT 0,
                inclusions TEXT,
                exclusions TEXT,
                description TEXT,
                isActive BOOLEAN DEFAULT TRUE,
                createdAt DATETIME DEFAULT CURRENT_TIMESTAMP,
                updatedAt DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
            )
        `);
        tableEnsured = true;
    } catch {}
}

let cachedPackages: any = null;
let lastPackagesFetch = 0;
const PACKAGES_TTL = 30000; // 30s cache

async function _hms_GET(request: NextRequest) {
    try {
        const searchParams = request.nextUrl.searchParams;
        const category = searchParams.get('category');
        const search = searchParams.get('search');
        const activeOnly = searchParams.get('activeOnly') === 'true';
        const forceFresh = searchParams.get('fresh') === 'true';

        const isDefault = !category && !search && activeOnly;
        if (!forceFresh && isDefault && cachedPackages && Date.now() - lastPackagesFetch < PACKAGES_TTL) {
            return NextResponse.json(cachedPackages);
        }

        await ensureTable();

        let query = 'SELECT * FROM surgery_packages WHERE 1=1';
        const params: any[] = [];

        if (activeOnly) {
            query += ' AND isActive = 1';
        }

        if (category && category !== 'All') {
            params.push(category);
            query += ' AND category = ?';
        }

        if (search) {
            params.push(`%${search}%`);
            params.push(`%${search}%`);
            params.push(`%${search}%`);
            params.push(`%${search}%`);
            query += ' AND (packageName LIKE ? OR category LIKE ? OR inclusions LIKE ? OR description LIKE ?)';
        }

        query += ' ORDER BY category ASC, packagePrice ASC';

        const packages: any[] = await prisma.$queryRawUnsafe(query, ...params);
        const responsePayload = { success: true, data: packages };

        if (isDefault) {
            cachedPackages = responsePayload;
            lastPackagesFetch = Date.now();
        }

        return NextResponse.json(responsePayload);
    } catch (error: any) {
        console.error('Error fetching surgery packages:', error);
        return NextResponse.json({ success: false, error: 'Failed to fetch surgery packages' }, { status: 500 });
    }
}

async function _hms_POST(request: NextRequest) {
    try {
        await ensureTable();
        const body = await request.json();
        const {
            packageName,
            category = 'Ophthalmology',
            packagePrice,
            includedDays = 1,
            includedRoomType = 'General Ward',
            includedConsumablesLimit = 0,
            includedMedicinesLimit = 0,
            inclusions = '',
            exclusions = '',
            description = '',
            isActive = true
        } = body;

        if (!packageName || !packageName.trim()) {
            return NextResponse.json({ success: false, error: 'Package Name is required' }, { status: 400 });
        }

        const priceNum = parseFloat(packagePrice?.toString() || '0');
        if (isNaN(priceNum) || priceNum < 0) {
            return NextResponse.json({ success: false, error: 'Valid predefined package price is required' }, { status: 400 });
        }

        const id = crypto.randomUUID();
        const daysNum = parseInt(includedDays?.toString() || '1') || 1;
        const consLimit = parseFloat(includedConsumablesLimit?.toString() || '0') || 0;
        const medsLimit = parseFloat(includedMedicinesLimit?.toString() || '0') || 0;
        const activeVal = isActive ? 1 : 0;

        await prisma.$executeRawUnsafe(
            `INSERT INTO surgery_packages (
                id, packageName, category, packagePrice, includedDays, includedRoomType,
                includedConsumablesLimit, includedMedicinesLimit, inclusions, exclusions,
                description, isActive, createdAt, updatedAt
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NOW(), NOW())`,
            id,
            packageName.trim(),
            category.trim(),
            priceNum,
            daysNum,
            includedRoomType.trim(),
            consLimit,
            medsLimit,
            inclusions.trim(),
            exclusions.trim(),
            description.trim(),
            activeVal
        );
        cachedPackages = null;

        return NextResponse.json({
            success: true,
            data: {
                id,
                packageName: packageName.trim(),
                category: category.trim(),
                packagePrice: priceNum,
                includedDays: daysNum,
                includedRoomType: includedRoomType.trim(),
                includedConsumablesLimit: consLimit,
                includedMedicinesLimit: medsLimit,
                inclusions: inclusions.trim(),
                exclusions: exclusions.trim(),
                description: description.trim(),
                isActive: !!activeVal
            }
        });
    } catch (error: any) {
        console.error('Error creating surgery package:', error);
        return NextResponse.json({ success: false, error: error?.message || 'Failed to create surgery package' }, { status: 500 });
    }
}

// Role-based authorization wrappers [C1, C2]
export const GET = withAuth(_hms_GET, '*');
export const POST = withAuth(_hms_POST, ['ADMIN', 'CASHIER', 'BILLING_CLERK', 'DOCTOR']);
