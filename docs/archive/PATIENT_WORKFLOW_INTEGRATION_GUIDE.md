# Patient Workflow Integration Guide

## Overview

This guide explains how to use the **Patient Workflow Tracking System** to link hospital workflows to patient records and monitor their progress through diagnostic, surgical, or admission processes.

## Features

### 1. **Patient Workflow Enrollment**
- Link patients to predefined workflow processes
- Each patient can be enrolled in multiple processes
- Automatic assignment to first stage upon enrollment
- Workflow status tracking (active, completed, paused)

### 2. **Progress Tracking**
- Real-time progress calculation per patient per workflow
- Stage-by-stage completion percentage
- Task completion tracking with timestamps
- Completed task details (who completed, when, notes)

### 3. **Task Completion**
- Mark individual tasks as complete
- Capture who completed the task and when
- Optional completion notes for context
- Automatic progress recalculation

### 4. **Stage Advancement**
- Move patient to next stage when stage tasks are complete
- Single-click stage advancement
- Automatic status update to "completed" when all stages done
- Prevents premature stage advancement

---

## Setup Instructions

### Step 1: Create Workflow Processes

Before you can enroll patients, you need to create workflow processes:

1. **Navigate** to `http://localhost:3000/process-flow`
2. **Click** "+ Add Process" button
3. **Enter** process details:
   - **Name:** e.g., "Patient Admission Workflow"
   - **Description:** Purpose of the workflow
4. **Add Stages** (click on process):
   - **Name:** e.g., "Registration", "Medical Intake", "Billing"
   - **Order:** Sequence of stages
5. **Add Sub-stages** (click on stage):
   - **Name:** e.g., "ID Verification", "Insurance Check"
6. **Add Tasks** (click on sub-stage):
   - **Name:** Task to complete
   - **Department:** Responsible department
   - **Employees:** Required staff count
   - **Items:** Hospital items/supplies needed
   - **Manpower:** Estimated hours

**Example Workflow Structure:**
```
Patient Admission Workflow
├─ Stage 1: Registration (Order: 1)
│  ├─ Sub-stage: ID Verification
│  │  ├─ Task: Collect ID documents
│  │  └─ Task: Verify identity
│  └─ Sub-stage: Insurance Check
│     ├─ Task: Gather insurance docs
│     └─ Task: Verify coverage
├─ Stage 2: Medical Intake (Order: 2)
│  ├─ Sub-stage: Vital Signs
│  │  ├─ Task: Check blood pressure
│  │  ├─ Task: Check temperature
│  │  └─ Task: Check heart rate
│  └─ Sub-stage: Medical History
│     ├─ Task: Gather medical history
│     └─ Task: Review allergies
└─ Stage 3: Billing (Order: 3)
   └─ Sub-stage: Payment Setup
      ├─ Task: Calculate fees
      └─ Task: Set payment plan
```

### Step 2: Enroll Patients in Workflows

1. **Navigate** to `http://localhost:3000/patient-workflow-enrollment`
2. **Search Patient**:
   - Enter patient ID (e.g., "P001") or phone number
   - Click "Load Patient"
3. **Select Workflow**: Choose the process from dropdown
4. **Click** "Enroll Patient"
5. **Confirm**: Patient now appears in "Active Workflows"

**Result:**
- Patient starts at Stage 1
- All tasks in Stage 1 are available for completion
- Progress shows 0% until first task is completed

### Step 3: Track Patient Progress

1. **Navigate** to `http://localhost:3000/patient-workflow?patientId=P001`
2. **View Workflows**: List shows patient's active processes
3. **Check Progress**:
   - **Overall Progress Bar**: Percentage complete across all stages
   - **Stage Breakdown**: Each stage with task counts (e.g., "2/5 tasks")
   - **Completed Tasks**: Shows which tasks are done and by whom

### Step 4: Complete Tasks

**Via API (for staff completing tasks):**
```bash
curl -X POST http://localhost:3000/api/patient-workflow/complete-task \
  -H "Content-Type: application/json" \
  -d '{
    "patientId": "P001",
    "taskId": "task-uuid-here",
    "completedBy": "Dr. John Smith",
    "notes": "ID verified successfully"
  }'
```

**Via PatientWorkflow Component:**
1. Navigate to `http://localhost:3000/patient-workflow?patientId=P001`
2. See list of pending tasks in current stage
3. View completed tasks with completion details
4. (When UI updated) Click "Complete" on task

### Step 5: Advance to Next Stage

**Conditions:**
- Patient must complete required tasks in current stage (not all tasks, just required ones)
- Stage must not be the final stage

**How to Advance:**
1. Navigate to `http://localhost:3000/patient-workflow?patientId=P001`
2. Click "Move to Next Stage" button
3. System validates completion and advances:
   - Patient moves to next stage
   - New stage tasks become available
   - Progress percentage updates

---

## API Reference

### Enroll Patient in Process
```
POST /api/patient-workflow/enroll
Content-Type: application/json

{
  "patientId": "P001",
  "processId": "process-uuid"
}

Response:
{
  "success": true,
  "data": {
    "id": "enrollment-id",
    "patientId": "P001",
    "processId": "process-uuid",
    "status": "active",
    "currentStageId": "first-stage-id",
    "startedAt": "2024-01-15T10:30:00Z"
  }
}
```

### Get Patient's Active Workflows
```
GET /api/patient-workflow/patient/{patientId}

Response:
{
  "success": true,
  "data": [
    {
      "id": "enrollment-id",
      "processId": "uuid",
      "process": {
        "id": "uuid",
        "name": "Patient Admission",
        "description": "..."
      },
      "status": "active",
      "currentStageId": "uuid",
      "startedAt": "2024-01-15T10:30:00Z"
    }
  ]
}
```

### Get Patient Progress
```
GET /api/patient-workflow/progress/{patientId}/{processId}

Response:
{
  "success": true,
  "data": {
    "patientId": "P001",
    "processId": "process-uuid",
    "processName": "Patient Admission",
    "currentStage": "Registration",
    "overallProgress": 65,
    "stageProgress": [
      {
        "stageId": "uuid",
        "stageName": "Registration",
        "order": 1,
        "completedTasks": 3,
        "totalTasks": 5,
        "completion": 60
      },
      {
        "stageId": "uuid",
        "stageName": "Medical Intake",
        "order": 2,
        "completedTasks": 2,
        "totalTasks": 4,
        "completion": 50
      }
    ],
    "completedTasks": [
      {
        "id": "task-id",
        "taskName": "Collect ID documents",
        "completedAt": "2024-01-15T10:45:00Z",
        "completedBy": "Admin Staff"
      }
    ]
  }
}
```

### Complete Task
```
POST /api/patient-workflow/complete-task
Content-Type: application/json

{
  "patientId": "P001",
  "taskId": "task-uuid",
  "completedBy": "Dr. John Smith",
  "notes": "Verification complete"
}

Response:
{
  "success": true,
  "data": {
    "id": "completion-id",
    "patientId": "P001",
    "taskId": "task-uuid",
    "completedAt": "2024-01-15T10:50:00Z",
    "completedBy": "Dr. John Smith"
  }
}
```

### Move to Next Stage
```
POST /api/patient-workflow/next-stage
Content-Type: application/json

{
  "patientId": "P001",
  "processId": "process-uuid"
}

Response:
{
  "success": true,
  "data": {
    "patientId": "P001",
    "processId": "process-uuid",
    "newStageId": "next-stage-uuid",
    "stageName": "Medical Intake",
    "message": "Patient advanced to Medical Intake stage"
  }
}
```

---

## User Workflows

### For Admission Staff

1. **When patient arrives:**
   - Go to Enrollment page
   - Search for patient ID or phone
   - Enroll in "Patient Admission Workflow"
   - Patient now shows in active workflows

2. **During admission:**
   - Mark tasks complete as staff performs them
   - Add notes on task completion (e.g., "Insurance verified for $5000")
   - View real-time progress

3. **Next stage:**
   - Once Registration stage complete
   - Click "Move to Next Stage"
   - Patient moves to Medical Intake
   - Medical team now sees pending tasks

### For Management

1. **View patient progress:**
   - Go to Patient Workflow Tracking page
   - See which stage patient is in
   - View stage-by-stage completion %
   - Identify bottlenecks (stages with low completion)

2. **Monitor workflow metrics:**
   - Overall progress across all patients
   - Time spent in each stage
   - Task completion rates

3. **Generate reports:**
   - Track admission turnaround time
   - Identify delayed workflows
   - Measure departmental efficiency

---

## Database Schema

### PatientProcessFlow Table
```sql
CREATE TABLE `patient_process_flows` (
  `id` VARCHAR(191) PRIMARY KEY,
  `patientId` VARCHAR(191) NOT NULL,
  `processId` VARCHAR(191) NOT NULL,
  `status` ENUM('active', 'completed', 'paused') DEFAULT 'active',
  `currentStageId` VARCHAR(191) NULL,
  `startedAt` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `completedAt` DATETIME NULL,
  `createdAt` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updatedAt` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  
  UNIQUE KEY `unique_patient_process` (`patientId`, `processId`),
  FOREIGN KEY (`patientId`) REFERENCES `patients` (`id`) ON DELETE CASCADE,
  FOREIGN KEY (`processId`) REFERENCES `flow_processes` (`id`) ON DELETE CASCADE,
  FOREIGN KEY (`currentStageId`) REFERENCES `flow_stages` (`id`) ON DELETE SET NULL,
  
  INDEX `idx_patient` (`patientId`),
  INDEX `idx_process` (`processId`),
  INDEX `idx_status` (`status`)
);
```

### PatientTaskCompletion Table
```sql
CREATE TABLE `patient_task_completions` (
  `id` VARCHAR(191) PRIMARY KEY,
  `patientId` VARCHAR(191) NOT NULL,
  `taskId` VARCHAR(191) NOT NULL,
  `completedBy` VARCHAR(191) NOT NULL,
  `notes` TEXT NULL,
  `completedAt` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `createdAt` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  
  UNIQUE KEY `unique_patient_task` (`patientId`, `taskId`),
  FOREIGN KEY (`patientId`) REFERENCES `patients` (`id`) ON DELETE CASCADE,
  FOREIGN KEY (`taskId`) REFERENCES `flow_tasks` (`id`) ON DELETE CASCADE,
  
  INDEX `idx_patient` (`patientId`),
  INDEX `idx_task` (`taskId`),
  INDEX `idx_completed_at` (`completedAt`)
);
```

---

## Troubleshooting

### Patient Not Found
- **Issue**: Search returns "Patient not found"
- **Solution**: Verify patient ID exists in system. Check with admin if patient was created.

### No Workflows Available
- **Issue**: "No workflow processes available" message
- **Solution**: 
  1. Go to `/process-flow`
  2. Create a workflow process with stages and tasks
  3. Return to enrollment page

### Can't Move to Next Stage
- **Issue**: "Move to Next Stage" button disabled
- **Solution**: 
  - Ensure all required tasks in current stage are marked complete
  - Check that stage is not the final stage
  - Verify patient enrollment status

### Progress Not Updating
- **Issue**: Task marked complete but progress not changing
- **Solution**:
  - Refresh the page
  - Check API response for errors
  - Verify task actually saved in database

### Task Already Marked Complete
- **Issue**: Can't mark same task complete twice
- **Solution**: Each patient can only complete a task once (by design). This is correct behavior.

---

## Integration with Existing Features

### Linking to Patient Records
To add workflow tracking to existing patient pages:

```tsx
import PatientWorkflow from '@/app/components/process-flow/PatientWorkflow';

export default function PatientDetailsPage({ patientId }) {
  return (
    <div>
      <PatientInfo id={patientId} />
      <PatientWorkflow patientId={patientId} patientName={patientName} />
    </div>
  );
}
```

### Adding to Admission Page
When patient is admitted, automatically enroll them:

```tsx
const handleAdmission = async (patientId) => {
  // Existing admission logic...
  
  // Enroll in admission workflow
  await axios.post('/api/patient-workflow/enroll', {
    patientId,
    processId: 'admission-workflow-uuid'
  });
};
```

### Adding to Dashboard
Show workflow metrics on admin dashboard:

```tsx
API Endpoints to display:
- GET /api/patient-workflow/patient/{patientId} - Current workflows
- GET /api/patient-workflow/progress/{patientId}/{processId} - Progress details
- Aggregate these across patients for hospital-wide metrics
```

---

## Best Practices

1. **Create Reusable Workflows**
   - Design generic workflows that apply to common scenarios
   - Example: "Emergency Admission", "Planned Surgery", "Diagnostic"
   - Reuse across multiple patients

2. **Track Responsible Staff**
   - Always capture who completed tasks
   - Helps with audit trails and accountability
   - Useful for performance metrics

3. **Use Meaningful Task Names**
   - Clear, specific task descriptions
   - Example: ✓ "Verify patient ID" ✗ "Check ID"
   - Helps staff understand expectations

4. **Add Contextual Notes**
   - Use notes field when completing tasks
   - Example: "Insurance verified through XYZ provider"
   - Valuable for medical records and follow-up

5. **Regular Progress Monitoring**
   - Check workflow metrics daily
   - Identify and resolve bottlenecks quickly
   - Improve turnaround times

6. **Workflow Refinement**
   - Gather feedback from staff on workflow effectiveness
   - Adjust stages/tasks based on actual process
   - Archive outdated workflows

---

## File Locations

- **Main Page**: `/app/patient-workflow/page.tsx`
- **Enrollment Page**: `/app/patient-workflow-enrollment/page.tsx`
- **Component**: `/app/components/process-flow/PatientWorkflow.tsx`
- **Service**: `/lib/services/patientWorkflowService.ts`
- **API Routes**: `/app/api/patient-workflow/`

---

## Next Steps

1. ✅ Create workflow processes in Process Flow module
2. ✅ Enroll test patients using enrollment page
3. ✅ Mark tasks complete using API or UI
4. ✅ Monitor progress on tracking page
5. ✅ Integrate into patient admission workflow
6. ✅ Set up staff training on new system
