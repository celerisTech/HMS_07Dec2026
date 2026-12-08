import winston from 'winston';
import DailyRotateFile from 'winston-daily-rotate-file';
import path from 'path';
import fs from 'fs';

const logsDir = path.resolve(process.cwd(), 'logs');
if (!fs.existsSync(logsDir)) {
    try {
        fs.mkdirSync(logsDir, { recursive: true });
    } catch {
        // Ignore if unable to create synchronously
    }
}

// PHI & Sensitive Fields to automatically redact from all application logs [M5]
const PHI_KEYS = new Set([
    'password',
    'pass',
    'token',
    'secret',
    'sessionsecret',
    'otp',
    'authkey',
    'phone',
    'mobile',
    'alternatephone',
    'aadhaar',
    'idproofnumber',
    'nationalid',
    'email',
    'patientname',
    'firstname',
    'lastname',
    'address',
]);

/**
 * Recursively redacts PHI and sensitive credentials from log metadata objects.
 */
export function redactPhi(data: any): any {
    if (!data || typeof data !== 'object') {
        return data;
    }

    if (Array.isArray(data)) {
        return data.map(item => redactPhi(item));
    }

    const cleaned: Record<string, any> = {};
    for (const [key, val] of Object.entries(data)) {
        const lower = key.toLowerCase();
        if (PHI_KEYS.has(lower) || lower.includes('password') || lower.includes('phone') || lower.includes('secret')) {
            cleaned[key] = '[REDACTED_PHI]';
        } else if (val && typeof val === 'object') {
            cleaned[key] = redactPhi(val);
        } else {
            cleaned[key] = val;
        }
    }
    return cleaned;
}

// Custom format to apply PHI sanitization
const phiRedactionFormat = winston.format((info) => {
    // Redact metadata
    for (const key of Object.keys(info)) {
        if (!['level', 'message', 'timestamp', 'service'].includes(key)) {
            info[key] = redactPhi(info[key]);
        }
    }
    // Redact any phone numbers or credit cards inside message string
    if (typeof info.message === 'string') {
        // Redact 10-digit Indian mobile numbers
        info.message = info.message.replace(/(?:\+91|91)?(?:\s|-)?([6-9]\d{9})/g, '[REDACTED_PHONE]');
    }
    return info;
});

// Daily rotating transport for general application logs
const appRotateTransport = new DailyRotateFile({
    filename: path.join(logsDir, 'app-%DATE%.log'),
    datePattern: 'YYYY-MM-DD',
    maxSize: '20m',
    maxFiles: '14d',
    zippedArchive: true,
    level: 'info',
});

// Daily rotating transport for error logs
const errorRotateTransport = new DailyRotateFile({
    filename: path.join(logsDir, 'error-%DATE%.log'),
    datePattern: 'YYYY-MM-DD',
    maxSize: '20m',
    maxFiles: '30d',
    zippedArchive: true,
    level: 'error',
});

// Dedicated audit log transport
const auditRotateTransport = new DailyRotateFile({
    filename: path.join(logsDir, 'audit-%DATE%.log'),
    datePattern: 'YYYY-MM-DD',
    maxSize: '50m',
    maxFiles: '90d',
    zippedArchive: true,
});

export const logger = winston.createLogger({
    level: process.env.LOG_LEVEL || (process.env.NODE_ENV === 'production' ? 'info' : 'debug'),
    format: winston.format.combine(
        winston.format.timestamp(),
        phiRedactionFormat(),
        winston.format.json()
    ),
    transports: [
        appRotateTransport,
        errorRotateTransport,
        ...(process.env.NODE_ENV !== 'production'
            ? [
                  new winston.transports.Console({
                      format: winston.format.combine(
                          winston.format.colorize(),
                          winston.format.timestamp({ format: 'HH:mm:ss' }),
                          winston.format.printf(({ timestamp, level, message, ...meta }) => {
                              const metaStr = Object.keys(meta).length ? JSON.stringify(meta) : '';
                              return `[${timestamp}] ${level}: ${message} ${metaStr}`;
                          })
                      ),
                  }),
              ]
            : []),
    ],
});

export const auditLogger = winston.createLogger({
    level: 'info',
    format: winston.format.combine(
        winston.format.timestamp(),
        phiRedactionFormat(),
        winston.format.json()
    ),
    transports: [auditRotateTransport],
});
