# Hospital Management System - Complete User Guide (Screen by Screen)

## Table of Contents
1. [Login & Authentication](#1-login--authentication)
2. [Dashboard](#2-dashboard)
3. [Patient Registration](#3-patient-registration)
4. [OP Token System](#4-op-token-system)
5. [IP Admission](#5-ip-admission)
6. [Billing](#6-billing)
7. [Inventory Management](#7-inventory-management)
8. [Lab & Diagnostics](#8-lab--diagnostics)
9. [Reports](#9-reports)
10. [User Management](#10-user-management)

---

## 1. Login & Authentication

### Screen 1.1: Login Page

**URL/Route:** `/login`

**Elements:**
- Hospital logo and name
- Username field
- Password field
- "Login" button
- "Forgot Password?" link

**Steps:**
1. Enter your username (e.g., `admin`, `doctor1`)
2. Enter your password
3. Click "Login" button
4. System validates credentials
5. Redirects to Dashboard based on user role

**Role-Based Access:**
- **Admin** → Full access to all modules
- **Doctor** → Patient records, OP/IP, prescriptions
- **Nurse** → IP observations, vitals
- **Receptionist** → Patient registration, OP tokens
- **Pharmacist** → Inventory, medicine dispensing
- **Lab Technician** → Lab tests, results

---

## 2. Dashboard

### Screen 2.1: Main Dashboard

**URL/Route:** `/dashboard`

**Elements:**
- Top navigation bar with user info and logout
- Sidebar menu with modules
- Dashboard cards showing:
  - Today's OP patients count
  - Current IP patients count
  - Pending lab tests
  - Low stock items alert
  - Today's revenue

**Sidebar Menu:**
- 🏠 Dashboard
- 👤 Patient Registration
- 🎫 OP Token System
- 🏥 IP Admission
- 💰 Billing
- 📦 Inventory
- 🔬 Lab & Diagnostics
- 📊 Reports
- ⚙️ Settings

---

## 3. Patient Registration

### Screen 3.1: Patient List

**URL/Route:** `/patients`

**Elements:**
- Search bar (by name, mobile, patient ID)
- Filter options (date, sex, age)
- "Add New Patient" button
- Patient list table with columns:
  - Patient ID
  - Name
  - Age/Sex
  - Mobile
  - Registered Date
  - Actions (View, Edit)

**Steps:**
1. Click "Add New Patient" to register new patient
2. Or search existing patient
3. Click "View" to see patient details
4. Click "Edit" to update information

### Screen 3.2: New Patient Registration Form

**URL/Route:** `/patients/new`

**Form Sections:**

**Basic Details:**
- Full Name *
- Age *
- Sex (Male/Female/Other) *
- Date of Birth
- Mobile Number *
- Email
- Address

**Physical Measurements:**
- Height (cm)
- Weight (kg)
- Blood Pressure
- Blood Group

**Medical History:**
- Pre-existing Diseases
- Regular Medicines
- Allergy Medicines
- Previous Surgeries

**Emergency Contact:**
- Contact Person Name
- Relationship
- Mobile Number

**Insurance Details:**
- Insurance Provider
- Policy Number
- Coverage Amount

**Photo:**
- Upload/Capture patient photo

**Steps:**
1. Fill all required fields (marked with *)
2. Enter medical history
3. Add emergency contact
4. Upload photo (optional)
5. Click "Register Patient"
6. System generates unique Patient ID
7. Print patient card

---

## 4. OP Token System

### Screen 4.1: OP Token Dashboard

**URL/Route:** `/op/dashboard`

**Elements:**
- Department selection dropdown
- Doctor selection dropdown
- Current queue display
- Token counter
- "Generate New Token" button

**Queue Display:**
- Token Number
- Patient Name
- Status (Waiting/In Progress/Completed)
- Time

### Screen 4.2: Generate OP Token

**URL/Route:** `/op/generate-token`

**Steps:**
1. Search patient by name/mobile/ID
2. If new patient, click "Register New"
3. Select department (General, Cardiology, Orthopedics, etc.)
4. Select available doctor
5. Select priority (Normal/Emergency)
6. Click "Generate Token"
7. System assigns token number
8. Print token slip
9. Send SMS notification to patient

**Token Slip Contains:**
- Hospital name
- Patient name and ID
- Token number
- Department
- Doctor name
- Date and time
- Estimated waiting time

### Screen 4.3: Doctor Consultation Screen

**URL/Route:** `/op/consultation/:tokenId`

**Elements:**
- Patient details panel
- Medical history
- Current vitals
- Diagnosis text area
- Prescription section
- Lab test orders
- Next visit date
- "Complete Consultation" button

**Steps:**
1. Doctor calls next patient from queue
2. Review patient history
3. Enter diagnosis
4. Add prescriptions
5. Order lab tests if needed
6. Set next visit date
7. Click "Complete Consultation"
8. Generate bill

---

## 5. IP Admission

### Screen 5.1: IP Dashboard

**URL/Route:** `/ip/dashboard`

**Elements:**
- Current admissions list
- Room occupancy status
- "New Admission" button
- Filter by room type/status

**Admission List Columns:**
- IP Number
- Patient Name
- Room Number
- Admission Date
- Doctor
- Status
- Actions (View, Discharge)

### Screen 5.2: New IP Admission

**URL/Route:** `/ip/admission/new`

**Steps:**
1. Search and select patient
2. Select admission type (Emergency/Planned)
3. Assign primary doctor
4. Select room type:
   - General Ward
   - Semi-Private
   - Private
   - ICU
   - NICU
5. View available rooms
6. Select room and bed
7. Enter initial assessment
8. Record admission vitals
9. Click "Admit Patient"
10. Room status updates to "Occupied"

### Screen 5.3: IP Observations

**URL/Route:** `/ip/observations/:ipId`

**Observation Form (Every 4 hours):**
- Date and Time
- Temperature (°F)
- BP Systolic/Diastolic
- Pulse Rate
- SpO2 (%)
- Respiratory Rate
- Blood Sugar
- Notes
- Recorded by (Nurse name)

**Steps:**
1. Select patient from IP list
2. Click "Add Observation"
3. Enter all vitals
4. Add notes if any
5. Click "Save Observation"
6. View observation history chart

### Screen 5.4: Medicine Administration

**URL/Route:** `/ip/medicines/:ipId`

**Elements:**
- Prescribed medicines list
- Dosage and frequency
- Route (Oral/IV/IM)
- Start and end date
- Administration log

**Steps:**
1. View prescribed medicines
2. Mark medicine as administered
3. Enter time and dosage
4. Nurse signature
5. Update inventory

### Screen 5.5: Discharge Summary

**URL/Route:** `/ip/discharge/:ipId`

**Discharge Form:**
- Admission details
- Diagnosis
- Treatment given
- Procedures performed
- Medicines prescribed
- Follow-up instructions
- Discharge date and time
- Doctor signature

**Steps:**
1. Fill discharge summary
2. Add final diagnosis
3. Prescribe medicines for home
4. Set follow-up date
5. Click "Generate Discharge Summary"
6. Print summary
7. Generate final bill

---

## 6. Billing

### Screen 6.1: OP Billing

**URL/Route:** `/billing/op/:opId`

**Bill Items:**
- Consultation Fee
- Medicine Charges
- Lab Test Charges
- Other Charges

**Calculation:**
- Subtotal
- Discount (% or amount)
- CGST (9%)
- SGST (9%)
- **Grand Total**

**Payment:**
- Payment Mode (Cash/Card/UPI/Insurance)
- Amount Paid
- Change

**Steps:**
1. Open OP record
2. Click "Generate Bill"
3. Review charges
4. Apply discount if applicable
5. Select payment mode
6. Enter amount paid
7. Click "Generate Invoice"
8. Print GST invoice

### Screen 6.2: IP Billing

**URL/Route:** `/billing/ip/:ipId`

**Bill Items:**
- Room Charges (Days × Rate)
- Medicine Charges
- Lab Test Charges
- Procedure Charges
- Doctor Consultation Fee
- Nursing Charges
- Other Charges

**Calculation:**
- Subtotal
- Discount
- CGST + SGST
- **Grand Total**
- Advance Paid
- **Balance Due**

**Steps:**
1. Open IP record
2. Click "Generate Final Bill"
3. System calculates all charges
4. Review itemized bill
5. Apply discount
6. Deduct advance payment
7. Select payment mode for balance
8. Click "Complete Payment"
9. Print invoice
10. Update patient status to "Discharged"

---

## 7. Inventory Management

### Screen 7.1: Inventory Dashboard

**URL/Route:** `/inventory`

**Elements:**
- Search bar
- Category filter (Medicine/Equipment/Consumables)
- "Add New Item" button
- Low stock alerts
- Inventory table

**Table Columns:**
- Item Name
- Category
- Quantity
- Unit Price
- Supplier
- Last Updated
- Actions

### Screen 7.2: Add/Update Stock

**URL/Route:** `/inventory/add`

**Form:**
- Item Name
- Category
- Quantity
- Unit Price
- Supplier
- Minimum Stock Level

**Steps:**
1. Click "Add New Item"
2. Fill item details
3. Set minimum stock level
4. Click "Add to Inventory"
5. System tracks stock level
6. Alert when stock < minimum

### Screen 7.3: Issue Stock

**URL/Route:** `/inventory/issue`

**Steps:**
1. Select item
2. Enter quantity to issue
3. Select reference (OP/IP ID)
4. Click "Issue Stock"
5. Stock quantity decreases
6. Transaction logged

---

## 8. Lab & Diagnostics

### Screen 8.1: Lab Dashboard

**URL/Route:** `/lab/dashboard`

**Elements:**
- Pending tests list
- Completed tests list
- "New Test Request" button

### Screen 8.2: New Lab Test Request

**URL/Route:** `/lab/request/new`

**Steps:**
1. Search patient
2. Select test type:
   - Blood Test
   - Urine Test
   - X-Ray
   - CT Scan
   - MRI
   - Ultrasound
   - ECG
3. Enter test details
4. Set cost
5. Click "Create Test Request"
6. Print test requisition form

### Screen 8.3: Enter Lab Results

**URL/Route:** `/lab/results/:testId`

**Form:**
- Test details
- Result data (text/values)
- Upload images (X-Ray, Scan)
- Remarks
- Performed by (Lab Technician)
- Verified by (Doctor)

**Steps:**
1. Select pending test
2. Enter results
3. Upload images if applicable
4. Add remarks
5. Click "Submit Results"
6. Doctor verifies results
7. Print lab report
8. Send SMS to patient

---

## 9. Reports

### Screen 9.1: Reports Dashboard

**URL/Route:** `/reports`

**Report Categories:**
- Daily Collection Report
- Patient Statistics
- Doctor-wise OP Report
- Department Revenue
- IP Summary
- Inventory Report
- Lab Report Summary

### Screen 9.2: Daily Collection Report

**Filters:**
- Date Range (From - To)
- Payment Mode
- Department

**Report Shows:**
- Total OP Revenue
- Total IP Revenue
- Lab Revenue
- Medicine Sales
- **Grand Total**

**Actions:**
- Export to PDF
- Export to Excel
- Print

### Screen 9.3: Patient Statistics

**Filters:**
- Date Range
- Department
- Age Group
- Sex

**Report Shows:**
- Total Patients Registered
- OP Patients
- IP Patients
- Department-wise Distribution
- Age/Sex Distribution
- Charts and Graphs

### Screen 9.4: Doctor-wise OP Report

**Filters:**
- Doctor Name
- Date Range
- Department

**Report Shows:**
- Total Consultations
- Revenue Generated
- Average Consultation Time
- Patient Satisfaction

### Screen 9.5: Export Reports

**Steps:**
1. Select report type
2. Set filters
3. Click "Generate Report"
4. Review report
5. Click "Export to PDF" or "Export to Excel"
6. Download file
7. Or click "Print" for hard copy

---

## 10. User Management

### Screen 10.1: User List (Admin Only)

**URL/Route:** `/admin/users`

**Elements:**
- "Add New User" button
- User list table
- Filter by role

**Table Columns:**
- Username
- Name
- Role
- Department
- Status (Active/Inactive)
- Actions

### Screen 10.2: Add New User

**URL/Route:** `/admin/users/new`

**Form:**
- Username
- Password
- Full Name
- Role (Admin/Doctor/Nurse/etc.)
- Department
- Mobile
- Email

**Steps:**
1. Click "Add New User"
2. Fill user details
3. Assign role
4. Set initial password
5. Click "Create User"
6. User can login with credentials

---

## Common Features Across All Screens

### Top Navigation Bar
- Hospital logo and name
- Current user name and role
- Notifications icon
- Logout button

### Sidebar Menu
- Collapsible menu
- Icons for each module
- Active menu highlighted
- Role-based visibility

### Data Tables
- Search functionality
- Sort by columns
- Pagination
- Export options
- Row actions (View/Edit/Delete)

### Forms
- Required field indicators (*)
- Input validation
- Error messages
- Success notifications
- Auto-save drafts

### Notifications
- Success messages (green)
- Error messages (red)
- Warning messages (yellow)
- Info messages (blue)

---

## Keyboard Shortcuts

- `Ctrl + S` - Save form
- `Ctrl + P` - Print
- `Ctrl + F` - Search
- `Esc` - Close modal
- `Alt + N` - New record

---

## Mobile Responsive Features

- Hamburger menu for mobile
- Touch-friendly buttons
- Swipe gestures
- Optimized forms for mobile input
- Mobile-friendly tables

---

## Print Formats

### Patient Card
- Patient ID (Barcode)
- Name, Age, Sex
- Mobile Number
- Blood Group
- Photo

### Token Slip
- Token Number (Large)
- Patient Name
- Department
- Doctor Name
- Date & Time

### Prescription
- Hospital header
- Patient details
- Doctor name
- Medicines with dosage
- Instructions
- Next visit date
- Doctor signature

### Lab Report
- Hospital header
- Patient details
- Test type
- Results
- Reference ranges
- Lab technician signature
- Doctor verification

### Invoice (GST)
- Hospital GST details
- Patient details
- Itemized charges
- Tax breakdown (CGST/SGST)
- Total amount
- Payment mode
- Invoice number

---

## Security Features

- Session timeout (30 minutes)
- Password encryption
- Role-based access control
- Audit logs for all actions
- Data backup
- Secure database connection

---

**End of User Guide**

For technical implementation, refer to:
- `hms_implementation_guide.md`
- `hybrid_deployment_guide.md`
- `hms_database_schema.md`
