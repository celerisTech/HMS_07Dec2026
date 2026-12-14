import { getHospitalCurrentTime } from '@/lib/utils/time';
import { resolvePatientClinicalContext } from '@/lib/clinical/patient-clinical-context';

// ------------------------------------------------------------------------------------------------
// HELPER TO INITIALIZE SMART FORM DEFAULTS
// ------------------------------------------------------------------------------------------------

export function cleanChiefComplaints(text?: string | null): string {
  if (!text) return '';
  return text
    .replace(/\[?ESTIMATED_STAY:[^\]]*\]?/gi, '')
    .replace(/\[?Order\s*[Pp]assed\s*[Bb]y:[^\]\r\n]+\]?/gi, '')
    .replace(/^\s*[\r\n]+/gm, '')
    .trim();
}

export function extractLastOpPrescriptions(admission: any): any[] {
  const opVisits = Array.isArray(admission?.patient?.opVisits) ? admission.patient.opVisits : [];
  const visitWithRx = opVisits.find(
    (v: any) => Array.isArray(v?.prescriptions) && v.prescriptions.some((p: any) => Array.isArray(p?.items) && p.items.length > 0)
  );
  if (!visitWithRx) return [];

  const result: any[] = [];
  const seen = new Set<string>();
  const defaultDoc = admission?.doctor
    ? `Dr. ${admission.doctor.firstName} ${admission.doctor.lastName || ''}`.trim()
    : 'OP Doctor';

  visitWithRx.prescriptions.forEach((rx: any) => {
    const items = Array.isArray(rx?.items) ? rx.items : [];
    items.forEach((item: any) => {
      const rawName = (item.medicineName || item.name || '').trim();
      const key = rawName.toLowerCase();
      if (!key || seen.has(key)) return;
      seen.add(key);

      const instrParts = [item.beforeAfterFood, item.instructions].filter(Boolean);
      result.push({
        id: item.id,
        name: rawName,
        dose: item.dosage || item.dose || '',
        route: item.route || 'Oral',
        interval: item.frequency || '1-0-1',
        duration: item.duration || '',
        instructions: instrParts.join(' - '),
        startDate: new Date().toLocaleDateString('en-GB'),
        prescribedBy: rx.prescribedBy || defaultDoc,
        fromOp: true
      });
    });
  });

  return result;
}

const ON_EXAM_BOOL_KEYS = [
  'conscious', 'drowsy', 'oriented', 'disoriented',
  'febrile', 'afebrile', 'pallor', 'icterus',
  'cyanosis', 'clubbing', 'lymphadenopathy', 'edema'
] as const;

function parseOpNotesObject(notes: any): any {
  if (!notes) return {};
  try {
    let cur = notes;
    if (typeof cur === 'string') {
      const trimmed = cur.trim();
      if (trimmed.startsWith('{') || trimmed.startsWith('"')) {
        cur = JSON.parse(trimmed);
      }
    }
    if (typeof cur === 'string' && cur.trim().startsWith('{')) {
      cur = JSON.parse(cur.trim());
    }
    if (cur && typeof cur === 'object') {
      return cur;
    }
  } catch {}
  return {};
}

function isTruthyExamFlag(val: any): boolean {
  return val === true || val === 'true' || val === 1 || val === '1';
}

function getExamFlag(ex: Record<string, any> | null | undefined, key: string): boolean {
  if (!ex || typeof ex !== 'object') return false;
  if (key in ex) return isTruthyExamFlag(ex[key]);
  const lower = key.toLowerCase();
  const matchedKey = Object.keys(ex).find((k) => k.toLowerCase() === lower);
  return matchedKey ? isTruthyExamFlag(ex[matchedKey]) : false;
}

function resolveExamObject(notesData: any): Record<string, any> {
  if (!notesData || typeof notesData !== 'object') return {};
  const candidate = notesData.examination || notesData.onExamination || notesData.exam;
  if (candidate && typeof candidate === 'object') return candidate;
  return notesData;
}

export function extractLastOpClinicalData(admission: any): Record<string, any> {
  const opVisits: any[] = Array.isArray(admission?.patient?.opVisits) ? admission.patient.opVisits : [];

  // Prefer the most recent OP visit that actually has saved ON EXAMINATION / clinical notes
  const examVisit = opVisits.find((v) => {
    const n = parseOpNotesObject(v?.notes);
    const ex = resolveExamObject(n);
    return ON_EXAM_BOOL_KEYS.some((k) => getExamFlag(ex, k)) || Boolean(ex.hydration);
  }) || opVisits[0] || null;

  const opVisit = opVisits[0] || examVisit || null;
  const notesData = parseOpNotesObject(opVisit?.notes);
  const examNotesData = examVisit ? parseOpNotesObject(examVisit.notes) : notesData;

  const examCandidate = resolveExamObject(examNotesData);
  const ex = (ON_EXAM_BOOL_KEYS.some((k) => getExamFlag(examCandidate, k)) || examCandidate.hydration)
    ? examCandidate
    : resolveExamObject(notesData);
  const vt = notesData.vitals || examNotesData.vitals || {};
  const customVt = vt.customVitals || vt || {};
  const sx = notesData.systemicExam || examNotesData.systemicExam || {};
  const cns = sx.cns || {};
  const hasSavedCns = Boolean(
    sx.cns && (
      cns.gcsE || cns.gcsV || cns.gcsM || cns.pupilsR || cns.pupilsL ||
      cns.movingAll4Limbs === true || cns.pupilsRRtl === true || cns.pupilsLRtl === true
    )
  );

  const resolvedBp = customVt.bloodPressure || vt.bloodPressure || notesData.bloodPressure || opVisit?.bloodPressure || '';
  const resolvedPulse = customVt.pulseRate || vt.pulseRate || notesData.pulseRate || opVisit?.pulseRate || '';
  const resolvedTemp = customVt.temperature || vt.temperature || notesData.temperature || opVisit?.temperature || '';
  const resolvedSpo2 = customVt.saturation || vt.saturation || notesData.saturation || opVisit?.saturation || '';
  const resolvedRr = customVt.respiratoryRate || vt.respiratoryRate || notesData.respiratoryRate || opVisit?.respiratoryRate || '';

  return {
    // On Examination
    conscious: getExamFlag(ex, 'conscious'),
    drowsy: getExamFlag(ex, 'drowsy'),
    oriented: getExamFlag(ex, 'oriented'),
    disoriented: getExamFlag(ex, 'disoriented'),
    febrile: getExamFlag(ex, 'febrile'),
    afebrile: getExamFlag(ex, 'afebrile'),
    pallor: getExamFlag(ex, 'pallor'),
    icterus: getExamFlag(ex, 'icterus'),
    cyanosis: getExamFlag(ex, 'cyanosis'),
    clubbing: getExamFlag(ex, 'clubbing'),
    lymphadenopathy: getExamFlag(ex, 'lymphadenopathy'),
    edema: getExamFlag(ex, 'edema'),
    hydration: ex.hydration || '',

    // Vitals & Modifiers
    bloodPressure: resolvedBp,
    bp: resolvedBp,
    pulse: resolvedPulse,
    pulseRate: resolvedPulse,
    temperature: resolvedTemp,
    temp: resolvedTemp,
    spO2: resolvedSpo2,
    spo2: resolvedSpo2,
    saturation: resolvedSpo2,
    respiratoryRate: resolvedRr,
    rr: resolvedRr,
    bpArm: vt.bpArm || '',
    bpExtremity: vt.bpExtremity || '',
    bpPosition: vt.bpPosition || '',
    spo2Source: vt.spo2Source || '',
    spo2FlowRate: vt.spo2FlowRate || '',

    // Systemic Examination (OP saved values if entered, otherwise OP defaults)
    cvs: sx.cvs || 'S1, S2 heard, no murmurs',
    rs: sx.rs || 'Bilateral vesicular breath sounds',
    pa: sx.pa || 'Soft, non-tender, no organomegaly',
    abdomen: sx.pa || 'Soft, non-tender, no organomegaly',
    gcsE: cns.gcsE || (hasSavedCns ? '' : '4'),
    gcsV: cns.gcsV || (hasSavedCns ? '' : '5'),
    gcsM: cns.gcsM || (hasSavedCns ? '' : '6'),
    movingAll4Limbs: hasSavedCns ? cns.movingAll4Limbs === true : true,
    pupilsR: cns.pupilsR || (hasSavedCns ? '' : '3'),
    pupilsL: cns.pupilsL || (hasSavedCns ? '' : '3'),
    pupilsRRtl: hasSavedCns ? cns.pupilsRRtl === true : true,
    pupilsLRtl: hasSavedCns ? cns.pupilsLRtl === true : true,
    systemicNotes: sx.notes || '',
  };
}

export function getInitialFormDefaults(code: string, admission: any): Record<string, any> {
  const patientName = `${admission?.patient?.firstName || ''} ${admission?.patient?.lastName || ''}`.trim() || '';
  const doctorName = admission?.doctor ? `Dr. ${admission.doctor.firstName} ${admission.doctor.lastName || ''}`.trim() : '';
  const doctorRegNo = admission?.doctor?.licenseNumber || '';
  const diagnosis = admission?.diagnosis || '';

  switch (code) {
    case 'RH/006': {
      const clinicalContext = resolvePatientClinicalContext(admission);
      const baseObs = clinicalContext.sortedObservationDates.length > 0
        ? clinicalContext.getObservationForDate(clinicalContext.sortedObservationDates[0])
        : null;
      const lastOp = extractLastOpClinicalData(admission);
      const bp = admission?.vitals?.bloodPressure || baseObs?.bloodPressure || lastOp.bloodPressure || '';
      const pulse = admission?.vitals?.pulse || admission?.vitals?.pulseRate || baseObs?.pulse || lastOp.pulse || '';
      const temp = admission?.vitals?.temperature || admission?.vitals?.temp || baseObs?.temperature || lastOp.temperature || '';
      const spO2 = admission?.vitals?.spO2 || admission?.vitals?.saturation || baseObs?.spO2 || lastOp.spO2 || '';
      const rr = admission?.vitals?.respiratoryRate || admission?.vitals?.rr || baseObs?.respiratoryRate || lastOp.respiratoryRate || '';
      const rawPain = admission?.vitals?.painScore ?? baseObs?.painScore;
      const pain = rawPain !== undefined && rawPain !== null && String(rawPain).toLowerCase() !== 'null' ? String(rawPain) : '0';

      return {
        ...lastOp,
        chiefComplaints: '',
        provisionalDiagnosis: admission?.diagnosis || '',
        pastMedicalHistory: clinicalContext.pastMedicalHistoryDisplay || 'None / Nil',
        hasDM: clinicalContext.comorbidities.hasDM,
        hasHTN: clinicalContext.comorbidities.hasHTN,
        hasCAD: clinicalContext.comorbidities.hasCAD,
        hasAsthma: clinicalContext.comorbidities.hasAsthma,
        pastSurgicalHistory: clinicalContext.pastSurgeriesDisplay,
        bloodPressure: bp,
        bp: bp,
        pulse: pulse,
        pulseRate: pulse,
        temperature: temp,
        temp: temp,
        spO2: spO2,
        saturation: spO2,
        respiratoryRate: rr,
        rr: rr,
        painScore: pain,
        vitals: { bp, pulse, temp, spO2, rr, pain },
        cvs: lastOp.cvs,
        rs: lastOp.rs,
        pa: lastOp.pa,
        cns: '',
        diet: '',
        dietHistory: [],
        prescriptions: extractLastOpPrescriptions(admission),
        investigations: []
      };
    }
    case 'RH/012': {
      const allergyText = Array.isArray(admission?.patient?.allergies) && admission.patient.allergies.length > 0
        ? admission.patient.allergies.map((a: any) => `${a.allergenName || a.allergyName}${a.severity ? ` (${a.severity})` : ''}`).join(', ')
        : (typeof admission?.patient?.allergies === 'string' && admission.patient.allergies ? admission.patient.allergies : 'None');
      return {
        allergies: allergyText,
        medications: [],
        specialInstructions: '',
        notes: '',
        orders: ''
      };
    }

    case 'RH/013':
      return {
        shift: '',
        entries: [],
        fluidRestriction: '',
        targetDailyBalance: '',
        notes: '',
        orders: ''
      };

    case 'RH/014':
      return {
        targetBloodSugar: '',
        readings: [],
        slidingScale: '',
        notes: '',
        orders: ''
      };

    case 'RH/016':
      return {
        procedureName: '',
        operatingSurgeon: doctorName,
        surgicalRisks: '',
        signatoryName: patientName,
        witnessName: '',
        witnessRelation: '',
        bloodTransfusionConsent: false,
        notes: '',
        orders: ''
      };

    case 'RH/015':
      return {
        primaryDisease: diagnosis,
        procedureName: '',
        operatingSurgeon: doctorName,
        riskFactors: '',
        complications: '',
        signatoryName: patientName,
        witnessName: '',
        surrogateReason: '',
        notes: '',
        orders: ''
      };

    case 'RH/017':
      return {
        // Patient & Doctor acknowledgment
        acknowledgedByName: patientName,
        doctorExplainedName: doctorName,

        // 6 NABH Anaesthesia Techniques (Matching uploaded physical form)
        ga_checked: false,
        spinal_checked: false,
        spinal_sedation: '', // 'WITH' | 'WITHOUT' | ''
        nerveBlock_checked: false,
        nerveBlock_sedation: '', // 'WITH' | 'WITHOUT' | ''
        ivRegional_checked: false,
        ivRegional_sedation: '', // 'WITH' | 'WITHOUT' | ''
        mac_sedation_checked: false,
        mac_without_sedation_checked: false,

        // Doctor Authorization
        authorizedDoctorName: doctorName,
        attendingAnaesthetist: doctorName,
        hospitalName: 'Ritheesh Hospital',

        // Direct Patient Sign-off
        doctorSignName: doctorName,
        witnessSignName: '',
        witnessRelation: '',
        patientSignName: patientName,

        // Surrogate / Representative Sign-off
        isSurrogate: false,
        surrogateReason: '',
        surrogateName: '',
        surrogateRelation: '',
        surrogateDoctorSignName: doctorName,
        surrogateWitnessSignName: '',
        surrogateWitnessRelation: '',
        surrogateSignName: '',

        // Footer fields
        consentDate: new Date().toLocaleDateString('en-GB'),
        consentTime: getHospitalCurrentTime(),
        patientAddress: admission?.patient?.address || '',
        interpreterName: '',
        notes: '',
        orders: '',
        // Legacy compat
        anaesthesiaType: '',
        anaesthetistName: doctorName,
        airwayRisk: '',
        signatoryName: patientName,
        witnessName: ''
      };

    case 'RH/028':
      return {
        bt_component: '',
        bt_indication: '',
        bt_bagNo: '',
        bt_bloodGroup: admission?.patient?.bloodGroup || '',
        bt_noReaction: false,
        bt_vitals_15min: '',
        bt_vitals_post: '',
        signatoryName: patientName,
        prescribingDoctor: doctorName,
        notes: '',
        orders: ''
      };

    case 'RH/040':
      return {
        damaReason: '',
        chiefComplaints: '',
        diagnosis: diagnosis,
        venflonRemoved: false,
        catheterRemoved: false,
        rylesTubeRemoved: false,
        signatoryName: patientName,
        witnessName: '',
        notes: '',
        orders: ''
      };

    case 'RH/001_CARD':
      return {
        admittedFrom: '',
        provisionalDiagnosis: diagnosis,
        finalDiagnosis: '',
        attenderName: admission?.patient?.guardianName || '',
        attenderPhone: admission?.patient?.phone || '',
        mlcCase: false,
        billingMode: '',
        notes: '',
        orders: ''
      };

    case 'RH/007':
      return {
        roundType: 'PHYSICIAN_ROUND',
        roundDate: new Date().toLocaleDateString('en-GB'),
        subjectiveComplaints: '',
        objectiveFindings: '',
        assessment: '',
        treatmentPlan: '',
        orders: '',
        prescriptions: [],
        investigations: [],
        dailyRounds: {}
      };

    case 'RH/008': {
      const p = admission?.patient;
      const v = admission?.vitals || {};
      const opVisit = Array.isArray(p?.opVisits) && p.opVisits.length > 0 ? p.opVisits[0] : null;
      const clinicalContext = resolvePatientClinicalContext(admission);
      const todayDate = admission?.admissionDate
        ? new Date(admission.admissionDate).toISOString().split('T')[0]
        : new Date().toISOString().split('T')[0];
      const nowTime = new Date().toLocaleTimeString('en-US', { hour12: false, hour: '2-digit', minute: '2-digit' });

      const lastOp = extractLastOpClinicalData(admission);
      return {
        ...lastOp,
        dateAdmitted: todayDate,
        timeAdmitted: nowTime,
        arrivalMode: 'Walking',
        accompanyingPerson: p?.guardianName || '',
        relation: p?.guardianRelationship || '',
        pastSurgicalHistory: clinicalContext.pastSurgeriesDisplay,
        presentComplaints: cleanChiefComplaints(admission?.chiefComplaint || admission?.notes || ''),
        personalHistory: clinicalContext.comorbidities.personalHistorySummary || '',
        familyHistory: clinicalContext.comorbidities.familyHistorySummary || '',

        // Vitals auto-pulled from last OP Triage or admission bed allocation
        temp: opVisit?.temperature ? String(opVisit.temperature) : (v.temp ? String(v.temp) : '98.6'),
        bp: opVisit?.bloodPressure ? String(opVisit.bloodPressure) : (v.bp ? String(v.bp) : '120/80'),
        spo2: opVisit?.saturation ? String(opVisit.saturation) : (v.spo2 ? String(v.spo2) : '99'),
        pulse: opVisit?.pulseRate ? String(opVisit.pulseRate) : (v.pulse ? String(v.pulse) : '76'),
        rr: opVisit?.respiratoryRate ? String(opVisit.respiratoryRate) : (v.rr ? String(v.rr) : '18'),
        painScore: '0',
        height: opVisit?.height ? String(opVisit.height) : (v.height ? String(v.height) : p?.height ? String(p.height) : ''),
        weight: opVisit?.weight ? String(opVisit.weight) : (v.weight ? String(v.weight) : p?.weight ? String(p.weight) : ''),

        // Accessories / Prosthesis
        dentures: 'No',
        hearingAid: 'No',
        eyeglasses: 'No',
        contactLenses: 'No',

        // Drug Allergy & Prior Medications
        drugAllergy: Array.isArray(p?.allergies) && p.allergies.length > 0
          ? p.allergies.map((a: any) => `${a.allergenName || a.allergyName}${a.severity ? ` (${a.severity})` : ''}`).join(', ')
          : (typeof p?.allergies === 'string' && p.allergies ? p.allergies : 'No Known Drug Allergies'),
        priorMedications: Array.isArray(p?.regularMedications) && p.regularMedications.length > 0
          ? p.regularMedications.map((m: any, idx: number) => ({
              slNo: idx + 1,
              medication: m.medicationName || '',
              dosage: m.dosage || '',
              frequency: m.frequency || ''
            }))
          : [
              { slNo: 1, medication: '', dosage: '', frequency: '' },
              { slNo: 2, medication: '', dosage: '', frequency: '' },
              { slNo: 3, medication: '', dosage: '', frequency: '' }
            ],

        // Page 2: ADL Assessment
        adlBathing: 'Independent',
        adlDressing: 'Independent',
        adlEating: 'Independent',
        adlStairClimbing: 'Independent',
        adlToiletUse: 'Independent',
        adlMobilization: 'Independent',

        // Skin Integrity
        skinIntegrity: 'Normal Intact',
        skinWoundDetails: '',

        // Fall Risk Assessment
        fallRiskAge60: (Number(p?.age) || 0) >= 60,
        fallRiskPrevFall: false,
        fallRiskImpaired: false,
        fallRiskWeakness: false,
        fallRiskSensory: false,
        fallRiskAge16: (Number(p?.age) || 0) <= 16,
        fallRiskOthers: '',

        // Nutrition Assessment
        dietaryHistory: 'Non-Vegetarian',
        typeOfFeeding: 'Independent',
        swallowingProblem: 'No',
        chewingProblem: 'No',
        nutritionComments: 'Normal appetite, soft diet tolerated',
        dietRecommendations: 'Regular hospital diet',

        // Nursing Care Needs
        needLanguage: 'No (Speaks Tamil / English)',
        needFallRisk: 'No (Bed rails raised)',
        needOxygen: 'No',
        needADL: 'Independent',
        needPsych: 'No',
        needPressureUlcer: 'No',

        // Page 3: Inpatient Risk Assessments (Morse Fall & Braden Bedsore)
        morseHistory: 0,
        morseSecondary: 0,
        morseAid: 0,
        morseIV: 0,
        morseGait: 0,
        morseMental: 0,
        morseTotal: 0,
        morseRiskLevel: 'Low Fall Risk',
        morseInterventions: [
          'Bed kept in lowest position with side rails up & locked',
          'Call bell placed within patient reach'
        ],
        morseAssessor: 'Staff Nurse',
        morseAssessed: false,

        bradenSensory: 4,
        bradenMoisture: 4,
        bradenActivity: 4,
        bradenMobility: 4,
        bradenNutrition: 3,
        bradenFriction: 3,
        bradenTotal: 22,
        bradenRiskLevel: 'No Risk',
        bradenInterventions: [
          'Adequate hydration & nutritional support'
        ],
        bradenAssessor: 'Staff Nurse',
        bradenAssessed: false,

        // Orientation
        orientationNotes: 'Patient and attendant oriented to ward facilities, nurse call bell, visiting hours, patient rights, and daily doctor rounds routine.',

        // Staff Signatures
        staffName: 'Staff Nurse',
        staffId: 'RN-01',
        completedDate: new Date().toLocaleDateString('en-GB'),
        completedTime: nowTime,
        teamNurse: 'Ward In-Charge Sister'
      };
    }

    case 'RH/009':
      return {
        shift: '',
        arrivalMode: '',
        painScore: '',
        nursingCareNotes: '',
        vitalsSummary: '',
        interventions: '',
        notes: '',
        orders: '',
        nurseName: '',
        prescriptions: [],
        investigations: []
      };

    case 'RH/019':
      return {
        signIn_idConfirmed: false,
        signIn_siteMarked: false,
        signIn_safetyCheck: false,
        signIn_pulseOx: false,
        signIn_allergyAssessed: false,
        signIn_airwayRisk: false,
        signIn_bloodLossRisk: false,
        timeOut_teamIntro: false,
        timeOut_confirmIdentity: false,
        timeOut_abxGiven: false,
        timeOut_surgeonReview: false,
        timeOut_anaesthesiaReview: false,
        timeOut_nursingReview: false,
        timeOut_imagingDisplayed: false,
        signOut_procedureRecorded: false,
        signOut_countsCorrect: false,
        signOut_specimenLabelled: false,
        signOut_equipmentIssues: false,
        signOut_recoveryKeyConcerns: false,
        signOut_postOpVitalsOk: false,
        surgeonName: doctorName,
        anaesthetistName: '',
        scrubNurseName: ''
      };

    case 'RH/018':
      return {
        wardNurse: '',
        otNurse: ''
      };

    case 'RH/026':
      return {
        aldrete_activity: '',
        aldrete_resp: '',
        aldrete_circ: '',
        aldrete_conscious: '',
        aldrete_o2: ''
      };

    case 'RH/039':
      return {
        arNumber: '',
        arrivalDate: '',
        arrivalTime: '',
        arrivalDateTime: '',
        modeOfArrival: '',
        broughtBy: '',
        relationship: '',
        guardianName: admission?.patient?.guardianName || '',
        isPoliceInformed: false,
        policeStation: '',
        policeIntimationDateOnly: '',
        policeIntimationTime: '',
        policeIntimationDate: '',
        foilNumber: '',
        emergencyType: '',
        siteOfAccident: '',
        landmark: '',
        mechanismOfInjury: '',
        mark1: '',
        mark2: '',
        injuryNature: '',
        injuries: '',
        outcome: '',
        doctorRegNo: doctorRegNo
      };

    case 'POLICE_INTIMATION':
      return {
        arNumber: '',
        foilNumber: '',
        policeStation: '',
        occupation: '',
        siteOfAccident: '',
        incidentTime: '',
        mechanismOfInjury: '',
        injuryNature: '',
        isDyingDeclaration: false,
        receivingOfficer: '',
        injuries: ''
      };

    case 'WOUND_CERTIFICATE':
      return {
        broughtBy: admission?.patient?.guardianName || '',
        incidentDate: '',
        incidentTime: '',
        mechanismOfInjury: '',
        mark1: '',
        mark2: '',
        injuries: '',
        injuryNature: '',
        doctorName: doctorName,
        doctorRegNo: doctorRegNo
      };

    case 'RH/000':
    case 'RH/005A':
    case 'RH/005B':
      return {
        triageCategory: '',
        bp: '',
        pulse: '',
        temp: '',
        spo2: '',
        rr: '',
        gcs: '',
        chiefComplaints: '',
        treatmentGiven: '',
        provisionalDiagnosis: diagnosis,
        disposition: ''
      };

    case 'RH/036':
      return {
        diagnosis: diagnosis,
        purpose: '',
        restFromDate: '',
        restToDate: '',
        restDays: '',
        doctorName: doctorName,
        doctorRegNo: doctorRegNo
      };

    case 'RH/037':
      return {
        diagnosis: diagnosis,
        treatmentFromDate: '',
        treatmentToDate: '',
        fitFromDate: '',
        remarks: '',
        doctorName: doctorName,
        doctorRegNo: doctorRegNo
      };

    case 'RH/038':
      return {
        mrd_ipFaceSheet: false,
        mrd_generalConsent: false,
        mrd_doctorInitialAssessment: false,
        mrd_nursingInitialAssessment: false,
        mrd_dailyProgressNotes: false,
        mrd_drugChartMar: false,
        mrd_vitalsChart: false,
        mrd_specialConsents: false,
        mrd_otNotes: false,
        mrd_dischargeSummary: false,
        mrd_billingClearance: false,
        mrdOfficerName: '',
        mrdShelfNumber: ''
      };

    case 'RH/010':
      return {
        observations: []
      };

    case 'RH/011':
      return {
        admissionDay: '',
        targetBp: '',
        targetSpo2: '',
        diet: '',
        morningTemp: '',
        eveningTemp: '',
        morningPulse: '',
        eveningPulse: ''
      };

    case 'RH/030': {
      const dbTests: any[] = [];
      if (Array.isArray(admission?.diagnosticOrders)) {
        admission.diagnosticOrders.forEach((o: any) => {
          if (Array.isArray(o.items)) {
            o.items.forEach((it: any) => {
              const name = (it.testName || it.name || '').trim();
              if (name) {
                dbTests.push({
                  id: it.id || `inv-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
                  date: o.orderDate ? new Date(o.orderDate).toLocaleDateString('en-GB') : new Date().toLocaleDateString('en-GB'),
                  testName: name,
                  department: it.category || o.category || 'Laboratory',
                  result: '',
                  normalRange: '',
                  status: it.status || 'PENDING'
                });
              }
            });
          }
        });
      }
      return {
        tests: dbTests
      };
    }

    case 'RH/020':
      return {
        reEval_idConfirmed: false,
        reEval_siteMarked: false,
        reEval_npoStatus: false,
        reEval_allergiesChecked: false,
        reEval_vitalsChecked: false,
        reEval_denturesJewelry: false,
        reEval_bloodReserved: false,
        evaluatorName: doctorName,
        holdingNurse: ''
      };

    case 'RH/021':
      return {
        pac_asa: '',
        pac_mallampati: '',
        pac_anesthesiaType: '',
        pac_airway: '',
        pac_orders: ''
      };

    case 'RH/023':
      return {
        operationName: '',
        surgeonName: doctorName,
        anaesthetistName: '',
        operativeFindings: '',
        procedureSteps: '',
        bloodLoss: '',
        specimenSent: '',
        countsCorrect: '',
        drainInSitu: ''
      };

    case 'RH/024':
      return {
        pacuArrivalTime: '',
        pacuO2: '',
        pacuPainScore: '',
        pacuAldrete: '',
        pacuOrders: ''
      };

    case 'HEMODIALYSIS_FLOW':
      return {
        hd_access: '',
        hd_preWeight: '',
        hd_postWeight: '',
        hd_ufTarget: '',
        hd_qb: '',
        hd_qd: '',
        hd_heparin: ''
      };

    case 'RH/001':
      return {
        birthDateTime: '',
        babyGender: '',
        birthWeight: '',
        deliveryType: '',
        apgar1m: '',
        apgar5m: '',
        babyCry: '',
        vitK: ''
      };

    case 'RH/033':
      return {
        obstetricScore: '',
        gestationalAge: '',
        fundalHeight: '',
        fhr: '',
        presentation: ''
      };

    case 'RH/035':
      return {
        vaccines: [],
        aefiNotes: ''
      };

    case 'RH/022':
      return {
        anesthStartTime: '',
        surgStartTime: '',
        surgEndTime: '',
        anesthEndTime: '',
        inductionNotes: '',
        reversalNotes: ''
      };

    case 'RH/025':
      return {
        postOp_conscious: false,
        postOp_airwayO2: false,
        postOp_ivLine: false,
        postOp_dressingClean: false,
        postOp_drainChecked: false,
        postOp_catheterChecked: false,
        postOp_analgesiaGiven: false,
        postOp_attendersExplained: false,
        pacuHandoverStaff: '',
        wardReceivingStaff: ''
      };

    case 'RH/032':
      return {
        cauterySite: '',
        spongeCount: '',
        needleCount: '',
        implants: '',
        specimens: ''
      };

    case 'RH/027':
      return {
        procedureName: '',
        recoveryStatus: '',
        padssScore: ''
      };

    case 'RH/034':
      return {
        infertilityType: '',
        marriedDuration: '',
        amhValue: '',
        semenCount: ''
      };

    case 'RH/003':
      return {
        signatoryName: patientName,
        relationship: ''
      };

    case 'RH/004':
      return {
        notes: ''
      };

    case 'RH/002':
      return {
        signatoryName: patientName,
        relationship: '',
        witnessName: '',
        consentLanguage: '',
        consentVerified: false
      };

    default:
      return {
        notes: '',
        orders: ''
      };
  }
}

