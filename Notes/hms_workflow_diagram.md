# Hospital Management System - Workflow Diagrams

## System Architecture

```mermaid
graph TB
    subgraph Client["Electron + React Frontend"]
        A1[Authentication]
        A2[Patient Module]
        A3[OP/IP Module]
        A4[Billing]
        A5[Reports]
    end
    
    subgraph Backend["Node.js APIs"]
        B1[Auth API]
        B2[Patient API]
        B3[OP/IP API]
        B4[Billing API]
        B5[SMS Service]
    end
    
    subgraph Database["MySQL"]
        C1[(Users)]
        C2[(Patients)]
        C3[(Records)]
        C4[(Billing)]
    end
    
    Client --> Backend
    Backend --> Database
    B5 --> D[SMS Gateway]
```

## User Role Access

```mermaid
graph LR
    A[Login] --> B{Role}
    B -->|Admin| C[Full Access]
    B -->|Doctor| D[Patient Records + OP/IP]
    B -->|Nurse| E[IP Observations + Vitals]
    B -->|Receptionist| F[Registration + Tokens]
    B -->|Pharmacist| G[Inventory + Dispensing]
    B -->|Lab Tech| H[Lab Tests + Results]
```

## Patient Registration

```mermaid
flowchart TD
    A[Start] --> B[Basic Details]
    B --> C[Medical History]
    C --> D[Allergies + Medicines]
    D --> E[Physical Measurements]
    E --> F[Emergency Contact]
    F --> G[Insurance + Photo]
    G --> H[Generate Patient ID]
    H --> I[Save & Print Card]
```

## OP Token System

```mermaid
flowchart TD
    A[Patient Arrives] --> B{Registered?}
    B -->|No| C[Register]
    B -->|Yes| D[Select Doctor]
    C --> D
    D --> E[Generate Token]
    E --> F[Print + SMS]
    F --> G[Add to Queue FIFO/Priority]
    G --> H[Doctor Calls]
    H --> I[Consultation]
    I --> J[Generate Bill]
```

## IP Admission

```mermaid
flowchart TD
    A[Admission] --> B[Assign Room]
    B --> C[Initial Assessment]
    C --> D[Daily Observations]
    D --> E[Medicine + Treatment]
    E --> F{Status}
    F -->|Continue| D
    F -->|Discharge| G[Summary + Bill]
```

## Billing Flow

```mermaid
flowchart TD
    A[Billing] --> B{Type}
    B -->|OP| C[Consultation + Medicine + Lab]
    B -->|IP| D[Room + Medicine + Procedures]
    C --> E[Calculate Total]
    D --> E
    E --> F[Apply Discount + GST]
    F --> G{Payment Mode}
    G --> H[Cash/Card/UPI/Insurance]
    H --> I[Generate Invoice]
```

## Database Schema

```mermaid
erDiagram
    USERS ||--o{ EMPLOYEES : has
    PATIENTS ||--o{ OP_RECORDS : has
    PATIENTS ||--o{ IP_RECORDS : has
    PATIENTS ||--o{ MEDICAL_HISTORY : has
    IP_RECORDS ||--o{ IP_OBSERVATIONS : has
    IP_RECORDS }o--|| ROOMS : assigned
    PATIENTS ||--o{ LAB_TESTS : undergoes
    LAB_TESTS ||--o{ LAB_RESULTS : produces
    OP_RECORDS ||--o{ OP_BILLING : generates
    IP_RECORDS ||--o{ IP_BILLING : generates
```

## LAN Network Architecture

```mermaid
graph TB
    A[Central Server<br/>Node.js + MySQL]
    B1[Reception] --> A
    B2[OP Dept] --> A
    B3[IP Ward] --> A
    B4[Lab] --> A
    B5[Pharmacy] --> A
    B6[Admin] --> A
    A --> C[SMS Gateway]
    A --> D[Backup Storage]
```

## Technology Stack

| Layer | Technology |
|-------|-----------|
| Frontend | Electron.js + React + Material-UI |
| Backend | Node.js + Express + JWT |
| Database | MySQL + Sequelize ORM |
| Services | SMS API + node-cron |
| Deployment | PM2 + LAN Server |
