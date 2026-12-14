'use client';

import React from 'react';
import { CustomFormDefinition } from '@/lib/reports/custom-forms-types';
import DynamicFormInteractiveRenderer from '@/app/components/forms/DynamicFormInteractiveRenderer';
import RH007DoctorProgressNotesView from './RH007DoctorProgressNotesView';
import RH012DrugChartMARView from './RH012DrugChartMARView';
import RH008NurseInitialAssessmentView from './RH008NurseInitialAssessmentView';
import RH019WHOChecklistView from './forms/RH019WHOChecklistView';
import MonitoringFormsView from './forms/MonitoringFormsView';
import SurgicalFormsView from './forms/SurgicalFormsView';
import CertificatesLegalFormsView from './forms/CertificatesLegalFormsView';
import GeneralClinicalFormsView from './forms/GeneralClinicalFormsView';

export function renderInteractiveFields(
  code: string,
  data: Record<string, unknown>,
  setData: React.Dispatch<React.SetStateAction<Record<string, any>>>,
  admission: unknown,
  doctors: unknown[] = [],
  nurses: unknown[] = [],
  employees: unknown[] = [],
  customFormDef?: CustomFormDefinition,
  onOpenInvestigation?: () => void,
  onOpenPrescription?: () => void,
  savedFormsMap: Record<string, any> = {},
  onNavigateToForm?: (code: string) => void,
  liveAdmissionMeds: any[] = [],
  liveAdmissionDiags: any[] = [],
  completedBy: string = '',
  onOpenSignatureModal?: (role: 'NURSE' | 'DOCTOR' | 'INCHARGE' | 'DUTY_NURSE', title: string) => void,
  onOpenStopMedModal?: (medIndex: number, medName: string, source: 'RH007' | 'RH012') => void,
  onResumeMedication?: (medName: string) => void,
  onDeleteMedication?: (medName: string) => void,
  onDeleteInvestigation?: (testName: string, itemIds?: string[], options?: { rowIdx?: number; roundDate?: string; removeAllOccurrences?: boolean }) => Promise<boolean> | void
) {
  const updateField = (key: string, value: any) => {
    setData(prev => ({ ...prev, [key]: value }));
  };

  const toggleCheck = (key: string) => {
    setData(prev => ({ ...prev, [key]: !prev[key] }));
  };

  const selectAllInGroup = (keys: string[], targetVal: boolean = true) => {
    setData(prev => {
      const next = { ...prev };
      keys.forEach(k => { next[k] = targetVal; });
      return next;
    });
  };

  if (customFormDef) {
    return (
      <DynamicFormInteractiveRenderer
        formDef={customFormDef}
        data={data}
        updateField={updateField}
        admission={admission}
        completedBy="Staff Nurse"
      />
    );
  }

  const props = {
    code,
    data,
    setData,
    admission,
    doctors,
    nurses,
    employees,
    onOpenInvestigation,
    onOpenPrescription,
    savedFormsMap,
    onNavigateToForm,
    liveAdmissionMeds,
    liveAdmissionDiags,
    completedBy,
    onOpenSignatureModal,
    onOpenStopMedModal,
    onDeleteInvestigation,
  };

  switch (code) {
    case 'RH/007':
      return (
        <RH007DoctorProgressNotesView
          data={data}
          updateField={updateField}
          admission={admission}
          doctors={doctors as any[]}
          completedBy={completedBy}
          liveAdmissionMeds={liveAdmissionMeds}
          liveAdmissionDiags={liveAdmissionDiags}
          savedFormsMap={savedFormsMap}
          onOpenInvestigation={onOpenInvestigation}
          onOpenPrescription={onOpenPrescription}
          onOpenStopMedModal={onOpenStopMedModal}
          onResumeMedication={onResumeMedication}
          onDeleteInvestigation={onDeleteInvestigation}
        />
      );

    case 'RH/012':
      return (
        <RH012DrugChartMARView
          data={data}
          updateField={updateField}
          admission={admission}
          completedBy={completedBy}
          doctors={doctors}
          nurses={nurses}
          employees={employees}
          liveAdmissionMeds={liveAdmissionMeds}
          savedFormsMap={savedFormsMap}
          onOpenPrescription={onOpenPrescription}
          onOpenSignatureModal={onOpenSignatureModal}
          onOpenStopMedModal={onOpenStopMedModal}
          onResumeMedication={onResumeMedication}
        />
      );

    case 'RH/008':
      return (
        <RH008NurseInitialAssessmentView
          data={data}
          updateField={updateField}
          setData={setData}
          admission={admission}
        />
      );

    case 'RH/019':
      return (
        <RH019WHOChecklistView
          data={data}
          updateField={updateField}
          setData={setData}
          toggleCheck={toggleCheck}
          selectAllInGroup={selectAllInGroup}
          admission={admission}
          doctors={doctors}
          nurses={nurses}
        />
      );

    case 'RH/010':
    case 'RH/011':
    case 'RH/013':
    case 'RH/014':
      return <MonitoringFormsView {...props} />;

    case 'RH/015':
    case 'RH/016':
    case 'RH/017':
    case 'RH/018':
    case 'RH/020':
    case 'RH/021':
      return <SurgicalFormsView {...props} />;

    case 'RH/036':
    case 'RH/037':
    case 'RH/038':
    case 'RH/039':
    case 'RH/040':
      return <CertificatesLegalFormsView {...props} />;

    default:
      return <GeneralClinicalFormsView {...props} />;
  }
}
