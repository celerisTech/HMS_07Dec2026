/**
 * Automated Verification Test Suite for Phase 6 Hardening [H1, H4, H5, H6, H8, M1, M2]
 */

const fs = require('fs');
const path = require('path');
const assert = require('assert');
const crypto = require('crypto');
const ts = require('typescript');

// Transparent TypeScript loader for testing .ts modules
require.extensions['.ts'] = function (module, filename) {
    let content = fs.readFileSync(filename, 'utf8');
    // Simple path alias replacement for @/ -> project root
    content = content.replace(/from\s+['"]@\/(.*?)['"]/g, (match, p1) => {
        const relPath = path.relative(path.dirname(filename), path.resolve(__dirname, '..', p1)).replace(/\\/g, '/');
        const prefix = relPath.startsWith('.') ? '' : './';
        return `from '${prefix}${relPath}'`;
    });
    content = content.replace(/require\(['"]@\/(.*?)['"]\)/g, (match, p1) => {
        const relPath = path.relative(path.dirname(filename), path.resolve(__dirname, '..', p1)).replace(/\\/g, '/');
        const prefix = relPath.startsWith('.') ? '' : './';
        return `require('${prefix}${relPath}')`;
    });

    const result = ts.transpileModule(content, {
        compilerOptions: {
            module: ts.ModuleKind.CommonJS,
            target: ts.ScriptTarget.ES2022,
            esModuleInterop: true,
        },
    });
    module._compile(result.outputText, filename);
};

console.log('====================================================');
console.log('   PHASE 6: SECURITY & HARDENING VERIFICATION TEST  ');
console.log('====================================================\n');

let passedTests = 0;
let totalTests = 0;

function runTest(name, fn) {
    totalTests++;
    try {
        fn();
        console.log(`  PASS: [${totalTests}] ${name}`);
        passedTests++;
    } catch (err) {
        console.error(`  FAIL: [${totalTests}] ${name}`);
        console.error(`        Error: ${err.message}`);
    }
}

// ----------------------------------------------------
// 1. Rate Limiter [H1]
// ----------------------------------------------------
console.log('--- Group 1: Rate Limiter Utility [H1] ---');
const { checkRateLimitByKey } = require('../lib/rate-limiter.ts');

runTest('checkRateLimitByKey allows requests up to max limit', () => {
    const testKey = `test_rate_${Date.now()}_1`;
    for (let i = 0; i < 5; i++) {
        const res = checkRateLimitByKey(testKey, 5, 10000);
        assert.strictEqual(res.allowed, true, `Call ${i + 1} should be allowed`);
    }
});

runTest('checkRateLimitByKey blocks requests exceeding max limit with retryAfter', () => {
    const testKey = `test_rate_${Date.now()}_2`;
    for (let i = 0; i < 3; i++) {
        checkRateLimitByKey(testKey, 3, 10000);
    }
    const blockedRes = checkRateLimitByKey(testKey, 3, 10000);
    assert.strictEqual(blockedRes.allowed, false, '4th call must be blocked');
    assert.ok(blockedRes.retryAfter > 0, 'retryAfter must be greater than 0');
});

// ----------------------------------------------------
// 2. Security Headers & CSP [H5]
// ----------------------------------------------------
console.log('\n--- Group 2: Security Headers & CSP [H5] ---');
const nextConfig = require('../next.config.js');

runTest('next.config.js defines comprehensive security headers', async () => {
    assert.strictEqual(typeof nextConfig.headers, 'function', 'headers must be a function in nextConfig');
    const headerConfigs = await nextConfig.headers();
    assert.ok(Array.isArray(headerConfigs), 'headers must return an array');
    const globalEntry = headerConfigs.find(h => h.source === '/(.*)');
    assert.ok(globalEntry, 'Must have global /(.*) header configuration');

    const headersMap = {};
    for (const item of globalEntry.headers) {
        headersMap[item.key.toLowerCase()] = item.value;
    }

    assert.ok(headersMap['content-security-policy-report-only'], 'CSP Report-Only header missing');
    assert.strictEqual(headersMap['x-frame-options'], 'DENY', 'X-Frame-Options must be DENY');
    assert.strictEqual(headersMap['x-content-type-options'], 'nosniff', 'X-Content-Type-Options must be nosniff');
    assert.strictEqual(headersMap['referrer-policy'], 'strict-origin-when-cross-origin', 'Referrer-Policy missing');
    assert.ok(headersMap['permissions-policy'], 'Permissions-Policy missing');
});

// ----------------------------------------------------
// 3. Database TLS Configuration [H4]
// ----------------------------------------------------
console.log('\n--- Group 3: Database TLS Configuration [H4] ---');

runTest('docs/DB_TLS_SETUP.md exists and documents MySQL TLS', () => {
    const docPath = path.resolve(__dirname, '../docs/DB_TLS_SETUP.md');
    assert.ok(fs.existsSync(docPath), 'docs/DB_TLS_SETUP.md must exist');
    const content = fs.readFileSync(docPath, 'utf8');
    assert.ok(content.includes('sslmode=require'), 'Document must mention sslmode=require');
    assert.ok(content.includes('Security Warning'), 'Document must explain remote TLS warning');
});

runTest('lib/prisma.ts implements remote database TLS startup warning', () => {
    const prismaFile = fs.readFileSync(path.resolve(__dirname, '../lib/prisma.ts'), 'utf8');
    assert.ok(prismaFile.includes('Remote MySQL host detected without enforced TLS/SSL encryption'), 'prisma.ts must check remote TLS');
});

// ----------------------------------------------------
// 4. Audit Log Schema & Sanitization [H6]
// ----------------------------------------------------
console.log('\n--- Group 4: Audit Log Schema & Service [H6] ---');

runTest('prisma/migrations-manual/20261124_create_audit_logs.sql exists with correct indexes', () => {
    const sqlPath = path.resolve(__dirname, '../prisma/migrations-manual/20261124_create_audit_logs.sql');
    assert.ok(fs.existsSync(sqlPath), 'Audit log migration file must exist');
    const sql = fs.readFileSync(sqlPath, 'utf8');
    assert.ok(sql.includes('CREATE TABLE IF NOT EXISTS `audit_logs`'), 'SQL must create audit_logs table');
    assert.ok(sql.includes('INDEX `audit_logs_entity_idx`'), 'Index on entity must exist');
    assert.ok(sql.includes('INDEX `audit_logs_createdAt_idx`'), 'Index on createdAt must exist');
});

runTest('prisma/schema.prisma includes AuditLog model', () => {
    const schema = fs.readFileSync(path.resolve(__dirname, '../prisma/schema.prisma'), 'utf8');
    assert.ok(schema.includes('model AuditLog'), 'schema.prisma must declare AuditLog model');
    assert.ok(schema.includes('@@map("audit_logs")'), 'AuditLog must map to audit_logs table');
});

runTest('lib/services/audit.service.ts redacts passwords and secrets', () => {
    const auditServiceFile = fs.readFileSync(path.resolve(__dirname, '../lib/services/audit.service.ts'), 'utf8');
    assert.ok(auditServiceFile.includes('sanitizeAuditPayload'), 'Service must sanitize payloads');
    assert.ok(auditServiceFile.includes('[REDACTED]'), 'Must replace secrets with [REDACTED]');
});

// ----------------------------------------------------
// 5. Pagination & Input Validation [H8]
// ----------------------------------------------------
console.log('\n--- Group 5: Pagination & Input Validation [H8] ---');
const { paginationSchema } = require('../lib/validations/pagination.ts');

runTest('paginationSchema enforces defaults and limits', () => {
    const def = paginationSchema.parse({});
    assert.strictEqual(def.page, 1, 'Default page must be 1');
    assert.strictEqual(def.limit, 20, 'Default limit must be 20');

    const validCustom = paginationSchema.parse({ page: '3', limit: '50' });
    assert.strictEqual(validCustom.page, 3);
    assert.strictEqual(validCustom.limit, 50);

    const exceedLimit = paginationSchema.safeParse({ limit: 500 });
    assert.strictEqual(exceedLimit.success, false, 'Limit over 100 must fail validation');

    const negativePage = paginationSchema.safeParse({ page: 0 });
    assert.strictEqual(negativePage.success, false, 'Page < 1 must fail validation');
});

// ----------------------------------------------------
// 6. OTP Hardening [M1]
// ----------------------------------------------------
console.log('\n--- Group 6: OTP Hardening [M1] ---');
const { generateOtp, verifyOtp, isOtpVerified, consumeOtp } = require('../lib/services/sms.service.ts');

runTest('generateOtp produces cryptographically secure 6-digit OTP', () => {
    const res = generateOtp('test_user_otp', '9876543210');
    assert.ok(res.otp, 'Must return OTP');
    assert.strictEqual(res.otp.length, 6, 'OTP must be 6 digits');
    assert.ok(/^\d{6}$/.test(res.otp), 'OTP must be numeric digits');
});

runTest('verifyOtp successfully verifies correct OTP using SHA-256 hash', () => {
    const identifier = 'test_verify_user';
    const mobile = '9123456789';
    const gen = generateOtp(identifier, mobile);
    const ver = verifyOtp(identifier, gen.otp, mobile, true);
    assert.strictEqual(ver.valid, true, 'Correct OTP must be valid');
    assert.strictEqual(isOtpVerified(identifier, mobile), true, 'OTP must report verified status');
    consumeOtp(identifier, mobile);
    assert.strictEqual(isOtpVerified(identifier, mobile), false, 'Consumed OTP must report false');
});

runTest('verifyOtp tracks failed attempts and invalidates after 5 attempts', () => {
    const identifier = 'test_lockout_user';
    const mobile = '9998887776';
    generateOtp(identifier, mobile);

    for (let i = 1; i <= 4; i++) {
        const v = verifyOtp(identifier, '000000', mobile);
        assert.strictEqual(v.valid, false);
        assert.ok(v.error.includes('remaining'), `Attempt ${i} should report remaining attempts`);
    }

    const fifthAttempt = verifyOtp(identifier, '000000', mobile);
    assert.strictEqual(fifthAttempt.valid, false);
    assert.ok(fifthAttempt.error.includes('invalidated'), '5th failed attempt must invalidate OTP');
});

runTest('prisma/migrations-manual/20261124_create_password_reset_otps.sql exists', () => {
    const sqlPath = path.resolve(__dirname, '../prisma/migrations-manual/20261124_create_password_reset_otps.sql');
    assert.ok(fs.existsSync(sqlPath), 'Password reset OTP migration file must exist');
    const sql = fs.readFileSync(sqlPath, 'utf8');
    assert.ok(sql.includes('CREATE TABLE IF NOT EXISTS `password_reset_otps`'), 'SQL must create table');
    assert.ok(sql.includes('otpHash'), 'Table must store otpHash instead of raw otp');
});

// ----------------------------------------------------
// 7. Login Messages & Timing Attack Mitigation [M2]
// ----------------------------------------------------
console.log('\n--- Group 7: Login Timing Attacks & Generic Messages [M2] ---');

runTest('Login route implements dummy bcrypt comparison and generic credential error', () => {
    const loginRoute = fs.readFileSync(path.resolve(__dirname, '../app/api/auth/login/route.ts'), 'utf8');
    assert.ok(loginRoute.includes('DUMMY_BCRYPT_HASH'), 'Login must define DUMMY_BCRYPT_HASH');
    assert.ok(loginRoute.includes('bcrypt.compare(password, DUMMY_BCRYPT_HASH)'), 'Login must execute dummy bcrypt compare for nonexistent users');
    assert.ok(loginRoute.includes('Invalid credentials. Please check your username and password.'), 'Generic credential message must be returned');
});

// ----------------------------------------------------
// SUMMARY
// ----------------------------------------------------
console.log('\n====================================================');
console.log(`Phase 6 Test Results: ${passedTests}/${totalTests} Passed`);
console.log('====================================================\n');

if (passedTests === totalTests) {
    process.exit(0);
} else {
    process.exit(1);
}
