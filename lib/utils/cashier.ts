import { PrismaClient } from '@prisma/client';

export async function generatePaymentRequestNumber(prisma: any) {
    const dateStr = new Date().toISOString().slice(0, 10).replace(/-/g, '');
    const countStr = await prisma.cashierPaymentRequest.count({
        where: {
            createdAt: {
                gte: new Date(new Date().setHours(0, 0, 0, 0)),
            }
        }
    });
    const randomStr = Math.random().toString(36).substring(2, 6).toUpperCase();
    return `REQ-${dateStr}-${(countStr + 1).toString().padStart(3, '0')}-${randomStr}`;
}
