import { withAuth } from '@/lib/api-auth';
import { NextResponse } from 'next/server';
import os from 'os';

export const dynamic = 'force-dynamic';

async function _hms_GET() {
  try {
    const nets = os.networkInterfaces();
    const ips: string[] = [];

    for (const name of Object.keys(nets)) {
      for (const net of nets[name] || []) {
        // Skip over non-IPv4 and internal (i.e. 127.0.0.1) addresses
        if (net.family === 'IPv4' && !net.internal) {
          ips.push(net.address);
        }
      }
    }

    return NextResponse.json({
      success: true,
      primaryIp: ips[0] || 'localhost',
      allIps: ips
    });
  } catch (err: any) {
    return NextResponse.json({
      success: false,
      primaryIp: 'localhost',
      allIps: []
    });
  }
}

// Role-based authorization wrappers [C1, C2]
export const GET = withAuth(_hms_GET, ['ADMIN']);
