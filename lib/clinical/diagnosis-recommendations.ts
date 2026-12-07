export interface StructuredDiagnosis {
  id: string;
  code: string;
  description: string;
  chapter: string;
  sectionRef: string;
  section: string;
  subSection?: string;
  additionalFindings?: string;
}

// ICD-10 Clinical Decision Support: Auto Lab Recommendations mapping
export const getRecommendedTestsForDiagnoses = (diagnoses: StructuredDiagnosis[]) => {
  const map: { conditionMatch: string[]; testName: string }[] = [
    { conditionMatch: ['dengue', 'a97'], testName: 'Complete Blood Count (Platelet count)' },
    { conditionMatch: ['dengue', 'a97'], testName: 'Dengue NS1 Antigen & IgM' },
    { conditionMatch: ['typhoid', 'a01'], testName: 'Widal Slide Agglutination Test' },
    { conditionMatch: ['typhoid', 'a01'], testName: 'Complete Blood Count (CBC)' },
    { conditionMatch: ['malaria', 'b54', 'b50'], testName: 'Malarial Parasite (MP/MF Smear)' },
    { conditionMatch: ['diabetes', 'dm', 'e11', 'e10'], testName: 'HbA1c (Glycated Hemoglobin)' },
    { conditionMatch: ['diabetes', 'dm', 'e11', 'e10'], testName: 'Fasting Blood Sugar (FBS)' },
    { conditionMatch: ['diabetes', 'dm', 'e11', 'e10'], testName: 'Post Prandial Blood Sugar (PPBS)' },
    { conditionMatch: ['hypertension', 'htn', 'i10'], testName: 'Serum Creatinine & Electrolytes' },
    { conditionMatch: ['hypertension', 'htn', 'i10'], testName: 'Lipid Profile & ECG' },
    { conditionMatch: ['urinary', 'uti', 'n39'], testName: 'Urine Routine & Microscopic Examination' },
    { conditionMatch: ['urinary', 'uti', 'n39'], testName: 'Urine Culture & Sensitivity' },
    { conditionMatch: ['asthma', 'copd', 'j45'], testName: 'Absolute Eosinophil Count (AEC)' },
    { conditionMatch: ['gerd', 'gastric', 'k21'], testName: 'Upper GI Endoscopy' },
    { conditionMatch: ['q fever', 'a78'], testName: 'Complete Blood Count (CBC)' },
    { conditionMatch: ['q fever', 'a78'], testName: 'Liver Function Test (LFT)' },
  ];

  const results: { name: string; forCondition: string }[] = [];
  const seen = new Set<string>();

  diagnoses.forEach(diag => {
    const text = `${diag.code} ${diag.description} ${diag.section}`.toLowerCase();
    map.forEach(item => {
      if (item.conditionMatch.some(k => text.includes(k))) {
        if (!seen.has(item.testName)) {
          seen.add(item.testName);
          results.push({ name: item.testName, forCondition: diag.code || diag.description });
        }
      }
    });
  });

  return results;
};
