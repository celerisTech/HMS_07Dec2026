const { PrismaClient } = require('../node_modules/prisma-client-custom');
const prisma = new PrismaClient();

async function run() {
    try {
        const items = await prisma.diagnosticOrderItem.findMany({
            where: { result: { not: null } },
            select: { id: true, scanType: true, result: true },
            take: 10
        });
        console.log('Found items with result:', items.length);
        for (const item of items) {
            console.log(`--- Item ${item.id} (${item.scanType}) ---`);
            console.log(item.result.slice(0, 300));
        }
    } catch (err) {
        console.error('Error:', err);
    } finally {
        await prisma.$disconnect();
    }
}

run();
