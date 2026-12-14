'use client';

import React from 'react';
import { Activity, Heart, X } from 'lucide-react';

export function formatDocxDate(date: any): string {
  if (!date) return '-';
  try {
    const d = new Date(date);
    if (isNaN(d.getTime())) return '-';
    return d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
  } catch {
    return '-';
  }
}

export function parseLabItemResults(it: any) {
  if (!it.result) {
    return [{
      parameter: it.bodyPart || it.scanType,
      admission: 'Normal',
      discharge: 'Normal',
      refRange: '-'
    }];
  }
  try {
    if (typeof it.result === 'string' && it.result.trim().startsWith('{')) {
      const parsed = JSON.parse(it.result);
      if (Array.isArray(parsed.parameters) && parsed.parameters.length > 0) {
        return parsed.parameters.map((p: any) => ({
          parameter: String(p.name || it.bodyPart || it.scanType),
          admission: `${p.value || ''} ${p.unit || ''}`.trim() || 'Normal',
          discharge: `${p.value || ''} ${p.unit || ''}`.trim() || 'Normal',
          refRange: String(p.range || '-')
        }));
      }
      if (parsed.summary || parsed.impression || parsed.findings) {
        const text = String(parsed.summary || parsed.impression || parsed.findings);
        return [{
          parameter: it.bodyPart || it.scanType,
          admission: text,
          discharge: text,
          refRange: '-'
        }];
      }
    }
  } catch {}
  return [{
    parameter: it.bodyPart || it.scanType,
    admission: typeof it.result === 'string' ? it.result : 'Normal',
    discharge: typeof it.result === 'string' ? it.result : 'Normal',
    refRange: '-'
  }];
}

function cleanReportText(val: any): string {
  if (!val) return '';
  return String(val)
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/(div|p|li)>/gi, '\n')
    .replace(/<[^>]+>/g, '')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

export interface DischargeReportContentProps {
  admission: any;
  admissionId: string;
  summary: any;
  meds: any[];
  diagnostics: any[];
  procedures: any[];
  vitals: any[];
  doctorNotes: any[];
  surgicalNotes: any[];
  latestVital: any;
  admissionVital: any;
  allDiagItems: any[];
}

export default function DischargeReportContent({
  admission,
  admissionId,
  summary,
  meds,
  diagnostics,
  procedures,
  vitals,
  doctorNotes,
  surgicalNotes,
  latestVital,
  admissionVital,
  allDiagItems,
}: {
  admission: any;
  admissionId: string;
  summary: any;
  meds: any[];
  diagnostics: any[];
  procedures: any[];
  vitals: any[];
  doctorNotes: any[];
  surgicalNotes: any[];
  latestVital: any;
  admissionVital: any;
  allDiagItems: any[];
}) {
  const dischargeTypeLabel =
    summary.dischargeType === 'LAMA' ? 'LAMA (Left Against Medical Advice)'
    : summary.dischargeType === 'DAMA' ? 'DAMA (Discharge Against Medical Advice)'
    : summary.dischargeType === 'TRANSFERRED' ? 'Transferred / Referred to Higher Center'
    : summary.dischargeType === 'ABSCONDED' ? 'Patient Absconded'
    : summary.dischargeType === 'EXPIRED' ? 'Expired (Death Summary)'
    : 'Planned / Routine Discharge';

  return (
    <>
      {/* Exact Header: Celeris Multispeciality Hospital + DISCHARGE SUMMARY Badge */}
      <div id="discharge-report-header" className="flex justify-between items-start mb-4 pb-2 border-b-2 border-[#1B4F8A]">
        <div>
          <h1 className="text-xl font-bold text-[#1B4F8A] leading-tight" style={{ fontFamily: 'Arial, sans-serif' }}>
            Celeris Multispeciality Hospital
          </h1>
          <p className="text-[#555555] text-[9pt] mt-0.5" style={{ fontFamily: 'Arial, sans-serif' }}>
            Sathashivam street, Erode, Tamil Nadu 628476 · Ph: 0424-2223344 · 24/7 Casualty: +91 99448 47682
          </p>
        </div>
        <div
          className="bg-[#1B4F8A] text-white px-5 py-2 font-bold text-[11pt] tracking-wider uppercase text-center"
          style={{ fontFamily: 'Arial, sans-serif' }}
        >
          DISCHARGE SUMMARY
        </div>
      </div>

      <div className="space-y-3">
        {/* 1. PATIENT INFORMATION & NABH DISCHARGE CLASSIFICATION */}
        <section>
          <div data-pdf-block="true">
            <h2 className="text-[#1B4F8A] font-bold text-[11pt] uppercase border-b-[1.5px] border-[#1B4F8A] pb-0.5 mb-1.5 tracking-wide flex justify-between items-center">
              <span>PATIENT INFORMATION</span>
              <span className="text-[8.5pt] font-normal text-slate-500 normal-case">NABH IMS.3 / COP.18</span>
            </h2>
            <table className="w-full border-collapse border border-[#AAAAAA] text-[9pt]">
              <tbody>
                <tr>
                  <td className="border border-[#AAAAAA] bg-[#F5F5F5] font-bold text-black px-2 py-1 w-[24.5%]">Patient Name</td>
                  <td className="border border-[#AAAAAA] text-black font-semibold px-2 py-1 w-[22%]">{admission?.patient?.firstName} {admission?.patient?.lastName}</td>
                  <td className="border border-[#AAAAAA] bg-[#F5F5F5] font-bold text-black px-2 py-1 w-[24.5%]">Date of Birth</td>
                  <td className="border border-[#AAAAAA] text-black px-2 py-1 w-[29%]">
                    {admission?.patient?.dateOfBirth ? `${formatDocxDate(admission.patient.dateOfBirth)} (Age ${admission?.patient?.age ?? '-'})` : (admission?.patient?.age ? `Age ${admission.patient.age}` : '-')}
                  </td>
                </tr>
                <tr>
                  <td className="border border-[#AAAAAA] bg-[#F5F5F5] font-bold text-black px-2 py-1">Patient ID (UHID)</td>
                  <td className="border border-[#AAAAAA] text-black font-mono px-2 py-1">{admission?.patient?.patientId || '-'}</td>
                  <td className="border border-[#AAAAAA] bg-[#F5F5F5] font-bold text-black px-2 py-1">Gender</td>
                  <td className="border border-[#AAAAAA] text-black px-2 py-1">{admission?.patient?.gender || '-'}</td>
                </tr>
                <tr>
                  <td className="border border-[#AAAAAA] bg-[#F5F5F5] font-bold text-black px-2 py-1">IP Number</td>
                  <td className="border border-[#AAAAAA] text-black font-mono px-2 py-1">{admission?.ipNumber || `IP-${admissionId.slice(-6).toUpperCase()}`}</td>
                  <td className="border border-[#AAAAAA] bg-[#F5F5F5] font-bold text-black px-2 py-1">Ward / Bed</td>
                  <td className="border border-[#AAAAAA] text-black px-2 py-1">
                    {admission?.ward?.wardName || '-'}, Bed {admission?.bedNumber || '-'}
                  </td>
                </tr>
                <tr>
                  <td className="border border-[#AAAAAA] bg-[#F5F5F5] font-bold text-black px-2 py-1">Date of Admission</td>
                  <td className="border border-[#AAAAAA] text-black px-2 py-1">{formatDocxDate(admission?.admissionDate)}</td>
                  <td className="border border-[#AAAAAA] bg-[#F5F5F5] font-bold text-black px-2 py-1">Date of Discharge</td>
                  <td className="border border-[#AAAAAA] text-black px-2 py-1">{formatDocxDate(admission?.dischargeDate || (summary as any)?.dischargeDate || new Date())}</td>
                </tr>
                <tr>
                  <td className="border border-[#AAAAAA] bg-[#F5F5F5] font-bold text-black px-2 py-1">Consultant</td>
                  <td className="border border-[#AAAAAA] text-black px-2 py-1">
                    Dr. {admission?.doctor?.firstName || ''} {admission?.doctor?.lastName || ''}{admission?.doctor?.qualification ? `, ${admission.doctor.qualification}` : ''}
                  </td>
                  <td className="border border-[#AAAAAA] bg-[#F5F5F5] font-bold text-black px-2 py-1">Department</td>
                  <td className="border border-[#AAAAAA] text-black px-2 py-1">{admission?.doctor?.specialization || 'General Medicine'}</td>
                </tr>
                <tr>
                  <td className="border border-[#AAAAAA] bg-[#F5F5F5] font-bold text-black px-2 py-1">Discharge Type (COP.18)</td>
                  <td className="border border-[#AAAAAA] text-black font-bold px-2 py-1">
                    {dischargeTypeLabel}
                  </td>
                  <td className="border border-[#AAAAAA] bg-[#F5F5F5] font-bold text-black px-2 py-1">Discharge Condition</td>
                  <td className="border border-[#AAAAAA] text-black font-semibold px-2 py-1">
                    {summary.conditionAtDischarge || 'Stable'}
                  </td>
                </tr>
                <tr>
                  <td className="border border-[#AAAAAA] bg-[#F5F5F5] font-bold text-black px-2 py-1">Admitting Diagnosis</td>
                  <td className="border border-[#AAAAAA] text-black px-2 py-1 whitespace-pre-line">{cleanReportText(summary.admittingDiagnosis || admission?.diagnosis) || '-'}</td>
                  <td className="border border-[#AAAAAA] bg-[#F5F5F5] font-bold text-black px-2 py-1">Final Diagnosis (ICD-10)</td>
                  <td className="border border-[#AAAAAA] text-black font-bold px-2 py-1 whitespace-pre-line">{cleanReportText(summary.diagnosis || admission?.diagnosis) || '-'}</td>
                </tr>
              </tbody>
            </table>
          </div>
        </section>

        {/* 2. PRESENTING COMPLAINTS */}
        <section>
          <div data-pdf-block="true">
            <h2 className="text-[#1B4F8A] font-bold text-[11pt] uppercase border-b-[1.5px] border-[#1B4F8A] pb-0.5 mb-1.5 tracking-wide">
              PRESENTING COMPLAINTS
            </h2>
            <div className="pl-3 space-y-0.5 text-[9pt] text-black">
              {(summary.presentingComplaints || admission?.chiefComplaint) ? (
                (summary.presentingComplaints || admission?.chiefComplaint).split('\n').map((line: string, i: number) => {
                  const cleaned = line.trim().replace(/^[•\-\*]\s*/, '');
                  return cleaned ? <div key={i}>• {cleaned}</div> : null;
                })
              ) : (
                <div className="italic text-slate-500">• No specific presenting complaints recorded</div>
              )}
            </div>
          </div>
        </section>

        {/* 3. RELEVANT HISTORY & ALLERGIES */}
        <section>
          <div data-pdf-block="true">
            <h2 className="text-[#1B4F8A] font-bold text-[11pt] uppercase border-b-[1.5px] border-[#1B4F8A] pb-0.5 mb-1.5 tracking-wide">
              RELEVANT HISTORY & DRUG ALLERGIES (NABH MOM.7)
            </h2>
            <table className="w-full border-collapse border border-[#AAAAAA] text-[9pt]">
              <tbody>
                <tr>
                  <td className="border border-[#AAAAAA] bg-[#F5F5F5] font-bold text-black px-2 py-1 w-[26.7%]">Past History</td>
                  <td className="border border-[#AAAAAA] text-black px-2 py-1 w-[73.3%]">
                    {(summary.pastMedicalHistory && summary.pastMedicalHistory !== 'Nil')
                      ? summary.pastMedicalHistory
                      : ([
                          admission?.patient?.medicalHistory?.[0]?.preExistingDiseases,
                          admission?.patient?.medicalHistory?.[0]?.chronicConditions
                        ].filter(Boolean).join(', ') || 'Nil')}
                  </td>
                </tr>
                <tr>
                  <td className="border border-[#AAAAAA] bg-[#F5F5F5] font-bold text-black px-2 py-1">Surgical History</td>
                  <td className="border border-[#AAAAAA] text-black px-2 py-1">
                    {(summary.surgicalHistory && summary.surgicalHistory !== 'Nil')
                      ? summary.surgicalHistory
                      : (admission?.patient?.medicalHistory?.[0]?.pastSurgeries || (admission?.patient?.medicalHistory?.[0]?.hasPastSurgeries === false ? 'No past surgeries' : 'Nil'))}
                  </td>
                </tr>
                <tr>
                  <td className="border border-[#AAAAAA] bg-[#F5F5F5] font-bold text-rose-800 px-2 py-1">Drug Allergies</td>
                  <td className="border border-[#AAAAAA] text-rose-700 font-bold px-2 py-1">{summary.drugAllergies || (admission?.patient?.allergies?.length ? admission.patient.allergies.map((a: any) => `${a.allergenName}${a.reaction ? ` (${a.reaction})` : ''}`).join(', ') : 'No known drug allergies (NKDA)')}</td>
                </tr>
                <tr>
                  <td className="border border-[#AAAAAA] bg-[#F5F5F5] font-bold text-black px-2 py-1">Family History</td>
                  <td className="border border-[#AAAAAA] text-black px-2 py-1">
                    {(summary.familyHistory && summary.familyHistory !== 'Nil')
                      ? summary.familyHistory
                      : (admission?.patient?.medicalHistory?.[0]?.familyMedicalHistory || 'Nil')}
                  </td>
                </tr>
                <tr>
                  <td className="border border-[#AAAAAA] bg-[#F5F5F5] font-bold text-black px-2 py-1">Social History</td>
                  <td className="border border-[#AAAAAA] text-black px-2 py-1">{summary.socialHistory || 'Nil'}</td>
                </tr>
              </tbody>
            </table>
          </div>
        </section>

        {/* 4. EXAMINATION ON ADMISSION */}
        <section>
          <div data-pdf-block="true">
            <h2 className="text-[#1B4F8A] font-bold text-[11pt] uppercase border-b-[1.5px] border-[#1B4F8A] pb-0.5 mb-1.5 tracking-wide">
              EXAMINATION ON ADMISSION
            </h2>
            <table className="w-full border-collapse border border-[#AAAAAA] text-[9pt] mb-1.5">
              <tbody>
                <tr>
                  <td className="border border-[#AAAAAA] bg-[#F5F5F5] font-bold text-black px-2 py-1 w-[24.5%]">Temperature</td>
                  <td className="border border-[#AAAAAA] text-black px-2 py-1 w-[22%]">
                    {admissionVital?.temperature ? `${admissionVital.temperature}°F` : '-'}
                  </td>
                  <td className="border border-[#AAAAAA] bg-[#F5F5F5] font-bold text-black px-2 py-1 w-[24.5%]">Blood Pressure</td>
                  <td className="border border-[#AAAAAA] text-black px-2 py-1 w-[29%]">
                    {admissionVital?.bloodPressure ? `${admissionVital.bloodPressure} mmHg` : '-'}
                  </td>
                </tr>
                <tr>
                  <td className="border border-[#AAAAAA] bg-[#F5F5F5] font-bold text-black px-2 py-1">Heart Rate</td>
                  <td className="border border-[#AAAAAA] text-black px-2 py-1">
                    {admissionVital?.pulse ? `${admissionVital.pulse} bpm` : '-'}
                  </td>
                  <td className="border border-[#AAAAAA] bg-[#F5F5F5] font-bold text-black px-2 py-1">Respiratory Rate</td>
                  <td className="border border-[#AAAAAA] text-black px-2 py-1">
                    {admissionVital?.respiratoryRate ? `${admissionVital.respiratoryRate} breaths/min` : '-'}
                  </td>
                </tr>
                <tr>
                  <td className="border border-[#AAAAAA] bg-[#F5F5F5] font-bold text-black px-2 py-1">SpO2</td>
                  <td className="border border-[#AAAAAA] text-black px-2 py-1">
                    {summary.admissionSpO2 || (admissionVital?.spO2 ? `${admissionVital.spO2}% (Room Air)` : '-')}
                  </td>
                  <td className="border border-[#AAAAAA] bg-[#F5F5F5] font-bold text-black px-2 py-1">GCS</td>
                  <td className="border border-[#AAAAAA] text-black px-2 py-1">{summary.admissionGCS || '15/15'}</td>
                </tr>
              </tbody>
            </table>
            <div className="font-bold text-[9pt] text-black mt-1 mb-0.5">Systemic Examination (RS / CVS / P/A / CNS):</div>
            <div className="pl-3 space-y-0.5 text-[9pt] text-black">
              {(() => {
                const vitalNotes = (vitals || []).map((v: any) => v.notes?.trim()).filter(Boolean);
                const examText = summary.systemicExamination?.trim() || (vitalNotes.length > 0 ? Array.from(new Set(vitalNotes)).join('\n') : '');
                if (examText) {
                  return examText.split('\n').map((line: string, i: number) => {
                    const cleaned = line.trim().replace(/^[•\-\*]\s*/, '');
                    return cleaned ? <div key={i}>• {cleaned}</div> : null;
                  });
                }
                return <div className="italic text-slate-500">• No systemic examination findings recorded</div>;
              })()}
            </div>
          </div>
        </section>

        {/* 5. INVESTIGATIONS & PENDING REPORTS */}
        <section className="space-y-2">
          {/* 5A. Laboratory Results Table */}
          <div data-pdf-block="true">
            <h2 className="text-[#1B4F8A] font-bold text-[11pt] uppercase border-b-[1.5px] border-[#1B4F8A] pb-0.5 mb-1.5 tracking-wide">
              INVESTIGATIONS & PENDING REPORTS (NABH IMS.3)
            </h2>
            <div className="font-bold text-[9.5pt] text-black mb-1">Laboratory Results:</div>
            <table className="w-full border-collapse border border-[#AAAAAA] text-[9pt] mb-1">
              <thead className="bg-[#1B4F8A] text-white">
                <tr>
                  <th className="border border-[#AAAAAA] px-2.5 py-1.5 text-left w-[34.7%] font-bold align-middle">Parameter</th>
                  <th className="border border-[#AAAAAA] px-2.5 py-1.5 text-center w-[17.8%] font-bold align-middle">Admission</th>
                  <th className="border border-[#AAAAAA] px-2.5 py-1.5 text-center w-[17.8%] font-bold align-middle">Discharge</th>
                  <th className="border border-[#AAAAAA] px-2.5 py-1.5 text-center w-[29.7%] font-bold align-middle">Reference Range</th>
                </tr>
              </thead>
              <tbody>
                {(() => {
                  const rawLabs = Array.isArray(summary.laboratoryResults)
                    ? summary.laboratoryResults.filter((r: any) => r && r.parameter && r.parameter.trim())
                    : [];
                  const sourceLabs = rawLabs.length > 0
                    ? rawLabs
                    : (diagnostics && diagnostics.length > 0
                        ? diagnostics.flatMap((o: any) => o.items || []).filter((it: any) => {
                            const cat = (it.scanType || '').toLowerCase();
                            return cat.includes('blood') || cat.includes('lab') || cat.includes('urine');
                          }).flatMap((it: any) => parseLabItemResults(it))
                        : []);
                  const seenParams = new Set<string>();
                  const displayLabs = sourceLabs.filter((r: any) => {
                    const key = String(r.parameter || '').trim().toLowerCase();
                    if (!key || seenParams.has(key)) return false;
                    seenParams.add(key);
                    return true;
                  });

                  return displayLabs.length > 0 ? (
                    displayLabs.map((item: any, i: number) => (
                      <tr key={i}>
                        <td className="border border-[#AAAAAA] px-2.5 py-1 font-medium text-black align-middle">{typeof item.parameter === 'object' ? JSON.stringify(item.parameter) : String(item.parameter || '-')}</td>
                        <td className="border border-[#AAAAAA] px-2.5 py-1 text-center text-black align-middle">{typeof item.admission === 'object' ? JSON.stringify(item.admission) : String(item.admission || '-')}</td>
                        <td className="border border-[#AAAAAA] px-2.5 py-1 text-center text-black align-middle">{typeof item.discharge === 'object' ? JSON.stringify(item.discharge) : String(item.discharge || '-')}</td>
                        <td className="border border-[#AAAAAA] px-2.5 py-1 text-center text-black align-middle">{typeof item.refRange === 'object' ? JSON.stringify(item.refRange) : String(item.refRange || '-')}</td>
                      </tr>
                    ))
                  ) : (
                    <tr>
                      <td colSpan={4} className="border border-[#AAAAAA] px-2.5 py-2 text-center text-slate-500 italic align-middle">
                        No laboratory investigations recorded.
                      </td>
                    </tr>
                  );
                })()}
              </tbody>
            </table>
          </div>

          {/* 5B. Imaging & Microbiology */}
          <div data-pdf-block="true">
            <div className="font-bold text-[9.5pt] text-black mb-1">Imaging & Microbiology:</div>
            <div className="pl-3 space-y-0.5 text-[9pt] text-black">
              {summary.imagingMicrobiology ? (
                summary.imagingMicrobiology.split('\n').map((line: string, i: number) => {
                  const cleaned = line.trim().replace(/^[•\-\*]\s*/, '');
                  return cleaned ? <div key={i}>• {cleaned}</div> : null;
                })
              ) : allDiagItems.length > 0 ? (
                allDiagItems.map((item: any, i: number) => (
                  <div key={i}>• {item.bodyPart || item.scanType}: {item.status}</div>
                ))
              ) : (
                <div className="italic text-slate-500">• No imaging or microbiology investigations recorded</div>
              )}
            </div>
          </div>

          {/* 5C. Pending Reports Note (NABH IMS.3) */}
          <div data-pdf-block="true" className="text-[8.5pt] border border-[#CCCCCC] bg-[#FDFDFD] px-2.5 py-1 mt-1">
            <span className="font-bold text-black">Pending Investigation Reports at Discharge: </span>
            <span className={summary.pendingReports && !summary.pendingReports.toLowerCase().includes('nil') ? 'text-amber-800 font-bold' : 'text-slate-600'}>
              {summary.pendingReports || 'All routine laboratory and radiological reports have been verified and delivered. Nil pending.'}
            </span>
          </div>
        </section>

        {/* 6. TREATMENT GIVEN */}
        <section className="space-y-2">
          {/* 6A. Treatment Narrative */}
          <div data-pdf-block="true">
            <h2 className="text-[#1B4F8A] font-bold text-[11pt] uppercase border-b-[1.5px] border-[#1B4F8A] pb-0.5 mb-1.5 tracking-wide">
              TREATMENT GIVEN
            </h2>
            <div className="pl-3 space-y-0.5 text-[9pt] text-black mb-1">
              {summary.treatmentGiven ? (
                summary.treatmentGiven.split('\n').map((line: string, i: number) => {
                  const cleaned = line.trim().replace(/^[•\-\*]\s*/, '');
                  return cleaned ? <div key={i}>• {cleaned}</div> : null;
                })
              ) : procedures.length > 0 ? (
                procedures.map((p: any, i: number) => (
                  <div key={i}>• {p.procedureName} {p.performedBy ? `(by ${p.performedBy})` : ''}</div>
                ))
              ) : (
                <div className="italic text-slate-500">• Supportive medical therapy and inpatient monitoring during stay</div>
              )}
            </div>
          </div>

          {/* 6B. SURGICAL PROCEDURES & OPERATIVE NOTES */}
          {surgicalNotes && surgicalNotes.length > 0 && (
            <div data-pdf-block="true" className="mb-1">
              <div className="font-bold text-[9.5pt] text-black mb-1">Surgical Procedures & Operative Notes:</div>
              {surgicalNotes.map((sn: any, idx: number) => (
                <table key={idx} className="w-full border-collapse border border-[#AAAAAA] text-[9pt] mb-2">
                  <tbody>
                    <tr>
                      <td className="border border-[#AAAAAA] bg-[#F5F5F5] font-bold text-black px-2 py-1 w-[24.5%]">Procedure / Surgery</td>
                      <td className="border border-[#AAAAAA] text-black font-bold px-2 py-1 w-[25.5%]">{sn.surgeryName}</td>
                      <td className="border border-[#AAAAAA] bg-[#F5F5F5] font-bold text-black px-2 py-1 w-[22%]">Date & Time</td>
                      <td className="border border-[#AAAAAA] text-black px-2 py-1 w-[28%]">{formatDocxDate(sn.procedureDate)}{sn.surgeryTime ? ` · ${sn.surgeryTime}` : ''}</td>
                    </tr>
                    <tr>
                      <td className="border border-[#AAAAAA] bg-[#F5F5F5] font-bold text-black px-2 py-1">Operating Surgeon</td>
                      <td className="border border-[#AAAAAA] text-black px-2 py-1">{sn.surgeonName}</td>
                      <td className="border border-[#AAAAAA] bg-[#F5F5F5] font-bold text-black px-2 py-1">Assistant Surgeon</td>
                      <td className="border border-[#AAAAAA] text-black px-2 py-1">{sn.assistantSurgeon || '-'}</td>
                    </tr>
                    <tr>
                      <td className="border border-[#AAAAAA] bg-[#F5F5F5] font-bold text-black px-2 py-1">Anesthesia</td>
                      <td className="border border-[#AAAAAA] text-black px-2 py-1">{sn.anesthesiaType || 'General Anesthesia'}</td>
                      <td className="border border-[#AAAAAA] bg-[#F5F5F5] font-bold text-black px-2 py-1">Anesthesiologist</td>
                      <td className="border border-[#AAAAAA] text-black px-2 py-1">{sn.anesthesiologist || '-'}</td>
                    </tr>
                    {(sn.preOpDiagnosis || sn.postOpDiagnosis) && (
                      <tr>
                        <td className="border border-[#AAAAAA] bg-[#F5F5F5] font-bold text-black px-2 py-1">Pre-Op Diagnosis</td>
                        <td className="border border-[#AAAAAA] text-black px-2 py-1">{sn.preOpDiagnosis || '-'}</td>
                        <td className="border border-[#AAAAAA] bg-[#F5F5F5] font-bold text-black px-2 py-1">Post-Op Diagnosis</td>
                        <td className="border border-[#AAAAAA] text-black px-2 py-1">{sn.postOpDiagnosis || '-'}</td>
                      </tr>
                    )}
                    {sn.operativeFindings && (
                      <tr>
                        <td className="border border-[#AAAAAA] bg-[#F5F5F5] font-bold text-black px-2 py-1">Operative Findings</td>
                        <td colSpan={3} className="border border-[#AAAAAA] text-black px-2 py-1 whitespace-pre-wrap">{sn.operativeFindings}</td>
                      </tr>
                    )}
                    {(sn.implants || sn.bloodLoss || sn.specimensSent) && (
                      <tr>
                        <td className="border border-[#AAAAAA] bg-[#F5F5F5] font-bold text-black px-2 py-1">Implants / Devices</td>
                        <td className="border border-[#AAAAAA] text-black px-2 py-1">{sn.implants || 'Nil'}</td>
                        <td className="border border-[#AAAAAA] bg-[#F5F5F5] font-bold text-black px-2 py-1">Blood Loss / Specimens</td>
                        <td className="border border-[#AAAAAA] text-black px-2 py-1">
                          {[sn.bloodLoss ? `Loss: ${sn.bloodLoss}` : '', sn.specimensSent ? `Specimen: ${sn.specimensSent}` : ''].filter(Boolean).join(' | ') || '-'}
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              ))}
            </div>
          )}

          {/* 6C. MEDICATIONS DURING HOSPITAL STAY */}
          <div data-pdf-block="true">
            <div className="font-bold text-[9.5pt] text-black mb-1">Medications During Hospital Stay:</div>
            <table className="w-full border-collapse border border-[#AAAAAA] text-[9pt] mb-1">
              <thead className="bg-[#1B4F8A] text-white">
                <tr>
                  <th className="border border-[#AAAAAA] px-2.5 py-1.5 text-left w-[36%] font-bold align-middle">Drug Name</th>
                  <th className="border border-[#AAAAAA] px-2.5 py-1.5 text-left w-[20%] font-bold align-middle">Dose</th>
                  <th className="border border-[#AAAAAA] px-2.5 py-1.5 text-left w-[18%] font-bold align-middle">Route</th>
                  <th className="border border-[#AAAAAA] px-2.5 py-1.5 text-left w-[26%] font-bold align-middle">Frequency</th>
                </tr>
              </thead>
              <tbody>
                {meds && meds.length > 0 ? (
                  meds.map((m: any, i: number) => (
                    <tr key={i}>
                      <td className="border border-[#AAAAAA] px-2.5 py-1 text-black font-medium align-middle">{m.medicineName || m.medicine?.name || '-'}</td>
                      <td className="border border-[#AAAAAA] px-2.5 py-1 text-black align-middle">{m.dosage || '-'}</td>
                      <td className="border border-[#AAAAAA] px-2.5 py-1 text-black align-middle">{m.route || '-'}</td>
                      <td className="border border-[#AAAAAA] px-2.5 py-1 text-black align-middle">{m.frequency || '-'}</td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td colSpan={4} className="border border-[#AAAAAA] px-2.5 py-2 text-center text-slate-500 italic align-middle">
                      No inpatient medications recorded.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </section>

        {/* 7. HOSPITAL COURSE & PROGRESS (Day-wise) */}
        <section className="space-y-1.5">
          {summary.hospitalCourse ? (
            (() => {
              const paras = summary.hospitalCourse.split(/\n+/).map((para: string) => para.trim()).filter(Boolean);
              const renderDayPara = (para: string) => {
                const m = para.match(/^(Day\s+\d+[^:]*:)(.*)$/i);
                if (m) {
                  return (<><strong>{m[1]}</strong>{m[2]}</>);
                }
                return para;
              };
              return (
                <>
                  <div data-pdf-block="true">
                    <h2 className="text-[#1B4F8A] font-bold text-[11pt] uppercase border-b-[1.5px] border-[#1B4F8A] pb-0.5 mb-1.5 tracking-wide">
                      HOSPITAL COURSE & PROGRESS
                    </h2>
                    <div className="text-[9pt] text-black leading-relaxed text-justify mb-1">
                      {paras[0] ? renderDayPara(paras[0]) : 'Course uneventful during hospital stay. Patient monitored and treated as per protocol.'}
                    </div>
                  </div>
                  {paras.slice(1).map((para: string, i: number) => (
                    <div key={i + 1} data-pdf-block="true" className="text-[9pt] text-black leading-relaxed text-justify mb-1">
                      {renderDayPara(para)}
                    </div>
                  ))}
                </>
              );
            })()
          ) : doctorNotes && doctorNotes.length > 0 ? (
            <>
              <div data-pdf-block="true">
                <h2 className="text-[#1B4F8A] font-bold text-[11pt] uppercase border-b-[1.5px] border-[#1B4F8A] pb-0.5 mb-1.5 tracking-wide">
                  HOSPITAL COURSE & PROGRESS
                </h2>
                <div className="text-[9pt] text-black leading-relaxed text-justify mb-1">
                  <strong>Day {doctorNotes[0].dayNumber} ({formatDocxDate(doctorNotes[0].roundDate)}):</strong> {doctorNotes[0].notes} {doctorNotes[0].plan && <span className="text-[#555555]">[Plan: {doctorNotes[0].plan}]</span>}
                </div>
              </div>
              {doctorNotes.slice(1).map((n, i) => (
                <div key={i + 1} data-pdf-block="true" className="text-[9pt] text-black leading-relaxed text-justify mb-1">
                  <strong>Day {n.dayNumber} ({formatDocxDate(n.roundDate)}):</strong> {n.notes} {n.plan && <span className="text-[#555555]">[Plan: {n.plan}]</span>}
                </div>
              ))}
            </>
          ) : (
            <div data-pdf-block="true">
              <h2 className="text-[#1B4F8A] font-bold text-[11pt] uppercase border-b-[1.5px] border-[#1B4F8A] pb-0.5 mb-1.5 tracking-wide">
                HOSPITAL COURSE & PROGRESS
              </h2>
              <div className="text-[9pt] text-black leading-relaxed">
                Course uneventful during hospital stay. Patient monitored and treated as per protocol.
              </div>
            </div>
          )}
        </section>

        {/* 8. CONDITION AT DISCHARGE */}
        <section>
          <div data-pdf-block="true">
            <h2 className="text-[#1B4F8A] font-bold text-[11pt] uppercase border-b-[1.5px] border-[#1B4F8A] pb-0.5 mb-1.5 tracking-wide">
              CONDITION AT DISCHARGE
            </h2>
            {(() => {
              const dex = summary.dischargeExamDetails || {};
              const disBp = dex.bloodPressure || latestVital?.bloodPressure;
              const disPulse = dex.pulse || latestVital?.pulse;
              const disTemp = dex.temperature || latestVital?.temperature;
              const disSpo2 = dex.spO2 ? `${String(dex.spO2).replace(/%$/, '')}%` : (summary.dischargeSpO2 || (latestVital?.spO2 ? `${latestVital.spO2}% (Room Air)` : '-'));
              const disRr = dex.respiratoryRate || latestVital?.respiratoryRate;
              return (
                <>
                  <table className="w-full border-collapse border border-[#AAAAAA] text-[9pt] mb-1.5">
                    <tbody>
                      <tr>
                        <td className="border border-[#AAAAAA] bg-[#F5F5F5] font-bold text-black px-2 py-1 w-[24.5%]">Discharge Condition</td>
                        <td className="border border-[#AAAAAA] text-black px-2 py-1 w-[22%]">{summary.conditionAtDischarge || 'Stable'}</td>
                        <td className="border border-[#AAAAAA] bg-[#F5F5F5] font-bold text-black px-2 py-1 w-[24.5%]">SpO2 at Discharge</td>
                        <td className="border border-[#AAAAAA] text-black px-2 py-1 w-[29%]">{disSpo2}</td>
                      </tr>
                      <tr>
                        <td className="border border-[#AAAAAA] bg-[#F5F5F5] font-bold text-black px-2 py-1">Temperature</td>
                        <td className="border border-[#AAAAAA] text-black px-2 py-1">{disTemp ? `${disTemp}°F` : 'Afebrile'}</td>
                        <td className="border border-[#AAAAAA] bg-[#F5F5F5] font-bold text-black px-2 py-1">Blood Pressure</td>
                        <td className="border border-[#AAAAAA] text-black px-2 py-1">{disBp ? `${disBp} mmHg` : '-'}</td>
                      </tr>
                      <tr>
                        <td className="border border-[#AAAAAA] bg-[#F5F5F5] font-bold text-black px-2 py-1">Heart Rate</td>
                        <td className="border border-[#AAAAAA] text-black px-2 py-1">{disPulse ? `${disPulse} bpm` : '-'}</td>
                        <td className="border border-[#AAAAAA] bg-[#F5F5F5] font-bold text-black px-2 py-1">Respiratory Rate</td>
                        <td className="border border-[#AAAAAA] text-black px-2 py-1">{disRr ? `${disRr} breaths/min` : '-'}</td>
                      </tr>
                    </tbody>
                  </table>
                  {summary.dischargeConditionSummary && (
                    <div className="pl-3 space-y-0.5 text-[9pt] text-black">
                      {summary.dischargeConditionSummary.split('\n').map((line: string, i: number) => {
                        const cleaned = line.trim().replace(/^[•\-\*]\s*/, '');
                        return cleaned && !/^VITALS AT DISCHARGE:/i.test(cleaned) ? <div key={i}>• {cleaned}</div> : null;
                      })}
                    </div>
                  )}
                </>
              );
            })()}
          </div>
        </section>

        {/* 9. DISCHARGE MEDICATIONS */}
        <section>
          <div data-pdf-block="true">
            <h2 className="text-[#1B4F8A] font-bold text-[11pt] uppercase border-b-[1.5px] border-[#1B4F8A] pb-0.5 mb-1.5 tracking-wide">
              DISCHARGE MEDICATIONS (NABH MOM.7 RECONCILIATION)
            </h2>
            <table className="w-full border-collapse border border-[#AAAAAA] text-[9pt] mb-1">
              <thead className="bg-[#1B4F8A] text-white">
                <tr>
                  <th className="border border-[#AAAAAA] px-2.5 py-1.5 text-left w-[28.8%] font-bold align-middle">Drug Name</th>
                  <th className="border border-[#AAAAAA] px-2.5 py-1.5 text-left w-[16.2%] font-bold align-middle">Dose</th>
                  <th className="border border-[#AAAAAA] px-2.5 py-1.5 text-left w-[13.8%] font-bold align-middle">Route</th>
                  <th className="border border-[#AAAAAA] px-2.5 py-1.5 text-left w-[19.6%] font-bold align-middle">Frequency</th>
                  <th className="border border-[#AAAAAA] px-2.5 py-1.5 text-left w-[21.6%] font-bold align-middle">Duration</th>
                </tr>
              </thead>
              <tbody>
                {(() => {
                  const validMeds = Array.isArray(summary.dischargeMedications)
                    ? summary.dischargeMedications.filter((m: any) => m && m.drugName && m.drugName.trim())
                    : [];
                  const displayMeds = validMeds.length > 0
                    ? validMeds
                    : (meds && meds.length > 0
                        ? (meds.filter((m: any) => m.route?.toLowerCase() === 'oral').length > 0
                            ? meds.filter((m: any) => m.route?.toLowerCase() === 'oral').map((m: any) => ({
                                drugName: m.medicineName || m.medicine?.name || '-',
                                dose: m.dosage || '-',
                                route: m.route || 'Oral',
                                frequency: m.frequency || '-',
                                duration: m.duration ? (m.duration.toString().includes('day') ? m.duration : `${m.duration} days`) : 'Continued'
                              }))
                            : meds.map((m: any) => ({
                                drugName: m.medicineName || m.medicine?.name || '-',
                                dose: m.dosage || '-',
                                route: m.route || '-',
                                frequency: m.frequency || '-',
                                duration: m.duration ? (m.duration.toString().includes('day') ? m.duration : `${m.duration} days`) : 'Continued'
                              }))
                          )
                        : []);

                  return displayMeds.length > 0 ? (
                    displayMeds.map((m: any, i: number) => (
                      <tr key={i}>
                        <td className="border border-[#AAAAAA] px-2.5 py-1 text-black font-medium align-middle">{m.drugName}</td>
                        <td className="border border-[#AAAAAA] px-2.5 py-1 text-black align-middle">{m.dose || '-'}</td>
                        <td className="border border-[#AAAAAA] px-2.5 py-1 text-black align-middle">{m.route || '-'}</td>
                        <td className="border border-[#AAAAAA] px-2.5 py-1 text-black align-middle">{m.frequency || '-'}</td>
                        <td className="border border-[#AAAAAA] px-2.5 py-1 text-black align-middle">{m.duration || '-'}</td>
                      </tr>
                    ))
                  ) : (
                    <tr>
                      <td colSpan={5} className="border border-[#AAAAAA] px-2.5 py-2 text-center text-slate-500 italic align-middle">
                        No take-home medications prescribed.
                      </td>
                    </tr>
                  );
                })()}
              </tbody>
            </table>
          </div>
        </section>

        {/* 10. DISCHARGE INSTRUCTIONS, NABH DIET, ACTIVITY & RED FLAGS */}
        <section className="space-y-2">
          {/* 10A. Instructions */}
          <div data-pdf-block="true">
            <h2 className="text-[#1B4F8A] font-bold text-[11pt] uppercase border-b-[1.5px] border-[#1B4F8A] pb-0.5 mb-1.5 tracking-wide">
              DISCHARGE INSTRUCTIONS & CARE ADVICE (NABH COP.19)
            </h2>
            <div className="font-bold text-[9.5pt] text-black mb-1">General Instructions:</div>
            <div className="pl-3 space-y-0.5 text-[9pt] text-black mb-1.5">
              {summary.dischargeAdvice ? (
                summary.dischargeAdvice.split('\n').map((line: string, i: number) => {
                  const cleaned = line.trim().replace(/^[•\-\*]\s*/, '');
                  return cleaned ? <div key={i}>• {cleaned}</div> : null;
                })
              ) : (
                <div className="space-y-0.5">
                  <div>• Take prescribed medications regularly as directed.</div>
                  <div>• Maintain adequate rest and hydration.</div>
                </div>
              )}
            </div>

            {/* Categorized Diet & Physical Activity Guidance */}
            <table className="w-full border-collapse border border-[#AAAAAA] text-[9pt] mb-2">
              <tbody>
                <tr>
                  <td className="border border-[#AAAAAA] bg-[#F5F5F5] font-bold text-black px-2 py-1 w-[24.5%]">Dietary Advice</td>
                  <td className="border border-[#AAAAAA] text-black px-2 py-1 w-[75.5%]">{summary.dietaryAdvice || 'Normal healthy balanced diet with adequate oral hydration.'}</td>
                </tr>
                <tr>
                  <td className="border border-[#AAAAAA] bg-[#F5F5F5] font-bold text-black px-2 py-1">Physical Activity</td>
                  <td className="border border-[#AAAAAA] text-black px-2 py-1">{summary.activityRestrictions || 'Normal ambulation as tolerated. Avoid lifting heavy weights (>5kg).'}</td>
                </tr>
                {summary.woundCareAdvice && (
                  <tr>
                    <td className="border border-[#AAAAAA] bg-[#F5F5F5] font-bold text-black px-2 py-1">Wound & Dressing Care</td>
                    <td className="border border-[#AAAAAA] text-black px-2 py-1">{summary.woundCareAdvice}</td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>

          {/* 10B. 24/7 EMERGENCY CARE & RED FLAGS (NABH COP.19 / COP.20) */}
          <div data-pdf-block="true" className="p-2.5 bg-[#FFF8E7] border border-[#E0A800] rounded-none mb-2">
            <div className="flex items-center justify-between border-b border-[#E0A800]/60 pb-1 mb-1">
              <span className="font-bold text-[9pt] text-[#856404] uppercase tracking-wide">
                ⚠️ When & How to Obtain Urgent Medical Care (NABH COP.19 / COP.20)
              </span>
              <span className="font-bold text-[8.5pt] text-[#856404]">
                24/7 Casualty Helpline: {summary.emergencyPhone || '+91 99448 47682 / 0424-2223344'}
              </span>
            </div>
            <div className="text-[8.5pt] text-black leading-relaxed">
              <strong>Emergency Warning Signs ("Red Flags"): </strong>
              <span className="text-[#A00000] font-semibold">
                {summary.emergencyRedFlags || 'Severe chest discomfort, sudden breathlessness, high fever > 101°F, excessive wound soakage or bleeding, persistent vomiting, altered sensorium.'}
              </span>
              <span className="block mt-0.5 text-slate-700 text-[8pt]">
                If any of the above warning signs occur, report immediately to our hospital casualty or call our 24/7 emergency hotline.
              </span>
            </div>
          </div>

          {/* 10C. Follow-Up Appointments */}
          <div data-pdf-block="true">
            <div className="font-bold text-[9.5pt] text-black mb-1">Follow-Up Appointments:</div>
            <table className="w-full border-collapse border border-[#AAAAAA] text-[9pt] mb-2">
              <thead className="bg-[#1B4F8A] text-white">
                <tr>
                  <th className="border border-[#AAAAAA] px-2 py-1 text-left w-[29.8%] font-bold">Date</th>
                  <th className="border border-[#AAAAAA] px-2 py-1 text-left w-[29.8%] font-bold">Department</th>
                  <th className="border border-[#AAAAAA] px-2 py-1 text-left w-[40.4%] font-bold">Purpose</th>
                </tr>
              </thead>
              <tbody>
                {summary.followUpAppointments && summary.followUpAppointments.length > 0 ? (
                  summary.followUpAppointments.map((appt: any, i: number) => (
                    <tr key={i}>
                      <td className="border border-[#AAAAAA] px-2 py-0.5 font-bold text-black">{formatDocxDate(appt.date)}</td>
                      <td className="border border-[#AAAAAA] px-2 py-0.5 text-black">{appt.department || '-'}</td>
                      <td className="border border-[#AAAAAA] px-2 py-0.5 text-black">{appt.purpose || '-'}</td>
                    </tr>
                  ))
                ) : summary.followUpDate ? (
                  <tr>
                    <td className="border border-[#AAAAAA] px-2 py-0.5 font-bold text-black">{formatDocxDate(summary.followUpDate)}</td>
                    <td className="border border-[#AAAAAA] px-2 py-0.5 text-black">{admission?.doctor?.specialization || 'OPD'}</td>
                    <td className="border border-[#AAAAAA] px-2 py-0.5 text-black">Review consultation</td>
                  </tr>
                ) : (
                  <tr>
                    <td colSpan={3} className="border border-[#AAAAAA] px-2 py-2 text-center text-slate-500 italic">
                      Follow-up as advised by consultant / SOS.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </section>

        {/* 11. AUTHORISATION & PATIENT ACKNOWLEDGMENT (NABH PRE.4) */}
        <section>
          <div data-pdf-block="true" className="pt-2 mt-1">
            <h2 className="text-[#1B4F8A] font-bold text-[11pt] uppercase border-b-[1.5px] border-[#1B4F8A] pb-0.5 mb-2 tracking-wide">
              AUTHORISATION & PATIENT HANDOVER ACKNOWLEDGMENT (NABH PRE.4)
            </h2>
            <table className="w-full text-[9pt] mt-2 border-collapse">
              <tbody>
                <tr>
                  {/* Left: Attending Consultant */}
                  <td className="w-[36%] align-top pr-2">
                    <div className="font-bold text-[9.5pt] text-black">
                      Dr. {admission?.doctor?.firstName || ''} {admission?.doctor?.lastName || ''}{admission?.doctor?.qualification ? `, ${admission.doctor.qualification}` : ''}
                    </div>
                    <div className="text-[#555555] text-[8.5pt]">
                      Consultant — {admission?.doctor?.specialization || 'Attending Physician'}
                    </div>
                    <div className="text-[#555555] text-[8.5pt]">
                      {admission?.doctor?.licenseNumber ? `Reg. No: ${admission.doctor.licenseNumber}` : 'NMC / State Council Reg.'}
                    </div>
                    <div className="text-[#555555] text-[8.5pt] mt-0.5">
                      Date: {formatDocxDate(admission?.dischargeDate || new Date())}
                    </div>
                    <div className="mt-8 border-t border-slate-400 w-44 text-[8pt] text-slate-500 pt-1">
                      Attending Consultant Signature
                    </div>
                  </td>

                  {/* Center: Patient / Attendant Acknowledgment (NABH PRE.4) */}
                  <td className="w-[34%] align-top px-2.5 border-l border-r border-[#CCCCCC] text-center">
                    <div className="font-bold text-[8.5pt] text-black uppercase tracking-wider">
                      Patient / Family Handover (PRE.4)
                    </div>
                    <div className="text-[#555555] text-[7.5pt] mt-1 leading-tight text-left">
                      Discharge summary, take-home medications, diet, and emergency warning signs were explained to me in my preferred language ({summary.explainedLanguage || 'Tamil/English'}). Received all original reports.
                    </div>
                    <div className="text-[8pt] text-black mt-1 text-left font-medium">
                      Name: <span className="font-bold">{summary.attendantName || `${admission?.patient?.firstName} ${admission?.patient?.lastName || ''}`}</span> ({summary.attendantRelation || 'Self'})
                    </div>
                    <div className="mt-7 border-t border-slate-400 w-36 mx-auto text-[8pt] text-slate-500 pt-1">
                      Patient / Attendant Signature
                    </div>
                  </td>

                  {/* Right: Medical Superintendent */}
                  <td className="w-[30%] align-top pl-2 text-right">
                    <div className="font-bold text-[9.5pt] text-black">
                      Medical Superintendent
                    </div>
                    <div className="text-[#555555] text-[8.5pt]">
                      Celeris Multispeciality Hospital
                    </div>
                    <div className="text-[#555555] text-[8.5pt]">
                      Authorized Signatory
                    </div>
                    <div className="mt-8 border-t border-slate-400 w-40 ml-auto text-[8pt] text-slate-500 pt-1 text-center">
                      Hospital Seal & Stamp
                    </div>
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </section>

        {/* Exact Confidential Footer */}
        <div className="text-center text-[8pt] text-[#777777] mt-5 pt-2 border-t border-[#1B4F8A]" style={{ fontFamily: 'Arial, sans-serif' }}>
          This document is confidential and intended solely for the patient and treating physician. Form compliant with NABH 5th Edition Hospital Standards.
        </div>
      </div>
    </>
  );
}

// ── Section Card Component ────────────────────────────────────────────────────