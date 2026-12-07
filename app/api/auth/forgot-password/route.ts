import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import bcrypt from 'bcryptjs';
import { generateOtp, sendOtpSms, verifyOtp, isOtpVerified, consumeOtp } from '@/lib/services/sms.service';
import { enforceRateLimit } from '@/lib/rate-limiter';

export async function POST(req: NextRequest) {
    try {
        const body = await req.json();
        const { action, username, mobile, otp, newPassword, confirmPassword } = body;
        const rawIdentifier = (username || '').trim();
        const rawMobile = (mobile || '').trim();
        if (!rawIdentifier && !rawMobile) {
            return NextResponse.json(
                { success: false, error: 'Please enter your registered mobile number' },
                { status: 400 }
            );
        }

        // Enforce rate limiting per IP and target identity [H1]
        const rateLimitRes = enforceRateLimit(req, rawIdentifier || rawMobile, {
            max: 5,
            windowMs: 5 * 60 * 1000,
            keyPrefix: 'auth_forgot_password'
        });
        if (rateLimitRes) {
            return rateLimitRes;
        }

        // =========================================================================
        // ACTION 1: SEND OTP TO TARGET / REGISTERED MOBILE NUMBER
        // =========================================================================
        if (action === 'send-otp') {
            const cleanInputMobile = rawMobile.replace(/\D/g, '');
            const cleanIdentifier = rawIdentifier.replace(/\D/g, '');
            const isIdentifierPhone = cleanIdentifier.length >= 10 && cleanIdentifier.length <= 12;

            let targetUser: { id: string; username: string; phone: string | null; isActive: boolean } | null = null;
            let employeeRecord: { id: string; employeeCode: string; phone: string | null } | null = null;

            // 1. If username/code provided, look up in users table
            if (rawIdentifier) {
                targetUser = await prisma.user.findFirst({
                    where: {
                        OR: [
                            { username: rawIdentifier },
                            { phone: rawIdentifier },
                            { email: rawIdentifier },
                            ...(isIdentifierPhone ? [{ phone: cleanIdentifier.slice(-10) }] : []),
                        ],
                    },
                    select: {
                        id: true,
                        username: true,
                        phone: true,
                        isActive: true,
                    },
                });

                // If user found, check corresponding employee record for phone
                if (targetUser) {
                    employeeRecord = await prisma.employee.findFirst({
                        where: {
                            OR: [
                                { id: targetUser.id },
                                { employeeCode: targetUser.username },
                            ],
                        },
                        select: {
                            id: true,
                            employeeCode: true,
                            phone: true,
                        },
                    });
                }
            }

            // 2. If user not found yet, check employee table by identifier
            if (!targetUser && rawIdentifier) {
                employeeRecord = await prisma.employee.findFirst({
                    where: {
                        OR: [
                            { employeeCode: rawIdentifier },
                            { phone: rawIdentifier },
                            { email: rawIdentifier },
                            ...(isIdentifierPhone ? [{ phone: cleanIdentifier.slice(-10) }] : []),
                        ],
                    },
                    select: {
                        id: true,
                        employeeCode: true,
                        phone: true,
                    },
                });

                if (employeeRecord) {
                    const matchingUser = await prisma.user.findFirst({
                        where: {
                            OR: [
                                { id: employeeRecord.id },
                                { username: employeeRecord.employeeCode.toLowerCase() },
                            ],
                        },
                        select: {
                            id: true,
                            username: true,
                            phone: true,
                            isActive: true,
                        },
                    });

                    if (matchingUser) {
                        targetUser = matchingUser;
                    }
                }
            }

            // 3. If still not found and mobile is provided, search by mobile
            if (!targetUser && cleanInputMobile.length >= 10) {
                const last10 = cleanInputMobile.slice(-10);
                targetUser = await prisma.user.findFirst({
                    where: {
                        OR: [
                            { phone: last10 },
                            { phone: `91${last10}` },
                            { phone: `+91${last10}` },
                        ],
                    },
                    select: {
                        id: true,
                        username: true,
                        phone: true,
                        isActive: true,
                    },
                });

                if (!targetUser) {
                    employeeRecord = await prisma.employee.findFirst({
                        where: {
                            OR: [
                                { phone: last10 },
                                { phone: `91${last10}` },
                                { phone: `+91${last10}` },
                            ],
                        },
                        select: {
                            id: true,
                            employeeCode: true,
                            phone: true,
                        },
                    });

                    if (employeeRecord) {
                        const matchingUser = await prisma.user.findFirst({
                            where: {
                                OR: [
                                    { id: employeeRecord.id },
                                    { username: employeeRecord.employeeCode.toLowerCase() },
                                ],
                            },
                            select: {
                                id: true,
                                username: true,
                                phone: true,
                                isActive: true,
                            },
                        });
                        if (matchingUser) targetUser = matchingUser;
                    }
                }
            }

            if (!targetUser) {
                return NextResponse.json(
                    {
                        success: false,
                        error: 'Employee / User account not found with this mobile number.',
                    },
                    { status: 404 }
                );
            }

            if (!targetUser.isActive) {
                return NextResponse.json(
                    {
                        success: false,
                        error: 'This account has been deactivated. Please contact your administrator.',
                    },
                    { status: 403 }
                );
            }

            // 4. Determine final mobile number to dispatch OTP to:
            let finalPhone = '';

            if (cleanInputMobile.length >= 10) {
                finalPhone = cleanInputMobile.slice(-10);
            } else if (isIdentifierPhone) {
                finalPhone = cleanIdentifier.slice(-10);
            } else if (targetUser.phone && targetUser.phone.replace(/\D/g, '').length >= 10) {
                const digits = targetUser.phone.replace(/\D/g, '');
                if (digits !== '1234567890' && digits !== '1000000000') {
                    finalPhone = digits.slice(-10);
                }
            } else if (employeeRecord?.phone && employeeRecord.phone.replace(/\D/g, '').length >= 10) {
                const digits = employeeRecord.phone.replace(/\D/g, '');
                if (digits !== '1234567890' && digits !== '1000000000') {
                    finalPhone = digits.slice(-10);
                }
            }

            // If still no valid phone, ask user to enter their mobile number
            if (!finalPhone || finalPhone.length < 10) {
                return NextResponse.json(
                    {
                        success: false,
                        needsMobile: true,
                        error: 'No registered mobile number found for this account. Please enter your 10-digit mobile number to receive the OTP.',
                    },
                    { status: 400 }
                );
            }

            const last4Digits = finalPhone.slice(-4);
            const maskedPhone = `******${last4Digits}`;

            // Generate 6-digit OTP and store for username + mobile [M1]
            const otpResult = generateOtp(targetUser.username, finalPhone);
            if (otpResult.error || !otpResult.otp) {
                return NextResponse.json(
                    { success: false, error: otpResult.error || 'Failed to generate OTP' },
                    { status: 429 }
                );
            }
            const generatedOtp = otpResult.otp;

            // Send OTP through MSG91 SMS Gateway to the exact mobile number
            const smsResult = await sendOtpSms(finalPhone, generatedOtp);

            return NextResponse.json({
                success: true,
                username: targetUser.username,
                mobile: finalPhone,
                maskedPhone,
                message: `OTP has been sent to your mobile number (${maskedPhone})`,
                devOtp: process.env.NODE_ENV !== 'production' ? generatedOtp : undefined,
            });
        }

        // =========================================================================
        // ACTION 2: VERIFY OTP ONLY
        // =========================================================================
        if (action === 'verify-otp') {
            const otpCode = (otp || '').trim();
            if (!otpCode) {
                return NextResponse.json(
                    { success: false, error: 'Please enter the 6-digit OTP code' },
                    { status: 400 }
                );
            }

            const otpValidation = verifyOtp(rawIdentifier, otpCode, rawMobile, true);
            if (!otpValidation.valid) {
                return NextResponse.json(
                    { success: false, error: otpValidation.error || 'Invalid or expired OTP' },
                    { status: 400 }
                );
            }

            return NextResponse.json({
                success: true,
                message: 'OTP verified successfully! Now set your new password.',
            });
        }

        // =========================================================================
        // ACTION 3: RESET PASSWORD (ONLY AFTER OTP IS VERIFIED)
        // =========================================================================
        const otpCode = (otp || '').trim();
        if (otpCode) {
            const otpValidation = verifyOtp(rawIdentifier, otpCode, rawMobile, false);
            if (!otpValidation.valid) {
                return NextResponse.json(
                    { success: false, error: otpValidation.error || 'Invalid or expired OTP' },
                    { status: 400 }
                );
            }
        } else {
            // Check if OTP was already verified in Step 2
            const alreadyVerified = isOtpVerified(rawIdentifier, rawMobile);
            if (!alreadyVerified) {
                return NextResponse.json(
                    { success: false, error: 'OTP has not been verified or has expired. Please verify OTP first.' },
                    { status: 400 }
                );
            }
        }

        if (!newPassword || !confirmPassword) {
            return NextResponse.json(
                { success: false, error: 'Please enter and confirm your new password' },
                { status: 400 }
            );
        }

        if (newPassword !== confirmPassword) {
            return NextResponse.json(
                { success: false, error: 'New password and confirm password do not match' },
                { status: 400 }
            );
        }

        if (newPassword.length < 4) {
            return NextResponse.json(
                { success: false, error: 'Password must be at least 4 characters long' },
                { status: 400 }
            );
        }

        // Locate user to update password
        const cleanDigits = (rawMobile || rawIdentifier).replace(/\D/g, '');
        const last10 = cleanDigits.length >= 10 ? cleanDigits.slice(-10) : null;

        let userToUpdate = await prisma.user.findFirst({
            where: {
                OR: [
                    { username: rawIdentifier },
                    { id: rawIdentifier },
                    ...(last10 ? [{ phone: last10 }, { phone: `91${last10}` }, { phone: `+91${last10}` }] : []),
                ],
            },
        });

        if (!userToUpdate) {
            // Try via employee record
            const emp = await prisma.employee.findFirst({
                where: {
                    OR: [
                        { employeeCode: rawIdentifier },
                        ...(last10 ? [{ phone: last10 }, { phone: `91${last10}` }] : []),
                    ],
                },
            });

            if (emp) {
                userToUpdate = await prisma.user.findFirst({
                    where: {
                        OR: [
                            { id: emp.id },
                            { username: emp.employeeCode.toLowerCase() },
                        ],
                    },
                });
            }
        }

        if (!userToUpdate) {
            return NextResponse.json(
                { success: false, error: 'User record not found to update password' },
                { status: 404 }
            );
        }

        // Hash new password
        const hashedPassword = await bcrypt.hash(newPassword, 10);
        const finalPhoneToSave = last10 || userToUpdate.phone;

        // 1. Update user record in Prisma
        await prisma.user.update({
            where: { id: userToUpdate.id },
            data: {
                password: hashedPassword,
                phone: finalPhoneToSave,
                failedLoginAttempts: 0,
                lockedUntil: null,
            },
        });

        // 2. Sync plainPassword and phone in users and employees tables
        try {
            await prisma.$executeRawUnsafe(
                `UPDATE users SET plainPassword = ?, phone = COALESCE(?, phone) WHERE id = ?`,
                newPassword,
                finalPhoneToSave,
                userToUpdate.id
            );
            await prisma.$executeRawUnsafe(
                `UPDATE employees SET plainPassword = ?, phone = COALESCE(?, phone) WHERE id = ?`,
                newPassword,
                finalPhoneToSave,
                userToUpdate.id
            );
        } catch (pwSyncErr) {
            console.error('Error syncing plainPassword and phone during reset:', pwSyncErr);
        }

        // 3. Invalidate the OTP now that password has been reset
        consumeOtp(rawIdentifier, rawMobile);

        return NextResponse.json({
            success: true,
            username: userToUpdate.username,
            message: 'Password reset successfully! You can now sign in with your new password.',
        });
    } catch (error: any) {
        console.error('Password reset error:', error);
        return NextResponse.json(
            { success: false, error: error?.message || 'Failed to process password reset request' },
            { status: 500 }
        );
    }
}
