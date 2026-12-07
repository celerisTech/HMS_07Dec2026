import fs from 'fs';
import path from 'path';

export const DEFAULT_MAX_FILE_SIZE = 5 * 1024 * 1024; // 5 MB

export function getMaxUploadSize(): number {
    const envVal = parseInt(process.env.MAX_UPLOAD_SIZE_BYTES || '', 10);
    return !isNaN(envVal) && envVal > 0 ? envVal : DEFAULT_MAX_FILE_SIZE;
}

export interface DetectedFileType {
    ext: 'jpg' | 'png' | 'webp' | 'pdf';
    mime: string;
}

/**
 * Validates file magic bytes.
 * Allow-list: JPEG, PNG, WebP, PDF.
 * Rejects executables, scripts, HTML, and any unrecognized formats.
 */
export function validateMagicBytes(buffer: Buffer): DetectedFileType | null {
    if (buffer.length < 4) return null;

    // JPEG: FF D8 FF
    if (buffer[0] === 0xFF && buffer[1] === 0xD8 && buffer[2] === 0xFF) {
        return { ext: 'jpg', mime: 'image/jpeg' };
    }

    // PNG: 89 50 4E 47 0D 0A 1A 0A
    if (buffer[0] === 0x89 && buffer[1] === 0x50 && buffer[2] === 0x4E && buffer[3] === 0x47) {
        return { ext: 'png', mime: 'image/png' };
    }

    // PDF: 25 50 44 46 (%PDF)
    if (buffer[0] === 0x25 && buffer[1] === 0x50 && buffer[2] === 0x44 && buffer[3] === 0x46) {
        return { ext: 'pdf', mime: 'application/pdf' };
    }

    // WebP: RIFF ... WEBP
    if (
        buffer.length >= 12 &&
        buffer[0] === 0x52 && buffer[1] === 0x49 && buffer[2] === 0x46 && buffer[3] === 0x46 &&
        buffer[8] === 0x57 && buffer[9] === 0x45 && buffer[10] === 0x42 && buffer[11] === 0x50
    ) {
        return { ext: 'webp', mime: 'image/webp' };
    }

    return null;
}

/**
 * Ensures non-executable, private storage directory outside public/.
 */
export function getUploadsDir(): string {
    const configured = process.env.UPLOADS_DIR;
    const isServerless = Boolean(process.env.VERCEL || process.env.AWS_LAMBDA_FUNCTION_NAME);
    const uploadsDir = configured
        ? path.resolve(configured)
        : isServerless
          ? path.join('/tmp', 'uploads')
          : path.resolve(process.cwd(), 'uploads');
    if (isServerless && !configured) {
        console.warn('[Upload] Serverless environment detected: writing to ephemeral /tmp/uploads. Configure cloud object storage for persistence.');
    }
    if (!fs.existsSync(uploadsDir)) {
        fs.mkdirSync(uploadsDir, { recursive: true });
    }
    return uploadsDir;
}

/**
 * Strips directory traversal sequences and special characters.
 */
export function sanitizeFilename(filename: string): string {
    return path.basename(filename).replace(/[^a-zA-Z0-9._-]/g, '');
}
