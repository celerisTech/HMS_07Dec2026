const fs = require('fs');
const path = require('path');

function getRoutes(dir) {
    let results = [];
    const list = fs.readdirSync(dir);
    list.forEach(file => {
        const full = path.join(dir, file);
        const stat = fs.statSync(full);
        if (stat && stat.isDirectory()) {
            results = results.concat(getRoutes(full));
        } else if (file === 'route.ts') {
            results.push(full);
        }
    });
    return results;
}

function getRolesForRoute(normRel, method) {
    const norm = normRel.replace(/\\/g, '/');

    // Public routes — no withAuth
    if (norm === 'auth/login/route.ts' ||
        norm === 'auth/logout/route.ts' ||
        norm === 'auth/forgot-password/route.ts' ||
        norm === 'health/route.ts') {
        return null;
    }
    if (norm === 'auth/session/route.ts' && method === 'GET') {
        return null;
    }
    if (norm === 'hospital/branding/route.ts' && method === 'GET') {
        return null;
    }

    // Admin Only
    if (norm.startsWith('admin/') ||
        norm.startsWith('users/') ||
        norm.startsWith('roles/') ||
        norm.startsWith('system/') ||
        norm.startsWith('debug') ||
        norm.startsWith('repair/') ||
        norm.startsWith('test-') ||
        norm === 'auth/register/route.ts' ||
        norm === 'auth/signup/route.ts' ||
        (norm === 'hospital/branding/route.ts' && method !== 'GET') ||
        norm.startsWith('hospital/')) {
        return "['ADMIN']";
    }

    // Financial / Cashier / Billing
    if (norm.startsWith('billing/') ||
        norm.startsWith('bills/') ||
        norm.startsWith('cashier/') ||
        norm.startsWith('payments/') ||
        norm.startsWith('reconciliation/')) {
        if (method === 'GET') return "'*'";
        return "['ADMIN', 'CASHIER', 'BILLING_CLERK', 'ACCOUNTANT']";
    }

    // Clinical / Doctor / Prescriptions
    if (norm.startsWith('clinical/') ||
        norm.startsWith('eye-exam/') ||
        norm.startsWith('optical-prescription/') ||
        norm.startsWith('followup/')) {
        if (method === 'GET') return "'*'";
        return "['ADMIN', 'DOCTOR', 'NURSE', 'CONSULTANT']";
    }

    if (norm.startsWith('doctors/')) {
        if (method === 'GET') return "'*'";
        return "['ADMIN', 'DOCTOR', 'CONSULTANT']";
    }

    // Patients / Process flow
    if (norm.startsWith('patients/') ||
        norm.startsWith('patient-relations/') ||
        norm.startsWith('patient-workflow/') ||
        norm.startsWith('process-flow/')) {
        if (method === 'GET') return "'*'";
        return "['ADMIN', 'DOCTOR', 'NURSE', 'FRONT_DESK', 'RECEPTIONIST']";
    }

    // OP
    if (norm.startsWith('op/')) {
        if (method === 'GET') return "'*'";
        return "['ADMIN', 'DOCTOR', 'NURSE', 'FRONT_DESK', 'RECEPTIONIST', 'CASHIER', 'BILLING_CLERK']";
    }

    // IP
    if (norm.startsWith('ip/')) {
        if (method === 'GET') return "'*'";
        return "['ADMIN', 'DOCTOR', 'NURSE', 'CONSULTANT', 'WARD_MANAGEMENT', 'CASHIER']";
    }

    // Diagnostics / Labs
    if (norm.startsWith('diagnostics/')) {
        if (method === 'GET') return "'*'";
        return "['ADMIN', 'DOCTOR', 'LAB_SERVICE', 'LAB_TECHNICIAN', 'LAB_BLOOD_TEST', 'LAB_XRAY', 'LAB_CT_SCAN', 'LAB_MRI', 'LAB_ULTRASOUND', 'LAB_URINE_TEST']";
    }

    // Pharmacy / Inventory
    if (norm.startsWith('pharmacy/') || norm.startsWith('inventory/')) {
        if (method === 'GET') return "'*'";
        return "['ADMIN', 'PHARMACIST']";
    }

    // Wards / Room items
    if (norm.startsWith('wards/') || norm.startsWith('room-items/')) {
        if (method === 'GET') return "'*'";
        return "['ADMIN', 'NURSE', 'WARD_MANAGEMENT']";
    }

    // Infection control / Quality / Governance
    if (norm.startsWith('infection-control/') || norm.startsWith('quality/') || norm.startsWith('governance/')) {
        if (method === 'GET') return "'*'";
        return "['ADMIN', 'DOCTOR', 'NURSE']";
    }

    // Packages / Surgeries
    if (norm.startsWith('packages/') || norm.startsWith('surgery-packages/')) {
        if (method === 'GET') return "'*'";
        return "['ADMIN', 'CASHIER', 'BILLING_CLERK', 'DOCTOR']";
    }

    return "'*'";
}

const routes = getRoutes('app/api');
const methods = ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'];
let modifiedCount = 0;

for (const filePath of routes) {
    const rel = path.relative('app/api', filePath).replace(/\\/g, '/');
    let content = fs.readFileSync(filePath, 'utf8');

    // Skip already fully configured routes
    if (rel === 'auth/register/route.ts' ||
        rel === 'auth/signup/route.ts' ||
        rel === 'users/[id]/route.ts' ||
        rel === 'auth/login/route.ts' ||
        rel === 'auth/logout/route.ts' ||
        rel === 'auth/forgot-password/route.ts' ||
        rel === 'health/route.ts' ||
        rel === 'auth/session/route.ts') {
        continue;
    }

    const exportedMethods = [];
    for (const m of methods) {
        // Match `export async function GET` or `export function GET`
        const regexFunc = new RegExp(`export\\s+(async\\s+)?function\\s+${m}\\b`);
        // Match `export const GET = ...`
        const regexConst = new RegExp(`export\\s+const\\s+${m}\\b`);

        if (regexFunc.test(content) || regexConst.test(content)) {
            const role = getRolesForRoute(rel, m);
            if (role) {
                exportedMethods.push({ method: m, role });
            }
        }
    }

    if (exportedMethods.length === 0) continue;

    let updated = content;
    const exportsToAdd = [];

    for (const { method, role } of exportedMethods) {
        // If already wrapped with withAuth, skip this method
        const alreadyWrapped = new RegExp(`export\\s+const\\s+${method}\\s*=\\s*withAuth\\b`).test(updated);
        if (alreadyWrapped) continue;

        // Replace `export async function METHOD` with `async function _hms_METHOD`
        const funcRegex = new RegExp(`export\\s+(async\\s+)?function\\s+${method}\\b`);
        if (funcRegex.test(updated)) {
            updated = updated.replace(funcRegex, (_, isAsync) => `${isAsync || ''}function _hms_${method}`);
            exportsToAdd.push(`export const ${method} = withAuth(_hms_${method}, ${role});`);
        } else {
            // Check for `export const METHOD = ...` where it's not withAuth
            const constRegex = new RegExp(`export\\s+const\\s+${method}\\s*=\\s*`);
            if (constRegex.test(updated)) {
                updated = updated.replace(constRegex, `const _hms_${method} = `);
                exportsToAdd.push(`export const ${method} = withAuth(_hms_${method}, ${role});`);
            }
        }
    }

    if (exportsToAdd.length > 0) {
        // Add import { withAuth } from '@/lib/api-auth'; if not present
        if (!updated.includes("import { withAuth } from '@/lib/api-auth'")) {
            updated = "import { withAuth } from '@/lib/api-auth';\n" + updated;
        }

        updated = updated.trimEnd() + '\n\n// Role-based authorization wrappers [C1, C2]\n' + exportsToAdd.join('\n') + '\n';
        fs.writeFileSync(filePath, updated, 'utf8');
        modifiedCount++;
    }
}

console.log(`Applied withAuth to ${modifiedCount} route files.`);
