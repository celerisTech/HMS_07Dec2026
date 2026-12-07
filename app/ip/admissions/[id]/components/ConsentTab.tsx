'use client';

import React, { useState, useEffect, useCallback } from 'react';
import {
  FileCheck, Plus, CheckCircle, AlertTriangle, Eye, Printer, X,
  ShieldCheck, User, Calendar, Clock, FileText, ChevronRight, FolderOpen,
  UserCheck
} from 'lucide-react';
import { toast } from 'sonner';
import SignaturePad from '@/app/components/clinical/SignaturePad';
import { formatDate } from '@/lib/utils/format';
import { printStandardHospitalForm, generateStandardHospitalFormHtml } from '@/lib/reports/form-generator';
import { HOSPITAL_FORMS_REGISTRY, HospitalHeaderConfig } from '@/lib/reports/hospital-forms-registry';

interface ConsentRecord {
  id: string;
  admissionId: string | null;
  patientId: string;
  consentType: string;
  title: string;
  procedureName: string | null;
  risksExplained: string | null;
  alternativesDiscussed: string | null;
  language: string;
  consentContent: string;
  patientOrGuardianName: string;
  relationship: string;
  signatureDataUrl: string;
  witnessName: string | null;
  witnessSignatureDataUrl: string | null;
  doctorName: string | null;
  status: string;
  signedAt: string;
}

const CONSENT_TEMPLATES = {
  GENERAL_ADMISSION: {
    title: 'Medical Consent Form - IP (General Consent for Admission - RH/002)',
    formCode: 'RH/002',
    content: `I hereby give my informed consent to the medical and nursing staff of the Hospital to perform routine clinical diagnostic investigations, administration of medications, nursing care, and emergency interventions necessary for my inpatient care. I have been informed of the hospital policies, patient rights, and responsibilities as mandated under NABH guidelines.`
  },
  SURGICAL_PROCEDURE: {
    title: 'Consent for Surgery Procedure (அறுவை சிகிச்சை அனுமதி - RH/016)',
    formCode: 'RH/016',
    content: `I voluntarily authorize Dr. {DOCTOR} and their designated surgical team to perform the proposed procedure: {PROCEDURE}. The clinical nature, purpose, intended benefits, potential risks, and available alternative treatment modalities have been explained to me in a language I clearly understand. I understand that during surgery, unforeseen conditions may necessitate additional procedures.`
  },
  ANESTHESIA: {
    title: 'Consent for Anaesthesia (மயக்க மருந்து இசைவு - RH/017)',
    formCode: 'RH/017',
    content: `I consent to the administration of General / Regional / Local Anesthesia and sedation deemed necessary by the anesthesiology team for my surgery or procedure. The potential risks of anesthesia including airway difficulties, adverse drug reactions, hemodynamic fluctuations, and post-anesthesia complications have been explained to me.`
  },
  HIGH_RISK: {
    title: 'High Risk Consent Form (அதிக ஆபத்துள்ள சிகிச்சை - RH/015)',
    formCode: 'RH/015',
    content: `I have been explained that my medical condition and proposed procedure carry a significantly higher risk than normal, and may require intensive care (ICU) management. Having understood the clinical risks and potential complications, I hereby grant my high-risk consent.`
  },
  BLOOD_TRANSFUSION: {
    title: 'Consent Form for Transfusion of Blood / Blood Components (RH/028)',
    formCode: 'RH/028',
    content: `I consent to the administration of Whole Blood / Packed Red Cells / Platelets / Plasma as recommended for my medical condition. I understand that despite strict screening, testing, and cross-matching protocols, blood transfusion carries certain rare risks including febrile reactions, allergic responses, and transmission of blood-borne infections.`
  },
  DAMA_LAMA: {
    title: 'Discharge Against Medical Advice - DAMA / LAMA (RH/040)',
    formCode: 'RH/040',
    content: `I am requesting discharge from the hospital against the explicit advice of the attending physician. I understand that the illness is not yet cured and that I undertake full responsibility for any harm, deterioration, or untoward outcome resulting from leaving medical supervision.`
  }
};

export default function ConsentTab({
  admissionId,
  admission
}: {
  admissionId: string;
  admission: any;
}) {
  const [consents, setConsents] = useState<ConsentRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [viewConsent, setViewConsent] = useState<ConsentRecord | null>(null);
  const [hospitalBranding, setHospitalBranding] = useState<HospitalHeaderConfig | undefined>(undefined);

  // Active Staff & Doctors for dropdowns
  const [doctors, setDoctors] = useState<any[]>([]);
  const [nurses, setNurses] = useState<any[]>([]);
  const [isCustomDoctor, setIsCustomDoctor] = useState(false);
  const [isCustomWitness, setIsCustomWitness] = useState(false);

  useEffect(() => {
    fetch('/api/hospital/branding')
      .then(r => r.json())
      .then(res => {
        if (res.success && res.data) {
          setHospitalBranding({
            hospitalName: res.data.hospitalName || 'SARASWATHI HOSPITAL',
            hospitalTamilName: res.data.hospitalName === 'SARASWATHI HOSPITAL' ? 'சரஸ்வதி மருத்துவமனை' : '',
            addressLine1: res.data.address || 'Main Road, Health City, Tamil Nadu - 600001',
            addressLine2: '',
            phone1: res.data.phone || '+919688804285, 044-24567890',
            phone2: res.data.emergencyPhone || '+91 98427 12345',
            email: res.data.email || 'care@celerishospital.com',
            nabhText: res.data.nabhStatus || 'NABH Accredited Healthcare Provider',
            tagline: res.data.subTitle || 'MULTI SPECIALITY HOSPITAL & EMERGENCY CARE',
            logoUrl: res.data.logoUrl || ''
          });
        }
      })
      .catch(() => {});

    // Fetch active doctors
    fetch('/api/employees?type=DOCTOR&status=ACTIVE&limit=100')
      .then(r => r.json())
      .then(res => {
        if (res.success && Array.isArray(res.data)) {
          setDoctors(res.data);
        }
      })
      .catch(() => {});

    // Fetch active Staff Nurses ONLY (no cashiers, front desk, or lab tech)
    fetch('/api/employees?type=NURSE&status=ACTIVE&limit=100')
      .then(r => r.json())
      .then(res => {
        if (res.success && Array.isArray(res.data)) {
          const onlyNurses = res.data.filter((e: any) => e.employeeType === 'NURSE');
          setNurses(onlyNurses.length > 0 ? onlyNurses : res.data.filter((e: any) => e.employeeType !== 'CASHIER' && e.employeeType !== 'ADMIN'));
        }
      })
      .catch(() => {});
  }, []);

  // Form State
  const [consentType, setConsentType] = useState<keyof typeof CONSENT_TEMPLATES>('GENERAL_ADMISSION');
  const [procedureName, setProcedureName] = useState(admission?.diagnosis || '');
  const [risksExplained, setRisksExplained] = useState('Infection, Bleeding, Delayed wound healing, Reaction to medications');
  const [alternativesDiscussed, setAlternativesDiscussed] = useState('Conservative medical management, Non-invasive therapies');
  const [language, setLanguage] = useState('English');
  const [patientOrGuardianName, setPatientOrGuardianName] = useState(
    admission?.patient ? `${admission.patient.firstName} ${admission.patient.lastName}`.trim() : ''
  );
  const [relationship, setRelationship] = useState('Self');
  const [doctorName, setDoctorName] = useState(
    admission?.doctor ? `Dr. ${admission.doctor.firstName} ${admission.doctor.lastName || ''}`.trim() : ''
  );
  const [witnessName, setWitnessName] = useState('');
  const [signatureDataUrl, setSignatureDataUrl] = useState('');
  const [saving, setSaving] = useState(false);

  // Sync doctor default if loaded later
  useEffect(() => {
    if (admission?.doctor && !doctorName) {
      setDoctorName(`Dr. ${admission.doctor.firstName} ${admission.doctor.lastName || ''}`.trim());
    }
  }, [admission?.doctor]);

  // Handle ESC key to dismiss preview or signature modals
  useEffect(() => {
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (viewConsent) setViewConsent(null);
        else if (showModal) setShowModal(false);
      }
    };
    window.addEventListener('keydown', handleEsc);
    return () => window.removeEventListener('keydown', handleEsc);
  }, [viewConsent, showModal]);

  const fetchConsents = async () => {
    setLoading(true);
    try {
      const res = await fetch(`/api/clinical/consents?admissionId=${admissionId}`);
      if (res.ok) {
        const data = await res.json();
        setConsents(Array.isArray(data) ? data : []);
      }
    } catch (e) {
      console.error(e);
      toast.error('Failed to load consents');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchConsents();
  }, [admissionId]);

  const handleSaveConsent = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!signatureDataUrl) {
      toast.error('Patient or Guardian signature is mandatory');
      return;
    }
    if (!patientOrGuardianName.trim()) {
      toast.error('Signatory name is required');
      return;
    }

    setSaving(true);
    try {
      const template = CONSENT_TEMPLATES[consentType];
      const filledContent = template.content
        .replace('{DOCTOR}', doctorName || 'Attending Physician')
        .replace('{PROCEDURE}', procedureName || 'Scheduled Clinical Procedure');

      const payload = {
        admissionId,
        patientId: admission.patientId || admission.patient?.id,
        consentType,
        title: template.title,
        procedureName: consentType === 'SURGICAL_PROCEDURE' ? procedureName : null,
        risksExplained: consentType === 'SURGICAL_PROCEDURE' || consentType === 'ANESTHESIA' ? risksExplained : null,
        alternativesDiscussed: consentType === 'SURGICAL_PROCEDURE' ? alternativesDiscussed : null,
        language,
        consentContent: filledContent,
        patientOrGuardianName: patientOrGuardianName.trim(),
        relationship,
        doctorName: doctorName.trim(),
        witnessName: witnessName.trim() || null,
        signatureDataUrl
      };

      const res = await fetch('/api/clinical/consents', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });

      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.error || 'Failed to save consent');
      }

      toast.success('Informed Consent digitally signed and recorded');
      setShowModal(false);
      setSignatureDataUrl('');
      fetchConsents();
    } catch (err: any) {
      toast.error(err.message || 'Error recording consent');
    } finally {
      setSaving(false);
    }
  };

  // Helper to compile the exact NABH standard replica HTML (Image 3 format)
  const getConsentFormHtml = useCallback((consent: ConsentRecord) => {
    const formCodeMap: Record<string, string> = {
      GENERAL_ADMISSION: 'RH/002',
      SURGICAL_PROCEDURE: 'RH/016',
      ANESTHESIA: 'RH/017',
      HIGH_RISK: 'RH/015',
      BLOOD_TRANSFUSION: 'RH/028',
      DAMA_LAMA: 'RH/040',
    };
    const targetCode = formCodeMap[consent.consentType] || 'RH/002';

    const patFullName = admission?.patient
      ? `${admission.patient.firstName} ${admission.patient.lastName}`.trim()
      : (consent.patientOrGuardianName || 'Patient');

    const wardRoomDisplay = admission?.ward?.wardName
      ? `${admission.ward.wardName} - Room ${admission.roomNumber || admission?.room?.roomNumber || '-'} / Bed ${admission.bedNumber || '-'}`
      : (admission?.bedNumber ? `Bed ${admission.bedNumber}` : 'General Inpatient Ward');

    const docFullName = consent.doctorName || (admission?.doctor ? `Dr. ${admission.doctor.firstName} ${admission.doctor.lastName || ''}`.trim() : 'Duty Medical Officer');
    const witnessFullName = consent.witnessName || 'Duty Staff Nurse / Staff';
    const signatoryFullName = consent.patientOrGuardianName || patFullName;
    const relationshipDisplay = consent.relationship === 'Self' ? `${patFullName} (Self)` : `${signatoryFullName} (${consent.relationship})`;

    return generateStandardHospitalFormHtml({
      formCode: targetCode,
      language: consent.language === 'Tamil' ? 'TA' : consent.language === 'Bilingual' ? 'BILINGUAL' : 'EN',
      hospitalConfig: hospitalBranding,
      context: {
        patientName: patFullName,
        age: admission?.patient?.age,
        gender: admission?.patient?.gender,
        uhid: admission?.patient?.patientId,
        ipNo: admission?.admissionNumber || admissionId.slice(0, 8),
        wardRoom: wardRoomDisplay,
        consultantName: docFullName,
        doctorName: docFullName,
        guardianName: signatoryFullName,
        relation: consent.relationship,
        relationship: consent.relationship,
        witnessName: witnessFullName,
        procedureName: consent.procedureName || admission?.diagnosis,
        diagnosis: admission?.diagnosis,
        date: formatDate(consent.signedAt)
      },
      signatures: {
        patient: consent.signatureDataUrl || undefined,
        witness: consent.witnessSignatureDataUrl || undefined
      },
      customData: {
        relationName: relationshipDisplay,
        witnessName: witnessFullName
      }
    });
  }, [admission, admissionId, hospitalBranding]);

  // Client-side print of the exact official replica standard form
  const printConsent = () => {
    if (!viewConsent) return;
    const formCodeMap: Record<string, string> = {
      GENERAL_ADMISSION: 'RH/002',
      SURGICAL_PROCEDURE: 'RH/016',
      ANESTHESIA: 'RH/017',
      HIGH_RISK: 'RH/015',
      BLOOD_TRANSFUSION: 'RH/028',
      DAMA_LAMA: 'RH/040',
    };
    const targetCode = formCodeMap[viewConsent.consentType] || 'RH/002';

    const patFullName = admission?.patient
      ? `${admission.patient.firstName} ${admission.patient.lastName}`.trim()
      : (viewConsent.patientOrGuardianName || 'Patient');

    const wardRoomDisplay = admission?.ward?.wardName
      ? `${admission.ward.wardName} - Room ${admission.roomNumber || admission?.room?.roomNumber || '-'} / Bed ${admission.bedNumber || '-'}`
      : (admission?.bedNumber ? `Bed ${admission.bedNumber}` : 'General Inpatient Ward');

    const docFullName = viewConsent.doctorName || (admission?.doctor ? `Dr. ${admission.doctor.firstName} ${admission.doctor.lastName || ''}`.trim() : 'Duty Medical Officer');
    const witnessFullName = viewConsent.witnessName || 'Duty Staff Nurse / Staff';
    const signatoryFullName = viewConsent.patientOrGuardianName || patFullName;
    const relationshipDisplay = viewConsent.relationship === 'Self' ? `${patFullName} (Self)` : `${signatoryFullName} (${viewConsent.relationship})`;

    printStandardHospitalForm({
      formCode: targetCode,
      language: viewConsent.language === 'Tamil' ? 'TA' : viewConsent.language === 'Bilingual' ? 'BILINGUAL' : 'EN',
      hospitalConfig: hospitalBranding,
      context: {
        patientName: patFullName,
        age: admission?.patient?.age,
        gender: admission?.patient?.gender,
        uhid: admission?.patient?.patientId,
        ipNo: admission?.admissionNumber || admissionId.slice(0, 8),
        wardRoom: wardRoomDisplay,
        consultantName: docFullName,
        doctorName: docFullName,
        guardianName: signatoryFullName,
        relation: viewConsent.relationship,
        relationship: viewConsent.relationship,
        witnessName: witnessFullName,
        procedureName: viewConsent.procedureName || admission?.diagnosis,
        diagnosis: admission?.diagnosis,
        date: formatDate(viewConsent.signedAt)
      },
      signatures: {
        patient: viewConsent.signatureDataUrl || undefined,
        witness: viewConsent.witnessSignatureDataUrl || undefined
      },
      customData: {
        relationName: relationshipDisplay,
        witnessName: witnessFullName
      }
    });
  };

  const getFormDef = (c: ConsentRecord | null) => {
    if (!c) return { code: 'RH/002', title: 'MEDICAL CONSENT FORM - IP (GENERAL CONSENT FOR ADMISSION)' };
    const formCodeMap: Record<string, string> = {
      GENERAL_ADMISSION: 'RH/002',
      SURGICAL_PROCEDURE: 'RH/016',
      ANESTHESIA: 'RH/017',
      HIGH_RISK: 'RH/015',
      BLOOD_TRANSFUSION: 'RH/028',
      DAMA_LAMA: 'RH/040',
    };
    const code = formCodeMap[c.consentType] || 'RH/002';
    const def = HOSPITAL_FORMS_REGISTRY.find(f => f.code === code);
    return {
      code,
      title: def?.title || c.title || 'MEDICAL CONSENT FORM - IP (GENERAL CONSENT FOR ADMISSION)'
    };
  };

  return (
    <div className="space-y-6">
      {/* Header bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white p-5 border border-slate-200 shadow-2xs">
        <div>
          <div className="flex items-center gap-2">
            <h2 className="text-base font-bold text-slate-900">Informed Consent & E-Signatures</h2>
            <span className="text-[10px] font-bold uppercase tracking-wider bg-emerald-50 text-emerald-700 border border-emerald-200 px-2 py-0.5">
              NABH PRE.2 Standard
            </span>
          </div>
          <p className="text-xs text-slate-500 mt-1">
            Standard hospital printable consent forms (RH/002, RH/015, RH/016, RH/017, RH/028, RH/040) with touch signatures.
          </p>
        </div>
        <div className="flex items-center gap-2.5">
          <button
            onClick={() => {
              setShowModal(true);
              setSignatureDataUrl('');
            }}
            className="px-4 py-2 bg-slate-900 hover:bg-black text-white text-xs font-bold transition flex items-center gap-1.5 cursor-pointer shadow-2xs"
          >
            <Plus size={14} />
            <span>Capture New Consent</span>
          </button>
        </div>
      </div>

      {/* Consents List */}
      {loading ? (
        <div className="p-8 text-center text-slate-400 text-xs">Loading recorded consents...</div>
      ) : consents.length === 0 ? (
        <div className="bg-white border border-slate-200 p-12 text-center space-y-3">
          <FileText size={36} className="mx-auto text-slate-300" />
          <h3 className="text-sm font-bold text-slate-800">No Signed Consent Forms Recorded</h3>
          <p className="text-xs text-slate-500 max-w-md mx-auto">
            Mandatory under NABH PRE.2 guidelines. Capture digital informed consent for admission, surgery, anaesthesia, or blood transfusion.
          </p>
          <button
            onClick={() => {
              setShowModal(true);
              setSignatureDataUrl('');
            }}
            className="px-4 py-2 bg-slate-900 hover:bg-black text-white text-xs font-bold inline-flex items-center gap-1.5 transition cursor-pointer shadow-2xs mt-2"
          >
            <Plus size={14} /> Capture First Consent
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {consents.map((c) => (
            <div
              key={c.id}
              className="bg-white border border-slate-200 p-4 space-y-3 hover:border-slate-400 transition shadow-2xs flex flex-col justify-between"
            >
              <div>
                <div className="flex items-center justify-between text-xs mb-1">
                  <span className="font-bold text-slate-800 flex items-center gap-1.5">
                    <FileCheck size={14} className="text-emerald-600" />
                    <span>{c.title}</span>
                  </span>
                  <span className="text-[10px] bg-emerald-50 text-emerald-800 font-bold px-1.5 py-0.5 border border-emerald-200">
                    SIGNED
                  </span>
                </div>
                <p className="text-[11px] text-slate-500 line-clamp-2 italic font-serif">
                  "{c.consentContent}"
                </p>
              </div>

              {c.procedureName && (
                <div className="text-xs text-slate-700 bg-slate-50 p-2 border border-slate-100">
                  <span className="font-bold">Procedure:</span> {c.procedureName}
                </div>
              )}

              <div className="grid grid-cols-2 gap-2 text-[11px] text-slate-600 border-t border-slate-100 pt-3">
                <div>
                  <span className="text-slate-400 block text-[10px]">Signatory:</span>
                  <span className="font-bold text-slate-800">{c.patientOrGuardianName}</span> ({c.relationship})
                </div>
                <div>
                  <span className="text-slate-400 block text-[10px]">Signed Date & Time:</span>
                  <span className="font-medium text-slate-800">{formatDate(c.signedAt)}</span>
                </div>
                {c.doctorName && (
                  <div>
                    <span className="text-slate-400 block text-[10px]">Doctor:</span>
                    <span className="font-semibold text-slate-800">{c.doctorName}</span>
                  </div>
                )}
                {c.witnessName && (
                  <div>
                    <span className="text-slate-400 block text-[10px]">Witness / Nurse:</span>
                    <span className="font-semibold text-slate-800">{c.witnessName}</span>
                  </div>
                )}
              </div>

              {/* Signature Preview */}
              <div className="border border-slate-200 bg-slate-50 p-2 flex items-center justify-between">
                <div className="text-[10px] text-slate-400 font-medium">Digital Signature:</div>
                {c.signatureDataUrl ? (
                  <img src={c.signatureDataUrl} alt="Signature" className="h-10 max-w-[120px] object-contain" />
                ) : (
                  <span className="text-[10px] text-slate-400 italic">Signed</span>
                )}
              </div>

              <div className="flex items-center justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setViewConsent(c)}
                  className="px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold transition flex items-center gap-1 cursor-pointer"
                >
                  <Eye size={13} /> View / Print Certificate
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Digital Informed Consent Capture Modal (Image 1) */}
      {showModal && (
        <div 
          onClick={(e) => {
            if (e.target === e.currentTarget) setShowModal(false);
          }}
          className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-2xs flex items-center justify-center p-2 sm:p-4 overflow-y-auto"
        >
          <div 
            onClick={(e) => e.stopPropagation()}
            className="bg-white max-w-4xl w-full border border-slate-300 shadow-2xl flex flex-col max-h-[92vh] my-auto overflow-hidden animate-in fade-in zoom-in-95 duration-150"
          >
            {/* Modal Header */}
            <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3.5 bg-slate-50 shrink-0">
              <div className="flex items-center gap-2.5">
                <FileCheck size={18} className="text-blue-700" />
                <div>
                  <h3 className="text-sm font-bold text-slate-900 leading-tight">Digital Informed Consent Form</h3>
                  <p className="text-[11px] text-slate-500">NABH PRE.2 Standard Patient Rights & Informed Choice</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowModal(false)}
                className="text-slate-400 hover:text-slate-700 p-1.5 hover:bg-slate-200 transition cursor-pointer"
                title="Close (Esc)"
              >
                <X size={18} />
              </button>
            </div>

            {/* Modal Content */}
            <form onSubmit={handleSaveConsent} className="flex-1 overflow-y-auto flex flex-col justify-between">
              <div className="p-5 space-y-4">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {/* Left Column: Form Fields */}
                  <div className="space-y-3">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      <div>
                        <label className="text-xs font-bold text-slate-700 block mb-1">Consent Type *</label>
                        <select
                          value={consentType}
                          onChange={(e) => setConsentType(e.target.value as any)}
                          className="w-full text-xs border border-slate-300 p-2 bg-white font-medium"
                        >
                          <option value="GENERAL_ADMISSION">General Admission & Care</option>
                          <option value="SURGICAL_PROCEDURE">Surgery / Invasive Procedure</option>
                          <option value="ANESTHESIA">Anaesthesia Administration</option>
                          <option value="HIGH_RISK">High Risk Consent</option>
                          <option value="BLOOD_TRANSFUSION">Blood Transfusion</option>
                          <option value="DAMA_LAMA">Discharge Against Medical Advice</option>
                        </select>
                      </div>
                      <div>
                        <label className="text-xs font-bold text-slate-700 block mb-1">Language of Explanation *</label>
                        <select
                          value={language}
                          onChange={(e) => setLanguage(e.target.value)}
                          className="w-full text-xs border border-slate-300 p-2 bg-white font-medium"
                        >
                          <option value="English">English</option>
                          <option value="Tamil">Tamil (தமிழ்)</option>
                          <option value="Hindi">Hindi (हिंदी)</option>
                        </select>
                      </div>
                    </div>

                    {consentType === 'SURGICAL_PROCEDURE' && (
                      <div className="space-y-2.5">
                        <div>
                          <label className="text-xs font-bold text-slate-700 block mb-1">Proposed Procedure / Surgery *</label>
                          <input
                            type="text"
                            value={procedureName}
                            onChange={(e) => setProcedureName(e.target.value)}
                            placeholder="e.g. Laparoscopic Appendectomy"
                            className="w-full text-xs border border-slate-300 p-2 font-medium"
                            required
                          />
                        </div>
                        <div>
                          <label className="text-xs font-bold text-slate-700 block mb-1">Potential Risks Explained to Patient *</label>
                          <input
                            type="text"
                            value={risksExplained}
                            onChange={(e) => setRisksExplained(e.target.value)}
                            className="w-full text-xs border border-slate-300 p-2 font-medium"
                            required
                          />
                        </div>
                      </div>
                    )}

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                      <div className="sm:col-span-2">
                        <label className="text-xs font-bold text-slate-700 block mb-1">Patient Or Guardian Name *</label>
                        <input
                          type="text"
                          value={patientOrGuardianName}
                          onChange={(e) => setPatientOrGuardianName(e.target.value)}
                          className="w-full text-xs border border-slate-300 p-2 font-medium"
                          required
                        />
                      </div>
                      <div>
                        <label className="text-xs font-bold text-slate-700 block mb-1">Relationship *</label>
                        <select
                          value={relationship}
                          onChange={(e) => setRelationship(e.target.value)}
                          className="w-full text-xs border border-slate-300 p-2 bg-white font-medium cursor-pointer"
                        >
                          <option value="Self">Self (Patient)</option>
                          <option value="Spouse">Spouse</option>
                          <option value="Parent">Parent / Guardian</option>
                          <option value="Child">Son / Daughter</option>
                          <option value="Relative">Other Relative</option>
                        </select>
                      </div>
                    </div>

                    {/* Attending Doctor & Witness Name Proper Dropdowns */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      {/* Doctor Dropdown */}
                      <div>
                        <div className="flex items-center justify-between mb-1">
                          <label className="text-xs font-bold text-slate-700 block">Attending / Explaining Doctor</label>
                          {isCustomDoctor && (
                            <button
                              type="button"
                              onClick={() => {
                                setIsCustomDoctor(false);
                                setDoctorName(admission?.doctor ? `Dr. ${admission.doctor.firstName} ${admission.doctor.lastName || ''}`.trim() : (doctors[0] ? `Dr. ${doctors[0].firstName} ${doctors[0].lastName || ''}`.trim() : ''));
                              }}
                              className="text-[10px] text-teal-700 hover:underline cursor-pointer font-semibold"
                            >
                              ← Choose from list
                            </button>
                          )}
                        </div>
                        {!isCustomDoctor ? (
                          <select
                            value={doctorName}
                            onChange={(e) => {
                              if (e.target.value === '__OTHER__') {
                                setIsCustomDoctor(true);
                                setDoctorName('');
                              } else {
                                setDoctorName(e.target.value);
                              }
                            }}
                            className="w-full text-xs border border-slate-300 p-2 bg-white font-medium cursor-pointer"
                          >
                            <option value="">Select Doctor...</option>
                            {admission?.doctor && !doctors.some(d => `Dr. ${d.firstName} ${d.lastName || ''}`.trim().toLowerCase() === `Dr. ${admission.doctor.firstName} ${admission.doctor.lastName || ''}`.trim().toLowerCase()) && (
                              <option value={`Dr. ${admission.doctor.firstName} ${admission.doctor.lastName || ''}`.trim()}>
                                Dr. {admission.doctor.firstName} {admission.doctor.lastName || ''} (Assigned Doctor)
                              </option>
                            )}
                            {doctors.map(d => {
                              const docFull = `Dr. ${d.firstName} ${d.lastName || ''}`.trim();
                              return (
                                <option key={d.id} value={docFull}>
                                  {docFull} {d.department ? `(${d.department})` : ''}
                                </option>
                              );
                            })}
                            <option value="__OTHER__">✎ Other Doctor (Type Name)...</option>
                          </select>
                        ) : (
                          <input
                            type="text"
                            value={doctorName}
                            onChange={(e) => setDoctorName(e.target.value)}
                            placeholder="Type doctor's full name..."
                            className="w-full text-xs border border-teal-500 p-2 font-medium bg-white focus:outline-hidden"
                            autoFocus
                          />
                        )}
                      </div>

                      {/* Witness Dropdown (Staff Nurses Only!) */}
                      <div>
                        <div className="flex items-center justify-between mb-1">
                          <label className="text-xs font-bold text-slate-700 block">Witness Name (Nurse / Staff)</label>
                          {isCustomWitness && (
                            <button
                              type="button"
                              onClick={() => {
                                setIsCustomWitness(false);
                                setWitnessName(nurses[0] ? `${nurses[0].firstName} ${nurses[0].lastName || ''}`.trim() : 'Staff Nurse');
                              }}
                              className="text-[10px] text-teal-700 hover:underline cursor-pointer font-semibold"
                            >
                              ← Choose from list
                            </button>
                          )}
                        </div>
                        {!isCustomWitness ? (
                          <select
                            value={witnessName}
                            onChange={(e) => {
                              if (e.target.value === '__OTHER__') {
                                setIsCustomWitness(true);
                                setWitnessName('');
                              } else {
                                setWitnessName(e.target.value);
                              }
                            }}
                            className="w-full text-xs border border-slate-300 p-2 bg-white font-medium cursor-pointer"
                          >
                            <option value="">Select Staff Nurse / Witness...</option>
                            {nurses.map(n => {
                              const nurseFull = `${n.firstName} ${n.lastName || ''}`.trim();
                              return (
                                <option key={n.id} value={nurseFull}>
                                  {nurseFull} (Staff Nurse)
                                </option>
                              );
                            })}
                            <option value="Staff Nurse / Duty Nurse">Staff Nurse / Duty Nurse</option>
                            <option value="__OTHER__">✎ Other Witness (Type Name)...</option>
                          </select>
                        ) : (
                          <input
                            type="text"
                            value={witnessName}
                            onChange={(e) => setWitnessName(e.target.value)}
                            placeholder="Type staff nurse / witness name..."
                            className="w-full text-xs border border-teal-500 p-2 font-medium bg-white focus:outline-hidden"
                            autoFocus
                          />
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Right Column: Declaration Text & Digital Signature */}
                  <div className="space-y-3 flex flex-col justify-between">
                    {/* Consent Text Preview */}
                    <div className="bg-slate-50 border border-slate-200 p-3 space-y-1">
                      <div className="flex items-center justify-between">
                        <span className="text-[10px] font-bold text-slate-600 uppercase tracking-wider block">
                          NABH Informed Declaration Text
                        </span>
                        <span className="text-[10px] text-blue-600 font-semibold">{language}</span>
                      </div>
                      <p className="text-xs text-slate-700 leading-relaxed font-serif italic max-h-24 overflow-y-auto pr-1">
                        {CONSENT_TEMPLATES[consentType].content
                          .replace('{DOCTOR}', doctorName || '[Attending Doctor]')
                          .replace('{PROCEDURE}', procedureName || '[Procedure Name]')}
                      </p>
                    </div>

                    {/* Signature Pad */}
                    <SignaturePad
                      label="Digital Signature of Patient / Legal Guardian"
                      required
                      heightClass="h-28"
                      onSave={setSignatureDataUrl}
                    />
                  </div>
                </div>
              </div>

              {/* Pinned Modal Footer */}
              <div className="flex items-center justify-between px-5 py-3 border-t border-slate-200 bg-slate-50 shrink-0">
                <div className="text-[11px] text-slate-500 hidden sm:block">
                  <span className="font-semibold text-slate-700">Patient:</span> {admission?.patient?.firstName} {admission?.patient?.lastName} ({admission?.patient?.patientId || 'IP'})
                </div>
                <div className="flex items-center gap-2.5 ml-auto">
                  <button
                    type="button"
                    onClick={() => setShowModal(false)}
                    className="px-4 py-2 border border-slate-300 text-slate-700 text-xs font-bold hover:bg-slate-100 transition cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={saving}
                    className="px-5 py-2 bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white text-xs font-bold transition flex items-center gap-1.5 shadow-xs cursor-pointer"
                  >
                    <CheckCircle size={14} /> {saving ? 'Saving...' : 'Authorize & Sign Consent'}
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Official Standard Replica Form Preview Modal (Image 3 format replacing Image 4) */}
      {viewConsent && (() => {
        const formDef = getFormDef(viewConsent);
        return (
          <div 
            onClick={(e) => {
              if (e.target === e.currentTarget) setViewConsent(null);
            }}
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-xs p-2 sm:p-4 animate-in fade-in duration-150"
          >
            <div 
              onClick={(e) => e.stopPropagation()}
              className="bg-white rounded-none border-2 border-slate-700 shadow-2xl w-full max-w-5xl flex flex-col h-[94vh] overflow-hidden"
            >
              {/* Window Header matching Image 3 standard header */}
              <div className="flex items-center justify-between px-5 py-3 border-b border-slate-300 bg-slate-900 text-white shrink-0">
                <div className="flex items-center gap-2.5">
                  <FileCheck size={18} className="text-teal-400 shrink-0" />
                  <div>
                    <h3 className="text-xs sm:text-sm font-bold text-white tracking-wide uppercase">
                      {formDef.code} - {formDef.title}
                    </h3>
                    <p className="text-[10px] text-slate-300 font-medium">
                      Official NABH Inpatient Record Replica • Patient: {admission?.patient?.firstName} {admission?.patient?.lastName} ({admission?.patient?.patientId || 'IP'})
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={printConsent}
                    className="px-3 py-1.5 bg-teal-600 hover:bg-teal-500 text-white text-xs font-bold rounded-none flex items-center gap-1.5 transition cursor-pointer shadow-2xs"
                    title="Print Official Replica Standard Form"
                  >
                    <Printer size={13} />
                    <span>Print Form</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setViewConsent(null)}
                    className="text-slate-300 hover:text-white p-1 hover:bg-slate-800 transition cursor-pointer"
                    title="Close (Esc)"
                  >
                    <X size={18} />
                  </button>
                </div>
              </div>

              {/* Embedded Live Replica Preview (Image 3 format) */}
              <div className="flex-1 bg-slate-200/60 p-2 sm:p-4 overflow-hidden">
                <div className="w-full h-full bg-white shadow-lg border border-slate-400 rounded-none overflow-hidden">
                  <iframe
                    srcDoc={getConsentFormHtml(viewConsent)}
                    title={viewConsent.title || 'Official Standard Consent Form'}
                    className="w-full h-full border-none"
                  />
                </div>
              </div>

              {/* Pinned Action Buttons */}
              <div className="flex items-center justify-between px-5 py-3 border-t border-slate-300 bg-slate-100 shrink-0 print:hidden">
                <div className="text-[11px] text-slate-600 flex items-center gap-2">
                  <span className="font-bold text-slate-800">Verification ID:</span>
                  <span className="font-mono text-[10px] bg-white border border-slate-300 px-1.5 py-0.5 rounded-none">{viewConsent.id.slice(0, 16)}</span>
                  <span className="text-slate-400">•</span>
                  <span className="text-emerald-700 font-semibold flex items-center gap-1">
                    <CheckCircle size={12} />
                    <span>Digitally Authorized & Recorded</span>
                  </span>
                </div>
                <div className="flex items-center gap-2.5">
                  <button
                    type="button"
                    onClick={printConsent}
                    className="px-4 py-2 bg-slate-900 text-white text-xs font-bold hover:bg-black flex items-center gap-1.5 transition cursor-pointer shadow-2xs"
                  >
                    <Printer size={14} /> Print Replica Consent Form
                  </button>
                  <button
                    type="button"
                    onClick={() => setViewConsent(null)}
                    className="px-4 py-2 border border-slate-400 bg-white text-slate-800 text-xs font-bold hover:bg-slate-100 transition cursor-pointer shadow-2xs"
                  >
                    Close
                  </button>
                </div>
              </div>
            </div>
          </div>
        );
      })()}
    </div>
  );
}
