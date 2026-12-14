import { HOSPITAL_HEADER_CONFIG, HOSPITAL_FORMS_REGISTRY, FormDefinition, HospitalHeaderConfig } from './hospital-forms-registry';
import { generateOPCaseSheetHtml } from './op-case-sheet-generator';

export interface FormPatientContext {
  patientName?: string;
  age?: number | string;
  gender?: string;
  uhid?: string;
  ipNo?: string;
  admissionDate?: string | Date;
  wardRoom?: string;
  consultantName?: string;
  date?: string;
  time?: string;
  phone?: string;
  address?: string;
  guardianName?: string;
  relationship?: string;
  diagnosis?: string;
  procedureName?: string;
  bloodGroup?: string;
  [key: string]: any;
}

export interface GeneratedPrintOptions {
  formCode: string;
  context?: FormPatientContext;
  language?: 'EN' | 'TA' | 'BILINGUAL';
  hospitalConfig?: HospitalHeaderConfig;
  signatures?: {
    patient?: string;
    doctor?: string;
    witness?: string;
    nurse?: string;
  };
  customData?: Record<string, any>;
}

export function generateStandardHospitalFormHtml(options: GeneratedPrintOptions): string {
  const { formCode, context = {}, language = 'EN', signatures = {}, customData = {} } = options;
  const hosp: HospitalHeaderConfig = options.hospitalConfig || HOSPITAL_HEADER_CONFIG;
  const formDef = HOSPITAL_FORMS_REGISTRY.find(f => f.code === formCode) || {
    code: formCode,
    title: formCode.replace(/_/g, ' '),
    category: 'SPECIALIZED_CLINICAL',
    pageCount: 1,
    description: '',
    bilingual: false
  };

  const headerHtml = `
    <div class="hosp-header">
      <div class="hosp-logo-box">
        ${hosp.logoUrl ? `<img src="${hosp.logoUrl}" class="hosp-logo" style="max-height: 48px; object-fit: contain;" />` : `
        <svg class="hosp-logo" viewBox="0 0 100 100" fill="none" xmlns="http://www.w3.org/2000/svg">
          <path d="M50 85C50 85 18 64 18 36C18 20 30 15 42 22C47 25 50 29 50 29C50 29 53 25 58 22C70 15 82 20 82 36C82 64 50 85 50 85Z" stroke="#000" stroke-width="5" fill="#f8fafc"/>
          <circle cx="43" cy="42" r="7" fill="#000"/>
          <circle cx="57" cy="42" r="5" fill="#000"/>
          <path d="M34 60C38 52 46 50 50 50C54 50 62 52 66 60" stroke="#000" stroke-width="4" stroke-linecap="round"/>
        </svg>`}
        <div class="hosp-tagline">${hosp.tagline || ''}</div>
      </div>
      <div class="hosp-text-center">
        <div class="hosp-name-en">${hosp.hospitalName || 'RITHEESH HOSPITAL'}</div>
        ${hosp.hospitalTamilName && language !== 'EN' ? `<div class="hosp-name-ta">${hosp.hospitalTamilName}</div>` : ''}
        <div class="hosp-address">${hosp.addressLine1 || 'Main Road, Health City'}${hosp.addressLine2 ? ` ${hosp.addressLine2}` : ''}</div>
        <div class="hosp-contact">☎ ${hosp.phone1 || '+91 98427 12345'}${hosp.phone2 ? `, ${hosp.phone2}` : ''}${hosp.email ? ` | ✉ ${hosp.email}` : ''}</div>
      </div>
      <div class="hosp-nabh-box">
        <div class="nabh-badge">
          <div class="nabh-icon">▲</div>
          <div class="nabh-title">NABH</div>
          <div class="nabh-sub">${hosp.nabhText || 'ACCREDITED'}</div>
        </div>
      </div>
    </div>
  `;

  const wardRoomDisplay = context.wardRoom || (context.ward ? `${context.ward}${context.roomNumber ? ` - Room ${context.roomNumber}` : ''}${context.bedNumber ? ` / Bed ${context.bedNumber}` : ''}` : '________________');
  const docDisplay = customData.completedBy || context.consultantName || context.doctorName || 'Duty Medical Officer';
  const ipDisplay = context.ipNo || context.ipNumber || 'EMERGENCY (ALLOCATED)';

  const patientDemographicBar = `
    <div class="demographic-grid">
      <div class="demo-cell"><span class="lbl">Patient Name :</span> <span class="val font-semibold">${context.patientName || '____________________'}</span></div>
      <div class="demo-cell"><span class="lbl">Age :</span> <span class="val font-semibold">${context.age ? context.age + ' Y' : '______'}</span></div>
      <div class="demo-cell"><span class="lbl">Sex :</span> <span class="val font-semibold">${context.gender || 'M / F'}</span></div>
      <div class="demo-cell"><span class="lbl">Hosp. ID / UHID :</span> <span class="val font-mono font-semibold">${context.uhid || '________________'}</span></div>
      <div class="demo-cell"><span class="lbl">Consultant Name :</span> <span class="val font-semibold">${docDisplay}</span></div>
      <div class="demo-cell"><span class="lbl">Ward & Room No. :</span> <span class="val font-semibold">${wardRoomDisplay}</span></div>
      <div class="demo-cell"><span class="lbl">IP No. :</span> <span class="val font-mono font-semibold">${ipDisplay}</span></div>
      <div class="demo-cell"><span class="lbl">Date :</span> <span class="val font-semibold">${context.date || new Date().toLocaleDateString('en-GB')}</span></div>
    </div>
  `;

  // Generate specific content based on form code
  let bodyContent = '';

  switch (formCode) {
    case 'RH/001_OP':
      return generateOPCaseSheetHtml({
        uhid: context.uhid,
        patientName: context.patientName,
        age: context.age,
        gender: context.gender,
        weight: context.weight,
        height: context.height,
        date: context.date,
        ...(customData || {})
      });
    case 'RH/008':
      return generateNursingInitialAssessmentComplete2PageHtml(options);
    case 'RH/012':
      return generateDrugChartComplete3PageHtml(options);
    case 'RH/001':
      bodyContent = generateNewBornCaseSheetBody(context, customData);
      break;
    case 'RH/001_CARD':
      bodyContent = generateAdmissionCardBody(context, customData);
      break;
    case 'RH/002':
      bodyContent = generateGeneralAdmissionConsentBody(context, customData, language, signatures, hosp);
      break;
    case 'RH/ESTIMATE':
    case 'ESTIMATE_BILL':
      bodyContent = generateAdmissionEstimateSheetBody(context, customData, language, signatures, hosp);
      break;
    case 'RH/003':
      bodyContent = generateGeneralOPDConsentBody(context, customData, signatures, hosp);
      break;
    case 'RH/006':
      bodyContent = generateDoctorInitialAssessmentBody(context, customData, signatures);
      break;
    case 'RH/007':
      bodyContent = generateDoctorProgressNotesBody(context, customData, signatures);
      break;
    case 'RH/008':
      bodyContent = generateNursingInitialAssessmentBody(context, customData, signatures);
      break;
    case 'RH/009':
      bodyContent = generateNursesNotesBody(context, customData, signatures);
      break;
    case 'RH/010':
      bodyContent = generateHourlyVitalsRecordBody(context, customData);
      break;
    case 'RH/011':
      bodyContent = generateTprVitalsChartBody(context, customData);
      break;
    case 'RH/012':
      return generateDrugChartComplete3PageHtml(options);
    case 'RH/013':
      bodyContent = generateIntakeOutputChartBody(context, customData);
      break;
    case 'RH/014':
      bodyContent = generateBloodSugarMonitoringBody(context, customData);
      break;
    case 'RH/015':
      bodyContent = generateHighRiskConsentBody(context, customData, signatures, hosp);
      break;
    case 'RH/016':
      bodyContent = generateSurgeryConsentBody(context, customData, language, signatures);
      break;
    case 'RH/017':
      return generateAnaesthesiaConsentCompleteHtml(options);
    case 'RH/028':
      bodyContent = generateBloodTransfusionConsentBody(context, customData, language, signatures);
      break;
    case 'RH/039':
      bodyContent = generateAccidentRegisterBody(context, customData, signatures);
      break;
    case 'POLICE_INTIMATION':
      bodyContent = generatePoliceIntimationBody(context, customData, signatures);
      break;
    case 'WOUND_CERTIFICATE':
      bodyContent = generateWoundCertificateBody(context, customData, signatures);
      break;
    case 'RH/040':
      bodyContent = generateDAMABody(context, customData, signatures, hosp);
      break;
    case 'RH/018':
      bodyContent = generatePreOpChecklistBody(context, customData);
      break;
    case 'RH/019':
      bodyContent = generateWHOSurgicalChecklistBody(context, customData, signatures);
      break;
    case 'RH/026':
      bodyContent = generateAldreteScoreBody(context, customData, signatures);
      break;
    case 'RH/021':
      bodyContent = generatePACBody(context, customData, signatures);
      break;
    case 'RH/035':
      bodyContent = generateImmunizationScheduleBody(context, customData);
      break;
    case 'RH/030':
      bodyContent = generateInvestigationsDossierBody(context, customData);
      break;
    case 'RH/038':
      bodyContent = generateMRDChecklistBody(context, customData);
      break;
    default:
      bodyContent = generateGenericFormBody(formDef, context, customData, signatures);
  }

  const footerCode = `
    <div class="form-footer-code">
      <div class="rh-code">${formDef.code}</div>
      <div class="page-no">PAGE - 1/${formDef.pageCount || 1}</div>
    </div>
  `;

  return `
    <!DOCTYPE html>
    <html lang="en">
    <head>
      <meta charset="UTF-8">
      <title>${formDef.code} - ${formDef.title}</title>
      <style>
        @page {
          size: A4;
          margin: 10mm 12mm 12mm 12mm;
        }
        * {
          box-sizing: border-box;
          -webkit-print-color-adjust: exact;
          print-color-adjust: exact;
        }
        body {
          font-family: Arial, "Helvetica Neue", Helvetica, sans-serif;
          color: #000;
          background: #fff;
          margin: 0;
          padding: 0;
          font-size: 11.5px;
          line-height: 1.35;
        }
        .form-page-container {
          width: 100%;
          border: 1.5px solid #000;
          padding: 12px 14px 16px 14px;
          position: relative;
          min-height: 275mm;
          display: flex;
          flex-direction: column;
          justify-content: space-between;
        }
        /* Hospital Header */
        .hosp-header {
          display: flex;
          align-items: center;
          justify-content: space-between;
          border-bottom: 2px solid #000;
          padding-bottom: 8px;
          margin-bottom: 8px;
        }
        .hosp-logo-box {
          width: 80px;
          text-align: center;
        }
        .hosp-logo {
          width: 48px;
          height: 48px;
          display: block;
          margin: 0 auto;
        }
        .hosp-tagline {
          font-size: 8px;
          font-weight: 800;
          letter-spacing: 0.5px;
          margin-top: 2px;
          text-transform: uppercase;
        }
        .hosp-text-center {
          flex: 1;
          text-align: center;
          padding: 0 10px;
        }
        .hosp-name-en {
          font-size: 24px;
          font-weight: 900;
          letter-spacing: 0.5px;
          text-transform: uppercase;
        }
        .hosp-name-ta {
          font-size: 17px;
          font-weight: 800;
          margin-top: -2px;
        }
        .hosp-address {
          font-size: 9.5px;
          margin-top: 2px;
          color: #111;
        }
        .hosp-contact {
          font-size: 10px;
          font-weight: 700;
          margin-top: 1px;
        }
        .hosp-nabh-box {
          width: 80px;
          text-align: center;
        }
        .nabh-badge {
          border: 1.5px solid #000;
          padding: 3px 4px;
          text-align: center;
          background: #fff;
        }
        .nabh-icon {
          font-size: 14px;
          line-height: 1;
        }
        .nabh-title {
          font-size: 11px;
          font-weight: 900;
          letter-spacing: 1px;
        }
        .nabh-sub {
          font-size: 6.5px;
          font-weight: 800;
        }
        /* Form Banner Title */
        .form-banner-title {
          text-align: center;
          margin: 6px 0 10px 0;
        }
        .form-banner-title h2 {
          display: inline-block;
          font-size: 13px;
          font-weight: 900;
          text-transform: uppercase;
          border-bottom: 1.5px solid #000;
          padding-bottom: 2px;
          margin: 0;
          letter-spacing: 0.5px;
        }
        .form-banner-title .tamil-sub {
          font-size: 12px;
          font-weight: 800;
          margin-top: 2px;
        }
        /* Demographic Bar */
        .demographic-grid {
          display: grid;
          grid-template-columns: 2fr 1fr 1fr 1.5fr;
          border: 1px solid #000;
          margin-bottom: 10px;
          background: #fafafa;
        }
        .demo-cell {
          padding: 5px 8px;
          border-right: 1px solid #000;
          border-bottom: 1px solid #000;
          font-size: 10.5px;
        }
        .demo-cell:nth-child(4n) {
          border-right: none;
        }
        .demo-cell:nth-child(n+5) {
          border-bottom: none;
        }
        .lbl {
          font-weight: 700;
        }
        .val {
          font-weight: 500;
        }
        .font-mono {
          font-family: monospace;
          font-weight: 700;
        }
        /* Form Tables */
        table.standard-table {
          width: 100%;
          border-collapse: collapse;
          margin: 8px 0;
        }
        table.standard-table th, table.standard-table td {
          border: 1px solid #000;
          padding: 5px 6px;
          text-align: left;
          font-size: 10.5px;
          vertical-align: top;
        }
        table.standard-table th {
          background-color: #f1f5f9;
          font-weight: 800;
          text-transform: uppercase;
          font-size: 10px;
        }
        /* Dotted underline and fill blanks */
        .fill-line {
          display: inline-block;
          border-bottom: 1px dotted #000;
          min-width: 120px;
          padding: 0 4px;
          font-weight: 600;
        }
        .fill-full {
          width: 98%;
          border-bottom: 1px dotted #000;
          min-height: 18px;
          margin: 3px 0;
        }
        /* Consent text styling */
        .consent-paragraph {
          font-size: 11px;
          line-height: 1.55;
          text-align: justify;
          margin-bottom: 10px;
        }
        .consent-paragraph.tamil {
          font-family: "Tamil MN", "Latha", "Mukta Malar", Arial, sans-serif;
          font-size: 11px;
          line-height: 1.6;
        }
        /* Signatures Grid */
        .signatures-container {
          display: grid;
          grid-template-columns: repeat(3, 1fr);
          gap: 12px;
          margin-top: 25px;
          padding-top: 10px;
        }
        .signature-box {
          border: 1px solid #666;
          padding: 8px;
          min-height: 80px;
          display: flex;
          flex-direction: column;
          justify-content: space-between;
          background: #fff;
        }
        .sig-preview {
          max-height: 45px;
          object-fit: contain;
          margin: 0 auto;
          display: block;
        }
        .sig-label {
          font-size: 9.5px;
          font-weight: 700;
          text-align: center;
          border-top: 1px dashed #999;
          padding-top: 4px;
        }
        /* Footer form code */
        .form-footer-code {
          display: flex;
          justify-content: space-between;
          align-items: center;
          border-top: 1px solid #000;
          padding-top: 6px;
          margin-top: 15px;
          font-weight: 800;
          font-size: 10.5px;
        }
        /* Print specifics */
        @media print {
          body {
            margin: 0;
          }
          .form-page-container {
            border: 1.5px solid #000;
            page-break-after: always;
          }
          .no-print {
            display: none !important;
          }
        }
      </style>
    </head>
    <body>
      <div class="form-page-container">
        <div>
          ${headerHtml}
          <div class="form-banner-title">
            <h2>${formDef.title}</h2>
            ${formDef.tamilTitle && language !== 'EN' ? `<div class="tamil-sub">${formDef.tamilTitle}</div>` : ''}
          </div>
          ${patientDemographicBar}
          <div class="form-content-area">
            ${bodyContent}
          </div>
        </div>
        ${footerCode}
      </div>
    </body>
    </html>
  `;
}

// -------------------------------------------------------------
// SPECIFIC FORM BODY IMPLEMENTATIONS
// -------------------------------------------------------------

function formatFormDisplayDate(val: any): string {
  if (!val) return '';
  if (typeof val === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(val)) {
    const [y, m, d] = val.split('-');
    return `${d}/${m}/${y}`;
  }
  return String(val);
}

function formatFormDisplayDateTime(val: any): string {
  if (!val) return '';
  if (typeof val === 'string' && /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/.test(val)) {
    const d = new Date(val);
    if (!isNaN(d.getTime())) {
      const datePart = d.toLocaleDateString('en-GB');
      const timePart = d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
      return `${datePart} at ${timePart}`;
    }
  }
  return String(val);
}

function generateNewBornCaseSheetBody(ctx: FormPatientContext, custom: any): string {
  const p = custom || {};
  return `
    <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 12px; margin-bottom: 8px;">
      <div><strong>NAME :</strong> <span class="fill-line" style="min-width: 180px;">${p.babyName || ctx.patientName || ''}</span></div>
      <div><strong>IP NO :</strong> <span class="fill-line" style="min-width: 140px;">${p.babyIpNo || ctx.ipNo || ''}</span></div>
      <div><strong>FATHER'S NAME :</strong> <span class="fill-line" style="min-width: 180px;">${p.fatherName || ctx.guardianName || ''}</span></div>
      <div><strong>DATE & TIME OF DELIVERY :</strong> <span class="fill-line" style="min-width: 140px;">${formatFormDisplayDateTime(p.deliveryDateTime || p.birthDateTime || (p.birthDate ? `${p.birthDate}${p.birthTime ? `T${p.birthTime}` : ''}` : '') || ctx.date || '')}</span></div>
      <div style="grid-column: span 2;"><strong>ADDRESS :</strong> <span class="fill-line" style="min-width: 80%;">${p.address || ctx.address || ''}</span></div>
      <div><strong>PAEDIATRICIAN NAME :</strong> <span class="fill-line" style="min-width: 180px;">${p.pediatricianName || ctx.consultantName || ''}</span></div>
      <div><strong>ANP :</strong> <span class="fill-line" style="min-width: 140px;">${p.anp || ''}</span></div>
    </div>

    <div style="border: 1px solid #000; padding: 6px 10px; margin: 8px 0; background: #fafafa;">
      <div style="margin-bottom: 6px;">
        <strong>MODE OF DELIVERY :</strong> &nbsp;&nbsp;
        <label><input type="checkbox" ${p.deliveryMode === 'NORMAL' ? 'checked' : ''}/> NORMAL</label> &nbsp;&nbsp;&nbsp;
        <label><input type="checkbox" ${p.deliveryMode === 'VACCUM' ? 'checked' : ''}/> VACCUM</label> &nbsp;&nbsp;&nbsp;
        <label><input type="checkbox" ${p.deliveryMode === 'FORCEPS' ? 'checked' : ''}/> FORCEPS</label> &nbsp;&nbsp;&nbsp;
        <label><input type="checkbox" ${p.deliveryMode === 'LSCS' ? 'checked' : ''}/> LSCS</label>
      </div>
      <div>
        <strong>APGAR AT :</strong> &nbsp;&nbsp;
        <strong>/ 1 MIN :</strong> <span class="fill-line" style="min-width: 40px; text-align: center;">${p.apgar1Min ?? '___'}</span> / 10 &nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;
        <strong>/ 5 MIN :</strong> <span class="fill-line" style="min-width: 40px; text-align: center;">${p.apgar5Min ?? '___'}</span> / 10
      </div>
    </div>

    <div style="margin: 6px 0;">
      <div><strong>COMPLICATIONS IF ANY :</strong> <span class="fill-line" style="min-width: 75%;">${p.complications || ''}</span></div>
      <div style="margin-top: 4px;"><strong>RESUSCITATION :</strong> <span class="fill-line" style="min-width: 80%;">${p.resuscitation || ''}</span></div>
    </div>

    <div style="margin-top: 10px; font-weight: 800; text-transform: uppercase; border-bottom: 1px solid #000; padding-bottom: 2px;">
      PHYSICAL EXAMINATION :
    </div>

    <table class="standard-table" style="margin-top: 6px;">
      <tr>
        <td style="width: 33%;"><strong>GENERAL CRY :</strong> ${p.cry || p.babyCry || ''}</td>
        <td style="width: 33%;"><strong>COLOUR :</strong> ${p.colour || ''}</td>
        <td style="width: 33%;"><strong>ACTIVITY :</strong> ${p.activity || ''}</td>
      </tr>
      <tr>
        <td><strong>PULSE :</strong> ${p.pulse || ''}/min</td>
        <td><strong>TEMP :</strong> ${p.temp || ''}°F</td>
        <td><strong>RR :</strong> ${p.rr || ''}/min</td>
      </tr>
      <tr>
        <td><strong>CVS :</strong> ${p.cvs || ''}</td>
        <td colspan="2"><strong>BIRTH WEIGHT :</strong> <strong>${p.birthWeightKg || p.birthWeight || ''} Kg</strong></td>
      </tr>
      <tr>
        <td><strong>ABDOMEN :</strong> ${p.abdomen || ''}</td>
        <td colspan="2"><strong>RS :</strong> ${p.rs || ''}</td>
      </tr>
      <tr>
        <td><strong>GENITALIA :</strong> ${p.genitalia || ''}</td>
        <td colspan="2"><strong>CNS :</strong> ${p.cns || ''}</td>
      </tr>
      <tr>
        <td><strong>EXTREMITIES :</strong> ${p.extremities || ''}</td>
        <td colspan="2"><strong>EYES & EARS :</strong> ${p.eyesEars || ''}</td>
      </tr>
      <tr>
        <td colspan="3"><strong>CONGENITAL ANAMOLY :</strong> ${p.congenitalAnomaly || ''}</td>
      </tr>
    </table>

    <div style="margin-top: 8px;">
      <div><strong>PROVISIONAL DIAGNOSIS :</strong> <span class="fill-line" style="min-width: 72%;">${p.provisionalDiagnosis || ctx.diagnosis || ''}</span></div>
      <div style="margin-top: 5px;"><strong>FINAL DIAGNOSIS :</strong> <span class="fill-line" style="min-width: 78%;">${p.finalDiagnosis || ''}</span></div>
    </div>

    <div class="signatures-container" style="margin-top: 40px;">
      <div class="signature-box">
        <div style="height: 35px;"></div>
        <div class="sig-label">Signature of Staff Nurse</div>
      </div>
      <div class="signature-box">
        <div style="height: 35px;"></div>
        <div class="sig-label">Signature of Paediatrician</div>
      </div>
      <div class="signature-box">
        <div style="height: 35px;"></div>
        <div class="sig-label">Signature of Consultant Obstetrician</div>
      </div>
    </div>
  `;
}

function generateAdmissionCardBody(ctx: FormPatientContext, custom: any): string {
  const p = custom || {};
  return `
    <table class="standard-table">
      <tr>
        <td style="width: 50%;"><strong>Ward :</strong> ${ctx.wardRoom || ''}</td>
        <td style="width: 50%;"><strong>Room / Bed No :</strong> ${p.bedNo || ''}</td>
      </tr>
      <tr>
        <td colspan="2"><strong>Cash / Insurance / Scheme :</strong> ${p.billingMode || 'CASH'}</td>
      </tr>
      <tr>
        <td><strong>Date of Admission :</strong> ${ctx.date || ''}</td>
        <td><strong>Time of Admission :</strong> ${ctx.time || ''}</td>
      </tr>
      <tr>
        <td colspan="2"><strong>Primary Physician :</strong> ${ctx.consultantName || ''}</td>
      </tr>
      <tr>
        <td><strong>UHID No :</strong> ${ctx.uhid || ''}</td>
        <td><strong>Patient Name :</strong> ${ctx.patientName || ''}</td>
      </tr>
      <tr>
        <td><strong>Age :</strong> ${ctx.age || ''}</td>
        <td><strong>Gender :</strong> ${ctx.gender || ''}</td>
      </tr>
      <tr>
        <td colspan="2"><strong>Address :</strong> ${ctx.address || ''}</td>
      </tr>
      <tr>
        <td><strong>Contact Number :</strong> ${ctx.phone || ''}</td>
        <td><strong>Email ID :</strong> ${p.email || 'N/A'}</td>
      </tr>
      <tr>
        <td><strong>Diagnosis :</strong> ${ctx.diagnosis || ''}</td>
        <td><strong>ICD Code :</strong> ${p.icdCode || '______'}</td>
      </tr>
      <tr>
        <td colspan="2"><strong>Provisional Diagnosis :</strong> ${p.provisionalDiagnosis || ctx.diagnosis || ''}</td>
      </tr>
      <tr>
        <td colspan="2"><strong>Final Diagnosis :</strong> ${p.finalDiagnosis || ''}</td>
      </tr>
      <tr>
        <td colspan="2"><strong>Secondary Diagnosis :</strong> ${p.secondaryDiagnosis || ''}</td>
      </tr>
      <tr>
        <td colspan="2"><strong>Operative Procedure :</strong> ${p.operativeProcedure || ''}</td>
      </tr>
      <tr>
        <td colspan="2"><strong>Date and Time of Procedure :</strong> ${p.procedureDateTime || 'N/A'}</td>
      </tr>
      <tr>
        <td colspan="2"><strong>Condition on Discharge :</strong> ${p.dischargeCondition || ''}</td>
      </tr>
      <tr>
        <td colspan="2">
          <strong>Result :</strong> &nbsp;&nbsp;
          [${p.dischargeResult === 'Planned Discharge' ? 'X' : ' '}] Planned Discharge &nbsp;&nbsp;&nbsp;
          [${p.dischargeResult === 'At Request' ? 'X' : ' '}] At Request &nbsp;&nbsp;&nbsp;
          [${p.dischargeResult === 'LAMA' ? 'X' : ' '}] LAMA &nbsp;&nbsp;&nbsp;
          [${p.dischargeResult === 'Expired' ? 'X' : ' '}] Expired
        </td>
      </tr>
      <tr>
        <td colspan="2"><strong>Cause of Death (if applicable) :</strong> ${p.causeOfDeath || 'N/A'}</td>
      </tr>
    </table>

    <div class="signatures-container" style="margin-top: 35px;">
      <div class="signature-box">
        <div style="height: 35px;"></div>
        <div class="sig-label">Signature of Admin Executive</div>
      </div>
      <div class="signature-box">
        <div style="height: 35px;"></div>
        <div class="sig-label">Signature of Resident Doctor</div>
      </div>
      <div class="signature-box">
        <div style="height: 35px;"></div>
        <div class="sig-label">Signature of Consultant</div>
      </div>
    </div>
  `;
}

function generateGeneralAdmissionConsentBody(ctx: FormPatientContext, custom: any, lang: string, sigs: any, hosp?: HospitalHeaderConfig): string {
  const isTa = lang === 'TA' || lang === 'BILINGUAL';
  const activeHospName = hosp?.hospitalName || HOSPITAL_HEADER_CONFIG.hospitalName || 'RITHEESH HOSPITAL';
  const patientFull = ctx.patientName || 'Emergency Patient';
  const rawRelation = (ctx.relation || ctx.relationship || custom?.relationship || 'Self').trim();
  const isSelf = !rawRelation || rawRelation.toLowerCase() === 'self';
  const signatoryName = isSelf ? patientFull : (ctx.guardianName || custom?.signatoryName || 'Relative / Attender');
  const rawRelationName = (custom?.relationName || ctx.relationName || '').trim();
  const fatherOrSpouse = (rawRelationName && !rawRelationName.includes('(Self)') && rawRelationName !== patientFull)
    ? rawRelationName
    : (custom?.fatherOrSpouse || '&nbsp;');
  const docDisplay = ctx.consultantName || ctx.doctorName || 'Duty Medical Officer';
  const witnessDisplay = custom?.witnessName || ctx.witnessName || 'Duty Staff Nurse / Staff';

  const openingClause = isSelf
    ? `I <span class="fill-line" style="min-width: 200px; font-weight: bold;">${patientFull}</span>,
      S/O, D/O, W/O Mr./Ms. <span class="fill-line" style="min-width: 180px; font-weight: bold;">${fatherOrSpouse}</span>,
      patient mentioned above, hereby consent to authorize`
    : `I <span class="fill-line" style="min-width: 200px; font-weight: bold;">${signatoryName}</span>,
      <span class="fill-line" style="min-width: 100px; font-weight: bold;">${rawRelation}</span> of patient Mr./Ms.
      <span class="fill-line" style="min-width: 180px; font-weight: bold;">${patientFull}</span>,
      hereby consent to authorize`;

  const tamilParagraph = isSelf
    ? `நான் <span class="fill-line" style="min-width: 160px; font-weight: bold;">${patientFull}</span>,
        உள்நோயாளியாக சேர்க்கப்பட்டு சிகிச்சை பெறுவதற்கு முழுமனதுடன் சம்மதிக்கிறேன். மருத்துவர்கள் பரிந்துரைக்கும் பரிசோதனைகள்,
        மருந்துகள் மற்றும் அவசர சிகிச்சை முறைகளை மேற்கொள்ள நிர்வாகத்திற்கு அதிகாரம் வழங்குகிறேன். சிகிச்சைக்கான மருத்துவக் கட்டணங்களை
        முழுமையாக செலுத்துவதற்கும், மருத்துவமனையின் விதிமுறைகளுக்கு கட்டுப்படுவதற்கும் உறுதியளிக்கிறேன்.`
    : `நான் <span class="fill-line" style="min-width: 160px; font-weight: bold;">${signatoryName}</span> (${rawRelation}),
        நோயாளி <span class="fill-line" style="min-width: 160px; font-weight: bold;">${patientFull}</span> அவர்களை உள்நோயாளியாக சேர்த்து சிகிச்சை அளிக்க முழுமனதுடன் சம்மதிக்கிறேன். மருத்துவர்கள் பரிந்துரைக்கும் பரிசோதனைகள்,
        மருந்துகள் மற்றும் அவசர சிகிச்சை முறைகளை மேற்கொள்ள நிர்வாகத்திற்கு அதிகாரம் வழங்குகிறேன். சிகிச்சைக்கான மருத்துவக் கட்டணங்களை
        முழுமையாக செலுத்துவதற்கும், மருத்துவமனையின் விதிமுறைகளுக்கு கட்டுப்படுவதற்கும் உறுதியளிக்கிறேன்.`;

  return `
    <div style="font-size: 11px; margin-bottom: 12px; font-weight: 600; line-height: 1.6;">
      ${openingClause}
      <strong>${activeHospName}</strong> Physicians and Medical personnel to administer and perform
      physical examinations, medical investigations, medical treatments, minor surgical / procedures, medical treatment
      on the aforementioned patient, during the course of the patient's care, as an inpatient, that have been deemed
      advisable or necessary.
    </div>

    <div class="consent-paragraph">
      • <strong>Insurance Coverage:</strong> I also consent to the use and disclosure of medical information for Insurance Coverage (if applicable).<br/>
      • <strong>Explanation of Risks:</strong> I have been informed and explained about the above mentioned in a language comprehensible to me and understand that the Hospital or the Hospital's Physicians and Medical personnel will not be held responsible for any untoward outcome of the patient that might occur despite their best efforts to save the patient.<br/>
      • <strong>Personal Property & Billing Liability:</strong> I also acknowledge that the Hospital will not be held liable for the loss / damage to any money or individual property. I also assure to take full responsibility to bear the entire cost of treatment at this facility unless paid for by any other person, company or government organization.<br/>
      • <strong>Disclosure of Complete Medical History:</strong> I hereby declare that I have not deliberately withheld or misrepresented any relevant information from the Medical Personnel team, as requested by the Team and the disclosed facts are true to my knowledge.
    </div>

    ${isTa ? `
      <div class="consent-paragraph tamil" style="border-top: 1px dashed #666; padding-top: 8px;">
        ${tamilParagraph}
      </div>
    ` : ''}

    <div style="background: #fffbeb; border: 1px solid #fde68a; padding: 6px 10px; font-size: 10px; margin-top: 10px;">
      <strong>Please note:</strong> The cost of Medical Treatment can change according to the needs that arise during the course of the treatment. The duration of Medical Treatment can change as per case-specific requirements.
    </div>

    <div class="signatures-container" style="margin-top: 25px;">
      <div class="signature-box">
        ${sigs.patient ? `<img src="${sigs.patient}" class="sig-preview"/>` : '<div style="height:35px"></div>'}
        <div class="sig-label">Signature of Patient / Attender<br/>(Name: ${signatoryName})</div>
      </div>
      <div class="signature-box">
        ${sigs.witness ? `<img src="${sigs.witness}" class="sig-preview"/>` : '<div style="height:35px"></div>'}
        <div class="sig-label">Signature of Witness<br/>(${witnessDisplay})<br/>Date & Time: ${ctx.date || new Date().toLocaleDateString('en-GB')}</div>
      </div>
      <div class="signature-box">
        ${sigs.doctor ? `<img src="${sigs.doctor}" class="sig-preview"/>` : '<div style="height:35px"></div>'}
        <div class="sig-label">Signature of Attending Doctor / MO<br/>(${docDisplay})</div>
      </div>
    </div>
  `;
}

function generateAdmissionEstimateSheetBody(ctx: FormPatientContext, custom: any, lang: string, sigs: any, hosp?: HospitalHeaderConfig): string {
  const isTa = lang === 'TA' || lang === 'BILINGUAL';
  const patientFull = ctx.patientName || 'Inpatient';
  const rawRelation = (ctx.relation || ctx.relationship || custom?.relationship || 'Self').trim();
  const isSelf = !rawRelation || rawRelation.toLowerCase() === 'self';
  const signatoryName = isSelf ? patientFull : (ctx.guardianName || custom?.signatoryName || 'Relative / Attender');
  
  const wardName = custom?.wardName || ctx.ward || 'Inpatient Ward';
  const bedNumber = custom?.bedNumber || ctx.bedNumber || '—';
  const roomNumber = custom?.roomNumber || ctx.roomNumber || '—';
  const dailyBedRate = Number(custom?.dailyBedRate || custom?.dailyRoomCharge || 0);
  const stayDays = Math.max(1, Number(custom?.stayDays || 1));
  const estimatedRoomTotal = dailyBedRate * stayDays;
  const estimatedAmount = Number(custom?.estimatedAmount || custom?.totalEstimate || estimatedRoomTotal);
  const billingStaff = custom?.witnessName || 'Front Desk Admission Officer';

  return `
    <div style="font-size: 11px; margin-bottom: 12px; font-weight: 600; line-height: 1.5; color: #1e293b;">
      This Financial Estimation Document outlines the tentative cost breakdown for inpatient medical admission based on the selected ward category and expected duration of care.
    </div>

    <!-- Tariff & Room Breakdown Table -->
    <table class="standard-table" style="margin-bottom: 14px; width: 100%;">
      <thead>
        <tr style="background: #f1f5f9;">
          <th style="width: 40px; text-align: center;">S.No</th>
          <th>Admission Component / Service Description</th>
          <th style="width: 140px; text-align: center;">Tariff Rate</th>
          <th style="width: 90px; text-align: center;">Duration</th>
          <th style="width: 130px; text-align: right;">Estimated Total (₹)</th>
        </tr>
      </thead>
      <tbody>
        <tr>
          <td style="text-align: center; font-weight: 700;">1</td>
          <td>
            <strong>Inpatient Bed / Room Charges (${wardName})</strong>
            <div style="font-size: 9.5px; color: #475569; margin-top: 2px;">
              Allocated Room: <strong>${roomNumber}</strong> &bull; Bed Number: <strong>${bedNumber}</strong>
            </div>
          </td>
          <td style="text-align: center; font-family: monospace; font-weight: 700;">
            ₹ ${dailyBedRate.toLocaleString('en-IN')}/day
          </td>
          <td style="text-align: center; font-weight: 700;">
            ${stayDays} Day${stayDays > 1 ? 's' : ''}
          </td>
          <td style="text-align: right; font-family: monospace; font-weight: 800; font-size: 11.5px;">
            ₹ ${estimatedRoomTotal.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
          </td>
        </tr>
        ${custom?.packageName ? `
        <tr>
          <td style="text-align: center; font-weight: 700;">2</td>
          <td>
            <strong>Package Inclusions (${custom.packageName})</strong>
            <div style="font-size: 9.5px; color: #475569; margin-top: 2px;">
              Included stay: ${custom.packageDays || stayDays} days &bull; Covers standard nursing & baseline care
            </div>
          </td>
          <td style="text-align: center; font-family: monospace; font-weight: 700;">Package</td>
          <td style="text-align: center; font-weight: 700;">—</td>
          <td style="text-align: right; font-family: monospace; font-weight: 800; font-size: 11.5px;">
            ₹ ${Number(custom.packagePrice || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
          </td>
        </tr>
        ` : ''}
      </tbody>
      <tfoot>
        <tr style="background: #f8fafc; font-weight: 800; border-top: 2px solid #000;">
          <td colspan="4" style="text-align: right; text-transform: uppercase; padding: 8px 10px; font-size: 11px;">
            Total Estimated Inpatient Admission Amount :
          </td>
          <td style="text-align: right; padding: 8px 10px; font-size: 13.5px; font-family: monospace; color: #0f172a; font-weight: 900;">
            ₹ ${estimatedAmount.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
          </td>
        </tr>
      </tfoot>
    </table>

    <!-- Financial Guidelines & Terms -->
    <div style="font-size: 10px; line-height: 1.55; border: 1px solid #cbd5e1; background: #fafafa; padding: 8px 12px; margin-bottom: 12px; border-radius: 3px;">
      <div style="font-weight: 800; text-transform: uppercase; color: #1e293b; margin-bottom: 4px; font-size: 10.5px;">
        Important Inpatient Financial Terms &amp; Billing Guidelines:
      </div>
      <div>&bull; <strong>Indicative Estimate:</strong> This document is an estimate based on anticipated length of stay. The actual bill will depend on the final duration of stay, complications (if any), and response to treatment.</div>
      <div>&bull; <strong>Variable Charges:</strong> Doctor visits/consultations, diagnostic laboratory investigations, radiology scans, surgical procedures, OT charges, medical consumables, blood products, and pharmacy medicines are charged on actual consumption.</div>
      <div>&bull; <strong>Interim Billing &amp; Deposits:</strong> Interim bills are generated periodically during the hospital stay. Attenders are requested to maintain the prescribed advance balance at the billing desk.</div>
      <div>&bull; <strong>Room Transfers:</strong> If the patient is moved to ICU or a different ward category, tariffs for the new category will be applied from the time of transfer.</div>
    </div>

    ${isTa ? `
      <div class="consent-paragraph tamil" style="border-top: 1px dashed #666; padding-top: 6px; font-size: 10px; margin-bottom: 10px;">
        <strong>நிதி உறுதிமொழி:</strong> மருத்துவமனை உள்நோயாளி சேர்க்கைக்கான இந்த உத்தேச கட்டண விவரத்தை படித்து அறிந்து கொண்டேன். இது உத்தேச மதிப்பீடு மட்டுமே என்றும், சிகிச்சையின் காலம், மருந்துகள், பரிசோதனைகள் மற்றும் சிறப்பு சிகிச்சைகளுக்கு ஏற்ப இறுதிக் கட்டணம் மாறுபடும் என்பதையும் ஒப்புக்கொள்கிறேன்.
      </div>
    ` : ''}

    <div class="signatures-container" style="margin-top: 25px;">
      <div class="signature-box">
        ${sigs.patient ? `<img src="${sigs.patient}" class="sig-preview"/>` : '<div style="height:35px"></div>'}
        <div class="sig-label">Signature of Patient / Attender<br/>(Name: ${signatoryName})</div>
      </div>
      <div class="signature-box">
        <div style="height:35px"></div>
        <div class="sig-label">Admission / Billing Desk Officer<br/>(${billingStaff})<br/>Date: ${ctx.date || new Date().toLocaleDateString('en-GB')}</div>
      </div>
      <div class="signature-box">
        <div style="height:35px"></div>
        <div class="sig-label">Attending Consultant / Medical Officer<br/>(${ctx.consultantName || ctx.doctorName || 'Duty Medical Officer'})</div>
      </div>
    </div>
  `;
}

function generateGeneralOPDConsentBody(ctx: FormPatientContext, custom: any, sigs: any, hosp?: HospitalHeaderConfig): string {
  const activeHospName = hosp?.hospitalName || HOSPITAL_HEADER_CONFIG.hospitalName || 'RITHEESH HOSPITAL';
  return `
    <div class="consent-paragraph">
      I <span class="fill-line" style="min-width: 220px;">${ctx.patientName || ''}</span> S/o / D/o / W/o, Mr./Ms. <span class="fill-line" style="min-width: 180px;">${ctx.guardianName || ''}</span>,
      patient / attender / relative hereby consent to authorize <strong>${activeHospName}</strong> Physicians and Medical personnel to administer and perform physical examinations, medical investigations, treatments, etc., on the aforementioned out-patient, deemed advisable or necessary.
    </div>
    <div class="consent-paragraph">
      I consent to the use of medical information for Insurance Coverage (if applicable). I also consent to the Hospital contacting the above-mentioned Patient by telephone if needed regarding appointments and follow-up needs.
    </div>
    ${hosp?.hospitalTamilName ? `
    <div class="consent-paragraph tamil" style="border-top: 1px dashed #000; padding-top: 8px;">
      நான் ${hosp.hospitalTamilName}யில் வெளிநோயாளியாக சிகிச்சை பெறவும், தேவைப்படும் பரிசோதனைகள் மற்றும் சிகிச்சைகள் மேற்கொள்ளவும் முழுமனதுடன் சம்மதம் அளிக்கிறேன். மருத்துவ விவரங்களை காப்பீட்டுத் தேவைகளுக்குப் பயன்படுத்தவும், என்னை தொலைபேசி மூலம் தொடர்பு கொள்ளவும் அனுமதிக்கிறேன்.
    </div>
    ` : ''}

    <div class="signatures-container" style="margin-top: 35px;">
      <div class="signature-box">
        ${sigs.patient ? `<img src="${sigs.patient}" class="sig-preview"/>` : '<div style="height:35px"></div>'}
        <div class="sig-label">Signature of Patient / Attender</div>
      </div>
      <div class="signature-box">
        ${sigs.witness ? `<img src="${sigs.witness}" class="sig-preview"/>` : '<div style="height:35px"></div>'}
        <div class="sig-label">Signature of Witness</div>
      </div>
      <div class="signature-box">
        ${sigs.doctor ? `<img src="${sigs.doctor}" class="sig-preview"/>` : '<div style="height:35px"></div>'}
        <div class="sig-label">Signature of OPD Doctor</div>
      </div>
    </div>
  `;
}

function generateHighRiskConsentBody(ctx: FormPatientContext, custom: any, sigs: any, hosp?: HospitalHeaderConfig): string {
  const p = custom || {};
  const activeHospName = hosp?.hospitalName || HOSPITAL_HEADER_CONFIG.hospitalName || 'RITHEESH HOSPITAL';
  const doctorDisplay = p.operatingSurgeon || p.doctorName || ctx.consultantName || 'Attending Physician';
  const patientDisplay = p.signatoryName || ctx.patientName || 'Patient';
  const surrogateDisplay = p.witnessName || ctx.guardianName || 'Representative / Next of Kin';

  return `
    <div class="consent-paragraph">
      I have been explained about the following medical condition and the proposed procedure / surgery by
      Dr. <span class="fill-line" style="min-width: 200px; font-weight: bold;">${doctorDisplay}</span><br/><br/>
      <strong>Primary Disease / Diagnosis:</strong> <span class="fill-line" style="min-width: 75%; font-weight: 600;">${p.primaryDisease || p.diagnosis || ctx.diagnosis || ''}</span><br/>
      <strong>Name of the procedure / Operation:</strong> <span class="fill-line" style="min-width: 70%; font-weight: 600;">${p.procedureName || ctx.procedureName || ''}</span>
    </div>

    <div style="border: 1px solid #000; padding: 8px 12px; margin: 10px 0; background: #fffbfb;">
      <strong>I have been explained about the following critical factors:</strong>
      <div style="margin: 4px 0 6px 12px;">
        1. <strong>Associated risk factors:</strong> <span class="fill-line" style="min-width: 75%;">${p.riskFactors || ''}</span><br/>
        2. <strong>Potential Complications:</strong> <span class="fill-line" style="min-width: 75%;">${p.complications || ''}</span>
      </div>
    </div>

    <div class="consent-paragraph">
      In view of the above, I have been explained the risks of not having the procedure and that the proposed surgery carries a higher risk than normal.<br/>
      I have been informed that I might need intensive care (ICU) treatment after the procedure. Having understood the above, I give my <strong>High Risk Consent</strong>. I absolve ${activeHospName}, its doctors, and the staff in the event of any unforeseen complications.
    </div>

    ${(p.notes || p.orders) ? `
      <div style="border: 1px solid #000; padding: 6px 10px; margin: 8px 0; background: #fafafa; font-size: 10px;">
        ${p.notes ? `<div><strong>Clinical Assessment / High-Risk Notes:</strong> <span style="white-space: pre-wrap;">${p.notes}</span></div>` : ''}
        ${p.orders ? `<div style="margin-top: 4px;"><strong>Critical Care & Escalation Orders:</strong> <span style="white-space: pre-wrap;">${p.orders}</span></div>` : ''}
      </div>
    ` : ''}

    <div style="border-top: 1px dotted #000; padding-top: 6px; margin-top: 8px; font-size: 11px;">
      <em>Surrogate Consent (if patient unable):</em> The patient is unable to consent because <span class="fill-line" style="min-width: 250px;">${p.surrogateReason || ''}</span>
      and I, <span class="fill-line" style="min-width: 200px; font-weight: bold;">${surrogateDisplay}</span> (${ctx.relationship || 'Next of Kin'}), therefore, consent for the patient.
    </div>

    <div class="signatures-container" style="margin-top: 25px;">
      <div class="signature-box">
        ${sigs.patient ? `<img src="${sigs.patient}" class="sig-preview"/>` : '<div style="height:35px"></div>'}
        <div class="sig-label">Signature of Patient<br/><strong>${patientDisplay}</strong></div>
      </div>
      <div class="signature-box">
        ${sigs.witness ? `<img src="${sigs.witness}" class="sig-preview"/>` : '<div style="height:35px"></div>'}
        <div class="sig-label">Representative / Surrogate Signature<br/><strong>${surrogateDisplay}</strong></div>
      </div>
      <div class="signature-box">
        ${sigs.doctor ? `<img src="${sigs.doctor}" class="sig-preview"/>` : '<div style="height:35px"></div>'}
        <div class="sig-label">Doctor Signature<br/><strong>Dr. ${doctorDisplay}</strong></div>
      </div>
    </div>
  `;
}

function generateSurgeryConsentBody(ctx: FormPatientContext, custom: any, lang: string, sigs: any): string {
  const isTa = lang === 'TA' || lang === 'BILINGUAL';
  const p = custom || {};
  const surgeonDisplay = p.operatingSurgeon || ctx.consultantName || 'Operating Surgeon';
  const patientDisplay = p.signatoryName || ctx.patientName || 'Patient';
  const witnessDisplay = p.witnessName || ctx.guardianName || 'Staff Nurse';
  const witnessRel = p.witnessRelation ? ` (${p.witnessRelation})` : '';

  return `
    <div style="font-size: 11px; margin-bottom: 8px;">
      1. I hereby give consent to the following operation(s), procedure(s):<br/>
      <div class="fill-full" style="font-weight: 700; padding: 4px 6px; background: #fafafa; border: 1px solid #cbd5e1; border-radius: 3px; font-size: 11.5px; margin-top: 3px;">
        ${p.procedureName || ctx.procedureName || ''}
      </div>
    </div>

    <div class="consent-paragraph">
      2. I have been advised of the benefits, costs, and reason for the procedure(s) as indicated by clinical observation and diagnostics. I acknowledge that no guarantees have been or can be made regarding the likelihood of success or outcomes.<br/>
      3. I have been advised that major risks involved include: <span class="fill-line" style="min-width: 60%; font-weight: bold;">${p.surgicalRisks || ''}</span>.<br/>
      4. I have been advised about existing alternative treatment modalities and the risks of not having the procedure.<br/>
      5. I authorize Dr. <span class="fill-line" style="min-width: 180px; font-weight: bold;">${surgeonDisplay}</span> and surgical assistants selected by them to perform the operation.<br/>
      6. In unforeseen emergencies during surgery, I authorize my surgeon to render such other care or additional surgical procedures as reasonably believed necessary.<br/>
      7. I give consent to the administration of blood and blood product transfusion during this procedure and immediate post-operative period if indicated.<br/>
      8. For Obstetric and Gynecological surgeries: I understand and consent that if found medically necessary to preserve life, removal of uterus and/or ovaries may be undertaken after informing my caretaker.<br/>
      9. I give consent / do not consent to medical photography or televising for medical education without revealing my identity.
    </div>

    ${(p.notes || p.orders || p.specialInstructions) ? `
      <div style="border: 1px solid #000; padding: 6px 10px; margin: 8px 0; background: #fafafa; font-size: 10px;">
        ${p.notes ? `<div><strong>Pre-Operative Bedside Notes:</strong> <span style="white-space: pre-wrap;">${p.notes}</span></div>` : ''}
        ${p.orders ? `<div style="margin-top: 4px;"><strong>Surgeon Instructions & Orders:</strong> <span style="white-space: pre-wrap;">${p.orders}</span></div>` : ''}
        ${p.specialInstructions ? `<div style="margin-top: 4px;"><strong>Special Instructions:</strong> <span style="white-space: pre-wrap;">${p.specialInstructions}</span></div>` : ''}
      </div>
    ` : ''}

    ${isTa ? `
      <div class="consent-paragraph tamil" style="border-top: 1px dashed #000; padding-top: 6px;">
        <strong>அறுவை சிகிச்சை அனுமதி ஒப்பந்தம் (தமிழ்):</strong><br/>
        எனக்கு மேற்கொள்ளப்படவுள்ள அறுவை சிகிச்சையின் தன்மை, நன்மைகள் மற்றும் அதனால் ஏற்படக்கூடிய அபாயங்களை மருத்துவர் எனக்குத் தெளிவாக விளக்கியுள்ளார். 
        அறுவை சிகிச்சையின் போது இரத்தப் பொருட்கள் செலுத்தவும், அவசர காலங்களில் தேவையான கூடுதல் சிகிச்சைகளை மேற்கொள்ளவும் முழுமனதுடன் சம்மதிக்கிறேன்.
      </div>
    ` : ''}

    <div class="signatures-container" style="margin-top: 25px;">
      <div class="signature-box">
        ${sigs.patient ? `<img src="${sigs.patient}" class="sig-preview"/>` : '<div style="height:35px"></div>'}
        <div class="sig-label">Signature of Patient<br/><strong>${patientDisplay}</strong></div>
      </div>
      <div class="signature-box">
        ${sigs.witness ? `<img src="${sigs.witness}" class="sig-preview"/>` : '<div style="height:35px"></div>'}
        <div class="sig-label">Signature of Witness<br/><strong>${witnessDisplay}${witnessRel}</strong></div>
      </div>
      <div class="signature-box">
        ${sigs.doctor ? `<img src="${sigs.doctor}" class="sig-preview"/>` : '<div style="height:35px"></div>'}
        <div class="sig-label">Signature of Operating Surgeon<br/><strong>Dr. ${surgeonDisplay}</strong></div>
      </div>
    </div>
  `;
}

function generateAnaesthesiaConsentBody(ctx: FormPatientContext, custom: any, lang: string, sigs: any): string {
  const isTa = lang === 'TA' || lang === 'BILINGUAL';
  const p = custom || {};
  const docDisplay = p.anaesthetistName || p.doctorName || ctx.consultantName || 'Duty Anaesthesiologist';
  const patientDisplay = p.signatoryName || ctx.patientName || 'Patient';
  const witnessDisplay = p.witnessName || ctx.guardianName || 'Staff Nurse';
  const witnessRel = p.witnessRelation ? ` (${p.witnessRelation})` : '';

  return `
    <div class="consent-paragraph">
      I acknowledge that my anaesthesiologist, Dr. <span class="fill-line" style="min-width: 180px; font-weight: bold;">${docDisplay}</span>, has explained to me that I will undergo a surgical/diagnostic procedure requiring anaesthesia services. All forms of anaesthesia involve risks including infection, drug allergy, blood pressure changes, dental injury, nerve damage, respiratory failure, or cardiac arrest.
    </div>

    <table class="standard-table">
      <thead>
        <tr>
          <th style="width: 25%;">Anaesthesia Type</th>
          <th style="width: 35%;">Expected Result & Technique</th>
          <th style="width: 40%;">Known Potential Risks</th>
        </tr>
      </thead>
      <tbody>
        <tr>
          <td>
            <label><input type="checkbox" ${p.anaesthesiaType === 'GA' ? 'checked' : ''}/> <strong>General Anaesthesia</strong></label>
          </td>
          <td>Total unconscious state. Drug injected into bloodstream or breathed via windpipe tube.</td>
          <td>Mouth/throat pain, dental injury, awareness under anaesthesia, aspiration, pneumonia.</td>
        </tr>
        <tr>
          <td>
            <label><input type="checkbox" ${p.anaesthesiaType === 'SPINAL' ? 'checked' : ''}/> <strong>Spinal / Epidural</strong></label>
          </td>
          <td>Temporary numbness to lower body. Medication injected into spinal canal space.</td>
          <td>Headache, backache, hypotension, nerve injury, infection, persistent weakness.</td>
        </tr>
        <tr>
          <td>
            <label><input type="checkbox" ${p.anaesthesiaType === 'NERVE_BLOCK' ? 'checked' : ''}/> <strong>Nerve Block / Regional</strong></label>
          </td>
          <td>Loss of feeling in a specific arm/leg. Drug injected near target peripheral nerves.</td>
          <td>Infection, prolonged numbness, weakness, systemic local anesthetic toxicity.</td>
        </tr>
        <tr>
          <td>
            <label><input type="checkbox" ${p.anaesthesiaType === 'MAC' ? 'checked' : ''}/> <strong>Monitored Anaesthesia (MAC)</strong></label>
          </td>
          <td>Reduced anxiety, sedation, pain relief while breathing spontaneously.</td>
          <td>Airway hypoventilation, nausea, sudden agitation, drug hypersensitivity.</td>
        </tr>
      </tbody>
    </table>

    ${(p.notes || p.orders || p.airwayRisk) ? `
      <div style="border: 1px solid #000; padding: 6px 10px; margin: 8px 0; background: #fafafa; font-size: 10px;">
        ${p.airwayRisk ? `<div><strong>Airway Assessment & Risk Factors:</strong> <span style="white-space: pre-wrap;">${p.airwayRisk}</span></div>` : ''}
        ${p.notes ? `<div><strong>Pre-Anaesthesia Clinical Evaluation:</strong> <span style="white-space: pre-wrap;">${p.notes}</span></div>` : ''}
        ${p.orders ? `<div style="margin-top: 4px;"><strong>Pre-Medication & Fasting Directives:</strong> <span style="white-space: pre-wrap;">${p.orders}</span></div>` : ''}
      </div>
    ` : ''}

    ${isTa ? `
      <div class="consent-paragraph tamil" style="margin-top: 6px;">
        <strong>மயக்க மருந்து கொடுப்பதற்கான இசைவு:</strong><br/>
        எனக்கு அளிக்கப்படும் மயக்க மருந்தின் வகைகள் (முழு மயக்கம், முதுகுத்தண்டு மயக்கம், நரம்பு மரத்துப்போதல்) பற்றியும், அதனால் ஏற்படக்கூடிய அபாயங்கள் பற்றியும் 
        மயக்கவியல் மருத்துவர் விளக்கியுள்ளார். எனது உடல்நிலையைக் கருத்தில் கொண்டு தகுந்த மயக்க முறையைத் தேர்ந்தெடுக்க நான் சம்மதம் அளிக்கிறேன்.
      </div>
    ` : ''}

    <div class="signatures-container" style="margin-top: 25px;">
      <div class="signature-box">
        ${sigs.patient ? `<img src="${sigs.patient}" class="sig-preview"/>` : '<div style="height:35px"></div>'}
        <div class="sig-label">Signature of Patient / Guardian<br/><strong>${patientDisplay}</strong></div>
      </div>
      <div class="signature-box">
        ${sigs.witness ? `<img src="${sigs.witness}" class="sig-preview"/>` : '<div style="height:35px"></div>'}
        <div class="sig-label">Signature of Witness<br/><strong>${witnessDisplay}${witnessRel}</strong></div>
      </div>
      <div class="signature-box">
        ${sigs.doctor ? `<img src="${sigs.doctor}" class="sig-preview"/>` : '<div style="height:35px"></div>'}
        <div class="sig-label">Signature of Anaesthesiologist<br/><strong>Dr. ${docDisplay}</strong></div>
      </div>
    </div>
  `;
}

function generateBloodTransfusionConsentBody(ctx: FormPatientContext, custom: any, lang: string, sigs: any): string {
  const isTa = lang === 'TA' || lang === 'BILINGUAL';
  const c = custom || {};
  return `
    <div class="consent-paragraph">
      A blood transfusion has been ordered as a life-saving measure by your physician. Blood can be given "Whole" or as components:
      <strong>Red Cells (PRBC)</strong>, <strong>Platelets</strong>, <strong>Fresh Frozen Plasma (FFP)</strong>, or <strong>Cryoprecipitate</strong>.<br/><br/>
      1. I agree to the administration of blood and/or blood components in the interest of proper medical care.<br/>
      2. I have been informed of transfusion options, including allogenic banked blood and voluntary donor replacement.<br/>
      3. I understand that despite strict national testing protocols, rare risks exist including febrile reactions, hives, hemolytic reactions, viral transmission (HIV, Hepatitis B/C), and fluid overload.<br/>
      4. Expected benefits include stabilizing circulation, organ oxygenation, and correcting coagulation deficiencies.
    </div>

    ${(c.bt_bagNo || c.bt_bloodGroup) ? `
      <div style="margin: 12px 0; border: 1px solid #000; padding: 8px; font-size: 10px;">
        <div style="font-weight: 800; text-transform: uppercase; border-bottom: 1px solid #000; padding-bottom: 3px; margin-bottom: 6px;">
          TRANSFUSION UNIT & CROSSMATCH VERIFICATION
        </div>
        <table class="standard-table" style="margin-bottom: 6px;">
          <tr>
            <td style="width: 25%;"><strong>Unit / Bag No:</strong></td>
            <td style="width: 25%; font-weight: bold; font-family: monospace;">${c.bt_bagNo || 'NOT SPECIFIED'}</td>
            <td style="width: 25%;"><strong>Blood Group:</strong></td>
            <td style="width: 25%; font-weight: bold;">${c.bt_bloodGroup || ctx.uhid || ''}</td>
          </tr>
          <tr>
            <td><strong>Component:</strong></td>
            <td>${c.bt_component || 'PRBC'}</td>
            <td><strong>Compatibility:</strong></td>
            <td>${c.bt_crossmatch || 'Compatible'}</td>
          </tr>
        </table>
        <table class="standard-table">
          <thead>
            <tr>
              <th>TRANSFUSION STAGE</th>
              <th>RECORDED VITALS & PATIENT STATUS</th>
              <th>REACTIONS NOTED</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td><strong>Pre-Transfusion</strong></td>
              <td>${c.bt_vitals_pre || ''}</td>
              <td rowspan="3" style="text-align: center; vertical-align: middle; font-weight: bold; color: #047857;">
                ${c.bt_noReaction ? 'NIL ADVERSE REACTIONS OBSERVED' : (c.bt_reactionDetails || 'NIL')}
              </td>
            </tr>
            <tr>
              <td><strong>15-Minute Check</strong></td>
              <td>${c.bt_vitals_15min || ''}</td>
            </tr>
            <tr>
              <td><strong>Post-Transfusion</strong></td>
              <td>${c.bt_vitals_post || ''}</td>
            </tr>
          </tbody>
        </table>
      </div>
    ` : ''}

    ${isTa ? `
      <div class="consent-paragraph tamil" style="border-top: 1px dashed #000; padding-top: 6px;">
        <strong>இரத்த சுத்திகரிப்பு & இரத்தம் செலுத்துதல் ஒப்புதல்:</strong><br/>
        எனது உயிரைக் காப்பாற்ற இரத்தம் அல்லது இரத்தப் பொருட்கள் (PRBC, பிளாஸ்மா, தட்டணுக்கள்) ஏற்றுவது அவசியம் என மருத்துவர் கூறியதை ஏற்றுக்கொண்டு, 
        அதனால் ஏற்படும் அரிதான பக்கவிளைவுகளைப் புரிந்துகொண்டு முழு சம்மதம் அளிக்கிறேன்.
      </div>
    ` : ''}

    <div class="signatures-container" style="margin-top: 35px;">
      <div class="signature-box">
        ${sigs.patient ? `<img src="${sigs.patient}" class="sig-preview"/>` : '<div style="height:35px"></div>'}
        <div class="sig-label">Signature of Patient / Attender</div>
      </div>
      <div class="signature-box">
        ${sigs.witness ? `<img src="${sigs.witness}" class="sig-preview"/>` : '<div style="height:35px"></div>'}
        <div class="sig-label">Signature of Witness</div>
      </div>
      <div class="signature-box">
        ${sigs.doctor ? `<img src="${sigs.doctor}" class="sig-preview"/>` : '<div style="height:35px"></div>'}
        <div class="sig-label">Signature of Prescribing Doctor</div>
      </div>
    </div>
  `;
}

function generateAccidentRegisterBody(ctx: FormPatientContext, custom: any, sigs: any): string {
  const p = custom || {};
  return `
    <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 8px; font-size: 11px; margin-bottom: 8px;">
      <div><strong>AR No. :</strong> <span class="fill-line font-mono" style="min-width: 150px;">${p.arNumber || `AR/${new Date().getFullYear()}/001`}</span></div>
      <div><strong>IP No. :</strong> <span class="fill-line font-mono" style="min-width: 150px;">${ctx.ipNo || '______'}</span></div>
      <div><strong>Arrival Date & Time :</strong> <span class="fill-line" style="min-width: 150px;">${p.arrivalDateTime || ctx.date || ''}</span></div>
      <div><strong>Father / Husband Name :</strong> <span class="fill-line" style="min-width: 150px;">${ctx.guardianName || p.guardianName || ''}</span></div>
      <div style="grid-column: span 2;"><strong>Address :</strong> <span class="fill-line" style="min-width: 80%;">${ctx.address || p.address || ''}</span></div>
      <div><strong>Identification Marks :</strong> 1. <span class="fill-line" style="min-width: 140px;">${p.mark1 || '____________________'}</span></div>
      <div>2. <span class="fill-line" style="min-width: 180px;">${p.mark2 || '____________________'}</span></div>
    </div>

    <table class="standard-table">
      <tr>
        <td style="width: 25%;"><strong>Mode of Arrival</strong></td>
        <td>${p.modeOfArrival || ''}</td>
        <td style="width: 20%;"><strong>Brought By</strong></td>
        <td>${p.broughtBy || ctx.guardianName || 'Attender / Relative'} ${p.relationship ? `(${p.relationship})` : ''}</td>
      </tr>
      <tr>
        <td><strong>Police Informed</strong></td>
        <td>${p.isPoliceInformed ? 'YES' : 'NO'} ${p.policeStation ? `- ${p.policeStation}` : ''}</td>
        <td><strong>Date / Time Informed</strong></td>
        <td>${p.policeIntimationDate || ctx.date || ''}</td>
      </tr>
      <tr>
        <td><strong>Type of Emergency</strong></td>
        <td colspan="3">
          <strong>${p.emergencyType || ''}</strong>
          ${p.siteOfAccident || p.landmark ? ` | Site: ${p.siteOfAccident || ''}${p.landmark ? ` (${p.landmark})` : ''}` : ''}
        </td>
      </tr>
      <tr>
        <td><strong>Mechanism of Injury</strong></td>
        <td colspan="3">${p.mechanismOfInjury || p.notes || ''}</td>
      </tr>
      <tr>
        <td><strong>Injuries Sustained</strong></td>
        <td colspan="3">
          ${p.injuries ? `<div style="white-space: pre-wrap;">${p.injuries}</div>` : (p.injuriesSustained && Array.isArray(p.injuriesSustained) ? p.injuriesSustained.join('<br/>') : '')}
        </td>
      </tr>
      <tr>
        <td><strong>Nature of Injury</strong></td>
        <td><strong>${p.injuryNature || ''}</strong></td>
        <td><strong>Outcome</strong></td>
        <td>${p.outcome || (ctx.wardRoom ? `ADMITTED TO ${ctx.wardRoom.toUpperCase()}` : 'ADMISSION & STABILIZATION')}</td>
      </tr>
    </table>

    <div style="font-size: 10px; font-weight: 700; color: #b91c1c; margin: 6px 0;">
      * Note: Statutory Medico-Legal Emergency Register maintained under legal provisions.
    </div>

    <div class="signatures-container" style="margin-top: 30px;">
      <div class="signature-box">
        ${sigs.patient ? `<img src="${sigs.patient}" class="sig-preview"/>` : '<div style="height:35px"></div>'}
        <div class="sig-label">Patient / Attender Signature</div>
      </div>
      <div class="signature-box">
        <div style="height:35px"></div>
        <div class="sig-label">Casualty Medical Officer (CMO)<br/>${p.doctorRegNo ? `Reg No: ${p.doctorRegNo}` : (ctx.consultantName || 'Attending Physician')}</div>
      </div>
      <div class="signature-box">
        <div style="height:35px"></div>
        <div class="sig-label">Police Dispatch & Foil Stamp</div>
      </div>
    </div>
  `;
}

function generatePoliceIntimationBody(ctx: FormPatientContext, custom: any, sigs: any): string {
  const p = custom || {};
  const isGrievous = p.injuryNature === 'GRIEVOUS' || !p.injuryNature;
  const isSimple = p.injuryNature === 'SIMPLE';
  const isReserved = p.injuryNature === 'RESERVED';

  return `
    <div style="border: 1px solid #000; padding: 6px 10px; margin-bottom: 8px; display: flex; justify-content: space-between;">
      <div><strong>A.R. No. :</strong> <span class="font-mono">${p.arNumber || `AR/${new Date().getFullYear()}/001`}</span></div>
      <div><strong>Intimated Foil No. :</strong> <span class="font-mono">${p.foilNumber || `FOIL-${new Date().getFullYear()}-01`}</span></div>
      <div><strong>Date :</strong> ${ctx.date || ''}</div>
    </div>

    <table class="standard-table">
      <tr>
        <td style="width: 50%;"><strong>Patient Name:</strong> ${ctx.patientName || ''}</td>
        <td style="width: 50%;"><strong>Age / Sex:</strong> ${ctx.age || ''} Y / ${ctx.gender || ''}</td>
      </tr>
      <tr>
        <td><strong>Father / Husband:</strong> ${ctx.guardianName || p.guardianName || ''}</td>
        <td><strong>Occupation:</strong> ${p.occupation || 'Self-employed / Employed'}</td>
      </tr>
      <tr>
        <td colspan="2"><strong>Address:</strong> ${ctx.address || p.address || ''}</td>
      </tr>
      <tr>
        <td><strong>Occurred At:</strong> ${p.siteOfAccident || ''} (Time: ${p.incidentTime || ''})</td>
        <td><strong>Brought In At:</strong> ${p.arrivalDateTime || ctx.date || ''}</td>
      </tr>
      <tr>
        <td colspan="2"><strong>Alleged Cause:</strong> ${p.mechanismOfInjury || p.allegedCause || ''}</td>
      </tr>
      <tr>
        <td><strong>Nature of Injury:</strong> ${isGrievous ? '[X]' : '[ ]'} Grievous &nbsp;&nbsp; ${isSimple ? '[X]' : '[ ]'} Simple &nbsp;&nbsp; ${isReserved ? '[X]' : '[ ]'} Reserved</td>
        <td><strong>Dying Declaration Needed:</strong> ${p.isDyingDeclaration ? 'YES' : 'NO'}</td>
      </tr>
    </table>

    <div style="margin: 10px 0; border: 1px solid #999; padding: 8px; background: #fafafa;">
      <div style="font-weight: 700; font-size: 10px; margin-bottom: 4px; text-transform: uppercase;">Injury Assessment & Bedside Findings</div>
      <div style="font-size: 10.5px; line-height: 1.5;">${p.injuries || p.injuryDetails || p.notes || ''}</div>
    </div>

    <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 10px; margin-top: 25px;">
      <div style="border: 1px solid #000; padding: 6px;">
        <div style="font-weight: 700; text-decoration: underline; margin-bottom: 25px;">Dispatched By (Hospital CMO):</div>
        <div>Doctor Name: ${ctx.consultantName || 'Dr. Duty Medical Officer'}</div>
        <div>Police Station: ${p.policeStation || 'Jurisdictional Police Station'}</div>
        <div>Date & Time: ${ctx.date || ''}</div>
      </div>
      <div style="border: 1px solid #000; padding: 6px;">
        <div style="font-weight: 700; text-decoration: underline; margin-bottom: 25px;">Received By (Police Personnel):</div>
        <div>Officer Name & Rank: ${p.receivingOfficer || '____________________'}</div>
        <div>Station: ${p.policeStation || '____________________'} Date: ________</div>
      </div>
    </div>
  `;
}

function generateWoundCertificateBody(ctx: FormPatientContext, custom: any, sigs: any): string {
  const p = custom || {};
  const isSimple = p.injuryNature === 'SIMPLE';

  return `
    <div class="consent-paragraph">
      Wound or injuries found on the patient calling himself/herself <strong>${ctx.patientName || '_______________'}</strong>,
      aged <span class="fill-line" style="min-width: 40px;">${ctx.age || ''}</span> Years, an inhabitant of <span class="fill-line" style="min-width: 250px;">${ctx.address || ''}</span>,
      accompanied by <span class="fill-line" style="min-width: 200px;">${p.broughtBy || ctx.guardianName || 'Relative'}</span> for report of certain injuries
      said to have been caused on <span class="fill-line" style="min-width: 100px;">${p.incidentDate || ctx.date || ''}</span> at <span class="fill-line" style="min-width: 70px;">${p.incidentTime || ''}</span>
      and alleged to be due to <strong>${p.mechanismOfInjury || ''}</strong>.<br/><br/>
      <strong>Identification & Scar Marks:</strong><br/>
      1. ${p.mark1 || '________________________________________'}<br/>
      2. ${p.mark2 || '________________________________________'}
    </div>

    <div style="font-weight: 800; text-decoration: underline; margin: 10px 0 4px 0;">LIST OF INJURIES:</div>
    <div style="border: 1px solid #000; padding: 8px 12px; min-height: 120px; font-size: 11px; line-height: 1.6; white-space: pre-wrap;">
      ${p.injuries || p.woundDetails || ''}
    </div>

    <div style="margin: 12px 0; font-size: 12px; font-weight: 800;">
      OPINION: &nbsp;&nbsp;&nbsp;&nbsp;
      [${p.injuryNature === 'GRIEVOUS' ? 'X' : ' '}] <strong>GRIEVOUS</strong> &nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp; [${p.injuryNature === 'SIMPLE' ? 'X' : ' '}] <strong>SIMPLE</strong>
    </div>

    <div style="margin-top: 45px; text-align: right; padding-right: 20px;">
      <div style="display: inline-block; text-align: center;">
        <div style="width: 220px; border-top: 1px solid #000; padding-top: 4px; font-weight: 700;">
          Signature of Medical Officer<br/>
          (Name & Official Medico-Legal Seal)<br/>
          Reg. No: ${p.doctorRegNo || 'Medical Council Reg.'}
        </div>
      </div>
    </div>
  `;
}

function generateDAMABody(ctx: FormPatientContext, custom: any, sigs: any, hosp?: HospitalHeaderConfig): string {
  const activeHospName = hosp?.hospitalName || HOSPITAL_HEADER_CONFIG.hospitalName || 'RITHEESH HOSPITAL';
  const p = custom || {};
  const patientDisplay = p.signatoryName || ctx.patientName || 'Patient';
  const witnessDisplay = p.witnessName || ctx.guardianName || 'Attender / Relative';

  return `
    <table class="standard-table">
      <tr>
        <td><strong>Date & Time of Admission:</strong> ${ctx.date || ''}</td>
        <td><strong>Date & Time of Discharge:</strong> ${p.dischargeDateTime || `${new Date().toLocaleDateString('en-GB')} ${new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`}</td>
      </tr>
      <tr>
        <td colspan="2"><strong>Reason for DAMA / LAMA:</strong> <strong>${p.damaReason || ''}</strong></td>
      </tr>
      <tr>
        <td><strong>Chief Complaints:</strong> ${p.chiefComplaints || ctx.diagnosis || ''}</td>
        <td><strong>Diagnosis:</strong> ${p.diagnosis || ctx.diagnosis || ''}</td>
      </tr>
      <tr>
        <td colspan="2"><strong>Lines & Catheters on Removal:</strong> Venflon: ${p.venflonRemoved !== false ? 'Removed' : 'Retained'} | Urinary Catheter: ${p.catheterRemoved !== false ? 'Removed' : 'Retained'} | Ryle's Tube: ${p.rylesTubeRemoved !== false ? 'Removed' : 'Retained'}</td>
      </tr>
    </table>

    <div class="consent-paragraph">
      I am <span class="fill-line" style="min-width: 200px; font-weight: bold;">${patientDisplay}</span> getting my patient
      <strong>${ctx.patientName || ''}</strong> discharged from <strong>${activeHospName}</strong> against Medical Advice
      on this day due to: <em>${p.damaReason || ''}</em>. I understand that the illness of the patient is not yet cured and I undertake the full risk of taking a sick patient out of medical supervision. I reiterate that I am wholly responsible for any deterioration, injury, or untoward outcome, and I will not hold the Consultant or Hospital responsible.
    </div>

    ${(p.notes || p.orders) ? `
      <div style="border: 1px solid #000; padding: 6px 10px; margin: 8px 0; background: #fffbfb; font-size: 10px;">
        ${p.notes ? `<div><strong>Clinical State at Departure:</strong> <span style="white-space: pre-wrap;">${p.notes}</span></div>` : ''}
        ${p.orders ? `<div style="margin-top: 4px;"><strong>Discharge Counseling & Medications Advised:</strong> <span style="white-space: pre-wrap;">${p.orders}</span></div>` : ''}
      </div>
    ` : ''}

    <div class="consent-paragraph tamil" style="border-top: 1px dashed #000; padding-top: 6px;">
      <strong>மருத்துவ ஆலோசனைக்கு எதிரான வெளியேற்றம் (DAMA):</strong><br/>
      மருத்துவரின் தீவிர எச்சரிக்கையையும் மீறி, எனது சொந்த விருப்பத்தின் பேரில் நோயாளியை அழைத்துச் செல்கிறேன். இதனால் உயிருக்கோ அல்லது உடல்நிலைக்கோ 
      ஏற்படும் பாதிப்புகளுக்கு மருத்துவமனையோ அல்லது மருத்துவர்களோ பொறுப்பல்ல என்பதை முழுமையாக ஏற்றுக்கொள்கிறேன்.
    </div>

    <div class="signatures-container" style="margin-top: 25px;">
      <div class="signature-box">
        ${sigs.patient ? `<img src="${sigs.patient}" class="sig-preview"/>` : '<div style="height:35px"></div>'}
        <div class="sig-label">Signature of Patient<br/><strong>${patientDisplay}</strong></div>
      </div>
      <div class="signature-box">
        ${sigs.witness ? `<img src="${sigs.witness}" class="sig-preview"/>` : '<div style="height:35px"></div>'}
        <div class="sig-label">Representative / Guardian<br/><strong>${witnessDisplay}</strong></div>
      </div>
      <div class="signature-box">
        ${sigs.doctor ? `<img src="${sigs.doctor}" class="sig-preview"/>` : '<div style="height:35px"></div>'}
        <div class="sig-label">Attending Doctor<br/><strong>Dr. ${ctx.consultantName || 'Consultant'}</strong></div>
      </div>
    </div>
  `;
}

function generatePreOpChecklistBody(ctx: FormPatientContext, custom: any): string {
  const c = custom || {};
  const criteriaList = [
    'Vital Signs (BP, Temp, Pulse, RR, Blood Sugar)',
    'Bath Given & Hospital Gown worn',
    'Voided Urine / Bladder Empty',
    'Continuous Bladder Drainage (Foleys in situ)',
    'Pre-Op Medication Administered as per orders',
    'Skin Preparation / Shave completed',
    'Nose / Oral cavity preparation',
    'Denture Removed',
    'Contact Lenses / Glasses removed',
    'Prosthesis checked and removed',
    'Nail Polish & Makeup Removed',
    'Jewellery & Valuables handed over to attender',
    'Blood Grouping & Cross Matching verified',
    'Informed Surgical & Anaesthetic Consent signed',
    'Viral Markers (HIV, HBsAg, HCV) screened',
    'Reassurance given to patient & relatives regarding OT procedure'
  ];

  const rows = criteriaList.map((crit, idx) => {
    const num = idx + 1;
    const key = `preOp_${num}`;
    const userVal = c[key] !== undefined ? c[key] : (c.items?.[idx]?.status || '');
    return `
      <tr>
        <td style="text-align: center; height: 22px;">${num}</td>
        <td>${crit}</td>
        <td style="text-align: center; font-weight: bold;">${userVal === 'YES' ? '[X]' : '[ ]'}</td>
        <td style="text-align: center; font-weight: bold;">${userVal === 'NO' ? '[X]' : '[ ]'}</td>
        <td style="text-align: center; font-weight: bold;">${userVal === 'N/A' ? '[X]' : '[ ]'}</td>
      </tr>
    `;
  });

  return `
    <table class="standard-table" style="font-size: 9.5px; width: 100%;">
      <thead>
        <tr style="background: #f1f5f9;">
          <th style="width: 7%;">S.No</th>
          <th style="width: 63%;">Safety Verification Criteria</th>
          <th style="width: 10%; text-align: center;">YES</th>
          <th style="width: 10%; text-align: center;">NO</th>
          <th style="width: 10%; text-align: center;">N/A</th>
        </tr>
      </thead>
      <tbody>
        ${rows.join('')}
      </tbody>
    </table>

    <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 15px; margin-top: 20px; font-size: 10px; border-top: 1px solid #000; padding-top: 10px;">
      <div>
        <strong>Form Completed By (Ward Sister):</strong> ${c.wardNurse || 'Ward Staff Nurse'}<br/>
        Date: ${ctx.date || ''} &nbsp;&nbsp;&nbsp; Status: Handover Completed
      </div>
      <div>
        <strong>Patient Received in OT By (OT Staff):</strong> ${c.otNurse || 'OT Receiving Nurse'}<br/>
        Date: ${ctx.date || ''} &nbsp;&nbsp;&nbsp; Status: Verified & Shifted to OT Table
      </div>
    </div>
  `;
}

function generateWHOSurgicalChecklistBody(ctx: FormPatientContext, custom: any, sigs: any): string {
  const c = custom || {};
  const ck = (val: any) => val ? '<span style="font-weight: 800; font-family: monospace;">[X]</span>' : '<span style="font-family: monospace;">[&nbsp;&nbsp;]</span>';

  return `
    <div style="display: grid; grid-template-columns: 1fr 1fr 1fr; gap: 8px; font-size: 9.5px;">
      <div style="border: 1px solid #000; padding: 8px;">
        <div style="background: #0f172a; color: #fff; padding: 4px; font-weight: 800; text-align: center; margin-bottom: 8px; text-transform: uppercase;">
          SIGN IN (Before Induction)
        </div>
        <div style="font-size: 8.5px; color: #555; margin-bottom: 6px; font-weight: bold;">(With Nurse and Anaesthesiologist)</div>
        <div style="line-height: 1.6;">
          ${ck(c.signIn_idConfirmed)} Patient confirmed identity, site, procedure & consent<br/>
          ${ck(c.signIn_siteMarked)} Site marked / Not applicable<br/>
          ${ck(c.signIn_safetyCheck)} Anaesthesia safety check completed<br/>
          ${ck(c.signIn_pulseOx)} Pulse oximeter on patient and functioning<br/>
          ${ck(c.signIn_allergyAssessed)} Known allergy? Verified<br/>
          ${ck(c.signIn_airwayRisk)} Difficult airway / aspiration risk assessed<br/>
          ${ck(c.signIn_bloodLossRisk)} Risk of >500ml blood loss assessed (access planned)
        </div>
      </div>

      <div style="border: 1px solid #000; padding: 8px;">
        <div style="background: #0f172a; color: #fff; padding: 4px; font-weight: 800; text-align: center; margin-bottom: 8px; text-transform: uppercase;">
          TIME OUT (Before Incision)
        </div>
        <div style="font-size: 8.5px; color: #555; margin-bottom: 6px; font-weight: bold;">(With Entire Surgical Team)</div>
        <div style="line-height: 1.6;">
          ${ck(c.timeOut_teamIntro)} Confirm all team members introduced by name & role<br/>
          ${ck(c.timeOut_confirmIdentity)} Surgeon, Anaesthetist & Nurse confirm patient, site & procedure<br/>
          ${ck(c.timeOut_abxGiven)} Antibiotic prophylaxis given in last 60 mins: YES<br/>
          ${ck(c.timeOut_surgeonReview)} Surgeon: Critical steps, duration & blood loss reviewed<br/>
          ${ck(c.timeOut_anaesthesiaReview)} Anaesthetist: Patient-specific concerns reviewed<br/>
          ${ck(c.timeOut_nursingReview)} Nursing team: Sterility & equipment confirmed<br/>
          ${ck(c.timeOut_imagingDisplayed)} Essential imaging displayed in OT
        </div>
      </div>

      <div style="border: 1px solid #000; padding: 8px;">
        <div style="background: #0f172a; color: #fff; padding: 4px; font-weight: 800; text-align: center; margin-bottom: 8px; text-transform: uppercase;">
          SIGN OUT (Before Leaving OT)
        </div>
        <div style="font-size: 8.5px; color: #555; margin-bottom: 6px; font-weight: bold;">(With Nurse, Anaesthetist & Surgeon)</div>
        <div style="line-height: 1.6;">
          ${ck(c.signOut_procedureRecorded)} Name of procedure verbally recorded<br/>
          ${ck(c.signOut_countsCorrect)} Instrument, sponge & needle count correct<br/>
          ${ck(c.signOut_specimenLabelled)} Specimen labelled with patient name & UHID<br/>
          ${ck(c.signOut_equipmentIssues)} Equipment problems addressed: ${c.signOut_equipmentIssues ? 'YES' : 'NONE'}<br/>
          ${ck(c.signOut_recoveryKeyConcerns)} Surgeon, Anaesthetist & Nurse review recovery concerns<br/>
          ${ck(c.signOut_postOpVitalsOk)} Immediate post-op vitals stable before transfer
        </div>
      </div>
    </div>

    <div class="signatures-container" style="margin-top: 30px;">
      <div class="signature-box">
        <div style="height:28px; display:flex; align-items:center; justify-content:center; font-weight:bold; font-size:11px;">
          ${c.scrubNurseName || 'OT Staff Nurse'}
        </div>
        <div class="sig-label">Scrub Nurse's Signature</div>
      </div>
      <div class="signature-box">
        <div style="height:28px; display:flex; align-items:center; justify-content:center; font-weight:bold; font-size:11px;">
          ${c.anaesthetistName || 'Anaesthesiologist'}
        </div>
        <div class="sig-label">Anaesthetist's Signature</div>
      </div>
      <div class="signature-box">
        <div style="height:28px; display:flex; align-items:center; justify-content:center; font-weight:bold; font-size:11px;">
          ${c.surgeonName || ctx.consultantName || 'Surgeon'}
        </div>
        <div class="sig-label">Surgeon's Signature</div>
      </div>
    </div>
  `;
}

function generateAldreteScoreBody(ctx: FormPatientContext, custom: any, sigs: any): string {
  const c = custom || {};
  const hasAnyAldrete = c.aldrete_activity !== undefined || c.aldrete_resp !== undefined || c.aldrete_circ !== undefined || c.aldrete_conscious !== undefined || c.aldrete_o2 !== undefined;
  const sActivity = parseInt(c.aldrete_activity !== undefined && c.aldrete_activity !== '' ? c.aldrete_activity : '0', 10);
  const sResp = parseInt(c.aldrete_resp !== undefined && c.aldrete_resp !== '' ? c.aldrete_resp : '0', 10);
  const sCirc = parseInt(c.aldrete_circ !== undefined && c.aldrete_circ !== '' ? c.aldrete_circ : '0', 10);
  const sConscious = parseInt(c.aldrete_conscious !== undefined && c.aldrete_conscious !== '' ? c.aldrete_conscious : '0', 10);
  const sO2 = parseInt(c.aldrete_o2 !== undefined && c.aldrete_o2 !== '' ? c.aldrete_o2 : '0', 10);
  const total = hasAnyAldrete ? (sActivity + sResp + sCirc + sConscious + sO2) : 0;
  const isFit = total >= 9;

  return `
    <table class="standard-table" style="font-size: 9.5px; width: 100%;">
      <thead>
        <tr style="background: #f1f5f9;">
          <th style="width: 25%;">Assessment Items</th>
          <th style="width: 60%;">Discharge Criteria From Post-Anaesthesia Care Unit (PACU)</th>
          <th style="width: 15%; text-align: center;">Score</th>
        </tr>
      </thead>
      <tbody>
        <tr>
          <td><strong>1. Activity</strong></td>
          <td>
            ${sActivity === 2 ? '<strong>[X]</strong>' : '[ ]'} Four extremities voluntarily or on command (2)<br/>
            ${sActivity === 1 ? '<strong>[X]</strong>' : '[ ]'} Two extremities (1)<br/>
            ${sActivity === 0 ? '<strong>[X]</strong>' : '[ ]'} Zero extremities / Unable to move (0)
          </td>
          <td style="text-align: center; font-weight: 800; font-size: 11px;">${sActivity}</td>
        </tr>
        <tr>
          <td><strong>2. Respiration</strong></td>
          <td>
            ${sResp === 2 ? '<strong>[X]</strong>' : '[ ]'} Able to breathe deeply and cough freely (2)<br/>
            ${sResp === 1 ? '<strong>[X]</strong>' : '[ ]'} Dyspnea, shallow or limited breathing (1)<br/>
            ${sResp === 0 ? '<strong>[X]</strong>' : '[ ]'} Apneic / requires mechanical assistance (0)
          </td>
          <td style="text-align: center; font-weight: 800; font-size: 11px;">${sResp}</td>
        </tr>
        <tr>
          <td><strong>3. Circulation</strong></td>
          <td>
            ${sCirc === 2 ? '<strong>[X]</strong>' : '[ ]'} Blood pressure within ± 20 mmHg of pre-anesthesia level (2)<br/>
            ${sCirc === 1 ? '<strong>[X]</strong>' : '[ ]'} Blood pressure within ± 20–50 mmHg of pre-anesthesia level (1)<br/>
            ${sCirc === 0 ? '<strong>[X]</strong>' : '[ ]'} Blood pressure differs by > 50 mmHg from baseline (0)
          </td>
          <td style="text-align: center; font-weight: 800; font-size: 11px;">${sCirc}</td>
        </tr>
        <tr>
          <td><strong>4. Consciousness</strong></td>
          <td>
            ${sConscious === 2 ? '<strong>[X]</strong>' : '[ ]'} Fully awake, alert, oriented to time and place (2)<br/>
            ${sConscious === 1 ? '<strong>[X]</strong>' : '[ ]'} Arousable on calling / Somnolent (1)<br/>
            ${sConscious === 0 ? '<strong>[X]</strong>' : '[ ]'} Unresponsive to verbal stimuli (0)
          </td>
          <td style="text-align: center; font-weight: 800; font-size: 11px;">${sConscious}</td>
        </tr>
        <tr>
          <td><strong>5. O2 Saturation</strong></td>
          <td>
            ${sO2 === 2 ? '<strong>[X]</strong>' : '[ ]'} Maintains SpO2 > 95% on Room Air (2)<br/>
            ${sO2 === 1 ? '<strong>[X]</strong>' : '[ ]'} Requires supplemental O2 to maintain SpO2 > 90% (1)<br/>
            ${sO2 === 0 ? '<strong>[X]</strong>' : '[ ]'} SpO2 < 90% even with O2 supplementation (0)
          </td>
          <td style="text-align: center; font-weight: 800; font-size: 11px;">${sO2}</td>
        </tr>
        <tr style="background: #f8fafc;">
          <td colspan="2" style="text-align: right; font-weight: 800; padding: 6px;">
            TOTAL ALDRETE SCORE (Min 8–9 required for Ward Transfer): &nbsp;
            <span style="font-weight: 900; color: ${isFit ? '#166534' : '#b91c1c'};">${isFit ? 'FIT FOR TRANSFER' : 'RETAIN IN PACU'}</span>
          </td>
          <td style="text-align: center; font-weight: 900; font-size: 13px; color: ${isFit ? '#166534' : '#b91c1c'};">
            ${total} / 10
          </td>
        </tr>
      </tbody>
    </table>

    <div class="signatures-container" style="margin-top: 25px;">
      <div class="signature-box">
        <div style="height:25px; display:flex; align-items:center; justify-content:center; font-weight:bold; font-size:10px;">
          ${c.completedBy || 'PACU Staff Nurse'}
        </div>
        <div class="sig-label">PACU Staff Nurse Signature</div>
      </div>
      <div class="signature-box">
        <div style="height:25px; display:flex; align-items:center; justify-content:center; font-weight:bold; font-size:10px;">
          ${c.nursingIncharge || 'Nursing Supervisor'}
        </div>
        <div class="sig-label">Nursing Incharge Signature</div>
      </div>
      <div class="signature-box">
        <div style="height:25px; display:flex; align-items:center; justify-content:center; font-weight:bold; font-size:10px;">
          ${ctx.consultantName || 'Anaesthesiologist'}
        </div>
        <div class="sig-label">Anaesthesiologist Signature & Reg. No</div>
      </div>
    </div>
  `;
}

function generatePACBody(ctx: FormPatientContext, custom: any, sigs: any): string {
  const c = custom || {};
  return `
    <div style="border: 1px solid #000; padding: 8px; font-size: 9.5px; line-height: 1.45;">
      <div style="background: #0f172a; color: #fff; padding: 4px 8px; font-weight: bold; font-size: 10px; margin-bottom: 6px;">
        1. PRE-ANAESTHETIC CLINICAL EVALUATION & AIRWAY ASSESSMENT
      </div>
      <div style="display: grid; grid-template-columns: repeat(3, 1fr); gap: 6px; margin-bottom: 8px; background: #f8fafc; padding: 6px; border: 1px solid #cbd5e1;">
        <div><strong>Mallampati Grade:</strong> ${c.pac_mallampati || ''}</div>
        <div><strong>ASA Physical Status:</strong> ${c.pac_asa || ''}</div>
        <div><strong>Proposed Technique:</strong> ${c.pac_anesthesiaType || ''}</div>
      </div>

      <div style="background: #0f172a; color: #fff; padding: 4px 8px; font-weight: bold; font-size: 10px; margin-bottom: 6px;">
        2. PRE-OPERATIVE FASTING & PREMEDICATION ORDERS
      </div>
      <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 6px; margin-bottom: 8px;">
        <div style="border: 1px solid #cbd5e1; padding: 6px; background: #fafafa;">
          <strong>Pre-Op Fasting (NPO) Protocol:</strong><br/>
          ${c.pac_orders || c.pac_npo || ''}
        </div>
        <div style="border: 1px solid #cbd5e1; padding: 6px; background: #fafafa;">
          <strong>Premedication Orders:</strong><br/>
          ${c.pac_premed || ''}
        </div>
      </div>

      <div style="background: #0f172a; color: #fff; padding: 4px 8px; font-weight: bold; font-size: 10px; margin-bottom: 6px;">
        3. ORGAN SYSTEM REVIEW & ANAESTHESIOLOGIST FITNESS SUMMARY
      </div>
      <div style="border: 1px solid #cbd5e1; padding: 8px; min-height: 80px; margin-bottom: 15px; background: #fafafa; white-space: pre-wrap;">
        ${c.pac_airway || c.pac_notes || ''}
      </div>

      <div class="signatures-container" style="margin-top: 25px;">
        <div class="signature-box">
          <div style="height:25px; display:flex; align-items:center; justify-content:center; font-weight:bold; font-size:10px;">
            ${c.completedBy || 'Duty Anaesthesiologist'}
          </div>
          <div class="sig-label">Resident / Duty Anaesthesiologist</div>
        </div>
        <div class="signature-box">
          <div style="height:25px; display:flex; align-items:center; justify-content:center; font-weight:bold; font-size:10px;">
            ${ctx.consultantName || 'Consultant Anaesthesiologist'}
          </div>
          <div class="sig-label">Consultant Anaesthesiologist & Reg No.</div>
        </div>
      </div>
    </div>
  `;
}

function generateImmunizationScheduleBody(ctx: FormPatientContext, custom: any): string {
  const defaultSchedule = [
    { age: 'Birth', vaccine: 'BCG, OPV 0 Dose, Hep-B 1', due: 'At Birth', given: ctx.date || '', batch: '' },
    { age: '6 Weeks', vaccine: 'DTwP 1, Hib 1, IPV 1, PCV 1, Rota 1, Hep-B 2', due: '+6 Wks', given: '', batch: '' },
    { age: '10 Weeks', vaccine: 'DTwP 2, Hib 2, IPV 2, PCV 2, Rota 2', due: '+10 Wks', given: '', batch: '' },
    { age: '14 Weeks', vaccine: 'DTwP 3, Hib 3, IPV 3, PCV 3, Rota 3', due: '+14 Wks', given: '', batch: '' },
    { age: '6 Months', vaccine: 'OPV 1, Hep-B 3', due: '+6 Mos', given: '', batch: '' },
    { age: '9 Months', vaccine: 'OPV 2, MMR 1', due: '+9 Mos', given: '', batch: '' },
    { age: '12 Months', vaccine: 'Hepatitis A 1, Typhoid Conjugate', due: '+12 Mos', given: '', batch: '' },
    { age: '15 Months', vaccine: 'MMR 2, Varicella 1, PCV Booster', due: '+15 Mos', given: '', batch: '' },
    { age: '18 Months', vaccine: 'DTwP B1 / DTaP B1, Hib B1, IPV B1', due: '+18 Mos', given: '', batch: '' },
    { age: '4 - 6 Years', vaccine: 'DTwP B2 / DTaP B2, OPV 3, MMR 3, Varicella 2', due: '5 Yrs', given: '', batch: '' },
    { age: '10 - 12 Yrs', vaccine: 'Tdap / Td, HPV 1, HPV 2', due: '10 Yrs', given: '', batch: '' }
  ];
  const schedule = (custom?.vaccines && custom.vaccines.length > 0) ? custom.vaccines : defaultSchedule;

  return `
    <div style="font-weight: 700; font-size: 10px; margin-bottom: 6px; text-align: center;">BASED ON INDIAN ACADEMY OF PEDIATRICS (IAP) IMMUNIZATION TIME TABLE</div>
    <table class="standard-table">
      <thead>
        <tr>
          <th style="width: 14%;">Age</th>
          <th style="width: 44%;">Vaccine Name</th>
          <th style="width: 14%;">Due Date</th>
          <th style="width: 14%;">Given On</th>
          <th style="width: 14%;">Batch & Expiry</th>
        </tr>
      </thead>
      <tbody>
        ${schedule.map((s: any) => `
          <tr>
            <td><strong>${s.age}</strong></td>
            <td>${s.vaccine}</td>
            <td>${s.due}</td>
            <td>${formatFormDisplayDate(s.given)}</td>
            <td><small>${s.batch}</small></td>
          </tr>
        `).join('')}
      </tbody>
    </table>
    <div style="margin-top: 30px; text-align: right; padding-right: 20px;">
      <div style="display: inline-block; text-align: center;">
        <div style="width: 200px; border-top: 1px solid #000; padding-top: 4px; font-weight: 700;">
          Paediatrician's Signature & Seal
        </div>
      </div>
    </div>
  `;
}

function generateMRDChecklistBody(ctx: FormPatientContext, custom: any): string {
  const docs = [
    'MRD DEFICIENCY CHECK LIST - IP RECORD', 'DISCHARGE SUMMARY', 'ACCIDENT REGISTER (MLC)',
    'DISCHARGE AGAINST MEDICAL ADVICE (DAMA)', 'ADMISSION CARD - IP', 'GENERAL CONSENT FOR ADMISSION (RH/002)',
    'GENERAL CONSENT FOR OPD TREATMENT', 'INITIAL ASSESSMENT SHEET - IP (RH/006)', 'ER INITIAL ASSESSMENT FORM',
    'PROGRESS NOTES - DOCTOR (RH/007)', 'NURSING INITIAL ASSESSMENT FORM (RH/008)', 'NURSES NOTES (RH/009)',
    'HOURLY VITALS RECORD (RH/010)', 'VITALS CHART (TPR SHEET RH/011)', 'DRUG CHART (RH/012)',
    'INTAKE & OUTPUT CHART (RH/013)', 'DIABETIC BLOOD SUGAR CHART (RH/014)', 'HIGH RISK CONSENT FORM (RH/015)',
    'CONSENT FOR SURGERY PROCEDURE (RH/016)', 'INFORMED CONSENT FOR ANAESTHESIA (RH/017)', 'PRE OPERATIVE CHECKLIST (RH/018)',
    'WHO SURGICAL SAFETY CHECKLIST (RH/019)', 'IMMEDIATE PRE OPERATIVE RE-EVALUATION (RH/020)',
    'PRE-ANAESTHETIC EVALUATION (PAC RH/021)', 'ANAESTHESIA RECORD (RH/022)', 'OPERATION RECORD (RH/023)',
    'RECOVERY ROOM RECORD (RH/024)', 'POST OPERATIVE CHECKLIST (RH/025)', 'ALDRETE SCORE FOR INPATIENTS (RH/026)',
    'DAY CARE RECORD (RH/027)', 'CONSENT FORM FOR TRANSFUSION OF BLOOD (RH/028)', 'NUTRITIONAL ASSESSMENT & PHYSIO (RH/029)',
    'INVESTIGATIONS CHART (RH/030)', 'INTRA OPERATIVE NURSES RECORD (RH/032)', 'ANTENATAL RECORD (RH/033)',
    'INFERTILITY RECORD (RH/034)', 'IMMUNIZATION TIME TABLE (RH/035)', 'MEDICAL CERTIFICATE (RH/036)',
    'FITNESS CERTIFICATE (RH/037)', 'DISCHARGE CLEARANCE SLIP'
  ];

  return `
    <table class="standard-table" style="font-size: 9.5px;">
      <thead>
        <tr>
          <th style="width: 6%;">Sl</th>
          <th style="width: 54%;">Clinical Document Name</th>
          <th style="width: 10%; text-align: center;">Pages</th>
          <th style="width: 15%; text-align: center;">Complete</th>
          <th style="width: 15%; text-align: center;">Incomplete</th>
        </tr>
      </thead>
      <tbody>
        ${docs.slice(0, 26).map((d, idx) => `
          <tr>
            <td style="text-align: center;">${idx + 1}</td>
            <td>${d}</td>
            <td style="text-align: center;">1-2</td>
            <td style="text-align: center;">[X]</td>
            <td style="text-align: center;">[ ]</td>
          </tr>
        `).join('')}
      </tbody>
    </table>

    <div style="border: 1px solid #000; padding: 6px 10px; margin-top: 10px; font-size: 10px;">
      <strong>MRD Audit Result:</strong> Deficiency Completed: <strong>YES</strong> &nbsp;&nbsp;&nbsp;&nbsp; Audited by MRD Staff: _____________________ Date: ${ctx.date || ''}
    </div>
  `;
}

// --- RH/010: HOURLY VITALS RECORD ---
function generateHourlyVitalsRecordBody(ctx: FormPatientContext, custom: any): string {
  const observations: any[] = custom?.observations || [];
  const rows = [];
  const maxRows = Math.max(14, observations.length);

  for (let i = 0; i < maxRows; i++) {
    const obs = observations[i] || {};
    
    // Resolve date and time string with robust fallbacks
    let dateStr = obs.date || '';
    let timeStr = obs.time || '';

    if (obs.observationDate) {
      const d = new Date(obs.observationDate);
      if (!isNaN(d.getTime())) {
        if (!dateStr) dateStr = d.toLocaleDateString('en-GB');
        if (!timeStr) timeStr = d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
      }
    }

    const hasData = Boolean(
      obs.temp || obs.temperature || obs.pulse || obs.bp || obs.bloodPressure ||
      obs.spo2 || obs.spO2 || obs.rr || obs.respiratoryRate || obs.urine || obs.urineOutput ||
      obs.gcs || obs.notes
    );

    if (hasData && !dateStr) {
      dateStr = custom?.date || ctx.date || '';
    }

    const temp = obs.temp || obs.temperature || '';
    const pulse = obs.pulse || '';
    const rr = obs.rr || obs.respiratoryRate || '';
    const bp = obs.bp || obs.bloodPressure || '';
    const rawSpo2 = obs.spo2 !== undefined && obs.spo2 !== '' ? obs.spo2 : obs.spO2;
    const spo2 = rawSpo2 ? `${rawSpo2}%` : '';
    const o2Flow = obs.o2FlowRate || obs.o2 || '';
    const pain = obs.painScore || obs.pain || '';
    const urine = obs.urine || obs.urineOutput || '';
    const iv = obs.ivFluids || obs.iv || '';

    const notesParts: string[] = [];
    if (obs.gcs) notesParts.push(`GCS: ${obs.gcs}/15`);
    if (obs.notes) notesParts.push(obs.notes);
    const notes = notesParts.join(' • ');

    const sign = obs.nurseSign || obs.staffSignature || (hasData ? (custom?.completedBy || '') : '');

    rows.push(`
      <tr>
        <td style="text-align: center; height: 26px;">${dateStr}</td>
        <td style="text-align: center;">${timeStr}</td>
        <td style="text-align: center; font-weight: bold;">${temp}</td>
        <td style="text-align: center; font-weight: bold;">${pulse}</td>
        <td style="text-align: center;">${rr}</td>
        <td style="text-align: center; font-weight: bold;">${bp}</td>
        <td style="text-align: center;">${spo2}</td>
        <td style="text-align: center;">${o2Flow}</td>
        <td style="text-align: center;">${pain}</td>
        <td style="text-align: center;">${iv}</td>
        <td style="padding-left: 4px; font-size: 8.5px;">${notes}</td>
        <td style="text-align: center; font-size: 8.5px;">${sign}</td>
      </tr>
    `);
  }

  return `
    <div style="font-size: 11px; font-weight: bold; margin-bottom: 4px; text-transform: uppercase;">
      HOURLY VITALS & CLINICAL MONITORING SHEET (NABH CRITICAL CARE & WARD STANDARD)
    </div>
    <table class="report-table" style="font-size: 9.5px; width: 100%;">
      <thead>
        <tr style="background: #f1f5f9;">
          <th style="width: 55px;">Date</th>
          <th style="width: 50px;">Time</th>
          <th style="width: 48px;">Temp (°F)</th>
          <th style="width: 45px;">Pulse (/min)</th>
          <th style="width: 42px;">Resp (/min)</th>
          <th style="width: 60px;">BP (mmHg)</th>
          <th style="width: 45px;">SpO2 (%)</th>
          <th style="width: 48px;">O2 (L/min)</th>
          <th style="width: 45px;">Pain (0-10)</th>
          <th style="width: 65px;">IV / Intake</th>
          <th>Clinical Notes / Remarks</th>
          <th style="width: 60px;">Staff Sign</th>
        </tr>
      </thead>
      <tbody>
        ${rows.join('')}
      </tbody>
    </table>
    <div style="display: flex; justify-content: space-between; margin-top: 15px; font-size: 10px; border-top: 1px solid #000; padding-top: 6px;">
      <div><strong>Alert Thresholds:</strong> SBP &lt; 90 or &gt; 160 mmHg | Pulse &lt; 50 or &gt; 110 bpm | RR &lt; 10 or &gt; 24/min | SpO2 &lt; 94%</div>
      <div><strong>Verified By Ward In-Charge / Duty MO:</strong> _______________________</div>
    </div>
  `;
}

// Helper for TPR Chart slots
function generateTprSlotCells(observations: any[], field: string, count: number): string {
  const cells: string[] = [];
  for (let i = 0; i < count; i++) {
    const obs = observations[i];
    let val = '';
    if (obs) {
      if (field === 'temperature') val = obs.temp || obs.temperature || '';
      else if (field === 'pulse') val = obs.pulse || '';
      else if (field === 'respiratoryRate') val = obs.rr || obs.respiratoryRate || '';
      else if (field === 'bloodPressure') val = obs.bp || obs.bloodPressure || '';
      else if (field === 'spO2') val = (obs.spo2 !== undefined && obs.spo2 !== '' ? obs.spo2 : obs.spO2) || '';
      else if (field === 'urineOutput') val = obs.urine || obs.urineOutput || '';
      else if (field === 'staffSignature') val = obs.nurseSign || obs.staffSignature || '';
      else val = obs[field] || '';
    }
    cells.push(`<td style="text-align: center; font-size: 8px;">${val}</td>`);
  }
  return cells.join('');
}

// --- RH/011: TPR VITALS CHART ---
function generateTprVitalsChartBody(ctx: FormPatientContext, custom: any): string {
  let observations: any[] = custom?.observations || [];
  if (observations.length === 0 && (custom.morningTemp || custom.eveningTemp || custom.morningPulse || custom.eveningPulse)) {
    observations = [
      {
        temp: custom.morningTemp || '',
        pulse: custom.morningPulse || '',
        rr: custom.morningRr || '',
        bp: custom.targetBp || '',
        spo2: custom.targetSpo2 || '',
        nurseSign: custom.completedBy || ''
      },
      {
        temp: custom.eveningTemp || '',
        pulse: custom.eveningPulse || '',
        rr: custom.eveningRr || '',
        bp: custom.targetBp || '',
        spo2: custom.targetSpo2 || '',
        nurseSign: custom.completedBy || ''
      }
    ];
  }
  return `
    <div style="font-size: 11px; font-weight: bold; margin-bottom: 6px; text-transform: uppercase;">
      TEMPERATURE - PULSE - RESPIRATION (TPR) GRAPHICAL VITALS CHART
    </div>
    <div style="border: 1px solid #000; padding: 6px; margin-bottom: 6px; font-size: 9.5px; display: grid; grid-template-columns: repeat(4, 1fr); gap: 4px;">
      <div><strong>Day of Admission:</strong> ${custom.admissionDay || ''}</div>
      <div><strong>Target Blood Pressure:</strong> ${custom.targetBp || ''}</div>
      <div><strong>Target SpO2:</strong> ${custom.targetSpo2 || ''}</div>
      <div><strong>Diet Protocol:</strong> ${custom.diet || ''}</div>
    </div>
    <table class="report-table" style="font-size: 9px; width: 100%; border-collapse: collapse;">
      <thead>
        <tr style="background: #f1f5f9;">
          <th rowspan="2" style="width: 90px;">Parameter</th>
          <th colspan="2">Day 1</th>
          <th colspan="2">Day 2</th>
          <th colspan="2">Day 3</th>
          <th colspan="2">Day 4</th>
          <th colspan="2">Day 5</th>
          <th colspan="2">Day 6</th>
          <th colspan="2">Day 7</th>
        </tr>
        <tr style="background: #f8fafc; font-size: 8px;">
          <th>M</th><th>E</th>
          <th>M</th><th>E</th>
          <th>M</th><th>E</th>
          <th>M</th><th>E</th>
          <th>M</th><th>E</th>
          <th>M</th><th>E</th>
          <th>M</th><th>E</th>
        </tr>
      </thead>
      <tbody>
        <tr>
          <td style="font-weight: bold; height: 32px;">Temp (°F)</td>
          ${generateTprSlotCells(observations, 'temperature', 14)}
        </tr>
        <tr>
          <td style="font-weight: bold; height: 32px;">Pulse (/min)</td>
          ${generateTprSlotCells(observations, 'pulse', 14)}
        </tr>
        <tr>
          <td style="font-weight: bold; height: 28px;">Resp (/min)</td>
          ${generateTprSlotCells(observations, 'respiratoryRate', 14)}
        </tr>
        <tr>
          <td style="font-weight: bold; height: 28px;">BP (mmHg)</td>
          ${generateTprSlotCells(observations, 'bloodPressure', 14)}
        </tr>
        <tr>
          <td style="font-weight: bold; height: 26px;">SpO2 (%)</td>
          ${generateTprSlotCells(observations, 'spO2', 14)}
        </tr>
        <tr>
          <td style="font-weight: bold; height: 26px;">Bowel / Stool</td>
          ${Array(14).fill('<td style="text-align: center; font-size: 8px;">+</td>').join('')}
        </tr>
        <tr>
          <td style="font-weight: bold; height: 26px;">Oral/IV Intake (ml)</td>
          ${Array(14).fill('<td style="text-align: center; font-size: 8px;">-</td>').join('')}
        </tr>
        <tr>
          <td style="font-weight: bold; height: 26px;">Urine Output (ml)</td>
          ${generateTprSlotCells(observations, 'urineOutput', 14)}
        </tr>
        <tr>
          <td style="font-weight: bold; height: 28px;">Nurse Sign</td>
          ${generateTprSlotCells(observations, 'staffSignature', 14)}
        </tr>
      </tbody>
    </table>
    <div style="margin-top: 12px; font-size: 9.5px; border: 1px dashed #666; padding: 6px 10px;">
      <strong>Color Coding Convention:</strong> Temperature (Blue Line / Ink) &bull; Pulse Rate (Red Line / Ink) &bull; Respiration (Green Line / Ink)
    </div>
  `;
}

// --- RH/009: NURSES NOTES ---
function generateNursesNotesBody(ctx: FormPatientContext, custom: any, sigs: any): string {
  let notes: any[] = Array.isArray(custom?.notes) ? custom.notes : [];
  if (notes.length === 0 && (custom?.notes || custom?.orders || custom?.nursingCareNotes)) {
    notes = [{
      noteDate: new Date().toISOString(),
      noteTime: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      shift: custom.shift || 'DUTY SHIFT',
      note: custom.nursingCareNotes || custom.notes,
      vitalSigns: custom.vitalsSummary || (custom.pulse ? `PR: ${custom.pulse}, BP: ${custom.bp || ''}, SpO2: ${custom.spo2 || ''}` : ''),
      interventions: custom.interventions || custom.orders || '',
      patientResponse: custom.patientCondition || '',
      recordedBy: custom.completedBy || ''
    }];
  }
  const rows = [];
  const maxRows = Math.max(12, notes.length);

  for (let i = 0; i < maxRows; i++) {
    const item = notes[i] || {};
    const d = item.noteDate ? new Date(item.noteDate) : null;
    const dateStr = d ? d.toLocaleDateString('en-GB') : '';
    const timeStr = item.noteTime || (d ? d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : '');
    const shiftStr = item.shift || (item.recordedBy ? `Shift` : '');
    const sigImg = item.signatureDataUrl 
      ? `<img src="${item.signatureDataUrl}" style="max-height: 22px; max-width: 60px; object-fit: contain;" />` 
      : (item.recordedBy ? `<span style="font-weight: bold; font-size: 9px;">${item.recordedBy}</span>` : '');

    rows.push(`
      <tr>
        <td style="text-align: center; height: 38px; vertical-align: top; padding-top: 5px;">${dateStr}</td>
        <td style="text-align: center; vertical-align: top; padding-top: 5px;">${timeStr}</td>
        <td style="text-align: center; vertical-align: top; padding-top: 5px; font-weight: bold; font-size: 8.5px;">${shiftStr}</td>
        <td style="vertical-align: top; padding: 5px 8px; line-height: 1.35;">
          ${item.note ? `<div>${item.note}</div>` : ''}
          ${item.vitalSigns ? `<div style="font-size: 8.5px; color: #475569; margin-top: 2px;"><strong>Vitals:</strong> ${item.vitalSigns}</div>` : ''}
        </td>
        <td style="vertical-align: top; padding: 5px 8px; line-height: 1.35;">
          ${item.interventions ? `<div>${item.interventions}</div>` : (item.assessment || '')}
        </td>
        <td style="vertical-align: top; padding: 5px 8px; line-height: 1.35;">
          ${item.patientResponse || (item.note ? 'Patient comfortable & monitored.' : '')}
        </td>
        <td style="text-align: center; vertical-align: middle; padding: 3px;">${sigImg}</td>
      </tr>
    `);
  }

  return `
    <div style="font-size: 11px; font-weight: bold; margin-bottom: 4px; text-transform: uppercase;">
      NURSES NOTES (CONTINUOUS 24/7 INPATIENT SHIFT NARRATIVE LOG)
    </div>
    <table class="report-table" style="font-size: 9.5px; width: 100%;">
      <thead>
        <tr style="background: #f1f5f9;">
          <th style="width: 65px;">Date</th>
          <th style="width: 55px;">Time</th>
          <th style="width: 65px;">Shift</th>
          <th style="width: 32%;">Focus / Clinical Observations & Condition</th>
          <th style="width: 28%;">Nursing Interventions / Medication Administered</th>
          <th style="width: 20%;">Patient Response / Handover</th>
          <th style="width: 75px;">Nurse Sign</th>
        </tr>
      </thead>
      <tbody>
        ${rows.join('')}
      </tbody>
    </table>
    <div style="margin-top: 15px; display: flex; justify-content: space-between; font-size: 9.5px; border-top: 1px solid #000; padding-top: 6px;">
      <div><strong>NABH Documentation Rule:</strong> Every entry must include specific time, shift identification, clear interventions and nurse signature.</div>
      <div><strong>Page 1 / Continuous Record</strong></div>
    </div>
  `;
}

// --- RH/008: NURSING INITIAL ASSESSMENT (OFFICIAL NABH 2-PAGE HOSPITAL STANDARD) ---
function generateNursingInitialAssessmentComplete2PageHtml(options: GeneratedPrintOptions): string {
  const { context = {}, customData = {}, hospitalConfig } = options;
  const hosp: HospitalHeaderConfig = hospitalConfig || HOSPITAL_HEADER_CONFIG;

  const patientName = customData.patientName || context.patientName || '';
  const age = customData.age || context.age || '';
  const gender = customData.gender || context.gender || 'M / F';
  const uhid = customData.uhid || context.uhid || '';
  const consultantName = customData.consultantName || context.consultantName || (context.doctor ? `Dr. ${context.doctor.firstName} ${context.doctor.lastName || ''}`.trim() : '') || 'Dr. In-Charge';
  const wardRoom = customData.wardRoom || context.wardRoom || '';
  const date = customData.date || customData.dateAdmitted || context.date || new Date().toLocaleDateString('en-GB');

  const dateAdmitted = customData.dateAdmitted || context.date || '';
  const timeAdmitted = customData.timeAdmitted || context.time || '';
  const arrivalMode = customData.arrivalMode || 'Walking';
  const accompanyingPerson = customData.accompanyingPerson || customData.accompaniedBy || context.guardianName || '';
  const relation = customData.relation || context.relationship || '';
  const pastSurgicalHistory = customData.pastSurgicalHistory || customData.pastSurgeries || 'None';
  const presentComplaints = customData.presentComplaints || customData.complaints || context.chiefComplaint || '';
  const diagnosis = customData.diagnosis || context.diagnosis || '';

  // Vitals
  const temp = customData.temp || '';
  const bp = customData.bp || '';
  const spo2 = customData.spo2 || '';
  const pulse = customData.pulse || '';
  const rr = customData.rr || '';
  const overallPainScore = customData.overallPainScore !== undefined ? String(customData.overallPainScore) : customData.painScore !== undefined ? String(customData.painScore) : '';
  const individualPainScore = customData.individualPainScore !== undefined ? String(customData.individualPainScore) : '';
  const height = customData.height || context.height || '';
  const weight = customData.weight || context.weight || '';
  const sugar = customData.sugar || '';
  const headCircumference = customData.headCircumference || '';
  const vitalsRemarks = customData.vitalsRemarks || '';
  const painSpotsText = Array.isArray(customData.painSpots) && customData.painSpots.length > 0 
    ? customData.painSpots.map((p: any) => `${p.spot} (${p.score}/10)`).join(', ')
    : (customData.selectedPainSpot ? `${customData.selectedPainSpot}${individualPainScore !== '' ? ` (${individualPainScore}/10)` : ''}` : '');
  const symptomPolyuria = !!customData.symptomPolyuria;
  const symptomPolydipsia = !!customData.symptomPolydipsia;
  const symptomWeightLoss = !!customData.symptomWeightLoss;
  const symptomOnDialysis = !!customData.symptomOnDialysis;
  const signBreathlessness = !!customData.signBreathlessness;
  const signAngina = !!customData.signAngina;
  const signLimbWeakness = !!customData.signLimbWeakness;
  const signDecreasedUrinary = !!customData.signDecreasedUrinary;

  // Accessories / Prosthesis
  const dentures = customData.dentures || 'No';
  const hearingAid = customData.hearingAid || 'No';
  const eyeglasses = customData.eyeglasses || 'No';
  const contactLenses = customData.contactLenses || 'No';

  // Drug Allergy & Prior Medications
  const drugAllergy = customData.drugAllergy || customData.allergies || context.allergies || 'No Known Drug Allergies';
  const priorMeds: Array<{ slNo?: number; medication?: string; dosage?: string; frequency?: string }> =
    Array.isArray(customData.priorMedications) ? customData.priorMedications : [];

  // Page 2 Fields
  const adlBathing = customData.adlBathing || 'Independent';
  const adlDressing = customData.adlDressing || 'Independent';
  const adlEating = customData.adlEating || 'Independent';
  const adlStairClimbing = customData.adlStairClimbing || 'Independent';
  const adlToiletUse = customData.adlToiletUse || 'Independent';
  const adlMobilization = customData.adlMobilization || 'Independent';

  const skinIntegrity = customData.skinIntegrity || 'Normal Intact';
  const skinWoundDetails = customData.skinWoundDetails || '';

  const fallRiskAge60 = !!customData.fallRiskAge60;
  const fallRiskPrevFall = !!customData.fallRiskPrevFall;
  const fallRiskImpaired = !!customData.fallRiskImpaired;
  const fallRiskWeakness = !!customData.fallRiskWeakness;
  const fallRiskSensory = !!customData.fallRiskSensory;
  const fallRiskAge16 = !!customData.fallRiskAge16;
  const fallRiskOthers = customData.fallRiskOthers || '';

  const dietaryHistory = customData.dietaryHistory || 'Non-Vegetarian';
  const typeOfFeeding = customData.typeOfFeeding || 'Independent';
  const swallowingProblem = customData.swallowingProblem || 'No';
  const chewingProblem = customData.chewingProblem || 'No';
  const nutritionComments = customData.nutritionComments || 'Normal appetite, soft diet tolerated';
  const dietRecommendations = customData.dietRecommendations || 'Regular hospital diet';

  const needLanguage = customData.needLanguage || 'No';
  const needFallRisk = customData.needFallRisk || 'No (Bed rails raised)';
  const needOxygen = customData.needOxygen || 'No';
  const needADL = customData.needADL || 'Independent';
  const needPsych = customData.needPsych || 'No';
  const needPressureUlcer = customData.needPressureUlcer || 'No';

  const orientationNotes = customData.orientationNotes ||
    'Patient and attendant oriented to ward facilities, nurse call bell, visiting hours, patient rights, and daily doctor rounds routine.';

  const staffName = customData.staffName || customData.completedBy || 'Staff Nurse';
  const staffId = customData.staffId || 'RN-01';
  const completedDate = customData.completedDate || date;
  const completedTime = customData.completedTime || timeAdmitted || '';
  const teamNurse = customData.teamNurse || 'Ward In-Charge Sister';

  // Clinical Risk Assessments (Morse Fall & Braden Bedsore) - Real-time & Stored records
  const riskAssessments: any[] = Array.isArray(customData.clinicalRiskAssessments) && customData.clinicalRiskAssessments.length > 0
    ? [...customData.clinicalRiskAssessments]
    : (Array.isArray(customData.riskAssessments) ? [...customData.riskAssessments] : []);

  // Ensure live Morse Fall is added if assessed or scored
  if ((customData.morseAssessed || customData.morseTotal !== undefined || customData.morseHistory !== undefined) && !riskAssessments.some(r => r.assessmentType === 'MORSE_FALL')) {
    const mTotal = Number(customData.morseTotal ?? ((Number(customData.morseHistory) || 0) + (Number(customData.morseSecondary) || 0) + (Number(customData.morseAid) || 0) + (Number(customData.morseIV) || 0) + (Number(customData.morseGait) || 0) + (Number(customData.morseMental) || 0)));
    const mRisk = customData.morseRiskLevel || (mTotal >= 45 ? 'High Fall Risk' : mTotal >= 25 ? 'Moderate Fall Risk' : 'Low Fall Risk');
    riskAssessments.push({
      assessmentType: 'MORSE_FALL',
      totalScore: mTotal,
      riskLevel: mRisk,
      interventions: Array.isArray(customData.morseInterventions) ? customData.morseInterventions.join('; ') : (customData.morseInterventions || ''),
      assessedBy: customData.morseAssessor || customData.staffName || 'Staff Nurse',
      assessedAt: customData.completedDate || date
    });
  }

  // Ensure live Braden Bedsore is added if assessed or scored
  if ((customData.bradenAssessed || customData.bradenTotal !== undefined || customData.bradenSensory !== undefined) && !riskAssessments.some(r => r.assessmentType === 'BRADEN_BEDSORE')) {
    const bTotal = Number(customData.bradenTotal ?? ((Number(customData.bradenSensory) || 4) + (Number(customData.bradenMoisture) || 4) + (Number(customData.bradenActivity) || 4) + (Number(customData.bradenMobility) || 4) + (Number(customData.bradenNutrition) || 3) + (Number(customData.bradenFriction) || 3)));
    const bRisk = customData.bradenRiskLevel || (bTotal <= 9 ? 'Very High Risk' : bTotal <= 12 ? 'High Risk' : bTotal <= 14 ? 'Moderate Risk' : bTotal <= 18 ? 'Mild Risk' : 'No Risk');
    riskAssessments.push({
      assessmentType: 'BRADEN_BEDSORE',
      totalScore: bTotal,
      riskLevel: bRisk,
      interventions: Array.isArray(customData.bradenInterventions) ? customData.bradenInterventions.join('; ') : (customData.bradenInterventions || ''),
      assessedBy: customData.bradenAssessor || customData.staffName || 'Staff Nurse',
      assessedAt: customData.completedDate || date
    });
  }

  let riskHistoryHtml = '';
  if (riskAssessments.length > 0) {
    riskHistoryHtml = `
      <div style="border: 1px solid #000; padding: 5px 8px; margin-top: 6px; margin-bottom: 6px;">
        <div style="font-weight: bold; font-size: 10.5px; margin-bottom: 4px; text-transform: uppercase; display: flex; justify-content: space-between;">
          <span>Clinical Risk Assessment History (NABH PSQ.3 / COP.4)</span>
          <span style="font-size: 8.5px; font-weight: normal; color: #475569;">Mandatory Bedside Safety Evaluation</span>
        </div>
        <table style="width: 100%; border-collapse: collapse; font-size: 9px; border: 1px solid #000; color: #000;">
          <thead>
            <tr style="border-bottom: 1px solid #000; background: #fff; text-align: left;">
              <th style="border: 1px solid #000; padding: 2.5px 5px; width: 14%;">Date & Time</th>
              <th style="border: 1px solid #000; padding: 2.5px 5px; width: 20%;">Scale</th>
              <th style="border: 1px solid #000; padding: 2.5px 5px; width: 22%;">Score & Risk</th>
              <th style="border: 1px solid #000; padding: 2.5px 5px; width: 32%;">Interventions Enacted</th>
              <th style="border: 1px solid #000; padding: 2.5px 5px; width: 12%;">Assessor</th>
            </tr>
          </thead>
          <tbody>
    `;
    riskAssessments.forEach((r: any) => {
      const scaleName = r.assessmentType === 'MORSE_FALL' ? 'Morse Fall Scale' : 'Braden Bedsore Scale';
      const dateFormatted = r.assessedAt ? (r.assessedAt.includes('T') ? new Date(r.assessedAt).toLocaleDateString('en-GB') : r.assessedAt) : (customData.completedDate || date);
      const interventionsList = (r.interventions || '')
        .split(/[;\n]+/)
        .map((iv: string) => iv.trim())
        .filter(Boolean)
        .map((iv: string) => `✓ ${iv.replace(/^[✓\s-]+/, '').trim()}`)
        .join('<br/>') || 'Standard bedside fall/pressure precautions & monitoring';
      const riskLevelText = r.riskLevel || (r.assessmentType === 'MORSE_FALL'
        ? (r.totalScore >= 45 ? 'High Fall Risk' : r.totalScore >= 25 ? 'Moderate Fall Risk' : 'Low Fall Risk')
        : (r.totalScore <= 9 ? 'Very High Risk' : r.totalScore <= 12 ? 'High Risk' : r.totalScore <= 14 ? 'Moderate Risk' : r.totalScore <= 18 ? 'Mild Risk' : 'No Risk'));

      const isHighRisk = (r.assessmentType === 'MORSE_FALL' && r.totalScore >= 45) || (r.assessmentType === 'BRADEN_BEDSORE' && r.totalScore <= 12);
      const isModRisk = (r.assessmentType === 'MORSE_FALL' && r.totalScore >= 25 && r.totalScore < 45) || (r.assessmentType === 'BRADEN_BEDSORE' && r.totalScore > 12 && r.totalScore <= 14);
      const riskColor = isHighRisk ? '#dc2626' : (isModRisk ? '#d97706' : '#16a34a');

      riskHistoryHtml += `
        <tr style="border-bottom: 1px solid #000;">
          <td style="border: 1px solid #000; padding: 2.5px 5px; vertical-align: top;">${dateFormatted}</td>
          <td style="border: 1px solid #000; padding: 2.5px 5px; vertical-align: top; font-weight: bold;">${scaleName}</td>
          <td style="border: 1px solid #000; padding: 2.5px 5px; vertical-align: top; font-weight: bold;">Score: ${r.totalScore} &mdash; <span style="color: ${riskColor}; font-weight: bold;">${riskLevelText}</span></td>
          <td style="border: 1px solid #000; padding: 2.5px 5px; vertical-align: top; font-size: 8.5px; line-height: 1.25;">${interventionsList}</td>
          <td style="border: 1px solid #000; padding: 2.5px 5px; vertical-align: top;">${r.assessedBy || 'Staff Nurse'}</td>
        </tr>
      `;
    });
    riskHistoryHtml += `</tbody></table></div>`;
  }

  // Helper: Arrival Mode styling
  const renderArrivalMode = (mode: string) => {
    const m = (mode || '').toLowerCase();
    const isWalk = m.includes('walking');
    const isWalker = m.includes('walker');
    const isChair = m.includes('wheel') || m.includes('chair');
    return `
      <span style="${isWalk ? 'font-weight: bold; text-decoration: underline;' : ''}">Walking</span> /
      <span style="${isWalker ? 'font-weight: bold; text-decoration: underline;' : ''}">Walker</span> /
      <span style="${isChair ? 'font-weight: bold; text-decoration: underline;' : ''}">Wheel Chair</span>
    `;
  };

  // Helper: ADL rendering
  const renderADL = (choice: string) => {
    const c = (choice || '').toLowerCase();
    const isInd = c.includes('indep');
    const isAss = c.includes('assist');
    const isDep = c.includes('depend');
    return `
      <span style="${isInd ? 'font-weight: bold; text-decoration: underline;' : ''}">Independent</span> /
      <span style="${isAss ? 'font-weight: bold; text-decoration: underline;' : ''}">Assist</span> /
      <span style="${isDep ? 'font-weight: bold; text-decoration: underline;' : ''}">Dependent</span>
    `;
  };

  // Helper: 10 rows for prior medications table
  const totalMedRows = Math.max(10, priorMeds.length);
  let priorMedRowsHtml = '';
  for (let i = 0; i < totalMedRows; i++) {
    const row = priorMeds[i];
    priorMedRowsHtml += `
      <tr style="height: 24px;">
        <td style="border: 1px solid #000; padding: 3px 6px; text-align: center; font-size: 10px;">${i + 1}</td>
        <td style="border: 1px solid #000; padding: 3px 8px; font-weight: 600; font-size: 10.5px;">${row?.medication || ''}</td>
        <td style="border: 1px solid #000; padding: 3px 6px; text-align: center; font-size: 10.5px;">${row?.dosage || ''}</td>
        <td style="border: 1px solid #000; padding: 3px 6px; text-align: center; font-size: 10.5px;">${row?.frequency || ''}</td>
      </tr>
    `;
  }

  // Header HTML (matching official hospital standard with phones & accreditation)
  const headerHtml = `
    <div style="display: flex; justify-content: space-between; align-items: center; border-bottom: 2px solid #000; padding-bottom: 8px; margin-bottom: 10px;">
      <div style="width: 20%; text-align: left;">
        ${hosp.logoUrl ? `<img src="${hosp.logoUrl}" style="max-height: 48px; object-fit: contain;" />` : `
          <div style="font-weight: 900; font-size: 18px; color: #047857; letter-spacing: 1px;">RH</div>
          <div style="font-size: 9px; font-weight: bold; color: #475569;">HEALTHCARE</div>
        `}
      </div>
      <div style="width: 60%; text-align: center;">
        <div style="font-size: 16px; font-weight: 900; letter-spacing: 0.5px; text-transform: uppercase;">${hosp.hospitalName || 'RITHEESH HOSPITAL'}</div>
        <div style="font-size: 9.5px; color: #1e293b; margin-top: 1px;">${hosp.addressLine1 || 'Main Road, Health City'}${hosp.addressLine2 ? ', ' + hosp.addressLine2 : ''}</div>
        <div style="font-size: 9.5px; font-weight: 600; margin-top: 2px;">
          ☎ ${hosp.phone1 || '04295 224544'}${hosp.phone2 ? ', ' + hosp.phone2 : ', 94421 79699'}
          ${hosp.email ? ` | ✉ ${hosp.email}` : ''}
        </div>
      </div>
      <div style="width: 20%; text-align: right;">
        <div style="display: inline-block; border: 1.5px solid #000; padding: 2px 6px; text-align: center;">
          <div style="font-size: 8px; font-weight: bold; letter-spacing: 0.5px;">PRE-AUTH REG</div>
          <div style="font-size: 11px; font-weight: 900; color: #000;">NABH</div>
          <div style="font-size: 7.5px; font-weight: 700;">ACCREDITED</div>
        </div>
      </div>
    </div>
  `;

  return `
    <!DOCTYPE html>
    <html lang="en">
    <head>
      <meta charset="UTF-8">
      <title>RH/008 - NURSING INITIAL ASSESSMENT FORM</title>
      <style>
        * { box-sizing: border-box; }
        body {
          margin: 0;
          padding: 0;
          background: #f1f5f9;
          font-family: Arial, Helvetica, sans-serif;
          color: #000;
          -webkit-print-color-adjust: exact;
          print-color-adjust: exact;
        }
        .page-sheet {
          background: #fff;
          width: 210mm;
          min-height: 297mm;
          margin: 15px auto;
          padding: 10mm 14mm 8mm 14mm;
          border: 1.5px solid #000;
          box-shadow: 0 4px 12px rgba(0,0,0,0.15);
          position: relative;
          display: flex;
          flex-direction: column;
          justify-content: space-between;
          box-sizing: border-box;
        }
        .dotted-fill {
          border-bottom: 1px dotted #000;
          padding: 0 4px;
          font-weight: 600;
          color: #000;
          display: inline-block;
          vertical-align: bottom;
        }
        .field-row {
          margin-bottom: 5px;
          line-height: 1.5;
          font-size: 11px;
        }
        .sec-heading {
          font-weight: bold;
          font-size: 11.5px;
          margin-top: 10px;
          margin-bottom: 4px;
        }
        .rh-table {
          width: 100%;
          border: 1.5px solid #000;
          border-collapse: collapse;
          font-size: 10.5px;
        }
        .rh-table th, .rh-table td {
          border: 1px solid #000;
          padding: 4px 6px;
        }
        .footer-bar {
          display: flex;
          justify-content: space-between;
          align-items: center;
          border-top: 1px solid #000;
          padding-top: 6px;
          font-weight: bold;
          font-size: 11px;
          margin-top: 10px;
        }
        @media print {
          body {
            background: #fff;
            margin: 0;
          }
          .page-sheet {
            box-shadow: none !important;
            margin: 0 !important;
            border: 1.5px solid #000 !important;
            width: 100% !important;
            min-height: 100vh !important;
            page-break-after: always;
            page-break-inside: avoid;
            padding: 8mm 12mm !important;
          }
          .page-sheet:last-child {
            page-break-after: auto;
          }
        }
      </style>
    </head>
    <body>

      <!-- ========================================================= -->
      <!-- PAGE - 1/2                                                -->
      <!-- ========================================================= -->
      <div class="page-sheet">
        <div>
          ${headerHtml}

          <!-- Patient Demographic Box -->
          <table class="rh-table" style="margin-bottom: 8px;">
            <tr>
              <td style="width: 38%;"><strong>Patient Name :</strong> <span style="font-weight: 600;">${patientName}</span></td>
              <td style="width: 16%;"><strong>Age :</strong> <span style="font-weight: 600;">${age ? age + ' Y' : ''}</span></td>
              <td style="width: 16%;"><strong>Sex :</strong> <span style="font-weight: 600;">${gender}</span></td>
              <td style="width: 30%;"><strong>Hosp. ID:</strong> <span style="font-weight: 600; font-family: monospace;">${uhid}</span></td>
            </tr>
            <tr>
              <td><strong>Consultant Name :</strong> <span style="font-weight: 600;">${consultantName}</span></td>
              <td colspan="2"><strong>Ward & Room No. :</strong> <span style="font-weight: 600;">${wardRoom}</span></td>
              <td><strong>Date :</strong> <span style="font-weight: 600;">${date}</span></td>
            </tr>
          </table>

          <!-- Form Title -->
          <div style="text-align: center; font-weight: bold; font-size: 13.5px; text-decoration: underline; letter-spacing: 0.5px; margin: 8px 0 10px 0;">
            NURSING INITIAL ASSESSMENT FORM
          </div>

          <!-- General Intake Details with authentic dotted underlines -->
          <div class="field-row">
            Date admitted <span class="dotted-fill" style="min-width: 120px;">${dateAdmitted || '&nbsp;'}</span>
            &nbsp;&nbsp;Time Admitted <span class="dotted-fill" style="min-width: 80px;">${timeAdmitted || '&nbsp;'}</span>
            &nbsp;&nbsp;Patient arrival ${renderArrivalMode(arrivalMode)}
          </div>

          <div class="field-row">
            Accompanying Person Name <span class="dotted-fill" style="min-width: 250px;">${accompanyingPerson || '&nbsp;'}</span>
            &nbsp;&nbsp;Relation <span class="dotted-fill" style="min-width: 160px;">${relation || '&nbsp;'}</span>
          </div>

          <div class="field-row">
            Past Surgical History <span class="dotted-fill" style="min-width: 530px;">${pastSurgicalHistory || '&nbsp;'}</span>
          </div>

          <div class="field-row">
            Present complaints with Duration <span class="dotted-fill" style="min-width: 450px;">${presentComplaints || '&nbsp;'}</span>
          </div>

          <div class="field-row">
            Diagnosis <span class="dotted-fill" style="min-width: 580px;">${diagnosis || '&nbsp;'}</span>
          </div>

          <!-- Vital Signs Section -->
          <div class="sec-heading">Assessment of Vital Signs</div>
          <div class="field-row">
            Temp : <span class="dotted-fill" style="min-width: 50px;">${temp ? temp + ' °F' : '&nbsp;'}</span>
            &nbsp;&nbsp;BP: <span class="dotted-fill" style="min-width: 65px;">${bp || '&nbsp;'}</span> mm/Hg
            &nbsp;&nbsp;SpO<sub>2</sub> <span class="dotted-fill" style="min-width: 45px;">${spo2 ? spo2 + ' %' : '&nbsp;'}</span>
            &nbsp;&nbsp;Pulse <span class="dotted-fill" style="min-width: 50px;">${pulse ? pulse + ' /mt' : '&nbsp;'}</span>
            &nbsp;&nbsp;RR: <span class="dotted-fill" style="min-width: 45px;">${rr ? rr + ' /mt' : '&nbsp;'}</span>
            &nbsp;&nbsp;Sugar: <span class="dotted-fill" style="min-width: 60px;">${sugar ? sugar + ' mg/dl' : '&nbsp;'}</span>
          </div>
          <div class="field-row">
            Height : <span class="dotted-fill" style="min-width: 45px;">${height ? height + ' cm' : '&nbsp;'}</span>
            &nbsp;&nbsp;Weight : <span class="dotted-fill" style="min-width: 45px;">${weight ? weight + ' kg' : '&nbsp;'}</span>
            &nbsp;&nbsp;Head Circ : <span class="dotted-fill" style="min-width: 45px;">${headCircumference ? headCircumference + ' cm' : '&nbsp;'}</span>
            &nbsp;&nbsp;Pain Score : <span class="dotted-fill" style="min-width: 45px;">${overallPainScore !== '' ? overallPainScore + ' / 10' : '&nbsp;'}</span>
          </div>
          ${vitalsRemarks ? `
          <div class="field-row" style="font-size: 10px;">
            Remarks : <span class="dotted-fill" style="min-width: 510px;">${vitalsRemarks}</span>
          </div>` : ''}

          <div class="field-row" style="font-size: 10px; margin-top: 3px;">
            <strong>Symptoms :</strong>&nbsp;
            [${symptomPolyuria ? '✓' : '&nbsp;'}] Polyuria&nbsp;&nbsp;
            [${symptomPolydipsia ? '✓' : '&nbsp;'}] Polydipsia&nbsp;&nbsp;
            [${symptomWeightLoss ? '✓' : '&nbsp;'}] Weight Loss&nbsp;&nbsp;
            [${symptomOnDialysis ? '✓' : '&nbsp;'}] On Dialysis
          </div>
          <div class="field-row" style="font-size: 10px;">
            <strong>Signs (SBP≥180 / DBP≥110) :</strong>&nbsp;
            [${signBreathlessness ? '✓' : '&nbsp;'}] Breathlessness&nbsp;&nbsp;
            [${signAngina ? '✓' : '&nbsp;'}] Angina (Chest Pain)&nbsp;&nbsp;
            [${signLimbWeakness ? '✓' : '&nbsp;'}] Limb Deficit / Weakness&nbsp;&nbsp;
            [${signDecreasedUrinary ? '✓' : '&nbsp;'}] Decreased Urine
          </div>

          <!-- Accessories / Prosthesis -->
          <div class="sec-heading" style="margin-top: 10px;">Accessories / Prosthesis</div>
          <div class="field-row">
            Dentures: <span class="dotted-fill" style="min-width: 70px;">${dentures || '&nbsp;'}</span>
            &nbsp;&nbsp;Hearing Aid : <span class="dotted-fill" style="min-width: 70px;">${hearingAid || '&nbsp;'}</span>
            &nbsp;&nbsp;Eyeglasses: <span class="dotted-fill" style="min-width: 70px;">${eyeglasses || '&nbsp;'}</span>
            &nbsp;&nbsp;Contact Lenses: <span class="dotted-fill" style="min-width: 70px;">${contactLenses || '&nbsp;'}</span>
          </div>

          <!-- Drug Allergy & Prior Medications Table -->
          <div class="sec-heading" style="margin-top: 10px;">
            Medication Prior to Admission: Drug Allergy <span class="dotted-fill" style="min-width: 410px; font-weight: 600; color: #b91c1c;">${drugAllergy || '&nbsp;'}</span>
          </div>

          <table class="rh-table" style="margin-top: 6px;">
            <thead>
              <tr style="background: #fafafa;">
                <th style="width: 8%; text-align: center;">Sl.No.</th>
                <th style="width: 54%; text-align: left;">Medication</th>
                <th style="width: 18%; text-align: center;">Dosage</th>
                <th style="width: 20%; text-align: center;">Frequency</th>
              </tr>
            </thead>
            <tbody>
              ${priorMedRowsHtml}
            </tbody>
          </table>
        </div>

        <!-- Page 1 Footer -->
        <div class="footer-bar">
          <div>RH/008</div>
          <div>PAGE - 1/2</div>
        </div>
      </div>

      <!-- ========================================================= -->
      <!-- PAGE - 2/2                                                -->
      <!-- ========================================================= -->
      <div class="page-sheet">
        <div>
          <!-- Activities of Daily Living Box (Enclosed) -->
          <div style="border: 1.5px solid #000; padding: 8px 12px; margin-bottom: 10px;">
            <div style="font-weight: bold; font-size: 11.5px; margin-bottom: 6px;">Assessment of Activities of Daily Living</div>
            <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 5px 20px; font-size: 11px;">
              <div><strong>Bathing :</strong> ${renderADL(adlBathing)}</div>
              <div><strong>Dressing :</strong> ${renderADL(adlDressing)}</div>
              <div><strong>Eating :</strong> ${renderADL(adlEating)}</div>
              <div><strong>Stair Climbing :</strong> ${renderADL(adlStairClimbing)}</div>
              <div><strong>Toilet Use :</strong> ${renderADL(adlToiletUse)}</div>
              <div><strong>Mobilization :</strong> ${renderADL(adlMobilization)}</div>
            </div>
          </div>

          <!-- Skin Integrity / Wound Assessment -->
          <div class="field-row" style="margin-top: 8px;">
            <strong>Skin Integrity / Wound Assessment:</strong>
            <span style="${skinIntegrity.toLowerCase().includes('surg') ? 'font-weight: bold; text-decoration: underline;' : ''}">Surgical</span> /
            <span style="${skinIntegrity.toLowerCase().includes('burn') ? 'font-weight: bold; text-decoration: underline;' : ''}">Burn</span> /
            <span style="${skinIntegrity.toLowerCase().includes('trauma') ? 'font-weight: bold; text-decoration: underline;' : ''}">Trauma Injury</span> /
            <span style="${skinIntegrity.toLowerCase().includes('blister') ? 'font-weight: bold; text-decoration: underline;' : ''}">Blister</span>
            ${skinIntegrity.toLowerCase().includes('normal') || skinIntegrity.toLowerCase().includes('intact') ? ' / <span style="font-weight: bold; text-decoration: underline;">Normal Intact</span>' : ''}
            ${skinWoundDetails ? ` &nbsp;&mdash;&nbsp; <span class="dotted-fill" style="min-width: 250px;">${skinWoundDetails}</span>` : ''}
          </div>

          <!-- Clinical Risk Assessment (NABH Standard) -->
          ${riskHistoryHtml ? riskHistoryHtml : `
          <div class="sec-heading" style="margin-top: 8px;">Fall Risk Assessment :</div>
          <div style="display: grid; grid-template-columns: repeat(4, 1fr); gap: 4px; font-size: 11px; margin-bottom: 4px;">
            <div>${fallRiskAge60 ? '☑' : '☐'} Age above 60</div>
            <div>${fallRiskPrevFall ? '☑' : '☐'} Previous Fall</div>
            <div>${fallRiskImpaired ? '☑' : '☐'} Impaired Judgement</div>
            <div>${fallRiskWeakness ? '☑' : '☐'} Muscular weakness</div>
          </div>
          <div style="display: grid; grid-template-columns: 1fr 1fr 2fr; gap: 4px; font-size: 11px;">
            <div>${fallRiskSensory ? '☑' : '☐'} Sensory Deficit</div>
            <div>${fallRiskAge16 ? '☑' : '☐'} Age below 16</div>
            <div>${fallRiskOthers ? '☑' : '☐'} Others <span class="dotted-fill" style="min-width: 200px;">${fallRiskOthers || '&nbsp;'}</span></div>
          </div>`}

          <!-- Nutrition Assessment -->
          <div class="sec-heading" style="margin-top: 10px;">Nutrition Assessment</div>
          <div class="field-row">
            <strong>Dietary History :</strong>
            <span style="${dietaryHistory.toLowerCase().includes('veg') && !dietaryHistory.toLowerCase().includes('non') ? 'font-weight: bold; text-decoration: underline;' : ''}">Vegetarian</span> /
            <span style="${dietaryHistory.toLowerCase().includes('non') ? 'font-weight: bold; text-decoration: underline;' : ''}">Non-Vegetarian</span>
          </div>
          <div class="field-row">
            <strong>Type of Feeding:</strong>
            <span style="${typeOfFeeding.toLowerCase().includes('indep') ? 'font-weight: bold; text-decoration: underline;' : ''}">Independent</span> /
            <span style="${typeOfFeeding.toLowerCase().includes('partial') ? 'font-weight: bold; text-decoration: underline;' : ''}">Partial Assist</span> /
            <span style="${typeOfFeeding.toLowerCase().includes('total') ? 'font-weight: bold; text-decoration: underline;' : ''}">totally Assist</span>
          </div>
          <div class="field-row">
            <strong>Swallowing Problem :</strong>
            <span style="${swallowingProblem.toLowerCase() === 'yes' ? 'font-weight: bold; text-decoration: underline;' : ''}">Yes</span> /
            <span style="${swallowingProblem.toLowerCase() === 'no' ? 'font-weight: bold; text-decoration: underline;' : ''}">No</span>
            &nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;
            <strong>Chewing Problems :</strong>
            <span style="${chewingProblem.toLowerCase() === 'yes' ? 'font-weight: bold; text-decoration: underline;' : ''}">Yes</span> /
            <span style="${chewingProblem.toLowerCase() === 'no' ? 'font-weight: bold; text-decoration: underline;' : ''}">No.</span>
          </div>
          <div class="field-row">
            Comments : <span class="dotted-fill" style="min-width: 580px;">${nutritionComments || '&nbsp;'}</span>
          </div>
          <div class="field-row">
            Diet Recommendations : <span class="dotted-fill" style="min-width: 520px;">${dietRecommendations || '&nbsp;'}</span>
          </div>

          <!-- Nursing Care Needs : (If Yes specify) -->
          <div class="sec-heading" style="margin-top: 10px;">Nursing Care Needs : (If Yes specify)</div>
          <div class="field-row">
            Is there a language problem? <span class="dotted-fill" style="min-width: 500px;">${needLanguage || '&nbsp;'}</span>
          </div>
          <div class="field-row">
            Is the patient at risk for falls? <span class="dotted-fill" style="min-width: 510px;">${needFallRisk || '&nbsp;'}</span>
          </div>
          <div class="field-row">
            Does patient require oxygen therapy? <span class="dotted-fill" style="min-width: 470px;">${needOxygen || '&nbsp;'}</span>
          </div>
          <div class="field-row">
            Does patient require help for ADL? <span class="dotted-fill" style="min-width: 485px;">${needADL || '&nbsp;'}</span>
          </div>
          <div class="field-row">
            Any psychological problem? <span class="dotted-fill" style="min-width: 510px;">${needPsych || '&nbsp;'}</span>
          </div>
          <div class="field-row">
            Is the patient at risk of pressure ulcers? <span class="dotted-fill" style="min-width: 455px;">${needPressureUlcer || '&nbsp;'}</span>
          </div>

          <!-- Nursing Orientation -->
          <div class="sec-heading" style="margin-top: 10px;">Nursing Orientation</div>
          <div style="font-size: 10px; color: #333; margin-bottom: 3px;">
            Ward/Facilities / Hospital routine / Patient rights & responsibilities / Investigation / Medication
          </div>
          <div class="field-row">
            <span class="dotted-fill" style="min-width: 100%; display: block; min-height: 18px;">${orientationNotes || '&nbsp;'}</span>
          </div>
          <div class="field-row">
            <span class="dotted-fill" style="min-width: 100%; display: block; min-height: 18px;">&nbsp;</span>
          </div>

          <!-- Signatures Section -->
          <div class="field-row" style="margin-top: 14px;">
            Staff Name: <span class="dotted-fill" style="min-width: 230px;">${staffName || '&nbsp;'}</span>
            &nbsp;&nbsp;ID. No. <span class="dotted-fill" style="min-width: 90px;">${staffId || '&nbsp;'}</span>
            &nbsp;&nbsp;Signature <span class="dotted-fill" style="min-width: 160px;">${staffName ? staffName : '&nbsp;'}</span>
          </div>
          <div class="field-row" style="margin-top: 8px;">
            Completed Date <span class="dotted-fill" style="min-width: 110px;">${completedDate || '&nbsp;'}</span>
            &nbsp;&nbsp;Time <span class="dotted-fill" style="min-width: 80px;">${completedTime || '&nbsp;'}</span>
            &nbsp;&nbsp;Team Nurse Signature <span class="dotted-fill" style="min-width: 210px;">${teamNurse || '&nbsp;'}</span>
          </div>
        </div>

        <!-- Page 2 Footer -->
        <div class="footer-bar">
          <div>RH/008</div>
          <div>PAGE - 2/2</div>
        </div>
      </div>

    </body>
    </html>
  `;
}

// Fallback legacy single-block body if ever referenced separately
function generateNursingInitialAssessmentBody(ctx: FormPatientContext, custom: any, sigs: any): string {
  return generateNursingInitialAssessmentComplete2PageHtml({ formCode: 'RH/008', context: ctx, customData: custom, signatures: sigs });
}

// --- RH/007: PROGRESS NOTES - DOCTOR ---
function generateDoctorProgressNotesBody(ctx: FormPatientContext, custom: any, sigs: any): string {
  let doctorNotes: any[] = Array.isArray(custom?.doctorNotes) ? custom.doctorNotes : [];
  if (doctorNotes.length === 0 && custom?.dailyRounds && Object.keys(custom.dailyRounds).length > 0) {
    doctorNotes = Object.entries(custom.dailyRounds).map(([rDate, rData]: [string, any]) => ({
      roundDate: rData.dateStr || rDate,
      roundTime: rData.roundTime || custom.roundTime || '',
      dayNumber: rData.dayNumber || 1,
      roundType: rData.roundType || 'ROUNDS',
      notes: [rData.subjectiveComplaints, rData.objectiveFindings].filter(Boolean).join(' | '),
      assessment: rData.assessment || '',
      plan: rData.treatmentPlan || rData.orders || '',
      doctorName: rData.doctorName || custom.completedBy || ctx.consultantName || 'Consultant'
    }));
  }
  if (doctorNotes.length === 0 && (custom?.notes || custom?.orders || custom?.subjectiveComplaints || custom?.objectiveFindings)) {
    doctorNotes = [{
      roundDate: new Date().toISOString(),
      roundTime: custom?.roundTime || new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      dayNumber: custom.dayNumber || 1,
      roundType: custom.roundType || 'ROUNDS',
      notes: [custom.subjectiveComplaints, custom.objectiveFindings, custom.notes].filter(Boolean).join(' | '),
      assessment: custom.assessment || custom.diagnosis || ctx.diagnosis || '',
      plan: custom.orders || custom.treatmentPlan || '',
      doctorName: custom.completedBy || ctx.consultantName || 'Consultant'
    }];
  }
  const rows = [];
  const maxRows = Math.max(10, doctorNotes.length);

  for (let i = 0; i < maxRows; i++) {
    const item = doctorNotes[i] || {};
    const d = item.roundDate ? new Date(item.roundDate) : null;
    const dateStr = d ? d.toLocaleDateString('en-GB') : '';
    const timeStr = item.roundTime || (d ? d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : '');

    rows.push(`
      <tr>
        <td style="text-align: center; height: 45px; vertical-align: top; padding-top: 6px;">${dateStr}</td>
        <td style="text-align: center; vertical-align: top; padding-top: 6px;">${timeStr}</td>
        <td style="text-align: center; vertical-align: top; padding-top: 6px; font-weight: bold;">${item.dayNumber ? `Day ${item.dayNumber}` : ''}</td>
        <td style="text-align: center; vertical-align: top; padding-top: 6px; font-size: 8.5px;">${item.roundType || ''}</td>
        <td style="vertical-align: top; padding: 6px; line-height: 1.4;">
          ${item.notes ? `<div>${item.notes}</div>` : ''}
          ${item.assessment ? `<div style="font-size: 8.5px; color: #1e293b; margin-top: 3px;"><strong>Assessment:</strong> ${item.assessment}</div>` : ''}
        </td>
        <td style="vertical-align: top; padding: 6px; line-height: 1.4;">
          ${item.plan ? `<div>${item.plan}</div>` : ''}
        </td>
        <td style="text-align: center; vertical-align: middle; padding: 3px; font-weight: bold; font-size: 9px;">
          ${item.doctorName || (item.notes ? (ctx.consultantName || '') : '')}
        </td>
      </tr>
    `);
  }

  return `
    <div style="border: 1px solid #000; padding: 5px 8px; margin-bottom: 6px; background: #f8fafc; font-size: 9px; display: flex; justify-content: space-between; align-items: center;">
      <span><strong>Wong-Baker FACES Pain Rating Scale:</strong> 0 = No Hurt | 2 = Hurts Little | 4 = Hurts Little More | 6 = Hurts Even More | 8 = Hurts Whole Lot | 10 = Hurts Worst</span>
    </div>
    <table class="report-table" style="font-size: 9.5px; width: 100%;">
      <thead>
        <tr style="background: #f1f5f9;">
          <th style="width: 60px;">Date</th>
          <th style="width: 50px;">Time</th>
          <th style="width: 45px;">Day</th>
          <th style="width: 65px;">Round</th>
          <th style="width: 38%;">Clinical Assessment & Daily Progress</th>
          <th style="width: 30%;">Investigations Ordered & Treatment Orders</th>
          <th style="width: 80px;">Doctor Sign</th>
        </tr>
      </thead>
      <tbody>
        ${rows.join('')}
      </tbody>
    </table>
    <div style="margin-top: 15px; font-size: 9.5px; border-top: 1px solid #000; padding-top: 6px; display: flex; justify-content: space-between;">
      <div><strong>NABH Ward Standard:</strong> Daily doctor clinical assessment and treatment plan reconciliation.</div>
      <div><strong>Page 1 / Continuous Medical Record</strong></div>
    </div>
  `;
}

// --- RH/006: INITIAL ASSESSMENT SHEET - IP ---
function generateDoctorInitialAssessmentBody(ctx: FormPatientContext, custom: any, sigs: any): string {
  const ass = custom?.assessment || {};
  const cnsParts: string[] = [];
  if (custom.cns || ass.cns) cnsParts.push(custom.cns || ass.cns);
  const ge = custom.gcsE || ass.gcsE;
  const gv = custom.gcsV || ass.gcsV;
  const gm = custom.gcsM || ass.gcsM;
  if (ge || gv || gm) {
    const tot = (parseInt(ge, 10) || 0) + (parseInt(gv, 10) || 0) + (parseInt(gm, 10) || 0);
    cnsParts.push(`GCS: E${ge || '-' } V${gv || '-'} M${gm || '-'} (${tot}/15)`);
  }
  if (custom.movingAll4Limbs || ass.movingAll4Limbs) {
    cnsParts.push('Moving all 4 limbs');
  }
  if (custom.pupilsR || ass.pupilsR || custom.pupilsL || ass.pupilsL) {
    const r = custom.pupilsR || ass.pupilsR || '';
    const rRtl = (custom.pupilsRRtl || ass.pupilsRRtl) ? ' RTL' : '';
    const l = custom.pupilsL || ass.pupilsL || '';
    const lRtl = (custom.pupilsLRtl || ass.pupilsLRtl) ? ' RTL' : '';
    cnsParts.push(`Pupils: R ${r}mm${rRtl}, L ${l}mm${lRtl}`);
  }
  const cnsDisplay = cnsParts.join(' | ');

  const chiefText = custom.chiefComplaints || ass.chiefComplaints || ctx.chiefComplaint || ctx.complaint || ctx.notes || ctx.diagnosis || 'None / Nil significant complaints';
  const doctorPassedBy = custom.completedBy || custom.doctorName || ctx.consultantName || '';

  const bpVal = custom.bloodPressure || custom.bp || custom.vitals?.bp || ctx.bloodPressure || '-';
  const pulseVal = custom.pulse || custom.pulseRate || custom.vitals?.pulse || ctx.pulse || '-';
  const tempVal = custom.temperature || custom.temp || custom.vitals?.temp || ctx.temperature || '-';
  const spO2Val = custom.spO2 || custom.saturation || custom.vitals?.spO2 || ctx.spO2 || '-';
  const rrVal = custom.respiratoryRate || custom.rr || custom.vitals?.rr || ctx.respiratoryRate || '-';
  const painVal = custom.painScore !== undefined && custom.painScore !== '' ? custom.painScore : (custom.vitals?.pain || '0');

  const cvsVal = custom.cvs || ass.cvs || 'S1, S2 heard, no murmurs';
  const rsVal = custom.rs || ass.rs || 'Bilateral vesicular breath sounds';
  const paVal = custom.pa || custom.abdomen || ass.pa || ass.abdomen || 'Soft, non-tender, no organomegaly';
  const cnsVal = cnsDisplay || custom.cns || ass.cns || 'Conscious, oriented to time, place, and person (GCS 15/15) | Moving all 4 limbs';

  const provDiag = custom.provisionalDiagnosis || ass.provisionalDiagnosis || ctx.diagnosis || 'Clinical evaluation pending';
  const planVal = custom.plan || custom.carePlan || custom.initialCarePlan || ass.plan || '';

  const pastMed = custom.pastMedicalHistory || ass.pastMedicalHistory || (
    [
      (custom.hasDM || ass.hasDM) ? 'Diabetes Mellitus (DM)' : '',
      (custom.hasHTN || ass.hasHTN) ? 'Hypertension (HTN)' : '',
      (custom.hasCAD || ass.hasCAD) ? 'Ischemic Heart Disease (CAD)' : '',
      (custom.hasAsthma || ass.hasAsthma) ? 'Bronchial Asthma' : ''
    ].filter(Boolean).join(', ') || 'None / Nil significant illness'
  );
  const pastSurg = custom.pastSurgicalHistory || custom.pastSurgeries || ass.pastSurgeries || 'None / Nil past surgeries';

  const invList = Array.isArray(custom.investigations) ? custom.investigations : (Array.isArray(custom.diagnostics) ? custom.diagnostics : []);
  const rxList = Array.isArray(custom.prescriptions) ? custom.prescriptions : (Array.isArray(custom.medications) ? custom.medications : []);

  return `
    <div style="border: 1px solid #000; padding: 8px; font-size: 9.5px; line-height: 1.4;">
      <div style="background: #0f172a; color: #fff; padding: 3px 6px; font-weight: bold; font-size: 10px; margin-bottom: 6px; display: flex; justify-content: space-between; align-items: center;">
        <span>1. CHIEF COMPLAINTS & HISTORY OF PRESENT ILLNESS (HPI)</span>
        ${doctorPassedBy ? `<span style="font-size: 8.5px; font-weight: normal; opacity: 0.95;">Order Passed By: ${doctorPassedBy}</span>` : ''}
      </div>
      <div style="border: 1px solid #cbd5e1; padding: 6px; min-height: 40px; margin-bottom: 6px; background: #fafafa; white-space: pre-wrap;">
        ${chiefText}
      </div>

      <div style="background: #0f172a; color: #fff; padding: 3px 6px; font-weight: bold; font-size: 10px; margin-bottom: 6px;">
        2. PAST MEDICAL & SURGICAL HISTORY
      </div>
      <div style="font-size: 9px; margin-bottom: 4px; padding: 4px 6px; background: #fafafa; border: 1px solid #cbd5e1;">
        <strong>Past Medical History:</strong> ${pastMed}
      </div>
      <div style="font-size: 9px; margin-bottom: 6px; padding: 4px 6px; background: #fafafa; border: 1px solid #cbd5e1;">
        <strong>Previous Surgeries / Hospitalizations:</strong> ${pastSurg}
      </div>

      <!-- INITIAL ADMISSION BASELINE VITALS (NABH TRIAGE STANDARD) -->
      <div style="background: #0f172a; color: #fff; padding: 3px 6px; font-weight: bold; font-size: 10px; margin-bottom: 6px; display: flex; justify-content: space-between; align-items: center;">
        <span>INITIAL ADMISSION BASELINE VITALS (NABH TRIAGE STANDARD)</span>
        <span style="font-size: 8.5px; font-weight: normal; opacity: 0.95;">Admission Triage Standard</span>
      </div>
      <div style="display: grid; grid-template-columns: repeat(6, 1fr); gap: 4px; margin-bottom: 6px; background: #f8fafc; padding: 5px; border: 1px solid #cbd5e1; text-align: center;">
        <div>
          <div style="font-size: 8px; color: #64748b; font-weight: bold; text-transform: uppercase;">BP (mmHg)</div>
          <div style="font-size: 10.5px; font-weight: bold; color: #0f172a; margin-top: 1px;">${bpVal}</div>
        </div>
        <div>
          <div style="font-size: 8px; color: #64748b; font-weight: bold; text-transform: uppercase;">Pulse (/min)</div>
          <div style="font-size: 10.5px; font-weight: bold; color: #0f172a; margin-top: 1px;">${pulseVal}</div>
        </div>
        <div>
          <div style="font-size: 8px; color: #64748b; font-weight: bold; text-transform: uppercase;">Temp (°F)</div>
          <div style="font-size: 10.5px; font-weight: bold; color: #0f172a; margin-top: 1px;">${tempVal}</div>
        </div>
        <div>
          <div style="font-size: 8px; color: #64748b; font-weight: bold; text-transform: uppercase;">SpO2 (%)</div>
          <div style="font-size: 10.5px; font-weight: bold; color: #0f172a; margin-top: 1px;">${spO2Val}</div>
        </div>
        <div>
          <div style="font-size: 8px; color: #64748b; font-weight: bold; text-transform: uppercase;">Resp Rate (/min)</div>
          <div style="font-size: 10.5px; font-weight: bold; color: #0f172a; margin-top: 1px;">${rrVal}</div>
        </div>
        <div>
          <div style="font-size: 8px; color: #64748b; font-weight: bold; text-transform: uppercase;">Pain Score (0-10)</div>
          <div style="font-size: 10.5px; font-weight: bold; color: #0f172a; margin-top: 1px;">${painVal}</div>
        </div>
      </div>

      <div style="background: #0f172a; color: #fff; padding: 3px 6px; font-weight: bold; font-size: 10px; margin-bottom: 6px;">
        3. GENERAL & SYSTEMIC PHYSICAL EXAMINATION
      </div>
      <div style="display: grid; grid-template-columns: repeat(5, 1fr); gap: 4px; margin-bottom: 6px; background: #f8fafc; padding: 4px; border: 1px solid #cbd5e1; font-size: 8.5px;">
        <div><strong>Pallor:</strong> ${custom.pallor || ass.pallor ? 'Present' : 'Absent'}</div>
        <div><strong>Icterus:</strong> ${custom.icterus || ass.icterus ? 'Present' : 'Absent'}</div>
        <div><strong>Cyanosis:</strong> ${custom.cyanosis || ass.cyanosis ? 'Present' : 'Absent'}</div>
        <div><strong>Clubbing:</strong> ${custom.clubbing || ass.clubbing ? 'Present' : 'Absent'}</div>
        <div><strong>Edema:</strong> ${custom.edema || ass.edema ? 'Present' : 'Absent'}</div>
      </div>
      <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 6px; margin-bottom: 6px; font-size: 9px;">
        <div><strong>Cardiovascular System (CVS):</strong> ${cvsVal}</div>
        <div><strong>Respiratory System (RS):</strong> ${rsVal}</div>
        <div><strong>Abdomen Exam:</strong> ${paVal}</div>
        <div><strong>Central Nervous System (CNS):</strong> ${cnsVal}</div>
      </div>

      <div style="background: #0f172a; color: #fff; padding: 3px 6px; font-weight: bold; font-size: 10px; margin-bottom: 6px;">
        4. PROVISIONAL DIAGNOSIS & PLAN OF CARE
      </div>
      <div style="border: 1px solid #cbd5e1; padding: 6px; margin-bottom: 8px; background: #fafafa;">
        <div><strong>Provisional Diagnosis:</strong> <span style="font-weight: bold; font-size: 10.5px; color: #0f172a;">${provDiag}</span></div>
        ${planVal ? `<div style="margin-top: 4px; padding-top: 4px; border-top: 1px dashed #cbd5e1;"><strong>Initial Care Plan & Clinical Notes:</strong> <div style="margin-top: 2px; color: #334155; white-space: pre-wrap;">${planVal}</div></div>` : ''}
      </div>

      ${invList && invList.length > 0 ? (() => {
        const totalInvCount = invList.reduce((sum: number, inv: any) => sum + (typeof inv === 'object' ? Number(inv.quantity || 1) : 1), 0);
        return `
      <div style="margin-bottom: 8px;">
        <div style="font-size: 9px; font-weight: bold; text-transform: uppercase; color: #3730a3; margin-bottom: 3px;">
          ★ Ordered Laboratory & Diagnostic Investigations (${totalInvCount}):
        </div>
        <div style="display: flex; flex-wrap: wrap; gap: 4px; padding: 4px; background: #eef2ff; border: 1px solid #c7d2fe; border-radius: 3px;">
          ${invList.map((inv: any) => {
            const name = typeof inv === 'string' ? inv : (inv.testName || inv.name || inv.service?.name || inv.testMaster?.name || 'Diagnostic Test');
            const cat = typeof inv === 'object' ? (inv.category || inv.department || inv.type || '') : '';
            const qty = typeof inv === 'object' ? Number(inv.quantity || 1) : 1;
            const times = typeof inv === 'object' && Array.isArray(inv.orderTimes) ? inv.orderTimes : [];
            const qtyBadge = qty > 1 ? ` <span style="background: #3730a3; color: #fff; padding: 0 4px; border-radius: 2px; font-size: 8px; margin-left: 2px;">${qty}x</span>` : '';
            const timesText = times.length > 0 && qty > 1 ? ` <span style="color: #475569; font-weight: normal; font-size: 7.5px;">(${times.join(' | ')})</span>` : '';
            return `<span style="font-size: 8.5px; font-weight: bold; background: #fff; border: 1px solid #a5b4fc; padding: 2px 5px; border-radius: 2px;">• ${name}${cat ? ` (${cat})` : ''}${qtyBadge}${timesText}</span>`;
          }).join('')}
        </div>
      </div>
      `;
      })() : ''}

      ${rxList && rxList.length > 0 ? (() => {
        const totalRxCount = rxList.reduce((sum: number, rx: any) => sum + Number(rx?.quantity || 1), 0);
        return `
      <div style="margin-bottom: 8px;">
        <div style="font-size: 9px; font-weight: bold; text-transform: uppercase; color: #065f46; margin-bottom: 3px;">
          ★ Prescribed Inpatient Medication Orders (${totalRxCount}):
        </div>
        <table class="report-table" style="font-size: 8.5px; width: 100%;">
          <thead>
            <tr style="background: #ecfdf5; font-weight: bold;">
              <th style="width: 25px;">#</th>
              <th>Medication Name</th>
              <th style="width: 60px;">Dose</th>
              <th style="width: 50px;">Route</th>
              <th style="width: 140px; color: #047857;">Time Interval</th>
              <th style="width: 60px;">Duration</th>
              <th>Special Instructions</th>
            </tr>
          </thead>
          <tbody>
            ${rxList.map((rx: any, idx: number) => {
              const qty = Number(rx?.quantity || 1);
              const qtyBadge = qty > 1 ? ` <span style="background: #065f46; color: #fff; padding: 0 4px; border-radius: 2px; font-size: 7.5px; margin-left: 3px;">${qty}x</span>` : '';
              const histList = Array.isArray(rx?.orderHistory) && rx.orderHistory.length > 0 ? rx.orderHistory : [];
              const histHtml = qty > 1 && histList.length > 0
                ? `<div style="font-size: 7.5px; color: #475569; font-weight: normal; margin-top: 2px;">${histList.map((h: any, hi: number) => `#${hi + 1}: ${h.time || '-'} (${h.freq || '-'})`).join(' | ')}</div>`
                : '';
              return `
              <tr>
                <td style="text-align: center; height: 20px;">${idx + 1}</td>
                <td style="font-weight: bold; text-align: left; padding-left: 4px;">${rx.name || rx.medicineName}${qtyBadge}${histHtml}</td>
                <td style="text-align: center;">${rx.dose || rx.dosage || '-'}</td>
                <td style="text-align: center;">${rx.route || 'Oral'}</td>
                <td style="text-align: center; font-weight: bold; color: #065f46;">${rx.interval || rx.frequency || '-'}</td>
                <td style="text-align: center;">${rx.duration || '3 Days'}</td>
                <td style="padding-left: 4px; font-size: 8px;">${rx.instructions || '-'}</td>
              </tr>
              `;
            }).join('')}
          </tbody>
        </table>
      </div>
      `;
      })() : ''}

      <div class="signatures-container" style="margin-top: 15px;">
        <div class="signature-box">
          <div style="height: 35px; display: flex; align-items: center; justify-content: center;">
            <span style="font-weight: bold; font-size: 10px; color: #64748b;">Duty Medical Officer</span>
          </div>
          <div class="sig-label">Resident Medical Officer / Duty Doctor</div>
        </div>
        <div class="signature-box">
          <div style="height: 35px; display: flex; align-items: center; justify-content: center;">
            <span style="font-weight: bold; font-size: 10.5px; color: #0f172a;">${doctorPassedBy || 'Consultant Physician'}</span>
          </div>
          <div class="sig-label">Attending Consultant Physician / Surgeon</div>
        </div>
      </div>
    </div>
  `;
}

// ------------------------------------------------------------------------------------------------
// RH/017: OFFICIAL NABH 2-PAGE CONSENT FOR ANAESTHESIA (DOCKET REF: RH/020 PAGE 2/4)
// ------------------------------------------------------------------------------------------------
export function generateAnaesthesiaConsentCompleteHtml(options: GeneratedPrintOptions): string {
  const { context = {}, customData = {}, signatures = {}, hospitalConfig } = options;
  const hosp: HospitalHeaderConfig = hospitalConfig || HOSPITAL_HEADER_CONFIG;
  const p = customData || {};

  const patientName = p.patientName || p.signatoryName || context.patientName || '____________________';
  const age = p.age || context.age ? `${p.age || context.age} Y` : '______';
  const gender = p.gender || context.gender || 'M / F';
  const uhid = p.uhid || context.uhid || '________________';
  const docDisplay = p.authorizedDoctorName || p.anaesthetistName || p.doctorName || context.consultantName || (context.doctor ? `Dr. ${context.doctor.firstName} ${context.doctor.lastName || ''}`.trim() : '') || 'Duty Anaesthesiologist';
  const wardRoomDisplay = p.wardRoom || (context.ward && context.bed ? `${context.ward} / Bed ${context.bed}` : (context.wardRoom || 'General Ward'));
  const dateDisplay = p.consentDate || context.date || new Date().toLocaleDateString('en-GB');
  const timeDisplay = p.consentTime || context.time || new Date().toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', hour12: true });
  const addressDisplay = p.patientAddress || (context.patient?.address || '____________________');
  const hospitalName = p.hospitalName || hosp.hospitalName || 'Ritheesh Hospital';

  // Checkbox selections matching the 6 rows from user photo
  const isGA = Boolean(p.ga_checked || p.anaesthesiaType === 'GA');
  const isSpinal = Boolean(p.spinal_checked || p.anaesthesiaType === 'SPINAL');
  const spinalSedationWith = Boolean(p.spinal_sedation === 'WITH');
  const spinalSedationWithout = Boolean(p.spinal_sedation === 'WITHOUT');

  const isNerveBlock = Boolean(p.nerveBlock_checked || p.anaesthesiaType === 'NERVE_BLOCK');
  const nerveSedationWith = Boolean(p.nerveBlock_sedation === 'WITH');
  const nerveSedationWithout = Boolean(p.nerveBlock_sedation === 'WITHOUT');

  const isIvRegional = Boolean(p.ivRegional_checked);
  const ivSedationWith = Boolean(p.ivRegional_sedation === 'WITH');
  const ivSedationWithout = Boolean(p.ivRegional_sedation === 'WITHOUT');

  const isMacSedation = Boolean(p.mac_sedation_checked || p.anaesthesiaType === 'MAC');
  const isMacNoSedation = Boolean(p.mac_without_sedation_checked);

  const sigDoc = signatures.doctor || '';
  const sigPatient = signatures.patient || '';
  const sigWitness = signatures.witness || '';

  const renderBoxCheck = (checked: boolean) => `
    <span style="display:inline-block; width:11px; height:11px; border:1.5px solid #000; margin-right:4px; text-align:center; line-height:9px; font-weight:bold; font-size:10px; vertical-align:middle; background:${checked ? '#000' : '#fff'}; color:${checked ? '#fff' : '#000'};">
      ${checked ? '&#10003;' : '&nbsp;'}
    </span>
  `;

  return `
    <!DOCTYPE html>
    <html lang="en">
    <head>
      <meta charset="UTF-8">
      <title>CONSENT FOR ANAESTHESIA - RH/017</title>
      <style>
        @page {
          size: A4 portrait;
          margin: 8mm 10mm 8mm 10mm;
        }
        * {
          box-sizing: border-box;
          -webkit-print-color-adjust: exact;
          print-color-adjust: exact;
        }
        body {
          font-family: Arial, "Helvetica Neue", Helvetica, sans-serif;
          color: #000;
          background: #fff;
          margin: 0;
          padding: 0;
          font-size: 10px;
          line-height: 1.35;
        }
        .page-sheet {
          width: 100%;
          border: 1.5px solid #000;
          padding: 10mm 12mm 10mm 12mm;
          min-height: 275mm;
          display: flex;
          flex-direction: column;
          justify-content: space-between;
          page-break-after: always;
          break-after: page;
          box-sizing: border-box;
          background: #fff;
        }
        .page-sheet:last-child {
          page-break-after: auto;
          break-after: auto;
        }
        .demo-box {
          width: 100%;
          border: 1px solid #000;
          border-collapse: collapse;
          margin-bottom: 8px;
          font-size: 9.5px;
        }
        .demo-box td {
          border: 1px solid #000;
          padding: 4px 6px;
          vertical-align: middle;
        }
        .title-box {
          border: 2px solid #000;
          border-radius: 4px;
          padding: 3px 18px;
          font-size: 13px;
          font-weight: 900;
          letter-spacing: 0.5px;
          text-align: center;
          display: inline-block;
          text-transform: uppercase;
        }
        .prose-para {
          font-size: 9.5px;
          line-height: 1.4;
          text-align: justify;
          margin-bottom: 7px;
        }
        .anaesthesia-table {
          width: 100%;
          border: 1.5px solid #000;
          border-collapse: collapse;
          font-size: 8.8px;
          line-height: 1.25;
        }
        .anaesthesia-table th, .anaesthesia-table td {
          border: 1px solid #000;
          padding: 4px 5px;
          vertical-align: top;
        }
        .sig-table {
          width: 100%;
          border: 1px solid #000;
          border-collapse: collapse;
          margin: 6px 0 8px 0;
          font-size: 9px;
          text-align: center;
        }
        .sig-table td {
          border: 1px solid #000;
          padding: 4px 6px;
          width: 33.33%;
          vertical-align: top;
          height: 52px;
        }
        .footer-bar {
          display: flex;
          justify-content: space-between;
          align-items: center;
          font-size: 9.5px;
          font-weight: bold;
          border-top: 1px solid #000;
          padding-top: 4px;
          margin-top: 6px;
        }
        @media print {
          body { background: #fff; margin: 0; }
          .page-sheet {
            box-shadow: none !important;
            border: 1.5px solid #000 !important;
            page-break-after: always;
            break-after: page;
          }
          .page-sheet:last-child {
            page-break-after: auto;
            break-after: auto;
          }
        }
      </style>
    </head>
    <body>

      <!-- ========================================================= -->
      <!-- PAGE 1/2 (EXACT REPLICA OF IMAGE 1)                       -->
      <!-- ========================================================= -->
      <div class="page-sheet">
        <div>
          <!-- Patient Demographics Box -->
          <table class="demo-box">
            <tr>
              <td style="width: 42%;"><strong>Patient Name :</strong> <span style="font-weight: 700;">${patientName}</span></td>
              <td style="width: 15%;"><strong>Age :</strong> ${age}</td>
              <td style="width: 16%;"><strong>Sex :</strong> ${gender}</td>
              <td style="width: 27%;"><strong>Hosp. ID :</strong> <span style="font-family: monospace; font-weight: 700;">${uhid}</span></td>
            </tr>
            <tr>
              <td colspan="2"><strong>Consultant Name :</strong> ${docDisplay}</td>
              <td><strong>Ward & Room No. :</strong> ${wardRoomDisplay}</td>
              <td><strong>Date :</strong> ${dateDisplay}</td>
            </tr>
          </table>

          <!-- Form Title (Boxed & Centered) -->
          <div style="text-align: center; margin: 6px 0 8px 0;">
            <div class="title-box">CONSENT FOR ANAESTHESIA</div>
          </div>

          <!-- Introductory Paragraph 1 -->
          <div class="prose-para">
            I <u>&nbsp;<strong>${patientName}</strong>&nbsp;</u> acknowledge that my doctor has explained to me that I will have an operation diagnostic or treatment procedure. My doctor has explained the cost, risks of the procedure, advised me of alternative treatments and the risks of not having the procedure and told me about the expected outcome and what could happen if my condition remains untreated. I also understand that anaesthesia services are needed, so that my doctor can perform the operation or procedure.
          </div>

          <!-- Introductory Paragraph 2 -->
          <div class="prose-para">
            It has been explained to me that all forms of anaesthesia involve some risks and no guarantees or promises can be made concerning the results of my procedure or treatment. Although rare, unexpected severe complications with anaesthesia can occur and include the remote possibility of infection, bleeding, drug reactions, blood clots, loss of sensation, loss of limb function, paralysis, stroke, brain damage, heart attack or death. I understand that these risks apply to all forms of anaesthesia I understand that the type(s) of anaesthesia service checked below will be used for my procedure and that the anaesthetic technique to be used is determined by many factors including my physical condition. The type of procedure my doctor is to do his or her preference, as well as my own desire it has been explained to me that sometimes and anaesthesia technique which involves the use of local anaesthetics, with or without sedation, may not succeed completely and therefore another technique may have to be used including general anaesthesia.
          </div>

          <!-- Anaesthesia Table (Rows 1, 2, 3) -->
          <table class="anaesthesia-table">
            <!-- Row 1: General Anaesthesia -->
            <tr>
              <td rowspan="3" style="width: 35%; font-weight: bold;">
                <div style="margin-top: 4px;">
                  ${renderBoxCheck(isGA)} General Anaesthesia
                </div>
              </td>
              <td style="width: 18%; font-weight: bold; background: #fafafa;">Expected Result</td>
              <td style="width: 47%;">Total unconscious state, possible placement of a tube into the windpipe</td>
            </tr>
            <tr>
              <td style="font-weight: bold; background: #fafafa;">Technique</td>
              <td>Drug injected into the bloodstream, breathed into the lungs, or by other routes.</td>
            </tr>
            <tr>
              <td style="font-weight: bold; background: #fafafa;">Risks</td>
              <td>Mouth or throat pain, hoarseness, injure to mouth or teeth, awareness under anaesthesia, injury to blood vessels, aspiration, pneumonia.</td>
            </tr>

            <!-- Row 2: Spinal or Epidural -->
            <tr>
              <td rowspan="3" style="font-weight: bold;">
                <div>${renderBoxCheck(isSpinal)} Spinal or Epidural Analgesia / Anaesthesia</div>
                <div style="margin-top: 6px; padding-left: 8px; font-weight: normal; font-size: 8.5px;">
                  <div style="margin-bottom: 3px;">${renderBoxCheck(spinalSedationWith)} With Sedation</div>
                  <div>${renderBoxCheck(spinalSedationWithout)} Without Sedation</div>
                </div>
              </td>
              <td style="font-weight: bold; background: #fafafa;">Expected Result</td>
              <td>Temporary decreased or loss of feeling and / or movement to lower part of the body.</td>
            </tr>
            <tr>
              <td style="font-weight: bold; background: #fafafa;">Technique</td>
              <td>Drug injected through a needle / Catheter placed either directly into the spinal canal or immediately outside the spinal canal</td>
            </tr>
            <tr>
              <td style="font-weight: bold; background: #fafafa;">Risks</td>
              <td>Headache, backache, buzzing in the ears, convulsions, infection, persistent weakness, numbness, residual pain, injury to blood vessels, total spinal.</td>
            </tr>

            <!-- Row 3: Nerve Block -->
            <tr>
              <td rowspan="3" style="font-weight: bold;">
                <div>${renderBoxCheck(isNerveBlock)} Major / Minor Nerve Block</div>
                <div style="margin-top: 6px; padding-left: 8px; font-weight: normal; font-size: 8.5px;">
                  <div style="margin-bottom: 3px;">${renderBoxCheck(nerveSedationWith)} With Sedation</div>
                  <div>${renderBoxCheck(nerveSedationWithout)} Without Sedation</div>
                </div>
              </td>
              <td style="font-weight: bold; background: #fafafa;">Expected Result</td>
              <td>Temporary loss of feeling and / or movement of a specific limb or area.</td>
            </tr>
            <tr>
              <td style="font-weight: bold; background: #fafafa;">Technique</td>
              <td>Drug injected near nerves providing loss of sensation to the area of the operation.</td>
            </tr>
            <tr>
              <td style="font-weight: bold; background: #fafafa;">Risks</td>
              <td>Infection, convulsions, persistent numbness, residual pain, injury to blood vessels.</td>
            </tr>
          </table>
        </div>

        <!-- Page 1 Footer -->
        <div class="footer-bar">
          <span>RH/020 (RH/017)</span>
          <span>PAGE - 1/4</span>
        </div>
      </div>

      <!-- ========================================================= -->
      <!-- PAGE 2/2 (EXACT REPLICA OF IMAGE 2)                       -->
      <!-- ========================================================= -->
      <div class="page-sheet">
        <div>
          <!-- Anaesthesia Table Continued (Rows 4, 5, 6) -->
          <table class="anaesthesia-table" style="margin-bottom: 8px;">
            <!-- Row 4: Spinal / Epidural Analgesia / Anaesthesia (IV Regional / Bier Block) -->
            <tr>
              <td rowspan="3" style="width: 35%; font-weight: bold;">
                <div>${renderBoxCheck(isIvRegional)} Spinal or Epidural Analgesia / Anaesthesia</div>
                <div style="margin-top: 6px; padding-left: 8px; font-weight: normal; font-size: 8.5px;">
                  <div style="margin-bottom: 3px;">${renderBoxCheck(ivSedationWith)} With Sedation</div>
                  <div>${renderBoxCheck(ivSedationWithout)} Without Sedation</div>
                </div>
              </td>
              <td style="width: 18%; font-weight: bold; background: #fafafa;">Expected Result</td>
              <td style="width: 47%;">Temporary loss of feeling and / or movement of a limb</td>
            </tr>
            <tr>
              <td style="font-weight: bold; background: #fafafa;">Technique</td>
              <td>Drug injected into veins of aim or leg while using a tourniquet.</td>
            </tr>
            <tr>
              <td style="font-weight: bold; background: #fafafa;">Risks</td>
              <td>Infection, convulsions , weakness, persistent numbness, residual pain, injury to blood vessels.</td>
            </tr>

            <!-- Row 5: Monitored Anaesthesia Care (with Sedation) -->
            <tr>
              <td rowspan="3" style="font-weight: bold;">
                ${renderBoxCheck(isMacSedation)} Monitored Anaesthesia Care (with Sedation)
              </td>
              <td style="font-weight: bold; background: #fafafa;">Expected Result</td>
              <td>Reduced anxiety and pain, partial or total amnesia</td>
            </tr>
            <tr>
              <td style="font-weight: bold; background: #fafafa;">Technique</td>
              <td>Drug injected into the bloodstream, breathed into the lungs, or by other routes producing a semi conscious state.</td>
            </tr>
            <tr>
              <td style="font-weight: bold; background: #fafafa;">Risks</td>
              <td>An unconscious state, depressed breathing, injury to blood vessels.</td>
            </tr>

            <!-- Row 6: Monitored Anaesthesia Care (without sedation) -->
            <tr>
              <td rowspan="3" style="font-weight: bold;">
                ${renderBoxCheck(isMacNoSedation)} Monitored Anaesthesia Care (without sedation)
              </td>
              <td style="font-weight: bold; background: #fafafa;">Expected Result</td>
              <td>Measurement of vital signs, availability of anaesthesia provider for further intervention</td>
            </tr>
            <tr>
              <td style="font-weight: bold; background: #fafafa;">Technique</td>
              <td>None</td>
            </tr>
            <tr>
              <td style="font-weight: bold; background: #fafafa;">Risks</td>
              <td>Increased awareness, anxiety and / or discomfort</td>
            </tr>
          </table>

          <!-- Legal Consent Authorization Paragraph -->
          <div class="prose-para">
            I hereby consent to the anaesthesia service checked above and authorize that it be administered by Dr. <u>&nbsp;<strong>${docDisplay}</strong>&nbsp;</u> or his / her associates, all of whom are credentialed to provide anaesthesia services at ${hospitalName}. I also consent to an alternative type of anaesthesia, if necessary as deemed appropriate by them.<br/>
            I certify and acknowledge that I have read this form or had it read to me, that I understand the risks, alternatives and expected results of the anaesthesia services and that I had ample time to ask questions and to and to consider my decision.
          </div>

          <!-- Signature Box 1 (Direct Patient Consent) -->
          <table class="sig-table">
            <tr>
              <td>
                <div style="font-weight: bold; margin-bottom: 2px;">Signature of the Doctor</div>
                <div style="font-size: 8px; color: #555;">(With Name)</div>
                <div style="margin-top: 14px; font-weight: bold;">${sigDoc ? `<img src="${sigDoc}" style="max-height:26px; display:block; margin:0 auto;"/>` : `Dr. ${docDisplay}`}</div>
              </td>
              <td>
                <div style="font-weight: bold; margin-bottom: 2px;">Signature of the Witness</div>
                <div style="font-size: 8px; color: #555;">(with Name & Relation)</div>
                <div style="margin-top: 14px; font-weight: bold;">${sigWitness ? `<img src="${sigWitness}" style="max-height:26px; display:block; margin:0 auto;"/>` : (p.witnessSignName || p.witnessName || 'Witness Name')} ${p.witnessRelation ? `(${p.witnessRelation})` : ''}</div>
              </td>
              <td>
                <div style="font-weight: bold; margin-bottom: 2px;">Signature of the Patient</div>
                <div style="font-size: 8px; color: #555;">(with Name)</div>
                <div style="margin-top: 14px; font-weight: bold;">${sigPatient ? `<img src="${sigPatient}" style="max-height:26px; display:block; margin:0 auto;"/>` : (p.patientSignName || patientName)}</div>
              </td>
            </tr>
          </table>

          <!-- Consent of Patient Representative / Surrogate -->
          <div style="font-size: 9.5px; font-weight: 900; text-transform: uppercase; margin-top: 6px; letter-spacing: 0.3px;">
            CONSENT OF PATIENT REPRESENTATIVE / SURROGATE
          </div>
          <div class="prose-para" style="margin-top: 3px;">
            The patient is unable to consent because <u>&nbsp;${p.surrogateReason || '__________________________________________________________________'}</u> and I, <u>&nbsp;${p.surrogateName || '________________________________'}&nbsp;</u> (${p.surrogateRelation || 'name / relationship to the patient'}) therefore, consent for the patient, I acknowledge that I have had an opportunity to discuss this procedure, as stated above with doctor or doctor's designee, and hereby consent to this procedure.<br/><br/>
            I understand that the hospital may reuse certain equipment and / or devices for my care and that this is an established practice worldwide the safety of the reused items has been ensured by the hospital internal quality assurance program.
          </div>

          <!-- Signature Box 2 (Surrogate Consent) -->
          <table class="sig-table">
            <tr>
              <td>
                <div style="font-weight: bold; margin-bottom: 2px;">Signature of the Doctor</div>
                <div style="font-size: 8px; color: #555;">(With Name)</div>
                <div style="margin-top: 14px; font-weight: bold;">Dr. ${p.surrogateDoctorSignName || docDisplay}</div>
              </td>
              <td>
                <div style="font-weight: bold; margin-bottom: 2px;">Signature of the Witness</div>
                <div style="font-size: 8px; color: #555;">(with Name & Relation)</div>
                <div style="margin-top: 14px; font-weight: bold;">${p.surrogateWitnessSignName || 'Witness Name'} ${p.surrogateWitnessRelation ? `(${p.surrogateWitnessRelation})` : ''}</div>
              </td>
              <td>
                <div style="font-weight: bold; margin-bottom: 2px;">Signature of the Patient Representative / Surrogate</div>
                <div style="font-size: 8px; color: #555;">(with Name & Relation)</div>
                <div style="margin-top: 14px; font-weight: bold;">${p.surrogateSignName || p.surrogateName || 'Representative / Surrogate'} ${p.surrogateRelation ? `(${p.surrogateRelation})` : ''}</div>
              </td>
            </tr>
          </table>

          <!-- Footer Fields -->
          <div style="font-size: 9px; line-height: 1.6; margin-top: 5px;">
            <div style="display: flex; justify-content: space-between;">
              <div><strong>Date :</strong> <u>&nbsp;${dateDisplay}&nbsp;</u></div>
              <div><strong>Address :</strong> <u>&nbsp;${addressDisplay}&nbsp;</u></div>
            </div>
            <div><strong>Time :</strong> <u>&nbsp;${timeDisplay}&nbsp;</u></div>
            <div><strong>Name & Signature of the Interpreter (if required) :</strong> <u>&nbsp;${p.interpreterName || '________________________________'}&nbsp;</u></div>
          </div>
        </div>

        <!-- Page 2 Footer (Exact match to Image 2: RH/020 and PAGE - 2/4) -->
        <div class="footer-bar">
          <span>RH / 020</span>
          <span>PAGE - 2/4</span>
        </div>
      </div>

    </body>
    </html>
  `;
}

// --- RH/012: OFFICIAL NABH 3-PAGE DRUG CHART (MAR) ---
function generateDrugChartComplete3PageHtml(options: GeneratedPrintOptions): string {
  const { context = {}, customData = {}, hospitalConfig } = options;
  const hosp: HospitalHeaderConfig = hospitalConfig || HOSPITAL_HEADER_CONFIG;

  const patientName = customData.patientName || context.patientName || '';
  const age = customData.age || context.age || '';
  const gender = customData.gender || context.gender || 'M / F';
  const uhid = customData.uhid || context.uhid || '';
  const consultantName = customData.consultantName || context.consultantName || (context.doctor ? `Dr. ${context.doctor.firstName} ${context.doctor.lastName || ''}`.trim() : '') || 'Dr. In-Charge';
  const wardRoom = customData.wardRoom || context.wardRoom || '';
  const date = customData.date || context.date || new Date().toLocaleDateString('en-GB');
  const diagnosis = customData.diagnosis || context.diagnosis || '';
  const allergies = customData.allergies || customData.drugAllergy || context.allergies || 'No Known Drug Allergies';

  const scheduledMeds: any[] = Array.isArray(customData.medications) ? customData.medications : [];
  const sosMeds: any[] = Array.isArray(customData.sosMedications) ? customData.sosMedications : [];
  const ivFluids: any[] = Array.isArray(customData.ivFluids) ? customData.ivFluids : [];
  const specimenSigns: any[] = Array.isArray(customData.specimenSigns) ? customData.specimenSigns : [];

  // Multi-sheet / Continuation cycle support (Sheet 1: Days 1-4, Sheet 2: Days 5-8, Sheet 3: Days 9-12, Sheet 4: Days 13-16)
  const activeDayMatch = String(customData.activeMarDay || '').match(/\d+/);
  const currentDayNum = activeDayMatch ? parseInt(activeDayMatch[0], 10) : 1;
  const autoSheetFromDay = Math.ceil(currentDayNum / 4) || 1;
  const activeSheet = Number(customData.activeMarSheet || autoSheetFromDay || 1);
  const sheetStartDay = (activeSheet - 1) * 4 + 1;
  const d1Num = sheetStartDay;
  const d2Num = sheetStartDay + 1;
  const d3Num = sheetStartDay + 2;
  const d4Num = sheetStartDay + 3;

  // 4 Date columns for MAR matrix (automatically derives from Admission Date)
  const marDates = customData.marDates || {};
  const rawAdmissionDate = context.admissionDate || customData.admissionDate || context.admission?.admissionDate || context.admission?.createdAt;
  const baseDateObj = rawAdmissionDate ? new Date(rawAdmissionDate) : new Date();

  // Calculate todayDayNum (1-based hospital stay day) to restrict '-' to past days and today
  const formatYMDLocal = (d: Date) => {
    const year = d.getFullYear();
    const month = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  };
  const todayYmd = formatYMDLocal(new Date());
  const baseYmd = formatYMDLocal(baseDateObj);
  const todayDayNum = Math.max(
    1,
    Math.floor((new Date(todayYmd).getTime() - new Date(baseYmd).getTime()) / (1000 * 60 * 60 * 24)) + 1
  );

  const formatDatePlus = (days: number) => {
    const d = new Date(baseDateObj);
    d.setDate(d.getDate() + days);
    return d.toLocaleDateString('en-GB');
  };

  const getDayDateReport = (dayNum: number) => {
    const key = `day${dayNum}Date`;
    if (marDates[key]) {
      const parts = String(marDates[key]).split('-');
      if (parts.length === 3) return `${parts[2]}/${parts[1]}/${parts[0]}`;
      return String(marDates[key]);
    }
    return formatDatePlus(dayNum - 1);
  };

  const date1 = getDayDateReport(d1Num);
  const date2 = getDayDateReport(d2Num);
  const date3 = getDayDateReport(d3Num);
  const date4 = getDayDateReport(d4Num);

  const d1Key = `day${d1Num}`;
  const d2Key = `day${d2Num}`;
  const d3Key = `day${d3Num}`;
  const d4Key = `day${d4Num}`;

  // Helper to parse dose timestamps
  const parseDoseList = (val: any): string[] => {
    if (!val) return [];
    if (Array.isArray(val)) return val.map(v => String(v).trim()).filter(Boolean);
    if (typeof val === 'string') return val.split(',').map(s => s.trim()).filter(Boolean);
    return [];
  };

  const rawSeniorNurse = customData.dutyNurse || customData.seniorNurseSign || customData.inchargeNurse || 'Ward Incharge Sister';
  const cleanSeniorNurse = (rawSeniorNurse.startsWith('Dr.') || rawSeniorNurse.startsWith('dr.')) ? 'Ward Incharge Sister' : rawSeniorNurse;
  const inchargeNurseSignImg = customData.inchargeNurseSignImg || '';
  const bedsideNurseSignImg = customData.nurseSignImg || customData.dutyNurseSignImg || (customData.seniorNurseSignImg && !customData.inchargeNurseSignImg ? customData.seniorNurseSignImg : '');

  // Exact Demographics Box matching Reference Document
  const renderDemographicsBox = () => `
    <div style="border: 1.5px solid #000; border-radius: 4px; padding: 6px 12px; margin-bottom: 5px; background: #fff;">
      <table style="width: 100%; border-collapse: collapse; font-size: 9.5px; line-height: 1.6;">
        <tr>
          <td style="width: 32%;">Patient Name : <strong style="font-size: 10px;">${patientName || ''}</strong></td>
          <td style="width: 18%;">Age : <strong>${age ? age + ' Y' : ''}</strong></td>
          <td style="width: 18%;">Sex : <strong>${gender || 'M / F'}</strong></td>
          <td style="width: 32%;">Hosp. ID: <strong style="font-family: monospace; font-size: 10.5px;">${uhid || ''}</strong></td>
        </tr>
        <tr>
          <td>Consultant Name : <strong>${consultantName || 'Dr. In-Charge'}</strong></td>
          <td>Ward & Room No. : <strong>${wardRoom || ''}</strong></td>
          <td colspan="2">Date : <strong>${date}</strong></td>
        </tr>
      </table>
    </div>
  `;

  // Parse individual dose entry ("18:00 (RN)", "14:50", etc.)
  const parseDoseEntry = (raw: string, fallbackNurse: string) => {
    if (!raw) return null;
    const s = String(raw).replace(/^\[slot\d\]\s*/i, '').trim();
    const parenMatch = s.match(/^(\d{1,2}:\d{2}(?:\s*[ap]m)?)\s*(?:\((.*?)\)|@(.*))?$/i);
    if (parenMatch) {
      const t = parenMatch[1];
      const rawN = parenMatch[2] || parenMatch[3] || fallbackNurse;
      const cleanN = rawN
        .replace(/^Sr\.?\s*/i, '')
        .replace(/\(RN\)/i, '')
        .replace(/Staff Nurse/i, '')
        .trim() || 'RN';
      return { time: t, nurse: cleanN };
    }
    return { time: s, nurse: fallbackNurse };
  };

  // Determine which of the 4 daily slots [Morning, Noon, Evening, Night] are prescribed by frequency
  const parseFrequencyTo4Slots = (freq: string = ''): [boolean, boolean, boolean, boolean] => {
    const raw = String(freq || '').toLowerCase().trim();
    const f = raw.replace(/\s+/g, '').replace(/,/g, '');

    // 4-part: e.g. 1-0-0-1, 1-1-1-1, 0-0-1-0
    const fourMatch = f.match(/^(\d+)-(\d+)-(\d+)-(\d+)$/);
    if (fourMatch) {
      return [Number(fourMatch[1]) > 0, Number(fourMatch[2]) > 0, Number(fourMatch[3]) > 0, Number(fourMatch[4]) > 0];
    }

    // 3-part: 1-0-1 (Morn & Night), 1-1-1 (Morn, Noon, Night), 1-0-0, 0-1-0, 0-0-1
    const threeMatch = f.match(/^(\d+)-(\d+)-(\d+)$/);
    if (threeMatch) {
      return [Number(threeMatch[1]) > 0, Number(threeMatch[2]) > 0, false, Number(threeMatch[3]) > 0];
    }

    // Standard medical abbreviations
    if (f === 'od' || f === 'q24h' || raw.includes('once') || f === 'morning') return [true, false, false, false];
    if (f === 'bd' || f === 'bid' || f === 'q12h' || raw.includes('twice')) return [true, false, false, true];
    if (f === 'tds' || f === 'tid' || f === 'q8h' || raw.includes('thrice') || raw.includes('3 times')) return [true, true, false, true];
    if (f === 'qds' || f === 'qid' || f === 'q6h' || raw.includes('4 times')) return [true, true, true, true];
    if (f === 'hs' || f === 'bedtime' || f === 'night' || raw.includes('night') || raw.includes('bed time')) return [false, false, false, true];
    if (f === 'noon' || f === 'afternoon') return [false, true, false, false];
    if (f === 'evening' || f === 'eve') return [false, false, true, false];

    return [true, false, false, true];
  };

  // Map recorded doses to 4 fixed columns [Morning, Noon, Evening, Night]
  const mapDosesTo4Slots = (rawDoses: string[], activeSlots: [boolean, boolean, boolean, boolean]): (string | null)[] => {
    const result: (string | null)[] = [null, null, null, null];
    if (!rawDoses || rawDoses.length === 0) return result;

    let hasTags = false;
    rawDoses.forEach(entry => {
      const match = entry.match(/^\[slot(\d)\]\s*(.*)$/i);
      if (match) {
        hasTags = true;
        const sIdx = Number(match[1]);
        if (sIdx >= 0 && sIdx < 4) result[sIdx] = match[2];
      }
    });

    if (hasTags) return result;

    const activeIndices: number[] = [];
    activeSlots.forEach((active, idx) => { if (active) activeIndices.push(idx); });

    rawDoses.forEach((doseStr, listIdx) => {
      if (listIdx < activeIndices.length) {
        result[activeIndices[listIdx]] = doseStr;
      }
    });

    return result;
  };

  const renderScheduledMedsTable = (startIndex: number, rowCount: number = 8) => {
    const rows: string[] = [];

    for (let r = 0; r < rowCount; r++) {
      const idx = startIndex + r;
      const m = scheduledMeds[idx];

      if (m && (m.name || m.medicineName)) {
        const isStopped = m.status === 'STOPPED' || !!m.stoppedReason;
        const drugName = (m.name || m.medicineName || '').toUpperCase();
        const prescriber = m.prescribedBy || (drugName ? consultantName : '');
        const dose = m.dose || m.dosage || '';
        const route = m.route || '';
        const freq = m.frequency || m.interval || '';
        const startDate = m.startDate || date;
        const startTime = m.startTime || m.time || '';

        const activeSlots = parseFrequencyTo4Slots(freq);
        const day1Doses = parseDoseList(m[d1Key] || (d1Num === 1 ? m.day1 : ''));
        const day2Doses = parseDoseList(m[d2Key] || (d2Num === 2 ? m.day2 : ''));
        const day3Doses = parseDoseList(m[d3Key] || (d3Num === 3 ? m.day3 : ''));
        const day4Doses = parseDoseList(m[d4Key] || (d4Num === 4 ? m.day4 : ''));

        const day1Mapped = mapDosesTo4Slots(day1Doses, activeSlots);
        const day2Mapped = mapDosesTo4Slots(day2Doses, activeSlots);
        const day3Mapped = mapDosesTo4Slots(day3Doses, activeSlots);
        const day4Mapped = mapDosesTo4Slots(day4Doses, activeSlots);

        const rawNurse = (customData.dutyNurse && !customData.dutyNurse.startsWith('Dr.')) ? customData.dutyNurse : (m.nurseSign || cleanSeniorNurse);
        const cleanNurse = (rawNurse.startsWith('Dr.') || rawNurse.startsWith('dr.')) ? 'Staff RN' : rawNurse;
        const nurseInitials = cleanNurse.replace(/^Sr\.?\s*/i, '').replace(/\(RN\)/i, '').replace(/Staff Nurse/i, 'RN').trim() || 'RN';

        // Render 4 cells for Time Given (Row A) - stopped meds show capital 'I' in unadministered slots; inactive slots display '-' for past days and today
        const renderTimeCells = (mappedDoses: (string | null)[], isPastOrToday: boolean) => {
          return [0, 1, 2, 3].map(slotIdx => {
            const raw = mappedDoses[slotIdx];
            const entry = parseDoseEntry(raw || '', nurseInitials);
            if (isStopped) {
              if (entry) {
                return `<td style="border: 1px solid #000; text-align: center; font-size: 7.5px; font-weight: bold; font-family: monospace; height: 18px; padding: 0;">${entry.time}</td>`;
              }
              return `<td style="border: 1px solid #000; text-align: center; font-size: 9px; font-weight: 900; color: #b91c1c; height: 18px; padding: 0; vertical-align: middle;">I</td>`;
            }
            if (!activeSlots[slotIdx]) {
              if (isPastOrToday) {
                return `<td style="border: 1px solid #000; text-align: center; font-size: 8px; font-weight: bold; color: #64748b; height: 18px; padding: 0; background: #fafafa;">-</td>`;
              }
              return `<td style="border: 1px solid #000; text-align: center; height: 18px; padding: 0;">&nbsp;</td>`;
            }
            return `<td style="border: 1px solid #000; text-align: center; font-size: 7.5px; font-weight: bold; font-family: monospace; height: 18px; padding: 0;">${entry ? entry.time : '&nbsp;'}</td>`;
          }).join('');
        };

        // Render 4 cells for Nurse Initials (Row B) - stopped meds show capital 'I' in unadministered slots; inactive slots display '-' for past days and today
        const renderNurseCells = (mappedDoses: (string | null)[], isPastOrToday: boolean, dayKey: string = 'day1') => {
          return [0, 1, 2, 3].map(slotIdx => {
            const raw = mappedDoses[slotIdx];
            const entry = parseDoseEntry(raw || '', nurseInitials);
            if (isStopped && !entry) {
              return `<td style="border: 1px solid #000; text-align: center; font-size: 9px; font-weight: 900; color: #b91c1c; height: 18px; padding: 0; vertical-align: middle;">I</td>`;
            }
            if (!activeSlots[slotIdx] && !isStopped) {
              if (isPastOrToday) {
                return `<td style="border: 1px solid #000; text-align: center; font-size: 8px; font-weight: bold; color: #64748b; height: 18px; padding: 0; background: #fafafa;">-</td>`;
              }
              return `<td style="border: 1px solid #000; text-align: center; height: 18px; padding: 0;">&nbsp;</td>`;
            }
            if (!entry) return `<td style="border: 1px solid #000; text-align: center; height: 18px; padding: 0;">&nbsp;</td>`;

            // Check if there is an authentic e-signature image specifically for this dose or nurse
            const slotSig = m.slotSignatures?.[`${dayKey}_${slotIdx}`];
            const sigImg = slotSig?.sigImg || customData.nurseSignatureMap?.[entry.nurse] || '';

            if (sigImg) {
              return `<td style="border: 1px solid #000; text-align: center; height: 18px; padding: 0; vertical-align: middle;">
                <img src="${sigImg}" alt="${entry.nurse}" style="max-height: 15px; max-width: 32px; object-fit: contain; display: inline-block;" />
              </td>`;
            }

            return `<td style="border: 1px solid #000; text-align: center; font-size: 7px; color: #047857; font-weight: bold; height: 18px; padding: 0; vertical-align: middle;">
              ${entry.nurse}
            </td>`;
          }).join('');
        };

        // Row A (Upper Row: Start Date & Time, Drug Name, Dose, Route, Freq, Dose Times 1-4 for each Date, Stop Order)
        rows.push(`
          <tr style="height: 18px; ${isStopped ? 'background: #fff1f2;' : ''}">
            <td rowspan="2" style="border: 1px solid #000; text-align: center; font-size: 7.5px; height: 36px; padding: 1px; vertical-align: middle;">
              <div>${startDate}</div>
              ${startTime ? `<div style="font-size: 7px; color: #475569; margin-top: 1px;">${startTime}</div>` : ''}
            </td>
            <td style="border: 1px solid #000; padding: 2px 4px; font-weight: 900; font-size: 8.5px; vertical-align: middle; height: 18px; ${isStopped ? 'color: #b91c1c;' : 'color: #000;'}">
              ${drugName}
            </td>
            <td rowspan="2" style="border: 1px solid #000; text-align: center; font-weight: bold; font-size: 8px; vertical-align: middle; white-space: nowrap; padding: 0 2px;">
              ${dose}
            </td>
            <td rowspan="2" style="border: 1px solid #000; text-align: center; font-size: 7.5px; vertical-align: middle; white-space: nowrap; padding: 0 2px;">
              ${route}
            </td>
            <td rowspan="2" style="border: 1px solid #000; text-align: center; font-weight: 800; font-size: 8px; vertical-align: middle; color: #047857; white-space: nowrap; padding: 0 2px; letter-spacing: -0.2px;">
              ${freq}
            </td>
            ${renderTimeCells(day1Mapped, d1Num <= todayDayNum)}
            ${renderTimeCells(day2Mapped, d2Num <= todayDayNum)}
            ${renderTimeCells(day3Mapped, d3Num <= todayDayNum)}
            ${renderTimeCells(day4Mapped, d4Num <= todayDayNum)}
            <td rowspan="2" style="border: 1px solid #000; vertical-align: middle; padding: 2px 4px; font-size: 7.5px; line-height: 1.2;">
              ${isStopped ? `
                <div style="color: #b91c1c; font-weight: 900; font-size: 8px;">⛔ STOPPED: ${m.stoppedDate || ''}</div>
                <div style="color: #7f1d1d; font-size: 7.5px;">${m.stoppedReason || 'Adverse reaction / stopped'}</div>
                ${m.replacementDrug ? `<div style="color: #065f46; font-weight: bold; font-size: 7.5px;">🔄 Sub: ${m.replacementDrug}</div>` : ''}
                <div style="font-size: 7px; color: #334155; margin-top: 2px; border-top: 0.5px solid #cbd5e1; padding-top: 1px;">
                  ${m.stoppedBy ? `Dr. ${m.stoppedBy} (Sign)` : 'Dr. Sign & Date'}
                </div>
              ` : '&nbsp;'}
            </td>
          </tr>
        `);

        // Row B (Lower Row: Prescriber Name & Sign, Dose Initials 1-4 for each Date)
        rows.push(`
          <tr style="height: 18px; ${isStopped ? 'background: #fff1f2;' : ''}">
            <td style="border: 1px solid #000; padding: 1px 4px; font-size: 7.5px; color: #334155; vertical-align: middle; height: 18px;">
              ${prescriber ? `Prescriber: <strong>${prescriber}</strong>` : '&nbsp;'}
              ${customData.consultantSignImg ? `<img src="${customData.consultantSignImg}" style="max-height: 13px; max-width: 55px; object-fit: contain; vertical-align: middle; margin-left: 3px;" />` : ''}
            </td>
            ${renderNurseCells(day1Mapped, d1Num <= todayDayNum, d1Key)}
            ${renderNurseCells(day2Mapped, d2Num <= todayDayNum, d2Key)}
            ${renderNurseCells(day3Mapped, d3Num <= todayDayNum, d3Key)}
            ${renderNurseCells(day4Mapped, d4Num <= todayDayNum, d4Key)}
          </tr>
        `);
      } else {
        // Empty Medication Block (Uniform NABH Blank Grid without placeholder clutter)
        const emptyCells16 = Array(16).fill('<td style="border: 1px solid #000; text-align: center; height: 18px; padding: 0;">&nbsp;</td>').join('');

        // Row A
        rows.push(`
          <tr style="height: 18px;">
            <td rowspan="2" style="border: 1px solid #000; text-align: center; height: 36px; padding: 0;">&nbsp;</td>
            <td style="border: 1px solid #000; height: 18px; padding: 0;">&nbsp;</td>
            <td rowspan="2" style="border: 1px solid #000;">&nbsp;</td>
            <td rowspan="2" style="border: 1px solid #000;">&nbsp;</td>
            <td rowspan="2" style="border: 1px solid #000;">&nbsp;</td>
            ${emptyCells16}
            <td rowspan="2" style="border: 1px solid #000;">&nbsp;</td>
          </tr>
        `);

        // Row B
        rows.push(`
          <tr style="height: 18px;">
            <td style="border: 1px solid #000; height: 18px; padding: 0;">&nbsp;</td>
            ${emptyCells16}
          </tr>
        `);
      }
    }

    return `
      <table style="width: 100%; border: 1.5px solid #000; border-collapse: collapse; font-size: 8.5px; table-layout: fixed;">
        <colgroup>
          <col style="width: 66px;">
          <col style="width: 165px;">
          <col style="width: 44px;">
          <col style="width: 40px;">
          <col style="width: 52px;">
          <col style="width: 29px;">
          <col style="width: 29px;">
          <col style="width: 29px;">
          <col style="width: 29px;">
          <col style="width: 29px;">
          <col style="width: 29px;">
          <col style="width: 29px;">
          <col style="width: 29px;">
          <col style="width: 29px;">
          <col style="width: 29px;">
          <col style="width: 29px;">
          <col style="width: 29px;">
          <col style="width: 29px;">
          <col style="width: 29px;">
          <col style="width: 29px;">
          <col style="width: 29px;">
          <col style="width: 120px;">
        </colgroup>
        <thead>
          <tr>
            <td colspan="5" style="border: 1px solid #000; padding: 4px 6px; font-weight: bold; font-size: 9px; vertical-align: middle;">
              Diagnosis: <span style="font-weight: normal; font-size: 8.5px;">${diagnosis || ''}</span>
            </td>
            <td colspan="16" style="border: 1px solid #000; padding: 4px 6px; font-weight: bold; font-size: 9px; vertical-align: middle;">
              Drug Allergy (If any): <span style="font-weight: 900; color: #b91c1c; font-size: 9px; text-decoration: underline;">${allergies}</span>
            </td>
            <td rowspan="3" style="border: 1px solid #000; text-align: center; font-weight: bold; font-size: 8px; vertical-align: middle; padding: 2px; line-height: 1.2;">
              Change/Stop Orders<br><span style="font-size: 7px; font-weight: normal;">(Dr. Sign, Date & Time)</span>
            </td>
          </tr>
          <tr>
            <th colspan="5" style="border: 1px solid #000; text-align: center; font-weight: 900; font-size: 9px; padding: 3px; background: #fff;">
              To be filled by Doctors
            </th>
            <th colspan="16" style="border: 1px solid #000; text-align: center; font-weight: 900; font-size: 9px; padding: 3px; background: #fff;">
              To be filled by Nurses (Time given & Initials)
            </th>
          </tr>
          <tr style="height: 24px; background: #fff;">
            <th style="border: 1px solid #000; text-align: center; font-weight: 900; font-size: 8px; padding: 1px; vertical-align: middle;">
              Start Date<br>& Time
            </th>
            <th style="border: 1px solid #000; text-align: center; font-weight: 900; font-size: 8px; padding: 1px; vertical-align: middle;">
              NAME OF DRUGS IN CAPITAL
            </th>
            <th style="border: 1px solid #000; text-align: center; font-weight: 900; font-size: 8px; padding: 1px; vertical-align: middle;">
              Dose
            </th>
            <th style="border: 1px solid #000; text-align: center; font-weight: 900; font-size: 8px; padding: 1px; vertical-align: middle;">
              Route
            </th>
            <th style="border: 1px solid #000; text-align: center; font-weight: 900; font-size: 8px; padding: 1px; vertical-align: middle; white-space: nowrap;">
              Freq
            </th>
            <th colspan="4" style="border: 1px solid #000; text-align: center; font-weight: 900; font-size: 8px; padding: 1px; vertical-align: middle;">
              Date <span style="font-weight: bold; font-size: 7.5px;">${date1 ? `(${date1})` : ''}</span>
            </th>
            <th colspan="4" style="border: 1px solid #000; text-align: center; font-weight: 900; font-size: 8px; padding: 1px; vertical-align: middle;">
              Date <span style="font-weight: bold; font-size: 7.5px;">${date2 ? `(${date2})` : ''}</span>
            </th>
            <th colspan="4" style="border: 1px solid #000; text-align: center; font-weight: 900; font-size: 8px; padding: 1px; vertical-align: middle;">
              Date <span style="font-weight: bold; font-size: 7.5px;">${date3 ? `(${date3})` : ''}</span>
            </th>
            <th colspan="4" style="border: 1px solid #000; text-align: center; font-weight: 900; font-size: 8px; padding: 1px; vertical-align: middle;">
              Date <span style="font-weight: bold; font-size: 7.5px;">${date4 ? `(${date4})` : ''}</span>
            </th>
          </tr>
        </thead>
        <tbody>
          ${rows.join('')}
          <!-- Integrated Bottom Signature Rows (Matching Reference Document) -->
          <tr style="height: 22px;">
            <td colspan="5" style="border: 1px solid #000; text-align: right; padding-right: 14px; font-weight: bold; font-size: 8.5px; vertical-align: middle;">
              Signature of Consultant
            </td>
            <td colspan="17" style="border: 1px solid #000; padding: 1px 10px; height: 22px; vertical-align: middle;">
              ${customData.consultantSignImg ? `<img src="${customData.consultantSignImg}" style="max-height: 20px; max-width: 120px; object-fit: contain; vertical-align: middle;" />` : `<span style="font-family: monospace; font-size: 8.5px; color: #047857; font-weight: bold;">${customData.consultantSign || consultantName || ''}</span>`}
            </td>
          </tr>
          <tr style="height: 22px;">
            <td colspan="5" style="border: 1px solid #000; text-align: right; padding-right: 14px; font-weight: bold; font-size: 8.5px; vertical-align: middle;">
              Signature of Senior Nurse / Incharge
            </td>
            <td colspan="17" style="border: 1px solid #000; padding: 1px 10px; height: 22px; vertical-align: middle;">
              ${inchargeNurseSignImg ? `<img src="${inchargeNurseSignImg}" style="max-height: 20px; max-width: 120px; object-fit: contain; vertical-align: middle;" />` : `<span style="font-family: monospace; font-size: 8.5px; color: #047857; font-weight: bold;">${cleanSeniorNurse}</span>`}
            </td>
          </tr>
          <tr style="height: 22px;">
            <td colspan="5" style="border: 1px solid #000; text-align: right; padding-right: 14px; font-weight: bold; font-size: 8.5px; vertical-align: middle;">
              Signature of Clinical Pharmacist
            </td>
            <td colspan="17" style="border: 1px solid #000; padding: 1px 10px; height: 22px; vertical-align: middle;">
              <span style="font-family: monospace; font-size: 8.5px; color: #047857;">${customData.pharmacistSign || 'Clinical Pharmacist'}</span>
            </td>
          </tr>
        </tbody>
      </table>
    `;
  };

  // ---------------------------------------------------------------------------
  // PAGE 3/3: SOS & STAT, IV FLUIDS, SPECIMEN SIGN & INSTRUCTIONS
  // ---------------------------------------------------------------------------
  const renderSosRows = () => {
    const rows = [];
    const maxSos = Math.max(8, sosMeds.length);
    for (let i = 0; i < maxSos; i++) {
      const s = sosMeds[i] || {};
      rows.push(`
        <tr style="height: 16px;">
          <td style="border: 1px solid #000; text-align: center; font-size: 8px;">${s.date || ''}</td>
          <td style="border: 1px solid #000; font-weight: bold; font-size: 8.5px; padding-left: 4px;">${(s.name || s.medicineName || '').toUpperCase()}</td>
          <td style="border: 1px solid #000; text-align: center; font-size: 8px;">${s.dose || ''}</td>
          <td style="border: 1px solid #000; text-align: center; font-size: 8px;">${s.route || ''}</td>
          <td style="border: 1px solid #000; font-size: 8px; padding-left: 4px;">${s.indication || ''}</td>
          <td style="border: 1px solid #000; text-align: center; font-size: 8px;">${s.timeToBeGiven || ''}</td>
          <td style="border: 1px solid #000; font-size: 8px; text-align: center;">${s.prescriberName || ''}</td>
          <td style="border: 1px solid #000; font-size: 7.5px; text-align: center;">${s.prescriberSign || ''}</td>
          <td style="border: 1px solid #000; font-size: 8px; text-align: center;">${s.administeredBy || ''}</td>
          <td style="border: 1px solid #000; text-align: center; font-size: 8px;">${s.givenTime || ''}</td>
        </tr>
      `);
    }
    return rows.join('');
  };

  const renderIvFluidsRows = () => {
    const rows = [];
    const maxIv = Math.max(8, ivFluids.length);
    for (let i = 0; i < maxIv; i++) {
      const iv = ivFluids[i] || {};
      const isStopped = iv.status === 'STOPPED' || Boolean(iv.stoppedReason);
      const givenLog = iv.givenLog || iv.slotLogs?.morning || iv.slotLogs?.noon || iv.slotLogs?.evening || iv.slotLogs?.night;
      const givenDisplay = givenLog
        ? `${givenLog.time || ''}${givenLog.nurse ? ` (${givenLog.nurse})` : ''}`
        : (isStopped ? 'Stopped' : '');
      const sessionsText = Array.isArray(iv.infusionSessions) && iv.infusionSessions.length > 0
        ? iv.infusionSessions.map((s: any) => s.stopTime ? `${s.startTime}→${s.stopTime}` : `${s.startTime} (Run)`).join(', ')
        : '';
      const stopDisplay = [
        iv.stopDateTime || iv.stoppedDate || '',
        iv.stopLog?.nurse || iv.stoppedBy ? `(${iv.stopLog?.nurse || iv.stoppedBy})` : ''
      ].filter(Boolean).join(' ');

      rows.push(`
        <tr style="height: 16px; ${isStopped ? 'background: #fff1f2;' : ''}">
          <td style="border: 1px solid #000; font-weight: bold; font-size: 8.5px; padding: 1px 4px;">
            ${isStopped ? `<span style="color: #b91c1c; font-weight: 900;">[STOPPED]</span> ` : ''}
            <span style="${isStopped ? 'text-decoration: line-through; color: #991b1b;' : ''}">${(iv.name || iv.component || '').toUpperCase()}</span>
            ${sessionsText ? `<div style="font-size: 7px; color: #475569; font-weight: normal;">Sessions: ${sessionsText}</div>` : ''}
            ${isStopped && iv.stoppedReason ? `<div style="font-size: 7px; color: #991b1b; font-weight: normal;">Reason: ${iv.stoppedReason}</div>` : ''}
          </td>
          <td style="border: 1px solid #000; text-align: center; font-size: 8px;">${iv.totalVolume || ''}</td>
          <td style="border: 1px solid #000; text-align: center; font-size: 8px;">${iv.rateMlHr || ''}</td>
          <td style="border: 1px solid #000; font-size: 8px; padding-left: 4px;">${iv.additives || ''}</td>
          <td style="border: 1px solid #000; text-align: center; font-size: 7.5px; color: #047857; font-weight: bold;">${givenDisplay}</td>
          <td style="border: 1px solid #000; font-size: 8px; text-align: center;">${iv.prescriberName || ''}</td>
          <td style="border: 1px solid #000; font-size: 7.5px; text-align: center;">${iv.prescriberSign || ''}</td>
          <td style="border: 1px solid #000; font-size: 8px; text-align: center;">${iv.orderReceivedBy || ''}</td>
          <td style="border: 1px solid #000; text-align: center; font-size: 7.5px;">${stopDisplay}</td>
        </tr>
      `);
    }
    return rows.join('');
  };

  const renderSpecimenRows = () => {
    const defaultSigns = [
      { empNo: 'RN-01', name: cleanSeniorNurse, sign: (cleanSeniorNurse.replace(/\(RN\)/i, '').replace(/Staff Nurse/i, 'RN').trim() || 'RN').slice(0, 8).toUpperCase() },
      { empNo: 'RN-02', name: 'Ward Incharge Sister', sign: 'WARD-RN' },
      { empNo: 'DOC-01', name: consultantName, sign: (consultantName.replace(/^Dr\.?\s*/i, '').trim() || 'DOCTOR').slice(0, 8).toUpperCase() }
    ];
    const effectiveSpecimens = specimenSigns.length > 0 ? specimenSigns : defaultSigns;
    const rows = [];
    const maxRows = 6;
    for (let i = 0; i < maxRows; i++) {
      const leftSign = effectiveSpecimens[i] || {};
      const rightSign = effectiveSpecimens[i + maxRows] || {};
      rows.push(`
        <tr style="height: 15px;">
          <td style="border: 1px solid #000; text-align: center; font-size: 8px;">${leftSign.empNo || ''}</td>
          <td style="border: 1px solid #000; font-size: 8px; padding-left: 3px;">${leftSign.name ? `${leftSign.name}` : ''}</td>
          <td style="border: 1px solid #000; font-size: 8px; text-align: center; font-family: monospace; font-weight: bold; color: #047857;">
            ${(i === 0 && (customData.nurseSignImg || customData.seniorNurseSignImg)) ? `<img src="${customData.nurseSignImg || customData.seniorNurseSignImg}" style="max-height: 13px; max-width: 65px; object-fit: contain;" />` : (i === 2 && customData.consultantSignImg) ? `<img src="${customData.consultantSignImg}" style="max-height: 13px; max-width: 65px; object-fit: contain;" />` : (leftSign.sign || '')}
          </td>
          <td style="border: 1px solid #000; text-align: center; font-size: 8px;">${rightSign.empNo || ''}</td>
          <td style="border: 1px solid #000; font-size: 8px; padding-left: 3px;">${rightSign.name ? `${rightSign.name}` : ''}</td>
          <td style="border: 1px solid #000; font-size: 8px; text-align: center; font-family: monospace; font-weight: bold; color: #047857;">${rightSign.sign || ''}</td>
        </tr>
      `);
    }
    return rows.join('');
  };

  return `
    <!DOCTYPE html>
    <html lang="en">
    <head>
      <meta charset="UTF-8">
      <title>RH/012 - DRUG CHART (MAR)</title>
      <style>
        @page {
          size: A4 landscape;
          margin: 5mm;
        }
        * { box-sizing: border-box; }
        body {
          margin: 0;
          padding: 0;
          background: #f1f5f9;
          font-family: Arial, Helvetica, sans-serif;
          color: #000;
          -webkit-print-color-adjust: exact;
          print-color-adjust: exact;
        }
        .page-sheet {
          background: #fff;
          width: 287mm;
          min-height: 200mm;
          margin: 12px auto;
          padding: 5mm 7mm 4mm 7mm;
          border: 1.5px solid #000;
          box-shadow: 0 4px 12px rgba(0,0,0,0.15);
          position: relative;
          display: flex;
          flex-direction: column;
          justify-content: space-between;
          box-sizing: border-box;
        }
        @media print {
          body {
            background: #fff;
            margin: 0;
          }
          .page-sheet {
            box-shadow: none !important;
            margin: 0 !important;
            border: 1.5px solid #000 !important;
            width: 100% !important;
            min-height: 198mm !important;
            page-break-after: always;
            break-after: page;
          }
          .page-sheet:last-child {
            page-break-after: auto;
            break-after: auto;
          }
        }
      </style>
    </head>
    <body>

      <!-- ========================================================= -->
      <!-- PAGE 1/3: SCHEDULED MEDICATIONS (ROWS 1 - 8)              -->
      <!-- ========================================================= -->
      <div class="page-sheet">
        <div>
          ${renderDemographicsBox()}
          <div style="text-align: center; margin: 3px 0 5px 0;">
            <span style="font-size: 15px; font-weight: 900; letter-spacing: 1.5px; text-transform: uppercase;">DRUG CHART</span>
            ${activeSheet > 1 ? `<span style="font-size: 9.5px; font-weight: bold; color: #475569; margin-left: 8px;">(CONTINUATION &bull; SHEET ${activeSheet} &bull; DAYS ${d1Num} - ${d4Num})</span>` : ''}
          </div>
          ${renderScheduledMedsTable(0, 8)}
        </div>
        <div style="display: flex; justify-content: space-between; align-items: center; margin-top: 5px; font-weight: 900; font-size: 11px;">
          <div style="width: 30%;"></div>
          <div style="text-align: center; width: 40%; font-size: 13px; font-weight: 900; letter-spacing: 1px;">RH/012</div>
          <div style="text-align: right; width: 30%; font-size: 9.5px; font-weight: bold;">Page - 1/3</div>
        </div>
      </div>

      <!-- ========================================================= -->
      <!-- PAGE 2/3: CONTINUATION MEDICATIONS (ROWS 9 - 16)          -->
      <!-- ========================================================= -->
      <div class="page-sheet">
        <div>
          ${renderDemographicsBox()}
          <div style="text-align: center; margin: 3px 0 5px 0;">
            <span style="font-size: 15px; font-weight: 900; letter-spacing: 1.5px; text-transform: uppercase;">DRUG CHART (CONTINUATION)</span>
            ${activeSheet > 1 ? `<span style="font-size: 9.5px; font-weight: bold; color: #475569; margin-left: 8px;">&bull; SHEET ${activeSheet} &bull; DAYS ${d1Num} - ${d4Num}</span>` : ''}
          </div>
          ${renderScheduledMedsTable(8, 8)}
        </div>
        <div style="display: flex; justify-content: space-between; align-items: center; margin-top: 5px; font-weight: 900; font-size: 11px;">
          <div style="width: 30%;"></div>
          <div style="text-align: center; width: 40%; font-size: 13px; font-weight: 900; letter-spacing: 1px;">RH/012</div>
          <div style="text-align: right; width: 30%; font-size: 9.5px; font-weight: bold;">Page - 2/3</div>
        </div>
      </div>

      <!-- ========================================================= -->
      <!-- PAGE 3/3: SOS & STAT, IV FLUIDS & NABH SPECIMEN SIGN      -->
      <!-- ========================================================= -->
      <div class="page-sheet">
        <div>
          ${renderDemographicsBox()}
          <div style="text-align: center; margin: 3px 0 5px 0;">
            <span style="font-size: 13px; font-weight: 900; letter-spacing: 1px; text-transform: uppercase;">DRUG CHART &bull; STAT/SOS, IV FLUIDS & SPECIMEN SIGNATURES</span>
          </div>

          <!-- Section 1: SOS & STAT MEDICATION CHART -->
          <div style="background: #e2e8f0; border: 1.5px solid #000; border-bottom: none; font-weight: 900; font-size: 9px; text-align: center; padding: 2.5px; letter-spacing: 0.5px;">
            SOS & STAT MEDICATION CHART
          </div>
          <table style="width: 100%; border: 1.5px solid #000; border-collapse: collapse; font-size: 8px;">
            <thead>
              <tr style="background: #f8fafc; font-weight: bold; text-align: center;">
                <th style="border: 1px solid #000; width: 65px; padding: 2px;">Date</th>
                <th style="border: 1px solid #000; width: 140px; padding: 2px;">NAME OF DRUGS IN CAPITAL</th>
                <th style="border: 1px solid #000; width: 50px; padding: 2px;">Dose</th>
                <th style="border: 1px solid #000; width: 45px; padding: 2px;">Route</th>
                <th style="border: 1px solid #000; width: 120px; padding: 2px;">Indication</th>
                <th style="border: 1px solid #000; width: 75px; padding: 2px;">Time to be given</th>
                <th style="border: 1px solid #000; width: 85px; padding: 2px;">Prescriber Name</th>
                <th style="border: 1px solid #000; width: 70px; padding: 2px;">Prescriber Sign</th>
                <th style="border: 1px solid #000; width: 95px; padding: 2px;">Administered / Verified by</th>
                <th style="border: 1px solid #000; width: 60px; padding: 2px;">Given Time</th>
              </tr>
            </thead>
            <tbody>
              ${renderSosRows()}
            </tbody>
          </table>

          <!-- Section 2: IV FLUIDS & BLOOD PRESCRIPTION -->
          <div style="background: #e2e8f0; border: 1.5px solid #000; border-bottom: none; font-weight: 900; font-size: 9px; text-align: center; padding: 2.5px; letter-spacing: 0.5px; margin-top: 5px;">
            IV FLUIDS & BLOOD PRESCRIPTION
          </div>
          <table style="width: 100%; border: 1.5px solid #000; border-collapse: collapse; font-size: 8px;">
            <thead>
              <tr style="background: #f8fafc; font-weight: bold; text-align: center;">
                <th style="border: 1px solid #000; width: 175px; padding: 2px;">NAME OF THE COMPONENTS</th>
                <th style="border: 1px solid #000; width: 65px; padding: 2px;">TOTAL VOLUME</th>
                <th style="border: 1px solid #000; width: 45px; padding: 2px;">Ml/Hr</th>
                <th style="border: 1px solid #000; width: 85px; padding: 2px;">Additives</th>
                <th style="border: 1px solid #000; width: 75px; padding: 2px;">Given</th>
                <th style="border: 1px solid #000; width: 85px; padding: 2px;">Prescriber Name</th>
                <th style="border: 1px solid #000; width: 65px; padding: 2px;">Prescriber Sign</th>
                <th style="border: 1px solid #000; width: 95px; padding: 2px;">Order Received by</th>
                <th style="border: 1px solid #000; width: 95px; padding: 2px;">Stop Date & Time</th>
              </tr>
            </thead>
            <tbody>
              ${renderIvFluidsRows()}
            </tbody>
          </table>

          <!-- Section 3: SPECIMEN SIGN & INSTRUCTIONS (2 COLUMNS) -->
          <div style="display: flex; gap: 6px; margin-top: 5px;">
            <!-- Left: SPECIMEN SIGN -->
            <div style="width: 50%;">
              <div style="background: #e2e8f0; border: 1.5px solid #000; border-bottom: none; font-weight: 900; font-size: 9px; text-align: center; padding: 2px;">
                SPECIMEN SIGN
              </div>
              <table style="width: 100%; border: 1.5px solid #000; border-collapse: collapse; font-size: 8px;">
                <thead>
                  <tr style="background: #f8fafc; font-weight: bold; text-align: center;">
                    <th style="border: 1px solid #000; width: 35px; padding: 2px;">Emp.No.</th>
                    <th style="border: 1px solid #000; width: 95px; padding: 2px;">Name</th>
                    <th style="border: 1px solid #000; width: 60px; padding: 2px;">Sign</th>
                    <th style="border: 1px solid #000; width: 35px; padding: 2px;">Emp.No.</th>
                    <th style="border: 1px solid #000; width: 95px; padding: 2px;">Name</th>
                    <th style="border: 1px solid #000; width: 60px; padding: 2px;">Sign</th>
                  </tr>
                </thead>
                <tbody>
                  ${renderSpecimenRows()}
                </tbody>
              </table>
            </div>

            <!-- Right: INSTRUCTIONS -->
            <div style="width: 50%;">
              <div style="background: #e2e8f0; border: 1.5px solid #000; border-bottom: none; font-weight: 900; font-size: 9px; text-align: center; padding: 2px;">
                INSTRUCTIONS
              </div>
              <table style="width: 100%; border: 1.5px solid #000; border-collapse: collapse; font-size: 7.8px;">
                <tbody>
                  <tr>
                    <td style="border: 1px solid #000; width: 55%; padding: 3px 5px; vertical-align: top; line-height: 1.4;">
                      <div><strong>OD</strong> - Once a day</div>
                      <div><strong>BD</strong> - 9am, 9pm</div>
                      <div><strong>TDS (IV)</strong> - 6am, 2pm, 9pm</div>
                      <div><strong>TDS (ORAL)</strong> - 9am, 2pm, 9pm</div>
                      <div><strong>q4h</strong> - 6am, 10am, 2pm, 6pm, 10pm, 2am</div>
                      <div><strong>Before Meal</strong> - A/c &bull; <strong>After Meals</strong> - P/c</div>
                      <div><strong>HS</strong> - At bed Time</div>
                    </td>
                    <td style="border: 1px solid #000; width: 45%; padding: 3px 4px; vertical-align: top; line-height: 1.35;">
                      <table style="width: 100%; border-collapse: collapse; font-size: 7.5px;">
                        <tr style="background: #f1f5f9; font-weight: bold;">
                          <td style="border-bottom: 1px solid #000; padding: 1px 3px;">Category</td>
                          <td style="border-bottom: 1px solid #000; padding: 1px 3px; text-align: center;">Colour</td>
                        </tr>
                        <tr>
                          <td style="padding: 2px 3px; font-weight: bold;">Look Alike</td>
                          <td style="padding: 2px 3px; text-align: center;"><span style="background: #dcfce7; color: #166534; font-weight: bold; padding: 1px 4px; border-radius: 2px; border: 0.5px solid #86efac;">Green Colour</span></td>
                        </tr>
                        <tr>
                          <td style="padding: 2px 3px; font-weight: bold;">Sound Alike</td>
                          <td style="padding: 2px 3px; text-align: center;"><span style="background: #fce7f3; color: #9d174d; font-weight: bold; padding: 1px 4px; border-radius: 2px; border: 0.5px solid #f472b6;">Pink Colour</span></td>
                        </tr>
                        <tr>
                          <td style="padding: 2px 3px; font-weight: bold;">High Alert</td>
                          <td style="padding: 2px 3px; text-align: center;"><span style="background: #fee2e2; color: #991b1b; font-weight: bold; padding: 1px 4px; border-radius: 2px; border: 0.5px solid #f87171;">Red Colour</span></td>
                        </tr>
                      </table>
                      <div style="font-size: 7px; color: #475569; font-style: italic; margin-top: 2px; text-align: center;">
                        Kindly highlight as per colour coding by Doctor
                      </div>
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>

          <!-- Section 4: NOTE BOX (NABH MEDICATION SAFETY STANDARD) -->
          <div style="border: 1.5px solid #000; margin-top: 5px; display: flex;">
            <div style="width: 70px; background: #e2e8f0; font-weight: 900; font-size: 13px; display: flex; align-items: center; justify-content: center; border-right: 1.5px solid #000; letter-spacing: 1px;">
              NOTE
            </div>
            <div style="flex: 1; display: flex; font-size: 7.8px; padding: 3px 6px; line-height: 1.35;">
              <div style="width: 50%; padding-right: 6px;">
                <div>* Follow 10 Rights of Medication Administration</div>
                <div>* Avoid Over writing</div>
                <div>* Use Red Pen to write Allergy Column</div>
                <div>* Day of Antibiotic / LMWX to be marked</div>
              </div>
              <div style="width: 50%; border-left: 1px dashed #999; padding-left: 6px;">
                <div>* High Risk High Alert Narcotic - Double check and sign is required</div>
                <div>* Medication reconciliation to be done</div>
                <div>* Home Medication form to be filled by Clinical Pharmacist</div>
                <div>* Consider Drug to Drug and Food to Drug Interaction</div>
              </div>
            </div>
          </div>
        </div>

        <!-- Footer for Page 3 -->
        <div style="display: flex; justify-content: space-between; align-items: center; margin-top: 5px; font-weight: 900; font-size: 11px;">
          <div style="width: 30%;"></div>
          <div style="text-align: center; width: 40%; font-size: 13px; font-weight: 900; letter-spacing: 1px;">RH/012</div>
          <div style="text-align: right; width: 30%; font-size: 9.5px; font-weight: bold;">Page - 3/3</div>
        </div>
      </div>

    </body>
    </html>
  `;
}

// --- RH/012: DRUG CHART (MAR) ---
function generateDrugChartMarBody(ctx: FormPatientContext, custom: any): string {
  const meds: any[] = custom?.medications || [];
  const stoppedMeds = meds.filter((m: any) => m.status === 'STOPPED' || m.stoppedReason);
  const rows = [];
  const maxRows = Math.max(10, meds.length);

  for (let i = 0; i < maxRows; i++) {
    const m = meds[i] || {};
    const isStopped = m.status === 'STOPPED';
    rows.push(`
      <tr style="${isStopped ? 'background: #fff1f2;' : ''}">
        <td style="text-align: center; height: 30px;">${i + 1}</td>
        <td style="font-weight: bold; text-align: left; padding-left: 6px;">
          ${isStopped ? '<span style="color: #b91c1c; font-size: 8px; font-weight: 900; background: #fee2e2; padding: 1px 3px; border-radius: 2px;">STOPPED</span> ' : ''}
          <span style="${isStopped ? 'text-decoration: line-through; color: #991b1b;' : ''}">${m.name || m.medicineName || (i < meds.length ? '-' : '')}</span>
          ${isStopped && m.replacementDrug ? `<div style="font-size: 7.5px; color: #065f46; font-weight: bold;">🔄 Replaced with: ${m.replacementDrug}</div>` : ''}
        </td>
        <td style="text-align: center;">${m.dose || m.dosage || ''}</td>
        <td style="text-align: center;">${m.route || ''}</td>
        <td style="text-align: center; font-weight: bold; font-size: 8.5px; color: #047857;">${m.frequency || ''}</td>
        <td style="text-align: center;">${m.startDate || ''}</td>
        <td style="text-align: center; font-size: 8px;">${m.day1 || ''}</td>
        <td style="text-align: center; font-size: 8px;">${m.day2 || ''}</td>
        <td style="text-align: center; font-size: 8px;">${m.day3 || ''}</td>
        <td style="text-align: center; font-size: 8.5px; font-weight: bold;">${m.nurseSign || ''}</td>
      </tr>
    `);
  }

  return `
    <div style="font-size: 11px; font-weight: bold; margin-bottom: 4px; text-transform: uppercase;">
      MEDICATION ADMINISTRATION RECORD (MAR) / INPATIENT DRUG CHART
    </div>
    <div style="display: flex; justify-content: space-between; font-size: 9px; margin-bottom: 5px; padding: 4px 8px; background: #fee2e2; border: 1px solid #f87171; color: #991b1b;">
      <span><strong>DRUG ALLERGIES:</strong> ${custom?.allergies || ctx.allergies || ''}</span>
      <span><strong>HIGH-ALERT DRUG POLICY:</strong> Mandatory 2-Nurse Bedside Independent Check</span>
    </div>
    <table class="report-table" style="font-size: 9.5px; width: 100%;">
      <thead>
        <tr style="background: #f1f5f9;">
          <th style="width: 30px;">#</th>
          <th>Drug Generic & Brand Name</th>
          <th style="width: 65px;">Dose</th>
          <th style="width: 55px;">Route</th>
          <th style="width: 60px;">Freq</th>
          <th style="width: 70px;">Start Date</th>
          <th style="width: 65px;">Day 1</th>
          <th style="width: 65px;">Day 2</th>
          <th style="width: 65px;">Day 3</th>
          <th style="width: 65px;">Nurse Sign</th>
        </tr>
      </thead>
      <tbody>
        ${rows.join('')}
      </tbody>
    </table>
    ${stoppedMeds.length > 0 ? `
      <div style="margin-top: 10px; border: 1.5px solid #dc2626; border-radius: 4px; overflow: hidden;">
        <div style="background: #fee2e2; color: #991b1b; padding: 4px 8px; font-weight: bold; font-size: 9px; text-transform: uppercase;">
          ⚠️ DISCONTINUED MEDICATIONS & ADVERSE DRUG REACTION LOG ("Othukalana Record")
        </div>
        <table class="report-table" style="font-size: 8.5px; width: 100%; border-top: none;">
          <thead>
            <tr style="background: #fef2f2; color: #991b1b;">
              <th style="width: 25px;">#</th>
              <th>Medication Stopped</th>
              <th style="width: 100px;">Stopped Date & Time</th>
              <th>Reason for Stop / Adverse Reaction</th>
              <th style="width: 160px; color: #065f46;">Replacement Medication Prescribed</th>
              <th style="width: 90px;">Doctor Signature</th>
            </tr>
          </thead>
          <tbody>
            ${stoppedMeds.map((sm: any, idx: number) => `
              <tr>
                <td style="text-align: center; height: 22px;">${idx + 1}</td>
                <td style="font-weight: bold; text-decoration: line-through; color: #b91c1c;">${sm.name} (${sm.dose || ''})</td>
                <td style="text-align: center; font-family: monospace;">${sm.stoppedDate || '-'}</td>
                <td style="padding-left: 4px; color: #7f1d1d; font-weight: 600;">${sm.stoppedReason || 'Adverse reaction / intolerance'}</td>
                <td style="font-weight: bold; color: #065f46; padding-left: 4px;">${sm.replacementDrug ? `🔄 ${sm.replacementDrug}` : '<span style="color:#94a3b8;">None</span>'}</td>
                <td style="text-align: center; font-size: 8px;">${sm.stoppedBy || 'Attending Physician'}</td>
              </tr>
            `).join('')}
          </tbody>
        </table>
      </div>
    ` : ''}
    ${custom?.specialInstructions || custom?.orders || custom?.notes ? `
      <div style="margin-top: 8px; border: 1px solid #cbd5e1; padding: 6px 10px; font-size: 9px; background: #f8fafc;">
        <strong>Special Directives & High-Alert Precautions:</strong> ${custom.specialInstructions || custom.orders || custom.notes}
      </div>
    ` : ''}
  `;
}

// --- RH/013: INTAKE & OUTPUT CHART ---
function generateIntakeOutputChartBody(ctx: FormPatientContext, custom: any): string {
  const defaultEntries = [
    { time: '10:00 AM', oral: '', iv: '', urine: '', drain: '', nurseSign: '' },
    { time: '02:00 PM', oral: '', iv: '', urine: '', drain: '', nurseSign: '' },
    { time: '06:00 PM', oral: '', iv: '', urine: '', drain: '', nurseSign: '' },
    { time: '10:00 PM', oral: '', iv: '', urine: '', drain: '', nurseSign: '' },
    { time: '02:00 AM', oral: '', iv: '', urine: '', drain: '', nurseSign: '' },
    { time: '06:00 AM', oral: '', iv: '', urine: '', drain: '', nurseSign: '' }
  ];
  const entries: any[] = (custom?.entries && custom.entries.length > 0) ? custom.entries : defaultEntries;

  let totalOral = 0;
  let totalIv = 0;
  let totalUrine = 0;
  let totalDrain = 0;

  const rows = entries.map((e: any) => {
    const oralNum = parseFloat(e.oral) || 0;
    const ivNum = parseFloat(e.iv) || 0;
    const urineNum = parseFloat(e.urine) || 0;
    const drainNum = parseFloat(e.drain) || 0;

    totalOral += oralNum;
    totalIv += ivNum;
    totalUrine += urineNum;
    totalDrain += drainNum;

    const rowTotalIn = oralNum + ivNum;
    const rowTotalOut = urineNum + drainNum;
    const rowBalance = rowTotalIn - rowTotalOut;
    const hasData = Boolean(e.oral || e.iv || e.urine || e.drain);

    return `
      <tr>
        <td style="text-align: center; height: 28px; font-weight: bold;">${e.time || '-'}</td>
        <td style="text-align: center;">${e.oral || '-'}</td>
        <td style="text-align: center;">${e.iv || '-'}</td>
        <td style="text-align: center; font-weight: bold; background: #f8fafc;">${hasData ? rowTotalIn : '-'}</td>
        <td style="text-align: center;">${e.urine || '-'}</td>
        <td style="text-align: center;">${e.drain || '-'}</td>
        <td style="text-align: center; font-weight: bold; background: #f8fafc;">${hasData ? rowTotalOut : '-'}</td>
        <td style="text-align: center; font-weight: bold; color: ${rowBalance >= 0 ? '#15803d' : '#b91c1c'};">${hasData ? (rowBalance > 0 ? `+${rowBalance}` : rowBalance) : '-'}</td>
        <td style="text-align: center;">${e.nurseSign || ''}</td>
      </tr>
    `;
  });

  const grandTotalIn = totalOral + totalIv;
  const grandTotalOut = totalUrine + totalDrain;
  const netBalance = grandTotalIn - grandTotalOut;

  return `
    <div style="font-size: 11px; font-weight: bold; margin-bottom: 4px; text-transform: uppercase;">
      24-HOUR FLUID INTAKE & OUTPUT CHART (9:00 AM TO 9:00 AM)
    </div>
    <table class="report-table" style="font-size: 9.5px; width: 100%;">
      <thead>
        <tr style="background: #f1f5f9;">
          <th rowspan="2" style="width: 75px;">Time Slot</th>
          <th colspan="3">FLUID INTAKE (ml)</th>
          <th colspan="3">FLUID OUTPUT (ml)</th>
          <th rowspan="2" style="width: 70px;">Balance (ml)</th>
          <th rowspan="2" style="width: 65px;">Nurse Sign</th>
        </tr>
        <tr style="background: #f8fafc; font-size: 8.5px;">
          <th>Oral / RT</th>
          <th>IV Fluids</th>
          <th>Total In</th>
          <th>Urine</th>
          <th>Drain/Vom</th>
          <th>Total Out</th>
        </tr>
      </thead>
      <tbody>
        ${rows.join('')}
        <tr style="background: #f1f5f9; font-weight: bold;">
          <td style="text-align: center; height: 28px;">24h TOTAL</td>
          <td style="text-align: center;">${totalOral || '-'}</td>
          <td style="text-align: center;">${totalIv || '-'}</td>
          <td style="text-align: center; background: #e2e8f0;">${grandTotalIn || '-'}</td>
          <td style="text-align: center;">${totalUrine || '-'}</td>
          <td style="text-align: center;">${totalDrain || '-'}</td>
          <td style="text-align: center; background: #e2e8f0;">${grandTotalOut || '-'}</td>
          <td style="text-align: center; font-size: 10px; color: ${netBalance >= 0 ? '#15803d' : '#b91c1c'};">${grandTotalIn || grandTotalOut ? (netBalance > 0 ? `+${netBalance}` : netBalance) : '-'}</td>
          <td style="text-align: center;">${grandTotalIn || grandTotalOut ? 'Verified' : ''}</td>
        </tr>
      </tbody>
    </table>
    ${custom?.fluidRestriction || custom?.orders || custom?.notes ? `
      <div style="margin-top: 8px; border: 1px solid #cbd5e1; padding: 6px 10px; font-size: 9px; background: #f8fafc;">
        <strong>Fluid Directive:</strong> ${custom.fluidRestriction || ''} ${custom.orders || custom.notes || ''}
      </div>
    ` : ''}
  `;
}

// --- RH/014: BLOOD SUGAR MONITORING ---
function generateBloodSugarMonitoringBody(ctx: FormPatientContext, custom: any): string {
  const defaultReadings = [
    { timing: 'Fasting (F)', time: '', sugar: '', insulinType: '', dose: '', site: '', nurseSign: '' },
    { timing: 'Post Breakfast (PP)', time: '', sugar: '', insulinType: '', dose: '', site: '', nurseSign: '' },
    { timing: 'Pre Lunch', time: '', sugar: '', insulinType: '', dose: '', site: '', nurseSign: '' },
    { timing: 'Post Lunch', time: '', sugar: '', insulinType: '', dose: '', site: '', nurseSign: '' },
    { timing: 'Pre Dinner', time: '', sugar: '', insulinType: '', dose: '', site: '', nurseSign: '' },
    { timing: 'Post Dinner', time: '', sugar: '', insulinType: '', dose: '', site: '', nurseSign: '' },
    { timing: 'Bedtime', time: '', sugar: '', insulinType: '', dose: '', site: '', nurseSign: '' }
  ];
  const readings: any[] = (custom?.readings && custom.readings.length > 0) ? custom.readings : defaultReadings;

  const rows = readings.map((r: any) => {
    const sugarNum = parseFloat(r.sugar);
    let sugarColor = '#0f172a';
    if (!isNaN(sugarNum)) {
      if (sugarNum < 70) sugarColor = '#dc2626; font-weight: bold;';
      else if (sugarNum > 180) sugarColor = '#dc2626; font-weight: bold;';
      else sugarColor = '#15803d; font-weight: bold;';
    }
    return `
      <tr>
        <td style="text-align: center; height: 28px;">${r.date || ctx.date || ''}</td>
        <td style="text-align: center;">${r.time || '--:--'}</td>
        <td style="padding-left: 6px;"><strong>${r.timing || ''}</strong></td>
        <td style="text-align: center; color: ${sugarColor}">${r.sugar ? `${r.sugar} mg/dL` : '--'}</td>
        <td style="text-align: center;">${r.insulinType || '-'}</td>
        <td style="text-align: center; font-weight: bold;">${r.dose ? `${r.dose} U` : '--'}</td>
        <td style="text-align: center;">${r.site || '-'}</td>
        <td style="text-align: center;">${r.givenBy || r.nurseSign || '—'}${r.isBilled ? '<br><span style="font-size: 7.5px; color: #047857; font-weight: bold;">[Billed & Stock Deducted]</span>' : ''}</td>
      </tr>
    `;
  });

  return `
    <div style="font-size: 11px; font-weight: bold; margin-bottom: 4px; text-transform: uppercase;">
      DIABETIC BLOOD GLUCOSE MONITORING & INSULIN ADMINISTRATION CHART
    </div>
    <table class="report-table" style="font-size: 9.5px; width: 100%;">
      <thead>
        <tr style="background: #f1f5f9;">
          <th style="width: 70px;">Date</th>
          <th style="width: 60px;">Time</th>
          <th style="width: 120px;">Meal Timing</th>
          <th style="width: 90px;">Blood Sugar</th>
          <th style="width: 90px;">Insulin Type</th>
          <th style="width: 70px;">Dose</th>
          <th style="width: 80px;">Site</th>
          <th>Given By (Doctor / Nurse)</th>
        </tr>
      </thead>
      <tbody>
        ${rows.join('')}
      </tbody>
    </table>
    ${custom?.targetBloodSugar || custom?.slidingScale || custom?.notes || custom?.orders ? `
      <div style="margin-top: 8px; border: 1px solid #cbd5e1; padding: 6px 10px; font-size: 9px; background: #f8fafc;">
        <strong>Target BG Range & Directives:</strong> ${custom.targetBloodSugar ? `Target: ${custom.targetBloodSugar}. ` : ''} ${custom.slidingScale || custom.notes || custom.orders || ''}
      </div>
    ` : ''}
  `;
}

// --- RH/030: SERIAL DIAGNOSTIC & LAB RESULTS DOSSIER ---
function generateInvestigationsDossierBody(ctx: FormPatientContext, custom: any): string {
  const tests: any[] = Array.isArray(custom?.tests) ? custom.tests : (Array.isArray(custom?.investigations) ? custom.investigations : []);

  return `
    <div style="font-size: 9.5px; line-height: 1.4;">
      <div style="background: #0f172a; color: #fff; padding: 4px 8px; font-weight: bold; font-size: 10px; margin-bottom: 6px; display: flex; justify-content: space-between; align-items: center;">
        <span>SERIAL DIAGNOSTIC & CLINICAL LABORATORY INVESTIGATIONS DOSSIER (NABH IMS.5)</span>
        <span style="font-size: 8.5px; font-weight: normal; opacity: 0.9;">Total Tests: ${tests.length}</span>
      </div>

      <table class="standard-table" style="font-size: 9px; width: 100%; border-collapse: collapse; margin-bottom: 12px;">
        <thead>
          <tr style="background: #f1f5f9; color: #0f172a; border-bottom: 1.5px solid #000;">
            <th style="width: 5%; text-align: center; padding: 5px;">#</th>
            <th style="width: 12%; text-align: center; padding: 5px;">Date</th>
            <th style="width: 28%; text-align: left; padding: 5px;">Investigation / Test Name</th>
            <th style="width: 14%; text-align: center; padding: 5px;">Department</th>
            <th style="width: 21%; text-align: left; padding: 5px;">Result / Findings</th>
            <th style="width: 10%; text-align: center; padding: 5px;">Status</th>
            <th style="width: 10%; text-align: center; padding: 5px;">Ref Range</th>
          </tr>
        </thead>
        <tbody>
          ${tests.length === 0 ? `
            <tr>
              <td colspan="7" style="text-align: center; padding: 18px; color: #64748b; font-style: italic;">
                No diagnostic test results recorded yet. Tests ordered in Initial Medical Exam (RH/006) or Doctor Rounds will automatically populate here.
              </td>
            </tr>
          ` : tests.map((t: any, idx: number) => {
            const isVerified = t.status === 'VERIFIED' || t.status === 'COMPLETED';
            const isCritical = t.status === 'CRITICAL ALERT';
            const statusColor = isCritical ? '#dc2626; font-weight: bold;' : (isVerified ? '#16a34a; font-weight: bold;' : '#d97706; font-weight: bold;');
            return `
              <tr style="border-bottom: 1px solid #cbd5e1; ${idx % 2 === 0 ? 'background: #f8fafc;' : 'background: #fff;'}">
                <td style="text-align: center; padding: 5px;">${idx + 1}</td>
                <td style="text-align: center; padding: 5px; font-family: monospace;">${t.date || ctx.date || ''}</td>
                <td style="padding: 5px; font-weight: bold; color: #0f172a;">
                  ${t.testName || t.name || ''}
                  ${t.orderedBy ? `<div style="font-size: 8px; font-weight: normal; color: #64748b;">Ordered by: ${t.orderedBy}</div>` : ''}
                </td>
                <td style="text-align: center; padding: 5px; font-size: 8.5px; color: #475569;">${t.department || t.category || 'Laboratory'}</td>
                <td style="padding: 5px; font-weight: 600; color: #047857;">${t.result || 'Pending evaluation'}</td>
                <td style="text-align: center; padding: 5px; font-size: 8.5px; color: ${statusColor}">[ ${t.status || 'PENDING'} ]</td>
                <td style="text-align: center; padding: 5px; font-size: 8px; color: #64748b; font-family: monospace;">${t.normalRange || t.range || 'Normal'}</td>
              </tr>
            `;
          }).join('')}
        </tbody>
      </table>

      <div style="margin-top: 25px; display: grid; grid-template-columns: 1fr 1fr; gap: 20px; font-size: 9.5px;">
        <div style="border-top: 1px dashed #64748b; padding-top: 4px; text-align: center;">
          <strong>Laboratory Technician / Radiographer Signature</strong><br>
          <span style="font-size: 8px; color: #64748b;">Specimen Processed & Machine Calibration Checked</span>
        </div>
        <div style="border-top: 1px dashed #64748b; padding-top: 4px; text-align: center;">
          <strong>Consultant Pathologist / Radiologist / Attending Doctor</strong><br>
          <span style="font-size: 8px; color: #64748b;">Clinical Correlation & Quality Assurance Verified</span>
        </div>
      </div>
    </div>
  `;
}

function generateGenericFormBody(formDef: FormDefinition, ctx: FormPatientContext, custom: any, sigs: any): string {
  const c = custom || {};

  // Extract structured entries from custom data
  const skipKeys = new Set(['notes', 'orders', 'completedBy', 'doctorName', 'parsedData', 'updatedAt', 'createdAt', 'id', 'admissionId', 'patientId', 'uhid', 'formCode', 'formTitle', 'status']);
  const structuredEntries = Object.entries(c).filter(([k, v]) => !skipKeys.has(k) && typeof v !== 'object' && v !== '' && v !== undefined && v !== null);

  const formatKeyName = (str: string) => {
    return str
      .replace(/([A-Z])/g, ' $1')
      .replace(/_/g, ' ')
      .replace(/^\w/, (ch) => ch.toUpperCase())
      .trim();
  };

  return `
    <div style="border: 1px solid #000; padding: 12px; min-height: 380px;">
      <h3 style="margin-top: 0; font-size: 12px; text-transform: uppercase;">${formDef.title}</h3>
      <p style="font-size: 11px; color: #444; margin-bottom: 10px;">${formDef.description}</p>
      
      ${structuredEntries.length > 0 ? `
        <table class="standard-table" style="margin-bottom: 12px;">
          <tbody>
            ${structuredEntries.map(([k, v]) => `
              <tr>
                <td style="width: 35%; font-weight: bold; background: #f8fafc; font-size: 10px;">${formatKeyName(k)}</td>
                <td style="font-size: 10.5px; font-weight: 600;">${typeof v === 'boolean' ? (v ? '[X] YES / CONFIRMED' : '[ ] NO') : v}</td>
              </tr>
            `).join('')}
          </tbody>
        </table>
      ` : ''}

      <div style="margin: 12px 0; border-top: 1px dashed #666; padding-top: 10px;">
        <div style="margin-bottom: 6px;"><strong>Clinical Findings & Observation:</strong></div>
        ${c.notes ? `
          <div style="font-size: 11px; white-space: pre-wrap; line-height: 1.6; background: #fafafa; border: 1px solid #e2e8f0; padding: 10px; font-family: monospace;">${c.notes}</div>
        ` : `
          <div class="fill-full"></div>
          <div class="fill-full"></div>
          <div class="fill-full"></div>
        `}
      </div>

      <div style="margin: 12px 0; border-top: 1px dashed #666; padding-top: 10px;">
        <div style="margin-bottom: 6px;"><strong>Doctor Orders / Action Taken:</strong></div>
        ${c.orders ? `
          <div style="font-size: 11px; white-space: pre-wrap; line-height: 1.6; background: #fafafa; border: 1px solid #e2e8f0; padding: 10px; font-family: monospace;">${c.orders}</div>
        ` : `
          <div class="fill-full"></div>
          <div class="fill-full"></div>
        `}
      </div>
    </div>

    <div class="signatures-container" style="margin-top: 30px;">
      <div class="signature-box">
        <div style="height:28px; display:flex; align-items:center; justify-content:center; font-weight:bold; font-size:11px;">
          ${c.completedBy || 'Staff Nurse'}
        </div>
        <div class="sig-label">Signature of Staff Nurse</div>
      </div>
      <div class="signature-box">
        <div style="height:28px; display:flex; align-items:center; justify-content:center; font-weight:bold; font-size:11px;">
          ${c.doctorName || 'Duty Medical Officer'}
        </div>
        <div class="sig-label">Signature of Medical Officer</div>
      </div>
      <div class="signature-box">
        <div style="height:28px; display:flex; align-items:center; justify-content:center; font-weight:bold; font-size:11px;">
          ${ctx.consultantName || 'Consultant Doctor'}
        </div>
        <div class="sig-label">Signature of Consultant Doctor</div>
      </div>
    </div>
  `;
}

/**
 * Client-side print trigger
 */
export function printStandardHospitalForm(options: GeneratedPrintOptions): void {
  const html = generateStandardHospitalFormHtml(options);
  const printWin = window.open('', '_blank', 'width=900,height=950');
  if (!printWin) {
    alert('Please allow popups to generate and print standard hospital forms.');
    return;
  }
  printWin.document.open();
  printWin.document.write(html);
  printWin.document.close();
  printWin.focus();
  setTimeout(() => {
    printWin.print();
  }, 350);
}

