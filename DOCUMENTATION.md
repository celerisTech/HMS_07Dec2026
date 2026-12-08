# Hospital Management System — Complete Documentation

> **Author**: Celeris Tech Solutions  
> **Version**: 1.0.0  
> **Platform**: Windows Desktop (Electron + Next.js)  
> **Last Updated**: April 2026

---

## Table of Contents

1. [Project Overview](#1-project-overview)
2. [System Architecture](#2-system-architecture)
3. [Technology Stack](#3-technology-stack)
4. [Project Structure](#4-project-structure)
5. [Installation & Setup](#5-installation--setup)
6. [Environment Configuration](#6-environment-configuration)
7. [Database Schema](#7-database-schema)
8. [Application Modules](#8-application-modules)
9. [User Roles & Permissions](#9-user-roles--permissions)
10. [API Reference](#10-api-reference)
11. [Frontend Components](#11-frontend-components)
12. [Services & Caching Layer](#12-services--caching-layer)
13. [User Guide](#13-user-guide)
14. [Build & Deployment](#14-build--deployment)
15. [Development Guide](#15-development-guide)
16. [Security](#16-security)
17. [Keyboard Shortcuts](#17-keyboard-shortcuts)
18. [Troubleshooting](#18-troubleshooting)
19. [Changelog](#19-changelog)

---

## 1. Project Overview

The **Hospital Management System (HMS)** is a comprehensive, standalone desktop application built to streamline all aspects of hospital operations. It integrates patient care workflows, staff management, billing, diagnostics, asset tracking, and financial reporting into a single, unified platform.

### Key Capabilities

| Feature | Description |
|---------|-------------|
| **Patient Management** | Registration, demographics, medical history, allergies, medications |
| **OP Management** | Outpatient visit registration, token queue, prescriptions, vitals |
| **IP Management** | Inpatient admissions, ward/bed management, nursing notes, discharge |
| **Employee Management** | Staff records, doctor availability scheduling, role management |
| **Billing & Payments** | OP/IP bills, GST, multi-mode payments (Cash, UPI, Card) |
| **Diagnostics** | Diagnostic orders with results and attachments |
| **Cashier Dashboard** | Payment requests, confirmation, daily reconciliation |
| **Asset Management** | Asset lifecycle, AMC, maintenance, disposals, supplier tracking |
| **Reports & Analytics** | Daily collection, revenue breakdown, Excel export |

---

## 2. System Architecture

The application uses a **multi-layer desktop architecture**:

```
┌────────────────────────────────────────────────────────┐
│                   Electron Shell (v31)                  │
│  ┌─────────────────────────────────────────────────┐   │
│  │          Next.js 14 Frontend (React 18)         │   │
│  │   ┌─────────────┐   ┌──────────────────────┐   │   │
│  │   │  UI Pages   │   │  API Route Handlers  │   │   │
│  │   │  /app/...   │   │  /app/api/...        │   │   │
│  │   └──────┬──────┘   └──────────┬───────────┘   │   │
│  │          │                     │               │   │
│  │   ┌──────▼─────────────────────▼───────────┐   │   │
│  │   │         Global Store (hmsStore)         │   │   │
│  │   │     In-Memory Cache / TTL Service       │   │   │
│  │   └──────────────────┬──────────────────────┘   │   │
│  └─────────────────────┼───────────────────────────┘   │
│                         │                               │
│  ┌──────────────────────▼──────────────────────────┐   │
│  │          Prisma ORM (v5.22)                      │   │
│  └──────────────────────┬──────────────────────────┘   │
│                         │                               │
│  ┌──────────────────────▼──────────────────────────┐   │
│  │          MySQL 8.0+ Database                     │   │
│  └──────────────────────────────────────────────────┘   │
└────────────────────────────────────────────────────────┘
```

### Data Flow

```
User Action → React Component → Global Store (cache check)
                                     ↓ cache miss
                              Next.js API Route → Prisma → MySQL
                                     ↓ response
                              hmsStore.set() → UI Render (instant)
                                     ↓ background
                              Silent re-sync on stale TTL
```

### Electron Integration

- **Main Process** (`electron/main.ts`): Window management, native menus, IPC handlers, database setup wizard
- **Preload Script** (`electron/preload.ts`): Secure bridge between renderer and main process
- **Setup HTML** (`electron/setup.html`): First-run database configuration wizard

---

## 3. Technology Stack

| Layer | Technology | Version | Purpose |
|-------|-----------|---------|---------|
| **Desktop** | Electron | 31.0.0 | Native Windows application wrapper |
| **Frontend** | Next.js | 14.2.0 | React framework with App Router |
| **UI Library** | React | 18.3.0 | Component-based UI |
| **Language** | TypeScript | 5.5.0 | Type-safe development |
| **Styling** | Tailwind CSS | 3.4.0 | Utility-first CSS |
| **ORM** | Prisma | 5.22.0 | Type-safe database access & migrations |
| **Database** | MySQL | 8.0+ | Relational data persistence |
| **Forms** | React Hook Form | 7.53.0 | Performant form state management |
| **Validation** | Zod | 3.23.0 | Schema-based validation |
| **Notifications** | Sonner | 1.5.0 | Toast notification system |
| **Icons** | Lucide React | 0.400.0 | SVG icon library |
| **Charts** | Chart.js + react-chartjs-2 | 4.5.1 | Data visualization |
| **PDF** | jsPDF + html2canvas | 3.0.4 | Bill / prescription PDF generation |
| **Excel** | XLSX | 0.18.5 | Excel report export |
| **HTTP Client** | Axios | 1.7.0 | API communication |
| **Auth** | bcryptjs | 3.0.3 | Password hashing |
| **Dates** | date-fns | 3.6.0 | Date manipulation |

---

## 4. Project Structure

```
Hospital_Management_System/
├── app/                              # Next.js 14 application root
│   ├── layout.tsx                   # Root layout (API interceptor, fonts, global providers)
│   ├── page.tsx                     # Root redirect (→ /dashboard or /login)
│   ├── globals.css                  # Global CSS + Tailwind base
│   ├── error.tsx                    # Global error boundary
│   │
│   ├── login/                       # Login page
│   ├── register-user/               # New user registration (first run)
│   ├── dashboard/                   # Main dashboard + analytics
│   ├── patients/                    # Patient management
│   ├── employees/                   # Employee management
│   │
│   ├── op/                          # Outpatient module
│   │   ├── register/               # Register new OP visit
│   │   ├── visits/                 # All OP visits list
│   │   ├── display/                # OP visit display/detail
│   │   └── daily-collection/       # Daily fee collection page
│   │
│   ├── ip/                          # Inpatient module
│   │   ├── dashboard/              # IP admissions dashboard
│   │   ├── admissions/[id]/        # Individual admission detail
│   │   └── wards/                  # Ward & bed management
│   │
│   ├── billing/                     # Billing module
│   ├── cashier/                     # Cashier dashboard
│   ├── diagnostics/                 # Diagnostics management
│   ├── reconciliation/              # Financial reconciliation
│   ├── users/                       # User management (admin)
│   │
│   ├── admin/                       # Admin-only modules
│   │   ├── assets/                 # Asset management (CRUD, AMC, maintenance)
│   │   └── diagnostics/            # Diagnostic tests catalog management
│   │
│   ├── api/                         # Next.js API route handlers
│   │   ├── auth/                   # login, logout, me, register
│   │   ├── patients/               # Patient CRUD
│   │   ├── employees/              # Employee CRUD + availability
│   │   ├── doctors/                # Doctor-specific endpoints
│   │   ├── op/                     # OP visits, prescriptions, bills, daily-collection
│   │   ├── ip/                     # IP admissions, dashboard
│   │   ├── billing/                # Billing operations
│   │   ├── bills/                  # Bill CRUD
│   │   ├── payments/               # Payment recording
│   │   ├── cashier/                # Cashier payment requests
│   │   ├── diagnostics/            # Diagnostic orders
│   │   ├── wards/                  # Ward management
│   │   ├── room-items/             # Room item assignments
│   │   ├── reconciliation/         # Financial reconciliation
│   │   ├── dashboard/              # Dashboard stats & analytics
│   │   ├── users/                  # User account management
│   │   ├── upload/                 # File / image upload
│   │   ├── admin/
│   │   │   ├── assets/             # Asset CRUD
│   │   │   ├── asset-categories/   # Asset category management
│   │   │   ├── asset-subcategories/
│   │   │   ├── asset-item-types/
│   │   │   ├── suppliers/          # Supplier management
│   │   │   ├── departments/        # Department management
│   │   │   ├── locations/          # Location management
│   │   │   └── diagnostics/        # Diagnostic test catalog
│   │   ├── health/                 # Health check endpoint
│   │   └── test-db/                # DB connection test
│   │
│   └── components/                  # Shared React components
│       ├── StandardHeader.tsx       # Reusable page header
│       ├── ConfirmDialog.tsx        # Modal confirmation dialog
│       ├── LogoutButton.tsx         # Logout button component
│       ├── AccessDenied.tsx         # 403 page component
│       ├── GlobalEscHandler.tsx     # Escape key modal handler
│       ├── ElectronMenuHandler.tsx  # Electron native menu bridge
│       ├── ElectronFocusFix.tsx     # Focus fix for Electron windows
│       ├── billing/                 # Billing-specific components
│       ├── cashier/                 # Cashier components
│       ├── charts/                  # Chart components (Chart.js wrappers)
│       ├── dashboard/               # Dashboard widgets
│       ├── employees/               # Employee form and card components
│       ├── ip/                      # Inpatient sub-tab components
│       │   ├── MedicationsTab.tsx
│       │   ├── DiagnosticsTab.tsx
│       │   ├── ProceduresTab.tsx
│       │   ├── ItemsTab.tsx
│       │   ├── NotesTab.tsx
│       │   └── OverviewTab.tsx
│       ├── op/                      # OP components
│       ├── patients/                # Patient form and profile components
│       ├── prescriptions/           # Prescription viewer and editor
│       └── settings/                # Settings panel
│
├── electron/                        # Electron main process
│   ├── main.ts                     # Window creation, IPC, menu, DB setup
│   ├── preload.ts                  # Contextbridge API exposure
│   ├── setup-preload.ts            # Preload for setup window
│   ├── setup.html                  # First-run DB configuration UI
│   └── tsconfig.json               # Electron TypeScript config
│
├── lib/                             # Shared application libraries
│   ├── prisma.ts                   # Prisma client singleton
│   ├── session.ts                  # Cookie-based session management
│   ├── permissions.ts              # Role-based access control rules
│   ├── growthStandards.ts          # WHO pediatric growth chart data
│   ├── services/                   # Business logic services
│   │   ├── store.service.ts        # Global in-memory cache (hmsStore)
│   │   ├── auth.service.ts         # Authentication service
│   │   ├── patient.service.ts      # Patient data service
│   │   ├── op-visit.service.ts     # OP visit service
│   │   ├── billing.service.ts      # Billing service
│   │   ├── dashboard.service.ts    # Dashboard stats service
│   │   ├── daily-collection.service.ts
│   │   ├── dashboard-cache.service.ts
│   │   ├── diagnostics-cache.service.ts
│   │   ├── ward-cache.service.ts
│   │   └── api-client.ts           # Axios API wrapper
│   ├── utils/                      # Utility functions
│   └── validations/                # Zod validation schemas
│
├── prisma/                          # Database layer
│   ├── schema.prisma               # Full data model definition
│   ├── seed.ts                     # Initial data seeding script
│   └── migrations/                 # Auto-generated SQL migrations
│
├── types/                           # Global TypeScript type definitions
├── public/                          # Static assets (icon, images)
├── dist-electron/                   # Compiled Electron JS (generated)
├── release4/                        # Built installer output (generated)
│
├── package.json                     # Dependencies & npm scripts
├── next.config.js                   # Next.js configuration
├── tailwind.config.js               # Tailwind CSS configuration
├── tsconfig.json                    # TypeScript configuration
└── .env                             # Environment variables (not committed)
```

---

## 5. Installation & Setup

### Prerequisites

| Requirement | Version |
|------------|---------|
| Node.js | ≥ 18.0.0 |
| npm | ≥ 9.0.0 |
| MySQL | ≥ 8.0 |
| Windows OS | 10 / 11 (for desktop app) |

### Development Setup

```bash
# 1. Clone / open the project directory
cd Hospital_Management_System

# 2. Install all dependencies
npm install

# 3. Create a MySQL database
mysql -u root -p
CREATE DATABASE hospital_db CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
EXIT;

# 4. Set up environment variables (see Section 6)
copy .env.example .env
# Edit .env with your database credentials

# 5. Generate Prisma Client and run migrations
npx prisma generate
npx prisma migrate dev

# 6. Start the development server (Next.js + Electron)
npm run dev
```

The app launches at `http://localhost:3000` and the Electron window opens automatically.

### First-Time Setup

On first run, if the database is not configured, Electron will show the **Setup Wizard** where you can enter database connection details. These are saved to the local `.env` file.

After setup:
1. Navigate to `/register-user` to create the initial admin account
2. Log in with the created credentials
3. Begin configuring employees, wards, and patients

---

## 6. Environment Configuration

### Root `.env` File

```env
# --- Database ---
DATABASE_URL="mysql://username:password@localhost:3306/hospital_db"

# --- Application ---
NEXT_PUBLIC_API_URL="http://localhost:3000/api"
NODE_ENV="development"
```

### `.env.production`

```env
DATABASE_URL="mysql://prod_user:password@prod-host:3306/hospital_prod"
NEXT_PUBLIC_API_URL="https://api.yourhospital.com/api"
NODE_ENV="production"
```

### Key Variables Reference

| Variable | Description | Required |
|---------|------------|---------|
| `DATABASE_URL` | MySQL connection string with credentials | ✅ Yes |
| `NEXT_PUBLIC_API_URL` | Base URL for API calls from the frontend | ✅ Yes |
| `NODE_ENV` | `development` or `production` | ✅ Yes |

> **Note**: The `NEXT_PUBLIC_` prefix exposes the variable to the browser/client-side code.

---

## 7. Database Schema

The application uses **MySQL 8.0** via **Prisma ORM**. The schema consists of **35+ tables** organized into logical domains.

### Entity Relationship Overview

```
User ────────────────────────────────────────────────┐
                                                      │ (approves)
Patient ─── PatientMedicalHistory                     │
         ├── PatientAllergy                           │
         ├── PatientRegularMedication                 │
         ├── Appointment ──── Employee (Doctor)        │
         ├── OPVisit ────── OPPrescription             │
         │              ├── OPBillingItem             │
         │              └── DiagnosticOrder           │
         ├── Admission ───── Bill ────── Payment       │
         │              ├── IPMedication              │
         │              ├── IPProcedure               │
         │              ├── IPItem / IPReturn         │
         │              ├── IPConsumable              │
         │              ├── NursingNote               │
         │              ├── DailyObservation          │
         │              ├── DischargeSummary          │
         │              ├── DiagnosticOrder           │
         │              └── CashierPaymentRequest     │
         └── Bill                                     │
                                                      │
Ward ─── Room ─── Bed                                 │
                                                      │
Asset ── AssetCategory ── AssetSubCategory            │
      ├── AssetItemType                               │
      ├── AssetAssignment ── Department               │
      ├── AssetAssignment ── Employee                 │
      ├── AssetDisposal ──────────────────────────────┘
      ├── MaintenanceRecord ── Supplier
      ├── AssetAuditLog ── User
      └── CashierPaymentRequest
```

### Core Models

#### `User`
System login accounts with role-based access.

| Field | Type | Description |
|-------|------|-------------|
| `id` | UUID | Primary key |
| `username` | String (unique) | Login username |
| `email` | String? | Optional email |
| `password` | String | Bcrypt-hashed password |
| `role` | `UserRole` | DOCTOR \| EMPLOYEE \| ADMIN \| CASHIER |
| `isActive` | Boolean | Account active status |

#### `Patient`
Core patient demographics and identifiers.

| Field | Type | Description |
|-------|------|-------------|
| `id` | UUID | Internal primary key |
| `patientId` | String (unique) | Display ID (e.g., P-00001) |
| `firstName` / `lastName` | String | Patient name |
| `dateOfBirth` | DateTime? | DOB |
| `gender` | String | Male/Female/Other |
| `bloodGroup` | `BloodGroup`? | Enum |
| `phone` | String | Primary phone |
| `emergencyContactName/Phone` | String? | Emergency contact |
| `height` / `weight` | Float? | Physical metrics |

Related models: `PatientMedicalHistory`, `PatientAllergy`, `PatientRegularMedication`, `Allergy`, `MedicalHistory`, `RegularMedication`

#### `Employee`
Hospital staff records including doctors.

| Field | Type | Description |
|-------|------|-------------|
| `id` | UUID | Primary key |
| `employeeCode` | String (unique) | Display code (e.g., E-00001) |
| `firstName` / `lastName` | String | Name |
| `employeeType` | `EmployeeType` | DOCTOR \| NURSE \| RECEPTIONIST \| etc. |
| `specialization` | String? | Doctor specialization |
| `licenseNumber` | String? | Medical license |
| `consultationFee` | Decimal? | Doctor consultation fee |
| `employmentStatus` | `EmploymentStatus` | ACTIVE \| INACTIVE \| ON\_LEAVE \| TERMINATED |
| `photoUrl` | LongText? | Base64 encoded employee photo |

Related: `DoctorAvailability[]` (per-day schedule with token limits)

#### `OPVisit`
Outpatient visit record.

| Field | Type | Description |
|-------|------|-------------|
| `id` | UUID | Primary key |
| `visitDate` | DateTime | Date of visit |
| `tokenNumber` | Int | Queue token |
| `patientId` | FK → Patient | |
| `doctorId` | FK → Employee | |
| `status` | `OPVisitStatus` | REGISTERED \| IN\_PROGRESS \| COMPLETED \| CANCELLED \| NO\_SHOW |
| `visitType` | String? | New / Follow-up / Review |
| `chiefComplaint` | Text? | Patient complaint |
| `bloodPressure`, `temperature`, `pulse`, `saturation` | String? | Vitals |
| `diagnosis` | Text? | Doctor diagnosis |

Related: `OPPrescription[]`, `OPBillingItem[]`, `DiagnosticOrder[]`, `Bill[]`

#### `Admission`
Inpatient admission record.

| Field | Type | Description |
|-------|------|-------------|
| `id` | UUID | Primary key |
| `admissionDate` / `dischargeDate` | DateTime | Dates |
| `roomNumber` / `bedNumber` | String | Physical location |
| `status` | String | admitted \| discharged |
| `admissionType` | String | REGULAR \| ICU \| EMERGENCY |
| `diagnosis` | String? | Admitting diagnosis |

Related: `IPMedication[]`, `IPProcedure[]`, `IPItem[]`, `IPReturn[]`, `IPConsumable[]`, `NursingNote[]`, `DailyObservation[]`, `DischargeSummary[]`, `DiagnosticOrder[]`, `Bill[]`, `CashierPaymentRequest[]`

#### `Bill`
Financial bill for OP or IP services.

| Field | Type | Description |
|-------|------|-------------|
| `billNumber` | String (unique) | Human-readable bill number |
| `billType` | `BillType` | OP \| IP |
| `subtotal` | Decimal | Pre-tax amount |
| `cgstPercent` / `sgstPercent` | Decimal | GST rates (default 9% each) |
| `totalAmount` | Decimal | Total including GST |
| `netAmount` | Decimal | After discount |
| `paymentStatus` | String | pending \| paid \| partial |
| `paymentMode` | `PaymentMode`? | CASH \| CARD \| UPI \| etc. |

Related: `BillItem[]`, `Payment[]`

#### `Asset`
Hospital physical asset record.

| Field | Type | Description |
|-------|------|-------------|
| `assetCode` | String (unique) | Asset identifier |
| `name` | String | Asset name |
| `categoryId` | FK → AssetCategory | |
| `status` | `AssetStatus` | ACTIVE \| IN\_MAINTENANCE \| RETIRED \| DISPOSED |
| `purchaseDate` / `purchaseCost` | DateTime? / Decimal? | Purchase info |
| `warrantyExpiryDate` | DateTime? | Warranty |
| `underAMC` | Boolean | Annual Maintenance Contract flag |
| `amcStartDate` / `amcExpiryDate` | DateTime? | AMC dates |
| `depreciationMethod` | String? | STRAIGHT\_LINE (default) |
| `version` | Int | Optimistic concurrency lock |

Related: `AssetAssignment[]`, `MaintenanceRecord[]`, `AssetAuditLog[]`, `AssetDisposal?`

### Enumerations

| Enum | Values |
|------|--------|
| `UserRole` | DOCTOR, EMPLOYEE, ADMIN, CASHIER |
| `BloodGroup` | A\_POSITIVE, A\_NEGATIVE, B\_POSITIVE, B\_NEGATIVE, AB\_POSITIVE, AB\_NEGATIVE, O\_POSITIVE, O\_NEGATIVE |
| `EmployeeType` | DOCTOR, NURSE, ATTENDANT, LAB\_TECHNICIAN, PHARMACIST, CONSULTANT, PHYSIOTHERAPIST, SERVANT\_MAID, RECEPTIONIST, BILLING\_CLERK, ACCOUNTANT |
| `EmploymentStatus` | ACTIVE, INACTIVE, ON\_LEAVE, TERMINATED |
| `OPVisitStatus` | REGISTERED, IN\_PROGRESS, COMPLETED, CANCELLED, NO\_SHOW |
| `BillType` | OP, IP |
| `PaymentMode` | CASH, CARD, UPI, NET\_BANKING, CHEQUE, INSURANCE |
| `PrescriptionRoute` | ORAL, IV, IM, SC, TOPICAL, INHALATION, OTHER |
| `AssetStatus` | ACTIVE, IN\_MAINTENANCE, OUT\_OF\_SERVICE, RETIRED, DISPOSED |
| `MaintenanceType` | PREVENTIVE, REPAIR, CALIBRATION, INSPECTION, UPGRADE |
| `MaintenanceStatus` | SCHEDULED, IN\_PROGRESS, COMPLETED, CANCELLED, OVERDUE |

---

## 8. Application Modules

### 8.1 Dashboard (`/dashboard`)

The landing page after login. Displays real-time KPIs:

- **Total Patients** — count of all registered patients
- **Total Employees** — count of active staff
- **Today's OP Visits** — outpatient visits for today
- **Active IP Admissions** — currently admitted patients
- **Today's Revenue** — sum of today's collections

Charts show visit trends and revenue breakdown. The **Daily Fee Collection** sub-page provides detailed financial reports with Excel export.

**Key API**: `GET /api/dashboard/stats`, `GET /api/dashboard/analytics`

---

### 8.2 Patient Management (`/patients`)

Full patient lifecycle management.

**Features**:
- Patient registration with auto-generated Patient ID (P-00001, P-00002...)
- Search by name or patient ID
- Medical history (chronic conditions, past surgeries, family history, pre-existing diseases)
- Allergy tracking (allergen, severity, reaction)
- Regular medications tracking
- Physical metrics (height, weight, blood group)
- Emergency contact details
- WHO pediatric growth chart (for children)

**Key API**: `GET /api/patients`, `POST /api/patients`, `GET /api/patients/:id`, `PUT /api/patients/:id`, `DELETE /api/patients/:id`

---

### 8.3 Employee Management (`/employees`)

Hospital staff records and scheduling.

**Features**:
- Employee registration with auto-generated Employee Code (E-00001...)
- Support for 11 employee types
- Doctor-specific fields: specialization, qualification, license number, consultation fee
- Doctor availability scheduling (per-day, with start/end time and max tokens)
- Employee photo upload (stored as base64 in DB)
- Search and filter by type and status

**Key API**: `GET /api/employees`, `POST /api/employees`, `GET /api/employees/available-doctors`, `POST /api/employees/:id/availability`

---

### 8.4 OP (Outpatient) Management (`/op`)

Outpatient visit workflow.

**Sub-pages**:

| Page | Path | Description |
|------|------|-------------|
| Register Visit | `/op/register` | New OP visit with patient selection, doctor, billing |
| All Visits | `/op/visits` | Visit list with filters by date/doctor/status |
| Visit Detail | `/op/display` | Full visit details, vitals, prescriptions |
| Daily Collection | `/op/daily-collection` | Financial collection report with Excel export |

**OP Visit Workflow**:
1. Select existing patient or quick-register a new one
2. Select doctor (filtered by today's availability)
3. Token number is auto-assigned
4. Enter chief complaint and visit type (New/Follow-up/Review)
5. Add billing items (consultation fee, medicine fee, etc.) with payment mode per item
6. Submit → visit is created, cashier request is generated if needed

**Prescription Types**:
- **Digital**: Add medicines with name, dosage, route (ORAL/IV/IM...), frequency, duration, before/after food
- **Handwritten**: Upload image of handwritten prescription (stored as base64)

---

### 8.5 IP (Inpatient) Management (`/ip`)

Complete inpatient care management.

**Sub-pages**:

| Page | Path | Description |
|------|------|-------------|
| Dashboard | `/ip/dashboard` | Active admissions list with quick actions |
| Admission Detail | `/ip/admissions/[id]` | Full admission record with all sub-tabs |
| Wards | `/ip/wards` | Ward, room, bed management |

**Admission Detail Sub-tabs**:

| Tab | Description |
|-----|-------------|
| **Overview** | Patient info, admission details, daily observations |
| **Medications** | IP medication orders with administration tracking |
| **Diagnostics** | Diagnostic orders with results and image attachments |
| **Procedures** | Surgical/medical procedures with cost and performer |
| **Items** | Items issued to the patient during stay |
| **Notes** | Nursing notes with vitals and assessment |

**Discharge Process**:
1. Open active admission from IP Dashboard
2. Click "Discharge" to fill Discharge Summary
3. Summary includes: final diagnosis, treatment, hospital course, follow-up instructions, discharge condition
4. A final Bill is generated for the full IP stay
5. Admission status changes to `discharged`

**Ward Management**:
- Create/edit wards (with daily room charge)
- Manage rooms within wards (type: General, Private, ICU, etc.)
- Manage beds within rooms
- Track bed availability (AVAILABLE / OCCUPIED / MAINTENANCE)
- Assign room items and inventory

---

### 8.6 Billing System (`/billing`)

Comprehensive billing for OP and IP services.

**Features**:
- Auto-generated bill numbers
- GST calculation (CGST 9% + SGST 9% = 18% total, configurable)
- Discount support (fixed amount or percentage)
- Multi-mode payment tracking (Cash, UPI, Card, Net Banking, Cheque, Insurance)
- Advance payment support with balance calculation
- Bill status: `pending`, `partial`, `paid`
- PDF bill generation

**Bill Item Structure**:
```
Bill
 ├── description
 ├── quantity × unitPrice = amount
 └── paymentMode (per item)
```

---

### 8.7 Cashier Dashboard (`/cashier`)

Centralized payment request management.

**Features**:
- View all pending payment requests (from OP visits, IP admissions, assets, maintenance)
- Confirm payments with mode selection
- Filter by request type, status, date
- Daily reconciliation summary

**Payment Request Types**:
- `OP_VISIT` — From outpatient registration
- `IP_ADMISSION` — From inpatient billing
- `ASSET_PURCHASE` — From asset procurement
- `MAINTENANCE` — From asset maintenance records

---

### 8.8 Diagnostics (`/diagnostics`)

Diagnostic order management for EMPLOYEE role.

**Features**:
- View diagnostic orders per patient
- Filter by status (PENDING_PAYMENT, IN_PROGRESS, COMPLETED)
- Upload diagnostic results (images stored as base64)
- Manage the diagnostic test catalog (admin only at `/admin/diagnostics`)

**Diagnostic Workflow**:
1. Doctor creates diagnostic order from OP visit or IP admission
2. Lab technician views order in Diagnostics
3. Results and attachments are uploaded
4. Status changes to COMPLETED

---

### 8.9 Asset Management (`/admin/assets`)

Full fixed-asset lifecycle management. **Admin-only** module.

**Features**:
- Asset registration with category/subcategory/item-type hierarchy
- Supplier linking
- Department and location assignment
- Ward/Room/Bed assignment for clinical assets
- Depreciation tracking (Straight-Line method)
- Annual Maintenance Contract (AMC) tracking  
- Maintenance schedule and records
- Asset disposal with certificate upload
- Full audit log for all changes
- Optimistic concurrency control (version field)

**Asset Category Hierarchy**:
```
AssetCategory
  └── AssetSubCategory
        └── AssetItemType
              └── Asset
```

---

### 8.10 Reconciliation (`/reconciliation`)

Financial reconciliation between billing entries and cashier collections.

---

## 9. User Roles & Permissions

The system implements **Role-Based Access Control (RBAC)** with four roles:

| Role | Description | Key Access |
|------|-------------|-----------|
| **ADMIN** | Full system access | All modules including asset management |
| **DOCTOR** | Clinical access | Patients, OP, IP, Prescriptions, Billing, Daily Collection |
| **EMPLOYEE** | Staff access | Patients, OP visits, IP, Diagnostics, Cashier requests read |
| **CASHIER** | Financial access | Cashier dashboard, payment confirmation |

### Route Permissions

| Route | Allowed Roles |
|-------|--------------|
| `/billing` | DOCTOR, ADMIN |
| `/billing/bills` | DOCTOR, ADMIN |
| `/billing/op` | DOCTOR, ADMIN |
| `/billing/ip` | DOCTOR, ADMIN |
| `/billing/payments` | DOCTOR, ADMIN |
| `/op/daily-collection` | DOCTOR, ADMIN |
| `/cashier` | CASHIER, ADMIN |
| `/diagnostics` | EMPLOYEE, ADMIN |
| `/admin/assets` | ADMIN only |
| `/api/admin/assets` | ADMIN only |
| All other routes | All authenticated users |

### Session Management

Sessions are stored as **HTTP-only cookies** with:
- 30-day expiration
- Secure flag in production
- `sameSite: lax` for CSRF protection

The session stores: `{ id, username, role }` as a JSON cookie value.

> **Note**: In the current deployment, `getSession()` in `lib/session.ts` is bypassed to return a mock ADMIN session. This should be restored to full cookie-based auth for production deployments.

---

## 10. API Reference

### Base URL

- **Development**: `http://localhost:3000/api`
- **Production**: Set via `NEXT_PUBLIC_API_URL` environment variable

The root `layout.tsx` installs a **global fetch interceptor** that transparently rewrites all `/api/` calls to the configured base URL, enabling seamless switching between local and remote backends.

### Standard Response Format

**Success**:
```json
{
  "success": true,
  "data": { ... }
}
```

**Error**:
```json
{
  "success": false,
  "error": "Error message",
  "code": "ERROR_CODE"
}
```

### HTTP Status Codes

| Code | Meaning |
|------|--------|
| 200 | Success |
| 201 | Created |
| 400 | Bad Request / Validation Error |
| 401 | Unauthorized |
| 403 | Forbidden (insufficient role) |
| 404 | Not Found |
| 409 | Conflict (concurrency version mismatch) |
| 500 | Internal Server Error |

---

### Authentication Endpoints

#### `POST /api/auth/login`
```json
// Request
{ "username": "admin", "password": "secret" }

// Response
{
  "success": true,
  "user": { "id": "uuid", "username": "admin", "role": "ADMIN" }
}
```

#### `POST /api/auth/register`
Creates a new system user account.
```json
{
  "username": "string",
  "email": "string (optional)",
  "password": "string",
  "role": "ADMIN | DOCTOR | EMPLOYEE | CASHIER"
}
```

#### `GET /api/auth/me` — Get current session user
#### `POST /api/auth/logout` — Clear session cookie

---

### Patient Endpoints

#### `GET /api/patients`
```
Query: ?search=name&page=1&limit=20
Response: { success, data: Patient[], total: number }
```

#### `POST /api/patients` — Create patient
#### `GET /api/patients/:id` — Get patient by ID (includes relations)
#### `PUT /api/patients/:id` — Update patient
#### `DELETE /api/patients/:id` — Delete patient

---

### Employee Endpoints

#### `GET /api/employees`
```
Query: ?type=DOCTOR&status=ACTIVE&search=name
```

#### `POST /api/employees` — Create employee
#### `GET /api/employees/available-doctors`
```
Query: ?dayOfWeek=MONDAY
Response: Employee[] with DoctorAvailability[]
```

#### `POST /api/employees/:id/availability`
```json
[{ "dayOfWeek": "MONDAY", "startTime": "09:00", "endTime": "17:00", "maxTokens": 30, "isAvailable": true }]
```

#### `GET /api/employees/:id` — Employee details
#### `PUT /api/employees/:id` — Update employee
#### `DELETE /api/employees/:id` — Delete employee

---

### OP Visit Endpoints

#### `GET /api/op/visits`
```
Query: ?date=2026-04-07&doctorId=uuid&status=REGISTERED
```

#### `POST /api/op/visits`
```json
{
  "patientId": "uuid",
  "doctorId": "uuid",
  "visitDate": "2026-04-07T00:00:00.000Z",
  "visitType": "NEW",
  "chiefComplaint": "string",
  "billingItems": [
    { "description": "Consultation Fee", "amount": 500, "paymentMode": "CASH" }
  ]
}
```

#### `GET /api/op/visits/:id` — Visit details
#### `PATCH /api/op/visits/:id` — Update visit (vitals, diagnosis, status)
#### `DELETE /api/op/visits/:id` — Delete visit

#### `GET /api/op/visits/next-token`
```
Query: ?doctorId=uuid&date=2026-04-07
Response: { success: true, tokenNumber: 15 }
```

#### `POST /api/op/prescriptions` — Create prescription
#### `GET /api/op/prescriptions/:visitId` — Get prescriptions for visit

#### `GET /api/op/daily-collection`
```
Query: ?startDate=2026-04-01&endDate=2026-04-07
Response: Collection totals broken down by category and payment mode
```

---

### IP Admission Endpoints

#### `GET /api/ip/admissions` — List admissions
#### `POST /api/ip/admissions` — Create admission
#### `GET /api/ip/admissions/:id` — Admission details (with all sub-entities)
#### `PATCH /api/ip/admissions/:id` — Update admission
#### `POST /api/ip/admissions/:id/discharge` — Discharge patient

#### `GET /api/ip/dashboard` — Active admissions summary

---

### Ward / Bed Endpoints

#### `GET /api/wards` — List all wards (with rooms and beds)
#### `POST /api/wards` — Create ward
#### `PUT /api/wards/:id` — Update ward
#### `DELETE /api/wards/:id` — Delete ward
#### `POST /api/wards/:wardId/rooms` — Add room to ward
#### `POST /api/wards/:wardId/rooms/:roomId/beds` — Add bed to room

---

### Billing Endpoints

#### `GET /api/bills` — List bills
```
Query: ?billType=OP&paymentStatus=pending&startDate=...&endDate=...
```

#### `GET /api/bills/:id` — Bill details
#### `POST /api/billing` — Create bill
#### `POST /api/payments` — Record payment

---

### Dashboard Endpoints

#### `GET /api/dashboard/stats`
```json
{
  "success": true,
  "data": {
    "totalPatients": 1250,
    "totalEmployees": 45,
    "todayOPVisits": 32,
    "activeIPAdmissions": 18,
    "todayRevenue": 87500
  }
}
```

#### `GET /api/dashboard/analytics` — Extended analytics data

---

### Admin — Asset Endpoints

#### `GET /api/admin/assets` — List assets (with filters)
#### `POST /api/admin/assets` — Create asset
#### `GET /api/admin/assets/:id` — Asset details
#### `PUT /api/admin/assets/:id` — Update asset (with version concurrency check)
#### `DELETE /api/admin/assets/:id` — Delete asset

#### `GET /api/admin/asset-categories` — List categories
#### `POST /api/admin/asset-categories` — Create category
#### `GET /api/admin/suppliers` — List suppliers
#### `POST /api/admin/suppliers` — Create supplier

---

### Diagnostics Endpoints

#### `GET /api/diagnostics` — List diagnostic orders
#### `POST /api/diagnostics` — Create diagnostic order
#### `PATCH /api/diagnostics/:id` — Update order status/results
#### `GET /api/admin/diagnostics` — Diagnostic test catalog (admin)
#### `POST /api/admin/diagnostics` — Add test to catalog

---

### Cashier Endpoints

#### `GET /api/cashier` — List payment requests
```
Query: ?status=PENDING&requestType=OP_VISIT
```

#### `PATCH /api/cashier/:id` — Confirm / update payment request

---

## 11. Frontend Components

### Shared / Global Components

| Component | File | Description |
|-----------|------|-------------|
| `StandardHeader` | `components/StandardHeader.tsx` | Consistent page header with title, back button, and logout |
| `ConfirmDialog` | `components/ConfirmDialog.tsx` | Reusable modal confirmation dialog |
| `LogoutButton` | `components/LogoutButton.tsx` | Session clear and redirect to login |
| `AccessDenied` | `components/AccessDenied.tsx` | 403 forbidden page display |
| `GlobalEscHandler` | `components/GlobalEscHandler.tsx` | Global Escape key handler for modals |
| `ElectronMenuHandler` | `components/ElectronMenuHandler.tsx` | Bridges Electron native menu to React routing |
| `ElectronFocusFix` | `components/ElectronFocusFix.tsx` | Fixes input focus issues in Electron windows |

### `StandardHeader` Props

```tsx
<StandardHeader
  title="Ward Management"
  subtitle="Manage hospital wards, rooms, and beds"
  badges={[{ label: 'Total Beds', value: 120 }]}
/>
```

### IP Admission Sub-Tab Components

Each sub-tab in the admission detail page is a self-contained component that:
1. Checks `hmsStore` for cached data (instant render)
2. Fetches from API if cache is stale
3. Performs optimistic UI updates on mutations

| Component | Cache Key Pattern |
|-----------|------------------|
| `MedicationsTab` | `ip-medications-{admissionId}` |
| `DiagnosticsTab` | `ip-diagnostics-{admissionId}` |
| `ProceduresTab` | `ip-procedures-{admissionId}` |
| `ItemsTab` | `ip-items-{admissionId}` |
| `NotesTab` | `ip-notes-{admissionId}` |
| `OverviewTab` | Reads observation data |

---

## 12. Services & Caching Layer

### Global In-Memory Store (`hmsStore`)

Located at `lib/services/store.service.ts`, `hmsStore` is a **singleton** service that provides an application-wide in-memory cache to eliminate loading spinners and network round-trips when switching between modules.

```typescript
import { hmsStore } from '@/lib/services/store.service';

// Set data with custom TTL (5 minutes default)
hmsStore.set('patients', patientList, 300000);

// Get data (returns null if not cached)
const patients = hmsStore.get<Patient[]>('patients');

// Check if data is stale
if (hmsStore.isStale('patients')) {
  // Trigger silent background refresh
}

// Optimistically update a single item in a list
hmsStore.updateInList('patients', updatedPatient);

// Clear specific key or entire cache
hmsStore.clear('patients');
hmsStore.clear(); // clear all
```

### Cache Strategy

```
Component Mount
      │
      ▼
Cache Hit? ──Yes──→ Render Instantly (0ms)
      │                    │
     No                    │ (background)
      │                    ▼
      ▼              isStale()? → fetch API → hmsStore.set() → silent re-render
Fetch API
      │
      ▼
hmsStore.set() → Render
```

### Default Cache TTLs

| Data Type | TTL | Rationale |
|-----------|-----|-----------|
| Patients | 5 min | Changes infrequently |
| OP Visits | 5 min | |
| Admissions | 5 min | |
| Dashboard Stats | 5 min | |
| Wards | 5 min | Almost never changes |
| IP sub-tabs | 5 min | Per-admission keys |

### Service Files

| Service | Purpose |
|---------|---------|
| `auth.service.ts` | Login, session validation, password hashing |
| `patient.service.ts` | Patient CRUD with cache invalidation |
| `op-visit.service.ts` | OP visit management |
| `billing.service.ts` | Bill creation and payment tracking |
| `dashboard.service.ts` | Stats aggregation |
| `daily-collection.service.ts` | Fee collection data |
| `dashboard-cache.service.ts` | Dashboard-specific cache helpers |
| `diagnostics-cache.service.ts` | Diagnostics-specific cache helpers |
| `ward-cache.service.ts` | Ward cache helpers |
| `api-client.ts` | Axios instance with base URL and interceptors |

---

## 13. User Guide

### Logging In

1. Launch the **Hospital Management System** application
2. Enter your `username` and `password`
3. Click **Login**

> First use: Navigate to `/register-user` to create an initial admin account.

---

### Dashboard

The dashboard opens after login and shows:

- KPI tiles: Patients, Employees, Today's OP Visits, Active Admissions, Today's Revenue
- Charts: Visit trends, revenue breakdown
- Navigation sidebar to all modules

---

### Registering a Patient

1. Click **Patients → New Patient** (or `Ctrl+Shift+P`)
2. Fill required fields: First/Last Name, Gender, Phone
3. Optionally add: DOB, Blood Group, Address, Emergency Contact
4. Add Medical History, Allergies, Current Medications in respective tabs
5. Click **Register Patient**

**Patient ID** is auto-generated (P-00001 format).

---

### Registering an OP Visit

1. Navigate to **OP → Register Visit** (or `Ctrl+Shift+O`)
2. Search for the patient or click **Quick Register** for a new patient
3. Select the doctor from available doctors list
4. Choose visit type (New / Follow-up / Review) and enter chief complaint
5. Add billing items with amounts and payment modes
6. Click **Register Visit** — token is assigned automatically
7. System redirects to **OP Visits** list

---

### Recording Vitals & Prescriptions

1. Open an OP visit from **OP → All Visits**
2. Click **Edit Visit** to add/update vitals (BP, temperature, pulse, saturation)
3. Click **Add Prescription** to create a digital or handwritten prescription
4. Fill in medicines, dosages, routes, and general instructions
5. Save prescription

---

### Admitting a Patient (IP)

1. Go to **IP → Dashboard** → **New Admission** (or `Ctrl+Shift+A`)
2. Search and select the patient
3. Select the attending doctor, ward, room, and bed
4. Enter admission type, diagnosis, and chief complaint
5. Set expected discharge date (optional)
6. Click **Admit Patient**

---

### Managing an Inpatient

From **IP → Dashboard**, click any active admission to open the detail page. Use sub-tabs to:

- **Overview**: View admission info, add daily observations (temperature, BP, pulse, SpO2)
- **Medications**: Add/track IP medication orders
- **Diagnostics**: Order diagnostic tests, view/upload results
- **Procedures**: Log surgical and medical procedures
- **Items**: Record items issued to patient
- **Notes**: Add nursing notes with vital signs and assessment

---

### Discharging a Patient

1. From the admission detail page, click **Discharge**
2. Fill in the Discharge Summary form:
   - Final diagnosis, treatment summary, hospital course
   - Follow-up instructions, discharge condition (Stable/Improved/etc.)
   - Prescribed medications on discharge
3. The system generates a final IP bill
4. Confirm discharge — bed is released back to available

---

### Creating a Bill & Recording Payment

**OP Bills**: Auto-generated during visit registration with billing items.

**IP Bills**: Auto-generated at discharge.

**To record payment**:
1. Go to **Billing** and open the bill
2. Click **Record Payment**
3. Select payment mode (Cash, UPI, Card, Net Banking, Cheque, Insurance)
4. Enter amount and optional transaction reference
5. Click **Confirm Payment**

---

### Cashier Dashboard

The cashier views and confirms payment requests:

1. Navigate to **Cashier Dashboard**
2. View pending requests (color-coded by type)
3. Click a request to confirm with payment details
4. Confirmed requests move to payment history

---

### Daily Fee Collection Report

1. Navigate to **OP → Daily Collection**
2. Select date or date range
3. View breakdown:
   - **Medicine Fees**: Cash vs Digital (UPI/Card)
   - **Others**: Consultation, procedure, other fees
4. Click **Export to Excel** to download

---

### Managing Assets (Admin)

1. Go to **Admin → Assets**
2. Click **New Asset** to register an asset
3. Select Category → Subcategory → Item Type hierarchy
4. Fill: name, serial number, purchase date, cost, warranty, location
5. Assign to department, ward, room, or employee
6. Manage AMC details if applicable
7. Schedule maintenance from the asset detail page
8. View full audit log of all changes

---

## 14. Build & Deployment

### Development

```bash
npm run dev              # Start Next.js + Electron (concurrent)
npm run dev:next         # Next.js only (http://localhost:3000)
npm run dev:electron     # Electron only (waits for Next.js to start)
```

### Production Build

```bash
# Build Next.js + Electron, then package installer
npm run dist:win

# Output: release4/
#   Hospital Management System Setup x.x.x.exe  (NSIS installer)
#   Hospital Management System x.x.x.zip         (Portable ZIP)
#   Hospital Management System x.x.x.exe         (Portable EXE)
```

### Electron Builder Configuration (`package.json`)

| Setting | Value |
|---------|-------|
| `appId` | `com.hospital.management` |
| `productName` | Hospital Management System |
| `output` | `release4/` |
| `target` (win) | nsis, zip, portable |
| `icon` | `public/icon.png` |
| `asar` | false (for Prisma compatibility) |
| `oneClick` | false (user can choose install directory) |

### Installing on a Client Machine

1. Run the `.exe` NSIS installer
2. Follow the installation wizard
3. On first launch, the **Database Setup Wizard** will appear
4. Enter MySQL connection details
5. The app runs migrations automatically
6. Create initial admin user at `/register-user`

### Database Maintenance

```bash
# View data in browser GUI
npx prisma studio

# Create a new migration after schema change
npx prisma migrate dev --name describe_the_change

# Apply migrations in production
npx prisma migrate deploy

# Reset database (WARNING: DELETES ALL DATA)
npx prisma migrate reset

# Check migration status
npx prisma migrate status
```

---

## 15. Development Guide

### Adding a New Feature

Follow this step-by-step process:

#### Step 1: Database Change
```bash
# Edit prisma/schema.prisma
# Add new model or fields
npx prisma migrate dev --name add_feature_name
# Prisma Client is auto-regenerated
```

#### Step 2: API Route
```typescript
// app/api/feature/route.ts
import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getSession } from '@/lib/session';
import { canAccessRoute } from '@/lib/permissions';

export async function GET(request: NextRequest) {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }
  
  const data = await prisma.myModel.findMany();
  return NextResponse.json({ success: true, data });
}
```

#### Step 3: Service Layer (optional)
```typescript
// lib/services/myFeature.service.ts
import { hmsStore } from './store.service';

export async function getMyData() {
  const cached = hmsStore.get('myFeature');
  if (cached && !hmsStore.isStale('myFeature')) return cached;
  
  const data = await fetch('/api/feature').then(r => r.json());
  hmsStore.set('myFeature', data.data);
  return data.data;
}
```

#### Step 4: Page Component
```tsx
// app/feature/page.tsx
'use client';
import { useState, useEffect } from 'react';
import StandardHeader from '@/app/components/StandardHeader';

export default function FeaturePage() {
  const [data, setData] = useState([]);
  
  useEffect(() => {
    fetch('/api/feature')
      .then(r => r.json())
      .then(d => setData(d.data));
  }, []);
  
  return (
    <div>
      <StandardHeader title="Feature" subtitle="Description" />
      {/* Page content */}
    </div>
  );
}
```

#### Step 5: Navigation
Add the new route to the sidebar/navigation in `app/dashboard/page.tsx` or the appropriate layout.

---

### Code Conventions

**File Naming**:
- Pages: `page.tsx`, `layout.tsx` (Next.js conventions)
- Components: `PascalCase.tsx` (e.g., `PatientCard.tsx`)
- API Routes: `route.ts`
- Services: `kebab-case.service.ts`
- Utilities: `camelCase.ts`

**TypeScript Patterns**:
```typescript
// Use interfaces for data models
interface Patient {
  id: string;
  firstName: string;
  lastName: string;
}

// Use Prisma enums directly
import { BloodGroup, PaymentMode } from 'prisma-client-custom';

// Type-safe API responses
type ApiResponse<T> = {
  success: boolean;
  data?: T;
  error?: string;
};
```

**Optimistic UI Pattern**:
```typescript
// 1. Optimistically update UI
setItems(prev => [...prev, newItem]);
hmsStore.set(cacheKey, [...currentCached, newItem]);

// 2. Persist to API
const response = await fetch('/api/...', { method: 'POST', body: ... });

// 3. Rollback on failure
if (!response.ok) {
  setItems(previousItems);
  hmsStore.clear(cacheKey);
  toast.error('Operation failed');
}
```

---

## 16. Security

### Authentication
- Passwords hashed with **bcryptjs** (salt rounds: 10)
- Sessions stored as **HTTP-only cookies** (30-day TTL)
- Session contains only `{ id, username, role }` — no sensitive data

### Authorization (RBAC)
- Every sensitive API route checks session role via `canAccessRoute()`
- Client-side route guards redirect unauthorized users to Access Denied page

### Concurrency Control
- `Asset` model uses an integer `version` field for **optimistic locking**
- Updates check version match before committing, return HTTP 409 on conflict

### Input Validation
- All form inputs validated with **Zod schemas** before submission
- API routes validate request bodies before database operations

### Environment Security
- `.env` file is in `.gitignore` — never committed to source control
- Production uses `secure: true` cookie flag

---

## 17. Keyboard Shortcuts

These shortcuts are registered in the Electron native menu:

| Shortcut | Action |
|----------|--------|
| `Ctrl+Shift+P` | New Patient Registration |
| `Ctrl+Shift+E` | New Employee Registration |
| `Ctrl+Shift+O` | OP Visit Registration |
| `Ctrl+Shift+A` | IP Admissions Dashboard |
| `Ctrl+H` | Home / Dashboard |
| `Ctrl+Shift+B` | Billing |
| `Escape` | Close modal / dialog |

---

## 18. Troubleshooting

### Database Connection Failed

**Symptoms**: App shows blank screen or DB error on startup

**Fix**:
1. Verify MySQL service is running (`services.msc` → MySQL)
2. Check `DATABASE_URL` in `.env`
3. Test connection: `mysql -u username -p -h host database`
4. Ensure firewall allows port 3306

---

### Prisma Client Not Generated

**Symptom**: Error: `Cannot find module 'prisma-client-custom'`

**Fix**:
```bash
npx prisma generate
```

---

### Port 3000 Already in Use

**Fix**:
```powershell
netstat -ano | findstr :3000
taskkill /PID <PID> /F
```

---

### Build Fails (Electron Packaging)

**Fix**:
```bash
# Kill any running processes
taskkill /F /IM node.exe
taskkill /F /IM electron.exe

# Clean and rebuild
rmdir /s /q node_modules dist-electron release4 .next
npm install
npm run dist:win
```

---

### Electron Window is Blank

**Causes**: Next.js server not started, or port mismatch

**Fix**:
1. Run `npm run dev:next` first and confirm it starts
2. Then run `npm run dev:electron` separately

---

### Migration Error

**Symptom**: `P3014` drift detected or migration failed

**Fix**:
```bash
# For development - reset and re-apply
npx prisma migrate reset

# For production - only apply pending migrations
npx prisma migrate deploy
```

---

### Session Bypass Active

The current codebase has `getSession()` hardcoded to return `ADMIN` in `lib/session.ts`. This means all API routes act as if the user is an admin.

**To enable real authentication**, restore the cookie-based session:
```typescript
export async function getSession(): Promise<SessionUser | null> {
  const cookieStore = cookies();
  const sessionCookie = cookieStore.get('session');
  if (!sessionCookie) return null;
  
  try {
    return JSON.parse(sessionCookie.value) as SessionUser;
  } catch {
    return null;
  }
}
```

---

## 19. Changelog

### v1.0.0 — January 2026 (Initial Production Release)

**Patient Management**
- Full patient registration with demographics, medical history, allergies, medications
- Auto-generated Patient IDs (P-00001 format)
- Search and filter capabilities

**Employee Management**
- Staff registration for 11 employee types
- Doctor availability scheduling (day, time, max tokens)
- Auto-generated Employee Codes

**OP (Outpatient) Management**
- Visit registration with automatic token assignment
- Doctor availability filtering
- Vitals recording (BP, temperature, pulse, SpO2)
- Digital and handwritten prescription support
- Visit status tracking (Registered → In Progress → Completed)
- Daily fee collection page with Excel export

**IP (Inpatient) Management**
- Patient admission with ward/room/bed selection
- Daily observations
- Nursing notes with SOAP structure
- Discharge summary generation
- Sub-tabs: Medications, Diagnostics, Procedures, Items, Notes

**Billing System**
- OP and IP bill generation
- GST calculation (CGST 9% + SGST 9%)
- Multiple payment modes (Cash, UPI, Card, Net Banking, Cheque, Insurance)
- Advance payment support
- PDF bill generation

**Dashboard & Analytics**
- Real-time KPI dashboard
- Revenue charts (Chart.js)
- Daily fee collection with date range
- Excel export

**Asset Management**
- Asset lifecycle tracking (register → assign → maintain → dispose)
- AMC tracking (vendor, cost, expiry dates)
- Maintenance scheduling and records
- Full audit logs
- Supplier management
- Optimistic concurrency control

**Cashier Dashboard**
- Centralized payment request management
- Multi-type requests (OP, IP, Asset, Maintenance)
- Financial reconciliation

**Diagnostics**
- Diagnostic order creation from OP visits and IP admissions
- Result upload with image attachments
- Diagnostic test catalog management

**Technical Infrastructure**
- Next.js 14 App Router with TypeScript throughout
- Global in-memory cache (`hmsStore`) with 5-minute TTL and optimistic UI
- Electron 31 desktop wrapper with setup wizard
- Prisma ORM with automated migrations
- Role-based access control (ADMIN, DOCTOR, EMPLOYEE, CASHIER)
- Zod form validation
- Toast notifications (Sonner)
- Standardized page headers (`StandardHeader` component)

---

### Recent Updates (February–April 2026)

- **Zero-Latency Architecture**: Implemented global `hmsStore` in-memory cache across all IP sub-tabs, eliminating load spinners on tab switches
- **Optimistic UI**: All CRUD operations now update UI instantly with automatic rollback on failure
- **Standardized Headers**: Unified `StandardHeader` component deployed across all pages for consistent branding
- **Image Upload**: Employee photos and handwritten prescriptions stored as base64 strings in the database
- **Maintenance → Cashier Integration**: Asset maintenance expense records automatically generate cashier payment requests
- **Ward Management Improvements**: Enhanced ward page with real-time bed availability tracking

---

*For support, contact **Celeris Tech Solutions**.*
