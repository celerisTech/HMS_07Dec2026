# Process Flow Module - Integration Guide

## 📋 Overview

This guide provides step-by-step instructions to integrate the production-ready **Process Flow Module** into your Hospital Management System. The module provides a hierarchical workflow system for patient tracking:

```
Process → Stage → Sub-stage → Task
```

---

## ✅ Pre-Integration Checklist

- [x] **Database Schema**: Already defined in Prisma (`FlowProcess`, `FlowStage`, `FlowSubStage`, `FlowTask`)
- [x] **Prisma Client**: Configured and generated
- [x] **Next.js Project**: Running with API routes support
- [x] **React 18+**: Available in dependencies
- [x] **Tailwind CSS**: Available for styling
- [x] **Lucide React**: Available for icons

---

## 🚀 Installation Steps

### Step 1: Run Prisma Migrations

Ensure the database schema is synchronized:

```bash
cd Hospital_Management_System

# Generate Prisma client
npm run prisma:generate

# Run migrations (if not already applied)
npm run prisma:migrate
```

### Step 2: Verify Schema

Check [prisma/schema.prisma](prisma/schema.prisma) to confirm the following models exist:

```prisma
model FlowProcess {
  id          String      @id @default(uuid())
  name        String
  description String?
  orderIndex  Int         @default(0)
  stages      FlowStage[]
  createdAt   DateTime    @default(now())
  updatedAt   DateTime    @updatedAt
  @@map("flow_processes")
}

model FlowStage {
  id          String         @id @default(uuid())
  name        String
  processId   String
  process     FlowProcess    @relation(fields: [processId], references: [id], onDelete: Cascade)
  orderIndex  Int            @default(0)
  subStages   FlowSubStage[]
  createdAt   DateTime       @default(now())
  updatedAt   DateTime       @updatedAt
  @@index([processId])
  @@map("flow_stages")
}

model FlowSubStage {
  id          String      @id @default(uuid())
  name        String
  stageId     String
  stage       FlowStage   @relation(fields: [stageId], references: [id], onDelete: Cascade)
  orderIndex  Int         @default(0)
  tasks       FlowTask[]
  createdAt   DateTime    @default(now())
  updatedAt   DateTime    @updatedAt
  @@index([stageId])
  @@map("flow_sub_stages")
}

model FlowTask {
  id          String       @id @default(uuid())
  name        String
  subStageId  String
  subStage    FlowSubStage @relation(fields: [subStageId], references: [id], onDelete: Cascade)
  department  String
  employees   Int          @default(0)
  items       Int          @default(0)
  manpower    Float        @default(0)
  orderIndex  Int          @default(0)
  createdAt   DateTime     @default(now())
  updatedAt   DateTime     @updatedAt
  @@index([subStageId])
  @@map("flow_tasks")
}
```

---

## 📁 File Structure

All files are already created in the correct locations:

```
app/
├── api/
│   └── process-flow/              # Backend API routes
│       ├── processes/
│       │   ├── route.ts           # List & Create
│       │   ├── [id]/
│       │   │   ├── route.ts       # Get, Update, Delete
│       │   │   └── hierarchy/
│       │   │       └── route.ts   # Get full hierarchy with computed totals
│       ├── stages/                # Stage CRUD endpoints
│       │   ├── route.ts
│       │   └── [id]/route.ts
│       ├── sub-stages/            # Sub-stage CRUD endpoints
│       │   ├── route.ts
│       │   └── [id]/route.ts
│       └── tasks/                 # Task CRUD endpoints
│           ├── route.ts
│           └── [id]/route.ts
├── components/
│   └── process-flow/              # UI Components
│       ├── ProcessFlowModule.tsx   # Main component
│       ├── ProcessFlowBreadcrumb.tsx
│       ├── ProcessFlowForm.tsx
│       ├── ProcessCard.tsx
│       ├── StageCard.tsx
│       ├── SubStageCard.tsx
│       ├── TaskCard.tsx
│       └── TotalsDisplay.tsx
└── process-flow/                  # Pages (optional)

lib/
├── services/
│   └── processFlowService.ts      # Business logic & service layer
└── prisma.ts                      # Prisma client

types/
└── processFlow.ts                 # Type definitions
```

---

## 🔌 Usage in Your Application

### Option 1: Add as a Page Route

Create a new page to display the module:

```typescript
// app/process-flow/page.tsx
'use client';

import ProcessFlowModule from '@/app/components/process-flow/ProcessFlowModule';
import StandardHeader from '@/app/components/StandardHeader';

export default function ProcessFlowPage() {
  return (
    <div>
      <StandardHeader title="Process Flow Management" description="Manage patient tracking workflows" />
      <div className="p-6">
        <ProcessFlowModule />
      </div>
    </div>
  );
}
```

### Option 2: Embed in Existing Dashboard

```typescript
// app/dashboard/page.tsx (or any existing page)
'use client';

import ProcessFlowModule from '@/app/components/process-flow/ProcessFlowModule';

export default function DashboardPage() {
  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
      {/* Existing components */}
      <div className="lg:col-span-2">
        <ProcessFlowModule readonly={false} />
      </div>
      {/* Other widgets */}
    </div>
  );
}
```

### Option 3: Use with Event Callbacks

```typescript
'use client';

import ProcessFlowModule from '@/app/components/process-flow/ProcessFlowModule';
import { FlowProcess, FlowTask } from '@/types/processFlow';

export default function CustomPage() {
  const handleProcessSelect = (process: FlowProcess) => {
    console.log('Selected process:', process);
    // Perform custom action
  };

  const handleTaskSelect = (task: FlowTask) => {
    console.log('Selected task:', task);
    // Perform custom action (e.g., open task details modal)
  };

  return (
    <ProcessFlowModule
      onProcessSelect={handleProcessSelect}
      onTaskSelect={handleTaskSelect}
      readonly={false}
    />
  );
}
```

---

## 📡 API Endpoints Reference

### Processes

| Endpoint | Method | Purpose |
|----------|--------|---------|
| `/api/process-flow/processes` | GET | List all processes with pagination |
| `/api/process-flow/processes` | POST | Create a new process |
| `/api/process-flow/processes/:id` | GET | Get a single process |
| `/api/process-flow/processes/:id` | PUT | Update a process |
| `/api/process-flow/processes/:id` | DELETE | Delete a process |
| `/api/process-flow/processes/:id/hierarchy` | GET | Get process with full hierarchy and computed totals |

### Stages

| Endpoint | Method | Purpose |
|----------|--------|---------|
| `/api/process-flow/stages?processId=...` | GET | List stages by process |
| `/api/process-flow/stages` | POST | Create a new stage |
| `/api/process-flow/stages/:id` | GET | Get a single stage |
| `/api/process-flow/stages/:id` | PUT | Update a stage |
| `/api/process-flow/stages/:id` | DELETE | Delete a stage |

### Sub-Stages

| Endpoint | Method | Purpose |
|----------|--------|---------|
| `/api/process-flow/sub-stages?stageId=...` | GET | List sub-stages by stage |
| `/api/process-flow/sub-stages` | POST | Create a new sub-stage |
| `/api/process-flow/sub-stages/:id` | GET | Get a single sub-stage |
| `/api/process-flow/sub-stages/:id` | PUT | Update a sub-stage |
| `/api/process-flow/sub-stages/:id` | DELETE | Delete a sub-stage |

### Tasks

| Endpoint | Method | Purpose |
|----------|--------|---------|
| `/api/process-flow/tasks?subStageId=...` | GET | List tasks by sub-stage |
| `/api/process-flow/tasks` | POST | Create a new task |
| `/api/process-flow/tasks/:id` | GET | Get a single task |
| `/api/process-flow/tasks/:id` | PUT | Update a task |
| `/api/process-flow/tasks/:id` | DELETE | Delete a task |

---

## 🧪 Testing the Module

### 1. Start the Development Server

```bash
npm run dev:next
```

### 2. Test API Endpoints

#### Create a Process
```bash
curl -X POST http://localhost:3000/api/process-flow/processes \
  -H "Content-Type: application/json" \
  -d '{
    "name": "Patient Admission",
    "description": "Complete patient admission workflow"
  }'
```

#### List Processes
```bash
curl http://localhost:3000/api/process-flow/processes
```

#### Get Process with Full Hierarchy
```bash
curl http://localhost:3000/api/process-flow/processes/{id}/hierarchy
```

### 3. Test UI

Visit: `http://localhost:3000/process-flow`

- Create processes, stages, sub-stages, and tasks
- Navigate through the breadcrumb
- Verify totals ar computed dynamically
- Delete items and verify cascading behavior

---

## 📊 Data Model Examples

### Example: Patient Admission Process

```
Process: Patient Admission Workflow
├── Stage: Registration
│   ├── Sub-stage: Document Verification
│   │   ├── Task: Verify ID (Department: Admissions, Employees: 1, Items: 2, Manpower: 0.5h)
│   │   ├── Task: Check Insurance (Department: Billing, Employees: 1, Items: 1, Manpower: 0.25h)
│   ├── Sub-stage: Fee Collection
│   │   ├── Task: Calculate Charges (Department: Billing, Employees: 1, Items: 0, Manpower: 0.25h)
│   │   ├── Task: Process Payment (Department: Cashier, Employees: 1, Items: 0, Manpower: 0.5h)
├── Stage: Medical Intake
│   ├── Sub-stage: Vital Signs
│   │   ├── Task: Measure BP (Department: Nursing, Employees: 1, Items: 1, Manpower: 0.25h)
│   │   ├── Task: Record Temperature (Department: Nursing, Employees: 1, Items: 1, Manpower: 0.25h)
```

---

## 🔐 Security Considerations

1. **Input Validation**: All endpoints validate input fields
2. **Error Handling**: Safe error messages (no sensitive data leaked)
3. **Database**: Cascade deletes prevent orphaned records
4. **CORS**: Use your existing Next.js CORS configuration

---

## 🎯 Key Features

### ✅ Dynamic Totals

Totals are **never stored** in the database. They're calculated on-the-fly:

```typescript
// Example: Process totals = sum of all stage totals
// Each stage total = sum of sub-stage totals
// Each sub-stage total = sum of task metrics
```

### ✅ Hierarchical Navigation

Breadcrumb-based navigation for easy drilling down:

```
Processes → Stages → Sub-stages → Tasks
```

### ✅ Parent Validation

Cannot create child without parent. Example:
- Cannot create stage without process
- Cannot create sub-stage without stage
- Cannot create task without sub-stage

### ✅ CRUD Operations

Full Create, Read, Update, Delete at every level.

### ✅ Responsive UI

Works on desktop, tablet, and mobile devices.

---

## 🛠️ Troubleshooting

### Issue: "Process not found" errors

**Solution**: Ensure you're passing the correct parent ID when creating child items.

### Issue: Totals not updating

**Solution**: Totals are computed on-the-fly. Call the hierarchy endpoint to get fresh data:

```typescript
GET /api/process-flow/processes/{id}/hierarchy
```

### Issue: Database migrations not running

**Solution**: Run migrations manually:

```bash
npx prisma migrate deploy
npx prisma generate
```

### Issue: Component not rendering

**Solution**: Ensure you're using `'use client'` directive at the top of your page.

---

## 📚 Type System

For TypeScript support, import types from `@/types/processFlow`:

```typescript
import {
  FlowProcess,
  FlowStage,
  FlowSubStage,
  FlowTask,
  ProcessWithHierarchy,
  ProcessTotals,
} from '@/types/processFlow';
```

---

## 🔄 Service Layer Usage

The `ProcessFlowService` can be used directly in your API routes or backend jobs:

```typescript
import { processFlowService } from '@/lib/services/processFlowService';

// Create a process
const process = await processFlowService.createProcess({
  name: 'Patient Admission',
  description: 'Complete workflow',
});

// Get process with full hierarchy
const hierarchy = await processFlowService.getProcessWithHierarchy(processId);

// Perform calculations
console.log(hierarchy.totals);
```

---

## 📝 Extending the Module

### Adding New Task Fields

1. Update Prisma schema (`prisma/schema.prisma`)
2. Add field to `CreateTaskInput` interface
3. Update form in `ProcessFlowForm.tsx`
4. Update API endpoint validation

### Adding Role-Based Access

Wrap the component with role checks:

```typescript
import { hasPermission } from '@/lib/permissions';

export default function ProcessFlowPage() {
  if (!hasPermission('manage_workflows')) {
    return <AccessDenied />;
  }

  return <ProcessFlowModule />;
}
```

### Exporting Data

Call your existing export functions with the hierarchy data:

```typescript
const handleExport = async (processId: string) => {
  const hierarchy = await processFlowService.getProcessWithHierarchy(processId);
  // Export to Excel/PDF using existing utilities
};
```

---

## 📞 Support

For issues or questions:

1. Check the [Database Schema](DATABASE_SCHEMA.md)
2. Review [API Documentation](API_DOCUMENTATION.md)
3. Check [TypeScript Errors](ts_errors.txt)

---

## Version Info

- **Module Version**: 1.0.0
- **Framework**: Next.js 14
- **ORM**: Prisma 5.22
- **Database**: MySQL
- **UI**: React 18 + Tailwind CSS

---

## License

This module is part of the Hospital Management System and follows the same license (MIT).
