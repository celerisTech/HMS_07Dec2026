import { NextRequest, NextResponse } from 'next/server';
import { deleteSession, getSession } from '@/lib/session';
import { writeAudit } from '@/lib/services/audit.service';
import { getClientIp } from '@/lib/rate-limiter';

export async function POST(req: NextRequest) {
    try {
        const session = await getSession();
        if (session) {
            writeAudit({
                userId: session.id,
                username: session.username,
                role: session.role,
                action: 'LOGOUT',
                entity: 'AUTH',
                ip: getClientIp(req),
            });
        }
    } catch {
        // Non-blocking logout flow
    }
    await deleteSession();
    return NextResponse.json({ success: true });
}
