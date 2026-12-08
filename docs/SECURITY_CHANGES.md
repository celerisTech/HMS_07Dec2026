# HMS Security Hardening — Changelog of Security Fixes

This document records every security fix implemented, files modified, verification procedures, and any potential breaking changes.

---

## Finding C6: Committed and Packaged Secrets Cleanup (Phase 1)

### Severity
**Critical** (C6)

### Issue Description
1. Sensitive configuration files (`.env`, `.env.local`, `.env.production`, `.env (2).zip`) were committed in version control.
2. The real production `.env` was explicitly packaged inside the desktop installer via electron-builder configuration in `package.json` (`build.files` included `".env"`), distributing database connection strings and passwords to every end-user machine.
3. Database backup dumps (`Dump20261013/`), patient uploads (`public/uploads/`), template dumps (`docx_template_extracted/`), and debug scripts (`scripts/debug/import-database.js`, `direct_fix_db.js`, `test_db.js`) contained hardcoded database credentials and patient medical images/records.

### Remediation Applied
1. **Removed `.env` from Installer**: Edited `package.json` to remove `".env"` from electron-builder's `files` list and explicitly excluded sensitive directories:
   `!public/uploads/**/*`, `!**/.env*`, `!Dump*/**`, `!**/*.sql`, `!scratch/**`, `!tmp/**`, `!scripts/debug/**`, `!docx_template_extracted/**`, `!.test_doctor_change.js`.
2. **Replaced Hardcoded Credentials with Environment Reads**:
   - `scripts/debug/import-database.js`: replaced hardcoded connection with `process.env.DB_*` reads.
   - `scripts/debug/direct_fix_db.js`: replaced hardcoded credentials with `process.env.DATABASE_URL` / `process.env.DB_*`.
   - `scripts/debug/test_db.js`: replaced hardcoded connection with `process.env.DATABASE_URL`.
   - `scripts/debug/seed_rbac.js`: replaced hardcoded seed password with `process.env.SEED_DEFAULT_PASSWORD`.
   - `prisma/seed.ts`: replaced hardcoded seed password with `process.env.SEED_DEFAULT_PASSWORD`.
3. **Comprehensive `.gitignore` Update**:
   - Explicitly ignored `.env*` (preserving `!.env.example`), `Dump*/`, `*.sql`, `scratch/`, `tmp/`, `scripts/debug/`, `docx_template_extracted/`, `.test_doctor_change.js`, and `public/uploads/`.
   - Untracked all these files from the git index via `git rm --cached` without touching files on disk.
4. **Documented `.env.example`**:
   - Created a comprehensive `.env.example` documenting all configuration keys (`DATABASE_URL`, `SESSION_SECRET`, `GEMINI_API_KEY`, `MSG91_AUTH_KEY`, `MSG91_TEMPLATE_ID`, `DATABASE_SSL`, etc.) with secure placeholder values.
5. **Manual Checklist**:
   - Documented exact step-by-step instructions in [`docs/SECRETS_ROTATION_CHECKLIST.md`](file:///d:/Nithish_projects/HMS27102026/docs/SECRETS_ROTATION_CHECKLIST.md) for rotating the MySQL user password, Gemini key, MSG91 auth key, and permanently scrubbing historical commits using `git-filter-repo` or BFG.

### Files Touched
- `package.json`
- `.gitignore`
- `.env.example`
- `scripts/debug/import-database.js`
- `scripts/debug/direct_fix_db.js`
- `scripts/debug/test_db.js`
- `scripts/debug/seed_rbac.js`
- `prisma/seed.ts`
- `docs/SECRETS_ROTATION_CHECKLIST.md`

### Verification Procedure
1. Verified `package.json` electron-builder `files` list no longer contains `".env"`.
2. Verified `git ls-files .env* "Dump*" "*.sql"` returns only `.env.example`.
3. Verified `npm run build:next` builds cleanly.

### Breaking Changes
None. Electron already contains Keytar logic for reading `DATABASE_URL` from the OS vault or prompting the setup dialog if missing.

---

## Finding C5 & M3: Session Secret Hardening and Idle Timeout Enforcement (Phase 2)

### Severity
- **Critical** (C5): Hardcoded fallback secret in `lib/session.ts`
- **Medium** (M3): Unbounded 30-day session lifetime and missing idle timeout

### Issue Description
1. `lib/session.ts` used a hardcoded fallback secret (`'fallback-dev-secret-change-in-production'`) whenever `SESSION_SECRET` or `JWT_SECRET` was absent in the environment. This allowed an attacker with knowledge of the public repo to forge or decrypt iron-session cookies.
2. The session cookie was configured with `maxAge: 60 * 60 * 24 * 30` (30 days) with no idle timeout mechanism. A session left on a workstation in a hospital environment remained valid for a month.

### Remediation Applied
1. **Removed Hardcoded Fallback Secret [C5]**:
   - `lib/session.ts`: completely removed `'fallback-dev-secret-change-in-production'`.
   - Added `getSessionSecret()` which strictly enforces that `process.env.SESSION_SECRET` is set and has a minimum length of 32 high-entropy characters. If missing or short, it throws a fatal startup error: `[Security] FATAL: SESSION_SECRET is missing or less than 32 characters in length.`
2. **Automated 48-Byte Secure Keytar Provisioning in Electron [C5]**:
   - `electron/main.ts`: added `getOrCreateSessionSecret()` backed by OS Keychain (Keytar account `SESSION_SECRET`).
   - On initial production run, generates 48 cryptographic random bytes (`crypto.randomBytes(48).toString('hex')` = 96 hex characters) and stores it securely in Keytar.
   - Passes the generated secret to the local Next.js server via `process.env.SESSION_SECRET`.
   - In local development mode, automatically reads `SESSION_SECRET` from `.env.local` / `.env`.
3. **Reduced Session Lifetime & Enforced 30-Minute Idle Timeout [M3]**:
   - Default session `maxAge` is reduced from 30 days to **12 hours** (configurable via `process.env.SESSION_MAX_AGE_HOURS`).
   - Added `lastActivity` and `createdAt` timestamps to `SessionData`.
   - `createSession(user)` records `createdAt: Date.now()` and `lastActivity: Date.now()`.
   - `getSession()` checks `now - session.lastActivity > 30 * 60 * 1000` (30 minutes). If exceeded, it calls `session.destroy()`, logs a security audit warning, and returns `null`.
   - Implemented a throttled rolling activity timer: touches `lastActivity = now` only when at least 60 seconds have passed since the previous write, avoiding unnecessary cookie writes on rapid API queries.

### What Happens to Existing Sessions
1. **Cryptographic Invalidation**: Any cookie previously sealed with the fallback secret (`'fallback-dev-secret-change-in-production'`) will fail HMAC/AES verification with the new 32+ character key. `iron-session` safely rejects it, and `getSession()` returns `null`.
2. **Forced Re-Authentication**: Users with existing active sessions will be cleanly redirected to the login screen upon their next request.
3. **No App Crashes or State Corruption**: The session handling treats unseal failures and expired sessions identically to logged-out users. Upon logging in again, they receive a newly sealed cookie backed by the 48-byte Keytar key with the 12h maxAge and 30m idle timeout.

### Files Touched
- `lib/session.ts`
- `electron/main.ts`
- `.env.local`
- `.env`

### Verification Procedure
1. Verified `npx tsc -p electron/tsconfig.json` compiles with zero errors.
2. Verified `npm run build:next` builds with exit code 0.
3. Verified `getSessionSecret()` throws when `SESSION_SECRET` is unset or less than 32 characters.
4. Verified `getMaxAgeSeconds()` defaults to 12 hours (43,200 seconds) and respects `SESSION_MAX_AGE_HOURS`.
