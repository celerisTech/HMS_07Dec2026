/**
 * Outpatient (OP) Case Sheet Generator
 * Universal single-page clinical case sheet for all OP hospitals.
 * Clean form layout without header or footer by default.
 * Header and footer can be dynamically toggled if configured.
 */

import { OPCaseSheetConfig, DEFAULT_OP_CASESHEET_CONFIG } from '@/lib/config/op-casesheet-config';

export interface DoctorCredential {
  nameEn: string;
  degreeEn?: string;
  roleEn?: string;
  regEn?: string;
  nameTa?: string;
  degreeTa?: string;
  roleTa?: string;
  regTa?: string;
}

export interface CaseSheetPrescriptionItem {
  sNo?: number;
  drugName: string;
  name?: string;
  genericName?: string;
  dose?: string;
  route?: 'IV' | 'IM' | 'SC' | 'ID' | 'PO' | 'PN' | string;
  frequency?: string;
  m?: string;
  a?: string;
  e?: string;
  n?: string;
  foodTiming?: 'B/F' | 'A/F' | 'W/F' | string;
  duration?: string;
}

export interface CaseSheetTreatmentItem {
  treatmentName: string;
  quantity?: number;
  rate?: number;
  notes?: string;
  expectedDate?: string;
}

export interface OPCaseSheetData {
  uhid?: string;
  patientName?: string;
  age?: string | number;
  gender?: string;
  weight?: string;
  height?: string;
  bmi?: string;
  date?: string;
  smoking?: boolean | null;
  alcohol?: boolean | null;
  allergy?: boolean | null;
  allergyDetails?: string;
  comorbidities?: string[];
  duration?: string;
  conditionDurations?: Record<string, string>;
  pastSurgeries?: string;
  familyHistory?: string;
  regularMedications?: string;
  complaints?: string;
  examination?: Record<string, boolean | string | undefined> & {
    conscious?: boolean;
    drowsy?: boolean;
    oriented?: boolean;
    disoriented?: boolean;
    febrile?: boolean;
    afebrile?: boolean;
    pallor?: boolean;
    icterus?: boolean;
    cyanosis?: boolean;
    clubbing?: boolean;
    lymphadenopathy?: boolean;
    edema?: boolean;
    hydration?: 'Fair' | 'Poor' | string;
  };
  _oldExam?: Record<string, any>;
  vitals?: {
    pulseRate?: string;
    bloodPressure?: string;
    bpArm?: 'R' | 'L' | string;
    bpExtremity?: 'UL' | 'LL' | string;
    bpPosition?: 'Sitting' | 'Supine' | string;
    saturation?: string;
    spo2Source?: 'RA' | 'O2' | string;
    spo2FlowRate?: string;
    respiratoryRate?: string;
    temperature?: string;
    selectedOptions?: Record<string, string[]>;
    [key: string]: any;
  };
  systemicExam?: Record<string, any> & {
    cvs?: string;
    rs?: string;
    pa?: string;
    cns?: {
      gcsE?: string;
      gcsV?: string;
      gcsM?: string;
      gcsTotal?: string;
      movingAll4Limbs?: boolean;
      pupilsR?: string;
      pupilsL?: string;
      pupilsRRtl?: boolean;
      pupilsLRtl?: boolean;
    };
  };
  config?: OPCaseSheetConfig;
  investigations?: Record<string, string | undefined> & {
    hb?: string;
    tlc?: string;
    plt?: string;
    urea?: string;
    creat?: string;
    egfr?: string;
    na?: string;
    k?: string;
    hco3?: string;
    rbs?: string;
    fbs?: string;
    ppbs?: string;
    hba1c?: string;
    ecg?: string;
    tchol?: string;
    tgl?: string;
    ldl?: string;
    others?: string;
  };
  provisionalDiagnosis?: string;
  orderedInvestigations?: string[];
  prescriptions?: CaseSheetPrescriptionItem[];
  treatments?: CaseSheetTreatmentItem[];
  treatmentNotes?: string;
  reviewDate?: string;
  consultantName?: string;
  emergencyPhone1?: string;
  emergencyPhone2?: string;

  // Configuration options
  includeHeader?: boolean;
  headerTemplate?: 'SARASHWADHY' | 'DYNAMIC';
  hospitalName?: string;
  hospitalTamilName?: string;
  hospitalAddress?: string;
  regNo?: string;
  emergencyBannerEn?: string;
  emergencyBannerTa?: string;
  doctors?: DoctorCredential[];
  includeKuralFooter?: boolean;

  // Pre-printed A4 sheet overlay mode
  prePrintedMode?: boolean;
  calibrationOffsetX?: number;
  calibrationOffsetY?: number;
}

export const DEFAULT_SARASHWADHY_DOCTORS: DoctorCredential[] = [
  {
    nameEn: 'Dr. R. Venugopalraja',
    degreeEn: 'M.D.,',
    roleEn: 'Senior Consultant Physician',
    regEn: 'REG. No.TNMC 46682',
    nameTa: 'Dr. R. வேணுகோபால்ராஜா',
    degreeTa: 'M.D.,',
    roleTa: 'முதுநிலை பொது மருத்துவ நிபுணர்',
    regTa: 'பதிவு எண்: TNMC 46682',
  },
  {
    nameEn: 'Dr. Saranya D Suuraj',
    degreeEn: 'M.B.B.S., M.D.,',
    roleEn: 'Consultant Anaesthetist, General, Intensive and Critical Care Physician',
    regEn: 'TNMC REG. No. 128206',
    nameTa: 'Dr. சரண்யா D சூரஜ்',
    degreeTa: 'M.B.B.S., M.D.,',
    roleTa: 'மயக்கவியல் துறை நிபுணர், பொதுநல & தீவிர சிகிச்சை மருத்துவர்',
    regTa: 'TNMC REG. No. 128206',
  },
  {
    nameEn: 'Dr. Ashwin Suuraj.V',
    degreeEn: 'M.B.B.S., M.D., F.UGNB., F.Diab., (MBA).,',
    roleEn: 'Consultant Anaesthetist, General, Intensive and Critical Care Physician, Diabetologist',
    regEn: 'TNMC REG. No. 143728',
    nameTa: 'Dr. அஸ்வின் சூரஜ். வே',
    degreeTa: 'M.B.B.S., M.D., F.UGNB., F.Diab., (MBA).,',
    roleTa: 'மயக்கவியல் துறை நிபுணர், பொதுநல, அவசர மற்றும் தீவிர சிகிச்சை மருத்துவர், நீரிழிவு சிறப்பு நிபுணர்',
    regTa: 'TNMC REG. No. 143728',
  },
];

interface PrePrintedOverlayContext {
  d: OPCaseSheetData;
  exam: Record<string, any>;
  vit: NonNullable<OPCaseSheetData['vitals']>;
  sys: NonNullable<OPCaseSheetData['systemicExam']>;
  cns: NonNullable<NonNullable<OPCaseSheetData['systemicExam']>['cns']>;
  inv: NonNullable<OPCaseSheetData['investigations']>;
  coms: string[];
  allOthers: string;
  remarksDisplay: string;
  capitalizeFirst: (val: any) => string;
  getComorbidityDisplay: (c: string) => string;
}

/**
 * Generates a 2-page (Front & Back) exact A4 (210mm x 297mm) overlay HTML
 * containing ONLY dynamic data values and checkmarks positioned in millimeters
 * to align with Sarashwadhy Hospital's pre-printed A4 stationery.
 */
function generatePrePrintedOverlayHtml(ctx: PrePrintedOverlayContext): string {
  const { d, exam, vit, sys, cns, inv, coms, allOthers, remarksDisplay, capitalizeFirst, getComorbidityDisplay } = ctx;
  const offsetX = Number(d.calibrationOffsetX) || 0;
  const offsetY = Number(d.calibrationOffsetY) || 0;

  const esc = (val: any): string => {
    if (val === null || val === undefined) return '';
    return String(val)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;');
  };

  const tick = (checked: boolean | null | undefined, topMm: number, leftMm: number, guideLabel?: string) => {
    const labelHtml = guideLabel ? `<span class="screen-guide-tick">${esc(guideLabel)}</span>` : '';
    if (!checked && !guideLabel) return '';
    return `<div class="tick" style="top:${topMm}mm;left:${leftMm}mm;">${checked ? '✔' : ''}${labelHtml}</div>`;
  };

  const field = (
    val: string,
    topMm: number,
    leftMm: number,
    widthMm: number,
    extraStyle = '',
    guideLabel?: string,
    allowHtml = false,
    multiline = false
  ) => {
    const content = allowHtml ? val : esc(val);
    const guideHtml = guideLabel ? `<span class="screen-guide">${esc(guideLabel)}</span>` : '';
    const cls = multiline ? 'fld fld-multi' : 'fld';
    return `<div class="${cls}" style="top:${topMm}mm;left:${leftMm}mm;width:${widthMm}mm;${extraStyle}">${guideHtml}${content}</div>`;
  };

  // Co-morbidity matching for the 9 pre-printed checkboxes
  const normalizedComs = coms.map(c => c.toLowerCase().trim());
  const hasCom = (patterns: string[]) => normalizedComs.some(c => patterns.some(p => c.includes(p)));
  const knownPatterns = ['dm', 'diab', 'htn', 'hypert', 'seiz', 'epilep', 'thyroid', 'hypo', 'hyper', 'cad', 'cardiac', 'ihd', 'ckd', 'renal', 'copd', 'asthma', 'ba', 'cva', 'tia', 'stroke'];
  const otherComs = coms.filter(c => !knownPatterns.some(p => c.toLowerCase().includes(p)));

  const durationParts: string[] = [];
  if (coms.length > 0) {
    coms.forEach(c => {
      const disp = getComorbidityDisplay(c);
      if (disp.includes(':')) durationParts.push(disp);
    });
  }
  if (durationParts.length === 0 && d.duration) {
    durationParts.push(d.duration);
  }
  const durationText = [
    ...durationParts,
    ...(otherComs.length > 0 ? [`Others: ${otherComs.join(', ')}`] : []),
  ].join(' | ');

  // BP & SpO2 option helpers
  const bpOpts = (vit.selectedOptions?.bloodPressure || []) as string[];
  const spo2Opts = (vit.selectedOptions?.saturation || []) as string[];
  const isBpR = vit.bpArm === 'R' || bpOpts.includes('R');
  const isBpL = vit.bpArm === 'L' || bpOpts.includes('L');
  const isBpUL = vit.bpExtremity === 'UL' || bpOpts.includes('UL');
  const isBpLL = vit.bpExtremity === 'LL' || bpOpts.includes('LL');
  const isBpSit = vit.bpPosition === 'Sitting' || bpOpts.includes('Sitting');
  const isBpSup = vit.bpPosition === 'Supine' || bpOpts.includes('Supine');
  const isSpo2RA = vit.spo2Source === 'RA' || spo2Opts.includes('RA');
  const isSpo2O2 = vit.spo2Source === 'O2' || spo2Opts.some(o => o.includes('O2'));

  // Rx Plan of Care: max 10 rows on the pre-printed back sheet
  const rxList: CaseSheetPrescriptionItem[] = (d.prescriptions || []).slice(0, 10);
  const rxOverlayHtml = rxList.map((it, idx) => {
    const rowTop = 110 + idx * 13.3;
    const displayName = (it.genericName && it.genericName.trim()) || (it.drugName && it.drugName.trim()) || (it.name && it.name.trim()) || '';
    const r = (it.route || '').toUpperCase();
    const isIV = r === 'IV';
    const isIM = r === 'IM';
    const isSC = r === 'SC';
    const isID = r === 'ID';
    const isPO = r === 'PO' || !r;
    const isPN = r === 'PN';

    const ft = (it.foodTiming || '').toUpperCase();
    const isBF = ft === 'B/F' || ft.includes('BEFORE');
    const isAF = ft === 'A/F' || ft.includes('AFTER');
    const isWF = ft === 'W/F' || ft.includes('WITH');

    return `
      ${field(displayName, rowTop + 3.5, 23, 59, 'font-weight:700;font-size:8.5pt;line-height:1.15;max-height:9.5mm;overflow:hidden;', undefined, false, true)}
      ${field(it.dose || '', rowTop + 4.5, 84.5, 12, 'text-align:center;font-weight:600;font-size:8.5pt;')}
      ${tick(isIV, rowTop - 1.0, 98.5)}
      ${tick(isIM, rowTop - 1.0, 109)}
      ${tick(isSC, rowTop + 3.8, 98.5)}
      ${tick(isID, rowTop + 3.8, 109)}
      ${tick(isPO, rowTop + 8.0, 98.5)}
      ${tick(isPN, rowTop + 8.0, 109)}
      ${field(it.m ?? '-', rowTop + 4.5, 117.5, 8, 'text-align:center;font-weight:700;font-size:9pt;')}
      ${field(it.a ?? '-', rowTop + 4.5, 125.5, 8, 'text-align:center;font-weight:700;font-size:9pt;')}
      ${field(it.e ?? '-', rowTop + 4.5, 134.5, 8, 'text-align:center;font-weight:700;font-size:9pt;')}
      ${field(it.n ?? '-', rowTop + 4.5, 143.5, 8, 'text-align:center;font-weight:700;font-size:9pt;')}
      ${tick(isBF, rowTop + 4.5, 150)}
      ${tick(isAF, rowTop + 4.5, 158)}
      ${tick(isWF, rowTop + 4.5, 166)}
      ${field(it.duration || '', rowTop + 4.5, 174.5, 25, 'text-align:center;font-weight:600;font-size:8.5pt;')}
    `;
  }).join('');

  const isMale = d.gender === 'M' || d.gender === 'Male';
  const isFemale = d.gender === 'F' || d.gender === 'Female';

  return `
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <title>Pre-Printed A4 Overlay - ${esc(d.patientName || d.uhid || 'Outpatient')}</title>
  <style>
    @page {
      size: A4 portrait;
      margin: 0;
    }
    * {
      box-sizing: border-box;
      margin: 0;
      padding: 0;
    }
    body {
      font-family: Arial, "Helvetica Neue", Helvetica, sans-serif;
      color: #000000;
      background: #e2e8f0;
      font-size: 9.5pt;
      line-height: 1.25;
    }
    .a4-page {
      position: relative;
      width: 210mm;
      height: 297mm;
      margin: 8px auto;
      background: #ffffff;
      overflow: hidden;
      box-shadow: 0 2px 10px rgba(0, 0, 0, 0.15);
      page-break-after: always;
      break-after: page;
    }
    .a4-page:last-child {
      page-break-after: auto;
      break-after: auto;
    }
    .offset-layer {
      position: absolute;
      inset: 0;
      transform: translate(${offsetX}mm, ${offsetY}mm);
    }
    .fld {
      position: absolute;
      font-weight: 600;
      color: #000;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }
    .fld-multi {
      white-space: pre-wrap;
      word-break: break-word;
    }
    .tick {
      position: absolute;
      font-size: 11.5pt;
      font-weight: 900;
      line-height: 1;
      color: #000;
      text-shadow: 0.25px 0 0 #000;
    }
    /* Screen-only visual alignment guides (completely hidden when printing) */
    .screen-page-badge {
      position: absolute;
      top: 3mm;
      right: 5mm;
      font-size: 8pt;
      font-weight: 700;
      color: #0f766e;
      background: #f0fdfa;
      border: 1px solid #99f6e4;
      padding: 1px 6px;
      border-radius: 3px;
      z-index: 10;
    }
    .screen-guide {
      position: absolute;
      top: -2.6mm;
      left: 0;
      font-size: 5.5pt;
      font-weight: 600;
      color: #94a3b8;
      white-space: nowrap;
      pointer-events: none;
    }
    .screen-guide-tick {
      display: inline-block;
      margin-left: 2.5px;
      font-size: 6pt;
      font-weight: 500;
      color: #94a3b8;
      white-space: nowrap;
      pointer-events: none;
    }
    .screen-box-outline {
      position: absolute;
      border: 1px dashed #cbd5e1;
      pointer-events: none;
    }
    @media print {
      body {
        background: transparent;
        margin: 0;
        padding: 0;
      }
      .a4-page {
        margin: 0;
        box-shadow: none;
        background: transparent;
      }
      .screen-page-badge,
      .screen-guide,
      .screen-guide-tick,
      .screen-box-outline {
        display: none !important;
      }
    }
        background: transparent;
        margin: 0;
        padding: 0;
      }
      .a4-page {
        margin: 0;
        box-shadow: none;
        background: transparent;
      }
      .screen-page-badge,
      .screen-guide,
      .screen-box-outline {
        display: none !important;
      }
    }
  </style>
</head>
<body>

  <!-- ==================== PAGE 1 : FRONT ==================== -->
  <div class="a4-page">
    <div class="screen-page-badge">PAGE 1 (FRONT) · A4 210×297mm · Offset (${offsetX}mm, ${offsetY}mm)</div>
    <div class="offset-layer">
      <!-- Screen-only reference outlines for Front sections -->
      <div class="screen-box-outline" style="top:104.5mm;left:10mm;width:190mm;height:47.5mm;"></div>
      <div class="screen-box-outline" style="top:152mm;left:10mm;width:90mm;height:116mm;"></div>
      <div class="screen-box-outline" style="top:152mm;left:100mm;width:100mm;height:59mm;"></div>
      <div class="screen-box-outline" style="top:211mm;left:100mm;width:100mm;height:57mm;"></div>

      <!-- Demographics Row 1 -->
      ${field(d.uhid || '', 112, 38, 57, 'font-family:monospace;font-size:10pt;font-weight:700;', 'UHID')}
      ${field(d.weight ? `${d.weight} kg` : '', 112, 120, 20, '', 'Wt')}
      ${field(d.date || '', 112, 165, 33, 'font-family:monospace;', 'Date')}

      <!-- Demographics Row 2 -->
      ${field(d.patientName || '', 120, 38, 57, 'font-weight:700;font-size:10pt;', 'Name')}
      ${field(d.height ? `${d.height} cm` : '', 120, 120, 20, '', 'Ht')}
      ${tick(d.smoking === true, 118.5, 173, 'Smk Y')}
      ${tick(d.smoking === false, 118.5, 187.5, 'N')}

      <!-- Demographics Row 3 -->
      ${field(d.age ? String(d.age) : '', 127.5, 36, 15, 'text-align:center;', 'Age')}
      ${tick(isMale, 127, 60, 'M')}
      ${tick(isFemale, 127, 67.5, 'F')}
      ${field(d.bmi || '', 127.5, 120, 20, '', 'BMI')}
      ${tick(d.alcohol === true, 126.5, 173, 'Alc Y')}
      ${tick(d.alcohol === false, 126.5, 187.5, 'N')}

      <!-- Demographics Row 4: Allergy & Co-Morbidities -->
      ${tick(d.allergy === true, 134.5, 173, 'Alg Y')}
      ${tick(d.allergy === false, 134.5, 188, 'N')}
      ${d.allergyDetails ? field(`(${d.allergyDetails})`, 140, 148, 50, 'font-size:7.5pt;') : ''}

      ${tick(hasCom(['dm', 'diab']), 141.5, 36.5, 'DM')}
      ${tick(hasCom(['htn', 'hypert']), 141.5, 49.5, 'HTN')}
      ${tick(hasCom(['seiz', 'epilep']), 141.5, 62.5, 'Seiz')}
      ${tick(hasCom(['thyroid', 'hypo', 'hyper']), 141.5, 84, 'Thyr')}
      ${tick(hasCom(['cad', 'cardiac', 'ihd']), 141.5, 104, 'CAD')}
      ${tick(hasCom(['ckd', 'renal']), 141.5, 119, 'CKD')}
      ${tick(hasCom(['copd', 'asthma', 'ba']), 141.5, 133, 'COPD')}
      ${tick(hasCom(['cva', 'tia', 'stroke']), 141.5, 157, 'CVA')}
      ${tick(otherComs.length > 0 || hasCom(['other']), 141.5, 178, 'OTH')}

      <!-- Demographics Row 5: Duration -->
      ${field(durationText, 150.5, 36, 160, 'font-size:8.5pt;', 'Duration')}

      <!-- Complaints (Left Column) -->
      ${field(d.complaints || '', 169, 14, 82, 'height:98mm;overflow:hidden;font-size:9pt;line-height:1.45;', 'Complaints', false, true)}

      <!-- On Examination (Right Column) -->
      ${tick(exam.conscious === true || exam.conscious === 'true', 167, 105, 'Conscious')}
      ${tick(exam.drowsy === true || exam.drowsy === 'true', 167, 133.5, 'Drowsy')}

      ${tick(exam.oriented === true || exam.oriented === 'true', 173.5, 105, 'Oriented')}
      ${tick(exam.disoriented === true || exam.disoriented === 'true', 173.5, 133.5, 'Disoriented')}

      ${tick(exam.febrile === true || exam.febrile === 'true', 181, 105, 'Febrile')}
      ${tick(exam.afebrile === true || exam.afebrile === 'true', 181, 133.5, 'Afebrile')}

      ${tick(exam.pallor === true || exam.pallor === 'true', 188.5, 105, 'Pallor')}
      ${tick(exam.icterus === true || exam.icterus === 'true', 188.5, 133.5, 'Icterus')}
      ${tick(exam.cyanosis === true || exam.cyanosis === 'true', 191, 173.5, 'Cyanosis')}

      ${tick(exam.clubbing === true || exam.clubbing === 'true', 195, 105, 'Clubbing')}
      ${tick(exam.lymphadenopathy === true || exam.lymphadenopathy === 'true', 195, 133.5, 'Lymph')}
      ${tick(exam.edema === true || exam.edema === 'true', 197.5, 173.5, 'Edema')}

      ${tick(exam.hydration === 'Fair', 204.5, 133.5, 'Fair')}
      ${tick(exam.hydration === 'Poor', 204.5, 173.5, 'Poor')}

      <!-- Vitals (Bottom Right Column) -->
      ${field(vit.pulseRate || '', 220, 151, 20, 'font-weight:700;', 'PR')}
      ${field(vit.bloodPressure || '', 226.5, 151, 20, 'font-weight:700;', 'BP')}
      ${tick(isBpR, 232.5, 151, 'R')}
      ${tick(isBpL, 232.5, 174.5, 'L')}
      ${tick(isBpUL, 238, 151, 'UL')}
      ${tick(isBpLL, 238, 174.5, 'LL')}
      ${tick(isBpSit, 245, 151, 'Sit')}
      ${tick(isBpSup, 245, 174.5, 'Sup')}

      ${field(vit.saturation || '', 250, 151, 15, 'font-weight:700;', 'SpO2')}
      ${tick(isSpo2RA, 256, 151, 'RA')}
      ${tick(isSpo2O2, 256, 174.5, 'O2')}
      ${vit.spo2FlowRate ? field(vit.spo2FlowRate, 256, 189, 10, 'font-size:8pt;') : ''}

      ${field(vit.respiratoryRate || '', 259.5, 151, 20, 'font-weight:700;', 'RR')}
    </div>
  </div>

  <!-- ==================== PAGE 2 : BACK ==================== -->
  <div class="a4-page">
    <div class="screen-page-badge">PAGE 2 (BACK) · A4 210×297mm · Offset (${offsetX}mm, ${offsetY}mm)</div>
    <div class="offset-layer">
      <!-- Screen-only reference outlines for Back sections -->
      <div class="screen-box-outline" style="top:14mm;left:11mm;width:101mm;height:64mm;"></div>
      <div class="screen-box-outline" style="top:14mm;left:112mm;width:87mm;height:64mm;"></div>
      <div class="screen-box-outline" style="top:78mm;left:11mm;width:188mm;height:14mm;"></div>
      <div class="screen-box-outline" style="top:114.5mm;left:11mm;width:188mm;height:130mm;"></div>
      <div class="screen-box-outline" style="top:244.5mm;left:11mm;width:119mm;height:17.5mm;"></div>
      <div class="screen-box-outline" style="top:262mm;left:11mm;width:119mm;height:12mm;"></div>
      <div class="screen-box-outline" style="top:244.5mm;left:130mm;width:69mm;height:29.5mm;"></div>

      <!-- Systemic Examination (Top Left) -->
      ${field(capitalizeFirst(sys.cvs || ''), 17.5, 58, 51, 'font-size:8.5pt;', 'CVS')}
      ${field(capitalizeFirst(sys.rs || ''), 24, 58, 51, 'font-size:8.5pt;', 'RS')}
      ${field(capitalizeFirst(sys.pa || ''), 30.5, 58, 51, 'font-size:8.5pt;', 'P/A')}

      ${field(cns.gcsE || '', 38, 73, 6, 'text-align:center;', 'E')}
      ${field(cns.gcsV || '', 38, 82, 6, 'text-align:center;', 'V')}
      ${field(cns.gcsM || '', 38, 91, 6, 'text-align:center;', 'M')}
      ${field(cns.gcsTotal || '', 38, 99, 7, 'text-align:center;font-weight:700;', '/15')}

      ${tick(cns.movingAll4Limbs === true, 45.5, 57.5, '4 Limbs')}

      ${field(cns.pupilsR || '', 59, 73, 8, 'text-align:center;font-size:8.5pt;', 'R mm')}
      ${tick(cns.pupilsRRtl === true, 66.5, 76, 'R RTL')}

      ${field(cns.pupilsL || '', 59, 95.5, 8, 'text-align:center;font-size:8.5pt;', 'L mm')}
      ${tick(cns.pupilsLRtl === true, 66.5, 99.5, 'L RTL')}

      <!-- Investigations (Top Right) -->
      ${field(inv.hb || '', 18.5, 133.5, 14, 'font-size:8.5pt;', 'Hb')}
      ${field(inv.tlc || '', 18.5, 165, 13, 'font-size:8.5pt;', 'TLC')}
      ${field(inv.plt || '', 18.5, 190, 12, 'font-size:8.5pt;', 'Plt')}

      ${field(inv.urea || '', 25, 133.5, 14, 'font-size:8.5pt;', 'Urea')}
      ${field(inv.creat || '', 25, 165, 13, 'font-size:8.5pt;', 'Creat')}
      ${field(inv.egfr || '', 25, 190, 12, 'font-size:8.5pt;', 'eGFR')}

      ${field(inv.na || '', 32, 133.5, 14, 'font-size:8.5pt;', 'Na')}
      ${field(inv.k || '', 32, 165, 13, 'font-size:8.5pt;', 'K')}
      ${field(inv.hco3 || '', 32, 190, 12, 'font-size:8.5pt;', 'HCO3')}

      ${field(inv.rbs || '', 39, 133.5, 14, 'font-size:8.5pt;', 'RBS')}
      ${field(inv.fbs || '', 39, 165, 13, 'font-size:8.5pt;', 'FBS')}
      ${field(inv.ppbs || '', 39, 190, 12, 'font-size:8.5pt;', 'PPBS')}

      ${field(inv.hba1c || '', 47.5, 133.5, 35, 'font-size:8.5pt;', 'HbA1C')}
      ${field(inv.ecg || '', 54.5, 133.5, 65, 'font-size:8.5pt;', 'ECG')}

      ${field(inv.tchol || '', 61.5, 133.5, 14, 'font-size:8.5pt;', 'TCHOL')}
      ${field(inv.tgl || '', 61.5, 165, 13, 'font-size:8.5pt;', 'TGL')}
      ${field(inv.ldl || '', 61.5, 190, 12, 'font-size:8.5pt;', 'LDL')}

      ${field(allOthers, 68, 133.5, 65, 'font-size:8pt;', 'Others')}

      <!-- Provisional Diagnosis -->
      ${field(d.provisionalDiagnosis || '', 81.5, 14, 182, 'height:7.5mm;overflow:hidden;font-weight:700;font-size:9pt;', 'Diagnosis', false, true)}

      <!-- Rx Plan of Care (10 rows) -->
      ${rxOverlayHtml}

      <!-- Remarks -->
      ${field(remarksDisplay, 255, 14, 113, 'height:11mm;overflow:hidden;font-size:8.5pt;', 'Remarks', true, true)}

      <!-- Review Date & Consultant -->
      ${field(d.reviewDate || '', 271, 41, 88, 'font-family:monospace;font-size:9pt;', 'Review Date')}
      ${field(d.consultantName ? `Dr. ${d.consultantName.replace(/^Dr\.\s*/, '')}` : '', 267, 133, 63, 'text-align:center;font-size:8.5pt;', 'Consultant')}
    </div>
  </div>

</body>
</html>
  `;
}

export function generateOPCaseSheetHtml(data: OPCaseSheetData): string {
  const d = data;
  const cfg: OPCaseSheetConfig = d.config || DEFAULT_OP_CASESHEET_CONFIG;
  const exam = { ...(d._oldExam || {}), ...(d.examination || {}) };
  const vit = d.vitals || {};
  const sys = d.systemicExam || {};
  const cns = sys.cns || {};
  const inv = d.investigations || {};
  const coms = d.comorbidities || [];

  const getComorbidityDisplay = (c: string): string => {
    let dur = '';
    if (d.conditionDurations) {
      if (d.conditionDurations[c]) dur = d.conditionDurations[c];
      else {
        for (const [k, v] of Object.entries(d.conditionDurations)) {
          if (k.toLowerCase() === c.toLowerCase() && v) {
            dur = v;
            break;
          }
        }
      }
    }

    if (!dur && d.duration) {
      const durStr = d.duration.trim();
      if (coms.length === 1) {
        const prefixRegex = new RegExp(`^${c}[:\\-\\s]+`, 'i');
        dur = durStr.replace(prefixRegex, '').trim();
      } else {
        const parts = durStr.split(',').map(s => s.trim());
        for (const part of parts) {
          const match = part.match(new RegExp(`^${c}[:\\-\\s]+(.*)$`, 'i'));
          if (match && match[1]) {
            dur = match[1].trim();
            break;
          }
        }
      }
    }

    if (dur) {
      const trimmedDur = dur.trim();
      const formattedDur = /^\d+(\.\d+)?$/.test(trimmedDur) ? `${trimmedDur} Years` : trimmedDur;
      return `${c}: ${formattedDur}`;
    }
    return c;
  };

  const capitalizeFirst = (val: any): string => {
    if (!val) return '';
    const str = String(val).trim();
    if (!str) return '';
    return str.charAt(0).toUpperCase() + str.slice(1);
  };

  // Ordered investigations under OTHERS
  const orderedTests = d.orderedInvestigations || [];
  const allOthers = [inv.others, ...orderedTests].filter(Boolean).join(', ');

  // Rx Plan of Care Table Rows (10 rows matching Image 2)
  const rxList: CaseSheetPrescriptionItem[] = d.prescriptions || [];
  const totalRows = Math.max(10, rxList.length);
  const rxRowsHtml = Array.from({ length: totalRows }).map((_, idx) => {
    const it = rxList[idx] || null;
    const displayName = it ? ((it.genericName && it.genericName.trim()) || (it.drugName && it.drugName.trim()) || (it.name && it.name.trim()) || '') : '';
    const r = (it?.route || '').toUpperCase();
    const isIV = r === 'IV';
    const isIM = r === 'IM';
    const isSC = r === 'SC';
    const isID = r === 'ID';
    const isPO = r === 'PO' || (!r && it);
    const isPN = r === 'PN';

    const ft = (it?.foodTiming || '').toUpperCase();
    const isBF = ft === 'B/F' || ft.includes('BEFORE');
    const isAF = ft === 'A/F' || ft.includes('AFTER');
    const isWF = ft === 'W/F' || ft.includes('WITH');

    return `
      <tr>
        <td class="center" style="font-weight: 700; color: #444;">${idx + 1}</td>
        <td style="font-weight: 700; color: #0f172a; padding-left: 5px;">${displayName}</td>
        <td class="center" style="font-weight: 600;">${it?.dose || ''}</td>
        <td>
          <div class="rx-route-grid">
            <span class="rx-route-item"><span class="rx-box ${isIV ? 'rx-box-checked' : ''}">${isIV ? '✓' : ''}</span>IV</span>
            <span class="rx-route-item"><span class="rx-box ${isIM ? 'rx-box-checked' : ''}">${isIM ? '✓' : ''}</span>IM</span>
            <span class="rx-route-item"><span class="rx-box ${isSC ? 'rx-box-checked' : ''}">${isSC ? '✓' : ''}</span>SC</span>
            <span class="rx-route-item"><span class="rx-box ${isID ? 'rx-box-checked' : ''}">${isID ? '✓' : ''}</span>ID</span>
            <span class="rx-route-item"><span class="rx-box ${isPO ? 'rx-box-checked' : ''}">${isPO ? '✓' : ''}</span>PO</span>
            <span class="rx-route-item"><span class="rx-box ${isPN ? 'rx-box-checked' : ''}">${isPN ? '✓' : ''}</span>PN</span>
          </div>
        </td>
        <td class="center" style="font-weight: 700;">${it ? (it.m ?? '-') : ''}</td>
        <td class="center" style="font-weight: 700;">${it ? (it.a ?? '-') : ''}</td>
        <td class="center" style="font-weight: 700;">${it ? (it.e ?? '-') : ''}</td>
        <td class="center" style="font-weight: 700;">${it ? (it.n ?? '-') : ''}</td>
        <td class="center" style="font-weight: 700;">${isBF ? '✓' : ''}</td>
        <td class="center" style="font-weight: 700;">${isAF ? '✓' : ''}</td>
        <td class="center" style="font-weight: 700;">${isWF ? '✓' : ''}</td>
        <td class="center" style="font-weight: 700;">${it?.duration || ''}</td>
      </tr>
    `;
  }).join('');

  // Remarks content (Treatments advised in Treatment tab + notes)
  const formatExpectedDate = (raw?: string) => {
    const val = (raw || '').trim();
    if (!val) return '';
    const match = val.match(/^(\d{4})-(\d{2})-(\d{2})/);
    if (match) return `${match[3]}-${match[2]}-${match[1]}`;
    return val;
  };

  const treatments = d.treatments || [];
  const treatmentSummary = treatments.length > 0
    ? treatments.map(t => {
        const qtyStr = t.quantity ? ` (${t.quantity})` : '';
        const notesStr = t.notes && t.notes.trim() ? ` - ${t.notes.trim()}` : '';
        const expStr = formatExpectedDate(t.expectedDate);
        const dateStr = expStr ? ` [Exp: ${expStr}]` : '';
        return `${t.treatmentName}${qtyStr}${notesStr}${dateStr}`;
      }).join(', ')
    : '';
  const cleanTreatmentNotes = (d.treatmentNotes || '')
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  let remarksDisplay = '';
  if (treatmentSummary) {
    remarksDisplay += `<strong style="color: #a11d24;">Treatment:</strong> ${treatmentSummary}`;
  }
  if (cleanTreatmentNotes) {
    if (remarksDisplay) remarksDisplay += ' · ';
    remarksDisplay += cleanTreatmentNotes;
  }
  if (!remarksDisplay) {
    remarksDisplay = '&nbsp;';
  }

  const includeHeader = d.includeHeader === true;
  const headerTemplate = d.headerTemplate || 'DYNAMIC';
  const includeKuralFooter = d.includeKuralFooter === true;

  if (d.prePrintedMode) {
    return generatePrePrintedOverlayHtml({
      d,
      exam,
      vit,
      sys,
      cns,
      inv,
      coms,
      allOthers,
      remarksDisplay: remarksDisplay === '&nbsp;' ? '' : remarksDisplay,
      capitalizeFirst,
      getComorbidityDisplay,
    });
  }

  const hospName = d.hospitalName || 'OUTPATIENT HOSPITAL';
  const hospTamil = d.hospitalTamilName || '';
  const hospAddress = d.hospitalAddress || '';
  const regNo = d.regNo || '';
  const bannerEn = d.emergencyBannerEn || '24x7 EMERGENCY & CRITICAL CARE SERVICES';
  const bannerTa = d.emergencyBannerTa || '';
  const docList = d.doctors && d.doctors.length > 0 ? d.doctors : DEFAULT_SARASHWADHY_DOCTORS;

  const cb = (checked?: boolean | null) => `
    <span class="cb-box ${checked ? 'cb-checked' : ''}">${checked ? '✓' : ''}</span>
  `;

  const isBlankTemplate = !d.uhid && !d.patientName;
  const cbExam = (checked?: boolean | null | string | any) => {
    if (checked === true || checked === 'true') {
      return `<span class="cb-box cb-checked">✓</span>`;
    }
    if (isBlankTemplate) {
      return `<span class="cb-box"></span>`;
    }
    return `<span class="cb-box cb-crossed">✕</span>`;
  };

  const hasCom = (name: string) => {
    return coms.some(c => c.toLowerCase().trim() === name.toLowerCase().trim());
  };

  // Header HTML generation
  let headerHtml = '';
  if (includeHeader) {
    if (headerTemplate === 'SARASHWADHY') {
      // Sarashwadhy Hospital Bilingual 3-Doctor Template
      headerHtml = `
        <div class="hospital-header">
          <svg class="hosp-logo" viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg">
            <circle cx="50" cy="50" r="46" stroke="#991b1b" stroke-width="2" fill="#fff"/>
            <circle cx="50" cy="50" r="43" stroke="#b45309" stroke-width="1.2" fill="none" stroke-dasharray="4 2"/>
            <path d="M50 14 C68 14 80 24 80 44 C80 68 50 84 50 84 C50 84 20 68 20 44 C20 24 32 14 50 14 Z" fill="#991b1b" stroke="#78350f" stroke-width="2"/>
            <rect x="46" y="24" width="8" height="34" rx="2" fill="#ffffff"/>
            <rect x="33" y="37" width="34" height="8" rx="2" fill="#ffffff"/>
            <text x="36" y="68" font-family="Arial" font-weight="900" font-size="14" fill="#ffffff">S</text>
            <text x="54" y="68" font-family="Arial" font-weight="900" font-size="14" fill="#ffffff">H</text>
            <rect x="18" y="86" width="64" height="8" rx="3" fill="#991b1b"/>
            <text x="50" y="92" text-anchor="middle" font-size="4.2" font-weight="700" fill="#ffffff">A Legacy of Care</text>
          </svg>

          <div class="hosp-titles">
            <div class="hosp-tamil">சரஸ்வதி ஹாஸ்பிடல்</div>
            <div class="hosp-english">SARASHWADHY HOSPITAL</div>
            <div class="hosp-address">29, Rangasamuthiram Lane No.1, Opp. to Panchayat Union Office, Sathyamangalam-638 402</div>
            <div class="hosp-cea">CEA REG No. ERODALL20200011614</div>
          </div>

          <div style="width: 68px; text-align: center; font-size: 8px; font-weight: 700; color: #a11d24;">
            <div style="border: 1px solid #a11d24; border-radius: 4px; padding: 4px 2px;">
              <div style="font-size: 11px; font-weight: 900;">OPD</div>
              <div style="font-size: 7.5px;">CASE SHEET</div>
            </div>
          </div>
        </div>

        <div class="doctors-grid">
          ${docList.slice(0, 3).map(doc => `
            <div class="doc-col">
              <div>
                <div class="doc-name">${doc.nameEn} ${doc.degreeEn ? `<span style="font-size: 8.5px; font-style: normal; font-weight: 700;">${doc.degreeEn}</span>` : ''}</div>
                ${doc.roleEn ? `<div class="doc-role">${doc.roleEn}</div>` : ''}
                ${doc.regEn ? `<div class="doc-reg">${doc.regEn}</div>` : ''}
              </div>
              ${doc.nameTa ? `
                <div class="doc-divider"></div>
                <div>
                  <div class="doc-ta-name">${doc.nameTa} ${doc.degreeTa ? `<span style="font-size: 8px; font-weight: 700;">${doc.degreeTa}</span>` : ''}</div>
                  ${doc.roleTa ? `<div class="doc-ta-role">${doc.roleTa}</div>` : ''}
                  ${doc.regTa ? `<div class="doc-ta-role">${doc.regTa}</div>` : ''}
                </div>
              ` : ''}
            </div>
          `).join('')}
        </div>

        <div class="emergency-banner">
          <span>24x7 EMERGENCY & CRITICAL CARE SERVICES</span>
          <span>24x7 அவசர மற்றும் தீவிர மருத்துவ சேவை</span>
        </div>
      `;
    } else {
      // Dynamic Hospital Header
      headerHtml = `
        <div class="hospital-header">
          <div class="hosp-titles" style="text-align: left; padding-left: 4px;">
            <div class="hosp-english" style="font-size: 18px;">${hospName}</div>
            ${hospTamil ? `<div class="hosp-tamil" style="font-size: 15px;">${hospTamil}</div>` : ''}
            ${hospAddress ? `<div class="hosp-address">${hospAddress}</div>` : ''}
            ${regNo ? `<div class="hosp-cea">${regNo}</div>` : ''}
          </div>
          <div style="text-align: right; font-size: 9px; font-weight: 700; color: #a11d24;">
            <div style="border: 1px solid #a11d24; border-radius: 4px; padding: 4px 8px; display: inline-block;">
              <div style="font-size: 12px; font-weight: 900;">OPD</div>
              <div style="font-size: 8px;">CASE SHEET</div>
            </div>
          </div>
        </div>
        ${bannerEn ? `
        <div class="emergency-banner">
          <span>${bannerEn}</span>
          ${bannerTa ? `<span>${bannerTa}</span>` : ''}
        </div>` : ''}
      `;
    }
  }

  return `
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <title>OP Case Sheet - ${d.patientName || d.uhid || 'Outpatient'}</title>
  <style>
    @page {
      size: A4 portrait;
      margin: 8mm 9mm 8mm 9mm;
    }
    * {
      box-sizing: border-box;
      margin: 0;
      padding: 0;
      -webkit-print-color-adjust: exact !important;
      print-color-adjust: exact !important;
    }
    body {
      font-family: Arial, "Helvetica Neue", Helvetica, sans-serif;
      color: #1a1a1a;
      background: #ffffff;
      font-size: 11px;
      line-height: 1.25;
      position: relative;
      padding: 6px;
    }
    .sheet-wrapper {
      position: relative;
      width: 100%;
      max-width: 210mm;
      margin: 0 auto;
      border: 2px solid #a11d24;
      padding: 6px;
      background: #fff;
    }

    /* Demographics & Co-morbidities table */
    .demographics-table {
      width: 100%;
      border-collapse: collapse;
      border: 1px solid #a11d24;
      margin-bottom: 5px;
      font-size: 9.5px;
    }
    .demographics-table td {
      border: 1px solid #a11d24;
      padding: 3px 6px;
      vertical-align: middle;
    }
    .lbl {
      font-weight: 700;
      color: #111;
    }
    .val {
      font-weight: 600;
      color: #111;
    }

    /* Checkbox */
    .cb-box {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      width: 10px;
      height: 10px;
      border: 1px solid #222;
      border-radius: 1px;
      margin-right: 2px;
      vertical-align: middle;
      font-size: 9px;
      font-weight: 900;
      line-height: 1;
      color: #a11d24;
      background: #fff;
    }
    .cb-checked {
      background: #fff;
      color: #a11d24;
      font-weight: 900;
    }
    .cb-crossed {
      background: #fff;
      color: #334155;
      font-size: 7.5px;
      font-weight: 900;
    }
    .cb-label {
      margin-right: 8px;
      font-size: 9px;
      font-weight: 600;
      display: inline-flex;
      align-items: center;
    }

    /* Header styles */
    .hospital-header {
      display: flex;
      align-items: center;
      justify-content: space-between;
      border-bottom: 2px solid #a11d24;
      padding-bottom: 5px;
      margin-bottom: 5px;
    }
    .hosp-logo {
      width: 60px;
      height: 60px;
      flex-shrink: 0;
    }
    .hosp-titles {
      text-align: center;
      flex-grow: 1;
      padding: 0 8px;
    }
    .hosp-tamil {
      font-size: 18px;
      font-weight: 800;
      color: #1a1a1a;
      line-height: 1.1;
    }
    .hosp-english {
      font-size: 17px;
      font-weight: 900;
      color: #a11d24;
      letter-spacing: 0.5px;
      text-transform: uppercase;
      line-height: 1.1;
    }
    .hosp-address {
      font-size: 8.5px;
      font-weight: 700;
      color: #333;
      margin-top: 2px;
    }
    .hosp-cea {
      font-size: 8px;
      font-weight: 700;
      color: #444;
      margin-top: 1px;
    }

    .doctors-grid {
      display: grid;
      grid-template-columns: 1fr 1fr 1fr;
      border: 1px solid #a11d24;
      margin-bottom: 5px;
      background: #fff;
    }
    .doc-col {
      padding: 4px 6px;
      border-right: 1px solid #a11d24;
      display: flex;
      flex-direction: column;
      justify-content: space-between;
      text-align: center;
      font-size: 8.5px;
      line-height: 1.15;
    }
    .doc-col:last-child {
      border-right: none;
    }
    .doc-name {
      font-family: Georgia, serif;
      font-weight: 700;
      font-style: italic;
      color: #111;
      font-size: 10.5px;
    }
    .doc-role {
      font-size: 8px;
      color: #222;
      font-weight: 600;
    }
    .doc-reg {
      font-weight: 700;
      font-size: 8px;
      color: #111;
    }
    .doc-divider {
      height: 1px;
      background: #e28a8f;
      margin: 2px 0;
    }
    .doc-ta-name {
      font-weight: 700;
      font-size: 9px;
      color: #111;
    }
    .doc-ta-role {
      font-size: 7.5px;
      color: #333;
    }

    .emergency-banner {
      background: #a11d24;
      color: #ffffff;
      display: flex;
      justify-content: space-between;
      align-items: center;
      padding: 3px 10px;
      font-size: 9px;
      font-weight: 800;
      letter-spacing: 0.5px;
      margin-bottom: 5px;
      border: 1px solid #a11d24;
    }

    /* Complaints & Examination Split */
    .split-section {
      display: grid;
      grid-template-columns: 1.05fr 1fr;
      border: 1px solid #a11d24;
      margin-bottom: 5px;
    }
    .split-col-left {
      padding: 6px 8px;
      border-right: 1px solid #a11d24;
      display: flex;
      flex-direction: column;
    }
    .split-col-right {
      padding: 6px 8px;
      display: flex;
      flex-direction: column;
    }
    .section-title {
      font-weight: 800;
      font-size: 10px;
      color: #111;
      margin-bottom: 4px;
      text-transform: uppercase;
      letter-spacing: 0.3px;
    }

    .ruled-lines-box {
      flex: 1;
      min-height: 75px;
      line-height: 18px;
      background-image: repeating-linear-gradient(transparent, transparent 17px, #f1b0b4 17px, #f1b0b4 18px);
      padding: 2px 4px;
      font-size: 9.5px;
      color: #000;
      white-space: pre-wrap;
    }

    .exam-grid {
      display: grid;
      grid-template-columns: 1fr 1fr;
      row-gap: 3px;
      margin-bottom: 6px;
    }
    .exam-grid-3 {
      display: grid;
      grid-template-columns: 1fr 1fr 1fr;
      row-gap: 3px;
      margin-bottom: 4px;
    }

    .vitals-box {
      border-top: 1px dashed #a11d24;
      padding-top: 5px;
      margin-top: 4px;
    }
    .vital-row {
      display: flex;
      align-items: center;
      margin-bottom: 4px;
      font-size: 9.5px;
    }
    .vital-lbl {
      width: 110px;
      font-weight: 700;
      color: #111;
    }
    .vital-val {
      font-weight: 700;
      color: #111;
      min-width: 45px;
      border-bottom: 1px dotted #666;
      display: inline-block;
      padding: 0 4px;
    }
    .vital-sub-options {
      margin-left: 110px;
      font-size: 8.5px;
      display: flex;
      gap: 8px;
      margin-bottom: 4px;
    }

    /* Lower Section: Systemic & Investigations */
    .lower-section {
      display: grid;
      grid-template-columns: 1.05fr 1fr;
      border: 1px solid #a11d24;
      margin-bottom: 5px;
    }
    .systemic-col {
      padding: 6px 8px;
      border-right: 1px dashed #a11d24;
    }
    .investigations-col {
      padding: 6px 8px;
    }

    .systemic-item {
      display: flex;
      align-items: baseline;
      margin-bottom: 4px;
      font-size: 9.5px;
    }
    .systemic-item .lbl {
      width: 140px;
      flex-shrink: 0;
    }
    .systemic-item .val {
      flex: 1;
      border-bottom: 1px dotted #888;
      min-height: 14px;
      padding: 0 2px;
    }

    .cns-subbox {
      margin-top: 3px;
      padding-left: 6px;
      font-size: 9px;
    }
    .pupils-grid {
      display: flex;
      align-items: center;
      gap: 16px;
      margin-top: 3px;
    }
    .pupil-col {
      display: flex;
      flex-direction: column;
      align-items: center;
      font-size: 8.5px;
    }
    .pupil-label-box {
      border: 1px solid #222;
      padding: 1px 4px;
      font-weight: 700;
      margin-bottom: 2px;
    }

    /* Investigations Grid */
    .inv-grid {
      display: grid;
      grid-template-columns: 1fr 1fr 1fr;
      gap: 3px 6px;
      font-size: 9.5px;
    }
    .inv-cell {
      display: flex;
      align-items: baseline;
    }
    .inv-name {
      font-weight: 700;
      color: #111;
      min-width: 42px;
    }
    .inv-val {
      flex: 1;
      border-bottom: 1px dotted #666;
      min-height: 13px;
      padding: 0 2px;
      font-weight: 600;
    }

    /* Diagnosis Bar */
    .diagnosis-box {
      border: 1px solid #a11d24;
      padding: 5px 8px;
      display: flex;
      align-items: baseline;
      font-size: 10px;
    }
    .diagnosis-lbl {
      font-weight: 800;
      color: #111;
      width: 155px;
      flex-shrink: 0;
      text-transform: uppercase;
    }
    .diagnosis-val {
      flex: 1;
      font-weight: 700;
      color: #a11d24;
      font-size: 11px;
      border-bottom: 1px dotted #888;
      min-height: 16px;
    }

    /* Rx PLAN OF CARE Table */
    .rx-header-row {
      display: flex;
      align-items: center;
      gap: 5px;
      margin-top: 5px;
      margin-bottom: 3px;
    }
    .rx-symbol {
      font-size: 15px;
      font-weight: 900;
      color: #064e3b;
      font-family: serif;
      line-height: 1;
    }
    .rx-title {
      font-size: 10px;
      font-weight: 900;
      color: #064e3b;
      letter-spacing: 0.5px;
      text-transform: uppercase;
      text-decoration: underline;
    }
    .rx-table {
      width: 100%;
      border-collapse: collapse;
      border: 1px solid #a11d24;
      margin-bottom: 3px;
    }
    .rx-table th {
      background: #064e3b;
      color: #ffffff;
      border: 1px solid #0f4a36;
      padding: 2.5px 2px;
      font-size: 7.5px;
      font-weight: 800;
      text-align: center;
      text-transform: uppercase;
      line-height: 1.1;
    }
    .rx-table td {
      border: 1px solid #a11d24;
      padding: 1px 3px;
      font-size: 8px;
      color: #111;
      height: 17px;
      vertical-align: middle;
    }
    .rx-table td.center {
      text-align: center;
    }
    .rx-route-grid {
      display: grid;
      grid-template-columns: 1fr 1fr;
      column-gap: 3px;
      row-gap: 1px;
      font-size: 6.5px;
      font-weight: 700;
      line-height: 1;
      padding: 0 1px;
    }
    .rx-route-item {
      display: inline-flex;
      align-items: center;
      gap: 1px;
      white-space: nowrap;
    }
    .rx-box {
      display: inline-block;
      width: 6.5px;
      height: 6.5px;
      border: 0.8px solid #222;
      text-align: center;
      line-height: 5.5px;
      font-size: 5.5px;
      font-weight: 900;
      background: #fff;
      vertical-align: middle;
      margin-right: 1px;
    }
    .rx-box-checked {
      background: #111;
      color: #fff;
    }
    .remarks-box {
      border: 1px solid #a11d24;
      padding: 3px 6px;
      margin-bottom: 3px;
      font-size: 8.5px;
      background: #fff;
      display: flex;
      align-items: baseline;
      min-height: 22px;
    }
    .remarks-lbl {
      font-weight: 800;
      color: #111;
      margin-right: 6px;
      text-transform: uppercase;
      font-size: 8.5px;
      flex-shrink: 0;
    }
    .remarks-val {
      flex: 1;
      color: #111;
      font-weight: 600;
      line-height: 1.25;
    }
    .review-sig-row {
      display: flex;
      justify-content: space-between;
      align-items: flex-end;
      padding: 2px 4px 1px 4px;
      margin-bottom: 3px;
      font-size: 8.5px;
    }
    .review-col {
      display: flex;
      align-items: baseline;
      gap: 4px;
    }
    .sig-col {
      text-align: right;
      font-weight: 700;
      font-size: 8.5px;
      color: #111;
    }
    .sig-line {
      border-top: 1px dotted #555;
      padding-top: 2px;
      min-width: 140px;
      text-align: center;
    }
    .emergency-footer-bar {
      background: #a11d24;
      color: #ffffff;
      font-size: 8px;
      font-weight: 800;
      text-align: center;
      padding: 2.5px 6px;
      letter-spacing: 0.3px;
      display: flex;
      justify-content: center;
      align-items: center;
      gap: 8px;
      border: 1px solid #a11d24;
    }

    /* Footer Quote */
    .kural-footer {
      border: 1px solid #a11d24;
      padding: 5px 10px;
      text-align: center;
      font-size: 9.5px;
      line-height: 1.35;
      font-weight: 700;
      color: #222;
      background: #fff;
      margin-top: 5px;
    }
    .kural-author {
      text-align: right;
      font-weight: 700;
      font-size: 9px;
      margin-top: 1px;
      color: #444;
    }

    @media print {
      body {
        margin: 0;
        padding: 0;
        background: #fff;
      }
      .no-print {
        display: none !important;
      }
      .sheet-wrapper {
        max-width: none;
        margin: 0;
      }
      .print-back-break {
        page-break-before: always;
        break-before: page;
      }
    }
  </style>
</head>
<body>

<div class="sheet-wrapper">

  <!-- Header Section (Only if enabled) -->
  ${headerHtml}

  <!-- Demographics & Habit Box -->
  <table class="demographics-table">
    <tr>
      <td style="width: 38%;">
        <span class="lbl">UHID :</span> <span class="val font-mono" style="font-size: 10.5px;">${d.uhid || ''}</span>
      </td>
      <td style="width: 28%;">
        <span class="lbl">Wt :</span> <span class="val">${d.weight ? d.weight + ' kg' : ''}</span>
      </td>
      <td style="width: 34%;">
        <span class="lbl">Date :</span> <span class="val font-mono">${d.date || ''}</span>
      </td>
    </tr>
    <tr>
      <td>
        <span class="lbl">Name :</span> <span class="val" style="font-weight: 800; font-size: 10px;">${d.patientName || ''}</span>
      </td>
      <td>
        <span class="lbl">Ht :</span> <span class="val">${d.height ? d.height + ' cm' : ''}</span>
      </td>
      <td>
        <span class="lbl">Smoking :</span>
        <span class="cb-label">${cb(d.smoking === true)} YES</span>
        <span class="cb-label">${cb(d.smoking === false)} NO</span>
      </td>
    </tr>
    <tr>
      <td>
        <span class="lbl">Age/Sex :</span>
        <span class="val">${d.age ? d.age + ' Years' : '_____ Years'}</span>
        <span class="cb-label" style="margin-left: 6px;">${cb(d.gender === 'M' || d.gender === 'Male')} M</span>
        <span class="cb-label">${cb(d.gender === 'F' || d.gender === 'Female')} F</span>
      </td>
      <td>
        <span class="lbl">BMI :</span> <span class="val">${d.bmi || ''}</span>
      </td>
      <td>
        <span class="lbl">Alcohol :</span>
        <span class="cb-label">${cb(d.alcohol === true)} YES</span>
        <span class="cb-label">${cb(d.alcohol === false)} NO</span>
      </td>
    </tr>
    <tr>
      <td colspan="2">
        <div style="display: flex; flex-wrap: wrap; align-items: center; gap: 4px 6px;">
          <span class="lbl">CO-MORBIDITIES :</span>
          ${coms.length > 0 ? coms.map(c => `
            <span class="cb-label" style="font-weight: 700; color: #1e293b;">☑ ${getComorbidityDisplay(c)}</span>
          `).join('') : '<span class="val">None</span>'}
        </div>
        ${(coms.length === 0 && d.duration) ? `
        <div style="margin-top: 3px;">
          <span class="lbl">DURATION :</span> <span class="val">${d.duration}</span>
        </div>` : ''}
      </td>
      <td>
        <span class="lbl">Allergy :</span>
        <span class="cb-label">${cb(d.allergy === true)} YES</span>
        <span class="cb-label">${cb(d.allergy === false)} NO</span>
        ${d.allergyDetails ? `<div style="font-size: 8px; color: #a11d24; font-weight: 700; margin-top: 2px;">(${d.allergyDetails})</div>` : ''}
      </td>
    </tr>
    ${d.pastSurgeries ? `
    <tr>
      <td colspan="3">
        <span class="lbl">PAST SURGERIES :</span> <span class="val">${d.pastSurgeries}</span>
      </td>
    </tr>` : ''}
  </table>

  <!-- Complaints & Examination Section -->
  <div class="split-section">
    <!-- Complaints (Left) -->
    <div class="split-col-left">
      <div class="section-title">COMPLAINTS :</div>
      <div class="ruled-lines-box">${d.complaints || ''}</div>
    </div>

    <!-- On Examination & Vitals (Right) -->
    <div class="split-col-right">
      <div class="section-title">ON EXAMINATION :</div>
      
      <!-- On Examination Rows matching pre-printed stationery layout -->
      <div class="exam-rows" style="font-size: 8.5px; line-height: 1.3;">
        ${(() => {
          const activeItems = (cfg.examinationItems && cfg.examinationItems.length > 0 ? cfg.examinationItems : (DEFAULT_OP_CASESHEET_CONFIG.examinationItems || [])).filter(e => e.active);
          const findItem = (key: string) => activeItems.find(e => e.key.toLowerCase() === key.toLowerCase());

          const renderItem = (key: string, defaultLabel: string) => {
            const item = findItem(key);
            const label = item?.label || defaultLabel;
            const isChecked = exam[key] === true || exam[key] === 'true';
            return `<div><span class="cb-label">${cbExam(isChecked)} ${label}</span></div>`;
          };

          const standardKeys = ['conscious', 'drowsy', 'oriented', 'disoriented', 'febrile', 'afebrile', 'pallor', 'icterus', 'cyanosis', 'clubbing', 'lymphadenopathy', 'edema'];
          const customItems = activeItems.filter(e => !standardKeys.includes(e.key.toLowerCase()));

          return `
            <!-- Row 1: Conscious / Drowsy -->
            <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 4px; margin-bottom: 2px;">
              ${renderItem('conscious', 'Conscious')}
              ${renderItem('drowsy', 'Drowsy')}
            </div>

            <!-- Row 2: Oriented / Disoriented -->
            <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 4px; margin-bottom: 2px;">
              ${renderItem('oriented', 'Oriented')}
              ${renderItem('disoriented', 'Disoriented')}
            </div>

            <!-- Row 3: Febrile / Afebrile -->
            <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 4px; margin-bottom: 2px;">
              ${renderItem('febrile', 'Febrile')}
              ${renderItem('afebrile', 'Afebrile')}
            </div>

            <!-- Row 4: Pallor / Icterus / Cyanosis -->
            <div style="display: grid; grid-template-columns: 1fr 1fr 1fr; gap: 4px; margin-bottom: 2px;">
              ${renderItem('pallor', 'Pallor')}
              ${renderItem('icterus', 'Icterus')}
              ${renderItem('cyanosis', 'Cyanosis')}
            </div>

            <!-- Row 5: Clubbing / Lymphadenopathy / Edema -->
            <div style="display: grid; grid-template-columns: 1fr 1fr 1fr; gap: 4px; margin-bottom: 2px;">
              ${renderItem('clubbing', 'Clubbing')}
              ${renderItem('lymphadenopathy', 'Lymphadenopathy')}
              ${renderItem('edema', 'Edema')}
            </div>

            ${customItems.length > 0 ? `
              <div style="display: grid; grid-template-columns: repeat(3, 1fr); gap: 4px; margin-bottom: 2px;">
                ${customItems.map(item => renderItem(item.key, item.label)).join('')}
              </div>
            ` : ''}
          `;
        })()}
      </div>

      <div style="margin-top: 2px; margin-bottom: 5px; font-size: 9px;">
        <span class="lbl">Hydration :</span>
        <span class="cb-label" style="margin-left: 6px;">${cb(exam.hydration === 'Fair')} Fair</span>
        <span class="cb-label">${cb(exam.hydration === 'Poor')} Poor</span>
      </div>

      <!-- Vitals Sub-box -->
      <div class="vitals-box">
        <div class="section-title">VITALS :</div>
        ${((cfg.vitalsParameters && cfg.vitalsParameters.length > 0) ? cfg.vitalsParameters : (DEFAULT_OP_CASESHEET_CONFIG.vitalsParameters || []))
          .filter(v => v.active)
          .map(item => {
            const val = vit[item.key] ?? (
              item.key === 'pulseRate' ? (vit.pulseRate || '') :
              item.key === 'bloodPressure' ? (vit.bloodPressure || '') :
              item.key === 'saturation' ? (vit.saturation || '') :
              item.key === 'respiratoryRate' ? (vit.respiratoryRate || '') :
              item.key === 'temperature' ? (vit.temperature || '') : ''
            );
            const opts = item.options || [];
            const selectedOpts: string[] = (vit.selectedOptions && vit.selectedOptions[item.key]) || [];

            let subOptionsHtml = '';
            if (opts.length > 0) {
              subOptionsHtml = `
                <div class="vital-sub-options">
                  ${opts.map(opt => {
                    let isChecked = selectedOpts.includes(opt);
                    if (item.key === 'bloodPressure') {
                      if (opt === 'R') isChecked = vit.bpArm === 'R';
                      else if (opt === 'L') isChecked = vit.bpArm === 'L';
                      else if (opt === 'UL') isChecked = vit.bpExtremity === 'UL';
                      else if (opt === 'LL') isChecked = vit.bpExtremity === 'LL';
                      else if (opt === 'Sitting') isChecked = vit.bpPosition === 'Sitting';
                      else if (opt === 'Supine') isChecked = vit.bpPosition === 'Supine';
                    } else if (item.key === 'saturation') {
                      if (opt === 'RA') isChecked = vit.spo2Source === 'RA';
                      else if (opt === 'O2 L/min' || opt === 'O2') isChecked = vit.spo2Source === 'O2';
                    }
                    return `<span>${cb(isChecked)} ${opt}${opt.includes('O2') && vit.spo2FlowRate ? ` (${vit.spo2FlowRate})` : ''}</span>`;
                  }).join('')}
                </div>
              `;
            }

            return `
              <div class="vital-row" style="margin-bottom: 2px;">
                <span class="vital-lbl">${item.label} :</span>
                <span class="vital-val">${val || ''}</span>
                ${item.unit ? `<span style="font-size: 9px; margin-left: 4px;">${item.unit}</span>` : ''}
              </div>
              ${subOptionsHtml}
            `;
          }).join('')}
      </div>

    </div>
  </div>

  <!-- Systemic Examination & Investigations (Starts on Page 2 when printed) -->
  <div class="lower-section print-back-break">
    <!-- Systemic Examination (Left) -->
    <div class="systemic-col">
      <div class="section-title">SYSTEMIC EXAMINATION :</div>

      ${(cfg.systemicSections && cfg.systemicSections.length > 0
        ? cfg.systemicSections.filter(s => s.active)
        : [
            { id: 'sys_1', key: 'cvs', label: 'Cardiovascular System', active: true },
            { id: 'sys_2', key: 'rs', label: 'Respiratory System', active: true },
            { id: 'sys_3', key: 'pa', label: 'Per Abdomen', active: true },
          ]
      ).map(s => `
      <div class="systemic-item">
        <span class="lbl">${s.label} :</span>
        <span class="val">${capitalizeFirst(sys[s.key] ?? (s.key === 'cvs' ? sys.cvs : s.key === 'rs' ? sys.rs : s.key === 'pa' ? sys.pa : ''))}</span>
      </div>`).join('')}

      <div class="systemic-item" style="margin-bottom: 2px;">
        <span class="lbl">Central Nervous System :</span>
        <span class="val" style="border: none;">
          GCS : E <strong style="border-bottom: 1px dotted #333; padding: 0 3px;">${cns.gcsE || ''}</strong>
          V <strong style="border-bottom: 1px dotted #333; padding: 0 3px;">${cns.gcsV || ''}</strong>
          M <strong style="border-bottom: 1px dotted #333; padding: 0 3px;">${cns.gcsM || ''}</strong>
          = <strong style="border-bottom: 1px dotted #333; padding: 0 4px;">${cns.gcsTotal || ''}</strong> /15
        </span>
      </div>

      <div class="cns-subbox">
        <div style="margin-bottom: 3px;">
          <span class="cb-label">${cb(cns.movingAll4Limbs)} Moving All 4 Limbs</span>
        </div>

        <div class="pupils-grid">
          <span class="lbl">Pupils</span>
          
          <div class="pupil-col">
            <div class="pupil-label-box">R</div>
            <div><span class="vital-val" style="min-width: 25px; text-align: center;">${cns.pupilsR || ''}</span> mm</div>
            <div style="margin-top: 2px;">${cb(cns.pupilsRRtl)} RTL</div>
          </div>

          <div class="pupil-col">
            <div class="pupil-label-box">L</div>
            <div><span class="vital-val" style="min-width: 25px; text-align: center;">${cns.pupilsL || ''}</span> mm</div>
            <div style="margin-top: 2px;">${cb(cns.pupilsLRtl)} RTL</div>
          </div>
        </div>
      </div>

      ${(sys.notes || (d as any)._oldSys?.notes) ? `
      <div style="margin-top: 4px; padding-top: 3px; border-top: 1px dashed #e28a8f; font-size: 9px;">
        <span class="lbl">Notes :</span> <span class="val">${sys.notes || (d as any)._oldSys?.notes}</span>
      </div>
      ` : ''}

    </div>

    <!-- Investigations (Right) -->
    <div class="investigations-col">
      <div class="section-title">INVESTIGATIONS :</div>

      <div class="inv-grid">
        <div class="inv-cell"><span class="inv-name">Hb :</span><span class="inv-val">${inv.hb || ''}</span></div>
        <div class="inv-cell"><span class="inv-name">TLC :</span><span class="inv-val">${inv.tlc || ''}</span></div>
        <div class="inv-cell"><span class="inv-name">Plt :</span><span class="inv-val">${inv.plt || ''}</span></div>

        <div class="inv-cell"><span class="inv-name">Urea :</span><span class="inv-val">${inv.urea || ''}</span></div>
        <div class="inv-cell"><span class="inv-name">S.Creat :</span><span class="inv-val">${inv.creat || ''}</span></div>
        <div class="inv-cell"><span class="inv-name">eGFR :</span><span class="inv-val">${inv.egfr || ''}</span></div>

        <div class="inv-cell"><span class="inv-name">Na<sup>+</sup> :</span><span class="inv-val">${inv.na || ''}</span></div>
        <div class="inv-cell"><span class="inv-name">K<sup>+</sup> :</span><span class="inv-val">${inv.k || ''}</span></div>
        <div class="inv-cell"><span class="inv-name">HCO<sub>3</sub><sup>-</sup> :</span><span class="inv-val">${inv.hco3 || ''}</span></div>

        <div class="inv-cell"><span class="inv-name">RBS :</span><span class="inv-val">${inv.rbs || ''}</span></div>
        <div class="inv-cell"><span class="inv-name">FBS :</span><span class="inv-val">${inv.fbs || ''}</span></div>
        <div class="inv-cell"><span class="inv-name">PPBS :</span><span class="inv-val">${inv.ppbs || ''}</span></div>
      </div>

      <div style="margin-top: 4px; display: flex; align-items: baseline;">
        <span class="inv-name" style="width: 55px;">HbA1C :</span>
        <span class="inv-val" style="max-width: 80px;">${inv.hba1c || ''}</span>
      </div>

      <div style="margin-top: 3px; display: flex; align-items: baseline;">
        <span class="inv-name" style="width: 55px;">ECG :</span>
        <span class="inv-val">${inv.ecg || ''}</span>
      </div>

      <div class="inv-grid" style="margin-top: 3px;">
        <div class="inv-cell"><span class="inv-name">T.CHOL :</span><span class="inv-val">${inv.tchol || ''}</span></div>
        <div class="inv-cell"><span class="inv-name">TGL :</span><span class="inv-val">${inv.tgl || ''}</span></div>
        <div class="inv-cell"><span class="inv-name">LDL :</span><span class="inv-val">${inv.ldl || ''}</span></div>
      </div>

      <div style="margin-top: 3px; display: flex; align-items: baseline;">
        <span class="inv-name" style="width: 55px;">OTHERS :</span>
        <span class="inv-val">${allOthers || ''}</span>
      </div>
    </div>
  </div>

  <!-- Provisional Diagnosis -->
  <div class="diagnosis-box">
    <div class="diagnosis-lbl">Provisional Diagnosis :</div>
    <div class="diagnosis-val">${d.provisionalDiagnosis || ''}</div>
  </div>

  <!-- Rx PLAN OF CARE (Matching Image 2) -->
  <div class="rx-header-row">
    <span class="rx-symbol">℞</span>
    <span class="rx-title">PLAN OF CARE</span>
  </div>

  <table class="rx-table">
    <thead>
      <tr>
        <th rowspan="2" style="width: 28px;">S.No.</th>
        <th rowspan="2" style="text-align: left; padding-left: 6px;">Drug Name</th>
        <th rowspan="2" style="width: 58px;">Dose</th>
        <th rowspan="2" style="width: 82px;">Route</th>
        <th colspan="4" style="width: 88px;">Frequency</th>
        <th rowspan="2" style="width: 25px;">B/F</th>
        <th rowspan="2" style="width: 25px;">A/F</th>
        <th rowspan="2" style="width: 25px;">W/F</th>
        <th rowspan="2" style="width: 65px;">Duration</th>
      </tr>
      <tr>
        <th style="width: 22px;">M</th>
        <th style="width: 22px;">A</th>
        <th style="width: 22px;">E</th>
        <th style="width: 22px;">N</th>
      </tr>
    </thead>
    <tbody>
      ${rxRowsHtml}
    </tbody>
  </table>

  <!-- Remarks (Treatments & Clinical Advice) -->
  <div class="remarks-box">
    <span class="remarks-lbl">Remarks :</span>
    <span class="remarks-val">${remarksDisplay}</span>
  </div>

  <!-- Review Date & Signature -->
  <div class="review-sig-row">
    <div class="review-col">
      <span class="lbl">Review Date :</span>
      <span class="val font-mono">${d.reviewDate || '__________________________'}</span>
    </div>
    <div class="sig-col">
      <div class="sig-line">Signature of Consultant</div>
      ${d.consultantName ? `<div style="font-size: 8px; color: #555; margin-top: 1px;">Dr. ${d.consultantName.replace(/^Dr\.\s*/, '')}</div>` : ''}
    </div>
  </div>

  <!-- Emergency Footer Bar (Solid Red/Crimson Matching Image 2) -->
  <div class="emergency-footer-bar">
    <span>IN CASE OF EMERGENCY CONTACT / அவசர உதவிக்கு தொடர்பு கொள்ளவும் :</span>
    <span>☎ ${d.emergencyPhone1 || '04295 223206'}</span>
    <span>✆ ${d.emergencyPhone2 || '97894 55554'}</span>
  </div>

  <!-- Optional Thirukkural Footer Quote (Only if enabled) -->
  ${includeKuralFooter ? `
  <div class="kural-footer" style="margin-top: 3px;">
    <div>உற்றவன் தீர்ப்பான் மருந்துழைச் செல்வானென்று</div>
    <div>அப்பால் நாற்கூற்றே மருந்து</div>
    <div class="kural-author">- குறள்</div>
  </div>
  ` : ''}

</div>

</body>
</html>
  `;
}
