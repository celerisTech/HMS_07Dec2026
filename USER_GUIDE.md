# User Guide

## Getting Started

### Logging In

1. Launch the Hospital Management System application
2. Enter your username and password
3. Click "Login"

**Default Admin**: Create via the "Register User" page on first use.

### Dashboard Overview

The dashboard displays:
- **Total Patients** - Count of registered patients
- **Total Employees** - Count of hospital staff
- **Today's OP Visits** - Outpatient visits for the day
- **Active IP Admissions** - Currently admitted patients
- **Today's Revenue** - Daily earnings

**Navigation**: Use the sidebar menu to access different modules.

---

## Patient Management

### Registering a New Patient

1. Navigate to **Patients → New Patient**
2. Fill in required information:
   - Personal Details (Name, DOB, Gender, Blood Group)
   - Contact Information (Phone, Email, Address)
   - Emergency Contact
   - Medical History (optional)
   - Allergies (if any)
   - Current Medications (if any)
3. Click **Register Patient**

**Patient ID**: Auto-generated (format: P-00001, P-00002, etc.)

### Viewing Patient Records

1. Navigate to **Patients → All Patients**
2. Use search bar to find patients by name or patient ID
3. Click on a patient card to view full details
4. Edit patient information using the "Edit" button

### Managing Medical Records

- **Medical History**: Chronic conditions, past surgeries
- **Allergies**: Track allergens and reactions
- **Regular Medications**: Ongoing prescriptions

---

## Employee Management

### Adding New Employees

1. Navigate to **Employees → New Employee**
2. Select employee type:
   - Doctor, Nurse, Receptionist, Lab Technician, etc.
3. Fill in personal and professional details
4. For doctors: Set specialization and qualification
5. Click **Register Employee**

**Employee Code**: Auto-generated (format: E-00001, E-00002, etc.)

### Managing Doctor Availability

1. Go to **Employees → All Employees**
2. Click on a doctor's card
3. Click **Edit** and navigate to "Doctor Availability" section
4. Set schedule for each day:
   - Day of week
   - Start time / End time
   - Maximum tokens (patients per day)
   - Available/Unavailable toggle
5. Click **Update Availability**

**Note**: Availability is used for OP visit scheduling and token assignment.

---

## OP (Outpatient) Management

### Registering an OP Visit

1. Navigate to **OP → Register Visit**
2. **Select Patient**:
   - Search existing patient OR
   - Click "Quick Register" for new patient
3. **Select Doctor**: Choose from available doctors
4. **Visit Details**:
   - Visit date (auto-filled to today)
   - Visit type (New, Follow-up, Review)
   - Token number (auto-assigned)
   - Chief complaint
5. **Billing Information**:
   - Consultation fee amount
   - Payment mode (Cash, UPI, Card)
   - Medicine fees (if applicable)
6. Click **Register Visit**

**Token System**: Patients receive queue numbers based on doctor availability.

### Viewing OP Visits

1. Navigate to **OP → All Visits**
2. Filter by date, doctor, or patient
3. Click on a visit to view details
4. Record vitals, add prescriptions, or update billing

### Creating Prescriptions

1. Open an OP visit
2. Click **Add Prescription**
3. Options:
   - **Digital Prescription**: Add medicines with dosage, frequency, duration
   - **Handwritten Prescription**: Upload image
4. Add general instructions
5. Click **Save Prescription**

---

## IP (Inpatient) Management

### Admitting a Patient

1. Navigate to **IP → New Admission**
2. Select patient
3. Fill admission details:
   - Admission date
   - Assigned doctor
   - Ward, Room, Bed selection
   - Diagnosis and chief complaint
4. Click **Admit Patient**

### Ward & Bed Management

1. Navigate to **IP → Wards**
2. View ward list with room and bed availability
3. Track bed occupancy status:
   - Available (green)
   - Occupied (red)
   - Under Maintenance (yellow)

### Discharge Process

1. Go to **IP → Dashboard**
2. Click on active admission
3. Click **Discharge** button
4. Enter discharge date and summary
5. Generate final bill
6. Complete discharge

---

## Billing & Payments

### Creating Bills

**OP Bills**: Auto-generated during visit registration

**IP Bills**: Created during discharge process

### Recording Payments

1. Open a bill
2. Enter payment details:
   - Payment mode (Cash, UPI, Card, Net Banking)
   - Amount
   - Transaction reference (for digital payments)
3. Click **Record Payment**

**Payment Modes**:
- **Cash**: Direct cash payment
- **UPI**: Google Pay, PhonePe, etc.
- **Card**: Credit/Debit card
- **Net Banking**: Online bank transfer

### Viewing Payment History

Navigate to **Billing → Payment History** to view all transactions.

---

## Reports & Analytics

### Daily Fee Collection

1. Navigate to **Dashboard → Daily Fee Collection**
2. Select date range (single day, weekly, monthly)
3. View breakdown:
   - **Medicine Fees**: Cash vs UPI/Card
   - **Others**: Consultation, procedures, other fees
4. Click **Export to Excel** to download report

### Excel Export

Available for:
- Daily fee collection reports
- Patient lists
- Employee lists
- Billing reports

---

## Keyboard Shortcuts

- **Ctrl+Shift+P**: New Patient Registration
- **Ctrl+Shift+E**: New Employee Registration
- **Ctrl+Shift+O**: OP Visit Registration
- **Ctrl+Shift+A**: IP Dashboard
- **Ctrl+H**: Home/Dashboard

---

## Tips for Efficient Use

1. **Search Functionality**: Use search boxes to quickly find patients/employees
2. **Filters**: Apply filters to narrow down lists by date, status, type
3. **Auto-Save**: Forms auto-validate as you type
4. **Token Management**: Check doctor availability before scheduling visits
5. **Backup**: Regularly backup the MySQL database

---

For technical setup, see [INSTALLATION.md](./INSTALLATION.md)  
For system architecture, see [ARCHITECTURE.md](./ARCHITECTURE.md)
