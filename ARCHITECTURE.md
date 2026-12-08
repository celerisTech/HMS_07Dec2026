# System Architecture

## Overview

The Hospital Management System is built as a desktop application using a modern multi-layered architecture that combines web technologies with native desktop capabilities.

## Architecture Diagram

```mermaid
graph TB
    subgraph "Desktop Application (Electron)"
        UI[Next.js UI Layer]
        Electron[Electron Main Process]
    end
    
    subgraph "Backend API (Express)"
        API[REST API Server]
        Controllers[Controllers]
        Services[Business Logic]
        Prisma[Prisma ORM]
    end
    
    subgraph "Data Layer"
        MySQL[(MySQL Database)]
    end
    
    UI -->|HTTP Requests| API
    Electron -->|Manages| UI
    API --> Controllers
    Controllers --> Services
    Services --> Prisma
    Prisma -->|Queries| MySQL
```

## Technology Stack

| Layer | Technology | Purpose |
|-------|-----------|---------|
| **Frontend** | Next.js 14, React 18, TypeScript | User interface and routing |
| **Styling** | Tailwind CSS | Responsive UI design |
| **Desktop** | Electron 31 | Native desktop application wrapper |
| **Backend** | Express.js, TypeScript | REST API server |
| **ORM** | Prisma 5.22 | Database abstraction and migrations |
| **Database** | MySQL 8.0+ | Data persistence |
| **Validation** | Zod, React Hook Form | Form and data validation |

## Application Layers

### 1. Frontend Layer (Next.js)

The user interface built with Next.js App Router, featuring:
- Server and Client Components
- API route handlers for internal API calls
- Form handling with React Hook Form + Zod validation
- Responsive design with Tailwind CSS
- Chart.js for data visualization
- PDF generation capabilities

**Key Directories**:
- `/app` - Pages and layouts
- `/app/components` - Reusable React components
- `/app/api` - Next.js API routes (proxy to backend)
- `/lib` - Shared utilities and services

### 2. Desktop Layer (Electron)

Electron wrapper that packages the Next.js application as a standalone desktop app:
- Native window management
- Menu bar with keyboard shortcuts
- File system access for Excel exports
- IPC communication between main and renderer processes

**Key Files**:
- `/electron/main.ts` - Electron main process
- `/electron/preload.ts` - Preload script for secure IPC

### 3. Backend Layer (Express API)

RESTful API server following the Controller-Service pattern:
- **Controllers**: Handle HTTP requests/responses
- **Services**: Business logic and database operations
- **Routes**: Define API endpoints
- **Middleware**: Authentication, error handling, rate limiting

**Location**: `/backend-temp/debug-backend/src/`

### 4. Data Layer (Prisma + MySQL)

Database management using Prisma ORM:
- Type-safe database queries
- Automated migrations
- Schema definition in `/prisma/schema.prisma`

## Core Modules

### Patient Management
- Patient registration and demographics
- Medical history, allergies, medications
- Search and filter capabilities

### Employee Management
- Staff records (doctors, nurses, admin, etc.)
- Doctor availability scheduling
- Role-based employee types

### OP (Outpatient) Management
- Visit registration with token system
- Doctor assignment based on availability
- Vitals recording and prescriptions

### IP (Inpatient) Management
- Patient admissions
- Ward, room, and bed management
- Daily observations and nursing notes
- Discharge summaries

### Billing System
- Bill generation for OP and IP services
- Multiple payment modes (Cash, UPI, Card)
- GST calculation (CGST + SGST)
- Payment history tracking

### Dashboard & Reports
- Real-time statistics
- Daily fee collection reports
- Excel export functionality
- Analytics and charts

## Data Flow

1. **User Interaction** → Frontend (Next.js UI)
2. **Frontend** → Backend API (Express via HTTP)
3. **Backend** → Controller validates request
4. **Controller** → Service executes business logic
5. **Service** → Prisma queries database
6. **Prisma** → MySQL database
7. **Response** ← Flows back up the chain

## Security

- **Environment Variables**: Sensitive data stored in `.env` files
- **CORS**: Configured to allow only specific origins
- **Rate Limiting**: Prevents API abuse
- **Helmet**: Security headers for Express
- **Input Validation**: Zod schemas validate all inputs
- **Role-Based Access**: User roles (ADMIN, DOCTOR, EMPLOYEE)

## Deployment Architecture

### Desktop Deployment
- Bundled as Windows executable (.exe)
- Includes embedded Next.js server
- Local MySQL database or remote connection
- Installed on individual machines

### Backend Deployment (Optional Cloud)
- Railway or similar cloud platform
- Centralized API server
- Shared MySQL database
- Environment-based configuration

## File Structure

```
Hospital_Management_System/
├── app/                    # Next.js application
├── electron/              # Electron wrapper
├── backend-temp/
│   └── debug-backend/    # Express API
├── prisma/               # Database schema
├── lib/                  # Shared utilities
├── public/               # Static assets
└── release/              # Built desktop app
```

## Key Design Patterns

- **Controller-Service Pattern**: Separation of concerns in backend
- **Repository Pattern**: Prisma acts as repository layer
- **Component Composition**: Reusable React components
- **Server/Client Components**: Next.js App Router pattern
- **Form State Management**: React Hook Form with Zod validation

---

For API endpoints, see [API_DOCUMENTATION.md](./API_DOCUMENTATION.md)  
For database schema, see [DATABASE_SCHEMA.md](./DATABASE_SCHEMA.md)
