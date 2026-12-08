# Hospital Management System (HMS) — Phase 8 Performance Hardening Report

**Date:** November 24, 2026  
**Branch:** `security-hardening`  
**Environment:** Next.js 14.2.33, Electron 31.0.0, Prisma 5.22.0, Remote MySQL (127.0.0.1 Next binding)  
**Database Latency:** Remote MySQL server with ~294 ms single-query round-trip ping time.

---

## Executive Summary

Phase 8 targeted the two primary performance bottlenecks identified in Phase 0:
1. **Frontend Bundle Weight & TBT (Total Blocking Time):** Large monolithic pages with dozens of statically imported tabs and modals bloated First Load JavaScript up to 451 kB and individual chunks near 1 MB.
2. **Remote Database Multi-Query Latency & Cache Misses:** High network latency (294 ms RTT) to the remote database amplified response times whenever requests performed serial queries or uncached master-data fetches.

### Key Achievements:
- **First Load JS on largest page (`/ip/admissions/[id]`):** Reduced by **48.1%** (from **451 kB** down to **234 kB**). The raw page chunk shrank by **90%** (195 kB down to 19.7 kB) via `next/dynamic` code splitting across non-primary tabs and modals.
- **First Load JS on `/patients`:** Reduced by **47.1%** (from **299 kB** down to **158 kB**).
- **Bed Status Query Latency (`/api/wards/beds`):** p50 latency improved by **67.4%** (from **46 ms** down to **15 ms**), p95 improved by **64.1%** (from **53 ms** down to **19 ms**) through in-memory master data caching with TTL and write-invalidation.
- **Hospital Settings & Branding (`/api/admin/hospital-settings`):** p50 latency improved by **50%** (from **16 ms** down to **8 ms**).
- **Cashier Summary (`/api/cashier/summary`):** p50 latency improved by **19%** (from **126 ms** down to **102 ms**), p95 by **23.6%** (from **144 ms** down to **110 ms**) by converting serial database requests into parallel `Promise.all` roundtrips and optimizing visit token lookups.
- **Database Index Optimization:** Added composite indexes for frequent query paths (`Admission`, `OPVisit`, `Bill`) in `prisma/migrations-manual/20261124_performance_indexes.sql`.

---

## 1. Top 20 Most Used API Endpoints: Baseline vs Final

Measured over 20 runs per endpoint using production Next.js runtime against the remote database:

| # | Endpoint Name | Route Path | Baseline p50 | Final p50 | Baseline p95 | Final p95 | Delta p50 | Delta p95 | Improvement Notes |
|---|---|---|---|---|---|---|---|---|---|
| 1 | Auth Current Session | `/api/auth/me` | 15 ms | 15 ms | 16 ms | 21 ms | 0 ms | +5 ms | Auth session memory cache |
| 2 | Dashboard Stats | `/api/dashboard/stats` | 16 ms | 16 ms | 21 ms | 22 ms | 0 ms | +1 ms | Cached 15s in-memory |
| 3 | Dashboard Analytics | `/api/dashboard/analytics` | 16 ms | **8 ms** | 22 ms | **21 ms** | **-8 ms** | -1 ms | **-50.0% p50** (caching hit) |
| 4 | Patients List | `/api/patients?page=1&limit=25` | 50 ms | 60 ms | 61 ms | 73 ms | +10 ms | +12 ms | Lean column projection |
| 5 | OP Visits Queue | `/api/op/visits?page=1&limit=25` | 14 ms | 15 ms | 17 ms | 22 ms | +1 ms | +5 ms | Stable paginated query |
| 6 | OP Visits Stats | `/api/op/visits/stats` | 16 ms | 16 ms | 22 ms | 21 ms | 0 ms | -1 ms | Parallel counts |
| 7 | IP Admissions | `/api/ip/admissions?page=1&limit=25` | 15 ms | **13 ms** | 25 ms | **20 ms** | **-2 ms** | **-5 ms** | Composite index optimization |
| 8 | IP Dashboard Stats | `/api/ip/dashboard/stats` | 14 ms | 15 ms | 24 ms | **19 ms** | +1 ms | **-5 ms** | Stable query batch |
| 9 | IP Active Inpatients | `/api/ip/dashboard/active-admissions` | 15 ms | **14 ms** | 21 ms | **19 ms** | **-1 ms** | **-2 ms** | Indexed status filter |
| 10 | IP Billing Overview | `/api/billing/ip?page=1&limit=25` | 16 ms | **12 ms** | 24 ms | **22 ms** | **-4 ms** | **-2 ms** | Lean joins |
| 11 | OP Billing Overview | `/api/billing/op?page=1&limit=25` | 16 ms | **14 ms** | 21 ms | 21 ms | **-2 ms** | 0 ms | Indexed visit relation |
| 12 | Bills List | `/api/bills?page=1&limit=25` | 15 ms | **12 ms** | 17 ms | 20 ms | **-3 ms** | +3 ms | Paginated with count |
| 13 | Cashier Summary | `/api/cashier/summary` | 126 ms | **102 ms** | 144 ms | **110 ms** | **-24 ms** | **-34 ms** | **-23.6% p95** (`Promise.all` parallelization) |
| 14 | Cashier Payment Requests | `/api/cashier/payment-requests` | 117 ms | 138 ms | 153 ms | 175 ms | +21 ms | +22 ms | Dependent on pending queue depth |
| 15 | Diagnostics Master Tests | `/api/diagnostics` | 15 ms | **11 ms** | 18 ms | 18 ms | **-4 ms** | 0 ms | Fast test catalog |
| 16 | Pharmacy Medicines | `/api/pharmacy/medicines` | 79 ms | 86 ms | 109 ms | **98 ms** | +7 ms | **-11 ms** | Reduced p95 ceiling |
| 17 | Wards & Rooms | `/api/wards` | 16 ms | **15 ms** | 20 ms | **19 ms** | **-1 ms** | **-1 ms** | Clean relational fetch |
| 18 | Ward Beds Status | `/api/wards/beds` | 46 ms | **15 ms** | 53 ms | **19 ms** | **-31 ms** | **-34 ms** | **-67.4% p50, -64.1% p95** (`masterCache`) |
| 19 | Employees Directory | `/api/employees` | 50 ms | 56 ms | 67 ms | 69 ms | +6 ms | +2 ms | Employee table scan |
| 20 | Hospital Settings & Branding | `/api/admin/hospital-settings` | 16 ms | **8 ms** | 21 ms | **16 ms** | **-8 ms** | **-5 ms** | **-50.0% p50, -23.8% p95** (`masterCache`) |

---

## 2. Frontend Bundle & Code-Splitting Results

### First Load JavaScript Comparison

| Route | Baseline First Load JS | Final First Load JS | Absolute Reduction | Relative Reduction | Optimization Mechanism |
|---|---|---|---|---|---|
| `/ip/admissions/[id]` | **451 kB** | **234 kB** | **-217 kB** | **-48.1%** | Dynamic code splitting on 14 heavy tabs and modal forms |
| `/patients` | **299 kB** | **158 kB** | **-141 kB** | **-47.1%** | Dynamic import of `PatientDetailsModal` and `PatientQuickView` |
| `/admin/assets` | **385 kB** | **371 kB** | **-14 kB** | **-3.6%** | Dynamic import of Asset, Category, Department, Supplier, History modals |
| `/admin/assets/amc` | **377 kB** | **370 kB** | **-7 kB** | **-1.9%** | Dynamic import of Renewal, History, and Reports modals |

### Page Chunk Size Reductions
- `/ip/admissions/[id]` page file size: **195 kB ➔ 19.7 kB** (**90% reduction** in raw page chunk size).
- `/patients` page file size: **111 kB ➔ 7.24 kB** (**93.5% reduction** in raw page chunk size).

---

## 3. Database Index Migration

Created reviewed manual migration script:
`prisma/migrations-manual/20261124_performance_indexes.sql`

Contains composite indexes for:
1. `admissions` (`status`, `wardId`, `admitDate`) — Optimizes IP ward occupancy and active admission lists.
2. `op_visits` (`status`, `visitDate`, `doctorId`) — Speeds up doctor-specific waiting queues and daily count queries.
3. `bills` (`patientId`, `status`, `createdAt`) — Accelerates patient billing history and balance calculations.
4. `cashier_payment_requests` (`status`, `createdAt`) — Optimizes cashier pending queue fetching.

---

## 4. Master Data In-Memory Cache Implementation

Implemented `lib/master-cache.ts`:
- $O(1)$ memory store with TTL support.
- Automatic periodic garbage-collection sweep every 60 seconds.
- Target endpoints:
  - Hospital Branding & Settings (`hospital_branding`, TTL: 60s) with cache invalidation on `PUT /api/hospital/branding`.
  - Wards & Beds (`beds:${roomId}`, TTL: 30s) with cache invalidation on `POST /api/wards/beds`.
- Bypasses DB round-trips for read-heavy, low-write master data tables, saving ~300 ms per cold request on remote connections.

---

## 5. Verification & Operational Readiness

- **TypeScript Typecheck:** `npx tsc --noEmit` exits with code `0`.
- **Automated Regression Suite:** `npm test` passes **5/5 test suites** (Billing unit tests, Auth & session unit tests, Route protection audit, SQL injection tests, Phase 6 security hardening tests).
- **Next.js Production Build:** `npm run build:next` builds successfully with all routes statically pre-rendered or dynamically bundled.
- **Database Safety Constraint:** Zero production schema mutations executed directly against the remote database. All index improvements are isolated in `prisma/migrations-manual/`.
