const { PrismaClient } = require('../node_modules/prisma-client-custom');
const prisma = new PrismaClient();

const departments = [
    { name: 'Radiology', description: 'Diagnostic imaging department' },
    { name: 'Cardiology', description: 'Heart and vascular care' },
    { name: 'Neurology', description: 'Neurological sciences' },
    { name: 'Emergency', description: '24/7 Emergency care services' },
    { name: 'ICU', description: 'Intensive Care Unit' },
    { name: 'General Ward', description: 'Standard inpatient care' },
    { name: 'Laboratory', description: 'Clinical testing and diagnostics' },
    { name: 'Maintenance', description: 'Facility and equipment maintenance' },
    { name: 'IT Department', description: 'Health informatics and infrastructure' }
];

const assetHierarchy = [
    {
        name: 'Medical Equipment',
        description: 'Core clinical and diagnostic equipment',
        subCategories: [
            {
                name: 'Diagnostics',
                itemTypes: ['X-Ray Machine', 'MRI Scanner', 'CT Scanner', 'Ultrasound Machine', 'ECG Machine', 'Pulse Oximeter']
            },
            {
                name: 'Life Support',
                itemTypes: ['Ventilator', 'Defibrillator', 'Anesthesia Machine', 'Dialysis Machine', 'Infusion Pump']
            },
            {
                name: 'Surgical',
                itemTypes: ['Surgical Laser', 'Electrocautery Machine', 'Operating Table', 'Surgical Light']
            }
        ]
    },
    {
        name: 'Hospital Furniture',
        description: 'Furniture for patient care and facility use',
        subCategories: [
            {
                name: 'Patient Room',
                itemTypes: ['Manual Hospital Bed', 'ICU Electric Bed', 'Bedside Locker', 'Overbed Table', 'Patient Recliner']
            },
            {
                name: 'General',
                itemTypes: ['Stretcher', 'Wheelchair', 'IV Stand', 'Crash Cart', 'Exam Table']
            }
        ]
    },
    {
        name: 'IT & Electronics',
        description: 'Computing and communication infrastructure',
        subCategories: [
            {
                name: 'Computing',
                itemTypes: ['Clinical Workstation', 'Laptop', 'Tablet', 'Server', 'Printer']
            },
            {
                name: 'Networking',
                itemTypes: ['Network Switch', 'Wi-Fi Access Point', 'Router', 'Firewall']
            }
        ]
    },
    {
        name: 'Facilities',
        description: 'Building and utility management assets',
        subCategories: [
            {
                name: 'Power & Utility',
                itemTypes: ['Diesel Generator', 'Online UPS', 'Voltage Stabilizer', 'Solar Inverter']
            },
            {
                name: 'Climate Control',
                itemTypes: ['Central AC Unit', 'Split AC', 'Medical Refrigerator', 'Autoclave']
            }
        ]
    }
];

async function main() {
    console.log('🚀 Starting Asset Management Seeding...');

    // 1. Seed Departments
    console.log('--- Seeding Departments ---');
    for (const Dept of departments) {
        await prisma.department.upsert({
            where: { name: Dept.name },
            update: { description: Dept.description },
            create: Dept
        });
        console.log(`✅ Dept: ${Dept.name}`);
    }

    // 2. Seed Asset Hierarchy (Categories -> SubCategories -> ItemTypes)
    console.log('\n--- Seeding Asset Hierarchy ---');
    for (const catData of assetHierarchy) {
        const category = await prisma.assetCategory.upsert({
            where: { name: catData.name },
            update: { description: catData.description },
            create: {
                name: catData.name,
                description: catData.description
            }
        });
        console.log(`📂 Category: ${category.name}`);

        for (const subCatData of catData.subCategories) {
            const subCategory = await prisma.assetSubCategory.upsert({
                where: {
                    categoryId_name: {
                        categoryId: category.id,
                        name: subCatData.name
                    }
                },
                update: {},
                create: {
                    name: subCatData.name,
                    categoryId: category.id
                }
            });
            console.log(`  └─ 📁 SubCategory: ${subCategory.name}`);

            for (const typeName of subCatData.itemTypes) {
                await prisma.assetItemType.upsert({
                    where: {
                        subCategoryId_name: {
                            subCategoryId: subCategory.id,
                            name: typeName
                        }
                    },
                    update: {},
                    create: {
                        name: typeName,
                        subCategoryId: subCategory.id
                    }
                });
                console.log(`     └─ 🏷️ Item Type: ${typeName}`);
            }
        }
    }

    console.log('\n🎉 Asset Management seeding completed successfully!');
}

main()
    .catch((e) => {
        console.error('❌ Error seeding assets:', e);
        process.exit(1);
    })
    .finally(async () => {
        await prisma.$disconnect();
    });
