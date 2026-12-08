# Hospital Management System (HMS) — Phase 0 Performance Baseline

**Date:** November 24, 2026  
**Branch:** `security-hardening`  
**Environment:** Next.js 14.2.33, Electron 31.0.0, Prisma 5.22.0, Remote MySQL (127.0.0.1 Next binding)  
**Database Latency:** Remote MySQL server with ~294 ms single-query round-trip ping time.

---

## 1. Top 20 Most Used API Endpoints (Latency & Query Metrics)

Measured over 20 runs per endpoint using production Next.js runtime against the remote MySQL database:

| # | Endpoint Name | Route Path | p50 (ms) | p95 (ms) | Prisma Queries / Req | Notes / Query Profile |
|---|---|---|---|---|---|---|
| 1 | Auth Current Session | `GET /api/auth/me` | 15 | 16 | 1 | Cached in `auth-cache` after first hit (1-2 queries cold) |
| 2 | Dashboard Stats | `GET /api/dashboard/stats` | 16 | 21 | 10 | 15s in-memory cache; runs 10 parallel Prisma queries on cold/refresh |
| 3 | Dashboard Analytics | `GET /api/dashboard/analytics` | 16 | 22 | 17 | 15s cache; runs 17 queries aggregating revenue, admissions, ward counts |
| 4 | Patients List | `GET /api/patients?page=1&limit=25` | 50 | 61 | 2 | Paginated findMany + count; regex/digit filters |
| 5 | OP Visits Queue | `GET /api/op/visits?page=1&limit=25` | 14 | 17 | 2 | Visits findMany + total count |
| 6 | OP Visits Stats | `GET /api/op/visits/stats` | 16 | 22 | 4 | Parallel count queries across waiting, in-progress, completed |
| 7 | IP Admissions List | `GET /api/ip/admissions?page=1&limit=25` | 15 | 25 | 2 | Heavy `include` joining patient, ward, room, and bed |
| 8 | IP Dashboard Stats | `GET /api/ip/dashboard/stats` | 14 | 24 | 8 | Bed occupancy, admissions count, active inpatient count |
| 9 | IP Active Inpatients | `GET /api/ip/dashboard/active-admissions` | 15 | 21 | 1 | Active inpatient list with multi-level includes |
| 10 | IP Billing Overview | `GET /api/billing/ip?page=1&limit=25` | 16 | 24 | 4 | IP bills with patient and admission joined |
| 11 | OP Billing Overview | `GET /api/billing/op?page=1&limit=25` | 16 | 21 | 4 | OP bills with patient and visit joined |
| 12 | Bills List (General) | `GET /api/bills?page=1&limit=25` | 15 | 17 | 3 | Bills findMany with patient relation |
| 13 | Cashier Summary | `GET /api/cashier/summary` | 126 | 144 | 4 | **Slow:** Unbounded queries + JS in-memory loop aggregation (~2,838ms DB cold) |
| 14 | Cashier Payment Requests | `GET /api/cashier/payment-requests` | 117 | 153 | 2 | **Slow:** Pending cashier payment requests findMany + count |
| 15 | Diagnostics Master Tests | `GET /api/admin/diagnostics` / `/api/diagnostics` | 15 | 18 | 1 | Unbounded test list query |
| 16 | Pharmacy Medicines | `GET /api/pharmacy/medicines` | 79 | 109 | 2 | **Slow:** `$queryRawUnsafe` full scan of `billing_items` + in-memory batch join |
| 17 | Wards & Rooms | `GET /api/wards` | 16 | 20 | 3 | Nested relations `ward -> rooms -> beds` (541ms DB cold) |
| 18 | Ward Beds Status | `GET /api/wards/beds` | 46 | 53 | 1 | Unbounded bed table findMany sorted by bedNumber |
| 19 | Employees Directory | `GET /api/employees` | 50 | 67 | 1 | Unbounded employee findMany (201ms DB cold) |
| 20 | Hospital Settings & Branding | `GET /api/admin/hospital-settings` | 16 | 21 | 1 | Single-row settings query |

---

## 2. Frontend Bundle Analysis (First Load JS & Chunks)

**Shared First Load JS across all routes:** `87.7 kB`  
- `chunks/fd9d1056-04204616b5ac5987.js` (Root Layout & Core UI): `53.6 kB` (raw: `168.8 KB`)  
- `chunks/2117-500839224b93535c.js`: `31.9 kB`  
- Other shared runtime chunks: `2.13 kB`  

### Top 10 Largest Routes by First Load JS

| # | Route | Page Size | First Load JS | Key Content / Heavy Dependencies |
|---|---|---|---|---|
| 1 | `/ip/admissions/[id]` | 195 kB | **451 kB** | Giant admission chart, MAR, clinical forms, vitals, nursing notes |
| 2 | `/admin/assets` | 7.56 kB | **385 kB** | Asset management, export tables, document generation |
| 3 | `/admin/assets/[id]` | 9.28 kB | **380 kB** | Asset history, maintenance modal, disposal dialogs |
| 4 | `/admin/assets/amc` | 7.59 kB | **377 kB** | AMC tracking, renewal workflows |
| 5 | `/admin/assets/reports` | 1.88 kB | **366 kB** | Asset reporting with Chart.js / xlsx export |
| 6 | `/patients` | 111 kB | **299 kB** | Full patient master registry, details modal, history |
| 7 | `/ip/admissions/new` | 32.8 kB | **274 kB** | New admission intake form with multi-step workflows |
| 8 | `/settings` | 30.3 kB | **250 kB** | Hospital configuration, database setup forms |
| 9 | `/reconciliation` | 96.2 kB | **247 kB** | Financial reconciliation and ledger review tables |
| 10 | `/ip/dashboard` | 22.8 kB | **236 kB** | IP ward overview, bed status grids, admission queues |

### Top 10 Largest JavaScript Chunks (Webpack Bundle Analysis)

| # | Chunk Name | Raw Size | Gzip Size (approx) | Associated Routes / Modules |
|---|---|---|---|---|
| 1 | `page-872593ab24e0d848.js` | **989.7 KB** | ~195 kB | `/ip/admissions/[id]/page` (Giant monolith page) |
| 2 | `8cda0151-ee40015dc62f99aa.js` | **390.6 KB** | ~98 kB | `/admin/assets/*` (`xlsx`, `docx`, export tools) |
| 3 | `2170a4aa-12e2c49e2422fd87.js` | **270.2 KB** | ~72 kB | `/reconciliation/page` (Financial reconciliation table) |
| 4 | `6895-a4ded9e58ecf2ba1.js` | **211.0 KB** | ~58 kB | Shared IP components (`/ip/admissions/[id]`, `/ip/dashboard`, `/ip/admissions/new`) |
| 5 | `ad2866b8-d9a081783e4ea5b3.js` | **193.9 KB** | ~52 kB | `/admin/assets/*` (Asset modals & reporting) |
| 6 | `page-815ef1c057b72fc6.js` | **169.3 KB** | ~48 kB | `/patients/page` (Patient list and search views) |
| 7 | `fd9d1056-04204616b5ac5987.js` | **168.8 KB** | ~53.6 kB | Root layout shared chunk |
| 8 | `page-39475126f3d8d4a9.js` | **159.4 KB** | ~44 kB | `/settings/page` |
| 9 | `ca377847-de4df119633c7421.js` | **158.0 KB** | ~43 kB | `/patients/page` |
| 10 | `843-63a853b49604cf7b.js` | **154.0 KB** | ~41 kB | Clinical note editors (`/ip/admissions/[id]`, `/op/visits/[id]`) |

---

## 3. Electron Startup Baseline (Cold Boot)

Measured from Electron process invocation to fully interactive login screen:

| Component Phase | Time (ms) | Description / Notes |
|---|---|---|
| Electron Main Runtime Init | ~70 ms | Loading Electron core, keytar credential lookup |
| Remote DB Serial Check (`SELECT 1`) | ~300 ms | **Serial blocking bottleneck:** Remote DB ping executed before Next.js boots |
| Next.js Server `app.prepare()` | ~290 ms | Production Next.js server initialization |
| HTTP Server Listen & Port Bind | ~15 ms | Binding to `127.0.0.1:3000` |
| First GET `/login` HTML Response | ~80 ms | Next.js server-renders login page shell |
| Chromium Renderer & React Hydration | ~665 ms | Electron BrowserWindow loads and paints login screen |
| **Total Start-to-Login-Screen Time** | **~1,420 ms (1.42 s)** | Measured cold boot duration |

---

## 4. Top 10 Bottlenecks Ranked by Impact

1. **Remote Database Network Latency & Multi-Query Amplification (Impact: Critical)**
   - Single DB round-trip ping is ~294 ms.
   - When endpoints run 10–17 queries in sequence or parallel without local caching, DB round-trip latency dominates wall-clock time.

2. **Dashboard Stats & Analytics Massive Query Burst (Impact: High)**
   - `/api/dashboard/analytics` executes 17 separate Prisma queries on cold/refresh; `/api/dashboard/stats` executes 10 queries.
   - Currently relies on volatile 15s in-memory variables. Cold hits or concurrent requests hit the remote DB with 27 total queries.

3. **Unbounded Queries Without Server-Side Pagination (Impact: High)**
   - ~41 routes (e.g., `/api/cashier/summary`, `/api/pharmacy/medicines`, `/api/wards/beds`, `/api/employees`, `/api/diagnostics`) perform `findMany` or raw SQL with no `take` / `limit`.
   - As hospital records grow, these endpoints download entire database tables over the remote connection.

4. **Monolithic Page Bundles & Giant Single Chunks (Impact: High)**
   - `/ip/admissions/[id]` produces a single chunk of **989.7 KB** and a First Load JS of **451 kB**.
   - `/patients` produces **299 kB** First Load JS; `/reconciliation` is **247 kB**.
   - All tabs (clinical forms, MAR, nursing notes, vitals, surgeries) are bundled synchronously into the initial page chunk rather than split with `next/dynamic`.

5. **Heavy Export & Processing Libraries Bundled in Initial Route Load (Impact: High)**
   - `xlsx` (0.18.5), `jspdf`, `html2canvas`, and `docx` are imported eagerly in modals, injecting ~390 KB into asset management and reporting routes (`/admin/assets/*`).
   - Moving these to dynamic `import()` on button click will strip ~390 KB from initial route load.

6. **In-Memory JavaScript Aggregations Instead of SQL Aggregates (Impact: Medium-High)**
   - `/api/cashier/summary` fetches all payment requests and asset rows into Node.js memory and iterates through them to sum cash/UPI totals in JavaScript, driving latency to 126–144ms p50.
   - Should be replaced with database `groupBy` and `_sum` aggregations.

7. **Raw SQL Injection Surface & Unindexed Pharmacy Scans (Impact: Medium-High)**
   - `/api/pharmacy/medicines` uses `$queryRawUnsafe` with manual batch stock sub-queries and in-memory Map joining, taking 79–109ms p50.

8. **Serial Database Check Blocking Electron Server Boot (Impact: Medium)**
   - `electron/main.ts` connects to Prisma and executes `SELECT 1` *before* initiating `nextApp.prepare()`.
   - Running the DB check in parallel with Next server boot and splash screen display will save ~300ms of startup latency.

9. **Heavy Multi-Table `include:` Payloads (Impact: Medium)**
   - ~166 occurrences of `include:` across API routes load entire sub-models with dozens of unneeded columns instead of narrow `select:`.

10. **Lack of Stale-While-Revalidate / Client Cache Layer (Impact: Medium)**
    - ~97 client components fetch raw data in `useEffect` on every mount with no caching or de-duplication, refetching the same static tables (wards, departments, doctors, tariffs) repeatedly.
