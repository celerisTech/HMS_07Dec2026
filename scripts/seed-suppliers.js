const { PrismaClient } = require('../node_modules/prisma-client-custom');
const prisma = new PrismaClient();

const suppliers = [
    {
        name: 'MedTech Solutions Ltd',
        entityType: 'SUPPLIER',
        contactPerson: 'John Doe',
        phone: '9876543210',
        email: 'sales@medtech.com',
        gstinNumber: '22AAAAA0000A1Z5',
        billingAddress: '123 Medical Park, Industrial Area Phase II',
        billingCity: 'Mumbai',
        billingState: 'Maharashtra',
        bankName: 'HDFC Bank',
        accountNumber: '50100123456789',
        ifscCode: 'HDFC0001234'
    },
    {
        name: 'BioCare Services',
        entityType: 'SERVICE_PROVIDER',
        contactPerson: 'Alice Smith',
        phone: '9988776655',
        email: 'support@biocare.com',
        gstinNumber: '27BBBBB0000B2Z6',
        billingAddress: '45 Service Lane, Technology Hub',
        billingCity: 'Bangalore',
        billingState: 'Karnataka',
        bankName: 'ICICI Bank',
        accountNumber: '000122334455',
        ifscCode: 'ICIC0000001'
    },
    {
        name: 'Global Maintenance Corp',
        entityType: 'AMC_PROVIDER',
        contactPerson: 'Bob Johnson',
        phone: '9900881122',
        email: 'amc@globalmain.com',
        gstinNumber: '33CCCCC0000C3Z7',
        billingAddress: 'Building 7, AMC Tower, Central Square',
        billingCity: 'Chennai',
        billingState: 'Tamil Nadu',
        bankName: 'Axis Bank',
        accountNumber: '91234567890',
        ifscCode: 'UTIB0000123'
    }
];

async function main() {
    console.log('🚀 Seeding Suppliers and Providers...');

    for (const data of suppliers) {
        const existing = await prisma.supplier.findFirst({
            where: { name: data.name }
        });

        if (existing) {
            await prisma.supplier.update({
                where: { id: existing.id },
                data: { ...data }
            });
            console.log(`✅ Updated ${data.entityType}: ${data.name}`);
        } else {
            await prisma.supplier.create({
                data: { ...data }
            });
            console.log(`✅ Created ${data.entityType}: ${data.name}`);
        }
    }

    console.log('\n🎉 Supplier seeding completed successfully!');
}

main()
    .catch((e) => {
        console.error('❌ Error seeding suppliers:', e);
        process.exit(1);
    })
    .finally(async () => {
        await prisma.$disconnect();
    });
