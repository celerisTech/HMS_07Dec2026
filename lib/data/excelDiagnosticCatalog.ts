export interface ExcelTestDefinition {
    testName: string;
    code?: string;
    category: string;
    section: 'LABORATORY' | 'RADIOLOGY' | 'IMAGING';
    specimen: string;
    defaultPrice: number;
    parameters: {
        sno: number;
        name: string;
        general: string;
        unit: string;
        male?: string;
        female?: string;
        children?: string;
    }[];
}

export const EXCEL_DIAGNOSTIC_CATALOG: Record<string, ExcelTestDefinition[]> = {
    'Haematology': [
        {
            testName: 'Complete Blood Count (CBC)',
            code: 'CBC',
            category: 'Haematology',
            section: 'LABORATORY',
            specimen: 'BLOOD',
            defaultPrice: 500,
            parameters: [
                { sno: 1, name: 'Haemoglobin', general: '11 - 16', unit: 'g/dl', male: '13.0 - 17.0', female: '12.0 - 15.0', children: '11.0 - 14.0' },
                { sno: 2, name: 'Total WBC Count', general: '4000 - 10000', unit: 'cells/cumm', male: '4000 - 10000', female: '4000 - 10000', children: '5000 - 12000' },
                { sno: 3, name: 'Neutrophils', general: '50 - 70', unit: '%', male: '50 - 70', female: '50 - 70' },
                { sno: 4, name: 'Lymphocytes', general: '20 - 40', unit: '%', male: '20 - 40', female: '20 - 40' },
                { sno: 5, name: 'Eosinophils', general: '3 - 15', unit: '%', male: '3 - 15', female: '3 - 15' },
                { sno: 6, name: 'Monocytes', general: '2 - 8', unit: '%', male: '2 - 8', female: '2 - 8' },
                { sno: 7, name: 'Basophils', general: '0 - 1', unit: '%', male: '0 - 1', female: '0 - 1' },
                { sno: 8, name: 'Red Blood Cell ( RBC ) Count', general: '3.5 - 5.5', unit: 'million/cumm', male: '4.5 - 5.5', female: '3.8 - 4.8' },
                { sno: 9, name: 'PCV (Hematocrit)', general: '37 - 54', unit: '%', male: '40 - 50', female: '36 - 45' },
                { sno: 10, name: 'MCV', general: '80 - 100', unit: 'fl', male: '80 - 100', female: '80 - 100' },
                { sno: 11, name: 'MCH', general: '27 - 34', unit: 'pg', male: '27 - 34', female: '27 - 34' },
                { sno: 12, name: 'MCHC', general: '32 - 36', unit: 'g/dl', male: '32 - 36', female: '32 - 36' },
                { sno: 13, name: 'Platelet Count', general: '150000 - 400000', unit: 'cells/cumm', male: '150000 - 400000', female: '150000 - 400000' },
                { sno: 14, name: 'Absolute Neutrophils', general: '2000 - 7000', unit: 'cells/cumm' },
                { sno: 15, name: 'Absolute Lymphocytes', general: '800 - 4000', unit: 'cells/cumm' },
                { sno: 16, name: 'Absolute Eosinophils', general: '20 - 500', unit: 'cells/cumm' },
                { sno: 17, name: 'RDW - CV', general: '11 - 16', unit: '%' },
                { sno: 18, name: 'RDW - SD', general: '35 - 56', unit: 'fl' },
                { sno: 19, name: 'MPV', general: '6.5 - 12', unit: 'fl' },
                { sno: 20, name: 'PDW', general: '15 - 17', unit: 'fl' },
                { sno: 21, name: 'PCT', general: '0.108 - 0.282', unit: '%' },
                { sno: 22, name: 'P-LCR', general: '15 - 35', unit: '%' }
            ]
        },
        {
            testName: 'Total WBC count & Differential Count',
            code: 'TC_DC',
            category: 'Haematology',
            section: 'LABORATORY',
            specimen: 'BLOOD',
            defaultPrice: 200,
            parameters: [
                { sno: 1, name: 'Total WBC count', general: '4000 - 10000', unit: 'Cells/cumm' },
                { sno: 2, name: 'Neutrophils', general: '50 - 70', unit: '%' },
                { sno: 3, name: 'Lymphocytes', general: '20 - 40', unit: '%' },
                { sno: 4, name: 'Eosinophils', general: '3 - 15', unit: '%' }
            ]
        },
        {
            testName: 'Heamoglobin (Hb)',
            code: 'HB',
            category: 'Haematology',
            section: 'LABORATORY',
            specimen: 'BLOOD',
            defaultPrice: 150,
            parameters: [
                { sno: 1, name: 'Heamoglobin', general: '11 - 16', unit: 'g/dl', male: '13.0 - 17.0', female: '12.0 - 15.0' }
            ]
        },
        {
            testName: 'Packed Cell Volume (PCV)',
            code: 'PCV',
            category: 'Haematology',
            section: 'LABORATORY',
            specimen: 'BLOOD',
            defaultPrice: 200,
            parameters: [
                { sno: 1, name: 'PCV (Hematocrit)', general: '37 - 54', unit: '%', male: '40 - 50', female: '36 - 45' }
            ]
        },
        {
            testName: 'Platelet Count',
            code: 'PLT',
            category: 'Haematology',
            section: 'LABORATORY',
            specimen: 'BLOOD',
            defaultPrice: 200,
            parameters: [
                { sno: 1, name: 'Platelet Count', general: '150000 - 400000', unit: 'cells/cumm' }
            ]
        },
        {
            testName: 'ESR (Erythrocyte Sedimentation Rate)',
            code: 'ESR',
            category: 'Haematology',
            section: 'LABORATORY',
            specimen: 'BLOOD',
            defaultPrice: 150,
            parameters: [
                { sno: 1, name: 'ESR-1 Hour', general: '12 - 48', unit: 'mm/hr', male: '0 - 15', female: '0 - 20' }
            ]
        },
        {
            testName: 'Blood Grouping and Rh Typing',
            code: 'BG_RH',
            category: 'Haematology',
            section: 'LABORATORY',
            specimen: 'BLOOD',
            defaultPrice: 150,
            parameters: [
                { sno: 1, name: 'Blood Group (ABO)', general: 'A / B / AB / O', unit: '' },
                { sno: 2, name: 'Rh Factor', general: 'Positive / Negative', unit: '' }
            ]
        },
        {
            testName: 'Absolute Eosinophil Count (AEC)',
            code: 'AEC',
            category: 'Haematology',
            section: 'LABORATORY',
            specimen: 'BLOOD',
            defaultPrice: 200,
            parameters: [
                { sno: 1, name: 'Absolute Eosinophil Count', general: '20 - 500', unit: 'cells/cumm' }
            ]
        },
        {
            testName: 'Peripheral Smear Study (PSS)',
            code: 'PSS',
            category: 'Haematology',
            section: 'LABORATORY',
            specimen: 'BLOOD',
            defaultPrice: 500,
            parameters: [
                { sno: 1, name: 'RBC Morphology', general: 'Normocytic Normochromic', unit: '' },
                { sno: 2, name: 'WBC Count & Morphology', general: 'Normal within limits', unit: '' },
                { sno: 3, name: 'Platelets on Smear', general: 'Adequate in numbers', unit: '' },
                { sno: 4, name: 'Malaria Parasites', general: 'Not Seen', unit: '' }
            ]
        }
    ],

    'Biochemistry': [
        {
            testName: 'Renal / Kidney Function Test (RFT/KFT)',
            code: 'RFT',
            category: 'Biochemistry',
            section: 'LABORATORY',
            specimen: 'BLOOD',
            defaultPrice: 650,
            parameters: [
                { sno: 1, name: 'Urea', general: '15 - 45', unit: 'mg/dl' },
                { sno: 2, name: 'Creatinine', general: '0.6 - 1.2', unit: 'mg/dl', male: '0.7 - 1.3', female: '0.6 - 1.1' },
                { sno: 3, name: 'Uric Acid', general: '2.4 - 6.0', unit: 'mg/dl', male: '3.4 - 7.0', female: '2.4 - 6.0' },
                { sno: 4, name: 'Blood Urea Nitrogen (BUN)', general: '7 - 20', unit: 'mg/dl' },
                { sno: 5, name: 'BUN / Creatinine Ratio', general: '10 - 20', unit: '' },
                { sno: 6, name: 'Urea / Creatinine Ratio', general: '20 - 35', unit: '' },
                { sno: 7, name: 'eGFR', general: '> 90', unit: 'ml/min/1.73m2' }
            ]
        },
        {
            testName: 'Liver Function Test (LFT)',
            code: 'LFT',
            category: 'Biochemistry',
            section: 'LABORATORY',
            specimen: 'BLOOD',
            defaultPrice: 750,
            parameters: [
                { sno: 1, name: 'Bilirubin - Total', general: '0.0 - 1.0', unit: 'mg/dl' },
                { sno: 2, name: 'Bilirubin - Direct', general: '0.0 - 0.4', unit: 'mg/dl' },
                { sno: 3, name: 'Bilirubin - Indirect', general: '0.1 - 1.0', unit: 'mg/dl' },
                { sno: 4, name: 'SGOT / AST', general: '5 - 40', unit: 'IU/L' },
                { sno: 5, name: 'SGPT / ALT', general: '5 - 40', unit: 'IU/L' },
                { sno: 6, name: 'Alkaline Phosphatase', general: '98 - 279', unit: 'IU/L' },
                { sno: 7, name: 'GGT (Gamma GT)', general: '10 - 71', unit: 'IU/L' },
                { sno: 8, name: 'Total Protein', general: '6.0 - 8.0', unit: 'g/dl' },
                { sno: 9, name: 'Albumin', general: '3.8 - 5.0', unit: 'g/dl' },
                { sno: 10, name: 'Globulin', general: '2.3 - 3.5', unit: 'g/dl' },
                { sno: 11, name: 'A / G Ratio', general: '1.1 - 2.5', unit: '' }
            ]
        },
        {
            testName: 'Fasting Lipid Profile',
            code: 'LIPID',
            category: 'Biochemistry',
            section: 'LABORATORY',
            specimen: 'BLOOD',
            defaultPrice: 700,
            parameters: [
                { sno: 1, name: 'Total Cholesterol', general: '< 200', unit: 'mg/dl' },
                { sno: 2, name: 'Triglycerides', general: '< 150', unit: 'mg/dl' },
                { sno: 3, name: 'Cholesterol, HDL (Good)', general: '40 - 60', unit: 'mg/dl', male: '> 40', female: '> 50' },
                { sno: 4, name: 'Cholesterol, LDL (Bad)', general: '< 100', unit: 'mg/dl' },
                { sno: 5, name: 'Cholesterol, VLDL', general: '< 30', unit: 'mg/dl' },
                { sno: 6, name: 'Cholesterol / HDL Ratio', general: '< 3.5', unit: '' },
                { sno: 7, name: 'LDL / HDL Ratio', general: '< 2.0', unit: '' }
            ]
        },
        {
            testName: 'Fasting Blood Sugar (FBS)',
            code: 'FBS',
            category: 'Biochemistry',
            section: 'LABORATORY',
            specimen: 'BLOOD',
            defaultPrice: 150,
            parameters: [
                { sno: 1, name: 'Fasting Blood Sugar', general: '70 - 110', unit: 'mg/dl' }
            ]
        },
        {
            testName: 'Post Prandial Blood Sugar (PPBS)',
            code: 'PPBS',
            category: 'Biochemistry',
            section: 'LABORATORY',
            specimen: 'BLOOD',
            defaultPrice: 150,
            parameters: [
                { sno: 1, name: 'Post Prandial Blood Sugar', general: '70 - 160', unit: 'mg/dl' }
            ]
        },
        {
            testName: 'Random Blood Sugar (RBS)',
            code: 'RBS',
            category: 'Biochemistry',
            section: 'LABORATORY',
            specimen: 'BLOOD',
            defaultPrice: 150,
            parameters: [
                { sno: 1, name: 'Random Blood Sugar', general: '70 - 140', unit: 'mg/dl' }
            ]
        },
        {
            testName: 'HbA1C (Glycosylated Hemoglobin)',
            code: 'HBA1C',
            category: 'Biochemistry',
            section: 'LABORATORY',
            specimen: 'BLOOD',
            defaultPrice: 500,
            parameters: [
                { sno: 1, name: 'HbA1C', general: 'Non-Diabetic: 4.2 - 6.0, Good: 6.0 - 7.0, Poor: > 8.0', unit: '%' },
                { sno: 2, name: 'Mean Blood Glucose', general: 'Normal: 90 - 120, Good: 121 - 150', unit: 'mg/dl' }
            ]
        },
        {
            testName: 'Bone Health (Calcium & Phosphorus)',
            code: 'BONE',
            category: 'Biochemistry',
            section: 'LABORATORY',
            specimen: 'BLOOD',
            defaultPrice: 350,
            parameters: [
                { sno: 1, name: 'Calcium', general: '8.5 - 10.5', unit: 'mg/dl' },
                { sno: 2, name: 'Phosphorous', general: '2.5 - 4.5', unit: 'mg/dl' }
            ]
        },
        {
            testName: 'Digestive Enzymes (Amylase & Lipase)',
            code: 'ENZYMES',
            category: 'Biochemistry',
            section: 'LABORATORY',
            specimen: 'BLOOD',
            defaultPrice: 600,
            parameters: [
                { sno: 1, name: 'Serum Amylase', general: '25 - 97', unit: 'IU/L' },
                { sno: 2, name: 'Serum Lipase', general: '13 - 60', unit: 'u/l' }
            ]
        },
        {
            testName: 'Iron Profile',
            code: 'IRON',
            category: 'Biochemistry',
            section: 'LABORATORY',
            specimen: 'BLOOD',
            defaultPrice: 850,
            parameters: [
                { sno: 1, name: 'Iron', general: '50 - 170', unit: 'ug/dl' },
                { sno: 2, name: 'UIBC', general: '135 - 392', unit: 'ug/dl' },
                { sno: 3, name: 'TIBC', general: '205 - 425', unit: 'ug/dl' },
                { sno: 4, name: 'Transferrin Saturation', general: '15 - 50', unit: '%' }
            ]
        }
    ],

    'Electrolytes': [
        {
            testName: 'Serum Electrolytes (Na, K, Cl, HCO3)',
            code: 'ELECTROLYTES',
            category: 'Electrolytes',
            section: 'LABORATORY',
            specimen: 'SERUM',
            defaultPrice: 450,
            parameters: [
                { sno: 1, name: 'Sodium', general: '135 - 155', unit: 'mEq/L' },
                { sno: 2, name: 'Potassium', general: '3.5 - 5.1', unit: 'mEq/L' },
                { sno: 3, name: 'Chloride', general: '98 - 107', unit: 'mEq/L' },
                { sno: 4, name: 'Bicarbonate', general: '22 - 28', unit: 'mEq/L' }
            ]
        }
    ],

    'Endocrinology': [
        {
            testName: 'Thyroid Function Test (Total T3, T4, TSH)',
            code: 'TFT',
            category: 'Endocrinology',
            section: 'LABORATORY',
            specimen: 'BLOOD',
            defaultPrice: 600,
            parameters: [
                { sno: 1, name: 'Triiodothyronine ( T3 )', general: '0.8 - 2.0', unit: 'ng/ml' },
                { sno: 2, name: 'Thyroxine ( T4 )', general: '5.1 - 14.1', unit: 'ug/ml' },
                { sno: 3, name: 'Thyroid Stimulating Hormone ( TSH )', general: '0.27 - 4.2', unit: 'uIU/ml' }
            ]
        },
        {
            testName: 'Free Thyroid Profile (FT3, FT4, TSH)',
            code: 'FREE_TFT',
            category: 'Endocrinology',
            section: 'LABORATORY',
            specimen: 'BLOOD',
            defaultPrice: 750,
            parameters: [
                { sno: 1, name: 'Free Triiodothyronine ( FT3 )', general: '2.00 - 4.43', unit: 'pg/ml' },
                { sno: 2, name: 'Free Thyroxine ( FT4 )', general: '0.920 - 1.710', unit: 'ng/dl' },
                { sno: 3, name: 'Thyroid Stimulating Hormone ( TSH )', general: '0.270 - 4.200', unit: 'uIU/mL' }
            ]
        }
    ],

    'Clinical Pathology': [
        {
            testName: 'Urine Complete Analysis',
            code: 'CUE',
            category: 'Clinical Pathology',
            section: 'LABORATORY',
            specimen: 'URINE',
            defaultPrice: 200,
            parameters: [
                { sno: 1, name: 'Colour', general: 'Pale Yellow', unit: '' },
                { sno: 2, name: 'Appearance', general: 'Clear', unit: '' },
                { sno: 3, name: 'Specific Gravity', general: '1.005 - 1.030', unit: '' },
                { sno: 4, name: 'pH (Reaction)', general: '4.5 - 8.0', unit: '' },
                { sno: 5, name: 'Glucose (Sugar)', general: 'Nil', unit: '' },
                { sno: 6, name: 'Albumin (Protein)', general: 'Nil', unit: '' },
                { sno: 7, name: 'Nitrites', general: 'Nil', unit: '' },
                { sno: 8, name: 'Bilirubin', general: 'Nil', unit: '' },
                { sno: 9, name: 'Urobilinogen', general: 'Normal', unit: '' },
                { sno: 10, name: 'Ketones', general: 'Nil', unit: '' },
                { sno: 11, name: 'Pus cells', general: '0 - 5', unit: 'cells/hpf' },
                { sno: 12, name: 'RBC', general: 'Nil', unit: 'cells/hpf' },
                { sno: 13, name: 'Epithelial cells', general: '0 - 5', unit: 'cells/hpf' },
                { sno: 14, name: 'Casts', general: 'Nil', unit: '' },
                { sno: 15, name: 'Crystals', general: 'Nil', unit: '' }
            ]
        }
    ],

    'Coagulation Assay': [
        {
            testName: 'Coagulation Profile (PT/INR, APTT, BT/CT)',
            code: 'COAGULATION',
            category: 'Coagulation Assay',
            section: 'LABORATORY',
            specimen: 'BLOOD',
            defaultPrice: 650,
            parameters: [
                { sno: 1, name: 'Bleeding Time (BT)', general: '2 - 7', unit: 'min' },
                { sno: 2, name: 'Clotting Time (CT)', general: '4 - 11', unit: 'min' },
                { sno: 3, name: 'Prothrombin Time (PT) - Test', general: '12 - 16', unit: 'secs' },
                { sno: 4, name: 'International Normalized Ratio (INR)', general: '0.8 - 1.2', unit: '' },
                { sno: 5, name: 'APTT', general: '25 - 35', unit: 'seconds' },
                { sno: 6, name: 'D - Dimer', general: '< 500', unit: 'ng/ml' }
            ]
        }
    ],

    'Immuno - Serology': [
        {
            testName: 'Widal Test (Enteric Fever / Typhoid)',
            code: 'WIDAL',
            category: 'Immuno - Serology',
            section: 'LABORATORY',
            specimen: 'SERUM',
            defaultPrice: 350,
            parameters: [
                { sno: 1, name: 'Salmonella Typhi O', general: '< 1:80 (Negative)', unit: 'Titre' },
                { sno: 2, name: 'Salmonella Typhi H', general: '< 1:80 (Negative)', unit: 'Titre' },
                { sno: 3, name: 'Salmonella Paratyphi AH', general: '< 1:80 (Negative)', unit: 'Titre' },
                { sno: 4, name: 'Salmonella Paratyphi BH', general: '< 1:80 (Negative)', unit: 'Titre' }
            ]
        },
        {
            testName: 'Rapid Viral Markers Screen (HIV, HBsAg, HCV)',
            code: 'VIRAL_SCREEN',
            category: 'Immuno - Serology',
            section: 'LABORATORY',
            specimen: 'SERUM',
            defaultPrice: 600,
            parameters: [
                { sno: 1, name: 'HIV - I & II Antibody', general: 'Non-Reactive', unit: '' },
                { sno: 2, name: 'HBsAg (Hepatitis B Surface Antigen)', general: 'Non-Reactive', unit: '' },
                { sno: 3, name: 'HCV (Hepatitis C Antibody)', general: 'Non-Reactive', unit: '' }
            ]
        },
        {
            testName: 'C-Reactive Protein (CRP) & RA Factor',
            code: 'INFLAMMATION',
            category: 'Immuno - Serology',
            section: 'LABORATORY',
            specimen: 'SERUM',
            defaultPrice: 400,
            parameters: [
                { sno: 1, name: 'C-Reactive Protein (CRP)', general: '< 10', unit: 'mg/L' },
                { sno: 2, name: 'RA Factor', general: '< 8', unit: 'IU/L' }
            ]
        },
        {
            testName: 'Cardiac Markers (Troponin - I & T)',
            code: 'TROPONIN',
            category: 'Immuno - Serology',
            section: 'LABORATORY',
            specimen: 'SERUM',
            defaultPrice: 900,
            parameters: [
                { sno: 1, name: 'TROPONIN - I', general: '< 0.3', unit: 'ng/L' },
                { sno: 2, name: 'TROPONIN - T', general: '0 - 0.1', unit: 'ng/mL' }
            ]
        },
        {
            testName: 'Vitamins Profile (Vit D & Vit B12)',
            code: 'VITAMINS',
            category: 'Immuno - Serology',
            section: 'LABORATORY',
            specimen: 'SERUM',
            defaultPrice: 1200,
            parameters: [
                { sno: 1, name: '25 - Hydroxyvitamin D', general: '20 - 50', unit: 'ng/mL' },
                { sno: 2, name: 'Vitamin B12', general: '200 - 900', unit: 'pg/mL' }
            ]
        }
    ]
};
