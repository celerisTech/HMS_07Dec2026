# OP Department Workflow - API Testing & Verification Guide

## 🧪 Testing the System

This guide shows how to test the Department Workflow system before going live.

---

## ✅ Pre-Testing Checklist

**Before you start:**
- [ ] Node.js dev server running
- [ ] Database is accessible
- [ ] Have test patient ID
- [ ] Have test OP visit ID
- [ ] Have curl or Postman installed
- [ ] API endpoint is responding

---

## 🔧 Test 1: Check API Availability

### Using curl
```bash
curl -X GET http://localhost:3000/api/op/visits/test/create-department-workflow
```

### Expected Response
```json
{
  "success": true,
  "data": [
    "Diagnostics",
    "Refraction", 
    "Pharmacy",
    "Optical Store",
    "Surgical Procedure",
    "Follow-up"
  ]
}
```

### What it means
✅ API is running and responding correctly

---

## 🔧 Test 2: Get Available Departments

### Using curl
```bash
curl -X GET \
  http://localhost:3000/api/op/visits/OPV001/create-department-workflow
```

### Manual Test
1. Go to: `http://localhost:3000/op/visits`
2. Click any OP visit
3. Scroll to "Department Selection"
4. If you see 6 colored cards → API working ✅

### Expected departments
- Diagnostics (Blue)
- Refraction (Violet)
- Pharmacy (Emerald)
- Optical Store (Amber)
- Surgical Procedure (Rose)
- Follow-up (Indigo)

---

## 🔧 Test 3: Create Workflow (Single Department)

### Using curl
```bash
curl -X POST http://localhost:3000/api/op/visits/OPV001/create-department-workflow \
  -H "Content-Type: application/json" \
  -d '{
    "patientId": "P001",
    "departments": ["Diagnostics"],
    "patientName": "John Doe",
    "doctorName": "Dr. Smith"
  }'
```

### Expected Response (201 Created)
```json
{
  "success": true,
  "message": "Department workflow created successfully",
  "data": {
    "processId": "FP001",
    "processName": "OP Consultation - John Doe",
    "stageCount": 1,
    "enrollmentId": "PPF001"
  }
}
```

### Verification Steps
1. Check response is 201 (Created)
2. Check `success` is `true`
3. Check `processId` exists (non-empty string)
4. Check `stageCount` is 1

---

## 🔧 Test 4: Create Workflow (Multiple Departments)

### Using curl
```bash
curl -X POST http://localhost:3000/api/op/visits/OPV002/create-department-workflow \
  -H "Content-Type: application/json" \
  -d '{
    "patientId": "P002",
    "departments": ["Diagnostics", "Refraction", "Pharmacy"],
    "patientName": "Sarah Johnson",
    "doctorName": "Dr. Patel"
  }'
```

### Expected Response
```json
{
  "success": true,
  "message": "Department workflow created successfully",
  "data": {
    "processId": "FP002",
    "processName": "OP Consultation - Sarah Johnson",
    "stageCount": 3,
    "enrollmentId": "PPF002"
  }
}
```

### Verification Steps
1. Response is 201 (Created)
2. `success` is `true`
3. `stageCount` equals number of departments (3)
4. Patient appears in database

---

## 🔧 Test 5: Test Error Handling

### Missing patientId
```bash
curl -X POST http://localhost:3000/api/op/visits/OPV003/create-department-workflow \
  -H "Content-Type: application/json" \
  -d '{
    "departments": ["Diagnostics"]
  }'
```

### Expected Response (400 Bad Request)
```json
{
  "success": false,
  "error": "patientId is required"
}
```

### Missing departments
```bash
curl -X POST http://localhost:3000/api/op/visits/OPV003/create-department-workflow \
  -H "Content-Type: application/json" \
  -d '{
    "patientId": "P003"
  }'
```

### Expected Response
```json
{
  "success": false,
  "error": "departments array is required and must have at least one department"
}
```

### Empty departments
```bash
curl -X POST http://localhost:3000/api/op/visits/OPV003/create-department-workflow \
  -H "Content-Type: application/json" \
  -d '{
    "patientId": "P003",
    "departments": []
  }'
```

### Expected Response
```json
{
  "success": false,
  "error": "departments array is required and must have at least one department"
}
```

---

## 💾 Database Verification Queries

Run these in your MySQL client to verify data was created.

### Check FlowProcess created
```sql
SELECT * FROM flow_processes 
WHERE name LIKE 'OP Consultation%' 
ORDER BY created_at DESC 
LIMIT 1;
```

**Look for:**
- `id`: Process ID (e.g., "FP001")
- `name`: "OP Consultation - John Doe"
- `created_at`: Recent timestamp

### Check FlowStages created
```sql
SELECT * FROM flow_stages 
WHERE flow_process_id = 'FP001' 
ORDER BY stage_order;
```

**Look for:**
- One stage per selected department
- `department_id` should match order: 1=Diagnostics, 2=Refraction, etc.
- `stage_name`: Department name

### Check FlowSubStages created
```sql
SELECT * FROM flow_substages 
WHERE flow_stage_id IN 
  (SELECT id FROM flow_stages WHERE flow_process_id = 'FP001');
```

**Look for:**
- Diagnostics: 3 substages (Test Registration, Test Execution, Report Generation)
- Refraction: 3 substages (Patient Assessment, Refraction Testing, Prescription Generation)
- Pharmacy: 3 substages (Prescription Receipt, Medication Dispensing, Patient Education)

### Check FlowTasks created
```sql
SELECT * FROM flow_tasks 
WHERE flow_substage_id IN 
  (SELECT id FROM flow_substages 
   WHERE flow_stage_id IN 
    (SELECT id FROM flow_stages WHERE flow_process_id = 'FP001'));
```

**Look for:**
- Each substage has 2 tasks
- Total: 3 departments × 3 substages × 2 tasks = 18 tasks (example for Diagnostics + Refraction + Pharmacy)

### Check Patient enrollment
```sql
SELECT * FROM patient_process_flows 
WHERE process_id = 'FP001';
```

**Look for:**
- `patient_id`: Matches input patient ID
- `status`: 'ACTIVE'
- `current_stage_index`: 1 (first stage)

### Count everything
```sql
SELECT 
  (SELECT COUNT(*) FROM flow_processes WHERE name = 'OP Consultation - John Doe') as processes,
  (SELECT COUNT(*) FROM flow_stages WHERE flow_process_id = 'FP001') as stages,
  (SELECT COUNT(*) FROM flow_substages WHERE flow_stage_id IN (SELECT id FROM flow_stages WHERE flow_process_id = 'FP001')) as substages,
  (SELECT COUNT(*) FROM flow_tasks WHERE flow_substage_id IN (SELECT id FROM flow_substages WHERE flow_stage_id IN (SELECT id FROM flow_stages WHERE flow_process_id = 'FP001'))) as tasks,
  (SELECT COUNT(*) FROM patient_process_flows WHERE process_id = 'FP001') as enrollments;
```

**Expected results for 3 departments:**
```
processes  stages  substages  tasks  enrollments
1          3       9          18     1
```

---

## 🖥️ UI Testing Steps

### Test 1: Visit Department Selection
1. Go to: http://localhost:3000/op/visits
2. Click any patient's OP visit
3. Scroll to "Department Selection" section
4. Verify you see 6 colored department cards ✅

### Test 2: Select Departments
1. Click on 3 department cards (e.g., Diagnostics, Refraction, Pharmacy)
2. Verify checkmarks appear ✅
3. Verify "Selected departments" section updates below ✅
4. Verify "Create Department Workflow" button is enabled ✅

### Test 3: Create Workflow
1. Click "Create Department Workflow" button
2. Wait 2-3 seconds for processing
3. Verify success message appears ✅
4. Verify success message shows:
   - Number of departments
   - Workflow name
   - Stage count

### Test 4: Error Handling (UI)
1. Select 0 departments
2. Try to click "Create Department Workflow"
3. Button should be disabled or show error ✅

### Test 5: Multi-Department Workflow
1. Select 5+ departments
2. Click create
3. Verify all departments are processed ✅
4. Check database to confirm stages created ✅

### Test 6: Patient Tracking
1. After workflow created, note the patient ID
2. Go to: http://localhost:3000/patient-workflow
3. Search for patient ID
4. Verify workflow appears with:
   - All 3 stages visible
   - Progress % showing 0% (no tasks completed yet)
   - Department names listed

---

## 📊 Load Testing

### Test with 10 patients
```bash
#!/bin/bash
for i in {1..10}; do
  curl -X POST http://localhost:3000/api/op/visits/OPV${i}/create-department-workflow \
    -H "Content-Type: application/json" \
    -d "{
      \"patientId\": \"P${i}\",
      \"departments\": [\"Diagnostics\", \"Refraction\", \"Pharmacy\"],
      \"patientName\": \"Patient ${i}\",
      \"doctorName\": \"Dr. Smith\"
    }"
  echo "Created workflow for patient P${i}"
done
```

### Expected Results
- All 10 requests complete successfully
- Response time: < 1 second per request
- Database shows 10 new processes
- No memory leaks or errors in console

---

## 🔍 Common Issues & Solutions

### Issue: API returns 404
```
Error: Cannot find route /api/op/visits/.../create-department-workflow
```

**Solution:**
- Check file exists: `app/api/op/visits/[visitId]/create-department-workflow/route.ts`
- Check file imports are correct
- Restart dev server: `npm run dev`

### Issue: Department Selection component not showing
```
Problem: OPVisitDetails page loads but no Department Selection section visible
```

**Solution:**
- Check import exists in OPVisitDetails.tsx
- Check state variables exist (showDepartmentSelection, workflowCreated)
- Check JSX rendering code is present
- Scroll to bottom of page (may be below fold)
- Clear browser cache

### Issue: "Cannot find module" error
```
Error: Cannot find module 'opDepartmentWorkflow.service'
```

**Solution:**
- Check file exists: `lib/services/opDepartmentWorkflow.service.ts`
- Check import path is correct: `'@/lib/services/opDepartmentWorkflow.service'`
- Check TypeScript compilation
- Restart dev server

### Issue: Database error "Table doesn't exist"
```
Error: Table flow_processes doesn't exist
```

**Solution:**
- Check Prisma migrations ran: `npx prisma migrate dev`
- Check database schema is up to date
- Verify database connection string
- Check FlowProcess model exists in schema.prisma

### Issue: Workflow not appearing after creation
```
Problem: API returns success but workflow not visible in database
```

**Solution:**
- Check patient ID is correct
- Check database connection
- Run verification query: `SELECT * FROM flow_processes ORDER BY created_at DESC LIMIT 1`
- Check for database constraints or triggers
- Check server logs for errors

---

## 🚀 Quick Test Scenarios

### Scenario 1: Simple Diagnostic Workflow
```bash
# Request
curl -X POST http://localhost:3000/api/op/visits/OPV001/create-department-workflow \
  -H "Content-Type: application/json" \
  -d '{
    "patientId": "P001",
    "departments": ["Diagnostics"],
    "patientName": "Test Patient 1",
    "doctorName": "Dr. Test"
  }'

# Expected result
# ✅ 201 Created
# ✅ 1 stage created
# ✅ 1 department workflow added
# ✅ Patient enrolled
```

### Scenario 2: Eye Care Complete Workflow
```bash
# Request
curl -X POST http://localhost:3000/api/op/visits/OPV002/create-department-workflow \
  -H "Content-Type: application/json" \
  -d '{
    "patientId": "P002",
    "departments": ["Refraction", "Optical Store", "Pharmacy"],
    "patientName": "Eye Care Patient",
    "doctorName": "Dr. Eye"
  }'

# Expected result
# ✅ 201 Created
# ✅ 3 stages created
# ✅ Departments in order: Refraction (1) → Optical Store (2) → Pharmacy (3)
# ✅ Patient enrolled in 3-department workflow
```

### Scenario 3: Complete Hospital Workflow
```bash
# Request
curl -X POST http://localhost:3000/api/op/visits/OPV003/create-department-workflow \
  -H "Content-Type: application/json" \
  -d '{
    "patientId": "P003",
    "departments": ["Diagnostics", "Refraction", "Pharmacy", "Optical Store", "Surgical Procedure", "Follow-up"],
    "patientName": "Complete Care Patient",
    "doctorName": "Dr. Comprehensive"
  }'

# Expected result
# ✅ 201 Created
# ✅ 6 stages created
# ✅ All departments ordered correctly
# ✅ Patient enrolled in 6-department workflow
# ✅ Each department has correct tasks
```

---

## 📋 Testing Checklist

Run through this before going live:

### Backend ✅
- [ ] Service file exists and compiles
- [ ] API route file exists and compiles
- [ ] GET endpoint returns departments
- [ ] POST endpoint creates workflow
- [ ] Database operations work
- [ ] Error handling returns correct status codes
- [ ] Load test passes (10+ simultaneous requests)

### Frontend ✅
- [ ] Component renders in OPVisitDetails
- [ ] Department cards display correctly
- [ ] Selection/deselection works
- [ ] Form validation works
- [ ] Submit button submits to API
- [ ] Success message displays
- [ ] Error messages display
- [ ] Mobile view works

### Integration ✅
- [ ] Component integrates with OP page
- [ ] State management works
- [ ] Callbacks execute
- [ ] Toast notifications show
- [ ] Success state persists
- [ ] Page refresh maintains state

### Database ✅
- [ ] FlowProcess created
- [ ] FlowStage created per department
- [ ] FlowSubStage created
- [ ] FlowTask created
- [ ] PatientProcessFlow created
- [ ] All records linked correctly
- [ ] No orphaned records

### Workflow ✅
- [ ] Patient auto-enrolled
- [ ] Progress tracking works
- [ ] Departments see patient in queue
- [ ] Task progression works
- [ ] Completion tracking works

### Staff Experience ✅
- [ ] Doctor can select departments easily
- [ ] No confusion about interface
- [ ] Workflow created in < 5 seconds
- [ ] Staff understand tracking
- [ ] Error messages are clear

---

## 🎯 Go-Live Testing Plan

### Day Before
- Run all verification queries
- Test with 10 patient workflows
- Verify all departments can see tasks
- Brief IT support team

### Morning Of
- Test first live workflow
- Monitor system performance
- Check database for issues
- Have rollback plan ready

### During Day
- Monitor workflows created
- Track performance metrics
- Gather staff feedback
- Note any issues

### End Of Day
- Summary of workflows created
- Performance metrics
- Staff feedback summary
- Plan improvements

---

## 📞 Support Contacts

If you encounter issues:

1. **Check logs first:**
   ```bash
   # Server logs
   tail -f ~/.pm2/logs/app-error.log
   
   # Browser console
   Press F12 → Console tab
   ```

2. **Run verification queries** (see Database section above)

3. **Test with curl** to isolate frontend vs backend issues

4. **Contact developer with:**
   - Error message (exact text)
   - Steps to reproduce
   - Screenshot or curl command
   - Browser/database info
   - Recent changes made

---

**Happy testing! 🎉 Your Department Workflow system is ready to go live!**
