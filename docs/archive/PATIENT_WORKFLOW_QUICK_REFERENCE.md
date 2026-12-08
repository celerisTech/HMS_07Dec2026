# Patient Workflow Quick Reference

## 🌐 Page URLs

| Page | URL | Purpose |
|------|-----|---------|
| **Process Workflows** | http://localhost:3000/process-flow | Create and manage workflow processes |
| **Enroll Patients** | http://localhost:3000/patient-workflow-enrollment | Link patients to workflows |
| **Track Progress** | http://localhost:3000/patient-workflow?patientId=P001 | View patient progress through workflow |

## 📂 File Locations

### Service Layer
- `lib/services/patientWorkflowService.ts` - Patient workflow business logic (310 lines)

### API Routes
- `app/api/patient-workflow/enroll/route.ts` - POST enroll patient
- `app/api/patient-workflow/patient/[patientId]/route.ts` - GET patient workflows
- `app/api/patient-workflow/progress/[patientId]/[processId]/route.ts` - GET progress data
- `app/api/patient-workflow/complete-task/route.ts` - POST complete task / GET completed tasks
- `app/api/patient-workflow/next-stage/route.ts` - POST advance to next stage

### Components
- `app/components/process-flow/PatientWorkflow.tsx` - Progress tracking component (300 lines)
- `app/patient-workflow/page.tsx` - Tracking page
- `app/patient-workflow-enrollment/page.tsx` - Enrollment page (500 lines)

### Database
- `prisma/schema.prisma` - Schema with PatientProcessFlow and PatientTaskCompletion tables

### Documentation
- `PATIENT_WORKFLOW_INTEGRATION_GUIDE.md` - Complete setup and usage guide (400+ lines)
- `PATIENT_WORKFLOW_IMPLEMENTATION_SUMMARY.md` - Technical summary with code examples
- `PATIENT_WORKFLOW_QUICK_REFERENCE.md` - This file

### Testing
- `test-patient-workflow.js` - Integration test script

---

## 🔌 API Quick Reference

### 1. Enroll Patient
```bash
curl -X POST http://localhost:3000/api/patient-workflow/enroll \
  -H "Content-Type: application/json" \
  -d '{
    "patientId": "P001",
    "processId": "process-uuid"
  }'
```

### 2. Get Patient's Workflows
```bash
curl http://localhost:3000/api/patient-workflow/patient/P001
```

### 3. Get Progress Detail
```bash
curl http://localhost:3000/api/patient-workflow/progress/P001/process-uuid
```

### 4. Complete Task
```bash
curl -X POST http://localhost:3000/api/patient-workflow/complete-task \
  -H "Content-Type: application/json" \
  -d '{
    "patientId": "P001",
    "taskId": "task-uuid",
    "completedBy": "Dr. John Smith",
    "notes": "Verification complete"
  }'
```

### 5. Get Completed Tasks in Sub-stage
```bash
curl "http://localhost:3000/api/patient-workflow/complete-task?patientId=P001&substageId=substage-uuid"
```

### 6. Move to Next Stage
```bash
curl -X POST http://localhost:3000/api/patient-workflow/next-stage \
  -H "Content-Type: application/json" \
  -d '{
    "patientId": "P001",
    "processId": "process-uuid"
  }'
```

---

## 🧪 Testing Checklist

- [ ] Server running: `npm run dev`
- [ ] Database migrated: `npx prisma db push` (already done)
- [ ] Create test process in `/process-flow`
- [ ] Navigate to `/patient-workflow-enrollment`
- [ ] Search for test patient (or create one first)
- [ ] Enroll patient in test process
- [ ] Verify in "Active Workflows" section
- [ ] Navigate to `/patient-workflow?patientId=PATIENT_ID`
- [ ] See workflow listed with 0% progress
- [ ] API test: `node test-patient-workflow.js`

---

## 🛠️ Integration Checklist

- [ ] Add PatientWorkflow component to patient detail page
- [ ] Add auto-enrollment when patient admitted
- [ ] Create workflow templates for common processes
- [ ] Set up staff training on new system
- [ ] Configure notifications on stage completion
- [ ] Create admin dashboard with metrics
- [ ] Set up mobile app integration

---

## 📊 Data Model Quick View

### PatientProcessFlow
```
id: UUID (primary)
patientId: FK → Patient
processId: FK → FlowProcess
status: enum (active, completed, paused)
currentStageId: FK → FlowStage
startedAt: datetime
completedAt: datetime (nullable)
createdAt: datetime
updatedAt: datetime

Unique: (patientId, processId)
```

### PatientTaskCompletion
```
id: UUID (primary)
patientId: FK → Patient
taskId: FK → FlowTask
completedBy: string (who completed)
notes: text (optional context)
completedAt: datetime
createdAt: datetime

Unique: (patientId, taskId)
```

---

## 🎯 Common Workflows

### Workflow 1: Admit New Patient
1. Create patient in system (if not exists)
2. Go to `/patient-workflow-enrollment`
3. Search by ID or phone
4. Click "Load Patient"
5. Select "Patient Admission" workflow
6. Click "Enroll Patient"
→ Patient now in Registration stage

### Workflow 2: Track Patient Progress
1. After patient enrolled
2. Go to `/patient-workflow?patientId=P001`
3. Select workflow from list
4. View: current stage, % complete, task breakdown
5. See completed tasks with who did it and when

### Workflow 3: Mark Task Complete
1. Staff member completes task
2. Call API: `POST /api/patient-workflow/complete-task`
3. Include: patientId, taskId, completedBy, notes
4. Progress updates automatically

### Workflow 4: Advance to Next Stage
1. All current stage tasks complete
2. Call API: `POST /api/patient-workflow/next-stage`
3. Include: patientId, processId
4. Patient moves to next stage
5. New stage tasks now available

---

## 🐛 Troubleshooting

| Issue | Solution |
|-------|----------|
| Page shows 404 | Ensure dev server running: `npm run dev` |
| "Patient not found" | Verify patient ID exists in database |
| "No workflows available" | Create workflow processes in `/process-flow` first |
| Button disabled | Ensure patient is selected and process chosen |
| Progress at 0% | No tasks completed yet, progress updates after first task |
| Can't move to next stage | Check all required tasks completed in current stage |
| API error 409 | Patient already enrolled in that process |
| API error 404 | Patient, process, task, or enrollment not found |

---

## 📞 Support Resources

| Item | Location |
|------|----------|
| Full Integration Guide | `PATIENT_WORKFLOW_INTEGRATION_GUIDE.md` |
| Technical Details | `PATIENT_WORKFLOW_IMPLEMENTATION_SUMMARY.md` |
| Database Schema | `prisma/schema.prisma` |
| Service Implementation | `lib/services/patientWorkflowService.ts` |
| Code Examples | See API section above |

---

## ✅ Verification Checklist

Run these to verify setup:
```bash
# 1. Check dev server
npm run dev

# 2. Test APIs in new terminal
node test-patient-workflow.js

# 3. Visit pages
open http://localhost:3000/process-flow
open http://localhost:3000/patient-workflow-enrollment
open http://localhost:3000/patient-workflow?patientId=P001  # Using valid patient ID
```

---

## 🎉 You're All Set!

Patient workflow integration is complete and ready for:
- Creating workflow processes
- Enrolling patients
- Tracking progress
- Marking task completion
- Advancing through stages

Start with the Process Flow page to create your first workflow! 🚀
