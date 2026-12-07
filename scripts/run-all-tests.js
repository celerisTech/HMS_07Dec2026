/**
 * Unified Automated Test Suite Runner for Hospital Management System (HMS) [H7]
 */

const { execSync } = require('child_process');
const path = require('path');

console.log('================================================================');
console.log('       HMS AUTOMATED TEST RUNNER & SECURITY VERIFICATION        ');
console.log('================================================================\n');

const testSuites = [
    { name: 'Billing Calculation & Logic [H7]', script: 'tests/billing.test.js' },
    { name: 'Auth, Session & Edge Middleware [H7, C1, C5]', script: 'tests/auth-session.test.js' },
    { name: 'Route Protection & RBAC Audit [C1, C2, C3]', script: 'scripts/verify-route-auth.js' },
    { name: 'SQL Injection Regression Suite [C4]', script: 'scripts/test-sql-injection.js' },
    { name: 'Phase 6 Hardening Suite [H1, H4, H5, H6, H8, M1, M2]', script: 'scripts/test-phase6.js' },
];

let totalPassed = 0;
let totalFailed = 0;

for (const suite of testSuites) {
    console.log(`>>> Running: ${suite.name}...`);
    try {
        const fullPath = path.resolve(__dirname, '..', suite.script);
        const output = execSync(`node "${fullPath}"`, {
            encoding: 'utf8',
            stdio: ['inherit', 'pipe', 'pipe'],
        });
        console.log(output);
        console.log(`[PASSED] ${suite.name}\n----------------------------------------------------------------\n`);
        totalPassed++;
    } catch (err) {
        console.error(`[FAILED] ${suite.name}`);
        console.error(err.stdout || '');
        console.error(err.stderr || err.message);
        console.log('\n----------------------------------------------------------------\n');
        totalFailed++;
    }
}

console.log('================================================================');
console.log(`SUMMARY: ${totalPassed}/${testSuites.length} Test Suites Passed (${totalFailed} Failed)`);
console.log('================================================================');

if (totalFailed > 0) {
    process.exit(1);
} else {
    process.exit(0);
}
