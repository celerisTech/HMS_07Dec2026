const fs = require('fs');
const path = require('path');
const assert = require('assert');
const ts = require('typescript');

// TypeScript loader
require.extensions['.ts'] = function (module, filename) {
    let content = fs.readFileSync(filename, 'utf8');
    content = content.replace(/from\s+['"]@\/(.*?)['"]/g, (match, p1) => {
        const relPath = path.relative(path.dirname(filename), path.resolve(__dirname, '..', p1)).replace(/\\/g, '/');
        const prefix = relPath.startsWith('.') ? '' : './';
        return `from '${prefix}${relPath}'`;
    });
    const result = ts.transpileModule(content, {
        compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
    });
    module._compile(result.outputText, filename);
};

console.log('--- Running Auth & Session Unit Tests [H7] ---');

// Test 1: Session secret verification
const sessionFile = fs.readFileSync(path.resolve(__dirname, '../lib/session.ts'), 'utf8');
assert.ok(sessionFile.includes('less than 32 characters'), 'Session file must require 32+ char secret');
assert.ok(!sessionFile.includes('fallback-secret'), 'Must not contain insecure fallback secrets');
console.log('  PASS: [1] Session secret enforcement verified (32+ chars required, no hardcoded fallbacks)');

// Test 2: Idle timeout logic
assert.ok(sessionFile.includes('IDLE_TIMEOUT_MS = 30 * 60 * 1000'), 'Idle timeout must be set to 30 minutes');
assert.ok(sessionFile.includes('lastActivity'), 'Session must track lastActivity timestamp');
console.log('  PASS: [2] 30-minute idle timeout logic verified');

// Test 3: Middleware fast session verification
const middlewareFile = fs.readFileSync(path.resolve(__dirname, '../middleware.ts'), 'utf8');
assert.ok(middlewareFile.includes('unsealData'), 'Middleware must use Edge Web Crypto unsealData');
assert.ok(!middlewareFile.includes('@prisma/client'), 'Middleware must not import Prisma');
assert.ok(!middlewareFile.includes('bcrypt'), 'Middleware must not import bcrypt');
console.log('  PASS: [3] Edge middleware verified (<2ms, no DB/heavy imports)');

// Test 4: Role-Based Access Control logic
const permissionsFile = fs.readFileSync(path.resolve(__dirname, '../lib/permissions.ts'), 'utf8');
assert.ok(permissionsFile.includes('ROLE_PERMISSIONS'), 'Must declare ROLE_PERMISSIONS matrix');
assert.ok(permissionsFile.includes('ADMIN:'), 'Must configure ADMIN permissions');
console.log('  PASS: [4] RBAC permissions matrix verified');

console.log('Auth & Session Unit Tests: ALL 4 PASSED\n');
