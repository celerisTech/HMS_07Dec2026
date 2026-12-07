import { CustomFormDefinition, CustomFormField, CustomFormSection } from './custom-forms-types';
import { FormPatientContext } from './form-generator';
import { HospitalHeaderConfig, HOSPITAL_HEADER_CONFIG } from './hospital-forms-registry';

export interface DynamicFormHtmlOptions {
  formDef: CustomFormDefinition;
  context?: FormPatientContext;
  customData?: Record<string, any>;
  hospitalConfig?: HospitalHeaderConfig;
}

export function generateDynamicFormA4Html(options: DynamicFormHtmlOptions): string {
  const { formDef, context = {}, customData = {}, hospitalConfig } = options;
  const hosp: HospitalHeaderConfig = hospitalConfig || HOSPITAL_HEADER_CONFIG;

  const patientName = customData.patientName || context.patientName || '____________________';
  const age = customData.age || context.age || '';
  const gender = customData.gender || context.gender || 'M / F';
  const uhid = customData.uhid || context.uhid || '________________';
  const consultantName = customData.consultantName || context.consultantName || 'Dr. In-Charge';
  const wardRoom = customData.wardRoom || context.wardRoom || 'Ward / Bed';
  const date = customData.date || context.date || new Date().toLocaleDateString('en-GB');

  // Helper for dotted underline fill
  const renderDotted = (val: any, minWidth = '140px') => {
    const str = val !== undefined && val !== null && String(val).trim() !== '' ? String(val) : '';
    return `<span style="display: inline-block; min-width: ${minWidth}; border-bottom: 1px dotted #000; padding: 0 4px; font-weight: 600; vertical-align: bottom;">${str || '&nbsp;'}</span>`;
  };

  const renderField = (field: CustomFormField): string => {
    const val = customData[field.id];

    switch (field.type) {
      case 'text':
      case 'number':
      case 'date':
      case 'time': {
        const displayVal = val !== undefined && val !== null ? `${val} ${field.unit || ''}` : '';
        return `
          <div style="font-size: 11px; margin-bottom: 5px; line-height: 1.4;">
            <strong>${field.label}:</strong> ${renderDotted(displayVal, '160px')}
          </div>
        `;
      }

      case 'textarea': {
        const textVal = val ? String(val) : '';
        return `
          <div style="font-size: 11px; margin-bottom: 8px;">
            <div style="font-weight: bold; margin-bottom: 2px;">${field.label}:</div>
            <div style="border: 1px dashed #666; padding: 6px; min-height: 48px; font-size: 10.5px; line-height: 1.4; background: #fafafa;">
              ${textVal || '<span style="color: #999; font-style: italic;">(Bedside documentation / clinical notes)</span>'}
            </div>
          </div>
        `;
      }

      case 'options_pills':
      case 'select': {
        const selected = (val || '').toString().toLowerCase();
        const optionsList = field.options || ['Yes', 'No', 'NA'];
        const rendered = optionsList.map(opt => {
          const isMatch = selected.includes(opt.toLowerCase());
          return `<span style="${isMatch ? 'font-weight: bold; text-decoration: underline;' : ''}">${opt}</span>`;
        }).join(' &nbsp;/&nbsp; ');

        return `
          <div style="font-size: 11px; margin-bottom: 5px;">
            <strong>${field.label}:</strong> &nbsp;${rendered}
          </div>
        `;
      }

      case 'checkbox': {
        const checked = !!val;
        return `
          <div style="font-size: 11px; margin-bottom: 5px;">
            <span>${checked ? '☑' : '☐'}</span> <strong>${field.label}</strong>
          </div>
        `;
      }

      case 'checklist': {
        const selectedList: string[] = Array.isArray(val) ? val : [];
        const items = field.options || ['Item 1', 'Item 2', 'Item 3'];
        const renderedItems = items.map(it => {
          const isChecked = selectedList.includes(it) || !!customData[`${field.id}_${it}`];
          return `<div>${isChecked ? '☑' : '☐'} ${it}</div>`;
        }).join('');

        return `
          <div style="font-size: 11px; margin-bottom: 8px;">
            <div style="font-weight: bold; margin-bottom: 3px;">${field.label}:</div>
            <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(180px, 1fr)); gap: 4px; padding-left: 4px;">
              ${renderedItems}
            </div>
          </div>
        `;
      }

      case 'vitals_grid': {
        const v = typeof val === 'object' && val !== null ? val : customData;
        return `
          <div style="margin-bottom: 8px;">
            <div style="font-weight: bold; font-size: 11px; margin-bottom: 3px;">${field.label || 'Vital Signs on Assessment'}:</div>
            <table style="width: 100%; border: 1px solid #000; border-collapse: collapse; font-size: 10px; text-align: center;">
              <tr style="background: #f8fafc;">
                <th style="border: 1px solid #000; padding: 3px;">Temp</th>
                <th style="border: 1px solid #000; padding: 3px;">BP</th>
                <th style="border: 1px solid #000; padding: 3px;">SpO2</th>
                <th style="border: 1px solid #000; padding: 3px;">Pulse</th>
                <th style="border: 1px solid #000; padding: 3px;">Resp. Rate</th>
                <th style="border: 1px solid #000; padding: 3px;">Pain (0-10)</th>
                <th style="border: 1px solid #000; padding: 3px;">Height</th>
                <th style="border: 1px solid #000; padding: 3px;">Weight</th>
              </tr>
              <tr>
                <td style="border: 1px solid #000; padding: 4px; font-weight: bold;">${v.temp || '98.6'} °F</td>
                <td style="border: 1px solid #000; padding: 4px; font-weight: bold;">${v.bp || '120/80'}</td>
                <td style="border: 1px solid #000; padding: 4px; font-weight: bold;">${v.spo2 || '99'} %</td>
                <td style="border: 1px solid #000; padding: 4px; font-weight: bold;">${v.pulse || '76'} /mt</td>
                <td style="border: 1px solid #000; padding: 4px; font-weight: bold;">${v.rr || '18'} /mt</td>
                <td style="border: 1px solid #000; padding: 4px; font-weight: bold;">${v.painScore ?? '0'}</td>
                <td style="border: 1px solid #000; padding: 4px; font-weight: bold;">${v.height || '165'} cm</td>
                <td style="border: 1px solid #000; padding: 4px; font-weight: bold;">${v.weight || '65'} kg</td>
              </tr>
            </table>
          </div>
        `;
      }

      case 'dynamic_table': {
        const tableData: any[] = Array.isArray(val) ? val : [];
        const cols = field.tableColumns || [
          { id: 'col1', label: 'Item / Observation' },
          { id: 'col2', label: 'Dosage / Reading' },
          { id: 'col3', label: 'Frequency / Remarks' }
        ];

        const totalRows = Math.max(6, tableData.length);
        let rowsHtml = '';
        for (let r = 0; r < totalRows; r++) {
          const rowItem = tableData[r] || {};
          const cellsHtml = cols.map((c, cIdx) => `
            <td style="border: 1px solid #000; padding: 3px 6px; ${cIdx === 0 ? 'text-align: center; width: 40px;' : ''}">
              ${cIdx === 0 && !c.id.includes('col') ? (r + 1) : (rowItem[c.id] || '')}
            </td>
          `).join('');

          rowsHtml += `<tr style="height: 22px;">${cellsHtml}</tr>`;
        }

        return `
          <div style="margin-bottom: 8px;">
            <div style="font-weight: bold; font-size: 11px; margin-bottom: 3px;">${field.label}:</div>
            <table style="width: 100%; border: 1.5px solid #000; border-collapse: collapse; font-size: 10px;">
              <thead>
                <tr style="background: #fafafa; border-bottom: 1.5px solid #000;">
                  ${cols.map((c, idx) => `
                    <th style="border: 1px solid #000; padding: 3px 6px; ${idx === 0 ? 'text-align: center; width: 40px;' : 'text-align: left;'}">
                      ${c.label}
                    </th>
                  `).join('')}
                </tr>
              </thead>
              <tbody>
                ${rowsHtml}
              </tbody>
            </table>
          </div>
        `;
      }

      case 'signatures': {
        return `
          <div style="margin-top: 14px; padding-top: 8px; border-top: 1px solid #000;">
            <div style="display: grid; grid-template-columns: repeat(3, 1fr); gap: 12px; font-size: 10.5px;">
              <div style="border: 1px solid #444; padding: 6px; min-height: 60px; display: flex; flex-direction: column; justify-content: space-between; text-align: center;">
                <div style="font-weight: 600;">${customData.staffName || 'Staff Nurse'}</div>
                <div style="border-top: 1px dashed #666; font-size: 9.5px; font-weight: bold;">Staff Nurse Signature</div>
              </div>
              <div style="border: 1px solid #444; padding: 6px; min-height: 60px; display: flex; flex-direction: column; justify-content: space-between; text-align: center;">
                <div style="font-weight: 600;">${customData.attenderName || context.guardianName || ''}</div>
                <div style="border-top: 1px dashed #666; font-size: 9.5px; font-weight: bold;">Patient / Attender Signature</div>
              </div>
              <div style="border: 1px solid #444; padding: 6px; min-height: 60px; display: flex; flex-direction: column; justify-content: space-between; text-align: center;">
                <div style="font-weight: 600;">${consultantName}</div>
                <div style="border-top: 1px dashed #666; font-size: 9.5px; font-weight: bold;">Doctor / Consultant Signature</div>
              </div>
            </div>
          </div>
        `;
      }

      default:
        return '';
    }
  };

  const renderSection = (sec: CustomFormSection) => {
    const cols = sec.columns || 1;
    const gridStyle = cols > 1
      ? `display: grid; grid-template-columns: repeat(${cols}, 1fr); gap: 6px 14px;`
      : 'display: block;';

    return `
      <div style="margin-bottom: 12px;">
        <div style="font-weight: bold; font-size: 11.5px; text-transform: uppercase; border-bottom: 1.5px solid #000; padding-bottom: 2px; margin-bottom: 6px;">
          ${sec.title}
        </div>
        ${sec.description ? `<div style="font-size: 9.5px; color: #444; margin-bottom: 4px; font-style: italic;">${sec.description}</div>` : ''}
        <div style="${gridStyle}">
          ${sec.fields.map(f => renderField(f)).join('')}
        </div>
      </div>
    `;
  };

  // Hospital Branding Header
  const headerHtml = `
    <div style="display: flex; justify-content: space-between; align-items: center; border-bottom: 2px solid #000; padding-bottom: 6px; margin-bottom: 8px;">
      <div style="width: 20%; text-align: left;">
        ${hosp.logoUrl ? `<img src="${hosp.logoUrl}" style="max-height: 44px; object-fit: contain;" />` : `
          <div style="font-weight: 900; font-size: 16px; color: #047857; letter-spacing: 1px;">RH</div>
          <div style="font-size: 8.5px; font-weight: bold; color: #475569;">HEALTHCARE</div>
        `}
      </div>
      <div style="width: 60%; text-align: center;">
        <div style="font-size: 15px; font-weight: 900; letter-spacing: 0.5px; text-transform: uppercase;">${hosp.hospitalName || 'RITHEESH HOSPITAL'}</div>
        <div style="font-size: 9px; color: #1e293b; margin-top: 1px;">${hosp.addressLine1 || 'Main Road, Health City'}${hosp.addressLine2 ? ', ' + hosp.addressLine2 : ''}</div>
        <div style="font-size: 9px; font-weight: 600; margin-top: 1px;">
          ☎ ${hosp.phone1 || '04295 224544'}${hosp.phone2 ? ', ' + hosp.phone2 : ', 94421 79699'}
          ${hosp.email ? ` | ✉ ${hosp.email}` : ''}
        </div>
      </div>
      <div style="width: 20%; text-align: right;">
        <div style="display: inline-block; border: 1.5px solid #000; padding: 2px 6px; text-align: center;">
          <div style="font-size: 7.5px; font-weight: bold; letter-spacing: 0.5px;">PRE-AUTH REG</div>
          <div style="font-size: 10px; font-weight: 900; color: #000;">NABH</div>
          <div style="font-size: 7px; font-weight: 700;">ACCREDITED</div>
        </div>
      </div>
    </div>
  `;

  // Demographic Table
  const demographicHtml = `
    <table style="width: 100%; border: 1.5px solid #000; border-collapse: collapse; font-size: 10.5px; margin-bottom: 8px;">
      <tr>
        <td style="border: 1px solid #000; padding: 3px 6px; width: 38%;"><strong>Patient Name :</strong> <span style="font-weight: 600;">${patientName}</span></td>
        <td style="border: 1px solid #000; padding: 3px 6px; width: 16%;"><strong>Age :</strong> <span style="font-weight: 600;">${age ? age + ' Y' : ''}</span></td>
        <td style="border: 1px solid #000; padding: 3px 6px; width: 16%;"><strong>Sex :</strong> <span style="font-weight: 600;">${gender}</span></td>
        <td style="border: 1px solid #000; padding: 3px 6px; width: 30%;"><strong>Hosp. ID:</strong> <span style="font-weight: 600; font-family: monospace;">${uhid}</span></td>
      </tr>
      <tr>
        <td style="border: 1px solid #000; padding: 3px 6px;"><strong>Consultant Name :</strong> <span style="font-weight: 600;">${consultantName}</span></td>
        <td colspan="2" style="border: 1px solid #000; padding: 3px 6px;"><strong>Ward & Room No. :</strong> <span style="font-weight: 600;">${wardRoom}</span></td>
        <td style="border: 1px solid #000; padding: 3px 6px;"><strong>Date :</strong> <span style="font-weight: 600;">${date}</span></td>
      </tr>
    </table>
  `;

  const sectionsHtml = (formDef.sections || []).map(sec => renderSection(sec)).join('');

  return `
    <!DOCTYPE html>
    <html lang="en">
    <head>
      <meta charset="UTF-8">
      <title>${formDef.code} - ${formDef.title}</title>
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
        }
      </style>
    </head>
    <body>
      <div class="page-sheet">
        <div>
          ${headerHtml}
          ${demographicHtml}

          <!-- Form Title -->
          <div style="text-align: center; font-weight: bold; font-size: 13.5px; text-decoration: underline; letter-spacing: 0.5px; margin: 8px 0 12px 0;">
            ${formDef.title}
          </div>

          <!-- Dynamic Sections -->
          ${sectionsHtml}
        </div>

        <!-- Footer -->
        <div class="footer-bar">
          <div>${formDef.code}</div>
          <div>PAGE - 1/${formDef.pageCount || 1}</div>
        </div>
      </div>
    </body>
    </html>
  `;
}

