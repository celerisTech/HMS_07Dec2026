# Hospital Management System

A comprehensive hospital management desktop application built with modern web technologies, designed to streamline hospital operations including patient management, outpatient (OP) and inpatient (IP) care, employee management, and billing.

## Overview

The Hospital Management System is a standalone desktop application that provides an integrated solution for managing all aspects of hospital operations. The system handles patient records, appointments, medical history, billing, employee management, and generates comprehensive reports.

## Key Features

- **Patient Management** - Complete patient registration, demographics, medical history, allergies, and medications
- **Employee Management** - Staff records, doctor availability scheduling, and role-based management
- **OP (Outpatient) Management** - Visit registration, token system, doctor assignment, and prescriptions
- **IP (Inpatient) Management** - Admissions, ward/bed management, daily observations, and discharge summaries
- **Billing System** - Comprehensive billing with multiple payment modes (Cash, UPI, Card), GST calculation
- **Dashboard & Analytics** - Real-time statistics, daily fee collection reports, Excel export functionality
- **Prescription Management** - Handwritten prescription upload and digital prescription creation
- **Search & Filter** - Advanced search capabilities across patients, employees, and records

## Technology Stack

- **Frontend**: Next.js 14, React 18, TypeScript, Tailwind CSS
- **Desktop**: Electron 31 (Standalone desktop application)
- **Backend API**: Express.js with TypeScript
- **Database**: MySQL with Prisma ORM
- **Form Validation**: React Hook Form with Zod
- **PDF Generation**: jsPDF, html2canvas
- **Charts**: Chart.js
- **Excel Export**: XLSX

## Quick Start

### Development

```bash
# Install dependencies
npm install

# Run database migrations
npx prisma migrate dev

# Start development server
npm run dev
```

### Production Build

```bash
# Build desktop application
npm run dist:win
```

The installer will be created in the `release` directory.

## Project Structure

```
Hospital_Management_System/
├── app/                    # Next.js frontend application
│   ├── api/               # API routes
│   ├── components/        # React components
│   ├── patients/          # Patient management pages
│   ├── employees/         # Employee management pages
│   ├── op/               # Outpatient pages
│   ├── ip/               # Inpatient pages
│   └── billing/          # Billing pages
├── backend-temp/
│   └── debug-backend/    # Express backend API server
│       ├── src/
│       │   ├── controllers/  # Request handlers
│       │   ├── services/     # Business logic
│       │   ├── routes/       # API routes
│       │   └── middleware/   # Express middleware
├── electron/              # Electron main process
├── prisma/               # Database schema and migrations
├── lib/                  # Shared utilities and services
└── public/               # Static assets
```

## Documentation

- **[ARCHITECTURE.md](./ARCHITECTURE.md)** - System architecture and design
- **[API_DOCUMENTATION.md](./API_DOCUMENTATION.md)** - REST API reference
- **[DATABASE_SCHEMA.md](./DATABASE_SCHEMA.md)** - Database schema overview
- **[INSTALLATION.md](./INSTALLATION.md)** - Setup and deployment guide
- **[USER_GUIDE.md](./USER_GUIDE.md)** - User guide for hospital staff
- **[TECHNICAL_REFERENCE.md](./TECHNICAL_REFERENCE.md)** - Developer reference
- **[CHANGELOG.md](./CHANGELOG.md)** - Version history

## System Requirements

- **Development**: Node.js >=18.0.0, npm >=9.0.0, MySQL 8.0+
- **Production**: Windows 10/11 (for desktop application)

## Environment Configuration

Create a `.env` file in the project root:

```env
DATABASE_URL="mysql://user:password@localhost:3306/hospital_db"
NEXT_PUBLIC_API_URL="http://localhost:3000/api"
```

For backend API deployment, configure `.env` in `backend-temp/debug-backend/`.

## License

MIT License - Copyright (c) 2026 Celeris

## Author

**Celeris Tech Solutions**

---

For detailed documentation, please refer to the documentation files listed above.
