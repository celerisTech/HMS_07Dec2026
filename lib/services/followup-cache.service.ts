// lib/services/followup-cache.service.ts
import { hmsStore } from './store.service';

/**
 * Global In-Memory Cache for Patient Follow-Ups.
 * Mirroring the pattern of ward-cache.service.ts and diagnostics-cache.service.ts.
 */
class FollowUpCacheService {
  private static instance: FollowUpCacheService;

  private constructor() {}

  public static getInstance(): FollowUpCacheService {
    if (!FollowUpCacheService.instance) {
      FollowUpCacheService.instance = new FollowUpCacheService();
    }
    return FollowUpCacheService.instance;
  }

  /**
   * Clears a specific date's follow-up cache.
   */
  public clearDateCache(date: string) {
    hmsStore.clear(`followups-date-${date}`);
  }

  /**
   * Clears a specific patient's follow-up cache.
   */
  public clearPatientCache(patientId: string) {
    hmsStore.clear(`followups-patient-${patientId}`);
  }

  /**
   * Clears all follow-up related caches.
   */
  public clearAll() {
    // This is more complex because hmsStore doesn't support prefix clearing yet,
    // but the individual clear methods above handle specific cases.
    // For now, we rely on the specific clear methods.
  }
}

export const followupCache = FollowUpCacheService.getInstance();
