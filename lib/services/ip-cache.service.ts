// Server-side in-memory cache manager for Inpatient (IP) module
// Provides low-latency caching and synchronized cache invalidation

class IpServerCache {
  private activeAdmissions: any = null;
  private activeAdmissionsTime = 0;

  private dischargedAdmissions: any = null;
  private dischargedAdmissionsTime = 0;

  private ipStats: any = null;
  private ipStatsTime = 0;

  private admissionsList: any = null;
  private admissionsListTime = 0;
  private admissionsListKey = '';

  private wardLookup: Map<string, any> | null = null;
  private wardLookupTime = 0;

  private roomWardLookup: Map<string, any> | null = null;
  private roomWardLookupTime = 0;

  private allWards: any[] | null = null;
  private allWardsTime = 0;

  private admissionDetails = new Map<string, { data: any; time: number }>();
  private doctorNotes = new Map<string, { data: any; time: number }>();
  private surgicalNotes = new Map<string, { data: any; time: number }>();
  private medications = new Map<string, { data: any; time: number }>();
  private billingCalculations = new Map<string, { data: any; time: number }>();

  // TTL constants
  private readonly TTL_DEFAULT = 15000; // 15 seconds
  private readonly TTL_WARD_LOOKUP = 60000; // 60 seconds

  // Active Admissions
  getActiveAdmissions(): any | null {
    if (this.activeAdmissions && Date.now() - this.activeAdmissionsTime < this.TTL_DEFAULT) {
      return this.activeAdmissions;
    }
    return null;
  }

  setActiveAdmissions(data: any): void {
    this.activeAdmissions = data;
    this.activeAdmissionsTime = Date.now();
  }

  invalidateActiveAdmissions(): void {
    this.activeAdmissions = null;
    this.activeAdmissionsTime = 0;
  }

  // Discharged Admissions
  getDischargedAdmissions(): any | null {
    if (this.dischargedAdmissions && Date.now() - this.dischargedAdmissionsTime < this.TTL_DEFAULT) {
      return this.dischargedAdmissions;
    }
    return null;
  }

  setDischargedAdmissions(data: any): void {
    this.dischargedAdmissions = data;
    this.dischargedAdmissionsTime = Date.now();
  }

  invalidateDischargedAdmissions(): void {
    this.dischargedAdmissions = null;
    this.dischargedAdmissionsTime = 0;
  }

  // IP Stats
  getIpStats(): any | null {
    if (this.ipStats && Date.now() - this.ipStatsTime < this.TTL_DEFAULT) {
      return this.ipStats;
    }
    return null;
  }

  setIpStats(data: any): void {
    this.ipStats = data;
    this.ipStatsTime = Date.now();
  }

  invalidateIpStats(): void {
    this.ipStats = null;
    this.ipStatsTime = 0;
  }

  // Admissions List
  getAdmissionsList(key: string): any | null {
    if (this.admissionsList && this.admissionsListKey === key && Date.now() - this.admissionsListTime < this.TTL_DEFAULT) {
      return this.admissionsList;
    }
    return null;
  }

  setAdmissionsList(key: string, data: any): void {
    this.admissionsList = data;
    this.admissionsListKey = key;
    this.admissionsListTime = Date.now();
  }

  invalidateAdmissionsList(): void {
    this.admissionsList = null;
    this.admissionsListTime = 0;
  }

  // Ward Lookups
  getWardLookup(): Map<string, any> | null {
    if (this.wardLookup && Date.now() - this.wardLookupTime < this.TTL_WARD_LOOKUP) {
      return this.wardLookup;
    }
    return null;
  }

  setWardLookup(lookup: Map<string, any>): void {
    this.wardLookup = lookup;
    this.wardLookupTime = Date.now();
  }

  getRoomWardLookup(): Map<string, any> | null {
    if (this.roomWardLookup && Date.now() - this.roomWardLookupTime < this.TTL_WARD_LOOKUP) {
      return this.roomWardLookup;
    }
    return null;
  }

  setRoomWardLookup(lookup: Map<string, any>): void {
    this.roomWardLookup = lookup;
    this.roomWardLookupTime = Date.now();
  }

  invalidateWardLookups(): void {
    this.wardLookup = null;
    this.wardLookupTime = 0;
    this.roomWardLookup = null;
    this.roomWardLookupTime = 0;
    this.allWards = null;
    this.allWardsTime = 0;
  }

  getAllWards(): any[] | null {
    if (this.allWards && Date.now() - this.allWardsTime < this.TTL_WARD_LOOKUP) {
      return this.allWards;
    }
    return null;
  }

  setAllWards(wards: any[]): void {
    this.allWards = wards;
    this.allWardsTime = Date.now();
  }

  // Admission Details
  getAdmissionDetails(id: string): any | null {
    const item = this.admissionDetails.get(id);
    if (item && Date.now() - item.time < this.TTL_DEFAULT) {
      return item.data;
    }
    return null;
  }

  setAdmissionDetails(id: string, data: any): void {
    this.admissionDetails.set(id, { data, time: Date.now() });
    if (this.admissionDetails.size > 200) {
      const oldestKey = this.admissionDetails.keys().next().value;
      if (oldestKey) this.admissionDetails.delete(oldestKey);
    }
  }

  invalidateAdmissionDetails(id?: string): void {
    if (id) {
      this.admissionDetails.delete(id);
    } else {
      this.admissionDetails.clear();
    }
  }

  // Doctor Notes
  getDoctorNotes(admissionId: string): any | null {
    const item = this.doctorNotes.get(admissionId);
    if (item && Date.now() - item.time < this.TTL_DEFAULT) {
      return item.data;
    }
    return null;
  }

  setDoctorNotes(admissionId: string, data: any): void {
    this.doctorNotes.set(admissionId, { data, time: Date.now() });
  }

  invalidateDoctorNotes(admissionId?: string): void {
    if (admissionId) {
      this.doctorNotes.delete(admissionId);
    } else {
      this.doctorNotes.clear();
    }
  }

  // Surgical Notes
  getSurgicalNotes(admissionId: string): any | null {
    const item = this.surgicalNotes.get(admissionId);
    if (item && Date.now() - item.time < this.TTL_DEFAULT) {
      return item.data;
    }
    return null;
  }

  setSurgicalNotes(admissionId: string, data: any): void {
    this.surgicalNotes.set(admissionId, { data, time: Date.now() });
  }

  invalidateSurgicalNotes(admissionId?: string): void {
    if (admissionId) {
      this.surgicalNotes.delete(admissionId);
    } else {
      this.surgicalNotes.clear();
    }
  }

  // Medications
  getMedications(admissionId: string): any | null {
    const item = this.medications.get(admissionId);
    if (item && Date.now() - item.time < this.TTL_DEFAULT) {
      return item.data;
    }
    return null;
  }

  setMedications(admissionId: string, data: any): void {
    this.medications.set(admissionId, { data, time: Date.now() });
  }

  invalidateMedications(admissionId?: string): void {
    if (admissionId) {
      this.medications.delete(admissionId);
    } else {
      this.medications.clear();
    }
  }

  // Billing Calculations
  getBillingCalculation(admissionId: string): any | null {
    const item = this.billingCalculations.get(admissionId);
    if (item && Date.now() - item.time < this.TTL_DEFAULT) {
      return item.data;
    }
    return null;
  }

  setBillingCalculation(admissionId: string, data: any): void {
    this.billingCalculations.set(admissionId, { data, time: Date.now() });
  }

  invalidateBillingCalculation(admissionId?: string): void {
    if (admissionId) {
      this.billingCalculations.delete(admissionId);
    } else {
      this.billingCalculations.clear();
    }
  }

  // Global Invalidation on Admission Mutation
  invalidateAllAdmissionData(admissionId?: string): void {
    this.invalidateActiveAdmissions();
    this.invalidateDischargedAdmissions();
    this.invalidateIpStats();
    this.invalidateAdmissionsList();
    if (admissionId) {
      this.invalidateAdmissionDetails(admissionId);
      this.invalidateDoctorNotes(admissionId);
      this.invalidateSurgicalNotes(admissionId);
      this.invalidateMedications(admissionId);
      this.invalidateBillingCalculation(admissionId);
    }
  }
}

export const ipServerCache = new IpServerCache();
