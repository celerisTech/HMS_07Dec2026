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

function getRolesForRoute(relPath, method) {
    const norm = relPath.replace(/\\/g, '/');

    // Public
    if (norm === 'auth/login/route.ts' ||
        norm === 'auth/logout/route.ts' ||
        norm === 'auth/forgot-password/route.ts' ||
        norm === 'health/route.ts') {
        return 'PUBLIC';
    }
    if (norm === 'auth/session/route.ts' && method === 'GET') {
        return 'PUBLIC (Probe)';
    }
    if (norm === 'hospital/branding/route.ts' && method === 'GET') {
        return 'PUBLIC (Read)';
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
        return 'ADMIN';
    }

    // Financial / Cashier / Billing
    if (norm.startsWith('billing/') ||
        norm.startsWith('bills/') ||
        norm.startsWith('cashier/') ||
        norm.startsWith('payments/') ||
        norm.startsWith('reconciliation/')) {
        if (method === 'GET') {
            return 'AUTHENTICATED (*)';
        }
        return 'ADMIN, CASHIER, BILLING_CLERK, ACCOUNTANT';
    }

    // Clinical / Doctor / Prescriptions
    if (norm.startsWith('clinical/') ||
        norm.startsWith('eye-exam/') ||
        norm.startsWith('optical-prescription/') ||
        norm.startsWith('followup/')) {
        if (method === 'GET') return 'AUTHENTICATED (*)';
        return 'ADMIN, DOCTOR, NURSE, CONSULTANT';
    }

    if (norm.startsWith('doctors/')) {
        if (method === 'GET') return 'AUTHENTICATED (*)';
        return 'ADMIN, DOCTOR, CONSULTANT';
    }

    // Patients / Process flow
    if (norm.startsWith('patients/') ||
        norm.startsWith('patient-relations/') ||
        norm.startsWith('patient-workflow/') ||
        norm.startsWith('process-flow/')) {
        if (method === 'GET') return 'AUTHENTICATED (*)';
        return 'ADMIN, DOCTOR, NURSE, FRONT_DESK, RECEPTIONIST';
    }

    // OP
    if (norm.startsWith('op/')) {
        if (method === 'GET') return 'AUTHENTICATED (*)';
        return 'ADMIN, DOCTOR, NURSE, FRONT_DESK, RECEPTIONIST, CASHIER, BILLING_CLERK';
    }

    // IP
    if (norm.startsWith('ip/')) {
        if (method === 'GET') return 'AUTHENTICATED (*)';
        return 'ADMIN, DOCTOR, NURSE, CONSULTANT, WARD_MANAGEMENT, CASHIER';
    }

    // Diagnostics / Labs
    if (norm.startsWith('diagnostics/')) {
        if (method === 'GET') return 'AUTHENTICATED (*)';
        return 'ADMIN, DOCTOR, LAB_SERVICE, LAB_TECHNICIAN, LAB_BLOOD_TEST, LAB_XRAY, LAB_CT_SCAN, LAB_MRI, LAB_ULTRASOUND, LAB_URINE_TEST';
    }

    // Pharmacy / Inventory
    if (norm.startsWith('pharmacy/') || norm.startsWith('inventory/')) {
        if (method === 'GET') return 'AUTHENTICATED (*)';
        return 'ADMIN, PHARMACIST';
    }

    // Wards / Room items
    if (norm.startsWith('wards/') || norm.startsWith('room-items/')) {
        if (method === 'GET') return 'AUTHENTICATED (*)';
        return 'ADMIN, NURSE, WARD_MANAGEMENT';
    }

    // Infection control / Quality / Governance
    if (norm.startsWith('infection-control/') || norm.startsWith('quality/') || norm.startsWith('governance/')) {
        if (method === 'GET') return 'AUTHENTICATED (*)';
        return 'ADMIN, DOCTOR, NURSE';
    }

    // Packages / Surgeries
    if (norm.startsWith('packages/') || norm.startsWith('surgery-packages/')) {
        if (method === 'GET') return 'AUTHENTICATED (*)';
        return 'ADMIN, CASHIER, BILLING_CLERK, DOCTOR';
    }

    // Default Authenticated
    return 'AUTHENTICATED (*)';
}

const routes = getRoutes('app/api');
const methods = ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'];
let matrixRows = [];

for (const r of routes) {
    const content = fs.readFileSync(r, 'utf8');
    const rel = path.relative('app/api', r).replace(/\\/g, '/');
    const apiPath = '/api/' + rel.replace('/route.ts', '');

    for (const m of methods) {
        if (new RegExp('export\\s+(async\\s+)?function\\s+' + m + '\\b').test(content) ||
            new RegExp('export\\s+const\\s+' + m + '\\b').test(content)) {
            const roles = getRolesForRoute(rel, m);
            matrixRows.push({ apiPath, method: m, roles, file: rel });
        }
    }
}

matrixRows.sort((a, b) => a.apiPath.localeCompare(b.apiPath) || a.method.localeCompare(b.method));

let md = '# API Access Matrix\n\n';
md += '> Hospital Management System (HMS) — Route-by-Route Role-Based Access Control Matrix (RBAC)\n\n';
md += 'Audit finding references: [C1, C2, C3]\n\n';
md += '| API Route | HTTP Method | Allowed Roles / Access | Source File |\n';
md += '|---|---|---|---|\n';

for (const row of matrixRows) {
    md += `| \`${row.apiPath}\` | **${row.method}** | ${row.roles} | \`app/api/${row.file}\` |\n`;
}

fs.writeFileSync('docs/API_ACCESS_MATRIX.md', md, 'utf8');
console.log('Successfully generated docs/API_ACCESS_MATRIX.md with ' + matrixRows.length + ' endpoints.');
