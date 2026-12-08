# Inward Patient (IP) Module - Complete Workflow Guide

## Overview
The IP Module is a comprehensive system for managing in-patient admissions from admission to discharge, including all clinical workflows, item management, and billing.

## Complete Workflow

### 1. Admission Workflow

#### Step 1: Create New Admission
- Navigate to: `/ip/admissions/new`
- **Patient Selection**: Search and select patient by ID, name, or phone
- **Ward & Bed Selection**: 
  - Select ward (General, ICU, Private, Deluxe)
  - Select room within ward
  - Select available bed
  - View real-time bed availability
- **Doctor Assignment**: Select attending doctor (optional)
- **Admission Details**:
  - Admission date & time
  - Expected discharge date
  - Admission type (Regular, Emergency, Referral)
  - Provisional diagnosis
  - Chief complaint
  - Additional notes
- **Item Assignment**: Add items to be issued to patient
  - Item name (e.g., Water Jug, Bucket, Fan)
  - Quantity
  - Condition on issue (Good, Fair, etc.)

#### Step 2: Admission Created
- Bed status automatically changes to OCCUPIED
- Room status updates if all beds occupied
- Items are recorded in admission_items table
- Redirects to admission details page

### 2. Room & Bed Management

#### Ward Management (`/ip/wards`)
- **View All Wards**: See all wards with statistics
- **Create Ward**: Add new ward with type and daily charge
- **Add Rooms**: Add rooms to each ward
- **Add Beds**: Add beds to each room
- **Bed Status Management**:
  - Click bed to toggle status (Available ↔ Cleaning)
  - Occupied beds cannot be changed (has active admission)
- **Real-time Statistics**:
  - Total beds per ward
  - Available beds
  - Occupied beds
  - Occupancy rate

### 3. Daily Nursing Workflow

#### Overview Tab (`/ip/admissions/[id]`)
- **Patient Information**: Complete patient details with allergies
- **Admission Information**: Ward, room, bed, doctor, diagnosis
- **Vital Signs Recording**:
  - Temperature (°F)
  - Blood Pressure (mmHg)
  - Pulse (bpm)
  - Respiratory Rate (/min)
  - Notes
- **Vitals History**: View all previous recordings in table format
- **Latest Vitals Display**: Quick view of most recent readings

### 4. Medication Workflow

#### Medications Tab
- **Add Medication**:
  - Medicine name
  - Dosage
  - Route (Oral, IV, IM, SC, Topical, Inhalation)
  - Frequency (BD, TID, QID, etc.)
  - Start date
  - End date
  - Administered by
- **Medication Status**:
  - Active: Currently being administered
  - Scheduled: Not yet started
  - Completed: Course finished
- **Medication Summary**: Total, active, and completed counts

### 5. Procedures & Consumables

#### Procedures Tab
- **Record Procedure**:
  - Procedure name (e.g., Dressing, Injection, X-Ray)
  - Procedure date & time
  - Performed by (Doctor/Nurse name)
  - Cost (₹)
  - Notes/Observations
- **Procedures List**: All procedures with costs
- **Total Cost**: Sum of all procedure costs

#### Consumables (Items Tab → Consumables)
- **Add Consumable**:
  - Item name (e.g., Syringe, Gloves, Bandage)
  - Quantity
  - Unit price
  - Total calculated automatically
- **Consumables Table**: All consumables with totals
- **Grand Total**: Sum of all consumable costs

### 6. Patient Item Management

#### Items Tab → Patient Items
- **Issue Items**: Assign items to patient at admission
  - Item name
  - Quantity
  - Condition on issue
- **Return Items**: Record item returns at discharge
  - Item name
  - Returned quantity
  - Missing quantity
  - Damage charges
  - Notes
- **Items Summary**:
  - Total missing items
  - Total damage charges
  - Automatically added to bill

### 7. Billing Workflow

#### Billing Tab
- **View Bill Status**: Check if bill exists
- **Generate Bill**: Create new bill
- **Bill Components**:
  - Room charges (days × daily rate)
  - Procedures costs
  - Consumables costs
  - Missing/damaged items charges
  - Doctor fees (manual entry)
  - Nursing charges (manual entry)
  - Medicine charges (manual entry)
  - Lab charges (manual entry)
  - Operation charges (manual entry)
  - Other charges (manual entry)

#### Bill Generation (`/billing/ip/[admissionId]`)
- Auto-populates from:
  - Room charges (calculated)
  - Procedures (from procedures tab)
  - Consumables (from items tab)
  - Missing items (from item returns)
- Manual entries for:
  - Doctor fees
  - Nursing charges
  - Medicine charges
  - Lab charges
  - Operation charges
  - Other charges
- **Bill Features**:
  - Discount (amount or percentage)
  - GST calculation (CGST 9% + SGST 9%)
  - Advance payment
  - Balance calculation
  - Payment mode selection

### 8. Discharge Workflow

#### Discharge Tab
- **Discharge Summary**:
  - Final diagnosis
  - Treatment given
  - Discharge advice/medication
  - Follow-up date
- **Discharge Process**:
  1. Save discharge summary
  2. Click "Discharge Patient"
  3. Confirmation dialog
  4. Bed status changes to CLEANING
  5. Room status updates
  6. Admission status changes to DISCHARGED
  7. Redirects to dashboard

#### Pre-Discharge Checklist
- ✅ All bills cleared or payment arrangements made
- ✅ All hospital items returned
- ✅ All pending nursing notes completed
- ✅ Discharge summary prepared
- ✅ Patient provided with discharge summary copy

## Key Features

### Real-time Data
- **No Hardcoded Values**: All statistics calculated from database
- **Bed Occupancy**: Real-time calculation from actual bed status
- **Auto-refresh**: Dashboard refreshes every 30 seconds
- **Live Updates**: Bed status updates immediately on admission/discharge

### Data Integrity
- **Bed Validation**: Cannot admit to occupied bed
- **Item Tracking**: Complete history of issued and returned items
- **Cost Tracking**: All procedures and consumables tracked with costs
- **Transaction Safety**: Critical operations use database transactions

### User Experience
- **Clean UI**: Minimal colors, professional design
- **Clear Workflow**: Step-by-step process for each action
- **Search & Filter**: Easy patient and admission search
- **Comprehensive Details**: All information in one place

## API Endpoints

### Admissions
- `GET /api/ip/admissions` - List all admissions (with filters)
- `POST /api/ip/admissions` - Create new admission
- `GET /api/ip/admissions/[id]` - Get admission details
- `PATCH /api/ip/admissions/[id]` - Update admission

### Dashboard
- `GET /api/ip/dashboard/stats` - Real-time statistics
- `GET /api/ip/dashboard/active-admissions` - Active admissions list

### Observations
- `GET /api/ip/admissions/[id]/observations` - Get vitals history
- `POST /api/ip/admissions/[id]/observations` - Record new vitals

### Medications
- `GET /api/ip/admissions/[id]/medications` - Get medications
- `POST /api/ip/admissions/[id]/medications` - Add medication

### Procedures
- `GET /api/ip/admissions/[id]/procedures` - Get procedures
- `POST /api/ip/admissions/[id]/procedures` - Add procedure

### Items
- `GET /api/ip/admissions/[id]/items` - Get items and returns
- `POST /api/ip/admissions/[id]/items` - Issue or return item

### Consumables
- `GET /api/ip/admissions/[id]/consumables` - Get consumables
- `POST /api/ip/admissions/[id]/consumables` - Add consumable

### Notes
- `GET /api/ip/admissions/[id]/notes` - Get nursing notes
- `POST /api/ip/admissions/[id]/notes` - Add nursing note

### Discharge
- `GET /api/ip/admissions/[id]/discharge` - Get discharge summary
- `POST /api/ip/admissions/[id]/discharge` - Save discharge summary

### Billing
- `GET /api/billing/ip/[admissionId]` - Get existing bill
- `GET /api/billing/ip/[admissionId]/calculate` - Calculate bill charges
- `POST /api/billing/ip` - Generate bill

### Wards
- `GET /api/wards` - List all wards
- `POST /api/wards` - Create ward
- `GET /api/wards/rooms` - List rooms
- `POST /api/wards/rooms` - Create room
- `GET /api/wards/beds` - List beds
- `POST /api/wards/beds` - Create bed
- `PATCH /api/wards/beds/[id]` - Update bed status
- `DELETE /api/wards/beds/[id]` - Delete bed

## Database Tables Used

1. **admissions** - Main admission records
2. **wards** - Ward information
3. **ward_rooms** - Room information
4. **ward_beds** - Bed information and status
5. **admission_items** - Items issued to patient
6. **admission_item_return** - Items returned with missing/damage info
7. **ip_medications** - Medication prescriptions
8. **ip_procedures** - Clinical procedures
9. **ip_consumables** - Consumables used
10. **ip_nursing_notes** - Nursing progress notes
11. **daily_observations** - Vital signs recordings
12. **discharge_summary** - Discharge information
13. **bills** - Generated bills
14. **bill_items** - Bill line items

## Workflow Summary

```
1. Create Ward → Add Rooms → Add Beds
2. New Admission → Select Patient → Select Ward/Room/Bed → Assign Items → Create
3. Daily: Record Vitals → Add Medications → Record Procedures → Add Consumables → Add Notes
4. Discharge: Return Items → Complete Discharge Summary → Discharge Patient
5. Billing: Generate Bill (auto-populated) → Add manual charges → Apply discount → Generate
```

## Important Notes

- All bed statuses are managed automatically
- Missing/damaged items are automatically added to bill
- Room charges calculated from actual days stayed
- Procedures and consumables costs are tracked separately
- Discharge automatically frees the bed
- All data is real-time, no hardcoded values

