/**
 * Hospital Standard Reports & Forms Registry
 * Based on NABH 6th Edition & Standard Multi-Specialty Hospital Documentation
 * Form Codes: RH/001 to RH/040 + Trauma & Medico-Legal Forms
 */

export interface FormDefinition {
  code: string;
  title: string;
  tamilTitle?: string;
  category: 'ADMISSION_CONSENT' | 'EMERGENCY_TRAUMA' | 'PEDIATRICS_MATERNITY' | 'PERIOPERATIVE_OT' | 'INPATIENT_MONITORING' | 'SPECIALIZED_CLINICAL' | 'ADMIN_MRD';
  pageCount: number;
  description: string;
  bilingual: boolean;
}

export const HOSPITAL_FORMS_REGISTRY: FormDefinition[] = [
  // 0. OUTPATIENT DEPARTMENT
  {
    code: 'RH/001_OP',
    title: 'OUTPATIENT (OP) CASE SHEET - SARASHWADHY HOSPITAL',
    tamilTitle: 'வெளிநோயாளி மருத்துவப் பதிவேடு',
    category: 'SPECIALIZED_CLINICAL',
    pageCount: 1,
    description: 'Official single-page Sarashwadhy Hospital OP Case Sheet: 3-doctor credentials, habits (smoking, alcohol, allergies), co-morbidities checkboxes, complaints, full physical examination, vitals strip, systemic review (CVS, RS, PA, CNS GCS/pupils), 17 lab investigation fields, and provisional diagnosis with Thirukkural quote.',
    bilingual: true
  },
  // 1. PEDIATRICS & NEW BORN
  {
    code: 'RH/001',
    title: 'NEW BORN CASE SHEET',
    category: 'PEDIATRICS_MATERNITY',
    pageCount: 1,
    description: 'Neonatal delivery details, APGAR score at 1 & 5 min, resuscitation, head-to-toe neonatal physical examination, and congenital anomaly screening.',
    bilingual: false
  },
  {
    code: 'RH/001_CARD',
    title: 'ADMISSION CARD - IP',
    category: 'ADMISSION_CONSENT',
    pageCount: 1,
    description: 'Inpatient admission face sheet: Ward/Bed, Scheme/Cash, Primary Physician, UHID, Diagnoses, Operative Procedure, Condition on Discharge, and Result.',
    bilingual: false
  },

  // 2. CONSENTS & PRE-ADMISSION
  {
    code: 'RH/002',
    title: 'MEDICAL CONSENT FORM - IP (GENERAL CONSENT FOR ADMISSION)',
    tamilTitle: 'உள்நோயாளி சேர்க்கைக்கான பொது ஒப்புதல் படிவம்',
    category: 'ADMISSION_CONSENT',
    pageCount: 1,
    description: 'Mandatory general consent signed before admitting an IP patient. Covers medical investigations, medications, emergency procedures, insurance, and liability release.',
    bilingual: true
  },
  {
    code: 'RH/ESTIMATE',
    title: 'INPATIENT ADMISSION COST ESTIMATE & TARIFF BREAKDOWN',
    tamilTitle: 'உள்நோயாளி சேர்க்கை உத்தேச கட்டண விவரம்',
    category: 'ADMISSION_CONSENT',
    pageCount: 1,
    description: 'Standalone pre-admission financial estimate sheet: Room/Bed tariff, anticipated stay duration, total estimated cost, billing terms and financial undertaking.',
    bilingual: true
  },
  {
    code: 'RH/003',
    title: 'GENERAL CONSENT FOR OPD TREATMENT',
    tamilTitle: 'வெளிநோயாளி சிகிச்சைக்கான பொது ஒப்புதல் படிவம்',
    category: 'ADMISSION_CONSENT',
    pageCount: 1,
    description: 'Bilingual English and Tamil general consent for outpatient examinations, diagnostic tests, treatments, and follow-up communications.',
    bilingual: true
  },
  {
    code: 'RH/004',
    title: 'OP PRESCRIPTION SLIP',
    tamilTitle: 'மருத்துவப் பரிந்துரைச் சீட்டு',
    category: 'SPECIALIZED_CLINICAL',
    pageCount: 1,
    description: 'Standard outpatient prescription sheet with doctor credentials, vitals strip, Tamil administration timetable (காலை, மதியம், இரவு, உணவுக்கு முன்/பின்), and Rx notes.',
    bilingual: true
  },
  {
    code: 'RH/015',
    title: 'HIGH RISK CONSENT FORM',
    tamilTitle: 'அதிக ஆபத்துள்ள சிகிச்சைக்கான ஒப்புதல் படிவம்',
    category: 'ADMISSION_CONSENT',
    pageCount: 1,
    description: 'Informed consent for high-risk surgical or medical procedures, potential ICU care escalation, and surrogate/representative sign-off.',
    bilingual: true
  },
  {
    code: 'RH/016',
    title: 'CONSENT FOR SURGERY PROCEDURE',
    tamilTitle: 'அறுவை சிகிச்சை அனுமதி ஒப்பந்தம்',
    category: 'ADMISSION_CONSENT',
    pageCount: 2,
    description: 'Comprehensive 11-clause surgical consent covering procedure alternatives, surgical team authorization, blood transfusion, emergent organ removal, and photographic consent.',
    bilingual: true
  },
  {
    code: 'RH/017',
    title: 'CONSENT FOR ANAESTHESIA',
    tamilTitle: 'மயக்க மருந்து கொடுப்பதற்கான இசைவு',
    category: 'ADMISSION_CONSENT',
    pageCount: 2,
    description: 'Official NABH Informed Consent for Anaesthesia (Hospital Docket Ref: RH/020 Page 2/4): 6-technique matrix (General, Spinal/Epidural, Nerve Block, IV Regional, and MAC with sedation options), comprehensive legal risk disclosure, doctor credentialing authorization, and surrogate/representative sign-off.',
    bilingual: true
  },
  {
    code: 'RH/028',
    title: 'CONSENT FORM FOR TRANSFUSION OF BLOOD / BLOOD COMPONENTS',
    tamilTitle: 'இரத்தம் மற்றும் இரத்தப் பொருட்கள் செலுத்துவதற்கான ஒப்புதல்',
    category: 'ADMISSION_CONSENT',
    pageCount: 2,
    description: 'Consent for Whole Blood, PRBC, Platelets, Plasma, and Cryoprecipitate, explaining viral window periods and adverse reaction risks.',
    bilingual: true
  },
  {
    code: 'RH/040',
    title: 'DISCHARGE AGAINST MEDICAL ADVICE (DAMA / LAMA)',
    tamilTitle: 'மருத்துவ ஆலோசனைக்கு எதிரான வெளியேற்றம் (DAMA) & உடல் ஒப்படைப்பு',
    category: 'ADMISSION_CONSENT',
    pageCount: 1,
    description: 'Refusal of treatment and legal discharge against medical advice declaration, vitals on departure, and release of deceased body custody documentation.',
    bilingual: true
  },

  // 3. EMERGENCY, TRAUMA & ACCIDENT REGISTER (MLC)
  {
    code: 'RH/039',
    title: 'ACCIDENT REGISTER (MLC)',
    category: 'EMERGENCY_TRAUMA',
    pageCount: 1,
    description: 'Emergency accident & trauma register: Mode of arrival, police intimation, type of emergency (RTA, Assault, Poisoning, Burn, Fall), injury classification (Simple, Grievous, Reserved), and outcome.',
    bilingual: false
  },
  {
    code: 'POLICE_INTIMATION',
    title: 'ACCIDENT / INJURY: POLICE INTIMATION FOIL',
    category: 'EMERGENCY_TRAUMA',
    pageCount: 1,
    description: 'Official police intimation slip with dispatch foil, received acknowledgment, dying declaration check, and anatomical body injury markings.',
    bilingual: false
  },
  {
    code: 'WOUND_CERTIFICATE',
    title: 'MEDICO-LEGAL WOUND CERTIFICATE',
    category: 'EMERGENCY_TRAUMA',
    pageCount: 1,
    description: 'Statutory wound certificate stating nature, dimension, age of wounds, and certified doctor opinion (Simple vs Grievous).',
    bilingual: false
  },
  {
    code: 'RH/005A',
    title: 'EMERGENCY PEDIATRIC INITIAL ASSESSMENT FORM',
    category: 'EMERGENCY_TRAUMA',
    pageCount: 4,
    description: 'Pediatric emergency triage (ESI 1-5), pediatric pain faces scale, automated age-stratified danger vitals alert thresholds, ER orders, and disposition.',
    bilingual: false
  },
  {
    code: 'RH/005B',
    title: 'EMERGENCY ADULT INITIAL ASSESSMENT FORM',
    category: 'EMERGENCY_TRAUMA',
    pageCount: 4,
    description: 'Adult casualty triage, GCS, CBG, communicable disease screening, adult pain scale, danger zone vitals, ER orders, and disposition.',
    bilingual: false
  },
  {
    code: 'RH/000',
    title: 'EMERGENCY ASSESSMENT FORM',
    category: 'EMERGENCY_TRAUMA',
    pageCount: 2,
    description: 'Abbreviated 2-page emergency department assessment sheet with triage color code, vitals, drug allergy check, clinical history, and discharge/referral status.',
    bilingual: false
  },

  // 4. PERIOPERATIVE & SURGICAL SUITE
  {
    code: 'RH/018',
    title: 'PRE OPERATIVE CHECKLIST',
    category: 'PERIOPERATIVE_OT',
    pageCount: 1,
    description: '16-point ward-to-OT transfer safety checklist verifying fasting, dentures, jewelry, pre-op vitals, surgical consent, and blood availability.',
    bilingual: false
  },
  {
    code: 'RH/019',
    title: 'WHO - SURGICAL SAFETY CHECKLIST',
    category: 'PERIOPERATIVE_OT',
    pageCount: 1,
    description: 'International surgical safety checklist: Sign In (before anaesthesia), Time Out (before incision), and Sign Out (before leaving operating room).',
    bilingual: false
  },
  {
    code: 'RH/020',
    title: 'IMMEDIATE PRE - OPERATIVE RE-EVALUATION',
    category: 'PERIOPERATIVE_OT',
    pageCount: 1,
    description: 'Holding bay anesthesia evaluation: airway classification, induction mode, patient positioning, IV access sites, regional blocks, and fluid management.',
    bilingual: false
  },
  {
    code: 'RH/021',
    title: 'PRE - ANAESTHETIC EVALUATION (PAC)',
    category: 'PERIOPERATIVE_OT',
    pageCount: 2,
    description: 'Comprehensive PAC record: Mallampatti score, 6 organ systems clinical review, ASA grading (I-V, Emergency), and mandatory 9 pre-op lab panel checklist.',
    bilingual: false
  },
  {
    code: 'RH/022',
    title: 'ANAESTHETIC RECORD SHEET',
    category: 'PERIOPERATIVE_OT',
    pageCount: 4,
    description: 'Continuous intraoperative anesthesia tracking: drug administration grid, graphic vitals timeline, gas flows, tourniquet duration, and post-op recovery plan.',
    bilingual: false
  },
  {
    code: 'RH/023',
    title: 'OPERATION RECORD',
    category: 'PERIOPERATIVE_OT',
    pageCount: 2,
    description: 'Surgeon operative report: Surgical team, pre/post-op diagnosis, procedure planned vs executed, operative findings, specimen dispatch, and transfer orders.',
    bilingual: false
  },
  {
    code: 'RH/024',
    title: 'RECOVERY ROOM RECORD (PACU)',
    category: 'PERIOPERATIVE_OT',
    pageCount: 1,
    description: 'PACU recovery record: Arrival vitals, pain score, level of consciousness, oxygen therapy, timeout discharge vitals, and ward instructions.',
    bilingual: false
  },
  {
    code: 'RH/025',
    title: 'POST OPERATIVE CHECKLIST',
    category: 'PERIOPERATIVE_OT',
    pageCount: 2,
    description: 'OT-to-ward return handover checklist: Vitals, operative site soakage, oxygen flow, drains/catheters, biopsy specimens handover, and positioning orders.',
    bilingual: false
  },
  {
    code: 'RH/026',
    title: 'ALDRETE SCORE FOR INPATIENTS',
    category: 'PERIOPERATIVE_OT',
    pageCount: 1,
    description: 'Standard PACU discharge scoring: Activity, Respiration, Circulation, Consciousness, O2 Saturation (Total 0-10, score ≥ 8 required for transfer).',
    bilingual: false
  },
  {
    code: 'RH/032',
    title: 'INTRA OPERATIVE NURSES RECORD',
    category: 'PERIOPERATIVE_OT',
    pageCount: 1,
    description: 'Surgical reconciliation: Sponge, needle, and instrument counts at pre-op, first closure, and final closure; surgical implants serial/lot/expiry tracking.',
    bilingual: false
  },

  // 5. INPATIENT CLINICAL & NURSING MONITORING
  {
    code: 'RH/006',
    title: 'INITIAL ASSESSMENT SHEET - IP',
    category: 'INPATIENT_MONITORING',
    pageCount: 4,
    description: 'Doctor comprehensive IP admission record: History of present illness, 0-10 pain scale, past medical/surgical history, gynecological/obstetric GPLA, systems exam, and care plan.',
    bilingual: false
  },
  {
    code: 'RH/007',
    title: 'PROGRESS NOTES - DOCTOR',
    category: 'INPATIENT_MONITORING',
    pageCount: 2,
    description: 'Doctor daily rounds progress sheet: Date/Time, Pain score, Clinical progress notes, Investigations ordered, and Doctor signature.',
    bilingual: false
  },
  {
    code: 'RH/008',
    title: 'NURSING INITIAL ASSESSMENT FORM',
    category: 'INPATIENT_MONITORING',
    pageCount: 2,
    description: 'Nurse admission assessment: Vitals, ADL independence, skin integrity/pressure ulcer risk, fall risk screening, nutrition, and ward orientation checklist.',
    bilingual: false
  },
  {
    code: 'RH/009',
    title: 'NURSES NOTES',
    category: 'INPATIENT_MONITORING',
    pageCount: 2,
    description: '24/7 chronological nursing shift progress notes and nursing interventions.',
    bilingual: false
  },
  {
    code: 'RH/010',
    title: 'HOURLY VITALS RECORD',
    category: 'INPATIENT_MONITORING',
    pageCount: 2,
    description: 'Intensive bedside vitals chart: Date/Time, Temp, BP, Pulse, SpO2, Oxygen L/min, Staff initials, and clinical remarks.',
    bilingual: false
  },
  {
    code: 'RH/011',
    title: 'VITALS CHART (TPR GRAPHIC SHEET)',
    category: 'INPATIENT_MONITORING',
    pageCount: 1,
    description: 'Standard temperature, pulse, and respiration graphical chart with dual Celsius/Fahrenheit scale, MEWS score, bowel tracking, and intake/output balance.',
    bilingual: false
  },
  {
    code: 'RH/012',
    title: 'DRUG CHART (MAR)',
    category: 'INPATIENT_MONITORING',
    pageCount: 3,
    description: '3-day Medication Administration Record: Capital drug orders, 4-day nurse time/initials matrix, STAT/SOS medications, IV fluids, and High-Alert drug color codes.',
    bilingual: false
  },
  {
    code: 'RH/013',
    title: 'INTAKE & OUTPUT CHART',
    category: 'INPATIENT_MONITORING',
    pageCount: 1,
    description: '24-hour fluid balance (9:00 AM - 9:00 AM): Oral/Tube/IV intake vs Urine/Drains/Vomitus output, shift totals, and net balance.',
    bilingual: false
  },
  {
    code: 'RH/014',
    title: 'BLOOD SUGAR MONITORING CHART',
    category: 'INPATIENT_MONITORING',
    pageCount: 2,
    description: 'Diabetic management sheet: Fasting/PP blood glucose (mg/dL), OHA vs Insulin dosage, injection site, time of administration, and nurse initials.',
    bilingual: false
  },
  {
    code: 'RH/030',
    title: 'INVESTIGATIONS CHART',
    category: 'INPATIENT_MONITORING',
    pageCount: 2,
    description: 'Serial inpatient laboratory and imaging results tracking: Biochemistry, Hematology, ABG, Microbiology, USG, ECHO, X-ray, and CT/MRI.',
    bilingual: false
  },

  // 6. SPECIALIZED UNITS & CLINICAL
  {
    code: 'RH/027',
    title: 'DAY CARE RECORD',
    category: 'SPECIALIZED_CLINICAL',
    pageCount: 4,
    description: 'Ambulatory surgery and day-care admission dossier: Complaints, quick exam, physician orders, nurse vitals, medication, and day-care discharge note.',
    bilingual: false
  },
  {
    code: 'RH/033',
    title: 'ANTENATAL RECORD',
    category: 'PEDIATRICS_MATERNITY',
    pageCount: 4,
    description: 'Obstetric clinical file: Obstetric code, GPLA, LMP/EDD, high-risk pregnancy screening, 1st, 2nd, and 3rd trimester USG scan records, and serial lab tests.',
    bilingual: false
  },
  {
    code: 'RH/034',
    title: 'INFERTILITY RECORD',
    category: 'SPECIALIZED_CLINICAL',
    pageCount: 3,
    description: 'Couple workup: Female endocrine profile, Male semen analysis parameters, and multi-cycle Follicular study tracking sheet.',
    bilingual: false
  },
  {
    code: 'RH/035',
    title: 'IMMUNIZATION RECORD & SCHEDULE',
    category: 'PEDIATRICS_MATERNITY',
    pageCount: 2,
    description: 'Child vaccination card based on IAP 2019 schedule: Birth through 12 years with vaccine names, due dates, given dates, batch numbers, and expiry dates.',
    bilingual: false
  },
  {
    code: 'RH/036',
    title: 'MEDICAL CERTIFICATE',
    category: 'ADMIN_MRD',
    pageCount: 1,
    description: 'Standard hospital sick leave certificate confirming clinical treatment and recommended rest duration.',
    bilingual: false
  },
  {
    code: 'RH/037',
    title: 'FITNESS CERTIFICATE',
    category: 'ADMIN_MRD',
    pageCount: 1,
    description: 'Standard hospital fitness to resume duty certificate signed by doctor-in-charge.',
    bilingual: false
  },
  {
    code: 'RH/038',
    title: 'MRD DEFICIENCY CHECK LIST - IP RECORD',
    category: 'ADMIN_MRD',
    pageCount: 2,
    description: 'Comprehensive 40-item IP case sheet audit checklist completed by Medical Records Department before archiving.',
    bilingual: false
  },
  {
    code: 'HEMODIALYSIS_FLOW',
    title: 'HEMODIALYSIS RECORD & FLOW CHART',
    tamilTitle: 'இரத்த சுத்திகரிப்பு பதிவு மற்றும் ஒப்புதல்',
    category: 'SPECIALIZED_CLINICAL',
    pageCount: 2,
    description: 'Dialysis unit parameters (Pre/Post weight, UF rate, TMP, venous pressure), dialyzer reuse/wash log, and bilingual dialysis consent.',
    bilingual: true
  }
];

export interface HospitalHeaderConfig {
  hospitalName: string;
  hospitalTamilName?: string;
  addressLine1: string;
  addressLine2?: string;
  phone1?: string;
  phone2?: string;
  email?: string;
  nabhText?: string;
  tagline?: string;
  logoUrl?: string;
}

export const HOSPITAL_HEADER_CONFIG: HospitalHeaderConfig = {
  hospitalName: 'RITHEESH HOSPITAL',
  hospitalTamilName: 'ரித்தீஷ் மருத்துவமனை',
  addressLine1: 'No. 113/28, Mysore Trunk Road, SRN Lane, VIP Nagar',
  addressLine2: 'Rangasamuthiram, Sathyamangalam, Erode - 638 402',
  phone1: '04295 224544',
  phone2: '94421 79699',
  email: 'ritheeshhospital@gmail.com',
  nabhText: 'PRE-ACCREDITED',
  tagline: 'PRE-ENTRY LEVEL NABH HOSPITAL',
  logoUrl: ''
};

