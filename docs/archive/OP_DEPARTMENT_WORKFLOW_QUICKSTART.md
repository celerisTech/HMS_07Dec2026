# OP Department Workflow - Visual & Quick Start Guide

## 🎨 Where to Find It

The Department Selection interface appears in **OP Visit Details** page after consultation.

```
OP Visit Details Page
    ↓
    ├─ Patient Information (Name, ID, Contact)
    ├─ Patient Vitals (Weight, BP, Temp, etc.)
    ├─ Visit Information (Date, Token, Doctor)
    ├─ Chief Complaint & Diagnosis
    ├─ Diagnostic Tests (Optional)
    ├─ Post-Diagnostic Summary
    │
    ├─ ⭐ DEPARTMENT SELECTION ⭐  ← YOU ARE HERE
    │   ├─ Department selector checkboxes
    │   ├─ Multi-select interface
    │   ├─ Color-coded department cards
    │   └─ "Create Department Workflow" button
    │
    ├─ Prescriptions
    └─ Growth Chart
```

---

## 🖥️ UI Layout

### Department Selection Form

```
┌────────────────────────────────────────────────────────────────┐
│ 🏢  Department Selection                                        │
│     Define departments patient needs to visit during consultation
├────────────────────────────────────────────────────────────────┤
│                                                                  │
│ Patient: John Doe            Doctor: Dr. Smith    Date: 1/15/24 │
│                                                                  │
│ SELECT DEPARTMENTS *                                            │
│                                                                  │
│ ┌────────────────┐  ┌────────────────┐  ┌────────────────┐    │
│ │  🔬            │  │  👁️             │  │  💊             │    │
│ │ Diagnostics    │  │ Refraction      │  │ Pharmacy       │    │
│ │ Lab tests...   │  │ Eye exam...     │  │ Medication...  │    │
│ └────────────────┘  └────────────────┘  └────────────────┘    │
│                                                                  │
│ ┌────────────────┐  ┌────────────────┐  ┌────────────────┐    │
│ │  👓            │  │  ⚕️              │  │  ↩️             │    │
│ │ Optical Store  │  │ Surgical Proc... │  │ Follow-up      │    │
│ │ Eyeglasses...  │  │ Minor procedures │  │ Post-treatment │    │
│ └────────────────┘  └────────────────┘  └────────────────┘    │
│                                                                  │
│ Selected departments (2):                                       │
│ [Diagnostics] [Refraction] ×  ×                                │
│                                                                  │
│ Note: Based on selections, a workflow will be created...       │
│                                                                  │
│                        [Cancel]  [Create Department Workflow]  │
│                                                                  │
└────────────────────────────────────────────────────────────────┘
```

### Success Screen

```
┌────────────────────────────────────────────────────────────────┐
│ ✅  Workflow Created                                            │
│     Patient pathway configured successfully                     │
├────────────────────────────────────────────────────────────────┤
│                                                                  │
│                    ✅ 3 DEPARTMENTS SELECTED                   │
│                                                                  │
│         Workflow: OP Consultation - John Doe                   │
│                                                                  │
│         STAGES: 3    DEPARTMENTS: 3                             │
│                                                                  │
│ Patient is now enrolled in:                                    │
│ [Diagnostics] [Refraction] [Pharmacy]                          │
│                                                                  │
│ Patient can now proceed through the workflow journey.          │
│ Track progress in Patient Workflow section.                    │
│                                                                  │
└────────────────────────────────────────────────────────────────┘
```

---

## 🎯 Step-by-Step Usage

### Step 1: Open OP Visit Details
```
Navigate to: /op/visits
Click: Patient's visit row
See: Full visit details page
```

### Step 2: Conduct Consultation
```
Fill: Chief complaint
Fill: Diagnosis
Save: Consultation findings
```

### Step 3: Select Departments
```
Scroll down to: "Department Selection" section
See: 6 department cards with icons
Click on: Departments patient needs
```

### Step 4: Create Workflow
```
Click: "Create Department Workflow" button
Wait: Processing animation
See: Success confirmation
```

### Step 5: Track Progress
```
Go to: Patient Workflow page
URL: /patient-workflow?patientId={patientId}
See: Live progress tracking
```

---

## 🎨 Department Cards

Each department card shows:

```
┌──────────────────────┐
│  [ICON]   [LABEL]   │
│  Icon     ✓          ← Checkmark when selected
│                      │
│  Department Name     │
│  Description text... │
└──────────────────────┘
```

### Available Departments

| Icon | Name | Color | Description |
|------|------|-------|-------------|
| 🔬 | Diagnostics | Blue | Lab tests, imaging, and diagnostic services |
| 👁️ | Refraction | Violet | Eye examination and refraction testing |
| 💊 | Pharmacy | Emerald | Medication dispensing and counseling |
| 👓 | Optical Store | Amber | Eyeglasses and lens fitting services |
| ⚕️ | Surgical Procedure | Rose | Minor surgical procedures |
| ↩️ | Follow-up | Indigo | Post-treatment follow-up consultation |

---

## 📱 Mobile View

```
┌────────────────────┐
│ Department Selection │
├────────────────────┤
│                    │
│ John Doe           │
│ Dr. Smith          │
│ 1/15/24            │
│                    │
│ ┌────────────────┐ │
│ │ 🔬 Diagnostics │ │
│ │ Lab tests...   │ │
│ └────────────────┘ │
│ ┌────────────────┐ │
│ │ 👁️ Refraction  │ │
│ │ Eye exam...    │ │
│ └────────────────┘ │
│ ┌────────────────┐ │
│ │ 💊 Pharmacy    │ │
│ │ Medication...  │ │
│ └────────────────┘ │
│                    │
│ [Cancel] [Create]  │
│                    │
└────────────────────┘
```

---

## ⌚ Expected Workflow Times

### For Doctor
- Patient consultation: 10-15 minutes
- Review diagnosis: 2-3 minutes
- Select departments: 30-60 seconds
- Create workflow: Instant (automated)
- Total added time: < 1 minute

### For Patient
- Registration: 5-10 minutes
- Consultation: 10-15 minutes
- Get routed to departments: Automatic
- Flow through each department: Varies by type
  - Diagnostics: 30-60 minutes
  - Refraction: 20-30 minutes
  - Pharmacy: 15-20 minutes
  - Optical Store: 30-45 minutes

---

## 🔍 Troubleshooting

### Issue: Department Selection not showing
**Check:**
- Scroll down to find the section
- Page loaded completely
- Visit is not archived/closed

### Issue: Can't select departments
**Check:**
- Internet connection active
- No JavaScript errors in console
- Browser supports modern features

### Issue: "Create" button disabled
**Check:**
- At least one department selected
- No form validation errors
- Required fields filled

### Issue: Workflow creation failed
**Check:**
- Patient ID is valid
- Visit ID is valid
- API endpoint is accessible
- Check browser console for error details

### Issue: Workflow created but not visible
**Check:**
- Refresh patient workflow page
- Verify patient ID in URL
- Check database for process creation

---

## 💡 Pro Tips

### Tip 1: Use Standard Department Sets
Common combinations:
- Eye Issue: Refraction + Optical + Pharmacy
- Medical Issue: Diagnostics + Follow-up
- Procedure: Surgical + Follow-up

### Tip 2: Order Matters
Departments are visited in order selected.
Choose logical sequence:
1. Diagnostics first (establishes baseline)
2. Specialty services (Refraction, etc.)
3. Pharmacy last (with prescriptions)
4. Follow-up if needed

### Tip 3: Not All Patients Need Workflow
Skip department selection if:
- Patient only needs consultation
- Patient is follow-up visit
- Patient will be referred elsewhere

### Tip 4: Customize Workflows
Edit templates in service file:
- Add more departments
- Adjust task steps
- Change task titles
- Update resource requirements

---

## 🔗 Related Screens

### Patient Workflow Tracking
```
URL: /patient-workflow?patientId=P001
Shows: Patient's active workflows
Displays: Progress %, stage breakdown, tasks
Actions: Mark tasks complete, advance stages
```

### Process Flow Management
```
URL: /process-flow
Shows: All workflow processes (including OP-created ones)
Allows: View hierarchy, add manual processes
```

### OP Visit List
```
URL: /op/visits
Shows: All OP visits
Actions: Click to open details
```

---

## ⚡ Quick Commands

### View Recent OP Workflows
```bash
curl http://localhost:3000/api/op/visits
```

### Track Patient Progress
```bash
curl http://localhost:3000/api/patient-workflow/patient/{patientId}
```

### Get Workflow Details
```bash
curl http://localhost:3000/api/patient-workflow/progress/{patientId}/{processId}
```

---

## 📊 Expected Results

### Scenario: Eye Clinic
```
Patient: Sarah (comes for glasses)
Doctor selects: Refraction + Optical Store + Follow-up
Result: 3-stage workflow created
Timeline:
├─ Refraction (Stage 1): 30 min - Eye testing & prescription
├─ Optical Store (Stage 2): 45 min - Glasses fitting
└─ Follow-up (Stage 3): 15 min - Comfort check (next day)
Total: 90 minutes + follow-up
All automatically tracked and managed!
```

### Scenario: Diagnostic Center
```
Patient: Ahmed (annual checkup)
Doctor selects: Diagnostics + Follow-up
Result: 2-stage workflow created
Timeline:
├─ Diagnostics (Stage 1): 60 min - All tests done
└─ Follow-up (Stage 2): 20 min - Results discussion
Total: 80 minutes
Patient gets full testing + consultation + results!
```

---

## ✅ Pre-Go-Live Checklist

- [ ] Component displays correctly in OPVisitDetails
- [ ] Can select multiple departments
- [ ] "Create Workflow" button submits correctly
- [ ] Success message shows
- [ ] Workflow appears in database
- [ ] Patient is enrolled
- [ ] Progress tracking works
- [ ] Tested with 3+ departments
- [ ] Mobile view tested
- [ ] Error handling tested
- [ ] Staff trained on new flow
- [ ] Ready for live patients

---

## 🎓 Training Points

### For Doctors
1. Department selection is optional
2. Select all departments patient needs upfront
3. Workflow is created automatically
4. No manual routing needed
5. Patient automatically tracked

### For Nursing/Admission Staff
1. Payment must be completed before workflow
2. Doctor will select departments
3. No need to manually route patients
4. All departments see workflow in their queue
5. Mark tasks complete as done

### For Billing
1. Show patient the departments they'll visit
2. All departments in one ticket/admission
3. No separate billing per department
4. Payment covers all departments

### For Department Managers
1. Check daily for new patient workflows
2. View patient's complete journey
3. See progress across departments
4. Report to management on flow
5. Suggest workflow optimizations

---

## 🚀 Go-Live Day

**Morning:**
- Verify system is running
- Test with first patient
- Brief staff on new interface
- Have support person on standby

**During Day:**
- Monitor patient flows
- Check for any issues
- Collect staff feedback
- Note any problems

**End of Day:**
- Review workflows created
- Get feedback from doctors
- Make quick adjustments if needed
- Plan next day improvements

---

**Ready to transform your OP workflow! 🎉**

Start using the Department Selection interface today and watch your patient routing become intelligent, automated, and trackable!
