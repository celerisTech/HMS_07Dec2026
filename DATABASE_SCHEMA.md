# Database Schema

## Overview

The Hospital Management System uses **MySQL 8.0+** as the database with **Prisma ORM** for type-safe database access and migrations.

**Schema Location**: `/prisma/schema.prisma`

## Entity Relationship Diagram

```mermaid
erDiagram
    User {
        string id PK
        string username UK
        string email UK
        string password
        enum role
        boolean isActive
    }
    
    Patient {
        string id PK
        string patientId UK
        string firstName
        string lastName
        datetime dateOfBirth
        string gender
        enum bloodGroup
        string phone
    }
    
    Employee {
        string id PK
        string employeeCode UK
        string firstName
        string lastName
        enum employeeType
        string specialization
        enum employmentStatus
    }
    
    DoctorAvailability {
        string id PK
        string doctorId FK
        enum dayOfWeek
        string startTime
        string endTime
        int maxTokens
    }
    
    OPVisit {
        string id PK
        string patientId FK
        string doctorId FK
        datetime visitDate
        int tokenNumber
        enum status
    }
    
    Admission {
        string id PK
        string patientId FK
        string doctorId FK
        datetime admissionDate
        datetime dischargeDate
        string roomNumber
        string bedNumber
    }
    
    Bill {
        string id PK
        string billNumber UK
        enum billType
        string patientId FK
        decimal totalAmount
        decimal netAmount
        enum paymentStatus
    }
    
    Payment {
        string id PK
        string paymentId UK
        string billId FK
        enum paymentMode
        decimal amount
        datetime paymentDate
    }
    
    OPBillingItem {
        string id PK
        string opVisitId FK
        string description
        decimal amount
        enum paymentMode
    }
    
    OPPrescription {
        string id PK
        string opVisitId FK
        string prescribedBy
        string generalInstructions
    }
    
    Ward {
        string id PK
        string wardName
        string wardType
        decimal dailyRoomCharge
    }
    
    Room {
        string id PK
        string wardId FK
        string roomNumber
        string roomType
        string status
    }
    
    Bed {
        string id PK
        string roomId FK
        string bedNumber
        string status
    }
    
    Patient ||--o{ OPVisit : "has visits"
    Patient ||--o{ Admission : "has admissions"
    Patient ||--o{ Bill : "receives bills"
    Employee ||--o{ DoctorAvailability : "has schedule"
    Employee ||--o{ OPVisit : "attends  "
    Employee ||--o{ Admission : "treats"
    OPVisit ||--o{ OPBillingItem : "has items"
    OPVisit ||--o{ OPPrescription : "has prescriptions"
    Bill ||--o{ Payment : "has payments"
    Ward ||--o{ Room : "contains"
    Room ||--o{ Bed : "contains"
```

## Core Tables

### User
System users with role-based access control.

**Key Fields**:
- `id` - UUID primary key
- `username` - Unique username
- `role` - ADMIN, DOCTOR, EMPLOYEE
- `isActive` - Account status

### Patient
Patient demographics and basic information.

**Key Fields**:
- `id` - UUID primary key
- `patientId` - Unique patient identifier (e.g., P-00001)
- `firstName`, `lastName` - Patient name
- `gender` - Male, Female, Other
- `bloodGroup` - Blood type enum
- `phone`, `email` - Contact information

**Related Tables**: PatientMedicalHistory, PatientAllergy, PatientRegularMedication

### Employee
Hospital staff including doctors, nurses, and administrative personnel.

**Key Fields**:
- `id` - UUID primary key
- `employeeCode` - Unique employee identifier
- `employeeType` - DOCTOR, NURSE, RECEPTIONIST, LAB_TECHNICIAN, etc.
- `specialization` - For doctors
- `employmentStatus` - ACTIVE, INACTIVE, ON_LEAVE, TERMINATED

### DoctorAvailability
Doctor scheduling and availability management.

**Key Fields**:
- `doctorId` - Foreign key to Employee
- `dayOfWeek` - MONDAY through SUNDAY
- `startTime`, `endTime` - Working hours
- `maxTokens` - Maximum patients per day (default: 30)

### OPVisit
Outpatient visit records.

**Key Fields**:
- `patientId`, `doctorId` - Foreign keys
- `visitDate` - Date of visit
- `tokenNumber` - Queue number
- `status` - REGISTERED, IN_PROGRESS, COMPLETED, CANCELLED
- `visitType` - NEW, FOLLOW_UP, REVIEW

### Admission
Inpatient admission records.

**Key Fields**:
- `patientId`, `doctorId` - Foreign keys
- `admissionDate`, `dischargeDate` - Dates
- `roomNumber`, `bedNumber` - Location
- `status` - admitted, discharged
- `diagnosis`, `chiefComplaint` - Medical information

### Bill
Billing information for OP and IP services.

**Key Fields**:
- `billNumber` - Unique bill identifier
- `billType` - OP or IP
- `subtotal`, `gstAmount`, `totalAmount`, `netAmount` - Financial fields
- `paymentStatus` - pending, paid, partial
- `cgstPercent`, `sgstPercent` - GST rates (default 9% each)

### Payment
Payment transaction records.

**Key Fields**:
- `billId` - Foreign key to Bill
- `paymentMode` - CASH, UPI, CARD, NET_BANKING, CHEQUE
- `amount` - Payment amount
- `transactionReference` - Reference number

### OPBillingItem
Individual billing items for OP visits (supports split payment modes).

**Key Fields**:
- `opVisitId` - Foreign key to OPVisit
- `description` - "Consultation Fee", "Medicine Fees", etc.
- `amount` - Item amount
- `paymentMode` - CASH, UPI, CARD

### OPPrescription
Medical prescriptions for OP visits.

**Key Fields**:
- `opVisitId` - Foreign key
- `generalInstructions` - Overall instructions
- `imageUrl` - Path to handwritten prescription image

**Related Table**: OPPrescriptionItem (individual medications)

### Ward, Room, Bed
Facility management for inpatient care.

**Hierarchy**: Ward → Room → Bed

## Enumerations

### UserRole
- ADMIN
- DOCTOR  
- EMPLOYEE

### EmployeeType
- DOCTOR
- NURSE
- ATTENDANT
- LAB_TECHNICIAN
- PHARMACIST
- CONSULTANT
- PHYSIOTHERAPIST
- RECEPTIONIST
- BILLING_CLERK
- ACCOUNTANT

### BloodGroup
- A_POSITIVE, A_NEGATIVE
- B_POSITIVE, B_NEGATIVE
- AB_POSITIVE, AB_NEGATIVE
- O_POSITIVE, O_NEGATIVE

### PaymentMode
- CASH
- CARD
- UPI
- NET_BANKING
- CHEQUE
- INSURANCE

### OPVisitStatus
- REGISTERED
- IN_PROGRESS
- COMPLETED
- CANCELLED
- NO_SHOW

### BillType
- OP
- IP

### DayOfWeek
- MONDAY through SUNDAY

### EmploymentStatus
- ACTIVE
- INACTIVE
- ON_LEAVE
- TERMINATED

## Key Relationships

- **Patient → OPVisit**: One-to-Many (patient has multiple visits)
- **Patient → Admission**: One-to-Many (patient can be admitted multiple times)
- **Employee → DoctorAvailability**: One-to-Many (doctor has schedule for each day)
- **OPVisit → OPBillingItem**: One-to-Many (visit can have multiple billing items)
- **Bill → Payment**: One-to-Many (bill can have multiple payment transactions)
- **Ward → Room → Bed**: Hierarchical relationship

## Indexes

Key indexes for performance:
- `patientId` on related tables
- `doctorId` on appointments and visits
- `visitDate` on OPVisit
- `billType`, `paymentStatus` on Bill
- `paymentDate`, `paymentMode` on Payment

## Database Migrations

Prisma manages database migrations automatically.

**Generate Migration**:
```bash
npx prisma migrate dev --name migration_name
```

**Apply Migrations (Production)**:
```bash
npx prisma migrate deploy
```

**Generate Prisma Client**:
```bash
npx prisma generate
```

---

For API usage, see [API_DOCUMENTATION.md](./API_DOCUMENTATION.md)  
For system architecture, see [ARCHITECTURE.md](./ARCHITECTURE.md)
