import { withAuth } from '@/lib/api-auth';
import { NextRequest, NextResponse } from 'next/server';
import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import { validateMagicBytes, getMaxUploadSize, getUploadsDir } from '@/lib/utils/file-upload';

export const dynamic = 'force-dynamic';

async function _hms_POST(request: NextRequest) {
    try {
        const formData = await request.formData();
        const file = formData.get('file') as File;

        if (!file) {
            return NextResponse.json(
                { success: false, error: 'No file uploaded' },
                { status: 400 }
            );
        }

        const bytes = await file.arrayBuffer();
        const buffer = Buffer.from(bytes);

        // 1. Enforce size limit (Default 5 MB)
        const maxSize = getMaxUploadSize();
        if (buffer.length > maxSize) {
            return NextResponse.json(
                { success: false, error: `Diagnostics attachment exceeds maximum allowed size of ${(maxSize / (1024 * 1024)).toFixed(1)} MB` },
                { status: 413 }
            );
        }

        // 2. Enforce magic bytes validation (JPEG, PNG, WebP, PDF only)
        const detected = validateMagicBytes(buffer);
        if (!detected) {
            return NextResponse.json(
                { success: false, error: 'Invalid diagnostic file format. Only JPEG, PNG, WebP, and PDF documents are allowed.' },
                { status: 415 }
            );
        }

        // 3. Generate randomized server-side filename and store outside public web root
        const filename = `diag-${crypto.randomUUID()}.${detected.ext}`;
        const targetPath = path.join(getUploadsDir(), filename);

        await fs.promises.writeFile(targetPath, buffer);

        // 4. Return authenticated URL (served via /api/uploads/[filename])
        const fileUrl = `/api/uploads/${filename}`;

        return NextResponse.json({
            success: true,
            url: fileUrl,
            filename,
            mime: detected.mime,
            size: buffer.length,
        });
    } catch (error: any) {
        console.error('Error uploading diagnostics file:', error);
        return NextResponse.json(
            { success: false, error: 'Diagnostics upload failed: ' + (error?.message || 'Server error') },
            { status: 500 }
        );
    }
}

// Role-based authorization wrappers [C1, C2]
export const POST = withAuth(_hms_POST, '*');
