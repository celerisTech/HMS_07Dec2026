// lib/services/dashboard-cache.service.ts

/**
 * Global In-Memory Cache for Dashboard Analytics.
 * Ensures the dashboard numbers appear instantly when the app starts or when returning from other modules.
 */

class DashboardCacheService {
  private static instance: DashboardCacheService;
  private cachedAnalytics: any | null = null;
  private lastUpdate: number = 0;

  private constructor() {}

  public static getInstance(): DashboardCacheService {
    if (!DashboardCacheService.instance) {
      DashboardCacheService.instance = new DashboardCacheService();
    }
    return DashboardCacheService.instance;
  }

  public setAnalytics(data: any) {
    this.cachedAnalytics = data;
    this.lastUpdate = Date.now();
  }

  public getAnalytics(): any | null {
    return this.cachedAnalytics;
  }

  public isStale(timeoutMs: number = 600000): boolean { // 10 minutes for dashboard
    return !this.cachedAnalytics || (Date.now() - this.lastUpdate > timeoutMs);
  }

  public clear() {
    this.cachedAnalytics = null;
    this.lastUpdate = 0;
  }
}

export const dashboardCache = DashboardCacheService.getInstance();
