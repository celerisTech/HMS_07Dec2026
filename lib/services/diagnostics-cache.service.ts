// lib/services/diagnostics-cache.service.ts

/**
 * Global In-Memory Cache for Diagnostics.
 * This ensures that when you switch from Dashboard to Diagnostics, 
 * the data appears instantly without a loading spinner.
 */

class DiagnosticsCacheService {
  private static instance: DiagnosticsCacheService;
  private cachedOrders: any[] | null = null;
  private cachedMasterTests: any[] | null = null;
  private lastUpdate: number = 0;

  private constructor() {}

  public static getInstance(): DiagnosticsCacheService {
    if (!DiagnosticsCacheService.instance) {
      DiagnosticsCacheService.instance = new DiagnosticsCacheService();
    }
    return DiagnosticsCacheService.instance;
  }

  public setOrders(orders: any[]) {
    this.cachedOrders = orders;
    this.lastUpdate = Date.now();
  }

  public getOrders(): any[] | null {
    return this.cachedOrders;
  }

  public setMasterTests(tests: any[]) {
    this.cachedMasterTests = tests;
    this.lastUpdate = Date.now();
  }

  public getMasterTests(): any[] | null {
    return this.cachedMasterTests;
  }

  public isStale(timeoutMs: number = 300000): boolean { // 5 minutes default
    return !this.cachedOrders || (Date.now() - this.lastUpdate > timeoutMs);
  }

  public clear() {
    this.cachedOrders = null;
    this.cachedMasterTests = null;
    this.lastUpdate = 0;
  }
}

export const diagnosticsCache = DiagnosticsCacheService.getInstance();
