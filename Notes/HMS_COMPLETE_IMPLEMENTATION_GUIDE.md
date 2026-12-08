# Hospital Management System - Complete Implementation Guide

## 📋 Table of Contents
1. [System Overview](#system-overview)
2. [Technology Stack](#technology-stack)
3. [Database Schema](#database-schema)
4. [Module Implementation Plan](#module-implementation-plan)
5. [Screen-by-Screen Development](#screen-by-screen-development)
6. [API Endpoints](#api-endpoints)
7. [Development Workflow](#development-workflow)

---

## System Overview

### Core Modules
1. **Authentication & User Management** (RBAC)
2. **Patient Registration**
3. **OP (Out-Patient) Token System**
4. **Employee Master**
5. **IP (In-Patient) Admission & Management**
6. **Discharge Summary**
7. **Billing System** (OP & IP with GST)
8. **Room Management**
9. **Pharmacy/Medical Billing**
10. **Inventory Management**
11. **Lab Management**
12. **Insurance Claims**
13. **Reports & Analytics**

### User Roles
- **Super Admin**: Full system access
- **Admin**: Hospital management
- **Doctor**: Patient care, prescriptions
- **Nurse**: Patient observations, care
- **Receptionist**: OP registration, token management
- **Pharmacist**: Medicine dispensing
- **Lab Technician**: Lab tests and results
- **Billing Clerk**: Billing operations
- **Accountant**: Financial reports

---

## Technology Stack

### Frontend
- **Next.js 16** (App Router)
- **TypeScript**
- **Tailwind CSS**
- **React Hook Form** (Form handling)
- **Zod** (Validation)
- **TanStack Query** (Data fetching)
- **Zustand** (State management)

### Backend
- **Next.js API Routes**
- **MySQL** (Database)
- **Prisma** (ORM)
- **bcrypt** (Password hashing)
- **JWT** (Authentication)

### Desktop
- **Electron**
- **electron-store** (Local settings)

### Additional Libraries
- **date-fns** (Date handling)
- **react-to-print** (Printing)
- **recharts** (Charts/Analytics)
- **react-hot-toast** (Notifications)

---

## Database Schema

### 1. Authentication & Users

```sql
-- Users Table
CREATE TABLE users (
    id INT PRIMARY KEY AUTO_INCREMENT,
    username VARCHAR(50) UNIQUE NOT NULL,
    email VARCHAR(100) UNIQUE NOT NULL,
    password_hash VARCHAR(255) NOT NULL,
    role_id INT NOT NULL,
    employee_id INT,
    is_active BOOLEAN DEFAULT TRUE,
    last_login DATETIME,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (role_id) REFERENCES roles(id),
    FOREIGN KEY (employee_id) REFERENCES employees(id)
);

-- Roles Table
CREATE TABLE roles (
    id INT PRIMARY KEY AUTO_INCREMENT,
    role_name VARCHAR(50) UNIQUE NOT NULL,
    description TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Permissions Table
CREATE TABLE permissions (
    id INT PRIMARY KEY AUTO_INCREMENT,
    permission_name VARCHAR(100) UNIQUE NOT NULL,
    module VARCHAR(50) NOT NULL,
    description TEXT
);

-- Role Permissions Mapping
CREATE TABLE role_permissions (
    id INT PRIMARY KEY AUTO_INCREMENT,
    role_id INT NOT NULL,
    permission_id INT NOT NULL,
    FOREIGN KEY (role_id) REFERENCES roles(id) ON DELETE CASCADE,
    FOREIGN KEY (permission_id) REFERENCES permissions(id) ON DELETE CASCADE,
    UNIQUE KEY unique_role_permission (role_id, permission_id)
);
```

### 2. Employee Master

```sql
-- Employees Table
CREATE TABLE employees (
    id INT PRIMARY KEY AUTO_INCREMENT,
    employee_code VARCHAR(20) UNIQUE NOT NULL,
    first_name VARCHAR(50) NOT NULL,
    last_name VARCHAR(50) NOT NULL,
    employee_type ENUM('Doctor', 'Nurse', 'Attendant', 'Lab Technician', 'Pharmacist', 'Consultant', 'Physiotherapist', 'Servant Maid', 'Receptionist', 'Billing Clerk', 'Accountant') NOT NULL,
    specialization VARCHAR(100), -- For doctors
    qualification VARCHAR(200),
    license_number VARCHAR(50), -- For doctors, nurses
    date_of_birth DATE,
    gender ENUM('Male', 'Female', 'Other'),
    phone VARCHAR(15) NOT NULL,
    email VARCHAR(100),
    address TEXT,
    city VARCHAR(50),
    state VARCHAR(50),
    pincode VARCHAR(10),
    date_of_joining DATE NOT NULL,
    date_of_leaving DATE,
    employment_status ENUM('Active', 'Inactive', 'On Leave', 'Terminated') DEFAULT 'Active',
    salary DECIMAL(10, 2),
    photo_url VARCHAR(255),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);

-- Doctor Availability
CREATE TABLE doctor_availability (
    id INT PRIMARY KEY AUTO_INCREMENT,
    doctor_id INT NOT NULL,
    day_of_week ENUM('Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday') NOT NULL,
    start_time TIME NOT NULL,
    end_time TIME NOT NULL,
    max_tokens INT DEFAULT 30,
    is_available BOOLEAN DEFAULT TRUE,
    FOREIGN KEY (doctor_id) REFERENCES employees(id) ON DELETE CASCADE
);
```

### 3. Patient Registration

```sql
-- Patients Table
CREATE TABLE patients (
    id INT PRIMARY KEY AUTO_INCREMENT,
    patient_id VARCHAR(20) UNIQUE NOT NULL, -- e.g., PAT001
    first_name VARCHAR(50) NOT NULL,
    last_name VARCHAR(50) NOT NULL,
    date_of_birth DATE NOT NULL,
    age INT,
    gender ENUM('Male', 'Female', 'Other') NOT NULL,
    blood_group ENUM('A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'),
    height DECIMAL(5, 2), -- in cm
    weight DECIMAL(5, 2), -- in kg
    phone VARCHAR(15) NOT NULL,
    alternate_phone VARCHAR(15),
    email VARCHAR(100),
    address TEXT NOT NULL,
    city VARCHAR(50),
    state VARCHAR(50),
    pincode VARCHAR(10),
    emergency_contact_name VARCHAR(100),
    emergency_contact_phone VARCHAR(15),
    emergency_contact_relation VARCHAR(50),
    photo_url VARCHAR(255),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);

-- Patient Medical History
CREATE TABLE patient_medical_history (
    id INT PRIMARY KEY AUTO_INCREMENT,
    patient_id INT NOT NULL,
    pre_existing_diseases TEXT, -- JSON or comma-separated
    chronic_conditions TEXT,
    past_surgeries TEXT,
    family_medical_history TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (patient_id) REFERENCES patients(id) ON DELETE CASCADE
);

-- Patient Medications
CREATE TABLE patient_regular_medications (
    id INT PRIMARY KEY AUTO_INCREMENT,
    patient_id INT NOT NULL,
    medication_name VARCHAR(100) NOT NULL,
    dosage VARCHAR(50),
    frequency VARCHAR(50),
    reason TEXT,
    start_date DATE,
    end_date DATE,
    is_active BOOLEAN DEFAULT TRUE,
    FOREIGN KEY (patient_id) REFERENCES patients(id) ON DELETE CASCADE
);

-- Patient Allergies
CREATE TABLE patient_allergies (
    id INT PRIMARY KEY AUTO_INCREMENT,
    patient_id INT NOT NULL,
    allergy_type ENUM('Medicine', 'Food', 'Environmental', 'Other') NOT NULL,
    allergen_name VARCHAR(100) NOT NULL,
    reaction TEXT,
    severity ENUM('Mild', 'Moderate', 'Severe'),
    FOREIGN KEY (patient_id) REFERENCES patients(id) ON DELETE CASCADE
);
```

### 4. OP Token System

```sql
-- OP Visits
CREATE TABLE op_visits (
    id INT PRIMARY KEY AUTO_INCREMENT,
    visit_id VARCHAR(20) UNIQUE NOT NULL, -- e.g., OPV20240101001
    patient_id INT NOT NULL,
    doctor_id INT NOT NULL,
    visit_date DATE NOT NULL,
    token_number INT NOT NULL,
    visit_type ENUM('New', 'Follow-up') DEFAULT 'New',
    chief_complaint TEXT,
    status ENUM('Waiting', 'In Progress', 'Completed', 'Cancelled') DEFAULT 'Waiting',
    check_in_time DATETIME NOT NULL,
    consultation_start_time DATETIME,
    consultation_end_time DATETIME,
    created_by INT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (patient_id) REFERENCES patients(id),
    FOREIGN KEY (doctor_id) REFERENCES employees(id),
    FOREIGN KEY (created_by) REFERENCES users(id)
);

-- OP Consultation Details
CREATE TABLE op_consultations (
    id INT PRIMARY KEY AUTO_INCREMENT,
    visit_id INT NOT NULL,
    symptoms TEXT,
    diagnosis TEXT,
    vital_signs JSON, -- {"bp": "120/80", "temp": "98.6", "pulse": "72", "spo2": "98"}
    examination_notes TEXT,
    treatment_plan TEXT,
    follow_up_date DATE,
    follow_up_instructions TEXT,
    FOREIGN KEY (visit_id) REFERENCES op_visits(id) ON DELETE CASCADE
);

-- OP Prescriptions
CREATE TABLE op_prescriptions (
    id INT PRIMARY KEY AUTO_INCREMENT,
    visit_id INT NOT NULL,
    medicine_name VARCHAR(100) NOT NULL,
    dosage VARCHAR(50),
    frequency VARCHAR(50),
    duration VARCHAR(50),
    instructions TEXT,
    quantity INT,
    FOREIGN KEY (visit_id) REFERENCES op_visits(id) ON DELETE CASCADE
);

-- OP Lab Tests
CREATE TABLE op_lab_tests (
    id INT PRIMARY KEY AUTO_INCREMENT,
    visit_id INT NOT NULL,
    test_id INT NOT NULL,
    status ENUM('Pending', 'Sample Collected', 'In Progress', 'Completed') DEFAULT 'Pending',
    ordered_date DATETIME NOT NULL,
    sample_collected_date DATETIME,
    result_date DATETIME,
    FOREIGN KEY (visit_id) REFERENCES op_visits(id) ON DELETE CASCADE,
    FOREIGN KEY (test_id) REFERENCES lab_tests_master(id)
);
```

### 5. IP Admission & Management

```sql
-- Room Types
CREATE TABLE room_types (
    id INT PRIMARY KEY AUTO_INCREMENT,
    room_type_name VARCHAR(50) UNIQUE NOT NULL, -- General, Semi-Private, Private, ICU, etc.
    rent_per_day DECIMAL(10, 2) NOT NULL,
    description TEXT,
    amenities TEXT,
    is_active BOOLEAN DEFAULT TRUE
);

-- Rooms
CREATE TABLE rooms (
    id INT PRIMARY KEY AUTO_INCREMENT,
    room_number VARCHAR(20) UNIQUE NOT NULL,
    room_type_id INT NOT NULL,
    floor VARCHAR(10),
    building VARCHAR(50),
    total_beds INT NOT NULL,
    available_beds INT NOT NULL,
    status ENUM('Available', 'Occupied', 'Under Maintenance', 'Reserved') DEFAULT 'Available',
    FOREIGN KEY (room_type_id) REFERENCES room_types(id)
);

-- Beds
CREATE TABLE beds (
    id INT PRIMARY KEY AUTO_INCREMENT,
    bed_number VARCHAR(20) UNIQUE NOT NULL,
    room_id INT NOT NULL,
    status ENUM('Available', 'Occupied', 'Reserved', 'Under Maintenance') DEFAULT 'Available',
    FOREIGN KEY (room_id) REFERENCES rooms(id)
);

-- IP Admissions
CREATE TABLE ip_admissions (
    id INT PRIMARY KEY AUTO_INCREMENT,
    admission_id VARCHAR(20) UNIQUE NOT NULL, -- e.g., IP20240101001
    patient_id INT NOT NULL,
    doctor_id INT NOT NULL,
    bed_id INT NOT NULL,
    admission_date DATETIME NOT NULL,
    admission_type ENUM('Emergency', 'Planned', 'Transfer') NOT NULL,
    chief_complaint TEXT,
    provisional_diagnosis TEXT,
    status ENUM('Admitted', 'Discharged', 'Transferred', 'Deceased') DEFAULT 'Admitted',
    discharge_date DATETIME,
    total_days INT,
    created_by INT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (patient_id) REFERENCES patients(id),
    FOREIGN KEY (doctor_id) REFERENCES employees(id),
    FOREIGN KEY (bed_id) REFERENCES beds(id),
    FOREIGN KEY (created_by) REFERENCES users(id)
);

-- Daily Observations
CREATE TABLE ip_daily_observations (
    id INT PRIMARY KEY AUTO_INCREMENT,
    admission_id INT NOT NULL,
    observation_date DATE NOT NULL,
    observation_time TIME NOT NULL,
    temperature DECIMAL(4, 2),
    blood_pressure VARCHAR(20),
    pulse INT,
    respiratory_rate INT,
    spo2 INT,
    blood_sugar DECIMAL(5, 2),
    intake_ml INT, -- Fluid intake
    output_ml INT, -- Urine output
    notes TEXT,
    recorded_by INT,
    FOREIGN KEY (admission_id) REFERENCES ip_admissions(id) ON DELETE CASCADE,
    FOREIGN KEY (recorded_by) REFERENCES users(id)
);

-- IP Prescriptions
CREATE TABLE ip_prescriptions (
    id INT PRIMARY KEY AUTO_INCREMENT,
    admission_id INT NOT NULL,
    medicine_name VARCHAR(100) NOT NULL,
    dosage VARCHAR(50),
    route ENUM('Oral', 'IV', 'IM', 'SC', 'Topical', 'Other'),
    frequency VARCHAR(50),
    start_date DATE,
    end_date DATE,
    instructions TEXT,
    is_active BOOLEAN DEFAULT TRUE,
    prescribed_by INT,
    FOREIGN KEY (admission_id) REFERENCES ip_admissions(id) ON DELETE CASCADE,
    FOREIGN KEY (prescribed_by) REFERENCES employees(id)
);

-- Medicine Administration Log
CREATE TABLE medicine_administration_log (
    id INT PRIMARY KEY AUTO_INCREMENT,
    prescription_id INT NOT NULL,
    administered_date DATE NOT NULL,
    administered_time TIME NOT NULL,
    quantity_given VARCHAR(50),
    administered_by INT,
    notes TEXT,
    FOREIGN KEY (prescription_id) REFERENCES ip_prescriptions(id),
    FOREIGN KEY (administered_by) REFERENCES employees(id)
);

-- Patient Progress Notes
CREATE TABLE patient_progress_notes (
    id INT PRIMARY KEY AUTO_INCREMENT,
    admission_id INT NOT NULL,
    note_date DATE NOT NULL,
    note_time TIME NOT NULL,
    note_type ENUM('Doctor Note', 'Nurse Note', 'Physiotherapy Note', 'Other'),
    progress_note TEXT NOT NULL,
    patient_condition ENUM('Improving', 'Stable', 'Deteriorating', 'Critical'),
    created_by INT,
    FOREIGN KEY (admission_id) REFERENCES ip_admissions(id) ON DELETE CASCADE,
    FOREIGN KEY (created_by) REFERENCES users(id)
);

-- Discharge Summary
CREATE TABLE discharge_summaries (
    id INT PRIMARY KEY AUTO_INCREMENT,
    admission_id INT NOT NULL UNIQUE,
    final_diagnosis TEXT,
    treatment_given TEXT,
    surgical_procedures TEXT,
    investigations_done TEXT,
    condition_at_discharge ENUM('Improved', 'Stable', 'Against Medical Advice', 'Deceased'),
    discharge_medications TEXT,
    follow_up_instructions TEXT,
    follow_up_date DATE,
    diet_instructions TEXT,
    activity_restrictions TEXT,
    created_by INT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (admission_id) REFERENCES ip_admissions(id),
    FOREIGN KEY (created_by) REFERENCES employees(id)
);
```

### 6. Billing System

```sql
-- OP Bills
CREATE TABLE op_bills (
    id INT PRIMARY KEY AUTO_INCREMENT,
    bill_number VARCHAR(20) UNIQUE NOT NULL,
    visit_id INT NOT NULL,
    patient_id INT NOT NULL,
    bill_date DATE NOT NULL,
    consultation_fee DECIMAL(10, 2) DEFAULT 0,
    medicine_charges DECIMAL(10, 2) DEFAULT 0,
    lab_charges DECIMAL(10, 2) DEFAULT 0,
    other_charges DECIMAL(10, 2) DEFAULT 0,
    subtotal DECIMAL(10, 2) NOT NULL,
    discount_percent DECIMAL(5, 2) DEFAULT 0,
    discount_amount DECIMAL(10, 2) DEFAULT 0,
    cgst_percent DECIMAL(5, 2) DEFAULT 0,
    cgst_amount DECIMAL(10, 2) DEFAULT 0,
    sgst_percent DECIMAL(5, 2) DEFAULT 0,
    sgst_amount DECIMAL(10, 2) DEFAULT 0,
    total_amount DECIMAL(10, 2) NOT NULL,
    payment_status ENUM('Pending', 'Partial', 'Paid') DEFAULT 'Pending',
    created_by INT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (visit_id) REFERENCES op_visits(id),
    FOREIGN KEY (patient_id) REFERENCES patients(id),
    FOREIGN KEY (created_by) REFERENCES users(id)
);

-- IP Bills
CREATE TABLE ip_bills (
    id INT PRIMARY KEY AUTO_INCREMENT,
    bill_number VARCHAR(20) UNIQUE NOT NULL,
    admission_id INT NOT NULL,
    patient_id INT NOT NULL,
    bill_date DATE NOT NULL,
    room_charges DECIMAL(10, 2) DEFAULT 0,
    doctor_fees DECIMAL(10, 2) DEFAULT 0,
    nursing_charges DECIMAL(10, 2) DEFAULT 0,
    medicine_charges DECIMAL(10, 2) DEFAULT 0,
    lab_charges DECIMAL(10, 2) DEFAULT 0,
    operation_charges DECIMAL(10, 2) DEFAULT 0,
    other_charges DECIMAL(10, 2) DEFAULT 0,
    subtotal DECIMAL(10, 2) NOT NULL,
    discount_percent DECIMAL(5, 2) DEFAULT 0,
    discount_amount DECIMAL(10, 2) DEFAULT 0,
    cgst_percent DECIMAL(5, 2) DEFAULT 0,
    cgst_amount DECIMAL(10, 2) DEFAULT 0,
    sgst_percent DECIMAL(5, 2) DEFAULT 0,
    sgst_amount DECIMAL(10, 2) DEFAULT 0,
    total_amount DECIMAL(10, 2) NOT NULL,
    advance_paid DECIMAL(10, 2) DEFAULT 0,
    balance_amount DECIMAL(10, 2),
    payment_status ENUM('Pending', 'Partial', 'Paid') DEFAULT 'Pending',
    created_by INT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (admission_id) REFERENCES ip_admissions(id),
    FOREIGN KEY (patient_id) REFERENCES patients(id),
    FOREIGN KEY (created_by) REFERENCES users(id)
);

-- Payments
CREATE TABLE payments (
    id INT PRIMARY KEY AUTO_INCREMENT,
    payment_id VARCHAR(20) UNIQUE NOT NULL,
    bill_type ENUM('OP', 'IP'),
    bill_id INT NOT NULL,
    payment_date DATETIME NOT NULL,
    payment_mode ENUM('Cash', 'Card', 'UPI', 'Net Banking', 'Cheque', 'Insurance') NOT NULL,
    amount DECIMAL(10, 2) NOT NULL,
    transaction_reference VARCHAR(100),
    notes TEXT,
    received_by INT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (received_by) REFERENCES users(id)
);
```

### 7. Pharmacy & Inventory

```sql
-- Medicine Master
CREATE TABLE medicines (
    id INT PRIMARY KEY AUTO_INCREMENT,
    medicine_code VARCHAR(20) UNIQUE NOT NULL,
    medicine_name VARCHAR(200) NOT NULL,
    generic_name VARCHAR(200),
    manufacturer VARCHAR(100),
    category VARCHAR(50), -- Tablet, Syrup, Injection, etc.
    dosage_form VARCHAR(50),
    strength VARCHAR(50),
    unit_of_measure VARCHAR(20), -- Strip, Bottle, Vial, etc.
    reorder_level INT DEFAULT 10,
    hsn_code VARCHAR(20),
    gst_percent DECIMAL(5, 2),
    is_active BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Medicine Stock
CREATE TABLE medicine_stock (
    id INT PRIMARY KEY AUTO_INCREMENT,
    medicine_id INT NOT NULL,
    batch_number VARCHAR(50) NOT NULL,
    expiry_date DATE NOT NULL,
    quantity INT NOT NULL,
    purchase_price DECIMAL(10, 2),
    selling_price DECIMAL(10, 2),
    supplier_id INT,
    purchase_date DATE,
    FOREIGN KEY (medicine_id) REFERENCES medicines(id),
    UNIQUE KEY unique_batch (medicine_id, batch_number)
);

-- Medicine Dispensing
CREATE TABLE medicine_dispensing (
    id INT PRIMARY KEY AUTO_INCREMENT,
    dispensing_id VARCHAR(20) UNIQUE NOT NULL,
    patient_id INT NOT NULL,
    visit_type ENUM('OP', 'IP'),
    visit_id INT,
    admission_id INT,
    dispensing_date DATETIME NOT NULL,
    total_amount DECIMAL(10, 2),
    dispensed_by INT,
    FOREIGN KEY (patient_id) REFERENCES patients(id),
    FOREIGN KEY (dispensed_by) REFERENCES employees(id)
);

-- Medicine Dispensing Items
CREATE TABLE medicine_dispensing_items (
    id INT PRIMARY KEY AUTO_INCREMENT,
    dispensing_id INT NOT NULL,
    medicine_id INT NOT NULL,
    batch_number VARCHAR(50),
    quantity INT NOT NULL,
    unit_price DECIMAL(10, 2),
    total_price DECIMAL(10, 2),
    FOREIGN KEY (dispensing_id) REFERENCES medicine_dispensing(id) ON DELETE CASCADE,
    FOREIGN KEY (medicine_id) REFERENCES medicines(id)
);

-- Medical Equipment Inventory
CREATE TABLE medical_equipment (
    id INT PRIMARY KEY AUTO_INCREMENT,
    equipment_code VARCHAR(20) UNIQUE NOT NULL,
    equipment_name VARCHAR(200) NOT NULL,
    category VARCHAR(50),
    manufacturer VARCHAR(100),
    model_number VARCHAR(50),
    serial_number VARCHAR(50),
    purchase_date DATE,
    warranty_expiry DATE,
    location VARCHAR(100), -- Room/Department
    status ENUM('Available', 'In Use', 'Under Maintenance', 'Damaged', 'Disposed') DEFAULT 'Available',
    purchase_cost DECIMAL(10, 2),
    is_active BOOLEAN DEFAULT TRUE
);
```

### 8. Lab Management

```sql
-- Lab Tests Master
CREATE TABLE lab_tests_master (
    id INT PRIMARY KEY AUTO_INCREMENT,
    test_code VARCHAR(20) UNIQUE NOT NULL,
    test_name VARCHAR(200) NOT NULL,
    test_category VARCHAR(50), -- Blood, Urine, Radiology, etc.
    department VARCHAR(50),
    sample_type VARCHAR(50),
    normal_range TEXT,
    unit VARCHAR(20),
    price DECIMAL(10, 2),
    is_active BOOLEAN DEFAULT TRUE
);

-- Lab Test Requests
CREATE TABLE lab_test_requests (
    id INT PRIMARY KEY AUTO_INCREMENT,
    request_id VARCHAR(20) UNIQUE NOT NULL,
    patient_id INT NOT NULL,
    visit_type ENUM('OP', 'IP'),
    visit_id INT,
    admission_id INT,
    test_id INT NOT NULL,
    requested_by INT, -- Doctor
    request_date DATETIME NOT NULL,
    priority ENUM('Routine', 'Urgent', 'STAT') DEFAULT 'Routine',
    status ENUM('Pending', 'Sample Collected', 'In Progress', 'Completed', 'Cancelled') DEFAULT 'Pending',
    sample_collected_date DATETIME,
    result_date DATETIME,
    FOREIGN KEY (patient_id) REFERENCES patients(id),
    FOREIGN KEY (test_id) REFERENCES lab_tests_master(id),
    FOREIGN KEY (requested_by) REFERENCES employees(id)
);

-- Lab Test Results
CREATE TABLE lab_test_results (
    id INT PRIMARY KEY AUTO_INCREMENT,
    request_id INT NOT NULL,
    result_value TEXT,
    result_unit VARCHAR(20),
    is_abnormal BOOLEAN DEFAULT FALSE,
    remarks TEXT,
    tested_by INT,
    verified_by INT,
    result_file_url VARCHAR(255),
    FOREIGN KEY (request_id) REFERENCES lab_test_requests(id) ON DELETE CASCADE,
    FOREIGN KEY (tested_by) REFERENCES employees(id),
    FOREIGN KEY (verified_by) REFERENCES employees(id)
);
```

### 9. Insurance Claims

```sql
-- Insurance Companies
CREATE TABLE insurance_companies (
    id INT PRIMARY KEY AUTO_INCREMENT,
    company_name VARCHAR(200) NOT NULL,
    company_code VARCHAR(20) UNIQUE,
    contact_person VARCHAR(100),
    phone VARCHAR(15),
    email VARCHAR(100),
    address TEXT,
    tpa_name VARCHAR(200), -- Third Party Administrator
    is_active BOOLEAN DEFAULT TRUE
);

-- Patient Insurance
CREATE TABLE patient_insurance (
    id INT PRIMARY KEY AUTO_INCREMENT,
    patient_id INT NOT NULL,
    insurance_company_id INT NOT NULL,
    policy_number VARCHAR(50) NOT NULL,
    policy_holder_name VARCHAR(100),
    relationship_with_patient VARCHAR(50),
    coverage_amount DECIMAL(10, 2),
    valid_from DATE,
    valid_to DATE,
    is_active BOOLEAN DEFAULT TRUE,
    FOREIGN KEY (patient_id) REFERENCES patients(id),
    FOREIGN KEY (insurance_company_id) REFERENCES insurance_companies(id)
);

-- Insurance Claims
CREATE TABLE insurance_claims (
    id INT PRIMARY KEY AUTO_INCREMENT,
    claim_number VARCHAR(20) UNIQUE NOT NULL,
    patient_insurance_id INT NOT NULL,
    admission_id INT,
    claim_date DATE NOT NULL,
    claim_amount DECIMAL(10, 2) NOT NULL,
    approved_amount DECIMAL(10, 2),
    status ENUM('Submitted', 'Under Review', 'Approved', 'Partially Approved', 'Rejected', 'Settled') DEFAULT 'Submitted',
    submission_date DATE,
    approval_date DATE,
    settlement_date DATE,
    rejection_reason TEXT,
    documents_url TEXT, -- JSON array of document URLs
    remarks TEXT,
    created_by INT,
    FOREIGN KEY (patient_insurance_id) REFERENCES patient_insurance(id),
    FOREIGN KEY (admission_id) REFERENCES ip_admissions(id),
    FOREIGN KEY (created_by) REFERENCES users(id)
);
```

---

## Module Implementation Plan

### Phase 1: Foundation
1. ✅ Project Setup (Already Done)
2. Database Setup with Prisma
3. Authentication System (Login/Logout)
4. User Management & RBAC
5. Dashboard Layout

### Phase 2: Core Modules
6. Patient Registration
7. Employee Master
8. OP Token System
9. Room & Bed Management

### Phase 3: Clinical Modules
10. OP Consultation
11. IP Admission
12. Daily Observations
13. Prescriptions
14. Lab Management

### Phase 4: Financial Modules
15. OP Billing
16. IP Billing
17. Payments
18. Insurance Claims

### Phase 5: Support Modules
19. Pharmacy/Medicine Dispensing
20. Inventory Management
21. Discharge Summary

### Phase 6: Reports & Analytics
22. Patient Reports
23. Financial Reports
24. Operational Reports
25. Analytics Dashboard

---

## Screen-by-Screen Development

### Module 1: Authentication & Dashboard

#### Screen 1.1: Login Page
**Route**: `/login`
**Database Tables**: `users`, `roles`

**Features**:
- Username/Email + Password
- Remember Me
- Forgot Password link
- Role-based redirect after login

**API Endpoints**:
- `POST /api/auth/login`
- `POST /api/auth/logout`

**UI Components**:
- Login form with validation
- Error messages
- Loading state

---

#### Screen 1.2: Dashboard (Role-based)
**Route**: `/dashboard`
**Database Tables**: All (for statistics)

**Features**:
- Quick stats cards (Today's OP, IP count, Revenue, etc.)
- Recent activities
- Pending tasks
- Quick actions based on role

**API Endpoints**:
- `GET /api/dashboard/stats`
- `GET /api/dashboard/recent-activities`

---

### Module 2: Patient Registration

#### Screen 2.1: Patient List
**Route**: `/patients`
**Database Tables**: `patients`

**Features**:
- Search by Patient ID, Name, Phone
- Filter by registration date
- Pagination
- Quick actions (View, Edit, OP Visit)

**API Endpoints**:
- `GET /api/patients?search=&page=&limit=`

---

#### Screen 2.2: New Patient Registration
**Route**: `/patients/new`
**Database Tables**: `patients`, `patient_medical_history`, `patient_regular_medications`, `patient_allergies`

**Features**:
- Multi-step form:
  - Step 1: Personal Details
  - Step 2: Contact & Address
  - Step 3: Medical History
  - Step 4: Regular Medications
  - Step 5: Allergies
- Photo upload
- Auto-generate Patient ID
- Form validation

**API Endpoints**:
- `POST /api/patients`
- `POST /api/patients/upload-photo`

---

#### Screen 2.3: Patient Profile/Edit
**Route**: `/patients/[id]`
**Database Tables**: Same as 2.2

**Features**:
- View all patient details
- Edit patient information
- View visit history (OP & IP)
- View billing history
- Medical records timeline

**API Endpoints**:
- `GET /api/patients/[id]`
- `PUT /api/patients/[id]`
- `GET /api/patients/[id]/visits`
- `GET /api/patients/[id]/bills`

---

### Module 3: Employee Master

#### Screen 3.1: Employee List
**Route**: `/employees`
**Database Tables**: `employees`

**Features**:
- Filter by employee type
- Search by name, code
- Status filter (Active/Inactive)
- Quick actions

**API Endpoints**:
- `GET /api/employees?type=&status=&search=`

---

#### Screen 3.2: Add/Edit Employee
**Route**: `/employees/new` or `/employees/[id]/edit`
**Database Tables**: `employees`, `doctor_availability` (for doctors)

**Features**:
- Employee type selection
- Conditional fields based on type
- For Doctors: Specialization, Availability schedule
- Photo upload
- Salary details

**API Endpoints**:
- `POST /api/employees`
- `PUT /api/employees/[id]`
- `POST /api/employees/[id]/availability` (for doctors)

---

### Module 4: OP Token System

#### Screen 4.1: OP Registration/Token Generation
**Route**: `/op/register`
**Database Tables**: `op_visits`, `patients`, `employees` (doctors), `doctor_availability`

**Features**:
- Search existing patient or register new
- Select doctor (show available doctors)
- Auto-generate token number (FIFO)
- Chief complaint
- Print token slip

**API Endpoints**:
- `GET /api/doctors/available?date=`
- `POST /api/op/visits`
- `GET /api/op/visits/next-token?doctor_id=&date=`

---

#### Screen 4.2: OP Token Display Board
**Route**: `/op/display`
**Database Tables**: `op_visits`, `patients`, `employees`

**Features**:
- Live display of current token
- Waiting list
- Auto-refresh
- Doctor-wise display

**API Endpoints**:
- `GET /api/op/visits/current?doctor_id=`
- `GET /api/op/visits/waiting?doctor_id=`

---

#### Screen 4.3: OP Consultation (Doctor View)
**Route**: `/op/consultation/[visit_id]`
**Database Tables**: `op_visits`, `op_consultations`, `op_prescriptions`, `op_lab_tests`, `patients`, `patient_medical_history`, `patient_allergies`

**Features**:
- Patient details & history
- Vital signs entry
- Symptoms & Diagnosis
- Prescription entry
- Lab test orders
- Treatment plan
- Follow-up scheduling
- Mark consultation complete

**API Endpoints**:
- `GET /api/op/visits/[id]`
- `PUT /api/op/consultations/[id]`
- `POST /api/op/prescriptions`
- `POST /api/op/lab-tests`

---

#### Screen 4.4: OP Queue Management
**Route**: `/op/queue`
**Database Tables**: `op_visits`

**Features**:
- Doctor-wise queue view
- Call next patient
- Mark patient as in-progress/completed
- Search patient in queue

**API Endpoints**:
- `GET /api/op/queue?doctor_id=&date=`
- `PUT /api/op/visits/[id]/status`

---

### Module 5: Room & Bed Management

#### Screen 5.1: Room Types
**Route**: `/settings/room-types`
**Database Tables**: `room_types`

**Features**:
- List room types
- Add/Edit room type
- Set rent per day

**API Endpoints**:
- `GET /api/room-types`
- `POST /api/room-types`
- `PUT /api/room-types/[id]`

---

#### Screen 5.2: Rooms & Beds
**Route**: `/rooms`
**Database Tables**: `rooms`, `beds`, `room_types`

**Features**:
- Visual room layout
- Bed availability status
- Filter by floor/building
- Mark beds for maintenance

**API Endpoints**:
- `GET /api/rooms`
- `GET /api/beds/available`
- `PUT /api/beds/[id]/status`

---

### Module 6: IP Admission

#### Screen 6.1: IP Admission Form
**Route**: `/ip/admit`
**Database Tables**: `ip_admissions`, `patients`, `employees`, `beds`

**Features**:
- Patient selection
- Doctor assignment
- Bed allocation (show available beds)
- Admission type
- Chief complaint & provisional diagnosis
- Advance payment

**API Endpoints**:
- `POST /api/ip/admissions`
- `GET /api/beds/available?room_type=`

---

#### Screen 6.2: IP Patient List
**Route**: `/ip/patients`
**Database Tables**: `ip_admissions`, `patients`, `beds`, `rooms`

**Features**:
- List of admitted patients
- Filter by status, doctor, room
- Quick actions (View, Observations, Discharge)

**API Endpoints**:
- `GET /api/ip/admissions?status=&doctor_id=`

---

#### Screen 6.3: IP Patient Dashboard
**Route**: `/ip/patients/[admission_id]`
**Database Tables**: `ip_admissions`, `patients`, `ip_daily_observations`, `ip_prescriptions`, `patient_progress_notes`, `medicine_administration_log`

**Features**:
- Patient summary
- Tabs:
  - **Observations**: Daily vitals chart
  - **Prescriptions**: Active medications
  - **Progress Notes**: Timeline of notes
  - **Lab Tests**: Pending & completed
  - **Billing**: Current charges

**API Endpoints**:
- `GET /api/ip/admissions/[id]`
- `GET /api/ip/admissions/[id]/observations`
- `GET /api/ip/admissions/[id]/prescriptions`
- `GET /api/ip/admissions/[id]/progress-notes`

---

#### Screen 6.4: Daily Observations Entry
**Route**: `/ip/patients/[admission_id]/observations/new`
**Database Tables**: `ip_daily_observations`

**Features**:
- Time-stamped vitals entry
- Temperature, BP, Pulse, RR, SpO2
- Blood Sugar
- Intake/Output
- Notes
- Save & Print

**API Endpoints**:
- `POST /api/ip/observations`

---

#### Screen 6.5: IP Prescription Entry
**Route**: `/ip/patients/[admission_id]/prescriptions/new`
**Database Tables**: `ip_prescriptions`

**Features**:
- Medicine search
- Dosage, Route, Frequency
- Start & End date
- Instructions
- Active/Inactive toggle

**API Endpoints**:
- `POST /api/ip/prescriptions`
- `PUT /api/ip/prescriptions/[id]`

---

#### Screen 6.6: Medicine Administration
**Route**: `/ip/medicine-administration`
**Database Tables**: `medicine_administration_log`, `ip_prescriptions`

**Features**:
- List of due medications (by time)
- Mark as administered
- Record quantity given
- Nurse signature

**API Endpoints**:
- `GET /api/ip/prescriptions/due?time=`
- `POST /api/ip/medicine-administration`

---

#### Screen 6.7: Progress Notes
**Route**: `/ip/patients/[admission_id]/progress-notes/new`
**Database Tables**: `patient_progress_notes`

**Features**:
- Note type selection
- Rich text editor
- Patient condition assessment
- Timestamp & user auto-capture

**API Endpoints**:
- `POST /api/ip/progress-notes`

---

### Module 7: Discharge

#### Screen 7.1: Discharge Summary
**Route**: `/ip/patients/[admission_id]/discharge`
**Database Tables**: `discharge_summaries`, `ip_admissions`

**Features**:
- Auto-populate admission details
- Final diagnosis
- Treatment summary
- Surgical procedures (if any)
- Investigations done
- Condition at discharge
- Discharge medications
- Follow-up instructions
- Diet & activity restrictions
- Generate & Print summary

**API Endpoints**:
- `POST /api/ip/discharge-summaries`
- `PUT /api/ip/admissions/[id]/discharge`

---

### Module 8: Billing

#### Screen 8.1: OP Billing
**Route**: `/billing/op/[visit_id]`
**Database Tables**: `op_bills`, `op_visits`, `payments`

**Features**:
- Auto-calculate charges:
  - Consultation fee
  - Medicine charges (if dispensed)
  - Lab charges
- GST calculation (CGST + SGST)
- Discount
- Payment mode selection
- Print bill

**API Endpoints**:
- `POST /api/billing/op`
- `POST /api/payments`

---

#### Screen 8.2: IP Billing
**Route**: `/billing/ip/[admission_id]`
**Database Tables**: `ip_bills`, `ip_admissions`, `payments`

**Features**:
- Auto-calculate charges:
  - Room charges (days × rate)
  - Doctor fees
  - Nursing charges
  - Medicine charges
  - Lab charges
  - Operation charges
  - Other charges
- GST calculation
- Discount
- Advance adjustment
- Balance amount
- Payment modes
- Print bill

**API Endpoints**:
- `POST /api/billing/ip`
- `GET /api/billing/ip/[admission_id]/calculate`

---

#### Screen 8.3: Payment History
**Route**: `/billing/payments`
**Database Tables**: `payments`, `op_bills`, `ip_bills`

**Features**:
- List all payments
- Filter by date, payment mode, bill type
- Search by bill number
- Print receipt

**API Endpoints**:
- `GET /api/payments?from=&to=&mode=&type=`

---

### Module 9: Pharmacy

#### Screen 9.1: Medicine Master
**Route**: `/pharmacy/medicines`
**Database Tables**: `medicines`

**Features**:
- List medicines
- Add/Edit medicine
- Search by name/code
- Stock level indicator

**API Endpoints**:
- `GET /api/medicines`
- `POST /api/medicines`
- `PUT /api/medicines/[id]`

---

#### Screen 9.2: Stock Management
**Route**: `/pharmacy/stock`
**Database Tables**: `medicine_stock`

**Features**:
- Add new stock (batch)
- View stock by medicine
- Expiry alerts
- Low stock alerts

**API Endpoints**:
- `GET /api/medicines/stock`
- `POST /api/medicines/stock`

---

#### Screen 9.3: Medicine Dispensing
**Route**: `/pharmacy/dispense`
**Database Tables**: `medicine_dispensing`, `medicine_dispensing_items`, `medicine_stock`

**Features**:
- Patient selection
- Prescription view (if OP/IP)
- Medicine selection with batch
- Quantity entry
- Auto-calculate total
- Print dispensing slip

**API Endpoints**:
- `POST /api/pharmacy/dispense`
- `GET /api/medicines/[id]/stock` (for batch selection)

---

### Module 10: Lab Management

#### Screen 10.1: Lab Test Master
**Route**: `/lab/tests`
**Database Tables**: `lab_tests_master`

**Features**:
- List tests
- Add/Edit test
- Set price & normal range

**API Endpoints**:
- `GET /api/lab/tests`
- `POST /api/lab/tests`

---

#### Screen 10.2: Test Requests
**Route**: `/lab/requests`
**Database Tables**: `lab_test_requests`

**Features**:
- List pending requests
- Filter by priority, status
- Mark sample collected
- Assign to technician

**API Endpoints**:
- `GET /api/lab/requests?status=`
- `PUT /api/lab/requests/[id]/status`

---

#### Screen 10.3: Test Results Entry
**Route**: `/lab/requests/[id]/result`
**Database Tables**: `lab_test_results`

**Features**:
- Enter result value
- Mark abnormal if needed
- Upload result file (PDF/Image)
- Verify & approve
- Print report

**API Endpoints**:
- `POST /api/lab/results`
- `PUT /api/lab/results/[id]/verify`

---

### Module 11: Insurance Claims

#### Screen 11.1: Insurance Companies
**Route**: `/insurance/companies`
**Database Tables**: `insurance_companies`

**Features**:
- List companies
- Add/Edit company details

**API Endpoints**:
- `GET /api/insurance/companies`
- `POST /api/insurance/companies`

---

#### Screen 11.2: Patient Insurance
**Route**: `/patients/[id]/insurance`
**Database Tables**: `patient_insurance`

**Features**:
- Add insurance policy to patient
- View active policies
- Edit/Deactivate policy

**API Endpoints**:
- `GET /api/patients/[id]/insurance`
- `POST /api/patients/[id]/insurance`

---

#### Screen 11.3: Claims Management
**Route**: `/insurance/claims`
**Database Tables**: `insurance_claims`, `ip_admissions`

**Features**:
- Create new claim
- Upload documents
- Track claim status
- Update approval/rejection
- Settlement entry

**API Endpoints**:
- `GET /api/insurance/claims`
- `POST /api/insurance/claims`
- `PUT /api/insurance/claims/[id]`

---

### Module 12: Reports

#### Screen 12.1: Patient Reports
**Route**: `/reports/patients`

**Reports**:
- New registrations (date range)
- Patient demographics
- Visit history

---

#### Screen 12.2: Financial Reports
**Route**: `/reports/financial`

**Reports**:
- Daily collection summary
- OP revenue
- IP revenue
- Payment mode-wise collection
- Outstanding bills
- Doctor-wise revenue

---

#### Screen 12.3: Operational Reports
**Route**: `/reports/operational`

**Reports**:
- OP statistics (doctor-wise, department-wise)
- IP statistics (admissions, discharges, bed occupancy)
- Lab test statistics
- Medicine consumption
- Inventory status

---

## API Endpoints Summary

### Authentication
- `POST /api/auth/login`
- `POST /api/auth/logout`
- `POST /api/auth/refresh-token`
- `POST /api/auth/forgot-password`
- `POST /api/auth/reset-password`

### Users & Roles
- `GET /api/users`
- `POST /api/users`
- `PUT /api/users/[id]`
- `DELETE /api/users/[id]`
- `GET /api/roles`
- `GET /api/permissions`

### Patients
- `GET /api/patients`
- `POST /api/patients`
- `GET /api/patients/[id]`
- `PUT /api/patients/[id]`
- `POST /api/patients/upload-photo`
- `GET /api/patients/[id]/visits`
- `GET /api/patients/[id]/bills`
- `GET /api/patients/[id]/insurance`
- `POST /api/patients/[id]/insurance`

### Employees
- `GET /api/employees`
- `POST /api/employees`
- `GET /api/employees/[id]`
- `PUT /api/employees/[id]`
- `DELETE /api/employees/[id]`
- `GET /api/doctors/available`
- `POST /api/employees/[id]/availability`

### OP Management
- `GET /api/op/visits`
- `POST /api/op/visits`
- `GET /api/op/visits/[id]`
- `PUT /api/op/visits/[id]`
- `GET /api/op/visits/next-token`
- `GET /api/op/queue`
- `PUT /api/op/consultations/[id]`
- `POST /api/op/prescriptions`
- `POST /api/op/lab-tests`

### IP Management
- `GET /api/ip/admissions`
- `POST /api/ip/admissions`
- `GET /api/ip/admissions/[id]`
- `PUT /api/ip/admissions/[id]`
- `PUT /api/ip/admissions/[id]/discharge`
- `POST /api/ip/observations`
- `GET /api/ip/admissions/[id]/observations`
- `POST /api/ip/prescriptions`
- `GET /api/ip/admissions/[id]/prescriptions`
- `POST /api/ip/medicine-administration`
- `POST /api/ip/progress-notes`
- `POST /api/ip/discharge-summaries`

### Rooms & Beds
- `GET /api/room-types`
- `POST /api/room-types`
- `GET /api/rooms`
- `POST /api/rooms`
- `GET /api/beds`
- `GET /api/beds/available`
- `PUT /api/beds/[id]/status`

### Billing & Payments
- `POST /api/billing/op`
- `POST /api/billing/ip`
- `GET /api/billing/ip/[admission_id]/calculate`
- `GET /api/payments`
- `POST /api/payments`

### Pharmacy
- `GET /api/medicines`
- `POST /api/medicines`
- `PUT /api/medicines/[id]`
- `GET /api/medicines/stock`
- `POST /api/medicines/stock`
- `POST /api/pharmacy/dispense`

### Lab
- `GET /api/lab/tests`
- `POST /api/lab/tests`
- `GET /api/lab/requests`
- `POST /api/lab/requests`
- `PUT /api/lab/requests/[id]/status`
- `POST /api/lab/results`
- `PUT /api/lab/results/[id]/verify`

### Insurance
- `GET /api/insurance/companies`
- `POST /api/insurance/companies`
- `GET /api/insurance/claims`
- `POST /api/insurance/claims`
- `PUT /api/insurance/claims/[id]`

### Reports
- `GET /api/reports/patients`
- `GET /api/reports/financial/daily-collection`
- `GET /api/reports/operational/op-stats`
- `GET /api/reports/operational/ip-stats`

### Dashboard
- `GET /api/dashboard/stats`
- `GET /api/dashboard/recent-activities`

---

## Development Workflow

### 1. Setup Database (Week 1)
```bash
# Install Prisma
npm install prisma @prisma/client

# Initialize Prisma
npx prisma init

# Create schema.prisma with all tables
# Run migration
npx prisma migrate dev --name init

# Generate Prisma Client
npx prisma generate
```

### 2. Install Additional Dependencies
```bash
npm install bcrypt jsonwebtoken
npm install react-hook-form zod @hookform/resolvers
npm install @tanstack/react-query
npm install zustand
npm install date-fns
npm install react-to-print
npm install recharts
npm install react-hot-toast
npm install mysql2
```

### 3. Development Order (Screen by Screen)
1. Start with Login & Dashboard
2. Then Patient Registration
3. Then Employee Master
4. Then OP Token System
5. Continue with remaining modules in order

### 4. Testing Strategy
- Test each screen after completion
- Test API endpoints with Postman/Thunder Client
- Test RBAC permissions
- Test data validation
- Test print functionality

### 5. Deployment
- Package with `npm run package`
- Distribute `win-unpacked` folder
- Include MySQL setup instructions
- Provide initial database dump with roles & permissions

---

## Next Steps

1. **Review this implementation guide**
2. **Set up MySQL database**
3. **Install Prisma and create schema**
4. **Start with Module 1: Authentication**
5. **Develop screen by screen as per the plan**

Would you like me to start implementing any specific module first?
