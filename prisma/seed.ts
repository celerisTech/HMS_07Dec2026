const { PrismaClient } = require('../node_modules/prisma-client-custom');
const { hash } = require('bcryptjs');

const prisma = new PrismaClient();

const roles = [
    { username: 'admin_user', role: 'ADMIN', privilege: 'ADMIN', label: 'Admin' },
    { username: 'doctor_user', role: 'DOCTOR', privilege: 'DOCTOR', label: 'Doctor' },
    { username: 'nurse_user', role: 'EMPLOYEE', privilege: 'NURSE', label: 'Nurse' },
    { username: 'cashier_user', role: 'CASHIER', privilege: 'CASHIER', label: 'Cashier' },
    { username: 'blood_test', role: 'EMPLOYEE', privilege: 'LAB_BLOOD_TEST', label: 'Lab: Blood Test' },
    { username: 'ct_scan', role: 'EMPLOYEE', privilege: 'LAB_CT_SCAN', label: 'Lab: CT Scan' },
    { username: 'mri_scan', role: 'EMPLOYEE', privilege: 'LAB_MRI', label: 'Lab: MRI' },
    { username: 'ultrasound', role: 'EMPLOYEE', privilege: 'LAB_ULTRASOUND', label: 'Lab: Ultrasound' },
    { username: 'urine_test', role: 'EMPLOYEE', privilege: 'LAB_URINE_TEST', label: 'Lab: Urine Test' },
    { username: 'xray_scan', role: 'EMPLOYEE', privilege: 'LAB_XRAY', label: 'Lab: X-Ray' },
    { username: 'asset_mgr', role: 'EMPLOYEE', privilege: 'ASSET_MANAGEMENT', label: 'Asset Management' },
    { username: 'ward_mgr', role: 'EMPLOYEE', privilege: 'WARD_MANAGEMENT', label: 'Ward Management' },
    { username: 'front_desk', role: 'EMPLOYEE', privilege: 'FRONT_DESK', label: 'Front Desk' },
];

async function main() {
    console.log('🚀 Starting database seed...');

    const defaultPassword = await hash(process.env.SEED_DEFAULT_PASSWORD || 'hms123', 10);

    for (const data of roles) {
        // 1. Create User
        const user = await prisma.user.upsert({
            where: { username: data.username },
            update: {
                role: data.role,
                privilege: data.privilege,
                isActive: true,
            },
            create: {
                username: data.username,
                email: `${data.username}@hospital.com`,
                password: defaultPassword,
                role: data.role,
                privilege: data.privilege,
                isActive: true,
            },
        });

        // 2. Create corresponding Employee linked to the User
        const employeeCode = `EMP-${data.privilege.substring(0, 3)}-${Math.floor(100 + Math.random() * 900)}`;
        
        await prisma.employee.upsert({
            where: { id: user.id },
            update: {
                employeeType: data.privilege,
                employeeCode,
            },
            create: {
                id: user.id,
                employeeCode,
                firstName: (data.label.split(':').pop() || '').trim(),
                lastName: 'Staff',
                employeeType: data.privilege,
                phone: '1234567890',
                email: `${data.username}@hospital.com`,
                dateOfJoining: new Date(),
                employmentStatus: 'ACTIVE',
            },
        });

        console.log(`✅ Seeded: ${data.label} (Username: ${data.username})`);
    }

    console.log('\n🎉 Database seeding completed successfully!');
    console.log('\n📝 Login Details:');
    console.log('Default Password: 🔑 hms123');
    console.log('\nUsernames:\n' + roles.map(r => ` - ${r.username} (${r.label})`).join('\n'));
}

main()
    .catch((e) => {
        console.error('❌ Error seeding database:', e);
        process.exit(1);
    })
    .finally(async () => {
        await prisma.$disconnect();
    });

