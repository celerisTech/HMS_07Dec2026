/**
 * WHO ICD-10 Guidelines & Clinical Diagnostic Catalog
 * Dynamic, structured hierarchy: Chapter -> Section Ref (Block) -> Section (Code) -> Sub Section
 */

export interface ICD10Entry {
  id: string;
  code: string;
  description: string;
  chapter: string;
  sectionRef: string;
  section: string;
  subSection?: string;
  category: string;
  isCommon?: boolean;
}

export const WHO_ICD10_CHAPTERS = [
  'Certain infectious and parasitic diseases (A00-B99)',
  'Neoplasms (C00-D48)',
  'Diseases of the blood and blood-forming organs (D50-D89)',
  'Endocrine, nutritional and metabolic diseases (E00-E90)',
  'Mental and behavioural disorders (F00-F99)',
  'Diseases of the nervous system (G00-G99)',
  'Diseases of the eye and adnexa (H00-H59)',
  'Diseases of the ear and mastoid process (H60-H95)',
  'Diseases of the circulatory system (I00-I99)',
  'Diseases of the respiratory system (J00-J99)',
  'Diseases of the digestive system (K00-K93)',
  'Diseases of the skin and subcutaneous tissue (L00-L99)',
  'Diseases of the musculoskeletal system and connective tissue (M00-M99)',
  'Diseases of the genitourinary system (N00-N99)',
  'Pregnancy, childbirth and the puerperium (O00-O99)',
  'Certain conditions originating in the perinatal period (P00-P96)',
  'Congenital malformations, deformations and chromosomal abnormalities (Q00-Q99)',
  'Symptoms, signs and abnormal clinical and laboratory findings (R00-R99)',
  'Injury, poisoning and certain other consequences of external causes (S00-T98)'
];

export const ICD10_MASTER_DATA: ICD10Entry[] = [
  // ── Chapter I: Certain infectious and parasitic diseases (A00-B99) ──
  {
    id: 'A00',
    code: 'A00',
    description: 'Cholera',
    chapter: 'Certain infectious and parasitic diseases (A00-B99)',
    sectionRef: 'Intestinal infectious diseases',
    section: 'A00 - Cholera',
    category: 'Infectious Diseases',
    isCommon: true
  },
  {
    id: 'A01',
    code: 'A01',
    description: 'Typhoid and paratyphoid fevers',
    chapter: 'Certain infectious and parasitic diseases (A00-B99)',
    sectionRef: 'Intestinal infectious diseases',
    section: 'A01 - Typhoid fever',
    category: 'Infectious Diseases',
    isCommon: true
  },
  {
    id: 'A09',
    code: 'A09',
    description: 'Infectious gastroenteritis and colitis, unspecified',
    chapter: 'Certain infectious and parasitic diseases (A00-B99)',
    sectionRef: 'Intestinal infectious diseases',
    section: 'A09 - Gastroenteritis',
    category: 'Infectious Diseases',
    isCommon: true
  },
  {
    id: 'A15',
    code: 'A15',
    description: 'Respiratory tuberculosis, bacteriologically and histologically confirmed',
    chapter: 'Certain infectious and parasitic diseases (A00-B99)',
    sectionRef: 'Tuberculosis',
    section: 'A15 - Pulmonary tuberculosis',
    category: 'Infectious Diseases',
    isCommon: true
  },
  {
    id: 'A33',
    code: 'A33',
    description: 'Tetanus neonatorum',
    chapter: 'Certain infectious and parasitic diseases (A00-B99)',
    sectionRef: 'Other bacterial diseases',
    section: 'A33 - Tetanus neonatorum',
    category: 'Infectious Diseases'
  },
  {
    id: 'A34',
    code: 'A34',
    description: 'Obstetrical tetanus',
    chapter: 'Certain infectious and parasitic diseases (A00-B99)',
    sectionRef: 'Other bacterial diseases',
    section: 'A34 - Obstetrical tetanus',
    category: 'Infectious Diseases'
  },
  {
    id: 'A35',
    code: 'A35',
    description: 'Other tetanus',
    chapter: 'Certain infectious and parasitic diseases (A00-B99)',
    sectionRef: 'Other bacterial diseases',
    section: 'A35 - Other tetanus',
    category: 'Infectious Diseases'
  },
  {
    id: 'A46',
    code: 'A46',
    description: 'Erysipelas',
    chapter: 'Certain infectious and parasitic diseases (A00-B99)',
    sectionRef: 'Other bacterial diseases',
    section: 'A46 - Erysipelas',
    category: 'Infectious Diseases'
  },
  {
    id: 'A55',
    code: 'A55',
    description: 'Chlamydial lymphogranuloma (venereum)',
    chapter: 'Certain infectious and parasitic diseases (A00-B99)',
    sectionRef: 'Infections with predominantly sexual transmission',
    section: 'A55 - Chlamydial lymphogranuloma',
    category: 'Infectious Diseases'
  },
  {
    id: 'A78',
    code: 'A78',
    description: 'Q fever',
    chapter: 'Certain infectious and parasitic diseases (A00-B99)',
    sectionRef: 'Rickettsioses',
    section: 'A78 - Q fever',
    category: 'Infectious Diseases',
    isCommon: true
  },
  {
    id: 'A90',
    code: 'A90',
    description: 'Dengue fever [classical dengue]',
    chapter: 'Certain infectious and parasitic diseases (A00-B99)',
    sectionRef: 'Arthropod-borne viral fevers and haemorrhagic fevers',
    section: 'A90 - Dengue fever',
    category: 'Infectious Diseases',
    isCommon: true
  },
  {
    id: 'A91',
    code: 'A91',
    description: 'Dengue haemorrhagic fever',
    chapter: 'Certain infectious and parasitic diseases (A00-B99)',
    sectionRef: 'Arthropod-borne viral fevers and haemorrhagic fevers',
    section: 'A91 - Dengue haemorrhagic fever',
    category: 'Infectious Diseases',
    isCommon: true
  },
  {
    id: 'A92.0',
    code: 'A92.0',
    description: 'Chikungunya virus disease',
    chapter: 'Certain infectious and parasitic diseases (A00-B99)',
    sectionRef: 'Arthropod-borne viral fevers and haemorrhagic fevers',
    section: 'A92 - Mosquito-borne viral fevers',
    subSection: 'A92.0 Chikungunya',
    category: 'Infectious Diseases',
    isCommon: true
  },
  {
    id: 'B01',
    code: 'B01',
    description: 'Varicella [chickenpox]',
    chapter: 'Certain infectious and parasitic diseases (A00-B99)',
    sectionRef: 'Viral infections characterized by skin lesions',
    section: 'B01 - Varicella',
    category: 'Infectious Diseases',
    isCommon: true
  },
  {
    id: 'B02',
    code: 'B02',
    description: 'Zoster [herpes zoster]',
    chapter: 'Certain infectious and parasitic diseases (A00-B99)',
    sectionRef: 'Viral infections characterized by skin lesions',
    section: 'B02 - Herpes zoster',
    category: 'Infectious Diseases',
    isCommon: true
  },
  {
    id: 'B15',
    code: 'B15',
    description: 'Acute hepatitis A',
    chapter: 'Certain infectious and parasitic diseases (A00-B99)',
    sectionRef: 'Viral hepatitis',
    section: 'B15 - Acute hepatitis A',
    category: 'Infectious Diseases',
    isCommon: true
  },
  {
    id: 'B16',
    code: 'B16',
    description: 'Acute hepatitis B',
    chapter: 'Certain infectious and parasitic diseases (A00-B99)',
    sectionRef: 'Viral hepatitis',
    section: 'B16 - Acute hepatitis B',
    category: 'Infectious Diseases',
    isCommon: true
  },
  {
    id: 'B50',
    code: 'B50',
    description: 'Plasmodium falciparum malaria',
    chapter: 'Certain infectious and parasitic diseases (A00-B99)',
    sectionRef: 'Protozoal diseases',
    section: 'B50 - Falciparum malaria',
    category: 'Infectious Diseases',
    isCommon: true
  },
  {
    id: 'B54',
    code: 'B54',
    description: 'Unspecified malaria',
    chapter: 'Certain infectious and parasitic diseases (A00-B99)',
    sectionRef: 'Protozoal diseases',
    section: 'B54 - Malaria unspecified',
    category: 'Infectious Diseases',
    isCommon: true
  },
  {
    id: 'B99',
    code: 'B99',
    description: 'Other and unspecified infectious diseases (Viral fever)',
    chapter: 'Certain infectious and parasitic diseases (A00-B99)',
    sectionRef: 'Other infectious diseases',
    section: 'B99 - Viral fever / General infection',
    category: 'Infectious Diseases',
    isCommon: true
  },

  // ── Chapter IV: Endocrine, nutritional and metabolic diseases (E00-E90) ──
  {
    id: 'E03.9',
    code: 'E03.9',
    description: 'Hypothyroidism, unspecified',
    chapter: 'Endocrine, nutritional and metabolic diseases (E00-E90)',
    sectionRef: 'Disorders of thyroid gland',
    section: 'E03 - Hypothyroidism',
    subSection: 'E03.9 Unspecified',
    category: 'Endocrine / Metabolic',
    isCommon: true
  },
  {
    id: 'E05.9',
    code: 'E05.9',
    description: 'Thyrotoxicosis [hyperthyroidism], unspecified',
    chapter: 'Endocrine, nutritional and metabolic diseases (E00-E90)',
    sectionRef: 'Disorders of thyroid gland',
    section: 'E05 - Hyperthyroidism',
    subSection: 'E05.9 Unspecified',
    category: 'Endocrine / Metabolic',
    isCommon: true
  },
  {
    id: 'E10',
    code: 'E10',
    description: 'Type 1 diabetes mellitus',
    chapter: 'Endocrine, nutritional and metabolic diseases (E00-E90)',
    sectionRef: 'Diabetes mellitus',
    section: 'E10 - Type 1 diabetes',
    category: 'Endocrine / Metabolic',
    isCommon: true
  },
  {
    id: 'E11',
    code: 'E11',
    description: 'Type 2 diabetes mellitus',
    chapter: 'Endocrine, nutritional and metabolic diseases (E00-E90)',
    sectionRef: 'Diabetes mellitus',
    section: 'E11 - Type 2 diabetes',
    subSection: 'E11.9 Without complications',
    category: 'Endocrine / Metabolic',
    isCommon: true
  },
  {
    id: 'E11.2',
    code: 'E11.2',
    description: 'Type 2 diabetes mellitus with kidney complications (Diabetic Nephropathy)',
    chapter: 'Endocrine, nutritional and metabolic diseases (E00-E90)',
    sectionRef: 'Diabetes mellitus',
    section: 'E11 - Type 2 diabetes',
    subSection: 'E11.2 Renal complications',
    category: 'Endocrine / Metabolic',
    isCommon: true
  },
  {
    id: 'E11.3',
    code: 'E11.3',
    description: 'Type 2 diabetes mellitus with ophthalmic complications (Diabetic Retinopathy)',
    chapter: 'Endocrine, nutritional and metabolic diseases (E00-E90)',
    sectionRef: 'Diabetes mellitus',
    section: 'E11 - Type 2 diabetes',
    subSection: 'E11.3 Eye complications',
    category: 'Endocrine / Metabolic',
    isCommon: true
  },
  {
    id: 'E66.0',
    code: 'E66.0',
    description: 'Obesity due to excess calories',
    chapter: 'Endocrine, nutritional and metabolic diseases (E00-E90)',
    sectionRef: 'Metabolic and nutritional disorders',
    section: 'E66 - Obesity',
    subSection: 'E66.0 Caloric',
    category: 'Endocrine / Metabolic',
    isCommon: true
  },
  {
    id: 'E78.5',
    code: 'E78.5',
    description: 'Hyperlipidaemia, unspecified (Dyslipidemia)',
    chapter: 'Endocrine, nutritional and metabolic diseases (E00-E90)',
    sectionRef: 'Disorders of lipoprotein metabolism',
    section: 'E78 - Dyslipidemia',
    subSection: 'E78.5 Unspecified',
    category: 'Endocrine / Metabolic',
    isCommon: true
  },
  {
    id: 'E79.0',
    code: 'E79.0',
    description: 'Hyperuricaemia without signs of inflammatory arthritis (Gout / High Uric Acid)',
    chapter: 'Endocrine, nutritional and metabolic diseases (E00-E90)',
    sectionRef: 'Purine and pyrimidine metabolism',
    section: 'E79 - Hyperuricemia',
    subSection: 'E79.0 Asymptomatic',
    category: 'Endocrine / Metabolic',
    isCommon: true
  },

  // ── Chapter IX: Diseases of the circulatory system (I00-I99) ──
  {
    id: 'I10',
    code: 'I10',
    description: 'Essential (primary) hypertension',
    chapter: 'Diseases of the circulatory system (I00-I99)',
    sectionRef: 'Hypertensive diseases',
    section: 'I10 - Essential hypertension',
    category: 'Cardiovascular',
    isCommon: true
  },
  {
    id: 'I11.9',
    code: 'I11.9',
    description: 'Hypertensive heart disease without heart failure',
    chapter: 'Diseases of the circulatory system (I00-I99)',
    sectionRef: 'Hypertensive diseases',
    section: 'I11 - Hypertensive heart disease',
    subSection: 'I11.9 Without heart failure',
    category: 'Cardiovascular',
    isCommon: true
  },
  {
    id: 'I20.9',
    code: 'I20.9',
    description: 'Angina pectoris, unspecified',
    chapter: 'Diseases of the circulatory system (I00-I99)',
    sectionRef: 'Ischaemic heart diseases',
    section: 'I20 - Angina pectoris',
    category: 'Cardiovascular',
    isCommon: true
  },
  {
    id: 'I21.9',
    code: 'I21.9',
    description: 'Acute myocardial infarction, unspecified (Heart Attack / STEMI / NSTEMI)',
    chapter: 'Diseases of the circulatory system (I00-I99)',
    sectionRef: 'Ischaemic heart diseases',
    section: 'I21 - Acute myocardial infarction',
    category: 'Cardiovascular',
    isCommon: true
  },
  {
    id: 'I25.1',
    code: 'I25.1',
    description: 'Atherosclerotic heart disease (Coronary Artery Disease / CAD)',
    chapter: 'Diseases of the circulatory system (I00-I99)',
    sectionRef: 'Ischaemic heart diseases',
    section: 'I25 - Chronic ischaemic heart disease',
    subSection: 'I25.1 Atherosclerotic',
    category: 'Cardiovascular',
    isCommon: true
  },
  {
    id: 'I48',
    code: 'I48',
    description: 'Atrial fibrillation and flutter',
    chapter: 'Diseases of the circulatory system (I00-I99)',
    sectionRef: 'Other forms of heart disease',
    section: 'I48 - Arrhythmia / AF',
    category: 'Cardiovascular',
    isCommon: true
  },
  {
    id: 'I50.9',
    code: 'I50.9',
    description: 'Heart failure, unspecified (Congestive Heart Failure / CCF)',
    chapter: 'Diseases of the circulatory system (I00-I99)',
    sectionRef: 'Other forms of heart disease',
    section: 'I50 - Heart failure',
    category: 'Cardiovascular',
    isCommon: true
  },
  {
    id: 'I63.9',
    code: 'I63.9',
    description: 'Cerebral infarction, unspecified (Ischemic Stroke / CVA)',
    chapter: 'Diseases of the circulatory system (I00-I99)',
    sectionRef: 'Cerebrovascular diseases',
    section: 'I63 - Cerebral infarction',
    category: 'Cardiovascular',
    isCommon: true
  },

  // ── Chapter X: Diseases of the respiratory system (J00-J99) ──
  {
    id: 'J00',
    code: 'J00',
    description: 'Acute nasopharyngitis [common cold]',
    chapter: 'Diseases of the respiratory system (J00-J99)',
    sectionRef: 'Acute upper respiratory infections',
    section: 'J00 - Common cold',
    category: 'Respiratory',
    isCommon: true
  },
  {
    id: 'J01.9',
    code: 'J01.9',
    description: 'Acute sinusitis, unspecified',
    chapter: 'Diseases of the respiratory system (J00-J99)',
    sectionRef: 'Acute upper respiratory infections',
    section: 'J01 - Acute sinusitis',
    category: 'Respiratory',
    isCommon: true
  },
  {
    id: 'J02.9',
    code: 'J02.9',
    description: 'Acute pharyngitis, unspecified (Sore Throat)',
    chapter: 'Diseases of the respiratory system (J00-J99)',
    sectionRef: 'Acute upper respiratory infections',
    section: 'J02 - Pharyngitis',
    category: 'Respiratory',
    isCommon: true
  },
  {
    id: 'J03.9',
    code: 'J03.9',
    description: 'Acute tonsillitis, unspecified',
    chapter: 'Diseases of the respiratory system (J00-J99)',
    sectionRef: 'Acute upper respiratory infections',
    section: 'J03 - Tonsillitis',
    category: 'Respiratory',
    isCommon: true
  },
  {
    id: 'J06.9',
    code: 'J06.9',
    description: 'Acute upper respiratory infection, unspecified (URTI)',
    chapter: 'Diseases of the respiratory system (J00-J99)',
    sectionRef: 'Acute upper respiratory infections',
    section: 'J06 - URTI',
    category: 'Respiratory',
    isCommon: true
  },
  {
    id: 'J18.9',
    code: 'J18.9',
    description: 'Pneumonia, unspecified organism',
    chapter: 'Diseases of the respiratory system (J00-J99)',
    sectionRef: 'Influenza and pneumonia',
    section: 'J18 - Pneumonia',
    category: 'Respiratory',
    isCommon: true
  },
  {
    id: 'J20.9',
    code: 'J20.9',
    description: 'Acute bronchitis, unspecified',
    chapter: 'Diseases of the respiratory system (J00-J99)',
    sectionRef: 'Other acute lower respiratory infections',
    section: 'J20 - Acute bronchitis',
    category: 'Respiratory',
    isCommon: true
  },
  {
    id: 'J44.9',
    code: 'J44.9',
    description: 'Chronic obstructive pulmonary disease, unspecified (COPD)',
    chapter: 'Diseases of the respiratory system (J00-J99)',
    sectionRef: 'Chronic lower respiratory diseases',
    section: 'J44 - COPD',
    category: 'Respiratory',
    isCommon: true
  },
  {
    id: 'J45.9',
    code: 'J45.9',
    description: 'Asthma, unspecified (Bronchial Asthma)',
    chapter: 'Diseases of the respiratory system (J00-J99)',
    sectionRef: 'Chronic lower respiratory diseases',
    section: 'J45 - Asthma',
    category: 'Respiratory',
    isCommon: true
  },

  // ── Chapter XI: Diseases of the digestive system (K00-K93) ──
  {
    id: 'K02.9',
    code: 'K02.9',
    description: 'Dental caries, unspecified',
    chapter: 'Diseases of the digestive system (K00-K93)',
    sectionRef: 'Oral cavity and salivary glands',
    section: 'K02 - Dental caries',
    category: 'Gastrointestinal',
    isCommon: true
  },
  {
    id: 'K05.1',
    code: 'K05.1',
    description: 'Chronic gingivitis',
    chapter: 'Diseases of the digestive system (K00-K93)',
    sectionRef: 'Oral cavity and salivary glands',
    section: 'K05 - Gingivitis',
    category: 'Gastrointestinal'
  },
  {
    id: 'K21.9',
    code: 'K21.9',
    description: 'Gastro-oesophageal reflux disease without oesophagitis (GERD / Acid Reflux)',
    chapter: 'Diseases of the digestive system (K00-K93)',
    sectionRef: 'Oesophagus, stomach and duodenum',
    section: 'K21 - GERD',
    category: 'Gastrointestinal',
    isCommon: true
  },
  {
    id: 'K25.9',
    code: 'K25.9',
    description: 'Gastric ulcer, unspecified as acute or chronic, without haemorrhage or perforation',
    chapter: 'Diseases of the digestive system (K00-K93)',
    sectionRef: 'Oesophagus, stomach and duodenum',
    section: 'K25 - Gastric ulcer',
    category: 'Gastrointestinal',
    isCommon: true
  },
  {
    id: 'K29.7',
    code: 'K29.7',
    description: 'Gastritis, unspecified (Acute Gastritis / Dyspepsia)',
    chapter: 'Diseases of the digestive system (K00-K93)',
    sectionRef: 'Oesophagus, stomach and duodenum',
    section: 'K29 - Gastritis',
    category: 'Gastrointestinal',
    isCommon: true
  },
  {
    id: 'K35.8',
    code: 'K35.8',
    description: 'Other and unspecified acute appendicitis',
    chapter: 'Diseases of the digestive system (K00-K93)',
    sectionRef: 'Diseases of appendix',
    section: 'K35 - Acute appendicitis',
    category: 'Gastrointestinal',
    isCommon: true
  },
  {
    id: 'K58.9',
    code: 'K58.9',
    description: 'Irritable bowel syndrome without diarrhoea (IBS)',
    chapter: 'Diseases of the digestive system (K00-K93)',
    sectionRef: 'Noninfective enteritis and colitis',
    section: 'K58 - Irritable bowel syndrome',
    category: 'Gastrointestinal',
    isCommon: true
  },
  {
    id: 'K76.0',
    code: 'K76.0',
    description: 'Fatty (change of) liver, not elsewhere classified (NAFLD / Grade 1-2 Fatty Liver)',
    chapter: 'Diseases of the digestive system (K00-K93)',
    sectionRef: 'Diseases of liver',
    section: 'K76 - Fatty liver',
    category: 'Gastrointestinal',
    isCommon: true
  },
  {
    id: 'K80.2',
    code: 'K80.2',
    description: 'Calculus of gallbladder without cholecystitis (Gallstones / Cholelithiasis)',
    chapter: 'Diseases of the digestive system (K00-K93)',
    sectionRef: 'Gallbladder and biliary tract',
    section: 'K80 - Cholelithiasis',
    category: 'Gastrointestinal',
    isCommon: true
  },

  // ── Chapter XIII: Diseases of the musculoskeletal system (M00-M99) ──
  {
    id: 'M17.9',
    code: 'M17.9',
    description: 'Osteoarthritis of knee, unspecified',
    chapter: 'Diseases of the musculoskeletal system and connective tissue (M00-M99)',
    sectionRef: 'Arthropathies',
    section: 'M17 - Osteoarthritis of knee',
    category: 'Trauma / Surgery',
    isCommon: true
  },
  {
    id: 'M47.8',
    code: 'M47.8',
    description: 'Other spondylosis (Lumbar / Cervical Spondylosis)',
    chapter: 'Diseases of the musculoskeletal system and connective tissue (M00-M99)',
    sectionRef: 'Spondylopathies',
    section: 'M47 - Spondylosis',
    category: 'Trauma / Surgery',
    isCommon: true
  },
  {
    id: 'M51.2',
    code: 'M51.2',
    description: 'Other specified intervertebral disc displacement (Disc Prolapse / PIVD)',
    chapter: 'Diseases of the musculoskeletal system and connective tissue (M00-M99)',
    sectionRef: 'Deforming dorsopathies',
    section: 'M51 - Intervertebral disc disorders',
    category: 'Trauma / Surgery',
    isCommon: true
  },
  {
    id: 'M54.5',
    code: 'M54.5',
    description: 'Low back pain (Lumbago / Mechanical Back Pain)',
    chapter: 'Diseases of the musculoskeletal system and connective tissue (M00-M99)',
    sectionRef: 'Dorsalgias',
    section: 'M54 - Dorsalgia',
    subSection: 'M54.5 Low back pain',
    category: 'Trauma / Surgery',
    isCommon: true
  },
  {
    id: 'M54.3',
    code: 'M54.3',
    description: 'Sciatica',
    chapter: 'Diseases of the musculoskeletal system and connective tissue (M00-M99)',
    sectionRef: 'Dorsalgias',
    section: 'M54 - Dorsalgia',
    subSection: 'M54.3 Sciatica',
    category: 'Trauma / Surgery',
    isCommon: true
  },

  // ── Chapter XIV: Diseases of the genitourinary system (N00-N99) ──
  {
    id: 'N20.0',
    code: 'N20.0',
    description: 'Calculus of kidney (Renal Calculi / Kidney Stones)',
    chapter: 'Diseases of the genitourinary system (N00-N99)',
    sectionRef: 'Urolithiasis',
    section: 'N20 - Calculus of kidney',
    category: 'Gastrointestinal',
    isCommon: true
  },
  {
    id: 'N39.0',
    code: 'N39.0',
    description: 'Urinary tract infection, site not specified (UTI)',
    chapter: 'Diseases of the genitourinary system (N00-N99)',
    sectionRef: 'Other diseases of urinary system',
    section: 'N39 - Urinary tract infection',
    category: 'Infectious Diseases',
    isCommon: true
  },

  // ── Chapter XVIII: Symptoms, signs and abnormal findings (R00-R99) ──
  {
    id: 'R05',
    code: 'R05',
    description: 'Cough',
    chapter: 'Symptoms, signs and abnormal clinical and laboratory findings (R00-R99)',
    sectionRef: 'Symptoms involving respiratory and circulatory systems',
    section: 'R05 - Cough',
    category: 'Symptoms & Signs',
    isCommon: true
  },
  {
    id: 'R07.4',
    code: 'R07.4',
    description: 'Chest pain, unspecified',
    chapter: 'Symptoms, signs and abnormal clinical and laboratory findings (R00-R99)',
    sectionRef: 'Symptoms involving respiratory and circulatory systems',
    section: 'R07 - Chest pain',
    category: 'Symptoms & Signs',
    isCommon: true
  },
  {
    id: 'R10.9',
    code: 'R10.9',
    description: 'Abdominal pain, unspecified (Stomach ache / Colic)',
    chapter: 'Symptoms, signs and abnormal clinical and laboratory findings (R00-R99)',
    sectionRef: 'Symptoms involving digestive system and abdomen',
    section: 'R10 - Abdominal pain',
    category: 'Symptoms & Signs',
    isCommon: true
  },
  {
    id: 'R42',
    code: 'R42',
    description: 'Dizziness and giddiness (Vertigo)',
    chapter: 'Symptoms, signs and abnormal clinical and laboratory findings (R00-R99)',
    sectionRef: 'Symptoms involving nervous and musculoskeletal systems',
    section: 'R42 - Dizziness and giddiness',
    category: 'Symptoms & Signs',
    isCommon: true
  },
  {
    id: 'R50.9',
    code: 'R50.9',
    description: 'Fever, unspecified (Pyrexia of Unknown Origin / PUO)',
    chapter: 'Symptoms, signs and abnormal clinical and laboratory findings (R00-R99)',
    sectionRef: 'General symptoms and signs',
    section: 'R50 - Fever',
    category: 'Symptoms & Signs',
    isCommon: true
  },
  {
    id: 'R51',
    code: 'R51',
    description: 'Headache',
    chapter: 'Symptoms, signs and abnormal clinical and laboratory findings (R00-R99)',
    sectionRef: 'General symptoms and signs',
    section: 'R51 - Headache',
    category: 'Symptoms & Signs',
    isCommon: true
  }
];

// Helper to search ICD-10 entries in memory
export function searchICD10InMemory(query: string, category: string = 'All', limit: number = 30): ICD10Entry[] {
  const q = query.trim().toLowerCase();

  const filtered = ICD10_MASTER_DATA.filter((item) => {
    const matchesCat = category === 'All' || item.category === category || item.chapter.toLowerCase().includes(category.toLowerCase());
    if (!matchesCat) return false;

    if (!q) return true;

    return (
      item.code.toLowerCase().includes(q) ||
      item.description.toLowerCase().includes(q) ||
      `${item.code} - ${item.description}`.toLowerCase().includes(q) ||
      item.section.toLowerCase().includes(q) ||
      item.sectionRef.toLowerCase().includes(q) ||
      item.chapter.toLowerCase().includes(q) ||
      (item.subSection && item.subSection.toLowerCase().includes(q))
    );
  });

  if (!q) return filtered.slice(0, limit);

  const scoreItem = (item: ICD10Entry): number => {
    const code = item.code.toLowerCase();
    const desc = item.description.toLowerCase();
    const codeDesc = `${code} - ${desc}`;
    const sec = item.section.toLowerCase();
    const sub = (item.subSection || '').toLowerCase();
    const secRef = item.sectionRef.toLowerCase();

    if (code === q || codeDesc === q) return 1000;
    if (code.startsWith(q) || codeDesc.startsWith(q)) return 800;

    // Strip leading "CODE - " from section for clean name matching
    const secName = sec.replace(/^[a-z0-9.]+\s*-\s*/i, '').trim();
    if (desc === q || secName === q) return 600;
    if (desc.includes(q) && sec.includes(q)) return 500;
    if (desc.includes(q) || sec.includes(q)) return 400;
    if (sub.includes(q)) return 200;
    if (secRef.includes(q)) return 50;
    return 10;
  };

  return filtered
    .map((item, idx) => ({ item, score: scoreItem(item), idx }))
    .sort((a, b) => b.score - a.score || a.idx - b.idx)
    .slice(0, limit)
    .map((x) => x.item);
}
