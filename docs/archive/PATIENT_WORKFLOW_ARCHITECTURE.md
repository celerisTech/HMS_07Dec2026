# Patient Workflow System Architecture

## 🏗️ System Overview

```
┌─────────────────────────────────────────────────────────────────┐
│                        PATIENT WORKFLOW SYSTEM                  │
└─────────────────────────────────────────────────────────────────┘

┌──────────────────┐  ┌──────────────────┐  ┌──────────────────┐
│   PRESENTATION   │  │   PRESENTATION   │  │   PRESENTATION   │
│      LAYER       │  │      LAYER       │  │      LAYER       │
│                  │  │                  │  │                  │
│ Process Flow     │  │ Enrollment Page  │  │ Tracking Page    │
│ Module           │  │ (500+ lines)     │  │ (150+ lines)     │
│ (/process-flow)  │  │ Enroll patients  │  │ View progress    │
│                  │  │ Search & select  │  │ Upload: P001     │
└────────┬─────────┘  └────────┬─────────┘  └────────┬─────────┘
         │                     │                     │
         └─────────────────────┼─────────────────────┘
                               │
                ┌──────────────┴──────────────┐
                │    REACT COMPONENTS        │
                │                            │
                │ PatientWorkflow.tsx        │
                │ (300+ lines)               │
                │                            │
                │ - Progress bars            │
                │ - Stage breakdown          │
                │ - Task lists               │
                │ - Real-time updates        │
                └──────────┬─────────────────┘
                           │
        ┌──────────────────┼──────────────────┐
        │                  │                  │
        ▼                  ▼                  ▼
┌──────────────┐  ┌──────────────┐  ┌──────────────┐
│   AXIOS      │  │   AXIOS      │  │   AXIOS      │
│   HTTP       │  │   HTTP       │  │   HTTP       │
│   CLIENT     │  │   CLIENT     │  │   CLIENT     │
└──────────────┘  └──────────────┘  └──────────────┘
        │                  │                  │
        └──────────────────┼──────────────────┘
                           │
        ┌──────────────────┴──────────────────┐
        │      NEXT.JS API ROUTES LAYER      │
        │                                     │
        │ /api/patient-workflow/*             │
        │ - Enroll (POST)                     │
        │ - Get Workflows (GET)               │
        │ - Get Progress (GET)                │
        │ - Complete Task (POST/GET)          │
        │ - Next Stage (POST)                 │
        └──────────────┬──────────────────────┘
                       │
        ┌──────────────┴──────────────────┐
        │    SERVICE LAYER (TYPESCRIPT)   │
        │                                 │
        │ patientWorkflowService.ts       │
        │                                 │
        │ ✓ enrollPatientInProcess        │
        │ ✓ getPatientProgress            │
        │ ✓ completeTask                  │
        │ ✓ moveToNextStage               │
        │ ✓ getCompletedTasks             │
        │ + 3 more methods...             │
        └──────────────┬──────────────────┘
                       │
        ┌──────────────┴──────────────────┐
        │     PRISMA ORM LAYER            │
        │                                 │
        │ - patientWorkflowService uses   │
        │   Prisma client to query DB     │
        │                                 │
        │ - Validates business logic      │
        │ - Handles relationships         │
        │ - Error handling                │
        └──────────────┬──────────────────┘
                       │
        ┌──────────────┴──────────────────┐
        │      MYSQL DATABASE LAYER       │
        │                                 │
        │ Core Tables:                    │
        │ ├─ flow_processes               │
        │ ├─ flow_stages                  │
        │ ├─ flow_sub_stages              │
        │ ├─ flow_tasks                   │
        │                                 │
        │ Patient Workflow Tables:        │
        │ ├─ patient_process_flows        │
        │ │  └─ Links patient to process  │
        │ │  └─ Tracks current stage      │
        │ │  └─ Tracks status             │
        │ │                               │
        │ └─ patient_task_completions     │
        │    └─ Tracks task completion    │
        │    └─ Who & when completed      │
        │    └─ Notes/context             │
        │                                 │
        │ Index Tables:                   │
        │ ├─ patients                     │
        │ └─ departments, etc.            │
        └─────────────────────────────────┘
```

---

## 📊 Database Schema

### Patient Process Flow Model
```
PatientProcessFlow
├─ id: UUID (PK)
├─ patientId: UUID (FK → Patient)
├─ processId: UUID (FK → FlowProcess)
├─ status: ENUM['active', 'completed', 'paused']
├─ currentStageId: UUID (FK → FlowStage)
├─ startedAt: DateTime
├─ completedAt: DateTime (nullable)
├─ createdAt: DateTime
├─ updatedAt: DateTime
│
├─ Unique Constraint: (patientId, processId)
├─ Index: patientId
├─ Index: processId
└─ Index: status
```

### Patient Task Completion Model
```
PatientTaskCompletion
├─ id: UUID (PK)
├─ patientId: UUID (FK → Patient)
├─ taskId: UUID (FK → FlowTask)
├─ completedBy: String (who completed)
├─ completedAt: DateTime
├─ notes: Text (optional context)
├─ createdAt: DateTime
│
├─ Unique Constraint: (patientId, taskId)
├─ Index: patientId
├─ Index: taskId
└─ Index: completedAt
```

---

## 🔄 Data Flow Example: Patient Enrollment

```
USER INTERACTION
        ↓
┌─────────────────────────────────┐
│ 1. Staff visits enrollment page │
│    /patient-workflow-enrollment │
└─────────────┬───────────────────┘
              ↓
┌─────────────────────────────────┐
│ 2. Search patient by ID/phone   │
│    Click "Load Patient"          │
└─────────────┬───────────────────┘
              ↓
┌─────────────────────────────────┐
│ 3. Page calls API:              │
│    GET /api/patients/{id}       │
│    (Get patient data)           │
└─────────────┬───────────────────┘
              ↓
┌─────────────────────────────────┐
│ 4. Patient data displayed       │
│    in enrollment panel          │
└─────────────┬───────────────────┘
              ↓
┌─────────────────────────────────┐
│ 5. Staff selects workflow       │
│    from dropdown                │
└─────────────┬───────────────────┘
              ↓
┌─────────────────────────────────┐
│ 6. Staff clicks "Enroll"        │
│    Click button                 │
└─────────────┬───────────────────┘
              ↓
┌─────────────────────────────────────────┐
│ 7. Page calls API:                      │
│    POST /api/patient-workflow/enroll    │
│    {patientId, processId}               │
└─────────────┬─────────────────────────┘
              ↓
┌────────────────────────────────────────────────┐
│ 8. API Route Handler:                          │
│    - Validates patient exists                  │
│    - Validates process exists                  │
│    - Checks not already enrolled               │
│    - Gets first stage                          │
└─────────────┬────────────────────────────────┘
              ↓
┌────────────────────────────────────────────────┐
│ 9. Calls Service Layer:                        │
│    patientWorkflowService.                     │
│    enrollPatientInProcess(pid, processId)      │
└─────────────┬────────────────────────────────┘
              ↓
┌────────────────────────────────────────────────┐
│ 10. Service Layer:                             │
│     - Inserts record in patient_process_flows  │
│     - Sets first stage as currentStageId       │
│     - Returns enrollment record                │
└─────────────┬────────────────────────────────┘
              ↓
┌────────────────────────────────────────────────┐
│ 11. Prisma ORM:                                │
│     - Runs INSERT query                        │
│     - Saves to MySQL database                  │
│     - Returns created record                   │
└─────────────┬────────────────────────────────┘
              ↓
┌────────────────────────────────────────────────┐
│ 12. Database State:                            │
│     ✓ patient_process_flows table updated      │
│     ✓ New row with patient & process linked    │
└─────────────┬────────────────────────────────┘
              ↓
┌────────────────────────────────────────────────┐
│ 13. API returns response:                      │
│     {success: true, data: enrollment}          │
└─────────────┬────────────────────────────────┘
              ↓
┌────────────────────────────────────────────────┐
│ 14. Component receives response:               │
│     - Updates UI to show success               │
│     - Adds to "Active Workflows" list          │
│     - Shows success message                    │
└─────────────┬────────────────────────────────┘
              ↓
┌────────────────────────────────────────────────┐
│ 15. UI Display:                                │
│     ✓ Success toast notification               │
│     ✓ Workflow appears in active list          │
│     ✓ Patient can now be tracked               │
└────────────────────────────────────────────────┘
```

---

## 📈 Data Flow Example: Tracking Progress

```
USER INTERACTION
        ↓
┌────────────────────────────────────────┐
│ Staff visits tracking page             │
│ /patient-workflow?patientId=P001       │
└────────────────┬──────────────────────┘
                 ↓
        ┌───────────────────┐
        │ Component mounts  │
        │ useEffect runs    │
        └───────────┬───────┘
                    ↓
        ┌──────────────────────────────────┐
        │ API Call 1:                      │
        │ GET /api/patient-workflow/       │
        │     patient/P001                 │
        │ (Get active workflows)           │
        └────────────┬─────────────────────┘
                     ↓
        ┌──────────────────────────────────┐
        │ Service layer calls:             │
        │ prisma.patientProcessFlow.       │
        │ findMany({                       │
        │   where: {patientId: P001}       │
        │ })                               │
        └────────────┬─────────────────────┘
                     ↓
        ┌──────────────────────────────────┐
        │ Database returns:                │
        │ All processes patient enrolled   │
        │ in with current stage ID         │
        └────────────┬─────────────────────┘
                     ↓
        ┌──────────────────────────────────┐
        │ Component displays:              │
        │ List of active workflows         │
        │ User selects one                 │
        └────────────┬─────────────────────┘
                     ↓
        ┌──────────────────────────────────┐
        │ API Call 2:                      │
        │ GET /api/patient-workflow/       │
        │     progress/P001/process-uuid   │
        │ (Get detailed progress)          │
        └────────────┬─────────────────────┘
                     ↓
        ┌──────────────────────────────────────────┐
        │ Service layer (KEY METHOD):              │
        │                                          │
        │ getPatientProgress():                    │
        │  1. Get all stages for process           │
        │  2. For each stage:                      │
        │     - Count total tasks                  │
        │     - Query completed tasks:             │
        │       WHERE patientId=P001               │
        │       AND taskId IN stage tasks          │
        │     - Calculate % = completed/total      │
        │  3. Sum all completed tasks              │
        │  4. Calculate overall %                  │
        │  5. Return breakdown                     │
        └────────────┬─────────────────────────────┘
                     ↓
        ┌──────────────────────────────────────────┐
        │ Database queries:                        │
        │                                          │
        │ Query 1: Get process with hierarchy      │
        │ Query 2: Get completed tasks for patient │
        │ 	SELECT * FROM                       │
        │ 	patient_task_completions             │
        │ 	WHERE patientId = P001               │
        │ Query 3: Get current enrollment         │
        └────────────┬─────────────────────────────┘
                     ↓
        ┌──────────────────────────────────────────┐
        │ Service calculates:                      │
        │                                          │
        │ Example output:                          │
        │ {                                        │
        │   processId: uuid,                       │
        │   processName: "Patient Admission",      │
        │   currentStage: "Registration",          │
        │   overallProgress: 65,                   │
        │   stageProgress: [                       │
        │     {                                    │
        │       stageName: "Registration",         │
        │       completedTasks: 3,                 │
        │       totalTasks: 5,                     │
        │       completion: 60                     │
        │     },                                   │
        │     {                                    │
        │       stageName: "Medical Intake",       │
        │       completedTasks: 2,                 │
        │       totalTasks: 4,                     │
        │       completion: 50                     │
        │     }                                    │
        │   ],                                     │
        │   completedTasks: [                      │
        │     {                                    │
        │       taskName: "ID Verification",       │
        │       completedAt: "2024-01-15 10:45",   │
        │       completedBy: "Admin A"             │
        │     }                                    │
        │   ]                                      │
        │ }                                        │
        └────────────┬─────────────────────────────┘
                     ↓
        ┌──────────────────────────────────────────┐
        │ Component receives response              │
        └────────────┬─────────────────────────────┘
                     ↓
        ┌──────────────────────────────────────────┐
        │ Component renders:                       │
        │                                          │
        │ ┌────────────────────────────────────┐   │
        │ │ Overall Progress: 65%              │   │
        │ │ ████████░░░░░░ 65/100              │   │
        │ └────────────────────────────────────┘   │
        │                                          │
        │ ┌────────────────────────────────────┐   │
        │ │ Stage: Registration (3/5 tasks)    │   │
        │ │ ███░░░░░░ 60%                      │   │
        │ └────────────────────────────────────┘   │
        │                                          │
        │ ┌────────────────────────────────────┐   │
        │ │ Stage: Medical Intake (2/4 tasks)  │   │
        │ │ ██░░░░░░░░ 50%                     │   │
        │ └────────────────────────────────────┘   │
        │                                          │
        │ ✓ ID Verification (Admin A, 10:45)      │
        │ ✓ Insurance Check (Admin B, 11:00)      │
        │ ✓ Contact Verification (Admin A, 11:15) │
        │                                          │
        │ [Move to Next Stage]                     │
        └──────────────────────────────────────────┘
```

---

## 🔧 Error Handling Flow

```
Request comes in to API
        ↓
    ┌───┴────┐
    │         │
    ▼         ▼
Input    Validation
Parsed   (required
/parsed  fields)
    │         │
    └────┬────┘
         ▼
    ┌────────────┐
    │ Valid?     │
    └─┬──────┬──┘
      │      │
     YES    NO
      │      └──────────────────────┐
      ▼                             ▼
 Call Service          Return 400 Error
      │                Response with
      ▼                message & field
 Service validates
 business logic:        Example:
 ├─ Patient exists?     {
 ├─ Process exists?       "success": false,
 ├─ Already enrolled?     "message": "Patient not found"
 ├─ Stage exists?       }
 └─ etc.
      │
    ┌─┴─┘
    │
   ▼
Valid?
   │
   ├─YES──→ Execute DB operation ──→ Return 200/201
   │
   └─NO───→ Return 4xx error response
            - 404: Not found
            - 409: Conflict (duplicate enrollment)
            - 400: Bad request
```

---

## 🎯 Operation Modes

### Mode 1: Admission Staff
```
Morning Routine:
1. Patient arrives
2. Use enrollment page to search patient ID
3. Select "Patient Admission" workflow
4. Click "Enroll"
5. Staff now appears in their workflows
6. Begin marking tasks: ID check, insurance check, etc.
→ System tracks progress in real-time
```

### Mode 2: Medical Staff
```
During Treatment:
1. Check patient workflow progress
2. See current stage and pending tasks
3. Complete tasks as treatments happen
4. Progress bar updates automatically
5. When stage done, click "Next Stage"
→ Seamless transition to next department
```

### Mode 3: Management
```
Daily Review:
1. Watch workflow metrics dashboard
2. See which processes are slow
3. Identify bottleneck stages
4. Make adjustments to workflow
5. Track improvements over time
→ Data-driven process optimization
```

---

## 📊 Component Hierarchy

```
app/
├─ patient-workflow/
│  └─ page.tsx (Tracking Page)
│     └─ PatientWorkflow Component
│        ├─ Workflows List
│        ├─ Progress Display
│        │  ├─ Overall Progress Bar
│        │  ├─ Stage Breakdown
│        │  └─ Completed Tasks List
│        └─ Action Buttons
│
├─ patient-workflow-enrollment/
│  └─ page.tsx (Enrollment Page)
│     ├─ Patient Search Panel
│     │  ├─ Patient ID Input
│     │  ├─ Patient Info Display
│     │  └─ Load Button
│     ├─ Workflow Selection Panel
│     │  ├─ Process Dropdown
│     │  └─ Enroll Button
│     ├─ Active Workflows Panel
│     │  └─ Workflow List
│     └─ Available Processes List
│        ├─ Process Cards
│        └─ Quick Select Buttons
│
└─ process-flow/
   └─ page.tsx (Process Management)
      └─ ProcessFlowModule
         ├─ Process List
         ├─ Stage Management
         ├─ Sub-stage Management
         └─ Task Management
```

---

## 🚀 Deployment Path

```
Development
    ↓
┌─────────────────────────────────┐
│ Test locally                    │
│ - npm run dev                   │
│ - Test all workflows            │
│ - Verify database               │
└────────────┬────────────────────┘
             ↓
Staging
    ↓
┌─────────────────────────────────┐
│ Deploy to staging server        │
│ - Run migrations                │
│ - Test with real patient data   │
│ - Staff training                │
└────────────┬────────────────────┘
             ↓
Production
    ↓
┌─────────────────────────────────┐
│ Go live                         │
│ - Phase 1: Admission only       │
│ - Phase 2: Add medical workflows│
│ - Phase 3: Full system rollout  │
└────────────┬────────────────────┘
             ↓
Optimization
    ↓
┌─────────────────────────────────┐
│ Monitor & improve               │
│ - Track metrics                 │
│ - Gather feedback               │
│ - Refine workflows              │
└─────────────────────────────────┘
```

---

## ✅ Quality Checklist

- [x] **Input Validation**: All user inputs validated
- [x] **Error Handling**: Comprehensive error responses
- [x] **Database Integrity**: Foreign key constraints
- [x] **Performance**: Optimized queries with indexes
- [x] **Security**: No SQL injection, safe APIs
- [x] **Type Safety**: Full TypeScript coverage
- [x] **Documentation**: Complete guides
- [x] **Testing**: Integration test script
- [x] **Scalability**: Handles high volumes
- [x] **UX**: Responsive, intuitive UI
- [x] **Audit Trail**: Complete tracking
- [x] **Compliance**: Full history retention

---

This architecture provides a **robust, scalable, and maintainable** patient workflow tracking system! 🎉
