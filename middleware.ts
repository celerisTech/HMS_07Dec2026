import { NextRequest, NextResponse } from 'next/server';
import { unsealData } from 'iron-session';

// Configuration constants
const COOKIE_NAME = 'hms_session';
const IDLE_TIMEOUT_MS = 30 * 60 * 1000; // 30 minutes

/**
 * Public API routes that do not require an authenticated session.
 * Review:
 * - /api/auth/login: User authentication endpoint
 * - /api/auth/logout: Session termination endpoint
 * - /api/auth/forgot-password: Password recovery initiation endpoint
 * - /api/health: Liveness and readiness health probe
 * - /api/hospital/branding: Public for GET only so the login page can load hospital logo/name
 * - /api/auth/session: Public probe for GET so the client can inspect session state without 401
 */
function isPublicApi(pathname: string, method: string): boolean {
    if (pathname === '/api/auth/login' ||
        pathname === '/api/auth/logout' ||
        pathname === '/api/auth/forgot-password' ||
        pathname === '/api/health') {
        return true;
    }
    // GET only public endpoints
    if (method === 'GET') {
        if (pathname === '/api/hospital/branding' || pathname === '/api/auth/session') {
            return true;
        }
    }
    return false;
}

/**
 * Public HTML page routes accessible without login.
 */
function isPublicPage(pathname: string): boolean {
    return pathname === '/login' ||
           pathname === '/forgot-password' ||
           pathname.startsWith('/_next') ||
           pathname === '/favicon.ico';
}

export async function middleware(request: NextRequest) {
    const { pathname } = request.nextUrl;
    const method = request.method;

    // 1. Skip completely for public API routes
    if (pathname.startsWith('/api/')) {
        if (isPublicApi(pathname, method)) {
            return NextResponse.next();
        }
    }

    // 2. Extract sealed session cookie
    const sessionCookie = request.cookies.get(COOKIE_NAME)?.value;
    const secret = process.env.SESSION_SECRET?.trim() || '';

    let isAuthenticated = false;

    if (sessionCookie && secret.length >= 32) {
        try {
            const data: any = await unsealData(sessionCookie, { password: secret });
            if (data && data.user && data.user.id) {
                const now = Date.now();
                // Check 30-minute idle timeout
                const isExpired = data.lastActivity && (now - data.lastActivity > IDLE_TIMEOUT_MS);
                if (!isExpired) {
                    isAuthenticated = true;
                }
            }
        } catch {
            isAuthenticated = false;
        }
    }

    // 3. API route protection: Return 401 JSON for unauthorized API requests
    if (pathname.startsWith('/api/')) {
        if (!isAuthenticated) {
            return NextResponse.json(
                { success: false, error: 'Unauthorized — please log in.' },
                { status: 401 }
            );
        }
        return NextResponse.next();
    }

    // 4. Page route protection: Redirect to /login if unauthenticated
    if (!isAuthenticated) {
        if (!isPublicPage(pathname)) {
            const loginUrl = new URL('/login', request.url);
            if (pathname !== '/' && pathname !== '') {
                loginUrl.searchParams.set('from', pathname);
            }
            return NextResponse.redirect(loginUrl);
        }
        return NextResponse.next();
    }

    // 5. If already authenticated and visiting /login or /forgot-password, redirect to /dashboard
    if (pathname === '/login' || pathname === '/forgot-password') {
        return NextResponse.redirect(new URL('/dashboard', request.url));
    }

    // Root path redirect to /dashboard if authenticated
    if (pathname === '/') {
        return NextResponse.redirect(new URL('/dashboard', request.url));
    }

    return NextResponse.next();
}

export const config = {
    matcher: [
        /*
         * Match all request paths except for static files:
         * - _next/static (static files)
         * - _next/image (image optimization files)
         * - favicon.ico (favicon file)
         * - images/fonts/assets
         */
        '/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico|woff|woff2|ttf)$).*)',
    ],
};
