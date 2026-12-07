export type CustomFieldType =
  | 'text'
  | 'textarea'
  | 'number'
  | 'date'
  | 'time'
  | 'select'
  | 'options_pills'
  | 'checkbox'
  | 'checklist'
  | 'vitals_grid'
  | 'dynamic_table'
  | 'signatures';

export interface DynamicTableColumn {
  id: string;
  label: string;
  width?: string;
  placeholder?: string;
}

export interface CustomFormField {
  id: string;
  label: string;
  type: CustomFieldType;
  placeholder?: string;
  defaultValue?: any;
  options?: string[]; // for select, options_pills, checklist
  tableColumns?: DynamicTableColumn[]; // for dynamic_table
  unit?: string; // e.g. "mmHg", "°F", "%", "cm", "kg", "ml"
  colSpan?: 1 | 2 | 3 | 4;
  required?: boolean;
  helpText?: string;
}

export interface CustomFormSection {
  id: string;
  title: string;
  description?: string;
  columns?: 1 | 2 | 3 | 4;
  fields: CustomFormField[];
}

export interface CustomFormDefinition {
  id: string;
  code: string; // e.g. "RH/041"
  title: string;
  category: string; // e.g. "INPATIENT_MONITORING"
  stage: string; // e.g. "STAGE_WARD_MONITORING"
  description?: string;
  pageCount: number; // 1 or 2
  imageUrl?: string; // Scanned reference hard-copy photo (data URL or file link)
  sections: CustomFormSection[];
  isActive?: boolean;
  createdAt?: string;
  updatedAt?: string;
}

export const FORM_STAGES_CONFIG = [
  { id: 'STAGE_ADMISSION', label: '1. Admission & Consents', badgeColor: 'bg-indigo-50 text-indigo-700 border-indigo-200' },
  { id: 'STAGE_OT_SURGERY', label: '2. OT & Surgical Suite', badgeColor: 'bg-rose-50 text-rose-700 border-rose-200' },
  { id: 'STAGE_WARD_MONITORING', label: '3. Inpatient Ward Monitoring', badgeColor: 'bg-teal-50 text-teal-700 border-teal-200' },
  { id: 'STAGE_TRANSFUSION_SPECIALIZED', label: '4. Transfusion & Specialized', badgeColor: 'bg-amber-50 text-amber-700 border-amber-200' },
  { id: 'STAGE_DISCHARGE_SUMMARY', label: '5. Discharge & Legal / MRD', badgeColor: 'bg-blue-50 text-blue-700 border-blue-200' }
];

export const FIELD_TYPE_OPTIONS: { type: CustomFieldType; label: string; description: string; icon: string }[] = [
  { type: 'text', label: 'Single Line Text', description: 'Brief clinical value, location, duration', icon: 'Type' },
  { type: 'textarea', label: 'Notes / Paragraph', description: 'Detailed complaints, surgical findings, progress', icon: 'AlignLeft' },
  { type: 'number', label: 'Number / Score', description: 'Numerical input with optional units (ml, cm, score)', icon: 'Hash' },
  { type: 'date', label: 'Date Picker', description: 'Calendar date selection', icon: 'Calendar' },
  { type: 'time', label: 'Time Picker', description: 'Clock time selection (HH:MM)', icon: 'Clock' },
  { type: 'options_pills', label: 'Single Choice Pills', description: 'Toggle buttons (e.g. Walking / Walker / Wheel Chair, Yes / No)', icon: 'ToggleLeft' },
  { type: 'select', label: 'Dropdown List', description: 'Select one option from a dropdown', icon: 'ChevronDown' },
  { type: 'checkbox', label: 'Single Checkbox', description: 'Yes/No consent or verification toggle', icon: 'CheckSquare' },
  { type: 'checklist', label: 'Checklist (Multiple)', description: 'Group of risk factors or safety checklist items', icon: 'ListChecks' },
  { type: 'vitals_grid', label: 'Vital Signs Grid', description: '8 pre-built vitals (Temp, BP, SpO2, Pulse, RR, Pain, Height, Weight)', icon: 'Activity' },
  { type: 'dynamic_table', label: 'Dynamic Multi-Row Table', description: 'Multi-column table with +Add Row button (e.g. Medications, Procedures)', icon: 'Table' },
  { type: 'signatures', label: 'Staff & Patient Signatures', description: 'Staff nurse, attender, and doctor verification box', icon: 'PenTool' }
];

