# Patient Registration Module

## Overview
Complete patient registration system with multi-step form, medical history tracking, medication management, and allergy recording.

## Features
- ✅ Multi-step registration form (5 steps)
- ✅ Auto-generated Patient ID (PAT000001 format)
- ✅ Personal details with age calculation
- ✅ Contact & address information
- ✅ Emergency contact details
- ✅ Medical history tracking
- ✅ Regular medications management
- ✅ Allergy tracking with severity levels
- ✅ Search and pagination
- ✅ Form validation with Zod

## Database Setup

### 1. Configure MySQL Connection
Edit the `.env` file (create if it doesn't exist):
```env
DATABASE_URL="mysql://root:your_password@localhost:3306/hospital_management"
```

### 2. Create Database
```sql
CREATE DATABASE hospital_management;
```

### 3. Run Prisma Migration
```bash
npx prisma migrate dev --name init
```

### 4. Generate Prisma Client
```bash
npx prisma generate
```

## File Structure

```
app/
├── api/
│   └── patients/
│       ├── route.ts              # GET (list), POST (create)
│       └── [id]/
│           └── route.ts          # GET, PUT, DELETE (single patient)
├── patients/
│   ├── page.tsx                  # Patient list page
│   └── new/
│       └── page.tsx              # New patient registration page
└── layout.tsx                    # Root layout with ToastProvider

components/
├── patients/
│   ├── PatientRegistrationForm.tsx    # Main form component
│   ├── PersonalDetailsStep.tsx        # Step 1: Personal details
│   ├── ContactAddressStep.tsx         # Step 2: Contact & address
│   ├── MedicalHistoryStep.tsx         # Step 3: Medical history
│   ├── MedicationsStep.tsx            # Step 4: Medications (dynamic list)
│   └── AllergiesStep.tsx              # Step 5: Allergies (dynamic list)
└── providers/
    └── ToastProvider.tsx              # Toast notifications

lib/
├── prisma.ts                     # Prisma client singleton
└── validations/
    └── patient.ts                # Zod validation schemas

prisma/
└── schema.prisma                 # Database schema
```

## API Endpoints

### GET /api/patients
List patients with search and pagination
- Query params: `search`, `page`, `limit`
- Returns: Array of patients with pagination info

### POST /api/patients
Create new patient
- Body: PatientRegistrationFormData
- Returns: Created patient with auto-generated ID

### GET /api/patients/[id]
Get patient details
- Returns: Patient with medical history, medications, and allergies

### PUT /api/patients/[id]
Update patient
- Body: PatientRegistrationFormData
- Returns: Updated patient

### DELETE /api/patients/[id]
Delete patient
- Returns: Success message

## Usage

### 1. Navigate to Patients List
```
http://localhost:3000/patients
```

### 2. Register New Patient
Click "New Patient" button or navigate to:
```
http://localhost:3000/patients/new
```

### 3. Fill Multi-Step Form
- Step 1: Personal Details (required: name, DOB, gender)
- Step 2: Contact & Address (required: phone, address)
- Step 3: Medical History (optional)
- Step 4: Medications (optional, can add multiple)
- Step 5: Allergies (optional, can add multiple)

### 4. Submit
Click "Register Patient" on the final step

## Validation Rules

### Personal Details
- First Name: Min 2 characters
- Last Name: Min 2 characters
- Date of Birth: Required
- Gender: Required (Male/Female/Other)
- Blood Group: Optional
- Height/Weight: Optional numbers

### Contact & Address
- Phone: Min 10 digits
- Email: Valid email format (optional)
- Address: Min 10 characters

### Medications (Dynamic)
- Medication Name: Required
- Dosage, Frequency, Reason: Optional

### Allergies (Dynamic)
- Allergy Type: Required (Medicine/Food/Environmental/Other)
- Allergen Name: Required
- Reaction, Severity: Optional

## Next Steps

1. **Set up MySQL database**
2. **Run Prisma migrations**
3. **Test patient registration**
4. **Add patient profile view page**
5. **Add patient edit functionality**

## Notes

- Patient ID is auto-generated in format: PAT000001, PAT000002, etc.
- Age is automatically calculated from date of birth
- All related data (medical history, medications, allergies) are created in a single transaction
- Medications and allergies can be added/removed dynamically before submission
