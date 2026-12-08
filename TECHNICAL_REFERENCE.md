# Technical Reference

## Project Structure

```
Hospital_Management_System/
├── app/                          # Next.js 14 Frontend
│   ├── api/                     # API route handlers
│   │   ├── auth/               # Authentication endpoints
│   │   ├── patients/           # Patient endpoints
│   │   ├── employees/          # Employee endpoints
│   │   ├── op/                 # OP visit endpoints
│   │   └── bills/              # Billing endpoints
│   ├── components/              # React components
│   │   ├── patients/           # Patient-related components
│   │   ├── employees/          # Employee-related components
│   │   ├── op/                 # OP components
│   │   └── billing/            # Billing components
│   ├── patients/                # Patient pages
│   ├── employees/               # Employee pages
│   ├── op/                      # OP pages
│   ├── ip/                      # IP pages
│   └── billing/                 # Billing pages
├── electron/                    # Electron Desktop
│   ├── main.ts                 # Main process
│   └── preload.ts              # Preload script
├── backend-temp/debug-backend/  # Express API Server
│   └── src/
│       ├── controllers/        # Request handlers
│       ├── services/           # Business logic
│       ├── routes/             # Route definitions
│       ├── middleware/         # Express middleware
│       └── config/             # Configuration
├── prisma/                      # Database
│   ├── schema.prisma           # Database schema
│   └── migrations/             # Migration files
├── lib/                         # Shared utilities
└── public/                      # Static assets
```

## Technology Stack

| Technology | Version | Purpose |
|-----------|---------|---------|
| **Next.js** | 14.2.0 | Frontend framework |
| **React** | 18.3.0 | UI library |
| **TypeScript** | 5.5.0 | Type-safe JavaScript |
| **Electron** | 31.0.0 | Desktop wrapper |
| **Express** | 4.18.2 | Backend API |
| **Prisma** | 5.22.0 | ORM |
| **MySQL** | 8.0+ | Database |
| **Tailwind CSS** | 3.4.0 | Styling |
| **Zod** | 3.23.0 | Validation |
| **React Hook Form** | 7.53.0 | Form handling |

## Development Patterns

### Frontend (Next.js)

**App Router Structure**:
- Server Components (default): For data fetching
- Client Components (`'use client'`): For interactivity
- API Routes: Proxy to backend or direct DB access

**Form Handling Pattern**:
```typescript
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';

const schema = z.object({
  name: z.string().min(1, 'Required'),
  email: z.string().email('Invalid email')
});

export function MyForm() {
  const form = useForm({
    resolver: zodResolver(schema)
  });
  
  const onSubmit = async (data) => {
    // Handle submission
  };
  
  return <form onSubmit={form.handleSubmit(onSubmit)}>...</form>;
}
```

**Data Fetching**:
```typescript
// Server Component
async function PatientList() {
  const patients = await fetch('/api/patients').then(r => r.json());
  return <div>{/* Render patients */}</div>;
}

// Client Component
'use client';
function PatientSearch() {
  const [data, setData] = useState([]);
  useEffect(() => {
    fetch('/api/patients').then(r => r.json()).then(setData);
  }, []);
}
```

### Backend (Express)

**Controller-Service Pattern**:

```typescript
// Controller: Handle HTTP
export const getPatients = async (req, res) => {
  try {
    const patients = await patientService.getAll(req.query);
    res.json({ success: true, data: patients });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
};

// Service: Business logic
export const patientService = {
  async getAll(query) {
    return await prisma.patient.findMany({
      where: { /* filters */ },
      include: { /* relations */ }
    });
  }
};
```

**Route Definition**:
```typescript
import { Router } from 'express';
import controller from '../controllers/patients.controller';

const router = Router();
router.get('/', controller.getPatients);
router.post('/', controller.createPatient);

export default router;
```

### Database (Prisma)

**Schema Modification**:
1. Edit `prisma/schema.prisma`
2. Run `npx prisma migrate dev --name change_description`
3. Prisma Client is auto-regenerated

**Query Example**:
```typescript
import { prisma } from '@/lib/prisma';

// Find with relations
const patient = await prisma.patient.findUnique({
  where: { id },
  include: {
    opVisits: true,
    admissions: true
  }
});

// Create with nested data
await prisma.opVisit.create({
  data: {
    patientId,
    doctorId,
    billingItems: {
      create: [
        { description: 'Fee', amount: 500, paymentMode: 'CASH' }
      ]
    }
  }
});
```

## Code Conventions

### File Naming

- **Components**: `PascalCase.tsx` (e.g., `PatientForm.tsx`)
- **Utilities**: `camelCase.ts` (e.g., `formatDate.ts`)
- **Pages**: `page.tsx`, `layout.tsx` (Next.js convention)
- **API Routes**: `route.ts` (Next.js convention)

### TypeScript

```typescript
// Interfaces for data structures
interface Patient {
  id: string;
  firstName: string;
  lastName: string;
  gender: string;
}

// Enums from Prisma
import { BloodGroup, EmployeeType } from '@prisma/client';

// Type-safe API responses
type ApiResponse<T> = {
  success: boolean;
  data?: T;
  error?: string;
};
```

### Import Organization

```typescript
// 1. External packages
import { useState, useEffect } from 'react';
import { useForm } from 'react-hook-form';

// 2. Internal modules
import { prisma } from '@/lib/prisma';
import PatientForm from '@/app/components/patients/PatientForm';

// 3. Types
import type { Patient } from '@prisma/client';

// 4. Styles/assets
import styles from './Component.module.css';
```

## Key Commands

```bash
# Development
npm run dev                    # Start dev server
npm run dev:next              # Next.js only
npm run dev:electron          # Electron only

# Build
npm run build                 # Build Next.js
npm run build:electron        # Compile Electron
npm run dist:win              # Build Windows installer

# Database
npx prisma generate           # Generate Prisma Client
npx prisma migrate dev        # Create & apply migration
npx prisma migrate deploy     # Production migrations
npx prisma studio             # Database GUI

# Utilities
npm run prisma:generate       # Same as prisma generate
npm run prisma:migrate        # Same as prisma migrate dev
npm run prisma:studio         # Same as prisma studio
```

## Environment Variables

### Frontend (.env)
```env
DATABASE_URL="mysql://..."
NEXT_PUBLIC_API_URL="http://localhost:3000/api"
```

### Backend (backend-temp/debug-backend/.env)
```env
DATABASE_URL="mysql://..."
PORT=4000
NODE_ENV="development|production"
CORS_ORIGIN="http://localhost:3000"
JWT_SECRET="secret"
```

## Common Patterns

### API Route (Next.js)
```typescript
// app/api/patients/route.ts
import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';

export async function GET(request: NextRequest) {
  const patients = await prisma.patient.findMany();
  return NextResponse.json({ success: true, data: patients });
}

export async function POST(request: NextRequest) {
  const body = await request.json();
  const patient = await prisma.patient.create({ data: body });
  return NextResponse.json({ success: true, data: patient }, { status: 201 });
}
```

### Security & RBAC Pattern

All API routes should enforce session validity and role-based access control:

```typescript
import { getSession } from "@/lib/session";
import { canAccessRoute } from "@/lib/permissions";

export async function GET(request: Request) {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  
  if (!canAccessRoute(new URL(request.url).pathname, session.role)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  // ... logic
}
```

### Concurrency Control (Optimistic Locking)

To prevent data corruption during concurrent edits, use a `version` field:

```typescript
// 1. Fetch existing record
const existing = await prisma.asset.findUnique({ where: { id } });

// 2. Compare versions
if (version !== undefined && existing.version !== version) {
  return NextResponse.json({ error: "Conflict" }, { status: 409 });
}

// 3. Update and increment version
await prisma.asset.update({
  where: { id },
  data: { ...updateFields, version: { increment: 1 } }
});
```


### Form Component
```typescript
'use client';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { patientSchema } from '@/lib/validations';

export function PatientForm() {
  const { register, handleSubmit, formState: { errors } } = useForm({
    resolver: zodResolver(patientSchema)
  });
  
  const onSubmit = async (data) => {
    const res = await fetch('/api/patients', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data)
    });
    // Handle response
  };
  
  return (
    <form onSubmit={handleSubmit(onSubmit)}>
      <input {...register('firstName')} />
      {errors.firstName && <span>{errors.firstName.message}</span>}
      {/* More fields */}
    </form>
  );
}
```

### Error Handling

```typescript
// Backend
try {
  const result = await service.operation();
  res.json({ success: true, data: result });
} catch (error) {
  console.error(error);
  res.status(500).json({ 
    success: false, 
    error: error.message || 'Internal server error'
  });
}

// Frontend
try {
  const response = await fetch('/api/endpoint');
  const data = await response.json();
  if (!data.success) throw new Error(data.error);
  // Handle success
} catch (error) {
  toast.error(error.message);
}
```

## Adding New Features

### 1. Database Change
- Edit `prisma/schema.prisma`
- Run `npx prisma migrate dev --name feature_name`

### 2. Backend API
- Create controller in `backend-temp/debug-backend/src/controllers/`
- Create service in `backend-temp/debug-backend/src/services/`
- Add route in `backend-temp/debug-backend/src/routes/`
- Register route in `src/index.ts`

### 3. Frontend
- Create component in `app/components/`
- Create page in `app/feature-name/`
- Add API route in `app/api/feature-name/`
- Update navigation if needed

---

For API endpoints, see [API_DOCUMENTATION.md](./API_DOCUMENTATION.md)  
For setup instructions, see [INSTALLATION.md](./INSTALLATION.md)
