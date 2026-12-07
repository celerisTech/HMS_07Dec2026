const { PrismaClient } = require('../node_modules/prisma-client-custom');
const prisma = new PrismaClient();

async function refreshAges() {
    console.log('Starting age refresh script...');
    try {
        const patients = await prisma.patient.findMany({
            where: { dateOfBirth: { not: null } },
            select: { id: true, dateOfBirth: true, age: true }
        });

        console.log(`Found ${patients.length} patients with date of birth.`);
        let updatedCount = 0;

        for (const p of patients) {
            const dobDate = new Date(p.dateOfBirth);
            if (isNaN(dobDate.getTime())) continue;

            const diffMs = Date.now() - dobDate.getTime();
            const ageDate = new Date(diffMs);
            const calculatedAge = Math.abs(ageDate.getUTCFullYear() - 1970);

            if (p.age !== calculatedAge) {
                await prisma.patient.update({
                    where: { id: p.id },
                    data: { age: calculatedAge }
                });
                updatedCount++;
            }
        }

        console.log(`Age refresh completed. Updated ${updatedCount} patients.`);
    } catch (err) {
        console.error('Error refreshing ages:', err);
    } finally {
        await prisma.$disconnect();
    }
}

refreshAges();
