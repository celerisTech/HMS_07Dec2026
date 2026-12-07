/**
 * OP Case Sheet Dynamic Configuration Types and Default Setup
 * Allows hospital administrators to create, edit, rename, and delete:
 * 1. Co-morbidities checkboxes
 * 2. On Examination checkboxes
 * 3. Vitals parameters (with sub-options like R, L, UL, LL, Sitting, Supine)
 * 4. Systemic Examination sections
 * 5. Rapid Lab Investigation parameters
 */

export interface ComorbidityConfigItem {
  id: string;
  code: string;
  label: string;
  active: boolean;
}

export interface ExaminationConfigItem {
  id: string;
  key: string;
  label: string;
  active: boolean;
}

export interface VitalConfigItem {
  id: string;
  key: string;
  label: string;
  unit?: string;
  placeholder?: string;
  active: boolean;
  options?: string[]; // e.g. ['R', 'L', 'UL', 'LL', 'Sitting', 'Supine']
}

export interface SystemicConfigItem {
  id: string;
  key: string;
  label: string;
  placeholder?: string;
  active: boolean;
}

export interface InvestigationConfigItem {
  id: string;
  key: string;
  label: string;
  unit?: string;
  placeholder?: string;
  active: boolean;
}

export interface OPCaseSheetConfig {
  comorbidities: ComorbidityConfigItem[];
  examinationItems: ExaminationConfigItem[];
  vitalsParameters?: VitalConfigItem[];
  systemicSections: SystemicConfigItem[];
  investigationParameters: InvestigationConfigItem[];
}

export const DEFAULT_OP_CASESHEET_CONFIG: OPCaseSheetConfig = {
  comorbidities: [
    { id: 'cm_1', code: 'DM', label: 'DM', active: true },
    { id: 'cm_2', code: 'HTN', label: 'HTN', active: true },
    { id: 'cm_3', code: 'Seizures', label: 'Seizures', active: true },
    { id: 'cm_4', code: 'Thyroid', label: 'Thyroid', active: true },
    { id: 'cm_5', code: 'CAD', label: 'CAD', active: true },
    { id: 'cm_6', code: 'CKD', label: 'CKD', active: true },
    { id: 'cm_7', code: 'COPD/BA', label: 'COPD/BA', active: true },
    { id: 'cm_8', code: 'CVA/TIA', label: 'CVA/TIA', active: true },
    { id: 'cm_9', code: 'OTHERS', label: 'OTHERS', active: true },
  ],
  examinationItems: [
    { id: 'ex_1', key: 'conscious', label: 'Conscious', active: true },
    { id: 'ex_2', key: 'drowsy', label: 'Drowsy', active: true },
    { id: 'ex_3', key: 'oriented', label: 'Oriented', active: true },
    { id: 'ex_4', key: 'disoriented', label: 'Disoriented', active: true },
    { id: 'ex_5', key: 'febrile', label: 'Febrile', active: true },
    { id: 'ex_6', key: 'afebrile', label: 'Afebrile', active: true },
    { id: 'ex_7', key: 'pallor', label: 'Pallor', active: true },
    { id: 'ex_8', key: 'icterus', label: 'Icterus', active: true },
    { id: 'ex_9', key: 'cyanosis', label: 'Cyanosis', active: true },
    { id: 'ex_10', key: 'clubbing', label: 'Clubbing', active: true },
    { id: 'ex_11', key: 'lymphadenopathy', label: 'Lymphadenopathy', active: true },
    { id: 'ex_12', key: 'edema', label: 'Edema', active: true },
  ],
  vitalsParameters: [
    { id: 'vt_1', key: 'pulseRate', label: 'Pulse Rate', placeholder: '72', unit: 'bpm', active: true },
    {
      id: 'vt_2',
      key: 'bloodPressure',
      label: 'Blood Pressure',
      placeholder: '120/80',
      unit: 'mmHg',
      active: true,
      options: ['R', 'L', 'UL', 'LL', 'Sitting', 'Supine']
    },
    {
      id: 'vt_3',
      key: 'saturation',
      label: 'Oxygen Saturation',
      placeholder: '98',
      unit: '%',
      active: true,
      options: ['RA', 'O2 L/min']
    },
    { id: 'vt_4', key: 'respiratoryRate', label: 'Respiratory Rate', placeholder: '18', unit: 'Cycles/min', active: true },
    { id: 'vt_5', key: 'temperature', label: 'Temperature', placeholder: '98.4', unit: '°F', active: true },
  ],
  systemicSections: [
    { id: 'sys_1', key: 'cvs', label: 'Cardiovascular System', placeholder: 'S1, S2 heard, no murmurs', active: true },
    { id: 'sys_2', key: 'rs', label: 'Respiratory System', placeholder: 'Bilateral vesicular breath sounds', active: true },
    { id: 'sys_3', key: 'pa', label: 'Per Abdomen', placeholder: 'Soft, non-tender, no organomegaly', active: true },
  ],
  investigationParameters: [
    { id: 'inv_1', key: 'hb', label: 'Hb', placeholder: '14.2', unit: 'g/dL', active: true },
    { id: 'inv_2', key: 'tlc', label: 'TLC', placeholder: '7500', unit: '/cumm', active: true },
    { id: 'inv_3', key: 'plt', label: 'Plt', placeholder: '2.5L', unit: '/cumm', active: true },
    { id: 'inv_4', key: 'urea', label: 'Urea', placeholder: '24', unit: 'mg/dL', active: true },
    { id: 'inv_5', key: 'creat', label: 'S.Creat', placeholder: '0.9', unit: 'mg/dL', active: true },
    { id: 'inv_6', key: 'egfr', label: 'eGFR', placeholder: '>90', unit: 'mL/min', active: true },
    { id: 'inv_7', key: 'na', label: 'Na+', placeholder: '138', unit: 'mEq/L', active: true },
    { id: 'inv_8', key: 'k', label: 'K+', placeholder: '4.2', unit: 'mEq/L', active: true },
    { id: 'inv_9', key: 'hco3', label: 'HCO3-', placeholder: '24', unit: 'mEq/L', active: true },
    { id: 'inv_10', key: 'rbs', label: 'RBS', placeholder: '110', unit: 'mg/dL', active: true },
    { id: 'inv_11', key: 'fbs', label: 'FBS', placeholder: '95', unit: 'mg/dL', active: true },
    { id: 'inv_12', key: 'ppbs', label: 'PPBS', placeholder: '130', unit: 'mg/dL', active: true },
    { id: 'inv_13', key: 'hba1c', label: 'HbA1c', placeholder: '5.6 %', unit: '%', active: true },
    { id: 'inv_14', key: 'ecg', label: 'ECG', placeholder: 'Normal Sinus Rhythm', active: true },
    { id: 'inv_15', key: 'tchol', label: 'T.CHOL', placeholder: '180', unit: 'mg/dL', active: true },
    { id: 'inv_16', key: 'tgl', label: 'TGL', placeholder: '140', unit: 'mg/dL', active: true },
    { id: 'inv_17', key: 'ldl', label: 'LDL', placeholder: '100', unit: 'mg/dL', active: true },
    { id: 'inv_18', key: 'others', label: 'OTHERS', placeholder: 'Other lab findings...', active: true },
  ],
};
