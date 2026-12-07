import { EmployeeType } from 'prisma-client-custom';

export type Privilege = EmployeeType;

export interface ModulePermission {
    view: boolean;
    create: boolean;
    edit: boolean;
    delete: boolean;
}

export type PermissionMatrix = Record<string, ModulePermission>;

export interface AppPermissionModule {
    id: string;
    name: string;
    category: 'Outpatient (OP)' | 'Inpatient (IP)' | 'Billing & Cashier' | 'Diagnostics & Labs' | 'Patient Records' | 'Pharmacy & Operations' | 'Quality & Governance' | 'Administration';
    route: string;
    badge?: string;
    description: string;
}

export const APP_MODULES: AppPermissionModule[] = [
    // 1. Outpatient (OP) Module
    {
        id: 'appointments',
        name: 'Appointments',
        category: 'Outpatient (OP)',
        route: '/appointments',
        badge: 'Calendar',
        description: 'Book doctor appointments, manage waiting/checked/no-show lists, reschedule & check-in to OP',
    },
    {
        id: 'op_registration',
        name: 'OP Registration / Patient Register',
        category: 'Outpatient (OP)',
        route: '/op/register',
        badge: 'Fast Desk',
        description: 'Patient token issue, outpatient registration, doctor allocation & counter fee collection',
    },
    {
        id: 'op_management',
        name: 'Manage OP Visits',
        category: 'Outpatient (OP)',
        route: '/op/visits',
        badge: 'Doctor Queue',
        description: 'Live patient queue tracker, doctor token call status, and patient station flow',
    },
    {
        id: 'doctor_notes',
        name: 'Doctor Consultation & Case Sheet',
        category: 'Outpatient (OP)',
        route: '/op/visits',
        badge: 'Doctor Room',
        description: 'Doctor consultation case sheet, diagnosis, clinical examination & electronic prescriptions',
    },
    {
        id: 'op_nurse_triage',
        name: 'Nurse Triage',
        category: 'Outpatient (OP)',
        route: '/op/visits',
        badge: 'Vitals & Triage',
        description: 'Pre-consultation vitals entry (BP, Pulse, Temp, SpO2, Weight, Height, BMI) & medical history',
    },

    // 2. Inpatient (IP) Module
    {
        id: 'ip_management',
        name: 'In Patient Services / IP Admission',
        category: 'Inpatient (IP)',
        route: '/ip/dashboard',
        badge: 'IPD / Ward',
        description: 'Admit inpatient from OP/Emergency, doctor admission orders, daily IP rounds & discharge',
    },
    {
        id: 'ward_management',
        name: 'Ward & Bed Management',
        category: 'Inpatient (IP)',
        route: '/ip/dashboard?tab=wards',
        badge: 'Rooms & Beds',
        description: 'Live ward bed map, bed occupancy rates, room allocation, and patient bed transfers',
    },
    {
        id: 'consultant_visits',
        name: 'Consultant Visitings',
        category: 'Inpatient (IP)',
        route: '/ip/consultant-visits',
        badge: 'ROUNDS',
        description: 'Doctor inpatient bedside rounds, daily clinical progress notes & visiting fees',
    },

    // 3. Billing & Cashier Module
    {
        id: 'investigation_billing',
        name: 'Investigation Billing',
        category: 'Billing & Cashier',
        route: '/billing/investigation',
        badge: 'Fee Counter',
        description: 'Billing for doctor-prescribed lab tests, radiology scans & treatments (OP & IP queue)',
    },
    {
        id: 'ip_billing',
        name: 'IP Billing',
        category: 'Billing & Cashier',
        route: '/billing/investigation?type=IP',
        badge: 'IP Counter',
        description: 'Admission advance collection, inpatient stay settlement & IP fee counter',
    },
    {
        id: 'daily_collection',
        name: 'Daily Collection Amount',
        category: 'Billing & Cashier',
        route: '/op/daily-collection',
        badge: 'Daily Tally',
        description: 'View daily OP, investigation & counter cash/UPI collection summary',
    },
    {
        id: 'cashier_counter',
        name: 'Cashier & Billing',
        category: 'Billing & Cashier',
        route: '/cashier',
        badge: 'Billing Desk',
        description: 'Counter cash/UPI collection, advance deposit receipts, and doctor fee payment requests',
    },
    {
        id: 'billing_invoices',
        name: 'Final Billing & Invoices',
        category: 'Billing & Cashier',
        route: '/billing/invoices',
        badge: 'Inpatient Invoices',
        description: 'Inpatient stay settlement, itemized hospital bills, discounts, and final payment receipt',
    },
    {
        id: 'daily_reconciliation',
        name: 'Daily Cash Reconciliation',
        category: 'Billing & Cashier',
        route: '/reconciliation',
        badge: 'Accounts Desk',
        description: 'Day-end cash collection tally, cashier shift handover & bank deposit reconciliation',
    },
    {
        id: 'medical_packages',
        name: 'Surgery & Medical Packages',
        category: 'Billing & Cashier',
        route: '/packages',
        badge: 'Package Catalog',
        description: 'Fixed-rate surgical packages, comprehensive health checkup plans & procedure rates',
    },

    // 4. Diagnostics & Laboratory
    {
        id: 'diagnostic_labs',
        name: 'Diagnostics & Lab Services',
        category: 'Diagnostics & Labs',
        route: '/diagnostics',
        badge: 'Laboratory',
        description: 'Biochemistry, Pathology, Microbiology, Blood, Urine, X-Ray, CT, MRI & Ultrasound tests',
    },

    // 5. Patient Records
    {
        id: 'patient_master',
        name: 'Patient Management',
        category: 'Patient Records',
        route: '/patients',
        badge: 'OP & IP',
        description: 'Patient master directory, unique UHID search, demographic profiles & past history',
    },
    {
        id: 'patient_process_flow',
        name: 'Patient Process Flow',
        category: 'Patient Records',
        route: '/dashboard/flow',
        badge: 'Journey Tracker',
        description: 'Stage-by-stage patient journey tracker from entry reception to doctor, lab, and discharge',
    },
    {
        id: 'patient_followups',
        name: 'Patient Follow-Up Register',
        category: 'Patient Records',
        route: '/patients',
        badge: 'Appointments',
        description: 'Patient revisit schedules, follow-up date tracking, reminder calls & re-consultation',
    },

    // 6. Pharmacy & Hospital Assets
    {
        id: 'pharmacy_inventory',
        name: 'Pharmacy & Live Drug Stock',
        category: 'Pharmacy & Operations',
        route: '/inventory/stock',
        badge: 'Pharmacy',
        description: 'Hospital medicine dispensary, real-time drug inventory, batch numbers & expiry monitoring',
    },
    {
        id: 'asset_management',
        name: 'Hospital Assets & Equipment (AMC)',
        category: 'Pharmacy & Operations',
        route: '/admin/assets',
        badge: 'Biomedical Assets',
        description: 'Medical machinery inventory, maintenance schedules, AMC contracts & equipment registry',
    },

    // 7. Quality & Hospital Governance (NABH)
    {
        id: 'infection_control',
        name: 'Infection Control (CSSD & BMW)',
        category: 'Quality & Governance',
        route: '/infection-control',
        badge: 'Infection Control',
        description: 'Biomedical waste management (BMW logs), hospital infection rates & CSSD sterilization records',
    },
    {
        id: 'quality_incidents',
        name: 'NABH Quality & Incident Register',
        category: 'Quality & Governance',
        route: '/quality/incidents',
        badge: 'NABH Quality',
        description: 'Clinical incident reporting, sentinel events, patient falls & 5-Why root cause analysis',
    },
    {
        id: 'governance_sops',
        name: 'Hospital Governance & SOPs',
        category: 'Quality & Governance',
        route: '/governance',
        badge: 'Hospital Policies',
        description: 'Standard operating procedures (SOPs), clinical protocols, and hospital committee minutes',
    },
    {
        id: 'patient_grievances',
        name: 'Patient Grievance Redressal',
        category: 'Quality & Governance',
        route: '/patient-relations/grievances',
        badge: 'Patient Helpdesk',
        description: 'Patient feedback, service complaints, and 72-hour turnaround time resolution tracking',
    },

    // 8. Overview & Administration
    {
        id: 'dashboard_cards',
        name: 'Dashboard Overview & Counters',
        category: 'Administration',
        route: '/dashboard',
        badge: 'Main Dashboard',
        description: 'Main hospital dashboard cards, live admissions counter, token counts & quick statistics',
    },
    {
        id: 'business_summary',
        name: 'Business Revenue Summary',
        category: 'Administration',
        route: '/dashboard',
        badge: 'Revenue Stats',
        description: 'Executive revenue collection summaries, financial totals, and department earnings',
    },
    {
        id: 'analytics_trends',
        name: 'Analytics & Department Trends',
        category: 'Administration',
        route: '/dashboard',
        badge: 'Analytics',
        description: 'Patient volume charts, consultation turnaround times, and department trend metrics',
    },
    {
        id: 'employee_master',
        name: 'Staff & HR Management',
        category: 'Administration',
        route: '/employees',
        badge: 'HR & Roster',
        description: 'Staff directory, doctor consultation fees, shift availability, and duty scheduling',
    },
    {
        id: 'user_accounts',
        name: 'Role Privileges & User Accounts',
        category: 'Administration',
        route: '/users',
        badge: 'Access Security',
        description: 'Staff login usernames, passwords, security roles, and module access permissions',
    },
    {
        id: 'hospital_settings',
        name: 'Hospital Settings',
        category: 'Administration',
        route: '/settings',
        badge: 'Master Settings',
        description: 'Doctor consultation fee masters, diagnostic test charges & hospital configurations',
    },
];

export const DEFAULT_ROLE_PERMISSIONS: Record<string, PermissionMatrix> = {
    ADMIN: APP_MODULES.reduce((acc, m) => {
        acc[m.id] = { view: true, create: true, edit: true, delete: true };
        return acc;
    }, {} as PermissionMatrix),
    DOCTOR: {
        dashboard_cards: { view: true, create: false, edit: false, delete: false },
        business_summary: { view: false, create: false, edit: false, delete: false },
        analytics_trends: { view: true, create: false, edit: false, delete: false },
        appointments: { view: false, create: false, edit: false, delete: false },
        op_registration: { view: true, create: false, edit: false, delete: false },
        op_nurse_triage: { view: true, create: false, edit: true, delete: false },
        op_management: { view: true, create: true, edit: true, delete: false },
        ip_management: { view: true, create: true, edit: true, delete: false },
        patient_master: { view: true, create: true, edit: true, delete: false },
        doctor_notes: { view: true, create: true, edit: true, delete: false },
        patient_followups: { view: true, create: true, edit: true, delete: false },
        patient_process_flow: { view: true, create: true, edit: true, delete: false },
        billing_invoices: { view: false, create: false, edit: false, delete: false },
        investigation_billing: { view: false, create: false, edit: false, delete: false },
        cashier_counter: { view: false, create: false, edit: false, delete: false },
        daily_reconciliation: { view: false, create: false, edit: false, delete: false },
        medical_packages: { view: true, create: false, edit: false, delete: false },
        diagnostic_labs: { view: true, create: true, edit: false, delete: false },
        pharmacy_inventory: { view: true, create: false, edit: false, delete: false },
        ward_management: { view: true, create: false, edit: false, delete: false },
        asset_management: { view: false, create: false, edit: false, delete: false },
        quality_incidents: { view: true, create: true, edit: false, delete: false },
        infection_control: { view: true, create: false, edit: false, delete: false },
        governance_sops: { view: true, create: false, edit: false, delete: false },
        patient_grievances: { view: false, create: false, edit: false, delete: false },
        employee_master: { view: true, create: false, edit: false, delete: false },
        user_accounts: { view: false, create: false, edit: false, delete: false },
        consultant_visits: { view: false, create: false, edit: false, delete: false },
        ip_billing: { view: false, create: false, edit: false, delete: false },
        hospital_settings: { view: false, create: false, edit: false, delete: false },
    },
    NURSE: {
        dashboard_cards: { view: true, create: false, edit: false, delete: false },
        business_summary: { view: false, create: false, edit: false, delete: false },
        analytics_trends: { view: false, create: false, edit: false, delete: false },
        appointments: { view: true, create: false, edit: false, delete: false },
        op_registration: { view: false, create: false, edit: false, delete: false },
        op_nurse_triage: { view: true, create: true, edit: true, delete: false },
        op_management: { view: true, create: false, edit: true, delete: false },
        ip_management: { view: true, create: false, edit: true, delete: false },
        patient_master: { view: false, create: false, edit: false, delete: false },
        doctor_notes: { view: false, create: false, edit: false, delete: false },
        patient_followups: { view: true, create: false, edit: false, delete: false },
        patient_process_flow: { view: true, create: true, edit: true, delete: false },
        billing_invoices: { view: false, create: false, edit: false, delete: false },
        investigation_billing: { view: false, create: false, edit: false, delete: false },
        cashier_counter: { view: false, create: false, edit: false, delete: false },
        daily_reconciliation: { view: false, create: false, edit: false, delete: false },
        medical_packages: { view: false, create: false, edit: false, delete: false },
        diagnostic_labs: { view: false, create: false, edit: false, delete: false },
        pharmacy_inventory: { view: false, create: false, edit: false, delete: false },
        ward_management: { view: true, create: false, edit: true, delete: false },
        asset_management: { view: false, create: false, edit: false, delete: false },
        quality_incidents: { view: true, create: true, edit: false, delete: false },
        infection_control: { view: true, create: true, edit: true, delete: false },
        governance_sops: { view: true, create: false, edit: false, delete: false },
        patient_grievances: { view: false, create: false, edit: false, delete: false },
        employee_master: { view: false, create: false, edit: false, delete: false },
        user_accounts: { view: false, create: false, edit: false, delete: false },
        consultant_visits: { view: true, create: false, edit: true, delete: false },
        ip_billing: { view: false, create: false, edit: false, delete: false },
        hospital_settings: { view: false, create: false, edit: false, delete: false },
    },
    FRONT_DESK: {
        dashboard_cards: { view: true, create: false, edit: false, delete: false },
        business_summary: { view: false, create: false, edit: false, delete: false },
        analytics_trends: { view: false, create: false, edit: false, delete: false },
        appointments: { view: true, create: true, edit: true, delete: false },
        op_registration: { view: true, create: true, edit: true, delete: false },
        op_nurse_triage: { view: false, create: false, edit: false, delete: false },
        op_management: { view: true, create: true, edit: true, delete: false },
        ip_management: { view: true, create: true, edit: true, delete: false },
        patient_master: { view: true, create: true, edit: true, delete: false },
        doctor_notes: { view: false, create: false, edit: false, delete: false },
        patient_followups: { view: true, create: true, edit: false, delete: false },
        patient_process_flow: { view: true, create: true, edit: false, delete: false },
        billing_invoices: { view: true, create: true, edit: true, delete: false },
        investigation_billing: { view: true, create: true, edit: true, delete: false },
        cashier_counter: { view: true, create: true, edit: true, delete: false },
        daily_reconciliation: { view: false, create: false, edit: false, delete: false },
        medical_packages: { view: false, create: false, edit: false, delete: false },
        diagnostic_labs: { view: false, create: false, edit: false, delete: false },
        pharmacy_inventory: { view: false, create: false, edit: false, delete: false },
        ward_management: { view: true, create: false, edit: false, delete: false },
        asset_management: { view: false, create: false, edit: false, delete: false },
        quality_incidents: { view: false, create: false, edit: false, delete: false },
        infection_control: { view: false, create: false, edit: false, delete: false },
        governance_sops: { view: false, create: false, edit: false, delete: false },
        patient_grievances: { view: false, create: false, edit: false, delete: false },
        employee_master: { view: false, create: false, edit: false, delete: false },
        user_accounts: { view: false, create: false, edit: false, delete: false },
        consultant_visits: { view: true, create: true, edit: true, delete: false },
        ip_billing: { view: true, create: true, edit: true, delete: false },
        daily_collection: { view: true, create: false, edit: false, delete: false },
        hospital_settings: { view: false, create: false, edit: false, delete: false },
    },
    CASHIER: {
        dashboard_cards: { view: true, create: false, edit: false, delete: false },
        business_summary: { view: true, create: false, edit: false, delete: false },
        analytics_trends: { view: false, create: false, edit: false, delete: false },
        op_registration: { view: true, create: false, edit: false, delete: false },
        op_nurse_triage: { view: false, create: false, edit: false, delete: false },
        op_management: { view: true, create: false, edit: false, delete: false },
        ip_management: { view: false, create: false, edit: false, delete: false },
        patient_master: { view: true, create: false, edit: false, delete: false },
        doctor_notes: { view: false, create: false, edit: false, delete: false },
        patient_followups: { view: false, create: false, edit: false, delete: false },
        patient_process_flow: { view: false, create: false, edit: false, delete: false },
        billing_invoices: { view: true, create: true, edit: true, delete: false },
        investigation_billing: { view: true, create: true, edit: true, delete: false },
        cashier_counter: { view: true, create: true, edit: true, delete: false },
        daily_reconciliation: { view: true, create: true, edit: false, delete: false },
        medical_packages: { view: true, create: false, edit: false, delete: false },
        diagnostic_labs: { view: false, create: false, edit: false, delete: false },
        pharmacy_inventory: { view: false, create: false, edit: false, delete: false },
        ward_management: { view: false, create: false, edit: false, delete: false },
        asset_management: { view: false, create: false, edit: false, delete: false },
        quality_incidents: { view: false, create: false, edit: false, delete: false },
        infection_control: { view: false, create: false, edit: false, delete: false },
        governance_sops: { view: false, create: false, edit: false, delete: false },
        patient_grievances: { view: false, create: false, edit: false, delete: false },
        employee_master: { view: false, create: false, edit: false, delete: false },
        user_accounts: { view: false, create: false, edit: false, delete: false },
        consultant_visits: { view: true, create: true, edit: true, delete: false },
        ip_billing: { view: true, create: true, edit: true, delete: false },
        daily_collection: { view: true, create: false, edit: false, delete: false },
        hospital_settings: { view: false, create: false, edit: false, delete: false },
    },
    LAB_SERVICE: {
        dashboard_cards: { view: true, create: false, edit: false, delete: false },
        business_summary: { view: false, create: false, edit: false, delete: false },
        analytics_trends: { view: false, create: false, edit: false, delete: false },
        appointments: { view: false, create: false, edit: false, delete: false },
        op_registration: { view: false, create: false, edit: false, delete: false },
        op_nurse_triage: { view: false, create: false, edit: false, delete: false },
        op_management: { view: false, create: false, edit: false, delete: false },
        ip_management: { view: false, create: false, edit: false, delete: false },
        patient_master: { view: false, create: false, edit: false, delete: false },
        doctor_notes: { view: false, create: false, edit: false, delete: false },
        patient_followups: { view: false, create: false, edit: false, delete: false },
        patient_process_flow: { view: false, create: false, edit: false, delete: false },
        billing_invoices: { view: false, create: false, edit: false, delete: false },
        investigation_billing: { view: false, create: false, edit: false, delete: false },
        cashier_counter: { view: false, create: false, edit: false, delete: false },
        daily_reconciliation: { view: false, create: false, edit: false, delete: false },
        medical_packages: { view: false, create: false, edit: false, delete: false },
        diagnostic_labs: { view: true, create: true, edit: true, delete: false },
        pharmacy_inventory: { view: false, create: false, edit: false, delete: false },
        ward_management: { view: false, create: false, edit: false, delete: false },
        asset_management: { view: false, create: false, edit: false, delete: false },
        quality_incidents: { view: false, create: false, edit: false, delete: false },
        infection_control: { view: false, create: false, edit: false, delete: false },
        governance_sops: { view: false, create: false, edit: false, delete: false },
        patient_grievances: { view: false, create: false, edit: false, delete: false },
        employee_master: { view: false, create: false, edit: false, delete: false },
        user_accounts: { view: false, create: false, edit: false, delete: false },
    },
    WARD_MANAGEMENT: {
        dashboard_cards: { view: true, create: false, edit: false, delete: false },
        business_summary: { view: false, create: false, edit: false, delete: false },
        analytics_trends: { view: false, create: false, edit: false, delete: false },
        appointments: { view: true, create: false, edit: false, delete: false },
        op_registration: { view: false, create: false, edit: false, delete: false },
        op_nurse_triage: { view: false, create: false, edit: false, delete: false },
        op_management: { view: false, create: false, edit: false, delete: false },
        ip_management: { view: true, create: false, edit: true, delete: false },
        patient_master: { view: true, create: false, edit: false, delete: false },
        doctor_notes: { view: false, create: false, edit: false, delete: false },
        patient_followups: { view: false, create: false, edit: false, delete: false },
        patient_process_flow: { view: true, create: false, edit: true, delete: false },
        billing_invoices: { view: false, create: false, edit: false, delete: false },
        investigation_billing: { view: false, create: false, edit: false, delete: false },
        cashier_counter: { view: false, create: false, edit: false, delete: false },
        daily_reconciliation: { view: false, create: false, edit: false, delete: false },
        medical_packages: { view: false, create: false, edit: false, delete: false },
        diagnostic_labs: { view: false, create: false, edit: false, delete: false },
        pharmacy_inventory: { view: false, create: false, edit: false, delete: false },
        ward_management: { view: true, create: true, edit: true, delete: true },
        asset_management: { view: false, create: false, edit: false, delete: false },
        quality_incidents: { view: true, create: true, edit: false, delete: false },
        infection_control: { view: true, create: true, edit: false, delete: false },
        governance_sops: { view: true, create: false, edit: false, delete: false },
        patient_grievances: { view: false, create: false, edit: false, delete: false },
        employee_master: { view: false, create: false, edit: false, delete: false },
        user_accounts: { view: false, create: false, edit: false, delete: false },
    },
    ASSET_MANAGEMENT: {
        dashboard_cards: { view: true, create: false, edit: false, delete: false },
        business_summary: { view: false, create: false, edit: false, delete: false },
        analytics_trends: { view: false, create: false, edit: false, delete: false },
        appointments: { view: true, create: false, edit: false, delete: false },
        op_registration: { view: false, create: false, edit: false, delete: false },
        op_nurse_triage: { view: false, create: false, edit: false, delete: false },
        op_management: { view: false, create: false, edit: false, delete: false },
        ip_management: { view: false, create: false, edit: false, delete: false },
        patient_master: { view: false, create: false, edit: false, delete: false },
        doctor_notes: { view: false, create: false, edit: false, delete: false },
        patient_followups: { view: false, create: false, edit: false, delete: false },
        patient_process_flow: { view: false, create: false, edit: false, delete: false },
        billing_invoices: { view: false, create: false, edit: false, delete: false },
        investigation_billing: { view: false, create: false, edit: false, delete: false },
        cashier_counter: { view: false, create: false, edit: false, delete: false },
        daily_reconciliation: { view: false, create: false, edit: false, delete: false },
        medical_packages: { view: false, create: false, edit: false, delete: false },
        diagnostic_labs: { view: false, create: false, edit: false, delete: false },
        pharmacy_inventory: { view: false, create: false, edit: false, delete: false },
        ward_management: { view: false, create: false, edit: false, delete: false },
        asset_management: { view: true, create: true, edit: true, delete: true },
        quality_incidents: { view: true, create: true, edit: false, delete: false },
        infection_control: { view: false, create: false, edit: false, delete: false },
        governance_sops: { view: true, create: false, edit: false, delete: false },
        patient_grievances: { view: false, create: false, edit: false, delete: false },
        employee_master: { view: false, create: false, edit: false, delete: false },
        user_accounts: { view: false, create: false, edit: false, delete: false },
    },
};

// Aliases for sub-roles
DEFAULT_ROLE_PERMISSIONS.BILLING_CLERK = DEFAULT_ROLE_PERMISSIONS.CASHIER;
DEFAULT_ROLE_PERMISSIONS.ACCOUNTANT = DEFAULT_ROLE_PERMISSIONS.CASHIER;
DEFAULT_ROLE_PERMISSIONS.LAB_BLOOD_TEST = DEFAULT_ROLE_PERMISSIONS.LAB_SERVICE;
DEFAULT_ROLE_PERMISSIONS.LAB_XRAY = DEFAULT_ROLE_PERMISSIONS.LAB_SERVICE;
DEFAULT_ROLE_PERMISSIONS.LAB_CT_SCAN = DEFAULT_ROLE_PERMISSIONS.LAB_SERVICE;
DEFAULT_ROLE_PERMISSIONS.LAB_MRI = DEFAULT_ROLE_PERMISSIONS.LAB_SERVICE;
DEFAULT_ROLE_PERMISSIONS.LAB_ULTRASOUND = DEFAULT_ROLE_PERMISSIONS.LAB_SERVICE;
DEFAULT_ROLE_PERMISSIONS.LAB_URINE_TEST = DEFAULT_ROLE_PERMISSIONS.LAB_SERVICE;
DEFAULT_ROLE_PERMISSIONS.LAB_TECHNICIAN = DEFAULT_ROLE_PERMISSIONS.LAB_SERVICE;
DEFAULT_ROLE_PERMISSIONS.RECEPTIONIST = DEFAULT_ROLE_PERMISSIONS.FRONT_DESK;

export interface RoleOptionGroup {
    category: string;
    options: Array<{ value: string; label: string; isCustom?: boolean; baseRole?: string }>;
}

export interface CustomRole {
    category: string;
    label: string;
    value: string;
    baseRole?: 'ADMIN' | 'DOCTOR' | 'CASHIER' | 'EMPLOYEE';
    copyPermissionsFrom?: string;
    isCustom?: boolean;
}

export const ROLE_GROUPS: RoleOptionGroup[] = [
    {
        category: 'Core Staff & Clinical',
        options: [
            { value: 'ADMIN', label: 'Administrator (Full Master Access)' },
            { value: 'DOCTOR', label: 'Doctor (OP / IP / Prescriptions)' },
            { value: 'NURSE', label: 'Nurse (Vitals & Ward Care)' },
            { value: 'FRONT_DESK', label: 'Front Desk / Receptionist' },
        ],
    },
    {
        category: 'Financial & Billing',
        options: [
            { value: 'CASHIER', label: 'Cashier (Cash Desk & Receipts)' },
            { value: 'BILLING_CLERK', label: 'Billing Clerk' },
            { value: 'ACCOUNTANT', label: 'Accountant' },
        ],
    },
    {
        category: 'Diagnostics & Labs',
        options: [
            { value: 'LAB_SERVICE', label: 'General Diagnostics & Lab' },
            { value: 'LAB_BLOOD_TEST', label: 'Blood Test Lab' },
            { value: 'LAB_XRAY', label: 'X-Ray Department' },
            { value: 'LAB_CT_SCAN', label: 'CT Scan Unit' },
            { value: 'LAB_MRI', label: 'MRI Unit' },
            { value: 'LAB_ULTRASOUND', label: 'Ultrasound Scan' },
            { value: 'LAB_URINE_TEST', label: 'Urine Test Lab' },
        ],
    },
    {
        category: 'Operations & Hospital Support',
        options: [
            { value: 'WARD_MANAGEMENT', label: 'Ward Management' },
            { value: 'ASSET_MANAGEMENT', label: 'Asset Management' },
            { value: 'PHARMACIST', label: 'Pharmacist' },
        ],
    },
];

export const ALL_ROLE_OPTIONS = ROLE_GROUPS.flatMap((g) => g.options);

export function mergeRoleGroups(customRoles: CustomRole[] = []): RoleOptionGroup[] {
    const cloned: RoleOptionGroup[] = ROLE_GROUPS.map(g => ({
        category: g.category,
        options: [...g.options],
    }));

    customRoles.forEach(cr => {
        if (!cr || !cr.value || !cr.label) return;
        const targetCategory = (cr.category || 'Custom Roles').trim();
        let group = cloned.find(g => g.category.toLowerCase() === targetCategory.toLowerCase());
        if (!group) {
            group = { category: targetCategory, options: [] };
            cloned.push(group);
        }
        if (!group.options.some(o => o.value === cr.value)) {
            group.options.push({
                value: cr.value,
                label: cr.label,
                isCustom: true,
                baseRole: cr.baseRole,
            });
        }
    });

    return cloned;
}

export function hasModulePermission(
    user: { role?: string; privilege?: string | null; permissions?: string | PermissionMatrix | null } | null | undefined,
    moduleId: string,
    action: 'view' | 'create' | 'edit' | 'delete' = 'view'
): boolean {
    if (!user) return false;
    if (user.role === 'ADMIN' || user.privilege === 'ADMIN') return true;

    let matrix: PermissionMatrix | null = null;
    if (user.permissions) {
        if (typeof user.permissions === 'string') {
            try {
                matrix = JSON.parse(user.permissions);
            } catch (e) {
                matrix = null;
            }
        } else if (typeof user.permissions === 'object') {
            matrix = user.permissions as PermissionMatrix;
        }
    }

    if (matrix && matrix[moduleId]) {
        return !!matrix[moduleId][action];
    }

    // Role default preset
    const roleKey = user.privilege || user.role;
    if (roleKey && DEFAULT_ROLE_PERMISSIONS[roleKey]) {
        const defaultMatrix = DEFAULT_ROLE_PERMISSIONS[roleKey];
        if (defaultMatrix[moduleId]) {
            return !!defaultMatrix[moduleId][action];
        }
    }

    return false;
}

const PRIVILEGE_ACCESS: Record<Privilege, string[]> = {
    ADMIN: ['*'], // Access all
    DOCTOR: ['/op', '/ip', '/patients', '/inventory', '/pharmacy', '/dashboard'],
    NURSE: ['/op', '/ip', '/dashboard'],
    CASHIER: ['/cashier', '/billing', '/inventory', '/dashboard'],
    LAB_SERVICE: ['/diagnostics', '/dashboard'],
    LAB_BLOOD_TEST: ['/diagnostics', '/dashboard'],
    LAB_CT_SCAN: ['/diagnostics', '/dashboard'],
    LAB_MRI: ['/diagnostics', '/dashboard'],
    LAB_ULTRASOUND: ['/diagnostics', '/dashboard'],
    LAB_URINE_TEST: ['/diagnostics', '/dashboard'],
    LAB_XRAY: ['/diagnostics', '/dashboard'],
    ASSET_MANAGEMENT: ['/admin/assets', '/inventory', '/dashboard'],
    WARD_MANAGEMENT: ['/ip/wards', '/inventory', '/dashboard'],
    FRONT_DESK: ['/patients', '/employees', '/inventory', '/dashboard', '/register-patient', '/op', '/ip', '/cashier'],
    ATTENDANT: ['/dashboard'],
    LAB_TECHNICIAN: ['/diagnostics', '/dashboard'],
    PHARMACIST: ['/pharmacy', '/inventory', '/dashboard'],
    CONSULTANT: ['/op', '/inventory', '/dashboard'],
    PHYSIOTHERAPIST: ['/op', '/dashboard'],
    SERVANT_MAID: ['/dashboard'],
    RECEPTIONIST: ['/patients', '/employees', '/inventory', '/dashboard', '/op', '/ip', '/cashier'],
    BILLING_CLERK: ['/billing', '/inventory', '/dashboard'],
    ACCOUNTANT: ['/billing', '/admin', '/inventory', '/dashboard'],
};

export function canAccessRoute(route: string, privilege: Privilege | null): boolean {
    if (!privilege) return false;

    const allowedPrefixes = PRIVILEGE_ACCESS[privilege];
    if (!allowedPrefixes) return false;

    if (allowedPrefixes.includes('*')) return true;

    // Check if the route starts with any of the allowed prefixes
    return allowedPrefixes.some(prefix => route.startsWith(prefix));
}

export function canAccessBilling(privilege: Privilege, user?: any): boolean {
    if (user) return hasModulePermission(user, 'billing_invoices', 'view');
    return privilege === 'ADMIN' || privilege === 'CASHIER' || privilege === 'BILLING_CLERK';
}

export function canAccessCashier(privilege: Privilege, user?: any): boolean {
    if (user) return hasModulePermission(user, 'cashier_counter', 'view');
    const p = (privilege || '').toUpperCase();
    return p === 'ADMIN' || p === 'CASHIER' || p === 'BILLING_CLERK' || p === 'FRONT_DESK' || p === 'RECEPTIONIST';
}

export function canAccessDiagnostics(privilege: Privilege, user?: any): boolean {
    if (user) return hasModulePermission(user, 'diagnostic_labs', 'view');
    return privilege === 'ADMIN' || privilege.startsWith('LAB_');
}

export function canAccessAssets(privilege: Privilege, user?: any): boolean {
    if (user) return hasModulePermission(user, 'asset_management', 'view');
    return privilege === 'ADMIN' || privilege === 'ASSET_MANAGEMENT';
}

export function canAccessWards(privilege: Privilege, user?: any): boolean {
    if (user) return hasModulePermission(user, 'ward_management', 'view');
    const p = (privilege || '').toUpperCase();
    return p === 'ADMIN' || p === 'WARD_MANAGEMENT' || p === 'FRONT_DESK' || p === 'RECEPTIONIST';
}

export function canAccessStaffManagement(privilege: Privilege, user?: any): boolean {
    if (user) return hasModulePermission(user, 'employee_master', 'view');
    const p = (privilege || '').toUpperCase();
    return p === 'ADMIN';
}

export function canPerformNurseTriage(privilegeOrUser?: any, role?: string): boolean {
    if (typeof privilegeOrUser === 'object' && privilegeOrUser !== null) {
        if (privilegeOrUser.role === 'ADMIN' || privilegeOrUser.privilege === 'ADMIN') return true;
        if (hasModulePermission(privilegeOrUser, 'op_nurse_triage', 'create') || hasModulePermission(privilegeOrUser, 'op_nurse_triage', 'edit')) {
            return true;
        }
        const p = (privilegeOrUser.privilege || privilegeOrUser.role || '').toUpperCase();
        return p === 'NURSE' || p === 'DOCTOR' || p === 'ADMIN';
    }
    const p = (privilegeOrUser || role || '').toUpperCase();
    return p === 'NURSE' || p === 'DOCTOR' || p === 'ADMIN';
}

export function canAccessDoctorCaseSheet(privilegeOrUser?: any, role?: string): boolean {
    if (typeof privilegeOrUser === 'object' && privilegeOrUser !== null) {
        if (privilegeOrUser.role === 'ADMIN' || privilegeOrUser.privilege === 'ADMIN') return true;
        if (hasModulePermission(privilegeOrUser, 'doctor_notes', 'view')) {
            return true;
        }
        const p = (privilegeOrUser.privilege || privilegeOrUser.role || '').toUpperCase();
        return p === 'DOCTOR' || p === 'ADMIN';
    }
    const p = (privilegeOrUser || role || '').toUpperCase();
    return p === 'DOCTOR' || p === 'ADMIN';
}

export function canEditDoctorCaseSheet(privilegeOrUser?: any, role?: string): boolean {
    if (typeof privilegeOrUser === 'object' && privilegeOrUser !== null) {
        if (privilegeOrUser.role === 'ADMIN' || privilegeOrUser.privilege === 'ADMIN') return true;
        if (hasModulePermission(privilegeOrUser, 'doctor_notes', 'create') || hasModulePermission(privilegeOrUser, 'doctor_notes', 'edit')) {
            return true;
        }
        const p = (privilegeOrUser.privilege || privilegeOrUser.role || '').toUpperCase();
        return p === 'DOCTOR' || p === 'ADMIN';
    }
    const p = (privilegeOrUser || role || '').toUpperCase();
    return p === 'DOCTOR' || p === 'ADMIN';
}

export function canAccessOPRegistration(privilegeOrUser: any, user?: any): boolean {
    const u = (typeof privilegeOrUser === 'object' && privilegeOrUser !== null) ? privilegeOrUser : user;
    if (u) {
        if (u.role === 'ADMIN' || u.privilege === 'ADMIN') return true;
        return hasModulePermission(u, 'op_registration', 'view') || hasModulePermission(u, 'op_registration', 'create');
    }
    const priv = (typeof privilegeOrUser === 'string' ? privilegeOrUser : '').toUpperCase();
    return priv === 'ADMIN' || ['DOCTOR', 'FRONT_DESK', 'RECEPTIONIST', 'CASHIER'].includes(priv);
}

export function canAccessOPNurseTriage(privilege: Privilege, user?: any): boolean {
    if (user && hasModulePermission(user, 'op_nurse_triage', 'view')) return true;
    return privilege === 'ADMIN' || ['DOCTOR', 'NURSE'].includes(privilege);
}

export function canAccessDailyCollection(privilege: Privilege, user?: any): boolean {
    if (user) {
        return hasModulePermission(user, 'daily_collection', 'view') || hasModulePermission(user, 'daily_reconciliation', 'view');
    }
    return privilege === 'ADMIN' || privilege === 'CASHIER' || privilege === 'FRONT_DESK' || privilege === 'RECEPTIONIST';
}

export function canAccessDashboard(privilege: Privilege, user?: any): boolean {
    if (user) return hasModulePermission(user, 'dashboard_cards', 'view');
    return !!privilege;
}

export function canAccessPatients(privilege: Privilege, user?: any): boolean {
    if (user) return hasModulePermission(user, 'patient_master', 'view');
    return privilege === 'ADMIN' || ['DOCTOR', 'FRONT_DESK', 'RECEPTIONIST'].includes(privilege);
}

export function canAccessOP(privilege: Privilege, user?: any): boolean {
    if (user) {
        return (
            hasModulePermission(user, 'op_management', 'view') ||
            hasModulePermission(user, 'op_registration', 'view') ||
            hasModulePermission(user, 'op_nurse_triage', 'view')
        );
    }
    return privilege === 'ADMIN' || ['DOCTOR', 'NURSE', 'RECEPTIONIST', 'FRONT_DESK', 'CONSULTANT', 'PHYSIOTHERAPIST'].includes(privilege);
}

export function canAccessIP(privilege: Privilege, user?: any): boolean {
    if (user) return hasModulePermission(user, 'ip_management', 'view');
    return privilege === 'ADMIN' || ['DOCTOR', 'NURSE', 'WARD_MANAGEMENT', 'FRONT_DESK', 'RECEPTIONIST'].includes(privilege);
}

/**
 * Returns the list of lab categories a privilege is allowed to see.

 * Used for filtering tabs in the diagnostics dashboard.
 */
export function getAllowedLabCategories(privilege: Privilege): string[] | null {
    if (privilege === 'ADMIN' || privilege === 'LAB_SERVICE') return null; // All

    const mapping: Record<string, string> = {
        LAB_BLOOD_TEST: 'Blood Test',
        LAB_CT_SCAN: 'CT Scan',
        LAB_MRI: 'MRI',
        LAB_ULTRASOUND: 'Ultrasound',
        LAB_URINE_TEST: 'Urine Test',
        LAB_XRAY: 'X-Ray',
    };
    return mapping[privilege] ? [mapping[privilege]] : null;
}

export function canAccessStock(privilege: Privilege, user?: any): boolean {
    if (user) return hasModulePermission(user, 'pharmacy_inventory', 'view');
    return privilege === 'ADMIN' || ['PHARMACIST', 'DOCTOR'].includes(privilege);
}

