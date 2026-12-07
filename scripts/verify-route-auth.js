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

const PUBLIC_ALLOW_LIST = new Set([
    'auth/login/route.ts',
    'auth/logout/route.ts',
    'auth/forgot-password/route.ts',
    'health/route.ts',
    'auth/session/route.ts',
]);

const routes = getRoutes('app/api');
const methods = ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'];
let failedRoutes = [];
let passedCount = 0;

for (const filePath of routes) {
    const rel = path.relative('app/api', filePath).replace(/\\/g, '/');
    if (PUBLIC_ALLOW_LIST.has(rel)) {
        passedCount++;
        continue;
    }

    const content = fs.readFileSync(filePath, 'utf8');

    // Special check for hospital/branding (GET is public read, PUT is protected)
    if (rel === 'hospital/branding/route.ts') {
        if (content.includes('withAuth(')) {
            passedCount++;
            continue;
        } else {
            failedRoutes.push({ file: rel, reason: 'PUT method missing withAuth' });
            continue;
        }
    }

    // Check if the route exports any method without withAuth
    let hasUnprotectedMethod = false;
    for (const m of methods) {
        // Direct function export that is not wrapped
        const directFunc = new RegExp(`export\\s+(async\\s+)?function\\s+${m}\\b`);
        if (directFunc.test(content)) {
            hasUnprotectedMethod = true;
            failedRoutes.push({ file: rel, reason: `Method ${m} is exported directly without withAuth` });
        }
    }

    if (!content.includes('withAuth(') && !hasUnprotectedMethod) {
        failedRoutes.push({ file: rel, reason: 'File does not contain withAuth wrapper' });
    } else if (!hasUnprotectedMethod) {
        passedCount++;
    }
}

console.log('----------------------------------------------------');
console.log(`Route Protection Audit: ${passedCount}/${routes.length} routes properly secured.`);
console.log('----------------------------------------------------');

if (failedRoutes.length > 0) {
    console.error(`Audit FAILED: ${failedRoutes.length} routes are unprotected:`);
    failedRoutes.forEach(f => console.error(`  - ${f.file}: ${f.reason}`));
    process.exit(1);
} else {
    console.log('Audit PASSED: Every API route is either wrapped with withAuth or on the verified public allow-list.');
    process.exit(0);
}
