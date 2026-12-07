const { PrismaClient } = require('../node_modules/prisma-client-custom');
const prisma = new PrismaClient();

async function main() {
    console.log('🚀 Seeding 10 Asset Items...');

    // 1. Fetch necessary context
    const departments = await prisma.department.findMany();
    const categories = await prisma.assetCategory.findMany({
        include: {
            subCategories: {
                include: {
                    itemTypes: true
                }
            }
        }
    });
    const suppliers = await prisma.supplier.findMany();

    if (departments.length === 0 || categories.length === 0 || suppliers.length === 0) {
        throw new Error('Please run seed-assets.js and seed-suppliers.js first!');
    }

    const findItemType = (typeName) => {
        for (const cat of categories) {
            for (const sub of cat.subCategories) {
                const item = sub.itemTypes.find(t => t.name === typeName);
                if (item) return { catId: cat.id, subId: sub.id, typeId: item.id };
            }
        }
        return null;
    };

    const findDept = (name) => departments.find(d => d.name === name);
    const findSupplier = (namePrefix) => suppliers.find(s => s.name.startsWith(namePrefix));

    const assetData = [
        {
            name: 'GE Discovery XR656 Plus',
            typeName: 'X-Ray Machine',
            deptName: 'Radiology',
            mfg: 'GE Healthcare',
            model: 'XR656 Plus',
            cost: 8500000,
            supplier: 'MedTech'
        },
        {
            name: 'Siemens Magnetom Vida',
            typeName: 'MRI Scanner',
            deptName: 'Radiology',
            mfg: 'Siemens Healthineers',
            model: 'Magnetom Vida',
            cost: 45000000,
            supplier: 'MedTech'
        },
        {
            name: 'Hamilton-C6 Ventilator',
            typeName: 'Ventilator',
            deptName: 'ICU',
            mfg: 'Hamilton Medical',
            model: 'C6',
            cost: 1500000,
            supplier: 'BioCare'
        },
        {
            name: 'Mindray BeneVision N22',
            typeName: 'ECG Machine', // Closest to Patient Monitor in seed
            deptName: 'ICU',
            mfg: 'Mindray',
            model: 'N22',
            cost: 450000,
            supplier: 'BioCare'
        },
        {
            name: 'Stryker Prime X',
            typeName: 'Operating Table',
            deptName: 'Emergency',
            mfg: 'Stryker',
            model: 'Prime X',
            cost: 1200000,
            supplier: 'MedTech'
        },
        {
            name: 'Paramount A5 Series',
            typeName: 'Manual Hospital Bed',
            deptName: 'General Ward',
            mfg: 'Paramount Bed',
            model: 'A5',
            cost: 75000,
            supplier: 'MedTech'
        },
        {
            name: 'Invacare Action 3 NG',
            typeName: 'Wheelchair',
            deptName: 'Emergency',
            mfg: 'Invacare',
            model: 'Action 3',
            cost: 35000,
            supplier: 'MedTech'
        },
        {
            name: 'Dell Precision 7920 Tower',
            typeName: 'Clinical Workstation',
            deptName: 'IT Department',
            mfg: 'Dell',
            model: '7920',
            cost: 250000,
            supplier: 'MedTech'
        },
        {
            name: 'Cisco Catalyst 9300',
            typeName: 'Network Switch',
            deptName: 'IT Department',
            mfg: 'Cisco',
            model: 'C9300',
            cost: 350000,
            supplier: 'BioCare'
        },
        {
            name: 'Cummins C250D5',
            typeName: 'Diesel Generator',
            deptName: 'Maintenance',
            mfg: 'Cummins',
            model: 'C250D5',
            cost: 1800000,
            supplier: 'Global Maintenance'
        }
    ];

    for (let i = 0; i < assetData.length; i++) {
        const item = assetData[i];
        const ids = findItemType(item.typeName);
        const dept = findDept(item.deptName);
        const supplier = findSupplier(item.supplier);

        if (!ids || !dept || !supplier) {
            console.warn(`⚠️ Skipping ${item.name} - Missing relations (ids: ${!!ids}, dept: ${!!dept}, supplier: ${!!supplier})`);
            continue;
        }

        const assetCode = `AST-${new Date().getFullYear()}-${String(i + 1).padStart(3, '0')}`;
        const serialNumber = `SN-${Math.random().toString(36).substring(2, 10).toUpperCase()}`;

        await prisma.asset.upsert({
            where: { assetCode },
            update: {},
            create: {
                assetCode,
                name: item.name,
                manufacturer: item.mfg,
                model: item.model,
                serialNumber,
                purchaseCost: item.cost,
                purchaseDate: new Date(),
                expectedLifeYears: 10,
                status: 'ACTIVE',
                departmentId: dept.id,
                categoryId: ids.catId,
                subCategoryId: ids.subId,
                itemTypeId: ids.typeId,
                supplierId: supplier.id,
                notes: 'Automatically seeded sample asset'
            }
        });
        console.log(`✅ Asset: ${item.name} (${assetCode})`);
    }

    console.log('\n🎉 Finished seeding 10 asset items!');
}

main()
    .catch((e) => {
        console.error('❌ Error seeding assets:', e);
        process.exit(1);
    })
    .finally(async () => {
        await prisma.$disconnect();
    });
