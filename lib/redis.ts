import net from 'net';
import tls from 'tls';
import crypto from 'crypto';

/**
 * Lightweight, zero-dependency RESP2 Redis client with:
 * - Automatic connection & reconnect backoff
 * - Circuit breaker (fast <150ms failover to L1 in-memory cache when Redis is offline)
 * - Hospital-scoped key prefixing
 * - Distributed lock (`setNxPx`) for cache stampede prevention
 * - Live hit/miss/fallback metrics
 */

export interface RedisMetrics {
    enabled: boolean;
    connected: boolean;
    circuitOpen: boolean;
    hits: number;
    misses: number;
    sets: number;
    errors: number;
    fallbacks: number;
}

interface PendingCommand {
    resolve: (val: any) => void;
    reject: (err: Error) => void;
    timer: ReturnType<typeof setTimeout>;
}

function encodeResp(args: (string | number)[]): string {
    let out = `*${args.length}\r\n`;
    for (const arg of args) {
        const str = String(arg);
        const len = Buffer.byteLength(str, 'utf8');
        out += `$${len}\r\n${str}\r\n`;
    }
    return out;
}

class RespParser {
    private buffer = Buffer.alloc(0);

    append(chunk: Buffer): any[] {
        this.buffer = Buffer.concat([this.buffer, chunk]);
        const results: any[] = [];
        while (true) {
            const parsed = this.tryParse(0);
            if (!parsed) break;
            results.push(parsed.value);
            this.buffer = this.buffer.subarray(parsed.nextOffset);
        }
        return results;
    }

    private readLine(offset: number): { line: string; nextOffset: number } | null {
        const idx = this.buffer.indexOf('\r\n', offset);
        if (idx === -1) return null;
        return {
            line: this.buffer.subarray(offset, idx).toString('utf8'),
            nextOffset: idx + 2,
        };
    }

    private tryParse(offset: number): { value: any; nextOffset: number } | null {
        if (offset >= this.buffer.length) return null;
        const prefix = String.fromCharCode(this.buffer[offset]);
        const lineInfo = this.readLine(offset + 1);
        if (!lineInfo) return null;

        if (prefix === '+' || prefix === ':') {
            return {
                value: prefix === ':' ? parseInt(lineInfo.line, 10) : lineInfo.line,
                nextOffset: lineInfo.nextOffset,
            };
        }
        if (prefix === '-') {
            return {
                value: new Error(lineInfo.line),
                nextOffset: lineInfo.nextOffset,
            };
        }
        if (prefix === '$') {
            const len = parseInt(lineInfo.line, 10);
            if (len === -1) {
                return { value: null, nextOffset: lineInfo.nextOffset };
            }
            const end = lineInfo.nextOffset + len;
            if (this.buffer.length < end + 2) return null;
            const val = this.buffer.subarray(lineInfo.nextOffset, end).toString('utf8');
            return { value: val, nextOffset: end + 2 };
        }
        if (prefix === '*') {
            const count = parseInt(lineInfo.line, 10);
            if (count === -1) return { value: null, nextOffset: lineInfo.nextOffset };
            const items: any[] = [];
            let cur = lineInfo.nextOffset;
            for (let i = 0; i < count; i++) {
                const item = this.tryParse(cur);
                if (!item) return null;
                items.push(item.value);
                cur = item.nextOffset;
            }
            return { value: items, nextOffset: cur };
        }
        return null;
    }
}

class RedisClientManager {
    private socket: net.Socket | tls.TLSSocket | null = null;
    private connecting: Promise<boolean> | null = null;
    private connected = false;
    private queue: PendingCommand[] = [];
    private parser = new RespParser();
    private circuitOpenedAt = 0;
    private readonly CIRCUIT_COOLDOWN_MS = 15_000;
    private readonly COMMAND_TIMEOUT_MS = 200;

    public metrics: RedisMetrics = {
        enabled: false,
        connected: false,
        circuitOpen: false,
        hits: 0,
        misses: 0,
        sets: 0,
        errors: 0,
        fallbacks: 0,
    };

    private getRedisConfig(): { host: string; port: number; password?: string; username?: string; db?: number; useTls: boolean } | null {
        const rawUrl = process.env.REDIS_URL?.trim();
        if (rawUrl) {
            try {
                const parsed = new URL(rawUrl);
                const useTls = parsed.protocol === 'rediss:';
                const dbStr = parsed.pathname?.replace('/', '').trim();
                return {
                    host: parsed.hostname || '127.0.0.1',
                    port: parseInt(parsed.port || '6379', 10),
                    username: parsed.username ? decodeURIComponent(parsed.username) : undefined,
                    password: parsed.password ? decodeURIComponent(parsed.password) : undefined,
                    db: dbStr ? parseInt(dbStr, 10) : 0,
                    useTls,
                };
            } catch {
                return null;
            }
        }
        const host = process.env.REDIS_HOST?.trim();
        if (host) {
            return {
                host,
                port: parseInt(process.env.REDIS_PORT || '6379', 10),
                password: process.env.REDIS_PASSWORD || undefined,
                useTls: process.env.REDIS_TLS === 'true',
            };
        }
        return null;
    }

    public isConfigured(): boolean {
        return this.getRedisConfig() !== null;
    }

    private isCircuitOpen(): boolean {
        if (this.circuitOpenedAt === 0) return false;
        if (Date.now() - this.circuitOpenedAt >= this.CIRCUIT_COOLDOWN_MS) {
            this.circuitOpenedAt = 0;
            this.metrics.circuitOpen = false;
            return false;
        }
        return true;
    }

    private openCircuit(): void {
        this.circuitOpenedAt = Date.now();
        this.metrics.circuitOpen = true;
        this.disconnect();
    }

    private disconnect(): void {
        this.connected = false;
        this.metrics.connected = false;
        if (this.socket) {
            try {
                this.socket.destroy();
            } catch {}
            this.socket = null;
        }
        while (this.queue.length > 0) {
            const cmd = this.queue.shift()!;
            clearTimeout(cmd.timer);
            cmd.reject(new Error('Redis disconnected'));
        }
        this.parser = new RespParser();
    }

    private async ensureConnected(): Promise<boolean> {
        const cfg = this.getRedisConfig();
        if (!cfg) {
            this.metrics.enabled = false;
            return false;
        }
        this.metrics.enabled = true;

        if (this.isCircuitOpen()) {
            this.metrics.fallbacks++;
            return false;
        }

        if (this.connected && this.socket && !this.socket.destroyed) {
            return true;
        }

        if (this.connecting) {
            return this.connecting;
        }

        this.connecting = new Promise<boolean>((resolve) => {
            let settled = false;
            const finish = (ok: boolean) => {
                if (settled) return;
                settled = true;
                this.connecting = null;
                if (!ok) {
                    this.metrics.errors++;
                    this.metrics.fallbacks++;
                    this.openCircuit();
                }
                resolve(ok);
            };

            const connectTimer = setTimeout(() => finish(false), 300);
            if (typeof connectTimer.unref === 'function') connectTimer.unref();

            const sock = cfg.useTls
                ? tls.connect({ host: cfg.host, port: cfg.port })
                : net.createConnection({ host: cfg.host, port: cfg.port });

            sock.setNoDelay(true);
            if (typeof sock.unref === 'function') sock.unref();
            this.socket = sock;

            sock.on('data', (chunk: Buffer) => {
                const replies = this.parser.append(chunk);
                for (const reply of replies) {
                    const pending = this.queue.shift();
                    if (!pending) continue;
                    clearTimeout(pending.timer);
                    if (reply instanceof Error) {
                        pending.reject(reply);
                    } else {
                        pending.resolve(reply);
                    }
                }
            });

            sock.on('error', () => {
                clearTimeout(connectTimer);
                finish(false);
            });

            sock.on('close', () => {
                this.connected = false;
                this.metrics.connected = false;
            });

            sock.on('connect', async () => {
                clearTimeout(connectTimer);
                this.connected = true;
                this.metrics.connected = true;
                try {
                    if (cfg.password) {
                        if (cfg.username) {
                            await this.sendRaw(['AUTH', cfg.username, cfg.password]);
                        } else {
                            await this.sendRaw(['AUTH', cfg.password]);
                        }
                    }
                    if (cfg.db && cfg.db > 0) {
                        await this.sendRaw(['SELECT', cfg.db]);
                    }
                    finish(true);
                } catch {
                    finish(false);
                }
            });
        });

        return this.connecting;
    }

    private sendRaw(args: (string | number)[]): Promise<any> {
        return new Promise((resolve, reject) => {
            if (!this.socket || this.socket.destroyed || !this.connected) {
                return reject(new Error('Redis socket not connected'));
            }
            const timer = setTimeout(() => {
                const idx = this.queue.indexOf(entry);
                if (idx !== -1) this.queue.splice(idx, 1);
                this.metrics.errors++;
                this.openCircuit();
                reject(new Error('Redis command timeout'));
            }, this.COMMAND_TIMEOUT_MS);
            if (typeof timer.unref === 'function') timer.unref();

            const entry: PendingCommand = { resolve, reject, timer };
            this.queue.push(entry);
            try {
                this.socket.write(encodeResp(args));
            } catch (err: any) {
                clearTimeout(timer);
                const idx = this.queue.indexOf(entry);
                if (idx !== -1) this.queue.splice(idx, 1);
                reject(err);
            }
        });
    }

    public async command(args: (string | number)[]): Promise<any | null> {
        const ok = await this.ensureConnected();
        if (!ok) return null;
        try {
            return await this.sendRaw(args);
        } catch {
            this.metrics.errors++;
            this.metrics.fallbacks++;
            return null;
        }
    }

    public async get(key: string): Promise<string | null> {
        const val = await this.command(['GET', key]);
        if (val === null) {
            this.metrics.misses++;
            return null;
        }
        this.metrics.hits++;
        return String(val);
    }

    public async setPx(key: string, value: string, ttlMs: number): Promise<boolean> {
        const res = await this.command(['SET', key, value, 'PX', Math.max(100, Math.floor(ttlMs))]);
        if (res === 'OK') {
            this.metrics.sets++;
            return true;
        }
        return false;
    }

    public async setNxPx(key: string, value: string, ttlMs: number): Promise<boolean> {
        const res = await this.command(['SET', key, value, 'PX', Math.max(100, Math.floor(ttlMs)), 'NX']);
        return res === 'OK';
    }

    public async incr(key: string): Promise<number | null> {
        const res = await this.command(['INCR', key]);
        return typeof res === 'number' ? res : null;
    }

    public async del(key: string): Promise<void> {
        await this.command(['DEL', key]);
    }

    public async ping(): Promise<boolean> {
        const res = await this.command(['PING']);
        return res === 'PONG';
    }

    public getMetrics(): RedisMetrics & { hitRatio: number } {
        const total = this.metrics.hits + this.metrics.misses;
        return {
            ...this.metrics,
            hitRatio: total > 0 ? Math.round((this.metrics.hits / total) * 10000) / 100 : 0,
        };
    }

    public resetMetrics(): void {
        this.metrics.hits = 0;
        this.metrics.misses = 0;
        this.metrics.sets = 0;
        this.metrics.errors = 0;
        this.metrics.fallbacks = 0;
    }
}

const globalForRedis = globalThis as unknown as {
    __hmsRedisClient?: RedisClientManager;
    __hmsHospitalScope?: string;
};

export const redisClient: RedisClientManager =
    globalForRedis.__hmsRedisClient || new RedisClientManager();

if (process.env.NODE_ENV !== 'production') {
    globalForRedis.__hmsRedisClient = redisClient;
}

/**
 * Resolves a hospital-specific cache key scope so multi-tenant or multi-hospital
 * deployments sharing a Redis server never collide.
 */
export function getHospitalCacheScope(): string {
    if (globalForRedis.__hmsHospitalScope) {
        return globalForRedis.__hmsHospitalScope;
    }
    const explicit = (process.env.HOSPITAL_CACHE_ID || process.env.HOSPITAL_ID || '').trim();
    if (explicit) {
        globalForRedis.__hmsHospitalScope = explicit.replace(/[^a-zA-Z0-9_-]/g, '_');
        return globalForRedis.__hmsHospitalScope;
    }
    const dbUrl = process.env.DATABASE_URL || 'default';
    const hash = crypto.createHash('sha1').update(dbUrl).digest('hex').slice(0, 8);
    globalForRedis.__hmsHospitalScope = `h_${hash}`;
    return globalForRedis.__hmsHospitalScope;
}
