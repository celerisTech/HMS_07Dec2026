const fs = require('fs');
const path = require('path');
const { PrismaClient } = require('../node_modules/prisma-client-custom');
const prisma = new PrismaClient();

async function runMigration() {
    console.log('Starting execution of duplicate models migration...');
    const sqlPath = path.join(__dirname, 'migrate-duplicate-models.sql');
    
    if (!fs.existsSync(sqlPath)) {
        console.error(`Migration SQL file not found at ${sqlPath}`);
        process.exit(1);
    }
    
    const sqlContent = fs.readFileSync(sqlPath, 'utf8');
    
    // Strip comments and split SQL by statements
    const cleanSql = sqlContent.replace(/--.*$/gm, '');
    const statements = cleanSql
        .split(';')
        .map(s => s.trim())
        .filter(s => s.length > 0);

    console.log(`Parsed ${statements.length} migration SQL statements to run.`);

    try {
        for (let i = 0; i < statements.length; i++) {
            const stmt = statements[i];
            console.log(`Executing statement ${i + 1}...`);
            const affectedRows = await prisma.$executeRawUnsafe(stmt);
            console.log(`Statement ${i + 1} succeeded. Affected rows: ${affectedRows}`);
        }
        console.log('All migration SQL statements executed successfully!');
    } catch (err) {
        console.error('Error executing migration statements:', err);
    } finally {
        await prisma.$disconnect();
    }
}

runMigration();
