import type { PrismaClient } from 'prisma-client-custom';
import path from 'path';
import { AsyncLocalStorage } from 'async_hooks';

let PrismaClientClass: any;

try {
    const customPath = path.resolve(process.cwd(), 'node_modules/prisma-client-custom');
    if (typeof eval !== 'undefined') {
        const nativeRequire = eval('require');
        try {
            if (nativeRequire.cache) {
                Object.keys(nativeRequire.cache).forEach((k) => {
                    if (k.includes('prisma-client-custom')) {
                        delete nativeRequire.cache[k];
                    }
                });
            }
        } catch (_) {}
        const mod = nativeRequire(customPath);
        PrismaClientClass = mod.PrismaClient || mod.default?.PrismaClient;
    }
} catch (e) {
    console.warn('[Prisma] Native require fallback to bundled import:', e);
}

if (!PrismaClientClass) {
    // Fallback if dynamic require fails
    const fallback = require('prisma-client-custom');
    PrismaClientClass = fallback.PrismaClient;
}

export interface PrismaQueryStore {
    route?: string;
    count: number;
    slowCount: number;
    totalDurationMs: number;
    queries: Array<{ query: string; duration: number }>;
}

export const prismaQueryStorage = new AsyncLocalStorage<PrismaQueryStore>();

const globalForPrisma = globalThis as unknown as {
    prisma: PrismaClient | undefined;
};

// Auto-refresh client if schema fields or engine changed
if (globalForPrisma.prisma) {
    try {
        const patientFields = (globalForPrisma.prisma as any)?._runtimeDataModel?.models?.Patient?.fields;
        const hasDistrict = Array.isArray(patientFields) && patientFields.some((f: any) => (typeof f === 'string' ? f : f.name) === 'district');
        const hasIdProof = Array.isArray(patientFields) && patientFields.some((f: any) => (typeof f === 'string' ? f : f.name) === 'idProofType');
        const hasEngine = (globalForPrisma.prisma as any)?._engine;
        if (!hasDistrict || !hasIdProof || !hasEngine) {
            console.log('[Prisma] Invalidator: Outdated/engine-less PrismaClient detected in globalThis. Refreshing instance...');
            globalForPrisma.prisma.$disconnect?.().catch(() => {});
            globalForPrisma.prisma = undefined;
        }
    } catch {
        globalForPrisma.prisma = undefined;
    }
}

const isDev = process.env.NODE_ENV !== 'production' || process.env.ENABLE_PRISMA_QUERY_LOG === 'true';
// Default threshold accounts for remote cloud DB base ping latency (~200ms)
const SLOW_QUERY_THRESHOLD = parseInt(process.env.SLOW_QUERY_THRESHOLD_MS || '400', 10);

// Warn at startup if DB host is remote and TLS/SSL is not enforced [H4]
if (process.env.DATABASE_URL) {
    try {
        const urlStr = process.env.DATABASE_URL.replace(/^mysql:\/\//, 'http://');
        const parsed = new URL(urlStr);
        const isLocal = ['localhost', '127.0.0.1', '::1'].includes(parsed.hostname);
        const hasTls = parsed.searchParams.has('sslmode') || parsed.searchParams.has('sslaccept') || parsed.searchParams.has('sslcert');
        if (!isLocal && !hasTls) {
            console.warn('[Security Warning] Remote MySQL host detected without enforced TLS/SSL encryption. See docs/DB_TLS_SETUP.md to enable TLS.');
        }
    } catch {
        if (!process.env.DATABASE_URL.includes('localhost') && !process.env.DATABASE_URL.includes('127.0.0.1') && !process.env.DATABASE_URL.includes('sslmode')) {
            console.warn('[Security Warning] Remote MySQL host detected without enforced TLS/SSL encryption. See docs/DB_TLS_SETUP.md to enable TLS.');
        }
    }
}

function buildTunedDbUrl(rawUrl?: string): string | undefined {
    if (!rawUrl) return undefined;
    try {
        const hasQuery = rawUrl.includes('?');
        const additions: string[] = [];
        if (!rawUrl.includes('connection_limit=')) additions.push('connection_limit=15');
        if (!rawUrl.includes('pool_timeout=')) additions.push('pool_timeout=20');
        if (additions.length === 0) return rawUrl;
        return `${rawUrl}${hasQuery ? '&' : '?'}${additions.join('&')}`;
    } catch {
        return rawUrl;
    }
}

const tunedDbUrl = buildTunedDbUrl(process.env.DATABASE_URL);

const clientConfig: any = {
    datasources: tunedDbUrl ? {
        db: {
            url: tunedDbUrl,
        },
    } : undefined,
    log: isDev ? [
        { emit: 'event', level: 'query' },
        { emit: 'stdout', level: 'error' },
        { emit: 'stdout', level: 'warn' },
    ] : ['error'],
};

export const prisma: PrismaClient = globalForPrisma.prisma || new PrismaClientClass(clientConfig);

if (isDev && !globalForPrisma.prisma) {
    try {
        if (typeof (prisma as any).$on === 'function') {
            (prisma as any).$on('query', (e: any) => {
                const duration = e.duration;
                const query = e.query;
                const store = prismaQueryStorage.getStore();
                if (store) {
                    store.count++;
                    store.totalDurationMs += duration;
                    if (duration >= SLOW_QUERY_THRESHOLD) {
                        store.slowCount++;
                    }
                    store.queries.push({ query, duration });
                }

                if (duration >= SLOW_QUERY_THRESHOLD) {
                    console.warn(`[Prisma Slow Query] ${duration}ms | ${query.replace(/\s+/g, ' ').slice(0, 180)}`);
                }
            });
        }
    } catch (e) {
        console.warn('[Prisma] Failed to bind dev query logger:', e);
    }
}

if (process.env.NODE_ENV !== 'production') globalForPrisma.prisma = prisma;

// Non-blocking connection pool warmup to eliminate cold-start TCP/MySQL handshake penalty (~2.6s) on first user request
const globalForWarmup = globalThis as unknown as { __prismaWarmedUp?: boolean };
if (!globalForWarmup.__prismaWarmedUp && process.env.DATABASE_URL) {
    globalForWarmup.__prismaWarmedUp = true;
    Promise.resolve()
        .then(() => (prisma as any).$queryRawUnsafe('SELECT 1'))
        .catch(() => {});
}

export default prisma;
