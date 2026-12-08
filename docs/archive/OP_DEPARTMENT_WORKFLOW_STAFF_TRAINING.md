# OP Department Workflow - Staff Training Guide

## 👋 Welcome to the New Department Workflow System!

This guide will train you on the new way doctors route patients to departments during OP consultations.

---

## 📘 What's Changing?

### Old System
```
Doctor completes consultation
    ↓
Doctor sends patient to ONE page: "Route Patient"
    ↓
Doctor manually clicks fixed station (Refraction/Pharmacy/etc.)
    ↓
Patient physically routed, no tracking
    ↓
No visibility if patient goes to wrong place
```

### New System
```
Doctor completes consultation
    ↓
Doctor selects ALL departments patient needs (e.g., Refraction + Pharmacy)
    ↓
System automatically creates complete workflow with:
  - One stage per department (in order)
  - All tasks/steps within each stage
  - Automatic patient tracking
    ↓
Patient flows through departments automatically
    ↓
Management sees real-time progress!
```

---

## 👨‍⚕️ For Doctors

### Your Workflow (Step-by-Step)

#### Step 1: Open Patient's OP Visit
```
Path: Dashboard → OP Visits → Select patient
```

#### Step 2: Conduct Consultation
- Fill chief complaint
- Examine patient
- Diagnose condition
- Add any diagnostics if needed

#### Step 3: Review Diagnosis Summary
- Review what you found
- Make sure everything is documented

#### Step 4: Select Departments
```
👇 Scroll down to "Department Selection"
```

**You'll see 6 colored cards:**
- 🔬 Diagnostics (Lab, imaging)
- 👁️ Refraction (Eye testing)
- 💊 Pharmacy (Medications)
- 👓 Optical Store (Eyeglasses)
- ⚕️ Surgical Procedure (Minor surgery)
- ↩️ Follow-up (Post-treatment check)

#### Step 5: Choose Departments
**Click each card for departments patient needs.**

Examples:
- Eye patient: Click ➜ Refraction ➜ Optical Store ➜ Pharmacy
- Lab patient: Click ➜ Diagnostics ➜ Follow-up
- Post-surgery: Click ➜ Surgical Procedure ➜ Follow-up

#### Step 6: Verify Selection
```
You'll see:
"Selected departments (3): ✓ Refraction ✓ Optical Store ✓ Pharmacy"
```

#### Step 7: Click "Create Department Workflow"
- Processing takes 2-3 seconds
- Do NOT click again while processing

#### Step 8: See Success
```
✅ Workflow Created
   Workflow: OP Consultation - John Doe
   Stages: 3
   Departments: Refraction, Optical Store, Pharmacy
```

✅ **DONE!** Patient is now automatically routed.

### Tips for Doctors

| Situation | Action | Result |
|-----------|--------|--------|
| Eye patient | Refraction + Optical + Follow-up | Patient buys glasses + checkup |
| Diabetic checkup | Diagnostics + Follow-up | Full labs + results discussion |
| Cataract surgery | Surgical + Follow-up | Main procedure + post-care |
| General checkup | Diagnostics only | Just labs, no other departments |
| Complex case | All 6 departments | Complete workup |

### What NOT to Do
❌ Don't skip department selection
❌ Don't select departments patient doesn't need
❌ Don't click Create multiple times
❌ Don't assume patient will be routed manually

---

## 👩‍⚕️ For Nursing Staff / Admission

### Your Role

You **do NOT need to do anything** except:

1. **Give patient to department staff**
   - "Patient has Diagnostics workflow"
   - Point to counter/area
   - They'll have instructions on screen

2. **Answer questions**
   - "Which department next?"
   - "Just follow the workflow on the screen"
   - "Your route is: Diagnostics → Refraction → Pharmacy"

3. **Track patient progress**
   - If asked by patient: "You're in stage X of Y"
   - If asked by management: Check patient tracking system

### What's Different from Old System

| Old | New |
|-----|-----|
| Manual routing | Automatic routing |
| No tracking | Real-time tracking |
| Nurse decides | Doctor decides |
| One stop at a time | Multiple stops at once |
| Take patient to counter | Patient knows where to go |

### Questions? Answer With...

**Q**: "Which department do I go to?"
**A**: "Check your patient card/receipt. It shows: [Department 1] → [Department 2] → etc."

**Q**: "Can I skip a department?"
**A**: "No, doctor ordered all of them. The workflow will track your progress."

**Q**: "Where do I wait?"
**A**: "Each department has a waiting area. They'll call you when ready."

**Q**: "How long will this take?"
**A**: "Depends on departments. Usually 1-3 hours total."

---

## 👥 For Department Staff (Diagnostics, Pharmacy, etc.)

### Your Changes

#### Before
```
Patients come randomly
No clear order
Don't know what each patient needs
Have to ask patients
```

#### After
```
Patients arrive in workflow order
Clear queue on your screen
Each patient has task list
Know exactly what to do
System tracks progress
```

### Your New Dashboard

```
YOU SEE THIS IN YOUR DEPARTMENT:
┌─────────────────────────────────────┐
│ DIAGNOSTICS QUEUE                   │
├─────────────────────────────────────┤
│ 1. John Doe                         │
│    Tasks: Registration, Testing,    │
│    Report (In Progress)             │
│                                     │
│ 2. Sarah Johnson                    │
│    Tasks: Registration (Waiting)    │
│                                     │
│ 3. Ahmed Ali                        │
│    Tasks: Registration (Waiting)    │
└─────────────────────────────────────┘
```

### Your Workflow

**Step 1: Receive Patient**
```
Patient arrives with:
- Hospital receipt showing your department
- Task list (what needs to be done)
- Previous stage completion mark
```

**Step 2: Check System**
- Scan patient ID or receipt
- See tasks assigned by workflow
- Note any special requirements

**Step 3: Execute Tasks**
According to workflow, you do:
- Task 1: [Specific action]
- Task 2: [Specific action]
- Task 3: [Specific action]

**Example for Diagnostics:**
```
1. Test Registration (patient data entry)
2. Test Execution (actual testing)
3. Report Generation (results sheet)
```

**Step 4: Mark Complete**
- Check off each task as done
- System auto-tracks time
- Notifies next department (if any)

**Step 5: Send to Next Department**
- If patient has more departments → give them next route
- If last department → patient done ✓

### Advantages for You

✅ Clear workflow
✅ No asking "what does this patient need?"
✅ Tasks organized
✅ Time is tracked (good for reporting)
✅ Progress monitored
✅ Easier staffing (know who's coming)
✅ Better patient care (nothing missed)

### New Metrics You'll See

Management will now track:
- Time per patient in your department
- Tasks completed per day
- Queue length
- Patient satisfaction per department
- Bottlenecks and delays

---

## 📊 For Department Managers

### Daily Tasks

#### Morning
```
1. Check dashboard: /patient-workflow
2. See today's scheduled workflows
3. Note how many patients coming to your department
4. Plan staff accordingly
```

#### During Day
```
1. Monitor patient flow
2. Note any bottlenecks
3. Help staff when stuck
4. Keep workflow moving
```

#### End of Day
```
1. Check completion rate
2. Note any issues
3. Log findings
4. Plan improvements
```

### Key Metrics to Track

| Metric | What It Means | Action If High |
|--------|--------------|----------------|
| Queue Time | Patients waiting | Add staff |
| Task Time | Time per task | Review process |
| Stage Time | Time in your department | Add resources |
| Incomplete Tasks | Tasks not done | Training needed |
| Patient Feedback | Satisfaction | Investigation |

### Reports to Generate

**Daily Report:**
```
Date: 1/15/2024
Department: Diagnostics

Patients Processed: 24
Avg Queue Time: 15 min
Avg Task Time: 40 min
Tasks Completed: 72/72 (100%)
Issues Noted: None
Staff Utilization: 95%
```

**Weekly Report:**
```
Total Workflows: 147
Total Stages: 304
Completion Rate: 99.2%
Bottleneck: Pharmacy (avg 50 min)
Recommendation: Add 1 pharmacist
```

---

## 🏥 For Hospital Management

### Strategic Overview

#### What Changed
```
BEFORE:
- Manual patient routing
- No real-time data
- Random order
- Difficult scheduling

AFTER:
- Intelligent routing
- Real-time tracking
- Predictable flow
- Easy scheduling
```

#### Key Benefits

1. **Better Patient Experience**
   - No confusion about where to go
   - Clear workflow
   - Faster processing

2. **Better Staff Efficiency**
   - Know what's coming
   - Plan resources
   - Fill slow times

3. **Better Data**
   - Track everything
   - Find bottlenecks
   - Optimize processes

4. **Better Outcomes**
   - Nothing gets missed
   - All tasks tracked
   - Better results

#### Monitoring Dashboard

Access: `/admin/workflow-analytics`

You can see:
- Real-time patient count by department
- Average time per stage
- Workflow completion rates
- Peak hours
- Resource utilization
- Patient satisfaction

#### Using Data for Decisions

```
IF queue time > 30 min
  THEN: May need more staff or resources

IF completion rate < 95%
  THEN: Training or process improvement needed

IF peak hours are 10-12am
  THEN: Schedule more staff then

IF Pharmacy is slowest
  THEN: May need to add pharmacist
```

---

## ⚡ Quick Reference Cards

### Doctor's Quick Start
```
1. Consult patient
2. Scroll to "Department Selection"
3. Click departments needed (e.g., 🔬 + 👓 + 💊)
4. Click "Create Department Workflow"
5. Done! Patient auto-routed
```

### Staff's Quick Start
```
1. Patient arrives
2. Check receipt/card for their departments
3. Do your tasks per workflow
4. Mark tasks complete in system
5. Send patient to next department (if any)
```

### Manager's Quick Start
```
1. Check /patient-workflow dashboard
2. See patients and progress
3. Monitor queue times
4. Adjust staff as needed
5. Generate reports
```

---

## 🎓 Understanding Department Workflows

### Diagnostics Flow
```
┌─ STAGE: Diagnostics ─────────────────┐
├─ SUB-STAGE 1: Test Registration     │
│  - Collect patient info             │
│  - Verify insurance                 │
│  - Document history                 │
├─ SUB-STAGE 2: Test Execution        │
│  - Run blood tests                  │
│  - Perform imaging                  │
│  - Conduct examinations             │
├─ SUB-STAGE 3: Report Generation     │
│  - Analyze results                  │
│  - Generate reports                 │
│  - Doctor reviews                   │
└─────────────────────────────────────┘
Duration: ~60 minutes
```

### Refraction Flow
```
┌─ STAGE: Refraction ──────────────────┐
├─ SUB-STAGE 1: Patient Assessment    │
│  - Take history                     │
│  - Initial exam                     │
├─ SUB-STAGE 2: Refraction Testing    │
│  - Equipment setup                  │
│  - Testing procedure                │
│  - Record measurements              │
├─ SUB-STAGE 3: Prescription Gen.     │
│  - Generate prescription            │
│  - Counsel patient                  │
│  - Give records                     │
└─────────────────────────────────────┘
Duration: ~30 minutes
```

### Pharmacy Flow
```
┌─ STAGE: Pharmacy ────────────────────┐
├─ SUB-STAGE 1: Prescription Receipt  │
│  - Verify prescription              │
│  - Check interactions               │
│  - Confirm allergies                │
├─ SUB-STAGE 2: Medication Dispensing │
│  - Pick medications                 │
│  - Verify quantities                │
│  - Label bottles                    │
├─ SUB-STAGE 3: Patient Education    │
│  - Explain usage                    │
│  - Side effects info                │
│  - Give instructions                │
└─────────────────────────────────────┘
Duration: ~20 minutes
```

---

## 🆘 Troubleshooting

### Problem: "I don't see Department Selection"
**Check:**
- Are you on OP Visit page? (Not list)
- Scroll down to bottom of page?
- Is page fully loaded (no loading spinner)?
- Browser up to date?

**Fix:** Refresh page (F5), try different browser

### Problem: "Workflow creation failed"
**Check:**
- Internet connection active
- At least 1 department selected
- Patient is valid (exists in system)
- API endpoint responding

**Fix:** Try again, refresh page, contact IT

### Problem: "Patient not showing in workflow"
**Check:**
- Workflow created successfully (saw confirmation)?
- Patient ID is correct?
- Refresh patient workflow page?
- Check database (IT team)

**Fix:** Contact IT with patient ID and timestamp

### Problem: "Department doesn't see patient"
**Check:**
- Patient has task for that department?
- Department checking correct workflow system?
- Patient completing tasks?

**Fix:** Contact supervisor or IT

---

## 📞 Getting Help

### IT Support
**For technical issues:**
- Error messages
- System crashes
- Database problems
- API errors

**Contact:** IT Help Desk
**Phone:** [Your IT number]
**Email:** [Your IT email]

### Department Manager
**For workflow issues:**
- Patient not progressing
- Task confusion
- Staff training
- Process questions

**Contact:** Your Department Manager

### Admin
**For system changes:**
- Adding new departments
- Modifying templates
- Workflow rules
- Policy changes

**Contact:** Hospital Admin/IT Director

---

## 📋 Training Completion Checklist

Mark these off as you complete training:

### For Doctors ✓
- [ ] Understand old vs new system
- [ ] Can find Department Selection
- [ ] Can select multiple departments
- [ ] Know how to create workflow
- [ ] Understand task assignment

### For Staff ✓
- [ ] Understand new system works
- [ ] Know your department's tasks
- [ ] Can read workflow assignments
- [ ] Know how to mark tasks complete
- [ ] Know where next department is

### For Managers ✓
- [ ] Can access dashboard
- [ ] Can read patient flow data
- [ ] Know key metrics
- [ ] Can generate reports
- [ ] Know troubleshooting contacts

---

## 🎯 Success Metrics

We'll measure success by:

| Metric | Goal | How to Improve |
|--------|------|----------------|
| Workflow creation time | < 5 min | Staff training |
| Patient wait time | < 15 min | Resource planning |
| Task completion rate | > 98% | Process review |
| Patient satisfaction | > 90% | Staff feedback |
| Staff confidence | High | Training sessions |

---

## 🎓 Department-Specific Training

### If You Work in Diagnostics
- Tasks: Registration → Testing → Reporting
- Key skill: Careful patient data entry
- Metric: Accuracy of results
- Training: Lab procedures review

### If You Work in Refraction
- Tasks: Assessment → Testing → Prescription
- Key skill: Precise measurements
- Metric: Patient satisfaction with vision
- Training: Equipment calibration

### If You Work in Pharmacy
- Tasks: Receipt → Dispensing → Education
- Key skill: Medication knowledge
- Metric: Patient understanding
- Training: Drug interactions review

### If You Work in Optical Store
- Tasks: Selection → Fitting → Delivery
- Key skill: Customer service
- Metric: Customer satisfaction
- Training: Frame sizing techniques

---

## Next Steps

1. **Read this guide** - Done! ✓
2. **Attend live training** - [Schedule TBD]
3. **Watch demo video** - [Link TBD]
4. **Shadow mentor for 1 day** - [Arrange with manager]
5. **Process first patient** - With supervisor
6. **Process 10 patients independently** - Supervisor checks
7. **Certified!** - You're ready

---

## Contact Information

**Email:** [hospital-it@yourhospital.com]
**Phone:** [Your IT Help Desk Number]
**Hours:** 8am - 6pm, Monday-Saturday

**Or see:** Your Department Manager

---

## 📅 Transition Timeline

- **Jan 15**: System launch
- **Jan 15-17**: All staff training
- **Jan 15-20**: Pilot with 5 patients/day
- **Jan 20-25**: Ramp to 20 patients/day
- **Jan 25+**: Full operation

---

**Welcome to the new system! We're excited to move forward together. 🎉**

**Questions? Ask your manager or contact IT support!**
