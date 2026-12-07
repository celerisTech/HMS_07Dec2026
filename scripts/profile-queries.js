const path = require('path');
const fs = require('fs');

// Load environment from .env
const envPath = path.resolve(process.cwd(), '.env');
if (fs.existsSync(envPath)) {
    for (const line of fs.readFileSync(envPath, 'utf8').split('\n')) {
        const trimmed = line.trim();
        if (!trimmed || trimmed.startsWith('#')) continue;
        const eqIdx = trimmed.indexOf('=');
        if (eqIdx > 0) {
            process.env[trimmed.slice(0, eqIdx).trim()] = trimmed.slice(eqIdx + 1).trim().replace(/^['"](.*)['"]$/, '$1');
        }
    }
}

const { PrismaClient } = require('prisma-client-custom');
const prisma = new PrismaClient({ log: [{ emit: 'event', level: 'query' }] });

let queryCount = 0;
let totalDur = 0;
let slowCount = 0;

prisma.$on('query', (e) => {
    queryCount++;
    totalDur += e.duration;
    if (e.duration >= 200) slowCount++;
});

async function profile(name, fn) {
    queryCount = 0;
    totalDur = 0;
    slowCount = 0;
    const t0 = Date.now();
    try {
        await fn();
        const wallTime = Date.now() - t0;
        console.log(
            name.padEnd(32),
            `| Queries: ${String(queryCount).padStart(2)}`,
            `| DB Dur: ${String(Math.round(totalDur)).padStart(4)}ms`,
            `| Wall: ${String(wallTime).padStart(4)}ms`,
            `| Slow (>200ms): ${slowCount}`
        );
        return { name, queryCount, totalDur: Math.round(totalDur), wallTime, slowCount };
    } catch (err) {
        console.log(name.padEnd(32), `| ERROR: ${err.message.slice(0, 50)}`);
        return { name, queryCount: 0, totalDur: 0, wallTime: 0, slowCount: 0, error: err.message };
    }
}

async function run() {
    console.log('========================================================================');
    console.log('   PRISMA QUERY & LATENCY PROFILER FOR TOP 20 CORE API ENDPOINTS       ');
    console.log('========================================================================');

    const results = [];

    // 1. Auth / Me
    results.push(await profile('1. Auth Current Session', async () => {
        await prisma.user.findFirst({
            select: { id: true, username: true, role: true, privilege: true, branch: true, permissions: true, phone: true, email: true }
        });
    }));

    // 2. Dashboard Stats (cold)
    results.push(await profile('2. Dashboard Stats (Cold)', async () => {
        const today = new Date(); today.setHours(0,0,0,0);
        const tomorrow = new Date(today); tomorrow.setDate(tomorrow.getDate() + 1);
        await Promise.all([
            prisma.patient.count({ where: { createdAt: { gte: today, lt: tomorrow } } }),
            prisma.employee.count({ where: { isActive: true, role: 'DOCTOR' } }),
            prisma.oPVisit.count({ where: { visitDate: { gte: today, lt: tomorrow } } }),
            prisma.bill.count({ where: { billType: 'OP', paymentStatus: 'PENDING' } }),
            prisma.bill.count({ where: { billType: 'IP', paymentStatus: 'PENDING' } }),
            prisma.patient.findMany({ take: 5, orderBy: { createdAt: 'desc' } }),
            prisma.oPVisit.findMany({ take: 5, orderBy: { createdAt: 'desc' } }),
            prisma.oPVisit.count({ where: { status: 'WAITING' } }),
            prisma.patient.count({ where: { patientType: 'EMERGENCY' } }),
            prisma.employee.findMany({ where: { isActive: true, role: 'DOCTOR' }, take: 10 })
        ]);
    }));

    // 3. Dashboard Analytics (cold)
    results.push(await profile('3. Dashboard Analytics (Cold)', async () => {
        const today = new Date(); today.setHours(0,0,0,0);
        const tomorrow = new Date(today); tomorrow.setDate(tomorrow.getDate() + 1);
        const weekAgo = new Date(today); weekAgo.setDate(weekAgo.getDate() - 7);
        const monthStart = new Date(today.getFullYear(), today.getMonth(), 1);
        await Promise.all([
            prisma.bill.aggregate({ where: { createdAt: { gte: today, lt: tomorrow } }, _sum: { totalAmount: true } }),
            prisma.bill.aggregate({ where: { createdAt: { gte: weekAgo } }, _sum: { totalAmount: true } }),
            prisma.bill.aggregate({ where: { createdAt: { gte: monthStart } }, _sum: { totalAmount: true } }),
            prisma.admission.count({ where: { admissionDate: { gte: today, lt: tomorrow } } }),
            prisma.admission.count({ where: { status: 'discharged', dischargeDate: { gte: today, lt: tomorrow } } }),
            prisma.patient.count(),
            prisma.ward.findMany({ include: { rooms: { include: { beds: true } } } }),
            prisma.bill.aggregate({ where: { paymentStatus: 'PENDING' }, _sum: { totalAmount: true } }),
            prisma.admission.findMany({ where: { status: 'admitted' }, take: 10 })
        ]);
    }));

    // 4. Patients List
    results.push(await profile('4. Patients List (Paginated)', async () => {
        await Promise.all([
            prisma.patient.findMany({ skip: 0, take: 25, orderBy: { createdAt: 'desc' } }),
            prisma.patient.count()
        ]);
    }));

    // 5. OP Visits Queue
    results.push(await profile('5. OP Visits Queue', async () => {
        await Promise.all([
            prisma.oPVisit.findMany({ skip: 0, take: 25, orderBy: { visitDate: 'desc' } }),
            prisma.oPVisit.count()
        ]);
    }));

    // 6. OP Visits Stats
    results.push(await profile('6. OP Visits Stats', async () => {
        const today = new Date(); today.setHours(0,0,0,0);
        const tomorrow = new Date(today); tomorrow.setDate(tomorrow.getDate() + 1);
        await Promise.all([
            prisma.oPVisit.count({ where: { visitDate: { gte: today, lt: tomorrow } } }),
            prisma.oPVisit.count({ where: { visitDate: { gte: today, lt: tomorrow }, status: 'COMPLETED' } }),
            prisma.oPVisit.count({ where: { visitDate: { gte: today, lt: tomorrow }, status: 'IN_PROGRESS' } }),
            prisma.oPVisit.count({ where: { visitDate: { gte: today, lt: tomorrow }, status: 'WAITING' } })
        ]);
    }));

    // 7. IP Admissions
    results.push(await profile('7. IP Admissions List', async () => {
        await Promise.all([
            prisma.admission.findMany({
                skip: 0,
                take: 25,
                include: { patient: true, ward: true, room: true, bed: true },
                orderBy: { admissionDate: 'desc' }
            }),
            prisma.admission.count()
        ]);
    }));

    // 8. IP Dashboard Stats
    results.push(await profile('8. IP Dashboard Stats', async () => {
        const today = new Date(); today.setHours(0,0,0,0);
        const tomorrow = new Date(today); tomorrow.setDate(tomorrow.getDate() + 1);
        await Promise.all([
            prisma.admission.count({ where: { status: 'admitted' } }),
            prisma.admission.count({ where: { admissionDate: { gte: today, lt: tomorrow } } }),
            prisma.admission.count({ where: { status: 'discharged', dischargeDate: { gte: today, lt: tomorrow } } }),
            prisma.bed.count({ where: { status: 'OCCUPIED' } })
        ]);
    }));

    // 9. IP Active Inpatients
    results.push(await profile('9. IP Active Inpatients', async () => {
        await prisma.admission.findMany({
            where: { status: 'admitted' },
            include: { patient: true, room: true, bed: true, ward: true },
            take: 25
        });
    }));

    // 10. IP Billing Overview
    results.push(await profile('10. IP Billing Overview', async () => {
        await Promise.all([
            prisma.bill.findMany({
                where: { billType: 'IP' },
                include: { patient: true, admission: true },
                take: 25,
                orderBy: { createdAt: 'desc' }
            }),
            prisma.bill.count({ where: { billType: 'IP' } })
        ]);
    }));

    // 11. OP Billing Overview
    results.push(await profile('11. OP Billing Overview', async () => {
        await Promise.all([
            prisma.bill.findMany({
                where: { billType: 'OP' },
                include: { patient: true, opVisit: true },
                take: 25,
                orderBy: { createdAt: 'desc' }
            }),
            prisma.bill.count({ where: { billType: 'OP' } })
        ]);
    }));

    // 12. Bills List
    results.push(await profile('12. Bills List (General)', async () => {
        await Promise.all([
            prisma.bill.findMany({
                take: 25,
                include: { patient: true },
                orderBy: { createdAt: 'desc' }
            }),
            prisma.bill.count()
        ]);
    }));

    // 13. Cashier Summary
    results.push(await profile('13. Cashier Summary', async () => {
        const requests = await prisma.cashierPaymentRequest.findMany();
        await prisma.asset.findMany({ include: { supplier: true } });
        const opVisitIds = requests.map(r => r.opVisitId).filter(Boolean);
        if (opVisitIds.length > 0) {
            await prisma.oPVisit.findMany({ where: { id: { in: opVisitIds } }, select: { id: true, tokenNumber: true } });
        }
    }));

    // 14. Cashier Payment Requests
    results.push(await profile('14. Cashier Payment Requests', async () => {
        await Promise.all([
            prisma.cashierPaymentRequest.findMany({ take: 25, orderBy: { createdAt: 'desc' } }),
            prisma.cashierPaymentRequest.count()
        ]);
    }));

    // 15. Diagnostics Master Tests
    results.push(await profile('15. Diagnostics Master Tests', async () => {
        await prisma.diagnosticTest.findMany({ orderBy: { testName: 'asc' } });
    }));

    // 16. Pharmacy Medicines (Raw SQL)
    results.push(await profile('16. Pharmacy Medicines', async () => {
        await prisma.$queryRawUnsafe('SELECT * FROM billing_items WHERE is_active = 1 ORDER BY item_name ASC');
        await prisma.$queryRawUnsafe('SELECT item_id, SUM(current_stock) as batch_stock FROM billing_item_batches WHERE is_active = 1 GROUP BY item_id').catch(() => []);
    }));

    // 17. Wards & Rooms
    results.push(await profile('17. Wards & Rooms', async () => {
        await prisma.ward.findMany({
            include: { rooms: { include: { beds: true } } }
        });
    }));

    // 18. Ward Beds Status
    results.push(await profile('18. Ward Beds Status', async () => {
        await prisma.bed.findMany({ orderBy: { bedNumber: 'asc' } });
    }));

    // 19. Employees Directory
    results.push(await profile('19. Employees Directory', async () => {
        await prisma.employee.findMany({ orderBy: { firstName: 'asc' } });
    }));

    // 20. Hospital Settings & Branding
    results.push(await profile('20. Hospital Settings & Branding', async () => {
        await prisma.hospitalSettings.findFirst();
    }));

    await prisma.$disconnect();

    fs.writeFileSync(
        path.resolve(process.cwd(), 'scripts/query-profile-result.json'),
        JSON.stringify(results, null, 2)
    );
    console.log('\nQuery profiling completed and saved to scripts/query-profile-result.json');
}

run();
