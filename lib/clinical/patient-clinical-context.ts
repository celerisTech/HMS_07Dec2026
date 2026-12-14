/**
 * Centralized Patient Clinical Context Resolver
 * 
 * Provides unified, type-safe extraction of patient clinical history,
 * comorbidity flags (DM, HTN, CAD, Asthma), past surgeries, and
 * chronological multi-day vitals/observations for Inpatient Clinical Forms (RH/006, RH/007, RH/008).
 */

import { formatDate } from '@/lib/utils/format';

export interface ObservationMetric {
  id: string;
  admissionId: string;
  observationDate: string; // ISO String
  dateStr: string;        // DD/MM/YYYY
  timeStr: string;        // HH:mm AM/PM or HH:mm
  temperature: string | null;
  bloodPressure: string | null;
  pulse: string | null;
  spO2: string | null;
  respiratoryRate: string | null;
  painScore: string | null;
  o2FlowRate: string | null;
  urineOutput: string | null;
  ivFluids: string | null;
  notes: string | null;
}

export interface ComorbidityFlags {
  hasDM: boolean;
  hasHTN: boolean;
  hasCAD: boolean;
  hasAsthma: boolean;
  rawPastSurgeries: string;
  hasPastSurgeries: boolean;
  preExistingDiseasesSummary: string;
  familyHistorySummary: string;
  personalHistorySummary: string;
}

export interface PatientClinicalContext {
  patientId: string;
  admissionId: string;
  comorbidities: ComorbidityFlags;
  pastMedicalHistoryDisplay: string;
  pastSurgeriesDisplay: string;
  observationsByDate: Map<string, ObservationMetric[]>;
  sortedObservationDates: string[];
  getObservationForDate: (dateStr: string) => ObservationMetric | null;
  getClosestPreviousObservation: (beforeDateStr: string) => ObservationMetric | null;
  formatVitalsDisplay: (obs: ObservationMetric | null) => string;
  generateComparativeVitalsBlock: (current: ObservationMetric | null, previous: ObservationMetric | null) => string;
}

/**
 * Normalizes any date input into standard DD/MM/YYYY
 */
export function normalizeDateToDDMMYYYY(input: Date | string | null | undefined): string {
  if (!input) return formatDate(new Date());
  try {
    const formatted = formatDate(input);
    if (formatted && formatted !== '-') return formatted;
    const d = new Date(input);
    if (!isNaN(d.getTime())) return formatDate(d);
  } catch {
    // fallback
  }
  return formatDate(new Date());
}

/**
 * Extracts comorbidity flags (DM, HTN, CAD, Asthma) and past surgeries from patient medical records.
 */
export function extractComorbidityFlags(patient: Record<string, unknown> | null | undefined): ComorbidityFlags {
  if (!patient) {
    return {
      hasDM: false,
      hasHTN: false,
      hasCAD: false,
      hasAsthma: false,
      rawPastSurgeries: '',
      hasPastSurgeries: false,
      preExistingDiseasesSummary: '',
      familyHistorySummary: '',
      personalHistorySummary: ''
    };
  }

  // Extract medical history records (support array or single object)
  const medHistList = Array.isArray(patient.medicalHistory)
    ? patient.medicalHistory
    : (patient.medicalHistory ? [patient.medicalHistory] : []);

  const preExistingDiseasesList: string[] = [];
  const chronicConditionsList: string[] = [];
  const familyHistoryList: string[] = [];
  const pastSurgeriesList: string[] = [];
  const personalHistoryParts: string[] = [];

  const parsePersonalHistoryObj = (ph: any) => {
    if (!ph || typeof ph !== 'object') return;
    if (personalHistoryParts.length > 0) return;
    const items: string[] = [];
    if (ph.smoking !== undefined) {
      items.push(`Smoking: ${ph.smoking ? (ph.smokingDetails ? `Yes (${ph.smokingDetails})` : 'Yes') : 'No'}`);
    }
    if (ph.alcohol !== undefined) {
      items.push(`Alcohol: ${ph.alcohol ? (ph.alcoholDetails ? `Yes (${ph.alcoholDetails})` : 'Yes') : 'No'}`);
    }
    if (ph.tobacco !== undefined) {
      items.push(`Tobacco Chewer: ${ph.tobacco ? (ph.tobaccoDetails ? `Yes (${ph.tobaccoDetails})` : 'Yes') : 'No'}`);
    }
    if (ph.personalNotes && typeof ph.personalNotes === 'string' && ph.personalNotes.trim()) {
      items.push(`Notes: ${ph.personalNotes.trim()}`);
    }
    if (items.length > 0) personalHistoryParts.push(items.join(' | '));
  };

  medHistList.forEach((mh: Record<string, unknown>) => {
    if (mh.preExistingDiseases && typeof mh.preExistingDiseases === 'string') {
      preExistingDiseasesList.push(mh.preExistingDiseases);
    }
    if (mh.chronicConditions && typeof mh.chronicConditions === 'string') {
      chronicConditionsList.push(mh.chronicConditions);
    }
    if (mh.familyMedicalHistory && typeof mh.familyMedicalHistory === 'string') {
      familyHistoryList.push(mh.familyMedicalHistory);
    }
    if (mh.pastSurgeries && typeof mh.pastSurgeries === 'string') {
      pastSurgeriesList.push(mh.pastSurgeries);
    }
    if (mh.notes && typeof mh.notes === 'string') {
      chronicConditionsList.push(mh.notes);
      if (mh.notes.trim().startsWith('{')) {
        try {
          const parsedNotes = JSON.parse(mh.notes);
          if (parsedNotes?.personalHistory) {
            parsePersonalHistoryObj(parsedNotes.personalHistory);
          }
        } catch {}
      }
    }
  });

  // Also extract conditions, familyHistory & personalHistory from OP visits if present
  if (Array.isArray(patient.opVisits)) {
    (patient.opVisits as Record<string, unknown>[]).forEach((op) => {
      if (op.diagnosis && typeof op.diagnosis === 'string') {
        chronicConditionsList.push(op.diagnosis);
      }
      if (op.chiefComplaint && typeof op.chiefComplaint === 'string') {
        chronicConditionsList.push(op.chiefComplaint);
      }
      if (op.notes && typeof op.notes === 'string' && op.notes.trim().startsWith('{')) {
        try {
          const opNotes = JSON.parse(op.notes);
          if (Array.isArray(opNotes?.comorbidities)) {
            opNotes.comorbidities.forEach((c: unknown) => {
              if (typeof c === 'string' && c.trim() && c !== 'OTHERS') {
                preExistingDiseasesList.push(c.trim());
              }
            });
          }
          if (opNotes?.familyHistory && typeof opNotes.familyHistory === 'string' && familyHistoryList.length === 0) {
            familyHistoryList.push(opNotes.familyHistory);
          }
          if (opNotes?.personalHistory) {
            parsePersonalHistoryObj(opNotes.personalHistory);
          } else if (opNotes?.smoking !== undefined || opNotes?.alcohol !== undefined || opNotes?.tobacco !== undefined) {
            parsePersonalHistoryObj({
              smoking: opNotes.smoking,
              smokingDetails: opNotes.smokingDetails,
              alcohol: opNotes.alcohol,
              alcoholDetails: opNotes.alcoholDetails,
              tobacco: opNotes.tobacco,
              tobaccoDetails: opNotes.tobaccoDetails,
            });
          }
        } catch {}
      }
    });
  }

  const combinedConditions = `${preExistingDiseasesList.join(' ')} ${chronicConditionsList.join(' ')}`.toLowerCase();

  // Pattern detection for standard clinical comorbidities
  const hasDM = /\b(diabetes|dm|t2dm|t1dm|sugar|diabetic|iddm|niddm)\b/i.test(combinedConditions);
  const hasHTN = /\b(hypertension|htn|high\s*bp|blood\s*pressure)\b/i.test(combinedConditions);
  const hasCAD = /\b(cad|cardiac|coronary|heart\s*disease|myocardial|ihd|angina)\b/i.test(combinedConditions);
  const hasAsthma = /\b(asthma|bronchial\s*asthma|wheezing|copd|reactive\s*airway)\b/i.test(combinedConditions);

  const rawPastSurgeries = pastSurgeriesList.filter(Boolean).join('; ').trim();
  const hasPastSurgeries = Boolean(
    rawPastSurgeries &&
    !/^no\b|^none\b|^nil\b|^no\s*past/i.test(rawPastSurgeries.trim())
  );

  return {
    hasDM,
    hasHTN,
    hasCAD,
    hasAsthma,
    rawPastSurgeries,
    hasPastSurgeries,
    preExistingDiseasesSummary: preExistingDiseasesList.join(', ').trim(),
    familyHistorySummary: familyHistoryList.join(', ').trim(),
    personalHistorySummary: personalHistoryParts.join(' | ').trim()
  };
}

/**
 * Resolves full patient clinical context including comorbidities and chronological observations.
 */
export function resolvePatientClinicalContext(
  admission: Record<string, unknown> | null | undefined,
  externalObservations?: Record<string, unknown>[],
  savedFormsMap?: Record<string, any>
): PatientClinicalContext {
  const patient = (admission?.patient as Record<string, unknown>) || null;
  const patientId = String(patient?.id || admission?.patientId || '');
  const admissionId = String(admission?.id || '');

  const comorbidities = extractComorbidityFlags(patient);

  // Extract and synthesize comprehensive past medical history string
  const medHistRaw = Array.isArray(patient?.medicalHistory)
    ? (patient?.medicalHistory as Record<string, unknown>[])
    : (patient?.medicalHistory ? [patient.medicalHistory as Record<string, unknown>] : []);

  const medicalHistoryParts: string[] = [];
  medHistRaw.forEach((mh) => {
    if (mh?.chronicConditions && typeof mh.chronicConditions === 'string') {
      medicalHistoryParts.push(mh.chronicConditions);
    }
    if (mh?.preExistingDiseases && typeof mh.preExistingDiseases === 'string') {
      medicalHistoryParts.push(mh.preExistingDiseases);
    }
  });

  if (typeof (patient as any)?.pastMedicalHistory === 'string' && (patient as any).pastMedicalHistory.trim()) {
    medicalHistoryParts.push(((patient as any).pastMedicalHistory as string).trim());
  }

  // Deduplicate case-insensitively
  const uniqueMedHistory: string[] = [];
  medicalHistoryParts.forEach(item => {
    item.split(/[,;\n]+/).map(s => s.trim()).filter(Boolean).forEach(part => {
      if (!uniqueMedHistory.some(u => u.toLowerCase() === part.toLowerCase())) {
        uniqueMedHistory.push(part);
      }
    });
  });

  // If no explicit raw string found, infer from detected comorbidities
  if (uniqueMedHistory.length === 0) {
    if (comorbidities.hasDM) uniqueMedHistory.push('Diabetes Mellitus (DM)');
    if (comorbidities.hasHTN) uniqueMedHistory.push('Hypertension (HTN)');
    if (comorbidities.hasCAD) uniqueMedHistory.push('CAD / Cardiac Disease');
    if (comorbidities.hasAsthma) uniqueMedHistory.push('Bronchial Asthma');
  }

  const pastMedicalHistoryDisplay = uniqueMedHistory.length > 0
    ? uniqueMedHistory.join(', ')
    : 'None / Nil';

  const pastSurgeriesDisplay = comorbidities.hasPastSurgeries
    ? comorbidities.rawPastSurgeries
    : (comorbidities.rawPastSurgeries ? comorbidities.rawPastSurgeries : 'None / Nil past surgeries');

  // Consolidate observations from admission.observations and external observations
  const rawObsList: Record<string, unknown>[] = [];
  if (Array.isArray(admission?.observations)) {
    rawObsList.push(...(admission.observations as Record<string, unknown>[]));
  }
  if (Array.isArray(externalObservations)) {
    rawObsList.push(...externalObservations);
  }

  // Auto-pull OP Triage Vitals before admission (Last OP Vitals before IP conversion)
  if (Array.isArray(patient?.opVisits)) {
    (patient.opVisits as Record<string, unknown>[]).forEach((op) => {
      let opNotes: Record<string, any> = {};
      if (op.notes) {
        try {
          if (typeof op.notes === 'string' && op.notes.trim().startsWith('{')) {
            opNotes = JSON.parse(op.notes);
          } else if (typeof op.notes === 'object') {
            opNotes = op.notes as Record<string, any>;
          }
        } catch {}
      }
      const opRespRate = op.respiratoryRate || opNotes.respiratoryRate || opNotes.vitals?.respiratoryRate || opNotes.vitals?.customVitals?.respiratoryRate || null;
      if (op.bloodPressure || op.temperature || op.pulseRate || op.saturation || opRespRate) {
        rawObsList.push({
          id: `op_visit_${op.id}`,
          admissionId,
          observationDate: op.visitDate || op.createdAt,
          bloodPressure: op.bloodPressure,
          temperature: op.temperature,
          pulse: op.pulseRate,
          spO2: op.saturation,
          respiratoryRate: opRespRate,
          notes: op.chiefComplaint ? `OP Triage (${op.chiefComplaint})` : 'OP Triage Baseline Vitals'
        });
      }
    });
  }

  // Auto-pull Admission Baseline Vitals (recorded upon bed allocation/admission)
  if (admission?.vitals && typeof admission.vitals === 'object') {
    const v = admission.vitals as Record<string, unknown>;
    if (v.bloodPressure || v.temperature || v.pulseRate || v.saturation || v.pulse || v.temp || v.bp) {
      rawObsList.push({
        id: `adm_baseline_${admissionId}`,
        admissionId,
        observationDate: admission.admissionDate || admission.createdAt,
        bloodPressure: v.bloodPressure || v.bp,
        temperature: v.temperature || v.temp,
        pulse: v.pulseRate || v.pulse,
        spO2: v.saturation || v.spO2,
        respiratoryRate: v.respiratoryRate || v.rr,
        notes: 'Admission Bedside Baseline Vitals'
      });
    }
  }

  // Auto-pull Initial Medical Assessment (RH/006) Baseline Vitals
  const rh006Data = savedFormsMap?.['RH/006']?.parsedData || (admission as any)?.savedForms?.['RH/006']?.parsedData;
  if (rh006Data) {
    const bp = rh006Data.bloodPressure || rh006Data.bp || rh006Data.vitals?.bloodPressure || rh006Data.vitals?.bp;
    const pulse = rh006Data.pulse || rh006Data.pulseRate || rh006Data.vitals?.pulse || rh006Data.vitals?.pulseRate;
    const temp = rh006Data.temperature || rh006Data.temp || rh006Data.vitals?.temperature || rh006Data.vitals?.temp;
    const spO2 = rh006Data.spO2 || rh006Data.saturation || rh006Data.vitals?.spO2 || rh006Data.vitals?.saturation;
    const rr = rh006Data.respiratoryRate || rh006Data.rr || rh006Data.vitals?.respiratoryRate || rh006Data.vitals?.rr;
    const pain = rh006Data.painScore || rh006Data.pain || rh006Data.vitals?.painScore || rh006Data.vitals?.pain;
    if (bp || pulse || temp || spO2 || rr) {
      rawObsList.push({
        id: `rh006_baseline_${admissionId}`,
        admissionId,
        observationDate: savedFormsMap?.['RH/006']?.updatedAt || admission?.admissionDate || admission?.createdAt,
        bloodPressure: bp,
        temperature: temp,
        pulse,
        spO2,
        respiratoryRate: rr,
        painScore: pain,
        notes: 'Initial Medical Assessment Baseline (RH/006)'
      });
    }
  }

  // Auto-pull Multi-Day Doctor Round Vitals (RH/007)
  const rh007Data = savedFormsMap?.['RH/007']?.parsedData;
  if (rh007Data?.dailyRounds && typeof rh007Data.dailyRounds === 'object') {
    Object.entries(rh007Data.dailyRounds).forEach(([dStr, rData]: [string, any]) => {
      const v = rData?.vitals;
      if (v && (v.bp || v.bloodPressure || v.pulse || v.temp || v.temperature || v.spO2 || v.rr)) {
        rawObsList.push({
          id: `rh007_round_${admissionId}_${dStr.replace(/\//g, '-')}`,
          admissionId,
          observationDate: rData.observationDate || rData.createdAt || dStr,
          timeStr: v.timeStr || rData.timeStr || '',
          bloodPressure: v.bp || v.bloodPressure,
          temperature: v.temp || v.temperature,
          pulse: v.pulse,
          spO2: v.spO2,
          respiratoryRate: v.rr || v.respiratoryRate,
          painScore: v.painScore || v.pain,
          notes: `Physician Daily Round (${dStr})`
        });
      }
    });
  }

  // Deduplicate and filter observations belonging strictly to this admission or patient
  const obsMapById = new Map<string, ObservationMetric>();

  rawObsList.forEach((raw) => {
    if (!raw) return;
    const id = String(raw.id || `${raw.observationDate}_${Math.random()}`);
    // Strict isolation check
    const rawAdmId = String(raw.admissionId || '');
    if (admissionId && rawAdmId && rawAdmId !== admissionId) {
      return; // Skip records from other admissions
    }

    const obsDateRaw = (raw.observationDate as string) || (raw.createdAt as string) || new Date().toISOString();
    const dateStr = normalizeDateToDDMMYYYY(obsDateRaw);

    let timeStr = raw.timeStr ? String(raw.timeStr).trim() : '';
    if (!timeStr) {
      try {
        const dt = new Date(obsDateRaw);
        if (!isNaN(dt.getTime())) {
          timeStr = dt.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', hour12: true });
        }
      } catch {
        // fallback
      }
    }
    if (!timeStr) timeStr = 'Bedside';

    obsMapById.set(id, {
      id,
      admissionId: rawAdmId || admissionId,
      observationDate: typeof obsDateRaw === 'string' ? obsDateRaw : new Date(obsDateRaw).toISOString(),
      dateStr,
      timeStr,
      temperature: raw.temperature ? String(raw.temperature).trim() : null,
      bloodPressure: raw.bloodPressure ? String(raw.bloodPressure).trim() : null,
      pulse: raw.pulse ? String(raw.pulse).trim() : null,
      spO2: raw.spO2 ? String(raw.spO2).trim() : null,
      respiratoryRate: raw.respiratoryRate ? String(raw.respiratoryRate).trim() : null,
      painScore: raw.painScore !== undefined && raw.painScore !== null ? String(raw.painScore).trim() : null,
      o2FlowRate: raw.o2FlowRate ? String(raw.o2FlowRate).trim() : null,
      urineOutput: raw.urineOutput ? String(raw.urineOutput).trim() : null,
      ivFluids: raw.ivFluids ? String(raw.ivFluids).trim() : null,
      notes: raw.notes ? String(raw.notes).trim() : null
    });
  });

  // Group observations by date (DD/MM/YYYY)
  const observationsByDate = new Map<string, ObservationMetric[]>();
  obsMapById.forEach((metric) => {
    const list = observationsByDate.get(metric.dateStr) || [];
    list.push(metric);
    // Sort within day by timestamp ascending
    list.sort((a, b) => new Date(a.observationDate).getTime() - new Date(b.observationDate).getTime());
    observationsByDate.set(metric.dateStr, list);
  });

  // Sort unique dates chronologically
  const parseDateToMs = (dStr: string): number => {
    const parts = dStr.split('/');
    if (parts.length === 3) {
      return new Date(parseInt(parts[2], 10), parseInt(parts[1], 10) - 1, parseInt(parts[0], 10)).getTime();
    }
    return new Date(dStr).getTime() || 0;
  };
  const sortedObservationDates = Array.from(observationsByDate.keys()).sort((a, b) => parseDateToMs(a) - parseDateToMs(b));
  /**
   * Retrieves the latest valid observation metric recorded on a specific date.
   */
  const getObservationForDate = (dateStr: string): ObservationMetric | null => {
    const list = observationsByDate.get(dateStr);
    if (!list || list.length === 0) return null;
    return list[list.length - 1]; // Latest on that day
  };
  /**
   * Finds the closest prior observation date strictly before beforeDateStr.
   * Does NOT assume calendar yesterday; scans backward until a valid record is found.
   */
  const getClosestPreviousObservation = (beforeDateStr: string): ObservationMetric | null => {
    const targetMs = parseDateToMs(beforeDateStr);
    const priorDates = sortedObservationDates.filter((d) => parseDateToMs(d) < targetMs);
    if (priorDates.length === 0) return null;
    const closestDate = priorDates[priorDates.length - 1];
    return getObservationForDate(closestDate);
  };

  /**
   * Formats a single observation into factual clinical string notation with units.
   */
  const formatVitalsDisplay = (obs: ObservationMetric | null): string => {
    if (!obs) return 'No vitals recorded';
    const parts: string[] = [];
    parts.push(`Temp: ${obs.temperature ? `${obs.temperature}°F` : 'N/A'}`);
    parts.push(`BP: ${obs.bloodPressure ? `${obs.bloodPressure} mmHg` : 'N/A'}`);
    parts.push(`Pulse: ${obs.pulse ? `${obs.pulse}/min` : 'N/A'}`);
    parts.push(`SpO2: ${obs.spO2 ? `${obs.spO2}%` : 'N/A'}`);
    parts.push(`RR: ${obs.respiratoryRate ? `${obs.respiratoryRate}/min` : 'N/A'}`);
    if (obs.painScore) parts.push(`Pain: ${obs.painScore}/10`);
    return parts.join(' | ');
  };

  /**
   * Generates a purely factual, idempotent text block comparing previous vs today vitals.
   * Strictly chronological: First Previous Vitals, then Current/Today's Vitals.
   */
  const generateComparativeVitalsBlock = (
    current: ObservationMetric | null,
    previous: ObservationMetric | null
  ): string => {
    const lines: string[] = [];
    lines.push('--- VITALS OBSERVATION RECORD ---');

    // 1. FIRST: Previous Vitals (Baseline)
    if (previous) {
      lines.push(
        `[1. Previous Vitals (${previous.dateStr}${previous.timeStr ? ` ${previous.timeStr}` : ''})]: ` +
        `Temp: ${previous.temperature ? `${previous.temperature}°F` : 'N/A'}, ` +
        `BP: ${previous.bloodPressure ? `${previous.bloodPressure} mmHg` : 'N/A'}, ` +
        `Pulse: ${previous.pulse ? `${previous.pulse}/min` : 'N/A'}, ` +
        `SpO2: ${previous.spO2 ? `${previous.spO2}%` : 'N/A'}, ` +
        `RR: ${previous.respiratoryRate ? `${previous.respiratoryRate}/min` : 'N/A'}` +
        (previous.painScore ? `, Pain: ${previous.painScore}/10` : '')
      );
    }

    // 2. THEN: Current / Today's Vitals
    if (current) {
      lines.push(
        `[2. Today's Vitals (${current.dateStr}${current.timeStr ? ` ${current.timeStr}` : ''})]: ` +
        `Temp: ${current.temperature ? `${current.temperature}°F` : 'N/A'}, ` +
        `BP: ${current.bloodPressure ? `${current.bloodPressure} mmHg` : 'N/A'}, ` +
        `Pulse: ${current.pulse ? `${current.pulse}/min` : 'N/A'}, ` +
        `SpO2: ${current.spO2 ? `${current.spO2}%` : 'N/A'}, ` +
        `RR: ${current.respiratoryRate ? `${current.respiratoryRate}/min` : 'N/A'}` +
        (current.painScore ? `, Pain: ${current.painScore}/10` : '')
      );
    } else {
      lines.push("[2. Today's Vitals]: No readings logged for today yet.");
    }

    // 3. Factual measurement comparison delta line
    if (previous && current) {
      const deltas: string[] = [];
      if (previous.temperature && current.temperature) {
        deltas.push(`Temp: ${previous.temperature}°F ➔ ${current.temperature}°F`);
      }
      if (previous.bloodPressure && current.bloodPressure) {
        deltas.push(`BP: ${previous.bloodPressure} ➔ ${current.bloodPressure} mmHg`);
      }
      if (previous.pulse && current.pulse) {
        deltas.push(`Pulse: ${previous.pulse} ➔ ${current.pulse}/min`);
      }
      if (previous.spO2 && current.spO2) {
        deltas.push(`SpO2: ${previous.spO2}% ➔ ${current.spO2}%`);
      }
      if (deltas.length > 0) {
        lines.push(`[Measurement Comparison (Previous ➔ Today)]: ${deltas.join(' • ')}`);
      }
    }

    lines.push('---------------------------------');
    return lines.join('\n');
  };

  return {
    patientId,
    admissionId,
    comorbidities,
    pastMedicalHistoryDisplay,
    pastSurgeriesDisplay,
    observationsByDate,
    sortedObservationDates,
    getObservationForDate,
    getClosestPreviousObservation,
    formatVitalsDisplay,
    generateComparativeVitalsBlock
  };
}

