import { NextRequest, NextResponse } from 'next/server';

interface RateLimitEntry {
    count: number;
    resetTime: number;
}

interface RateLimitOptions {
    max: number;          // Maximum requests allowed in the window
    windowMs: number;     // Window size in milliseconds
    keyPrefix?: string;   // Optional namespace prefix
}

// In-memory cache for sliding-window rate tracking
const rateLimitMap = new Map<string, RateLimitEntry>();

// Clean up expired rate-limit records every 60 seconds to keep memory bounded and flat
if (typeof setInterval !== 'undefined') {
    const timer = setInterval(() => {
        const now = Date.now();
        for (const [key, entry] of rateLimitMap.entries()) {
            if (now > entry.resetTime) {
                rateLimitMap.delete(key);
            }
        }
    }, 60000);

    // Unref timer so it does not keep Node.js process alive during CLI tasks or tests
    if (timer && typeof timer.unref === 'function') {
        timer.unref();
    }
}

/**
 * Extracts client IP from request headers or remote address.
 */
export function getClientIp(req: NextRequest): string {
    const forwardedFor = req.headers.get('x-forwarded-for');
    if (forwardedFor) {
        return forwardedFor.split(',')[0].trim();
    }
    const realIp = req.headers.get('x-real-ip');
    if (realIp) {
        return realIp.trim();
    }
    return '127.0.0.1';
}

/**
 * Checks rate limit for a given key.
 * O(1) performance per request.
 */
export function checkRateLimitByKey(key: string, max: number, windowMs: number): {
    allowed: boolean;
    remaining: number;
    retryAfter: number;
} {
    const now = Date.now();
    const entry = rateLimitMap.get(key);

    if (!entry || now > entry.resetTime) {
        rateLimitMap.set(key, { count: 1, resetTime: now + windowMs });
        return { allowed: true, remaining: max - 1, retryAfter: 0 };
    }

    entry.count += 1;

    if (entry.count > max) {
        const retryAfter = Math.max(1, Math.ceil((entry.resetTime - now) / 1000));
        return { allowed: false, remaining: 0, retryAfter };
    }

    return { allowed: true, remaining: max - entry.count, retryAfter: 0 };
}

/**
 * Applies rate limiting to a NextRequest.
 * If exceeded, returns a 429 Too Many Requests response with Retry-After header.
 * Otherwise returns null.
 */
export function enforceRateLimit(
    req: NextRequest,
    identifier: string,
    options: RateLimitOptions
): NextResponse | null {
    const prefix = options.keyPrefix || 'global';
    const clientIp = getClientIp(req);
    const key = `${prefix}:${clientIp}:${identifier}`;

    const { allowed, retryAfter } = checkRateLimitByKey(key, options.max, options.windowMs);

    if (!allowed) {
        return NextResponse.json(
            {
                success: false,
                error: 'Too many requests. Please slow down and try again later.',
                retryAfter,
            },
            {
                status: 429,
                headers: {
                    'Retry-After': String(retryAfter),
                    'X-RateLimit-Limit': String(options.max),
                    'X-RateLimit-Remaining': '0',
                },
            }
        );
    }

    return null;
}
