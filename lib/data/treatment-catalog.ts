/**
 * Hospital Treatments, Physiotherapy, and Clinical Procedures Master Catalog
 */

export interface TreatmentItem {
  id: string;
  name: string;
  category: 'Physiotherapy' | 'Nursing Procedure' | 'Minor Surgery' | 'Rehabilitation' | 'General';
  defaultRate: number;
  duration?: string;
  description?: string;
}

export const TREATMENT_MASTER_CATALOG: TreatmentItem[] = [
  // ── Physiotherapy & Rehabilitation (as in Image 3 & 4) ──
  {
    id: 'TRT-001',
    name: 'Physiotherapy',
    category: 'Physiotherapy',
    defaultRate: 800,
    duration: '45 mins',
    description: 'Comprehensive physical therapy session, active/passive mobilization and pain relief'
  },
  {
    id: 'TRT-002',
    name: 'Chest Physiotherapy',
    category: 'Physiotherapy',
    defaultRate: 600,
    duration: '30 mins',
    description: 'Postural drainage, percussion, and breathing exercise protocol'
  },
  {
    id: 'TRT-003',
    name: 'Cervical / Lumbar Traction Therapy',
    category: 'Physiotherapy',
    defaultRate: 500,
    duration: '20 mins',
    description: 'Mechanical intermittent/continuous spinal traction'
  },
  {
    id: 'TRT-004',
    name: 'IFT / TENS Pain Therapy',
    category: 'Physiotherapy',
    defaultRate: 400,
    duration: '20 mins',
    description: 'Interferential therapy / Transcutaneous electrical nerve stimulation'
  },
  {
    id: 'TRT-005',
    name: 'Ultrasound Therapy (Musculoskeletal)',
    category: 'Physiotherapy',
    defaultRate: 450,
    duration: '15 mins',
    description: 'Therapeutic deep heat ultrasound for soft tissue injury'
  },

  // ── Nursing & Clinical Procedures ──
  {
    id: 'TRT-006',
    name: 'Wound Dressing (Minor)',
    category: 'Nursing Procedure',
    defaultRate: 200,
    description: 'Sterile cleaning and aseptic wound dressing'
  },
  {
    id: 'TRT-007',
    name: 'Wound Dressing (Major / Diabetic Ulcer)',
    category: 'Nursing Procedure',
    defaultRate: 500,
    description: 'Extensive wound debridement, antiseptic packing, and dressing'
  },
  {
    id: 'TRT-008',
    name: 'Nebulization (Single Session)',
    category: 'Nursing Procedure',
    defaultRate: 150,
    description: 'Bronchodilator / Salbutamol nebulization'
  },
  {
    id: 'TRT-009',
    name: 'Suture Removal',
    category: 'Nursing Procedure',
    defaultRate: 250,
    description: 'Aseptic suture removal and post-removal dressing'
  },
  {
    id: 'TRT-010',
    name: 'Foley Catheterization',
    category: 'Nursing Procedure',
    defaultRate: 400,
    description: 'Urethral catheter insertion / replacement'
  },
  {
    id: 'TRT-011',
    name: 'Ryle\'s Tube Insertion (Nasogastric)',
    category: 'Nursing Procedure',
    defaultRate: 400,
    description: 'Nasogastric feeding tube insertion'
  },
  {
    id: 'TRT-012',
    name: 'IV Cannulation & Infusion Set',
    category: 'Nursing Procedure',
    defaultRate: 200,
    description: 'Intravenous access line insertion'
  },
  {
    id: 'TRT-013',
    name: 'IM / IV Injection Administration',
    category: 'Nursing Procedure',
    defaultRate: 100,
    description: 'Single dose parenteral injection administration'
  },

  // ── Minor Surgery & Ortho Procedures ──
  {
    id: 'TRT-014',
    name: 'Plaster / POP Slab Application',
    category: 'Minor Surgery',
    defaultRate: 850,
    description: 'Immobilization cast/slab for fracture or sprain'
  },
  {
    id: 'TRT-015',
    name: 'Abscess Incision & Drainage (I&D)',
    category: 'Minor Surgery',
    defaultRate: 1200,
    description: 'Minor superficial abscess drainage under local anesthesia'
  },
  {
    id: 'TRT-016',
    name: 'Foreign Body Removal (Ear / Nose / Skin)',
    category: 'Minor Surgery',
    defaultRate: 750,
    description: 'Superficial foreign body extraction'
  },
  {
    id: 'TRT-017',
    name: 'Ear Syringing (Unilateral / Bilateral)',
    category: 'Minor Surgery',
    defaultRate: 350,
    description: 'Ear wax cerumen impaction removal'
  }
];

export interface AdvisedTreatmentItem {
  id: string;
  treatmentName: string;
  quantity: number;
  notes: string;
  expectedDate?: string;
  rate: number;
  total: number;
  isBilled?: boolean;
}
