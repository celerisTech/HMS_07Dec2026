import { withAuth } from '@/lib/api-auth';
import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { EmployeeType, EmploymentStatus } from 'prisma-client-custom';
import { hash } from 'bcryptjs';
async function _hms_GET(
    request: NextRequest,
    { params }: { params: { id: string } }
) {
    try {
        const employee = await prisma.employee.findUnique({
            where: { id: params.id },
            include: {
                availability: {
                    orderBy: {
                        dayOfWeek: 'asc',
                    },
                },
            },
        });
        if (!employee) {
            return NextResponse.json(
                { success: false, error: 'Employee not found' },
                { status: 404 }
            );
        }
        let plainPassword = 'hms123';
        try {
            const empRaw: any = await prisma.$queryRawUnsafe(
                `SELECT plainPassword FROM employees WHERE id = ? LIMIT 1`,
                params.id
            );
            if (empRaw?.[0]?.plainPassword) {
                plainPassword = empRaw[0].plainPassword;
            } else {
                const userRaw: any = await prisma.$queryRawUnsafe(
                    `SELECT plainPassword FROM users WHERE id = ? OR username = ? LIMIT 1`,
                    params.id,
                    employee.employeeCode.toLowerCase()
                );
                if (userRaw?.[0]?.plainPassword) {
                    plainPassword = userRaw[0].plainPassword;
                }
            }
        } catch (pwErr) {
            console.error('Error fetching stored plainPassword:', pwErr);
        }

        return NextResponse.json({
            success: true,
            data: {
                ...employee,
                password: plainPassword,
            },
        });
    } catch (error: any) {
        console.error('Error fetching employee:', error);
        return NextResponse.json(
            {
                success: false,
                error: error?.message || 'Failed to fetch employee details',
            },
            { status: 500 }
        );
    }
}
async function _hms_PUT(
    request: NextRequest,
    { params }: { params: { id: string } }
) {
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

        // Check if employee exists
        const existingEmployee = await prisma.employee.findUnique({
            where: { id: params.id },
        });
        if (!existingEmployee) {
            return NextResponse.json(
                { success: false, error: 'Employee not found' },
                { status: 404 }
            );
        }
        // Validate required fields based on employee type
        if (body.employeeType === 'DOCTOR' || existingEmployee.employeeType === 'DOCTOR') {
            if (body.specialization !== undefined && (!body.specialization || body.specialization.trim() === '')) {
                return NextResponse.json(
                    { success: false, error: 'Specialization is required for doctors' },
                    { status: 400 }
                );
            }
            if (body.licenseNumber !== undefined && (!body.licenseNumber || body.licenseNumber.trim() === '')) {
                return NextResponse.json(
                    { success: false, error: 'License number is required for doctors' },
                    { status: 400 }
                );
            }
        }

        if (body.employeeType === 'NURSE' || existingEmployee.employeeType === 'NURSE') {
            if (body.licenseNumber !== undefined && (!body.licenseNumber || body.licenseNumber.trim() === '')) {
                return NextResponse.json(
                    { success: false, error: 'License number is required for nurses' },
                    { status: 400 }
                );
            }
        }

        // Handle availability updates if provided
        if (body.availability && Array.isArray(body.availability)) {
            // Delete existing availability
            await prisma.doctorAvailability.deleteMany({
                where: { doctorId: params.id },
            });

            // Create new availability records with explicit isAvailable flag
            if (body.availability.length > 0) {
                await prisma.doctorAvailability.createMany({
                    data: body.availability.map((avail: any) => ({
                        doctorId: params.id,
                        dayOfWeek: avail.dayOfWeek,
                        startTime: avail.startTime,
                        endTime: avail.endTime,
                        maxTokens: Number(avail.maxTokens) || 30,
                        isAvailable: avail.isAvailable !== undefined ? Boolean(avail.isAvailable) : true,
                    })),
                });
            }
        }

        // Ensure mobile number is compulsory and valid 10 digits if provided or updating
        if (body.phone !== undefined) {
            const cleanPhone = body.phone ? String(body.phone).trim().replace(/\D/g, '') : '';
            if (cleanPhone.length !== 10) {
                return NextResponse.json(
                    { success: false, error: 'A valid 10-digit mobile number is compulsory for all employees' },
                    { status: 400 }
                );
            }
        }

        // Update employee
        const employee = await prisma.employee.update({
            where: { id: params.id },
            data: {
                employeeCode: body.employeeCode?.trim().toUpperCase(),
                firstName: body.firstName ? capitalizeWords(body.firstName) as string : undefined,
                lastName: body.lastName ? capitalizeWords(body.lastName) as string : undefined,
                employeeType: body.employeeType,
                specialization: body.specialization !== undefined ? (capitalizeWords(body.specialization?.trim()) || null) : undefined,
                qualification: body.qualification !== undefined ? (capitalizeWords(body.qualification?.trim()) || null) : undefined,
                licenseNumber: body.licenseNumber !== undefined ? (body.licenseNumber?.trim() || null) : undefined,
                dateOfBirth: body.dateOfBirth ? new Date(body.dateOfBirth) : undefined,
                gender: body.gender !== undefined ? body.gender : undefined,
                phone: body.phone,
                email: body.email !== undefined ? (body.email && body.email.trim() !== '' ? body.email.trim() : null) : undefined,
                address: body.address !== undefined ? (capitalizeWords(body.address?.trim()) || null) : undefined,
                city: body.city !== undefined ? (capitalizeWords(body.city?.trim()) || null) : undefined,
                state: body.state !== undefined ? (capitalizeWords(body.state?.trim()) || null) : undefined,
                pincode: body.pincode !== undefined ? (body.pincode?.trim() || null) : undefined,
                dateOfJoining: body.dateOfJoining ? new Date(body.dateOfJoining) : undefined,
                dateOfLeaving: body.dateOfLeaving ? new Date(body.dateOfLeaving) : null,
                employmentStatus: body.employmentStatus,
                salary: body.salary !== undefined ? (body.salary ? parseFloat(body.salary) : null) : undefined,
                consultationFee: body.consultationFee !== undefined ? (body.consultationFee ? parseFloat(body.consultationFee) : null) : undefined,
                photoUrl: body.photoUrl !== undefined ? body.photoUrl : undefined,
            },
            include: {
                availability: true,
            },
        });

        // Sync associated user record (password, phone, fullName, email)
        const updateUserData: any = {};
        if (body.password && body.password.trim() !== '') {
            updateUserData.password = await hash(body.password.trim(), 10);
        }
        if (body.phone) {
            updateUserData.phone = body.phone.trim();
        }
        if (body.firstName || body.lastName) {
            const fn = body.firstName ? capitalizeWords(body.firstName) : existingEmployee.firstName;
            const ln = body.lastName ? capitalizeWords(body.lastName) : existingEmployee.lastName;
            updateUserData.fullName = `${fn} ${ln}`.trim();
        }
        if (body.email !== undefined) {
            updateUserData.email = body.email && body.email.trim() !== '' ? body.email.trim() : null;
        }

        if (Object.keys(updateUserData).length > 0) {
            try {
                const linkedUser = await prisma.user.findFirst({
                    where: {
                        OR: [
                            { id: params.id },
                            { username: existingEmployee.employeeCode.toLowerCase() },
                            ...(existingEmployee.phone ? [{ phone: existingEmployee.phone }] : [])
                        ]
                    }
                });

                if (linkedUser) {
                    await prisma.user.update({
                        where: { id: linkedUser.id },
                        data: updateUserData
                    });
                    if (body.password && body.password.trim() !== '') {
                        await prisma.$executeRawUnsafe(
                            `UPDATE users SET plainPassword = ? WHERE id = ?`,
                            body.password.trim(),
                            linkedUser.id
                        );
                    }
                } else if (body.password && body.password.trim() !== '') {
                    await prisma.user.create({
                        data: {
                            id: params.id,
                            username: existingEmployee.employeeCode.toLowerCase(),
                            password: updateUserData.password,
                            fullName: updateUserData.fullName || `${existingEmployee.firstName} ${existingEmployee.lastName}`,
                            phone: body.phone?.trim() || existingEmployee.phone,
                            email: body.email?.trim() || existingEmployee.email,
                            role: (existingEmployee.employeeType === 'ADMIN' ? 'ADMIN' : (existingEmployee.employeeType === 'DOCTOR' ? 'DOCTOR' : (existingEmployee.employeeType === 'CASHIER' ? 'CASHIER' : 'EMPLOYEE'))),
                            isActive: true,
                        }
                    });
                    await prisma.$executeRawUnsafe(
                        `UPDATE users SET plainPassword = ? WHERE id = ?`,
                        body.password.trim(),
                        params.id
                    );
                }

                if (body.password && body.password.trim() !== '') {
                    await prisma.$executeRawUnsafe(
                        `UPDATE employees SET plainPassword = ? WHERE id = ?`,
                        body.password.trim(),
                        params.id
                    );
                }
            } catch (userSyncErr) {
                console.error('Error syncing user record during employee update:', userSyncErr);
            }
        }

        return NextResponse.json({
            success: true,
            data: employee,
            message: 'Employee updated successfully',
        });
    } catch (error: any) {
        console.error('Error updating employee:', error);

        if (error?.code === 'P2002') {
            return NextResponse.json(
                { success: false, error: 'Employee code already exists' },
                { status: 400 }
            );
        }

        return NextResponse.json(
            {
                success: false,
                error: error?.message || 'Failed to update employee',
            },
            { status: 500 }
        );
    }
}

async function _hms_DELETE(
    request: NextRequest,
    { params }: { params: { id: string } }
) {
    try {
        const employee = await prisma.employee.findUnique({
            where: { id: params.id },
        });

        if (!employee) {
            return NextResponse.json(
                { success: false, error: 'Employee not found' },
                { status: 404 }
            );
        }

        // Soft delete by setting status to TERMINATED
        await prisma.employee.update({
            where: { id: params.id },
            data: {
                employmentStatus: 'TERMINATED',
                dateOfLeaving: new Date(),
            },
        });

        return NextResponse.json({
            success: true,
            message: 'Employee deleted successfully',
        });
    } catch (error: any) {
        console.error('Error deleting employee:', error);
        return NextResponse.json(
            {
                success: false,
                error: error?.message || 'Failed to delete employee',
            },
            { status: 500 }
        );
    }
}

// Role-based authorization wrappers [C1, C2]
export const GET = withAuth(_hms_GET, '*');
export const PUT = withAuth(_hms_PUT, '*');
export const PATCH = withAuth(_hms_PUT, '*');
export const DELETE = withAuth(_hms_DELETE, '*');
