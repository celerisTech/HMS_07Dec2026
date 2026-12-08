import { serverCache } from '@/lib/services/server-cache.service';
import { ipServerCache } from '@/lib/services/ip-cache.service';

// In-memory caching for investigation billing queue (eliminates WAN DB roundtrips)
let cachedInvestigationQueue: { queue: any[]; nextBillNo: string } | null = null;
let lastQueueFetchTime = 0;
let cachedIpAllQueue: { queue: any[]; nextBillNo: string } | null = null;
let lastIpAllQueueFetchTime = 0;
export const QUEUE_CACHE_TTL = 3000;

export function getCachedInvestigationQueue(includeAllActiveIP: boolean) {
    const now = Date.now();
    if (!includeAllActiveIP && cachedInvestigationQueue && (now - lastQueueFetchTime < QUEUE_CACHE_TTL)) {
        return cachedInvestigationQueue;
    }
    if (includeAllActiveIP && cachedIpAllQueue && (now - lastIpAllQueueFetchTime < QUEUE_CACHE_TTL)) {
        return cachedIpAllQueue;
    }
    return null;
}

export function setCachedInvestigationQueue(includeAllActiveIP: boolean, data: { queue: any[]; nextBillNo: string }) {
    const now = Date.now();
    if (includeAllActiveIP) {
        cachedIpAllQueue = data;
        lastIpAllQueueFetchTime = now;
    } else {
        cachedInvestigationQueue = data;
        lastQueueFetchTime = now;
    }
}

export function invalidateInvestigationQueueCache() {
    cachedInvestigationQueue = null;
    lastQueueFetchTime = 0;
    cachedIpAllQueue = null;
    lastIpAllQueueFetchTime = 0;
    serverCache.invalidatePrefix('billing:');
    serverCache.invalidatePrefix('ip:');
    ipServerCache.invalidateAllAdmissionData();
}
