# Technical Debt & Build Safety Tracking [M4]

This document catalogs existing technical debt, build configurations, and deferred refactoring items across the Hospital Management System (HMS).

---

## 1. TypeScript Build Status: ENFORCED (`ignoreBuildErrors: false`)

As of Phase 7:
- All active TypeScript compilation errors across components, chart interfaces, employee models, process flow hierarchies, and settings forms have been resolved.
- `npx tsc --noEmit` exits with **0 errors**.
- `next.config.js` now strictly enforces TypeScript build checks (`ignoreBuildErrors: false`).

---

## 2. ESLint Rules & Legacy Debt

Next.js build currently retains `eslint: { ignoreDuringBuilds: true }` to avoid build failure on stylistic/linting rules across ~166 existing route handlers:

1. **`@typescript-eslint/no-explicit-any`**:
   - Multiple legacy route handlers use `any` for request payloads, Prisma query results, and dynamic filters.
   - Refactoring all 750+ instances of `any` directly in a single release carries high regression risk for existing hospital billing and clinical flows.
   - *Plan*: Incrementally migrate each domain module to Zod schemas (as done for infection control, incidents, governance, user management, and pagination in Phases 4, 5, and 6).

2. **`@typescript-eslint/no-unused-vars`**:
   - Several legacy utility handlers destructure parameters (e.g., `_`, `error`) that are caught but unused.
   - *Plan*: Clean up unused variables during domain-specific feature updates.

3. **Chart.js Line Datasets (`GrowthChart.tsx`)**:
   - ChartData generic typing in Chart.js v4 requires strict number arrays or point coordinate tuples. Components use `as any` casting for heterogeneous coordinate layers.
