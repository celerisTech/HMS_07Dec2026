import { getNextSequenceValue } from '@/lib/services/sequence.service';

export async function generatePaymentRequestNumber(_prisma?: any) {
    const dateStr = new Date().toISOString().slice(0, 10).replace(/-/g, '');
    const seq = await getNextSequenceValue(`REQ-${dateStr}`);
    const randomStr = Math.random().toString(36).substring(2, 6).toUpperCase();
    return `REQ-${dateStr}-${String(seq).padStart(3, '0')}-${randomStr}`;
}
