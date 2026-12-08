import { withAuth } from '@/lib/api-auth';
import { NextRequest, NextResponse } from 'next/server';
import fs from 'fs';
import path from 'path';
import { getUploadsDir, sanitizeFilename, validateMagicBytes } from '@/lib/utils/file-upload';

export const dynamic = 'force-dynamic';

async function _hms_GET(
    request: NextRequest,
    { params }: { params: { filename: string } }
) {
    try {
        const rawFilename = params?.filename;
        if (!rawFilename) {
            return NextResponse.json({ success: false, error: 'Filename is required' }, { status: 400 });
        }

        const safeFilename = sanitizeFilename(rawFilename);
        if (!safeFilename || safeFilename.includes('..')) {
            return NextResponse.json({ success: false, error: 'Invalid filename' }, { status: 400 });
        }

        // Primary storage: private uploads directory
        const primaryPath = path.join(getUploadsDir(), safeFilename);
        let filePath = primaryPath;

        // Fallback for legacy files in public/uploads if any exist
        if (!fs.existsSync(filePath)) {
            const legacyPath = path.join(process.cwd(), 'public', 'uploads', safeFilename);
            if (fs.existsSync(legacyPath)) {
                filePath = legacyPath;
            } else {
                return NextResponse.json({ success: false, error: 'File not found' }, { status: 404 });
            }
        }

        const fileBuffer = await fs.promises.readFile(filePath);
        const detected = validateMagicBytes(fileBuffer);

        const mimeType = detected?.mime || 'application/octet-stream';

        return new NextResponse(fileBuffer, {
            status: 200,
            headers: {
                'Content-Type': mimeType,
                'Content-Disposition': `inline; filename="${safeFilename}"`,
                'X-Content-Type-Options': 'nosniff',
                'Cache-Control': 'private, max-age=3600',
            },
        });
    } catch (error: any) {
        console.error('Error serving authenticated upload:', error);
        return NextResponse.json(
            { success: false, error: 'Failed to retrieve file' },
            { status: 500 }
        );
    }
}

// Role-based authorization wrappers [C1, C2, H3]
export const GET = withAuth(_hms_GET, '*');
