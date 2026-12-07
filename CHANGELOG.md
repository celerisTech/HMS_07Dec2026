# Changelog

All notable changes to the Hospital Management System.

## [1.0.0] - 2026-01-10

### Initial Release

Complete hospital management desktop application with comprehensive features for patient care, employee management, and billing.

### Added

#### Patient Management
- Patient registration with demographics and medical history
- Patient search and filtering capabilities
- Medical history tracking (allergies, medications, chronic conditions)
- Patient profile management

#### Employee Management
- Employee registration for multiple staff types (Doctor, Nurse, Receptionist, etc.)
- Doctor availability scheduling system
- Employee search and filtering
- Employee profile updates

#### OP (Outpatient) Management
- OP visit registration with token system
- Doctor assignment based on availability
- Automatic token number generation
- Visit status tracking (Registered, In Progress, Completed)
- Vitals recording (BP, temperature, pulse, saturation)
- Digital and handwritten prescription support
- Visit history and search

#### IP (Inpatient) Management
- Patient admission system
- Ward, room, and bed management
- Daily observations tracking
- Nursing notes
- Discharge summary generation

#### Billing System
- Comprehensive billing for OP and IP services
- Multiple payment modes (Cash, UPI, Card, Net Banking, Cheque)
- Split payment tracking per billing item
- GST calculation (CGST + SGST at 9% each)
- Payment history and transaction records
- Bill status tracking (Pending, Paid, Partial)

#### Dashboard & Reports
- Real-time dashboard statistics
- Daily fee collection reports with date range selection
- Breakdown by payment categories (Medicine Fees, Others)
- Breakdown by payment mode (Cash vs Digital)
- Excel export functionality for reports
- Analytics and charts (Chart.js integration)

#### Desktop Application
- Standalone Windows desktop application (Electron)
- Embedded Next.js server
- Native menu bar with keyboard shortcuts
- File system access for Excel exports
- Local or remote database connectivity

#### Technical Features
- TypeScript throughout for type safety
- Prisma ORM for database management
- Form validation with React Hook Form + Zod
- Responsive UI with Tailwind CSS
- PDF generation for bills and prescriptions
- Image upload for handwritten prescriptions
- Rate limiting and security middleware

### Recent Updates (December 2025 - January 2026)

#### December 2025
- **Fee Collection Enhancement**: Split daily fee collection into Medicine Fees and Others categories
- **Payment Mode Tracking**: Separate Cash and Digital (UPI/Card) amounts per category
- **Excel Export Fix**: Resolved export functionality for daily fee collection
- **Growth Chart**: Added WHO standard growth chart visualization for pediatric patients
- **OP Visit Redirect**: Auto-redirect to OP Visits page after successful registration

#### January 2026
- **Doctor Availability Fix**: Resolved issue where edited doctor availability wasn't displaying in OP registration
- **Available Doctors API**: Created dedicated `/api/employees/available-doctors` endpoint
- **Frontend Availability Format**: Fixed availability data structure sent from frontend
- **Backend Deployment**: Successfully deployed backend API to Railway
- **Documentation**: Created comprehensive professional documentation suite

### Database Schema
- 30+ database tables
- Comprehensive relationships with foreign keys
- Enumerations for standardized data (BloodGroup, PaymentMode, etc.)
- Automated migrations with Prisma
- Indexes for optimized queries

### Security
- Role-based user access (Admin, Doctor, Employee)
- Password hashing with bcrypt
- JWT authentication (optional for backend)
- CORS configuration
- Rate limiting on API endpoints
- Helmet security headers
- Input validation and sanitization

## Version History

- **v1.0.0** (2026-01-10) - Initial production release
- Development versions throughout 2025

---

## Notes

- This system is designed for single-hospital deployment
- Desktop application supports Windows 10/11
- Backend API can be deployed separately for multi-client setups
- Regular database backups recommended

---

For installation instructions, see [INSTALLATION.md](./INSTALLATION.md)  
For feature usage, see [USER_GUIDE.md](./USER_GUIDE.md)
