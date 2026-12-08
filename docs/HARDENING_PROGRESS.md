# Security Hardening Progress

**Branch**: `security-hardening`  
**Current Phase**: Complete (All Phases 0 - 8 Completed)  
**Status**: All Security & Performance Hardening Goals Achieved  

---

## Findings Checklist

| ID | Severity | Description | Phase | Status | Notes |
|---|---|---|---|---|---|
| **C1** | Critical | Authentication missing across API routes | Phase 3 | Done | Edge-compatible middleware + `withAuth` wrapper across all 167 routes |
| **C2** | Critical | Authorization missing on sensitive actions | Phase 3 | Done | RBAC matrix (docs/API_ACCESS_MATRIX.md) & module privilege checks |
| **C3** | Critical | Privilege escalation in user endpoints / registration | Phase 3 | Done | ADMIN-only registration & user update guardrails, Zod validated, bcrypt cost 12 |
| **C4** | Critical | SQL Injection via `$queryRawUnsafe` / `$executeRawUnsafe` | Phase 4 | Done | Rewrote raw concatenations with bound parameters (?) & module Zod validations; 25/25 automated tests pass |
| **C5** | Critical | Hardcoded fallback session secret | Phase 2 | Done | Removed fallback; enforced 32+ char secret check; 48-byte Keytar generation in Electron |
| **C6** | Critical | Committed & packaged secrets in repo & installer | Phase 1 | Done | Scrubbed `.env`, updated .gitignore & package.json builder files; manual checklist in docs/SECRETS_ROTATION_CHECKLIST.md |
| **H1** | High | Missing rate limiting on auth & write endpoints | Phase 6 | Done | In-memory sliding-window limiter; 5/5m login/OTP, 180/m writes |
| **H2** | High | Exposed debug & test endpoints | Phase 5 | Done | Removed dangerous routes (/api/debug/*, /api/test-employee-db, /api/doctors/fix-availability) & empty test folders |
| **H3** | High | Unrestricted file upload & public serving of patient files | Phase 5 | Done | Magic byte validation (JPEG/PNG/WebP/PDF), 5MB size limit, UUID server filenames, authenticated serving route (/api/uploads/[filename]) |
| **H4** | High | Unencrypted remote MySQL database connection | Phase 6 | Done | Configurable TLS, startup warning for remote hosts, docs/DB_TLS_SETUP.md |
| **H5** | High | Missing security headers & CSP | Phase 6 | Done | Next.js headers: Report-Only CSP, DENY frame-ancestors, nosniff, strict-origin Referrer-Policy, Permissions-Policy |
| **H6** | High | Missing audit logs for critical hospital operations | Phase 6 | Done | AuditLog table migration, non-blocking `writeAudit` logging with credential redaction, ADMIN query API |
| **H7** | High | Absence of automated test suite | Phase 7 | Done | Unified test runner (`npm test`) covering billing, auth, RBAC, SQL injection, and security hardening (5/5 suites pass) |
| **H8** | High | Missing request body/query input validation | Phase 6 | Done | Modular Zod schemas & pagination limits (max 100 limit safeguard) |
| **M1** | Medium | In-memory OTP storage & weak OTP generation | Phase 6 | Done | `crypto.randomInt`, SHA-256 hashed storage, max 5 attempts invalidation, DB migration |
| **M2** | Medium | Username enumeration via login error messages | Phase 6 | Done | Constant-time dummy bcrypt compare on nonexistent users & generic "Invalid credentials" |
| **M3** | Medium | Unbounded session lifetime / missing idle timeout | Phase 2 | Done | 12h maxAge (SESSION_MAX_AGE_HOURS) + 30m idle timeout via lastActivity |
| **M4** | Medium | TypeScript & ESLint errors ignored during build | Phase 7 | Done | Resolved all TypeScript compilation errors; enforced strict build typecheck (`ignoreBuildErrors: false`); documented debt in docs/TECH_DEBT.md |
| **M5** | Medium | Unstructured `console.*` logging & PHI leakage | Phase 7 | Done | Winston daily rotate logger (`lib/logger.ts`) with automated PHI redaction (patient names, phones, Aadhaar, MRN) & audit separation |
| **M6** | Medium | Insecure and unverified backup scripts | Phase 7 | Done | Hardened backup script (`scripts/backup-db.js`) with Gzip + AES-256-GCM encryption & roundtrip integrity verification; built `scripts/restore-db.js` |
| **M7** | Medium | Vulnerable dependencies (`xlsx`, etc.) | Phase 7 | Done | Analyzed `npm audit` advisories; verified client-side export bounds; delivered comprehensive `docs/VULNERABILITY_EXCEPTIONS.md` |

---

## Phase Execution Checklist

- [x] **Phase 0: Performance baseline**
  - [x] Create branch `security-hardening`
  - [x] Initialize progress tracking (`docs/HARDENING_PROGRESS.md`)
  - [x] Add dev-only Prisma query logger (`$on('query')`) with slow-query (>200ms) detection
  - [x] Create `scripts/perf-baseline.js` for 20 high-traffic API endpoints
  - [x] Configure `@next/bundle-analyzer` and record First Load JS & top 10 chunks
  - [x] Record Electron start-to-login screen time
  - [x] Generate `docs/PERF_BASELINE.md`
  - [x] Present numbers & top 10 bottlenecks for approval (GATE)
- [x] **Phase 1: Secrets cleanup [C6]**
  - [x] Audit and catalog all committed secrets and configuration files
  - [x] Replace hardcoded credentials in scripts with `process.env` reads
  - [x] Exclude `.env*`, `Dump*/`, `*.sql`, `scratch/`, `tmp/`, `scripts/debug/`, `docx_template_extracted/`, `.test_doctor_change.js`, `public/uploads` from git and electron-builder
  - [x] Keep and document `.env.example` with placeholders
  - [x] Deliver manual checklist for password rotation, API keys, and git history purge in `docs/SECRETS_ROTATION_CHECKLIST.md`
- [x] **Phase 2: Session secret and lifetime [C5, M3]**
  - [x] Remove hardcoded fallback secret in `lib/session.ts` and require 32+ char `SESSION_SECRET`
  - [x] Add 48-byte Keytar random secret generation in `electron/main.ts` for first run and pass to Next server
  - [x] Configure 12-hour maxAge (`SESSION_MAX_AGE_HOURS`) and enforce 30-minute idle timeout via `lastActivity`
  - [x] Document migration and invalidation behavior for existing sessions in `docs/SECURITY_CHANGES.md`
- [x] **Phase 3: Authentication and authorization everywhere [C1, C2, C3]**
  - [x] Create root `middleware.ts` verifying iron-session cookie (Edge Web Crypto, <0.5ms) and 401 JSON for unauthenticated `/api/*`
  - [x] Public allow-list: `/api/auth/login`, `/api/auth/logout`, `/api/auth/forgot-password`, `/api/health`, `/api/hospital/branding` (GET), `/api/auth/session` (GET)
  - [x] Unauthenticated HTML page requests redirect to `/login` with return destination (`from`)
  - [x] Wrap all API routes with `withAuth` and RBAC roles/privileges (`lib/api-auth.ts`)
  - [x] Generate comprehensive `docs/API_ACCESS_MATRIX.md` covering all 296 endpoints across 167 routes
  - [x] Harden `/api/auth/register` and `/api/auth/signup` (ADMIN only, Zod validated, bcrypt cost 12, no self role escalation)
  - [x] Harden `PATCH /api/users/[id]` and `DELETE /api/users/[id]` (ADMIN only, whitelist fields, block self role escalation & deactivation, remove plainPassword storage, bcrypt cost 12, invalidate auth cache)
  - [x] Add global client interceptor `app/components/AuthInterceptor.tsx` and `lib/fetch-client.ts` to cleanly handle 401 (logout + redirect) and 403 (forbidden toast)
  - [x] Deliver automated audit test `scripts/verify-route-auth.js` proving 167/167 routes are protected
- [x] **Phase 4: SQL injection [C4]**
  - [x] Audit all raw SQL usages across `app/` and `lib/`
  - [x] Eliminate string interpolation and dynamic concatenation in `infection-control/hai`, `cssd`, `bmw`
  - [x] Eliminate string interpolation and dynamic concatenation in `quality/incidents`, `patient-relations/grievances`, `governance/policies`, and `governance/committee-minutes`
  - [x] Add module-level Zod schemas (`lib/validations/infection-control.ts`, `lib/validations/clinical-incident.ts`, `lib/validations/governance.ts`) to strictly validate wards, dates, IDs, and enums
  - [x] Deliver automated security test suite `scripts/test-sql-injection.js` proving `' OR '1'='1` and UNION injection payloads are treated strictly as literal data (25/25 tests pass)
- [x] **Phase 5: Attack surface cleanup [H2, H3]**
  - [x] Removed dangerous debug and test routes: `/api/debug/admissions`, `/api/doctors/fix-availability`, `/api/test-employee-db` and empty directories `app/api/debug-meds`, `app/api/test-db`, `app/api/repair`
  - [x] Hardened `/api/upload` and `/api/upload/diagnostics` with magic bytes verification (JPEG, PNG, WebP, PDF only)
  - [x] Enforced configurable 5 MB max file size limit and path traversal stripping
  - [x] Stored files with randomized server-side UUID filenames in private `uploads/` directory outside public web root
  - [x] Replaced Base64 return payloads with authenticated file serving route `/api/uploads/[filename]`
  - [x] Created `app/api/uploads/[filename]/route.ts` protected with `withAuth` and `nosniff` headers to serve patient files
  - [x] Delivered automated test suite `scripts/test-attack-surface.js` verifying route deletion, magic bytes rejection, traversal sanitization, and size constraints (18/18 tests pass)
- [x] **Phase 6: Hardening [H1, H4, H5, H6, H8, M1, M2]**
  - [x] **Rate limiting [H1]:** In-memory sliding-window utility (`lib/rate-limiter.ts`) with bounded memory (60s timer). Applied to login, OTP generation/verification, user registration, and write requests.
  - [x] **Security headers & CSP [H5]:** Added security headers in `next.config.js` (`Content-Security-Policy-Report-Only`, `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy`).
  - [x] **Database TLS [H4]:** Configured configurable MySQL TLS support, documented server configuration in `docs/DB_TLS_SETUP.md`, and added startup warning check in `lib/prisma.ts`.
  - [x] **Audit logs [H6]:** Created `prisma/migrations-manual/20261124_create_audit_logs.sql`, added `AuditLog` model to `prisma/schema.prisma`, built non-blocking `writeAudit()` in `lib/services/audit.service.ts` with recursive credential sanitization/redaction, and added ADMIN-only query API (`/api/admin/audit-logs`).
  - [x] **Input validation & pagination [H8]:** Created `lib/validations/pagination.ts` enforcing page min 1, limit min 1 max 100 default 20 to protect against pagination denial-of-service.
  - [x] **OTP hardening [M1]:** Replaced Math.random with `crypto.randomInt(100000, 1000000)`, stored SHA-256 hashes instead of raw OTPs, enforced 10-minute expiry, max 5 attempts invalidation, and delivered `prisma/migrations-manual/20261124_create_password_reset_otps.sql`.
  - [x] **Login messages & timing attack mitigation [M2]:** Standardized generic "Invalid credentials. Please check your username and password." for both unknown user and wrong password; added constant-time dummy bcrypt comparison against static cost-12 hash for unknown users.
  - [x] **Automated test suite:** Created `scripts/test-phase6.js` covering all 7 hardening areas (14/14 tests pass).
- [x] **Phase 7: Quality and operations [H7, M4, M5, M6, M7]**
  - [x] **Automated test suite [H7]:** Built `scripts/run-all-tests.js` (wired to `npm test`) covering billing calculations (`tests/billing.test.js`), auth/session lifecycle (`tests/auth-session.test.js`), route authorization audit (`scripts/verify-route-auth.js`), SQL injection regression (`scripts/test-sql-injection.js`), and Phase 6 security hardening (`scripts/test-phase6.js`). 5/5 test suites pass.
  - [x] **Build safety & technical debt [M4]:** Fixed all TypeScript compilation errors across components, chart interfaces, employee models, process flow hierarchies, and settings forms. Enabled strict TypeScript verification during Next.js production builds (`ignoreBuildErrors: false`). Documented legacy stylistic ESLint debt in `docs/TECH_DEBT.md`.
  - [x] **Structured logging & PHI protection [M5]:** Implemented Winston daily rotate logger in `lib/logger.ts` with automated PHI redaction (patient names, phone numbers, Aadhaar, MRN, credentials) and dedicated audit file transport (`logs/audit-%DATE%.log`).
  - [x] **Encrypted database backups [M6]:** Hardened `scripts/backup-db.js` with Gzip compression and AES-256-GCM encryption (`BACKUP_ENCRYPTION_KEY`), verified dump integrity, and authored `scripts/restore-db.js` with `--dry-run` and `--apply` capabilities.
  - [x] **Dependency vulnerability audit [M7]:** Performed audit of project dependencies, documented risk assessments and mitigations for `xlsx`, `zod`, and build-time packages in `docs/VULNERABILITY_EXCEPTIONS.md`.
- [x] **Phase 8: Performance and responsiveness**
  - [x] **Database Composite Indexes:** Designed reviewed manual SQL migration `prisma/migrations-manual/20261124_performance_indexes.sql` and updated `prisma/schema.prisma` with composite indexes for `Admission`, `OPVisit`, `Bill`, and `CashierPaymentRequest`.
  - [x] **Master Data Caching:** Created high-performance in-memory cache utility (`lib/master-cache.ts`) with $O(1)$ lookup, TTL, automatic garbage collection, and write-through invalidation. Applied to hospital branding/settings (`/api/hospital/branding`) and bed occupancy (`/api/wards/beds`).
  - [x] **N+1 and Query Latency Elimination:** Concurrently executed independent Prisma queries via `Promise.all` in `/api/cashier/summary` and `/api/patients`, eliminating serial roundtrips over high-latency remote database connections.
  - [x] **Code Splitting & Bundle Optimization:** Dynamically imported heavy sub-tabs and modal forms (`next/dynamic`, `ssr: false`) across `/ip/admissions/[id]`, `/patients`, `/admin/assets`, and `/admin/assets/amc`. Reduced First Load JS on the largest page (`/ip/admissions/[id]`) by 48.1% (451 kB -> 234 kB) and raw page size by 90% (195 kB -> 19.7 kB).
  - [x] **Final Performance Benchmark:** Executed 20-run latency benchmark across all 20 high-traffic API routes; delivered comprehensive `docs/PERF_RESULTS.md` comparing baseline vs post-hardening metrics.
  - [x] **Full Regression Verification:** Verified 100% pass rate across TypeScript (`npx tsc --noEmit`), automated test suites (`npm test`), and production Next.js compilation (`npm run build:next`).
