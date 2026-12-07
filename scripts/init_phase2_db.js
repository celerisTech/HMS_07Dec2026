const { PrismaClient } = require('../node_modules/prisma-client-custom');
const prisma = new PrismaClient();

async function main() {
  console.log('Connecting to database...');

  // 1. Biomedical Waste (BMW) Daily Log Table
  console.log('Creating bmw_waste_logs table...');
  await prisma.$executeRawUnsafe(`
    CREATE TABLE IF NOT EXISTS bmw_waste_logs (
      id VARCHAR(36) PRIMARY KEY,
      log_date DATE NOT NULL,
      shift VARCHAR(20) DEFAULT 'MORNING',
      department VARCHAR(100) NOT NULL,
      yellow_weight_kg DECIMAL(6,2) DEFAULT 0.00,
      yellow_bags_count INT DEFAULT 0,
      red_weight_kg DECIMAL(6,2) DEFAULT 0.00,
      red_bags_count INT DEFAULT 0,
      white_weight_kg DECIMAL(6,2) DEFAULT 0.00,
      white_bags_count INT DEFAULT 0,
      blue_weight_kg DECIMAL(6,2) DEFAULT 0.00,
      blue_bags_count INT DEFAULT 0,
      total_weight_kg DECIMAL(6,2) DEFAULT 0.00,
      barcode_batch VARCHAR(50) NULL,
      disposal_agency VARCHAR(150) DEFAULT 'GJ Multiclave CPCB Approved',
      vehicle_number VARCHAR(50) NULL,
      handover_status VARCHAR(30) DEFAULT 'PENDING',
      handed_over_at DATETIME NULL,
      recorded_by VARCHAR(100) NOT NULL,
      agency_signature VARCHAR(100) NULL,
      remarks TEXT NULL,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      INDEX idx_bmw_date (log_date),
      INDEX idx_bmw_dept (department),
      INDEX idx_bmw_status (handover_status)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
  `);

  // 2. HAI (Hospital-Acquired Infection) Surveillance Table
  console.log('Creating hai_surveillance_logs table...');
  await prisma.$executeRawUnsafe(`
    CREATE TABLE IF NOT EXISTS hai_surveillance_logs (
      id VARCHAR(36) PRIMARY KEY,
      surveillance_date DATE NOT NULL,
      ward VARCHAR(100) NOT NULL,
      catheter_days INT DEFAULT 0,
      cauti_infections INT DEFAULT 0,
      central_line_days INT DEFAULT 0,
      clabsi_infections INT DEFAULT 0,
      ventilator_days INT DEFAULT 0,
      vap_infections INT DEFAULT 0,
      surgical_cases INT DEFAULT 0,
      ssi_infections INT DEFAULT 0,
      hand_hygiene_audits INT DEFAULT 0,
      hand_hygiene_complied INT DEFAULT 0,
      pathogen_isolated VARCHAR(255) NULL,
      antibiotic_resistant_strain VARCHAR(100) NULL,
      auditor_name VARCHAR(100) NOT NULL,
      remarks TEXT NULL,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      INDEX idx_hai_date (surveillance_date),
      INDEX idx_hai_ward (ward)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
  `);

  // 3. CSSD & Autoclave Sterilization Table
  console.log('Creating cssd_sterilization_logs table...');
  await prisma.$executeRawUnsafe(`
    CREATE TABLE IF NOT EXISTS cssd_sterilization_logs (
      id VARCHAR(36) PRIMARY KEY,
      cycle_number VARCHAR(50) NOT NULL,
      machine_name VARCHAR(100) NOT NULL,
      sterilization_date DATE NOT NULL,
      cycle_start_time VARCHAR(20) NOT NULL,
      cycle_end_time VARCHAR(20) NOT NULL,
      load_type VARCHAR(100) NOT NULL,
      temperature_celsius DECIMAL(5,1) NOT NULL,
      pressure_psi DECIMAL(5,1) NOT NULL,
      hold_time_minutes INT NOT NULL,
      physical_indicator VARCHAR(20) DEFAULT 'PASS',
      chemical_indicator VARCHAR(20) DEFAULT 'PASS',
      biological_indicator VARCHAR(20) DEFAULT 'NEGATIVE',
      release_status VARCHAR(30) DEFAULT 'APPROVED',
      pack_expiry_date DATE NOT NULL,
      operator_name VARCHAR(100) NOT NULL,
      supervisor_name VARCHAR(100) NULL,
      remarks TEXT NULL,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      INDEX idx_cssd_date (sterilization_date),
      INDEX idx_cssd_machine (machine_name),
      INDEX idx_cssd_status (release_status)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
  `);

  // 4. Hospital Policy / SOP Repository Table
  console.log('Creating hospital_policies table...');
  await prisma.$executeRawUnsafe(`
    CREATE TABLE IF NOT EXISTS hospital_policies (
      id VARCHAR(36) PRIMARY KEY,
      policy_code VARCHAR(50) NOT NULL UNIQUE,
      title VARCHAR(255) NOT NULL,
      chapter VARCHAR(50) NOT NULL,
      department VARCHAR(100) NOT NULL,
      version VARCHAR(20) DEFAULT 'v1.0',
      effective_date DATE NOT NULL,
      review_due_date DATE NOT NULL,
      status VARCHAR(30) DEFAULT 'ACTIVE',
      approved_by VARCHAR(100) NOT NULL,
      document_url TEXT NULL,
      summary_content TEXT NOT NULL,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      INDEX idx_policy_chap (chapter),
      INDEX idx_policy_dept (department),
      INDEX idx_policy_status (status)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
  `);

  // 5. Committee Meeting Minutes Table
  console.log('Creating committee_meeting_minutes table...');
  await prisma.$executeRawUnsafe(`
    CREATE TABLE IF NOT EXISTS committee_meeting_minutes (
      id VARCHAR(36) PRIMARY KEY,
      meeting_code VARCHAR(50) NOT NULL UNIQUE,
      committee_name VARCHAR(150) NOT NULL,
      meeting_date DATE NOT NULL,
      chairperson VARCHAR(100) NOT NULL,
      attendees TEXT NOT NULL,
      agenda TEXT NOT NULL,
      discussion_notes TEXT NOT NULL,
      action_items TEXT NOT NULL,
      created_by VARCHAR(100) NOT NULL,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      INDEX idx_committee_name (committee_name),
      INDEX idx_meeting_date (meeting_date)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
  `);

  // 6. Patient Grievances Table
  console.log('Creating patient_grievances table...');
  await prisma.$executeRawUnsafe(`
    CREATE TABLE IF NOT EXISTS patient_grievances (
      id VARCHAR(36) PRIMARY KEY,
      ticket_number VARCHAR(50) NOT NULL UNIQUE,
      patient_id VARCHAR(36) NULL,
      patient_name VARCHAR(150) NOT NULL,
      contact_number VARCHAR(50) NULL,
      department VARCHAR(100) NOT NULL,
      category VARCHAR(100) NOT NULL,
      severity VARCHAR(20) DEFAULT 'MEDIUM',
      is_anonymous BOOLEAN DEFAULT FALSE,
      incident_details TEXT NOT NULL,
      assigned_officer VARCHAR(100) NULL,
      sla_due_date DATETIME NOT NULL,
      status VARCHAR(30) DEFAULT 'OPEN',
      resolution_summary TEXT NULL,
      patient_feedback VARCHAR(30) NULL,
      resolved_at DATETIME NULL,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      INDEX idx_grv_ticket (ticket_number),
      INDEX idx_grv_status (status),
      INDEX idx_grv_dept (department),
      INDEX idx_grv_cat (category)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
  `);

  console.log('All 6 Phase 2 tables created successfully!');

  // Seed sample initial policy documents and committee if empty
  const policyCount = await prisma.$queryRawUnsafe('SELECT COUNT(*) as count FROM hospital_policies');
  if (Number(policyCount[0].count) === 0) {
    console.log('Seeding baseline NABH SOPs...');
    await prisma.$executeRawUnsafe(`
      INSERT INTO hospital_policies (id, policy_code, title, chapter, department, version, effective_date, review_due_date, status, approved_by, summary_content)
      VALUES 
      (UUID(), 'SOP-IPC-01', 'Biomedical Waste Segregation and Disposal Protocol', 'IPC', 'Infection Control', 'v1.0', '2026-01-01', '2027-01-01', 'ACTIVE', 'Dr. Murali M (MS)', 'Mandatory 4-color bin segregation policy compliant with CPCB 2016 Bio-Medical Waste Management Rules. Yellow: Anatomical & soiled, Red: Contaminated plastics, White: Sharps & needles, Blue: Glassware & ampoules.'),
      (UUID(), 'SOP-IPC-02', 'CSSD & Surgical Instrument Sterilization Protocol', 'IPC', 'CSSD', 'v1.0', '2026-01-01', '2027-01-01', 'ACTIVE', 'Dr. Murali M (MS)', 'Class B autoclave validation guidelines including physical, chemical Class 5/6, and weekly Geobacillus stearothermophilus biological spore ampoule tests.'),
      (UUID(), 'SOP-PSQ-01', 'Non-Punitive Incident & Near-Miss Reporting Policy', 'PSQ', 'Quality', 'v1.0', '2026-01-01', '2027-01-01', 'ACTIVE', 'Dr. Murali M (MS)', 'Procedures for voluntary, anonymous, and mandatory clinical incident logging. Requires 5-Why Root Cause Analysis for sentinel events within 48 hours.'),
      (UUID(), 'SOP-PRE-01', 'Patient Rights, Informed Consent & Grievance Redressal', 'PRE', 'Administration', 'v1.0', '2026-01-01', '2027-01-01', 'ACTIVE', 'Medical Director', 'Policy ensuring patient dignity, multi-lingual consent explanation, mandatory E-signatures, and resolution of grievances within 72 hours.');
    `);
  }

  // Seed baseline sample committee minutes if empty
  const commCount = await prisma.$queryRawUnsafe('SELECT COUNT(*) as count FROM committee_meeting_minutes');
  if (Number(commCount[0].count) === 0) {
    console.log('Seeding baseline NABH Committee Minutes...');
    await prisma.$executeRawUnsafe(`
      INSERT INTO committee_meeting_minutes (id, meeting_code, committee_name, meeting_date, chairperson, attendees, agenda, discussion_notes, action_items, created_by)
      VALUES
      (UUID(), 'HICC-2026-Q1', 'Hospital Infection Control Committee (HICC)', '2026-10-15', 'Dr. Murali M', 'Dr. Murali M, Dr. Priya (Microbiologist), Sister Deepa (Infection Control Nurse), Quality Manager, OT In-Charge', 'Review of Q3 HAI Rates (CAUTI/SSI), BMW Disposal audit, CSSD biological test logs', 'Zero sentinel events in OT. CAUTI rate maintained below 1.2 per 1000 catheter-days. Red bag plastic waste compliance reached 98%.', '[{"action":"Conduct hand hygiene 5-moments re-training for ICU nurses","responsiblePerson":"Sister Deepa (ICN)","deadline":"2026-11-01","status":"IN_PROGRESS"},{"action":"Validate calibration certificate for Autoclave 2","responsiblePerson":"CSSD In-Charge","deadline":"2026-10-30","status":"COMPLETED"}]', 'Admin Staff');
    `);
  }

  console.log('Database Phase 2 seeding completed!');
}

main()
  .catch((e) => {
    console.error('Migration error:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
