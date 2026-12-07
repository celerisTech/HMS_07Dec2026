// lib/services/ward-cache.service.ts

/**
 * Global In-Memory Cache for Wards and Bed Occupancy.
 * Ensures the table and stats appear instantly when switching between module tabs.
 */

class WardCacheService {
  private static instance: WardCacheService;
  private cachedWards: any[] | null = null;
  private lastUpdate: number = 0;

  private constructor() {}

  public static getInstance(): WardCacheService {
    if (!WardCacheService.instance) {
      WardCacheService.instance = new WardCacheService();
    }
    return WardCacheService.instance;
  }

  public setWards(wards: any[]) {
    this.cachedWards = wards;
    this.lastUpdate = Date.now();
  }

  public getWards(): any[] | null {
    return this.cachedWards;
  }

  public clear() {
    this.cachedWards = null;
    this.lastUpdate = 0;
  }
}

export const wardCache = WardCacheService.getInstance();
