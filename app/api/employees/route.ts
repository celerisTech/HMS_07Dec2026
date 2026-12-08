import { withAuth } from '@/lib/api-auth';
import { NextRequest, NextResponse } from 'next/server';
export const dynamic = 'force-dynamic';
import { prisma } from '@/lib/prisma';
import { EmployeeType, EmploymentStatus, DayOfWeek } from 'prisma-client-custom';
import { hash } from 'bcryptjs';
import { getNextSequenceValue } from '@/lib/services/sequence.service';
import { serverCache } from '@/lib/services/server-cache.service';

function invalidateActiveDoctorsCache() {
    serverCache.invalidatePrefix('doctors:');
    serverCache.invalidatePrefix('employees:');
}

async function _hms_GET(request: NextRequest) {
    try {
        const searchParams = request.nextUrl.searchParams;
        const search = searchParams.get('search') || '';
        const type = searchParams.get('type') as EmployeeType | null;
        const status = searchParams.get('status') as EmploymentStatus | null;
        const page = Math.max(1, parseInt(searchParams.get('page') || '1') || 1);
        const limit = Math.min(200, Math.max(1, parseInt(searchParams.get('limit') || '10') || 10));
        const forceFresh = searchParams.get('fresh') === 'true';
        const includePhoto = searchParams.get('includePhoto') !== 'false';

        // High-frequency optimization: Cache active doctors dropdown list in L1+Redis (without LongText photoUrl)
        const isDefaultDoctorsQuery = !search && type === 'DOCTOR' && status === 'ACTIVE' && page === 1 && limit >= 50;
        if (isDefaultDoctorsQuery) {
            const payload = await serverCache.getOrSet(
                `doctors:dropdown:limit_${limit}`,
                async () => {
                    const [employees, total] = await Promise.all([
                        prisma.employee.findMany({
                            where: { employeeType: 'DOCTOR', employmentStatus: 'ACTIVE' },
                            skip: 0,
                            take: limit,
                            orderBy: { createdAt: 'desc' },
                            select: {
                                id: true,
                                employeeCode: true,
                                firstName: true,
                                lastName: true,
                                employeeType: true,
                                specialization: true,
                                qualification: true,
                                licenseNumber: true,
                                phone: true,
                                email: true,
                                employmentStatus: true,
                                consultationFee: true,
                                dateOfJoining: true,
                                _count: { select: { availability: true } },
                            },
                        }),
                        prisma.employee.count({ where: { employeeType: 'DOCTOR', employmentStatus: 'ACTIVE' } }),
                    ]);
                    return {
                        success: true,
                        data: employees,
                        pagination: {
                            total,
                            page: 1,
                            limit,
                            totalPages: Math.ceil(total / limit),
                        },
                    };
                },
                { freshTtlMs: 60_000, staleTtlMs: 300_000, forceFresh }
            );
            return NextResponse.json(payload);
        }
        const skip = (page - 1) * limit;

        const where: any = {};

        // Search filter
        if (search) {
            where.OR = [
                { employeeCode: { contains: search } },
                { firstName: { contains: search } },
                { lastName: { contains: search } },
                { phone: { contains: search } },
                { email: { contains: search } },
            ];
        }

        // Type filter
        if (type) {
            where.employeeType = type;
        }

        // Status filter
        if (status) {
            where.employmentStatus = status;
        }

        const shouldIncludePhoto = includePhoto && !isDefaultDoctorsQuery;

        const [employees, total] = await Promise.all([
            prisma.employee.findMany({
                where,
                skip,
                take: limit,
                orderBy: { createdAt: 'desc' },
                select: {
                    id: true,
                    employeeCode: true,
                    firstName: true,
                    lastName: true,
                    employeeType: true,
                    specialization: true,
                    qualification: true,
                    licenseNumber: true,
                    phone: true,
                    email: true,
                    employmentStatus: true,
                    ...(shouldIncludePhoto ? { photoUrl: true } : {}),
                    consultationFee: true,
                    dateOfJoining: true,
                    _count: {
                        select: {
                            availability: true,
                        },
                    },
                },
            }),
            prisma.employee.count({ where }),
        ]);

        const responsePayload = {
            success: true,
            data: employees,
            pagination: {
                total,
                page,
                limit,
                totalPages: Math.ceil(total / limit),
            },
        };

        return NextResponse.json(responsePayload);
    } catch (error: any) {
        console.error('Error fetching employees:', error);
        return NextResponse.json(
            {
                success: false,
                error: error?.message || 'Failed to fetch employees',
            },
            { status: 500 }
        );
    }
}

async function _hms_POST(request: NextRequest) {
    // Helper to capitalize the first letter of each word
    const capitalizeWords = (str: any) => {
        if (!str || typeof str !== 'string') return str;
        return str
            .split(' ')
            .map(word => word ? word.charAt(0).toUpperCase() + word.slice(1).toLowerCase() : '')
            .join(' ');
    };

    try {
        const body = await request.json();

        // Auto-generate employee code if not provided (atomic sequence)
        let employeeCode = body.employeeCode;
        if (!employeeCode || employeeCode.trim() === '') {
            const nextNumber = await getNextSequenceValue('EMP', async () => {
                const lastEmployee = await prisma.employee.findFirst({
                    where: { employeeCode: { startsWith: 'EMP' } },
                    orderBy: { employeeCode: 'desc' },
                    select: { employeeCode: true },
                });
                const lastNumber = lastEmployee?.employeeCode ? parseInt(lastEmployee.employeeCode.replace('EMP', ''), 10) : 0;
                return !isNaN(lastNumber) ? lastNumber : 0;
            });
            employeeCode = `EMP${String(nextNumber).padStart(6, '0')}`;
        }

        // Validate required fields based on employee type
        if (body.employeeType === 'DOCTOR') {
            if (!body.specialization || body.specialization.trim() === '') {
                return NextResponse.json(
                    { success: false, error: 'Specialization is required for doctors' },
                    { status: 400 }
                );
            }
            if (!body.licenseNumber || body.licenseNumber.trim() === '') {
                return NextResponse.json(
                    { success: false, error: 'License number is required for doctors' },
                    { status: 400 }
                );
            }
        }

        if (body.employeeType === 'NURSE') {
            if (!body.licenseNumber || body.licenseNumber.trim() === '') {
                return NextResponse.json(
                    { success: false, error: 'License number is required for nurses' },
                    { status: 400 }
                );
            }
        }

        // Ensure mobile number is compulsory
        if (!body.phone || body.phone.trim().length !== 10) {
            return NextResponse.json(
                { success: false, error: 'A valid 10-digit mobile number is compulsory for all employees' },
                { status: 400 }
            );
        }

        // Create employee and user in a transaction
        const result = await prisma.$transaction(async (tx) => {
            // 1. Create the User account first
            const rawPassword = body.password && body.password.trim() !== '' ? body.password.trim() : 'hms123';
            const hashedPassword = await hash(rawPassword, 10);
            let user: any;
            try {
                user = await tx.user.create({
                    data: {
                        username: employeeCode.toLowerCase(),
                        password: hashedPassword,
                        fullName: `${capitalizeWords(body.firstName)} ${capitalizeWords(body.lastName)}`.trim(),
                        phone: body.phone.trim(),
                        email: body.email && body.email.trim() !== '' ? body.email.trim() : null,
                        role: body.employeeType === 'ADMIN' ? 'ADMIN' : (body.employeeType === 'DOCTOR' ? 'DOCTOR' : (body.employeeType === 'CASHIER' ? 'CASHIER' : 'EMPLOYEE')),
                        privilege: body.employeeType as any,
                        isActive: true,
                    }
                });
            } catch (userErr) {
                const crypto = require('crypto');
                const userId = crypto.randomUUID();
                const userRole = body.employeeType === 'ADMIN' ? 'ADMIN' : (body.employeeType === 'DOCTOR' ? 'DOCTOR' : (body.employeeType === 'CASHIER' ? 'CASHIER' : 'EMPLOYEE'));
                await tx.$executeRawUnsafe(
                    `INSERT INTO users (id, username, password, fullName, phone, email, role, privilege, isActive, createdAt, updatedAt)
                     VALUES (?, ?, ?, ?, ?, ?, ?, ?, 1, NOW(), NOW())`,
                    userId, employeeCode.toLowerCase(), hashedPassword, `${capitalizeWords(body.firstName)} ${capitalizeWords(body.lastName)}`.trim(),
                    body.phone.trim(), body.email && body.email.trim() !== '' ? body.email.trim() : null, userRole, body.employeeType
                );
                user = { id: userId };
            }

            // 2. Create the Employee linked to the User by ID
            let employee: any;
            try {
                employee = await tx.employee.create({
                    data: {
                        id: user.id,
                        employeeCode,
                        firstName: capitalizeWords(body.firstName) as string,
                        lastName: capitalizeWords(body.lastName) as string,
                        employeeType: body.employeeType as any,
                        specialization: capitalizeWords(body.specialization?.trim()) || null,
                        qualification: capitalizeWords(body.qualification?.trim()) || null,
                        licenseNumber: body.licenseNumber?.trim() || null,
                        dateOfBirth: body.dateOfBirth ? new Date(body.dateOfBirth) : null,
                        gender: body.gender || null,
                        phone: body.phone,
                        email: body.email && body.email.trim() !== '' ? body.email.trim() : null,
                        address: capitalizeWords(body.address?.trim()) || null,
                        city: capitalizeWords(body.city?.trim()) || null,
                        state: capitalizeWords(body.state?.trim()) || null,
                        pincode: body.pincode?.trim() || null,
                        dateOfJoining: new Date(body.dateOfJoining),
                        dateOfLeaving: body.dateOfLeaving ? new Date(body.dateOfLeaving) : null,
                        employmentStatus: body.employmentStatus || 'ACTIVE',
                        salary: body.salary ? parseFloat(body.salary) : null,
                        consultationFee: body.consultationFee ? parseFloat(body.consultationFee) : null,
                        photoUrl: body.photoUrl || null,
                        availability: body.availability && body.availability.length > 0 ? {
                            create: body.availability.map((avail: any) => ({
                                dayOfWeek: avail.dayOfWeek as DayOfWeek,
                                startTime: avail.startTime,
                                endTime: avail.endTime,
                                maxTokens: Number(avail.maxTokens) || 30,
                                isAvailable: avail.isAvailable !== undefined ? Boolean(avail.isAvailable) : true,
                            }))
                        } : undefined,
                    },
                    include: {
                        availability: true,
                    },
                });
            } catch (empErr) {
                await tx.$executeRawUnsafe(
                    `INSERT INTO employees (id, employeeCode, firstName, lastName, employeeType, specialization, qualification, licenseNumber, dateOfBirth, gender, phone, email, address, city, state, pincode, dateOfJoining, employmentStatus, salary, consultationFee, photoUrl, createdAt, updatedAt)
                     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'ACTIVE', ?, ?, ?, NOW(), NOW())`,
                    user.id, employeeCode, capitalizeWords(body.firstName), capitalizeWords(body.lastName),
                    body.employeeType, capitalizeWords(body.specialization?.trim()) || null,
                    capitalizeWords(body.qualification?.trim()) || null, body.licenseNumber?.trim() || null,
                    body.dateOfBirth ? new Date(body.dateOfBirth) : null, body.gender || null,
                    body.phone, body.email && body.email.trim() !== '' ? body.email.trim() : null,
                    capitalizeWords(body.address?.trim()) || null, capitalizeWords(body.city?.trim()) || null,
                    capitalizeWords(body.state?.trim()) || null, body.pincode?.trim() || null,
                    new Date(body.dateOfJoining), body.salary ? parseFloat(body.salary) : null,
                    body.consultationFee ? parseFloat(body.consultationFee) : null, body.photoUrl || null
                );
                employee = { id: user.id, employeeCode, firstName: body.firstName, lastName: body.lastName, employeeType: body.employeeType };
            }

            try {
                await tx.$executeRawUnsafe(
                    `UPDATE employees SET plainPassword = ? WHERE id = ?`,
                    rawPassword,
                    user.id
                );
                await tx.$executeRawUnsafe(
                    `UPDATE users SET plainPassword = ? WHERE id = ?`,
                    rawPassword,
                    user.id
                );
            } catch (pErr) {
                console.error('Error saving plainPassword on creation:', pErr);
            }

            return { employee, user };
        });

        invalidateActiveDoctorsCache();

        return NextResponse.json({
            success: true,
            data: result.employee,
            message: `Employee registered successfully. Account created with username: ${employeeCode.toLowerCase()} and password: hms123`,
        });
    } catch (error: any) {
        console.error('Error creating employee:', error);

        if (error?.code === 'P2002') {
            return NextResponse.json(
                { success: false, error: 'Employee code already exists' },
                { status: 400 }
            );
        }

        return NextResponse.json(
            {
                success: false,
                error: error?.message || 'Failed to register employee',
            },
            { status: 500 }
        );
    }
}

// Role-based authorization wrappers [C1, C2]
export const GET = withAuth(_hms_GET, '*');
export const POST = withAuth(_hms_POST, '*');
