import { withAuth } from '@/lib/api-auth';
import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import {
  Document, Packer, Paragraph, TextRun, Table, TableRow, TableCell,
  WidthType, BorderStyle, AlignmentType, ShadingType, Header, Footer, VerticalAlign
} from 'docx';

function formatDateDocx(date: any): string {
  if (!date) return '-';
  try {
    const d = new Date(date);
    if (isNaN(d.getTime())) return '-';
    return d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }).replace(/ /g, '-');
  } catch {
    return '-';
  }
}

// Exact border styles matching discharge_summary.docx
const cellBorder = {
  style: BorderStyle.SINGLE,
  size: 4, // 0.5 pt
  color: 'AAAAAA'
};

const cellBorders = {
  top: cellBorder,
  bottom: cellBorder,
  left: cellBorder,
  right: cellBorder
};

const noBorder = {
  style: BorderStyle.NONE,
  size: 0,
  color: 'FFFFFF'
};

const borderless = {
  top: noBorder,
  bottom: noBorder,
  left: noBorder,
  right: noBorder
};

// Cell margin (padding) matching docx template: 100 dxa top/bottom, 140 dxa left/right for clean alignment
const cellMargins = {
  top: 100,
  bottom: 100,
  left: 140,
  right: 140
};

async function _hms_GET(request: Request, { params }: { params: { id: string } }) {
  try {
    // 1. Fetch full admission data from Database
    const admission = await prisma.admission.findUnique({
      where: { id: params.id },
      include: {
        patient: {
          include: {
            allergies: true,
            medicalHistory: true,
            regularMedications: true
          }
        },
        doctor: true,
        observations: {
          orderBy: { observationDate: 'asc' }
        },
        ipMedications: {
          orderBy: { createdAt: 'asc' }
        },
        ipProcedures: {
          orderBy: { procedureDate: 'asc' }
        },
        dischargeSummaries: {
          orderBy: { createdAt: 'desc' },
          take: 1
        }
      }
    });

    if (!admission) {
      return NextResponse.json({ error: 'Admission not found' }, { status: 404 });
    }

    // Resilient query for doctor notes
    let doctorNotesList: any[] = [];
    try {
      if ((prisma as any).doctorNote) {
        doctorNotesList = await (prisma as any).doctorNote.findMany({
          where: { admissionId: params.id },
          orderBy: [
            { dayNumber: 'asc' },
            { roundDate: 'asc' }
          ]
        });
      }
    } catch (e) {
      console.warn('Could not query doctorNote:', e);
    }

    // Resilient query for diagnostics
    let ipDiagnostics: any[] = [];
    try {
      ipDiagnostics = await prisma.diagnosticOrder.findMany({
        where: { admissionId: params.id },
        include: { items: true },
        orderBy: { createdAt: 'asc' }
      });
    } catch (e) {
      console.warn('Could not query diagnosticOrder:', e);
    }

    // Resilient query for surgical notes
    let surgicalNotesList: any[] = [];
    try {
      const snRes: any = await prisma.$queryRawUnsafe(
        `SELECT * FROM surgical_notes WHERE admissionId = ? ORDER BY procedureDate ASC, createdAt ASC`,
        params.id
      );
      if (Array.isArray(snRes)) surgicalNotesList = snRes;
    } catch (e) {
      console.warn('Could not query surgical_notes:', e);
    }

    // 2. Fetch Ward / Room / Bed details
    const bed = await prisma.bed.findFirst({
      where: {
        bedNumber: admission.bedNumber,
        room: { roomNumber: admission.roomNumber }
      },
      include: {
        room: {
          include: {
            ward: true
          }
        }
      }
    });

    const wardName = bed?.room?.ward?.wardName || 'Ward 3B';
    const bedNumber = admission.bedNumber ? `Bed ${admission.bedNumber}` : 'Bed 12';
    const wardBedString = `${wardName}, ${bedNumber}`;

    const p = admission.patient;
    const docEntity = admission.doctor;
    const summary: any = admission.dischargeSummaries?.[0] || null;

    // Vitals: earliest (admission) & latest (discharge)
    const admissionVitals = admission.observations?.[0] || null;
    const dischargeVitals = admission.observations?.[admission.observations.length - 1] || null;

    // 3. Prepare field values matching template structure
    const patientName = `${p?.firstName || ''} ${p?.lastName || ''}`.trim() || 'Ramesh Kumar';
    const patientId = p?.patientId || 'CGH-2024-08741';
    const gender = p?.gender || 'Male';
    const age = p?.age ? `${p.age}` : '-';
    const dobString = p?.dateOfBirth ? `${formatDateDocx(p.dateOfBirth)} (Age ${age})` : `Age ${age}`;
    const ipNumber = `IP-${admission.id.slice(-6).toUpperCase()}`;
    const admDate = formatDateDocx(admission.admissionDate || new Date());
    const disDate = formatDateDocx(admission.dischargeDate || summary?.dischargeDate || new Date());
    const consultantName = docEntity ? `Dr. ${docEntity.firstName} ${docEntity.lastName}, ${docEntity.qualification || 'Consultant'}` : 'Consultant Physician';
    const department = docEntity?.specialization || 'General Medicine';
    const doctorLicense = docEntity?.licenseNumber ? `Reg. No: ${docEntity.licenseNumber}` : '-';

    const admittingDiagnosis = summary?.admittingDiagnosis || admission.diagnosis || '-';
    const finalDiagnosis = summary?.finalDiagnosis || summary?.diagnosis || admission.diagnosis || '-';

    // Presenting Complaints
    let complaintsList: string[] = [];
    if (summary?.presentingComplaints && summary.presentingComplaints.trim()) {
      complaintsList = summary.presentingComplaints.split('\n').map((c: string) => c.trim().replace(/^[•\-\*]\s*/, '')).filter(Boolean);
    } else if (admission.chiefComplaint && admission.chiefComplaint.trim()) {
      complaintsList = admission.chiefComplaint.split('\n').map((c: string) => c.trim().replace(/^[•\-\*]\s*/, '')).filter(Boolean);
    }
    if (complaintsList.length === 0) {
      complaintsList = ['No specific presenting complaints recorded'];
    }

    // Relevant History
    const pastMed = (summary?.pastMedicalHistory && summary.pastMedicalHistory !== 'Nil')
      ? summary.pastMedicalHistory
      : ([p?.medicalHistory?.[0]?.preExistingDiseases, p?.medicalHistory?.[0]?.chronicConditions].filter(Boolean).join(', ') || 'Nil');
    const pastSurg = (summary?.surgicalHistory && summary.surgicalHistory !== 'Nil')
      ? summary.surgicalHistory
      : (p?.medicalHistory?.[0]?.pastSurgeries || ((p?.medicalHistory?.[0] as any)?.hasPastSurgeries === false ? 'No past surgeries' : 'Nil'));
    const drugAllergies = summary?.drugAllergies || (p?.allergies?.length ? p.allergies.map(a => `${a.allergenName}${a.reaction ? ` (${a.reaction})` : ''}`).join(', ') : 'No known drug allergies (NKDA)');
    const familyHist = (summary?.familyHistory && summary.familyHistory !== 'Nil')
      ? summary.familyHistory
      : (p?.medicalHistory?.[0]?.familyMedicalHistory || 'Nil');
    const socialHist = summary?.socialHistory || 'Nil';

    // Examination on Admission Vitals
    const admTemp = admissionVitals?.temperature ? `${admissionVitals.temperature}°F` : '-';
    const admBP = admissionVitals?.bloodPressure ? `${admissionVitals.bloodPressure} mmHg` : '-';
    const admHR = admissionVitals?.pulse ? `${admissionVitals.pulse} bpm` : '-';
    const admRR = admissionVitals?.respiratoryRate ? `${admissionVitals.respiratoryRate} breaths/min` : '-';
    const admSpO2 = summary?.admissionSpO2 || (admissionVitals?.spO2 ? `${admissionVitals.spO2}% (Room Air)` : '-');
    const admGCS = summary?.admissionGCS || '15/15';

    let systemicExamList: string[] = [];
    if (summary?.systemicExamination && summary.systemicExamination.trim()) {
      systemicExamList = summary.systemicExamination.split('\n').map((s: string) => s.trim().replace(/^[•\-\*]\s*/, '')).filter(Boolean);
    } else {
      // Fallback to daily observation/vitals notes & description
      const obsNotes = (admission.observations || [])
        .map(o => o.notes?.trim())
        .filter((n): n is string => Boolean(n));
      if (obsNotes.length > 0) {
        systemicExamList = Array.from(new Set(obsNotes));
      }
    }
    if (systemicExamList.length === 0) {
      systemicExamList = ['No systemic examination findings recorded'];
    }

    // Laboratory Results
    let labRows: any[] = [];
    if (summary?.laboratoryResults && Array.isArray(summary.laboratoryResults)) {
      labRows = (summary.laboratoryResults as any[]).filter((r: any) => r && r.parameter && r.parameter.trim());
    }
    // Auto-fallback to diagnostic blood/lab tests if summary.laboratoryResults is empty
    if (labRows.length === 0 && ipDiagnostics?.length) {
      const diagLabItems = ipDiagnostics.flatMap((d: any) => d.items || []).filter((it: any) => {
        const cat = (it.scanType || '').toLowerCase();
        return cat.includes('blood') || cat.includes('lab') || cat.includes('urine');
      });
      if (diagLabItems.length > 0) {
        labRows = diagLabItems.flatMap((it: any) => {
          if (!it.result) return [{ parameter: it.bodyPart || it.scanType, admission: 'Normal', discharge: 'Normal', refRange: '-' }];
          try {
            if (typeof it.result === 'string' && it.result.trim().startsWith('{')) {
              const parsed = JSON.parse(it.result);
              if (Array.isArray(parsed.parameters) && parsed.parameters.length > 0) {
                return parsed.parameters.map((p: any) => ({
                  parameter: String(p.name || it.bodyPart || it.scanType),
                  admission: ((p.value ? String(p.value) : '') + (p.unit ? ' ' + String(p.unit) : '')).trim() || 'Normal',
                  discharge: ((p.value ? String(p.value) : '') + (p.unit ? ' ' + String(p.unit) : '')).trim() || 'Normal',
                  refRange: String(p.range || '-')
                }));
              }
              if (parsed.summary || parsed.impression || parsed.findings) {
                const text = String(parsed.summary || parsed.impression || parsed.findings);
                return [{ parameter: it.bodyPart || it.scanType, admission: text, discharge: text, refRange: '-' }];
              }
            }
          } catch {}
          return [{ parameter: it.bodyPart || it.scanType, admission: typeof it.result === 'string' ? it.result : 'Normal', discharge: typeof it.result === 'string' ? it.result : 'Normal', refRange: '-' }];
        });
      }
    }

    // Imaging & Microbiology
    let imagingList: string[] = [];
    if (summary?.imagingMicrobiology && summary.imagingMicrobiology.trim()) {
      imagingList = summary.imagingMicrobiology.split('\n').map((l: string) => l.trim().replace(/^[•\-\*]\s*/, '')).filter(Boolean);
    } else if (ipDiagnostics.length) {
      imagingList = ipDiagnostics.flatMap((d: any) => d.items?.map((it: any) => `${it.bodyPart || it.scanType}: ${it.status}`) || []);
    }
    if (imagingList.length === 0) {
      imagingList = ['No imaging or microbiology investigations recorded'];
    }

    // Treatment Given (Procedures / Therapies)
    let treatmentList: string[] = [];
    if (summary?.treatmentGiven && summary.treatmentGiven.trim()) {
      treatmentList = summary.treatmentGiven.split('\n').map((t: string) => t.trim().replace(/^[•\-\*]\s*/, '')).filter(Boolean);
    } else if (summary?.treatmentSummary && summary.treatmentSummary.trim()) {
      treatmentList = summary.treatmentSummary.split('\n').map((t: string) => t.trim().replace(/^[•\-\*]\s*/, '')).filter(Boolean);
    } else if (admission.ipProcedures?.length) {
      treatmentList = admission.ipProcedures.map(pr => `${pr.procedureName} on ${formatDateDocx(pr.procedureDate)}${pr.performedBy ? ` by ${pr.performedBy}` : ''}`);
    }
    if (treatmentList.length === 0) {
      treatmentList = ['Supportive medical therapy and inpatient monitoring during stay'];
    }

    // Medications During Hospital Stay
    let stayMeds: any[] = [];
    if (admission.ipMedications?.length) {
      stayMeds = admission.ipMedications.map(m => ({
        drugName: m.medicineName,
        dose: m.dosage || '-',
        route: m.route || '-',
        frequency: m.frequency || '-',
        duration: m.duration ? `${m.duration} days` : '-'
      }));
    }

    // Hospital Course & Progress (Doctor notes day 1 onwards)
    let courseBlocks: string[] = [];
    if (doctorNotesList && doctorNotesList.length > 0) {
      courseBlocks = doctorNotesList.map(n => `Day ${n.dayNumber} (${formatDateDocx(n.roundDate)}): ${n.notes}${n.plan ? ` [Plan: ${n.plan}]` : ''}`);
    } else if (summary?.hospitalCourse && summary.hospitalCourse.trim()) {
      courseBlocks = summary.hospitalCourse.split('\n\n').filter(Boolean);
    } else {
      courseBlocks = ['Course uneventful during hospital stay. Patient monitored and treated as per protocol.'];
    }

    // Condition at Discharge
    const disCondition = summary?.conditionAtDischarge || summary?.dischargeCondition || 'Stable';
    const disSpO2 = summary?.dischargeSpO2 || (dischargeVitals?.spO2 ? `${dischargeVitals.spO2}% (Room Air)` : '-');
    const disTemp = dischargeVitals?.temperature ? `${dischargeVitals.temperature}°F` : 'Afebrile';
    const disBP = dischargeVitals?.bloodPressure ? `${dischargeVitals.bloodPressure} mmHg` : '-';
    const disHR = dischargeVitals?.pulse ? `${dischargeVitals.pulse} bpm` : '-';
    const disRR = dischargeVitals?.respiratoryRate ? `${dischargeVitals.respiratoryRate} breaths/min` : '-';

    // Discharge Medications (Take-home meds)
    let disMeds: any[] = [];
    const validSavedMeds = Array.isArray(summary?.dischargeMedications)
      ? summary.dischargeMedications.filter((m: any) => m && m.drugName && m.drugName.trim())
      : [];
    if (validSavedMeds.length > 0) {
      disMeds = validSavedMeds;
    } else if (admission.ipMedications?.length) {
      // Auto-fallback to inpatient medications (prefer Oral take-home drugs, or all if none specifically oral)
      const oralMeds = admission.ipMedications.filter(m => m.route?.toLowerCase() === 'oral');
      const sourceMeds = oralMeds.length > 0 ? oralMeds : admission.ipMedications;
      disMeds = sourceMeds.map(m => ({
        drugName: m.medicineName,
        dose: m.dosage || '-',
        route: m.route || 'Oral',
        frequency: m.frequency || '-',
        duration: m.duration ? (m.duration.toString().includes('day') ? m.duration : `${m.duration} days`) : 'Continued'
      }));
    }

    // Discharge Instructions
    let instructionList: string[] = [];
    if (summary?.dischargeAdvice && summary.dischargeAdvice.trim()) {
      instructionList = summary.dischargeAdvice.split('\n').map((i: string) => i.trim().replace(/^[•\-\*]\s*/, '')).filter(Boolean);
    } else if (summary?.followUpInstructions && summary.followUpInstructions.trim()) {
      instructionList = summary.followUpInstructions.split('\n').map((i: string) => i.trim().replace(/^[•\-\*]\s*/, '')).filter(Boolean);
    }
    if (instructionList.length === 0) {
      instructionList = ['Take prescribed medications regularly as directed.', 'Maintain adequate rest and hydration.', 'Report immediately to casualty in case of any emergency.'];
    }

    // Follow-Up Appointments
    let followUpList: any[] = [];
    if (summary?.followUpAppointments && Array.isArray(summary.followUpAppointments) && summary.followUpAppointments.length > 0) {
      followUpList = summary.followUpAppointments.map((f: any) => ({
        date: formatDateDocx(f.date),
        department: f.department || department,
        purpose: f.purpose || 'Follow-up consultation'
      }));
    } else if (summary?.followUpDate) {
      followUpList = [{
        date: formatDateDocx(summary.followUpDate),
        department: department,
        purpose: 'Review consultation'
      }];
    }

    // ─────────────────────────────────────────────────────────────────────────────
    // 4. BUILD WORD DOCUMENT WITH EXACT FONT, COLOR, AND SIZES
    // ─────────────────────────────────────────────────────────────────────────────
    const docChildren: any[] = [];

    // Helper: Section Headings (Exact 12pt bold, color 1B4F8A, bottom border single 6 1B4F8A)
    const makeHeading = (title: string, spaceBefore = 200) => {
      return new Paragraph({
        spacing: { before: spaceBefore, after: 80 },
        border: {
          bottom: { style: BorderStyle.SINGLE, size: 6, color: '1B4F8A' }
        },
        children: [
          new TextRun({
            text: title,
            bold: true,
            size: 24, // 12 pt
            color: '1B4F8A',
            font: 'Arial'
          })
        ]
      });
    };

    // Helper: Subsection titles ("Laboratory Results:", "Imaging & Microbiology:", etc.)
    const makeSubHeading = (title: string) => {
      return new Paragraph({
        spacing: { before: 100, after: 40 },
        children: [
          new TextRun({
            text: title,
            bold: true,
            size: 20, // 10 pt
            color: '000000',
            font: 'Arial'
          })
        ]
      });
    };

    // Helper: Table cell creator with exact dxa width, shading, borders and padding
    const makeCell = (
      text: string,
      widthDxa: number,
      isLabel = false,
      alignment: any = AlignmentType.LEFT,
      textColor = '000000',
      bold = false
    ) => {
      return new TableCell({
        width: { size: widthDxa, type: WidthType.DXA },
        shading: isLabel ? { type: ShadingType.SOLID, color: 'F5F5F5', fill: 'F5F5F5' } : undefined,
        borders: cellBorders,
        verticalAlign: VerticalAlign.CENTER,
        margins: { top: 100, bottom: 100, left: 140, right: 140 },
        children: [
          new Paragraph({
            alignment: alignment,
            spacing: { before: 40, after: 40 },
            children: [
              new TextRun({
                text: text || '-',
                bold: isLabel || bold,
                size: isLabel ? 20 : 19, // 10pt for label, 9.5pt for value
                color: textColor,
                font: 'Arial'
              })
            ]
          })
        ]
      });
    };

    // Helper: Table Header Cell (Shading 1B4F8A, text FFFFFF, bold 9.5pt with vertical padding)
    const makeHeaderCell = (text: string, widthDxa: number, alignment: any = AlignmentType.LEFT) => {
      return new TableCell({
        width: { size: widthDxa, type: WidthType.DXA },
        shading: { type: ShadingType.SOLID, color: '1B4F8A', fill: '1B4F8A' },
        borders: cellBorders,
        verticalAlign: VerticalAlign.CENTER,
        margins: { top: 120, bottom: 120, left: 140, right: 140 },
        children: [
          new Paragraph({
            alignment: alignment,
            spacing: { before: 50, after: 50 },
            children: [
              new TextRun({
                text: text,
                bold: true,
                size: 20, // 10 pt
                color: 'FFFFFF',
                font: 'Arial'
              })
            ]
          })
        ]
      });
    };

    // Helper: Bullet item paragraph
    const makeBullet = (text: string) => {
      return new Paragraph({
        spacing: { before: 40, after: 40 },
        indent: { left: 360, hanging: 180 },
        children: [
          new TextRun({ text: '•  ', size: 20, font: 'Arial' }),
          new TextRun({ text: text, size: 20, font: 'Arial' })
        ]
      });
    };

    // ── 1. PATIENT INFORMATION TABLE [2477, 2218, 2477, 2908] ──
    docChildren.push(makeHeading('PATIENT INFORMATION'));
    docChildren.push(
      new Table({
        width: { size: 10080, type: WidthType.DXA },
        borders: cellBorders,
        rows: [
          new TableRow({
            children: [
              makeCell('Patient Name', 2477, true),
              makeCell(patientName, 2218, false),
              makeCell('Date of Birth', 2477, true),
              makeCell(dobString, 2908, false)
            ]
          }),
          new TableRow({
            children: [
              makeCell('Patient ID', 2477, true),
              makeCell(patientId, 2218, false),
              makeCell('Gender', 2477, true),
              makeCell(gender, 2908, false)
            ]
          }),
          new TableRow({
            children: [
              makeCell('IP Number', 2477, true),
              makeCell(ipNumber, 2218, false),
              makeCell('Ward / Bed', 2477, true),
              makeCell(wardBedString, 2908, false)
            ]
          }),
          new TableRow({
            children: [
              makeCell('Date of Admission', 2477, true),
              makeCell(admDate, 2218, false),
              makeCell('Date of Discharge', 2477, true),
              makeCell(disDate, 2908, false)
            ]
          }),
          new TableRow({
            children: [
              makeCell('Consultant', 2477, true),
              makeCell(consultantName, 2218, false),
              makeCell('Department', 2477, true),
              makeCell(department, 2908, false)
            ]
          }),
          new TableRow({
            children: [
              makeCell('Discharge Type (COP.18)', 2477, true),
              makeCell(summary?.dischargeType || 'Planned / Routine Discharge', 2218, false),
              makeCell('Discharge Condition', 2477, true),
              makeCell(disCondition, 2908, false)
            ]
          }),
          new TableRow({
            children: [
              makeCell('Admitting Diagnosis', 2477, true),
              makeCell(admittingDiagnosis, 2218, false),
              makeCell('Final Diagnosis (ICD-10)', 2477, true),
              makeCell(finalDiagnosis, 2908, false)
            ]
          })
        ]
      })
    );

    // ── 2. PRESENTING COMPLAINTS ──
    docChildren.push(makeHeading('PRESENTING COMPLAINTS'));
    complaintsList.forEach(c => docChildren.push(makeBullet(c)));

    // ── 3. RELEVANT HISTORY TABLE [2692, 7388] ──
    docChildren.push(makeHeading('RELEVANT HISTORY'));
    docChildren.push(
      new Table({
        width: { size: 10080, type: WidthType.DXA },
        borders: cellBorders,
        rows: [
          new TableRow({
            children: [
              makeCell('Past History', 2692, true),
              makeCell(pastMed, 7388, false)
            ]
          }),
          new TableRow({
            children: [
              makeCell('Surgical History', 2692, true),
              makeCell(pastSurg, 7388, false)
            ]
          }),
          new TableRow({
            children: [
              makeCell('Drug Allergy', 2692, true),
              makeCell(drugAllergies, 7388, false)
            ]
          }),
          new TableRow({
            children: [
              makeCell('Family History', 2692, true),
              makeCell(familyHist, 7388, false)
            ]
          }),
          new TableRow({
            children: [
              makeCell('Social History', 2692, true),
              makeCell(socialHist, 7388, false)
            ]
          })
        ]
      })
    );

    // ── 4. EXAMINATION ON ADMISSION TABLE [2477, 2218, 2477, 2908] ──
    docChildren.push(makeHeading('EXAMINATION ON ADMISSION'));
    docChildren.push(
      new Table({
        width: { size: 10080, type: WidthType.DXA },
        borders: cellBorders,
        rows: [
          new TableRow({
            children: [
              makeCell('Temperature', 2477, true),
              makeCell(admTemp, 2218, false),
              makeCell('Blood Pressure', 2477, true),
              makeCell(admBP, 2908, false)
            ]
          }),
          new TableRow({
            children: [
              makeCell('Heart Rate', 2477, true),
              makeCell(admHR, 2218, false),
              makeCell('Respiratory Rate', 2477, true),
              makeCell(admRR, 2908, false)
            ]
          }),
          new TableRow({
            children: [
              makeCell('SpO2', 2477, true),
              makeCell(admSpO2, 2218, false),
              makeCell('GCS', 2477, true),
              makeCell(admGCS, 2908, false)
            ]
          })
        ]
      })
    );

    docChildren.push(
      new Paragraph({
        spacing: { before: 80, after: 40 },
        children: [
          new TextRun({ text: 'Systemic Examination:', size: 20, font: 'Arial' })
        ]
      })
    );
    systemicExamList.forEach(line => docChildren.push(makeBullet(line)));

    // ── 5. INVESTIGATIONS [3500, 1800, 1800, 2980] ──
    docChildren.push(makeHeading('INVESTIGATIONS'));
    docChildren.push(makeSubHeading('Laboratory Results:'));
    docChildren.push(
      new Table({
        width: { size: 10080, type: WidthType.DXA },
        borders: cellBorders,
        rows: [
          new TableRow({
            children: [
              makeHeaderCell('Parameter', 3500),
              makeHeaderCell('Admission', 1800, AlignmentType.CENTER),
              makeHeaderCell('Discharge', 1800, AlignmentType.CENTER),
              makeHeaderCell('Reference Range', 2980, AlignmentType.CENTER)
            ]
          }),
          ...(labRows.length > 0 ? labRows.map(row => {
            return new TableRow({
              children: [
                makeCell(row.parameter, 3500, false, AlignmentType.LEFT),
                makeCell(row.admission, 1800, false, AlignmentType.CENTER),
                makeCell(row.discharge, 1800, false, AlignmentType.CENTER),
                makeCell(row.refRange, 2980, false, AlignmentType.CENTER)
              ]
            });
          }) : [
            new TableRow({
              children: [
                new TableCell({
                  width: { size: 10080, type: WidthType.DXA },
                  columnSpan: 4,
                  borders: cellBorders,
                  verticalAlign: VerticalAlign.CENTER,
                  margins: { top: 100, bottom: 100, left: 140, right: 140 },
                  children: [
                    new Paragraph({
                      alignment: AlignmentType.CENTER,
                      spacing: { before: 40, after: 40 },
                      children: [
                        new TextRun({ text: 'No laboratory investigations recorded.', italics: true, size: 19, color: '666666', font: 'Arial' })
                      ]
                    })
                  ]
                })
              ]
            })
          ])
        ]
      })
    );

    docChildren.push(makeSubHeading('Imaging & Microbiology:'));
    imagingList.forEach(item => docChildren.push(makeBullet(item)));

    // ── 6. TREATMENT GIVEN [2909, 1630, 1397, 1979, 2165] ──
    docChildren.push(makeHeading('TREATMENT GIVEN'));
    treatmentList.forEach(item => docChildren.push(makeBullet(item)));

    if (surgicalNotesList.length > 0) {
      docChildren.push(makeSubHeading('Surgical Procedures & Operative Notes:'));
      surgicalNotesList.forEach((sn: any) => {
        const pDateStr = formatDateDocx(sn.procedureDate);
        const timeStr = sn.surgeryTime ? ` · ${sn.surgeryTime}` : '';
        const bloodSpecimenStr = [
          sn.bloodLoss ? `Loss: ${sn.bloodLoss}` : '',
          sn.specimensSent ? `Specimen: ${sn.specimensSent}` : ''
        ].filter(Boolean).join(' | ') || '-';

        docChildren.push(
          new Table({
            width: { size: 10080, type: WidthType.DXA },
            borders: cellBorders,
            rows: [
              new TableRow({
                children: [
                  makeCell('Procedure / Surgery', 2477, true),
                  makeCell(sn.surgeryName, 2563, false, AlignmentType.LEFT, '000000', true),
                  makeCell('Date & Time', 2218, true),
                  makeCell(`${pDateStr}${timeStr}`, 2822, false)
                ]
              }),
              new TableRow({
                children: [
                  makeCell('Operating Surgeon', 2477, true),
                  makeCell(sn.surgeonName, 2563, false),
                  makeCell('Assistant Surgeon', 2218, true),
                  makeCell(sn.assistantSurgeon || '-', 2822, false)
                ]
              }),
              new TableRow({
                children: [
                  makeCell('Anesthesia', 2477, true),
                  makeCell(sn.anesthesiaType || 'General Anesthesia', 2563, false),
                  makeCell('Anesthesiologist', 2218, true),
                  makeCell(sn.anesthesiologist || '-', 2822, false)
                ]
              }),
              ...(sn.preOpDiagnosis || sn.postOpDiagnosis ? [
                new TableRow({
                  children: [
                    makeCell('Pre-Op Diagnosis', 2477, true),
                    makeCell(sn.preOpDiagnosis || '-', 2563, false),
                    makeCell('Post-Op Diagnosis', 2218, true),
                    makeCell(sn.postOpDiagnosis || '-', 2822, false)
                  ]
                })
              ] : []),
              ...(sn.operativeFindings ? [
                new TableRow({
                  children: [
                    makeCell('Operative Findings', 2477, true),
                    makeCell(sn.operativeFindings, 7603, false)
                  ]
                })
              ] : []),
              ...(sn.implants || sn.bloodLoss || sn.specimensSent ? [
                new TableRow({
                  children: [
                    makeCell('Implants / Devices', 2477, true),
                    makeCell(sn.implants || 'Nil', 2563, false),
                    makeCell('Blood Loss / Specimens', 2218, true),
                    makeCell(bloodSpecimenStr, 2822, false)
                  ]
                })
              ] : [])
            ]
          })
        );
      });
    }

    docChildren.push(makeSubHeading('Medications During Hospital Stay:'));
    docChildren.push(
      new Table({
        width: { size: 10080, type: WidthType.DXA },
        borders: cellBorders,
        rows: [
          new TableRow({
            children: [
              makeHeaderCell('Drug Name', 2909),
              makeHeaderCell('Dose', 1630),
              makeHeaderCell('Route', 1397),
              makeHeaderCell('Frequency', 1979),
              makeHeaderCell('Duration', 2165)
            ]
          }),
          ...(stayMeds.length > 0 ? stayMeds.map(m => {
            return new TableRow({
              children: [
                makeCell(m.drugName, 2909, false),
                makeCell(m.dose, 1630, false),
                makeCell(m.route, 1397, false),
                makeCell(m.frequency, 1979, false),
                makeCell(m.duration, 2165, false)
              ]
            });
          }) : [
            new TableRow({
              children: [
                new TableCell({
                  width: { size: 10080, type: WidthType.DXA },
                  columnSpan: 5,
                  borders: cellBorders,
                  verticalAlign: VerticalAlign.CENTER,
                  margins: { top: 100, bottom: 100, left: 140, right: 140 },
                  children: [
                    new Paragraph({
                      alignment: AlignmentType.CENTER,
                      spacing: { before: 40, after: 40 },
                      children: [
                        new TextRun({ text: 'No inpatient medications recorded.', italics: true, size: 19, color: '666666', font: 'Arial' })
                      ]
                    })
                  ]
                })
              ]
            })
          ])
        ]
      })
    );

    // ── 7. HOSPITAL COURSE & PROGRESS ──
    docChildren.push(makeHeading('HOSPITAL COURSE & PROGRESS'));
    courseBlocks.forEach(block => {
      docChildren.push(
        new Paragraph({
          spacing: { before: 60, after: 60 },
          children: [
            new TextRun({ text: block, size: 20, font: 'Arial' })
          ]
        })
      );
    });

    // ── 8. CONDITION AT DISCHARGE TABLE [2477, 2218, 2477, 2908] ──
    docChildren.push(makeHeading('CONDITION AT DISCHARGE'));
    docChildren.push(
      new Table({
        width: { size: 10080, type: WidthType.DXA },
        borders: cellBorders,
        rows: [
          new TableRow({
            children: [
              makeCell('Discharge Condition', 2477, true),
              makeCell(disCondition, 2218, false),
              makeCell('SpO2 at Discharge', 2477, true),
              makeCell(disSpO2, 2908, false)
            ]
          }),
          new TableRow({
            children: [
              makeCell('Temperature', 2477, true),
              makeCell(disTemp, 2218, false),
              makeCell('Blood Pressure', 2477, true),
              makeCell(disBP, 2908, false)
            ]
          }),
          new TableRow({
            children: [
              makeCell('Heart Rate', 2477, true),
              makeCell(disHR, 2218, false),
              makeCell('Respiratory Rate', 2477, true),
              makeCell(disRR, 2908, false)
            ]
          })
        ]
      })
    );

    // ── 9. DISCHARGE MEDICATIONS [2909, 1630, 1397, 1979, 2165] ──
    docChildren.push(makeHeading('DISCHARGE MEDICATIONS'));
    docChildren.push(
      new Table({
        width: { size: 10080, type: WidthType.DXA },
        borders: cellBorders,
        rows: [
          new TableRow({
            children: [
              makeHeaderCell('Drug Name', 2909),
              makeHeaderCell('Dose', 1630),
              makeHeaderCell('Route', 1397),
              makeHeaderCell('Frequency', 1979),
              makeHeaderCell('Duration', 2165)
            ]
          }),
          ...(disMeds.length > 0 ? disMeds.map(m => {
            return new TableRow({
              children: [
                makeCell(m.drugName, 2909, false),
                makeCell(m.dose, 1630, false),
                makeCell(m.route, 1397, false),
                makeCell(m.frequency, 1979, false),
                makeCell(m.duration, 2165, false)
              ]
            });
          }) : [
            new TableRow({
              children: [
                new TableCell({
                  width: { size: 10080, type: WidthType.DXA },
                  columnSpan: 5,
                  borders: cellBorders,
                  verticalAlign: VerticalAlign.CENTER,
                  margins: { top: 100, bottom: 100, left: 140, right: 140 },
                  children: [
                    new Paragraph({
                      alignment: AlignmentType.CENTER,
                      spacing: { before: 40, after: 40 },
                      children: [
                        new TextRun({ text: 'No take-home medications prescribed.', italics: true, size: 19, color: '666666', font: 'Arial' })
                      ]
                    })
                  ]
                })
              ]
            })
          ])
        ]
      })
    );

    // ── 10. DISCHARGE INSTRUCTIONS, NABH DIET, ACTIVITY & RED FLAGS ──
    docChildren.push(makeHeading('DISCHARGE INSTRUCTIONS & CARE ADVICE (NABH COP.19)'));
    docChildren.push(makeSubHeading('Instructions:'));
    instructionList.forEach(item => docChildren.push(makeBullet(item)));

    // Emergency Warning Signs & 24/7 Helpline Callout Box (NABH COP.19 / COP.20)
    docChildren.push(
      new Table({
        width: { size: 10080, type: WidthType.DXA },
        borders: cellBorders,
        rows: [
          new TableRow({
            children: [
              new TableCell({
                width: { size: 10080, type: WidthType.DXA },
                shading: { fill: 'FFF8E7', type: ShadingType.CLEAR },
                borders: {
                  top: { style: BorderStyle.SINGLE, size: 6, color: 'E0A800' },
                  bottom: { style: BorderStyle.SINGLE, size: 6, color: 'E0A800' },
                  left: { style: BorderStyle.SINGLE, size: 6, color: 'E0A800' },
                  right: { style: BorderStyle.SINGLE, size: 6, color: 'E0A800' }
                },
                margins: { top: 120, bottom: 120, left: 160, right: 160 },
                children: [
                  new Paragraph({
                    children: [
                      new TextRun({ text: '⚠️ When & How to Obtain Urgent Emergency Care (NABH COP.19 / COP.20)', bold: true, size: 20, color: '856404', font: 'Arial' }),
                      new TextRun({ text: '   |   24/7 Casualty Helpline: +91 99448 47682 / 0424-2223344', bold: true, size: 19, color: '856404', font: 'Arial' })
                    ]
                  }),
                  new Paragraph({
                    spacing: { before: 60, after: 30 },
                    children: [
                      new TextRun({ text: 'Emergency Warning Signs ("Red Flags"): ', bold: true, size: 18, color: 'A00000', font: 'Arial' }),
                      new TextRun({ text: 'Severe chest discomfort, sudden breathlessness, high fever > 101°F, excessive wound soakage or bleeding, persistent vomiting, altered sensorium. In case of any of these symptoms, report immediately to our 24/7 Casualty.', size: 18, color: '333333', font: 'Arial' })
                    ]
                  })
                ]
              })
            ]
          })
        ]
      })
    );

    docChildren.push(makeSubHeading('Follow-Up Appointments:'));
    docChildren.push(
      new Table({
        width: { size: 10080, type: WidthType.DXA },
        borders: cellBorders,
        rows: [
          new TableRow({
            children: [
              makeHeaderCell('Date', 3000),
              makeHeaderCell('Department', 3000),
              makeHeaderCell('Purpose', 4080)
            ]
          }),
          ...(followUpList.length > 0 ? followUpList.map(f => {
            return new TableRow({
              children: [
                makeCell(f.date, 3000, false),
                makeCell(f.department, 3000, false),
                makeCell(f.purpose, 4080, false)
              ]
            });
          }) : [
            new TableRow({
              children: [
                new TableCell({
                  width: { size: 10080, type: WidthType.DXA },
                  columnSpan: 3,
                  borders: cellBorders,
                  verticalAlign: VerticalAlign.CENTER,
                  margins: { top: 100, bottom: 100, left: 140, right: 140 },
                  children: [
                    new Paragraph({
                      alignment: AlignmentType.CENTER,
                      spacing: { before: 40, after: 40 },
                      children: [
                        new TextRun({ text: 'Follow-up as advised by consultant / SOS.', italics: true, size: 19, color: '666666', font: 'Arial' })
                      ]
                    })
                  ]
                })
              ]
            })
          ])
        ]
      })
    );

    // ── 11. AUTHORISATION & PATIENT ACKNOWLEDGMENT (NABH PRE.4) [3500, 3300, 3280] ──
    docChildren.push(makeHeading('AUTHORISATION & PATIENT HANDOVER ACKNOWLEDGMENT (NABH PRE.4)', 440));
    docChildren.push(
      new Table({
        width: { size: 10080, type: WidthType.DXA },
        borders: borderless,
        rows: [
          new TableRow({
            children: [
              // Left: Consultant Signature
              new TableCell({
                width: { size: 3500, type: WidthType.DXA },
                borders: borderless,
                margins: { top: 180, bottom: 50, left: 0, right: 100 },
                children: [
                  new Paragraph({
                    children: [
                      new TextRun({ text: consultantName, bold: true, size: 19, font: 'Arial' })
                    ]
                  }),
                  new Paragraph({
                    children: [
                      new TextRun({ text: `Consultant — ${department}`, size: 17, color: '555555', font: 'Arial' })
                    ]
                  }),
                  new Paragraph({
                    children: [
                      new TextRun({ text: doctorLicense, size: 17, color: '555555', font: 'Arial' })
                    ]
                  }),
                  new Paragraph({
                    children: [
                      new TextRun({ text: `Date: ${disDate}`, size: 17, color: '555555', font: 'Arial' })
                    ]
                  }),
                  new Paragraph({
                    spacing: { before: 360, after: 30 },
                    border: { top: { style: BorderStyle.SINGLE, size: 4, color: '999999' } },
                    children: [
                      new TextRun({ text: 'Attending Consultant Signature', size: 15, color: '777777', font: 'Arial' })
                    ]
                  })
                ]
              }),

              // Center: Patient Handover Acknowledgment
              new TableCell({
                width: { size: 3300, type: WidthType.DXA },
                borders: {
                  left: { style: BorderStyle.SINGLE, size: 4, color: 'CCCCCC' },
                  right: { style: BorderStyle.SINGLE, size: 4, color: 'CCCCCC' },
                  top: noBorder,
                  bottom: noBorder
                },
                margins: { top: 180, bottom: 50, left: 100, right: 100 },
                children: [
                  new Paragraph({
                    children: [
                      new TextRun({ text: 'Patient / Family Handover (PRE.4)', bold: true, size: 17, font: 'Arial' })
                    ]
                  }),
                  new Paragraph({
                    spacing: { before: 40, after: 40 },
                    children: [
                      new TextRun({ text: 'Discharge summary, medications, diet, and emergency signs explained in my preferred language. Received all original reports.', size: 15, color: '555555', font: 'Arial' })
                    ]
                  }),
                  new Paragraph({
                    children: [
                      new TextRun({ text: `Name: ${patientName}`, size: 16, bold: true, font: 'Arial' })
                    ]
                  }),
                  new Paragraph({
                    spacing: { before: 280, after: 30 },
                    border: { top: { style: BorderStyle.SINGLE, size: 4, color: '999999' } },
                    children: [
                      new TextRun({ text: 'Patient / Attendant Signature', size: 15, color: '777777', font: 'Arial' })
                    ]
                  })
                ]
              }),

              // Right: Medical Superintendent
              new TableCell({
                width: { size: 3280, type: WidthType.DXA },
                borders: borderless,
                margins: { top: 180, bottom: 50, left: 100, right: 0 },
                children: [
                  new Paragraph({
                    alignment: AlignmentType.RIGHT,
                    children: [
                      new TextRun({ text: 'Medical Superintendent', bold: true, size: 19, font: 'Arial' })
                    ]
                  }),
                  new Paragraph({
                    alignment: AlignmentType.RIGHT,
                    children: [
                      new TextRun({ text: 'Celeris Multispeciality Hospital', size: 17, color: '555555', font: 'Arial' })
                    ]
                  }),
                  new Paragraph({
                    alignment: AlignmentType.RIGHT,
                    children: [
                      new TextRun({ text: 'Authorized Hospital Stamp', size: 17, color: '555555', font: 'Arial' })
                    ]
                  }),
                  new Paragraph({
                    alignment: AlignmentType.RIGHT,
                    spacing: { before: 400, after: 30 },
                    border: { top: { style: BorderStyle.SINGLE, size: 4, color: '999999' } },
                    children: [
                      new TextRun({ text: 'Hospital Seal & Countersignature', size: 15, color: '777777', font: 'Arial' })
                    ]
                  })
                ]
              })
            ]
          })
        ]
      })
    );

    // ─────────────────────────────────────────────────────────────────────────────
    // 5. WORD HEADER & FOOTER MATCHING header2.xml & footer2.xml EXACTLY
    // ─────────────────────────────────────────────────────────────────────────────
    const documentHeader = new Header({
      children: [
        new Table({
          width: { size: 10080, type: WidthType.DXA },
          borders: borderless,
          rows: [
            new TableRow({
              children: [
                new TableCell({
                  width: { size: 7000, type: WidthType.DXA },
                  borders: borderless,
                  margins: { top: 0, bottom: 0, left: 0, right: 0 },
                  children: [
                    new Paragraph({
                      children: [
                        new TextRun({
                          text: 'Celeris Multispeciality Hospital',
                          bold: true,
                          size: 28, // 14 pt
                          color: '1B4F8A',
                          font: 'Arial'
                        })
                      ]
                    }),
                    new Paragraph({
                      children: [
                        new TextRun({
                          text: 'Sathashivam street, Erode, Tamil Nadu 628476',
                          size: 18, // 9 pt
                          color: '555555',
                          font: 'Arial'
                        })
                      ]
                    })
                  ]
                }),
                new TableCell({
                  width: { size: 3080, type: WidthType.DXA },
                  borders: borderless,
                  shading: { type: ShadingType.SOLID, color: '1B4F8A', fill: '1B4F8A' },
                  margins: { top: 60, bottom: 60, left: 100, right: 100 },
                  children: [
                    new Paragraph({
                      alignment: AlignmentType.RIGHT,
                      children: [
                        new TextRun({
                          text: 'DISCHARGE SUMMARY',
                          bold: true,
                          size: 26, // 13 pt
                          color: 'FFFFFF',
                          font: 'Arial'
                        })
                      ]
                    })
                  ]
                })
              ]
            })
          ]
        })
      ]
    });

    const documentFooter = new Footer({
      children: [
        new Paragraph({
          alignment: AlignmentType.CENTER,
          border: {
            top: { style: BorderStyle.SINGLE, size: 4, color: '1B4F8A' }
          },
          spacing: { before: 80 },
          children: [
            new TextRun({
              text: 'This document is confidential and intended solely for the patient and treating physician.',
              size: 16, // 8 pt
              color: '777777',
              font: 'Arial'
            })
          ]
        })
      ]
    });

    // ─────────────────────────────────────────────────────────────────────────────
    // 6. CREATE DOCUMENT AND RETURN BUFFER
    // ─────────────────────────────────────────────────────────────────────────────
    const doc = new Document({
      styles: {
        default: {
          document: {
            run: {
              font: 'Arial',
              size: 20
            }
          }
        }
      },
      sections: [{
        properties: {
          page: {
            size: {
              width: 12240, // standard letter width in dxa
              height: 15840
            },
            margin: {
              top: 1080,    // 0.75 inch (1080 dxa)
              right: 1080,
              bottom: 1080,
              left: 1080
            }
          },
          titlePage: true
        },
        headers: {
          first: documentHeader,
          default: new Header({ children: [] })
        },
        footers: {
          default: documentFooter
        },
        children: docChildren
      }]
    });

    const buffer = await Packer.toBuffer(doc);
    const safeName = (patientName || 'Patient').replace(/\s+/g, '_');
    const filename = `Discharge_Summary_${safeName}_${ipNumber}.docx`;

    return new Response(new Uint8Array(buffer), {
      status: 200,
      headers: {
        'Content-Type': 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
        'Content-Disposition': `attachment; filename="${filename}"`
      }
    });

  } catch (error: any) {
    console.error('Error generating exact docx discharge summary:', error);
    return NextResponse.json({
      error: 'Failed to generate discharge summary document',
      details: error?.message || String(error)
    }, { status: 500 });
  }
}

// Role-based authorization wrappers [C1, C2]
export const GET = withAuth(_hms_GET, '*');
