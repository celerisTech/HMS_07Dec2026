const { exec } = require('child_process');
const path = require('path');
const fs = require('fs');
const zlib = require('zlib');
const crypto = require('crypto');

// Load environment variables from .env or .env.local
function loadEnv() {
    const envFiles = ['.env.local', '.env'];
    for (const file of envFiles) {
        const envPath = path.join(__dirname, '..', file);
        if (fs.existsSync(envPath)) {
            const envContent = fs.readFileSync(envPath, 'utf8');
            envContent.split(/\r?\n/).forEach(line => {
                const trimmed = line.trim();
                if (!trimmed || trimmed.startsWith('#')) return;
                const idx = trimmed.indexOf('=');
                if (idx > 0) {
                    const key = trimmed.substring(0, idx).trim();
                    const val = trimmed.substring(idx + 1).trim().replace(/^['"](.*)['"]$/, '$1');
                    if (!process.env[key]) {
                        process.env[key] = val;
                    }
                }
            });
        }
    }
}

loadEnv();

const args = process.argv.slice(2);
const backupFilePath = args.find(a => !a.startsWith('--'));
const isDryRun = args.includes('--dry-run') || !args.includes('--apply');

if (!backupFilePath) {
    console.log('Usage: node scripts/restore-db.js <backup-file.sql.gz.enc> [--apply | --dry-run]');
    console.log('  --dry-run : Decrypts, decompresses and verifies backup integrity without writing to DB (default).');
    console.log('  --apply   : Restores decrypted SQL to the configured DATABASE_URL.');
    process.exit(1);
}

if (!fs.existsSync(backupFilePath)) {
    console.error(`[Restore Error] Backup file not found: ${backupFilePath}`);
    process.exit(1);
}

const rawKey = process.env.BACKUP_ENCRYPTION_KEY || process.env.SESSION_SECRET || 'HMS_DEFAULT_BACKUP_ENCRYPTION_KEY_32B';
const encryptionKey = crypto.createHash('sha256').update(rawKey).digest();

console.log(`[Restore] Reading backup file: ${backupFilePath}...`);
const buffer = fs.readFileSync(backupFilePath);

if (buffer.length < 40) {
    console.error('[Restore Error] File too small to be a valid encrypted HMS backup.');
    process.exit(1);
}

const magicHeader = buffer.subarray(0, 8).toString('utf8');
if (magicHeader !== 'HMSENC01') {
    console.error(`[Restore Error] Invalid file header '${magicHeader}'. Expected 'HMSENC01'.`);
    process.exit(1);
}

const iv = buffer.subarray(8, 24);
const authTag = buffer.subarray(24, 40);
const encryptedData = buffer.subarray(40);

try {
    console.log('[Restore] Decrypting AES-256-GCM payload...');
    const decipher = crypto.createDecipheriv('aes-256-gcm', encryptionKey, iv);
    decipher.setAuthTag(authTag);
    const compressedData = Buffer.concat([decipher.update(encryptedData), decipher.final()]);

    console.log('[Restore] Decompressing Gzip stream...');
    const decompressedSql = zlib.gunzipSync(compressedData);

    console.log(`[Restore] Decryption & decompression successful! Total uncompressed size: ${(decompressedSql.length / 1024 / 1024).toFixed(2)} MB`);

    if (isDryRun) {
        console.log('\n====================================================');
        console.log('  BACKUP INTEGRITY VERIFIED (DRY RUN)');
        console.log('====================================================');
        console.log('  File signature, AES-256-GCM auth tag, and gzip checksum all match.');
        console.log('  To apply to database, re-run with: --apply');
        console.log('====================================================\n');
        process.exit(0);
    }

    // Apply to target DB
    const dbUrl = process.env.DATABASE_URL;
    const urlPattern = /mysql(?:2)?:\/\/([^:]+)(?::([^@]+))?@([^:/]+)(?::(\d+))?\/([^?]+)/;
    const match = dbUrl ? dbUrl.match(urlPattern) : null;

    if (!match) {
        console.error('[Restore Error] DATABASE_URL missing or invalid.');
        process.exit(1);
    }

    const [_, user, password, host, port, dbName] = match;
    const tempSqlPath = path.join(__dirname, `temp_restore_${Date.now()}.sql`);
    fs.writeFileSync(tempSqlPath, decompressedSql);

    let cmd = `mysql -h ${host} -u ${user} `;
    if (password) cmd += `-p"${password}" `;
    if (port) cmd += `-P ${port} `;
    cmd += `${dbName} < "${tempSqlPath}"`;

    console.log(`[Restore] Applying SQL dump to MySQL database '${dbName}' on '${host}'...`);
    exec(cmd, (err) => {
        if (fs.existsSync(tempSqlPath)) fs.unlinkSync(tempSqlPath);
        if (err) {
            console.error('[Restore Error] Database restore failed:', err.message);
            process.exit(1);
        }
        console.log('[Restore] Database restore completed successfully!');
    });
} catch (err) {
    console.error('[Restore Error] Decryption/decompression failed:', err.message);
    process.exit(1);
}
