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

const dbUrl = process.env.DATABASE_URL;
if (!dbUrl) {
    console.error('[Backup Error] DATABASE_URL is not set in environment or .env file');
    process.exit(1);
}

// Parse DATABASE_URL: mysql://user:password@host:port/database
const urlPattern = /mysql(?:2)?:\/\/([^:]+)(?::([^@]+))?@([^:/]+)(?::(\d+))?\/([^?]+)/;
const match = dbUrl.match(urlPattern);

if (!match) {
    console.error('[Backup Error] Invalid DATABASE_URL format.');
    process.exit(1);
}

const [_, user, password, host, port, dbName] = match;

const rawKey = process.env.BACKUP_ENCRYPTION_KEY || process.env.SESSION_SECRET || 'HMS_DEFAULT_BACKUP_ENCRYPTION_KEY_32B';
const encryptionKey = crypto.createHash('sha256').update(rawKey).digest(); // 32-byte key for AES-256

const dateStr = new Date().toISOString().replace(/[:.]/g, '-');
const backupsDir = path.join(__dirname, '..', 'backups');

if (!fs.existsSync(backupsDir)) {
    fs.mkdirSync(backupsDir, { recursive: true });
}

const tempDumpFile = path.join(backupsDir, `temp_dump_${Date.now()}.sql`);
const finalBackupFile = path.join(backupsDir, `hms_backup_${dbName}_${dateStr}.sql.gz.enc`);

console.log(`[Backup] Initiating MySQL dump for DB '${dbName}' on host '${host}'...`);

// Construct mysqldump command
let cmd = `mysqldump -h ${host} -u ${user} `;
if (password) {
    cmd += `-p"${password}" `;
}
if (port) {
    cmd += `-P ${port} `;
}
cmd += `--single-transaction --quick --routines --triggers ${dbName} > "${tempDumpFile}"`;

exec(cmd, (err) => {
    if (err) {
        console.error('[Backup Error] mysqldump execution failed:', err.message);
        if (fs.existsSync(tempDumpFile)) fs.unlinkSync(tempDumpFile);
        process.exit(1);
    }

    try {
        const stats = fs.statSync(tempDumpFile);
        if (stats.size === 0) {
            throw new Error('Dump file is empty. Please verify database connection credentials.');
        }

        console.log(`[Backup] Dump successful (${(stats.size / 1024 / 1024).toFixed(2)} MB). Compressing and encrypting with AES-256-GCM...`);

        // Compress with Gzip
        const rawSql = fs.readFileSync(tempDumpFile);
        const compressed = zlib.gzipSync(rawSql);

        // Encrypt with AES-256-GCM
        const iv = crypto.randomBytes(16);
        const cipher = crypto.createCipheriv('aes-256-gcm', encryptionKey, iv);
        const encrypted = Buffer.concat([cipher.update(compressed), cipher.final()]);
        const authTag = cipher.getAuthTag();

        // Packaging format:
        // [8 bytes: Magic Header 'HMSENC01']
        // [16 bytes: IV]
        // [16 bytes: Auth Tag]
        // [Rest: Encrypted Gzip Data]
        const magicHeader = Buffer.from('HMSENC01', 'utf8');
        const finalBuffer = Buffer.concat([magicHeader, iv, authTag, encrypted]);

        fs.writeFileSync(finalBackupFile, finalBuffer);

        // Clean up temporary unencrypted SQL dump
        fs.unlinkSync(tempDumpFile);

        // Verify final backup integrity
        const finalStats = fs.statSync(finalBackupFile);
        console.log(`[Backup Verification] Verifying archive integrity...`);
        
        // Test decryption of header & auth tag
        const verifyBuffer = fs.readFileSync(finalBackupFile);
        const vHeader = verifyBuffer.subarray(0, 8).toString('utf8');
        const vIv = verifyBuffer.subarray(8, 24);
        const vTag = verifyBuffer.subarray(24, 40);
        const vData = verifyBuffer.subarray(40);

        if (vHeader !== 'HMSENC01') {
            throw new Error('Integrity check failed: Invalid magic header in backup file.');
        }

        const decipher = crypto.createDecipheriv('aes-256-gcm', encryptionKey, vIv);
        decipher.setAuthTag(vTag);
        const decryptedGzip = Buffer.concat([decipher.update(vData), decipher.final()]);
        const decompressedSql = zlib.gunzipSync(decryptedGzip);

        if (decompressedSql.length !== rawSql.length) {
            throw new Error('Integrity check failed: Decompressed payload length mismatch.');
        }

        console.log('====================================================');
        console.log('  DATABASE BACKUP COMPLETED & VERIFIED [M6]');
        console.log('====================================================');
        console.log(`  File       : ${finalBackupFile}`);
        console.log(`  Size       : ${(finalStats.size / 1024 / 1024).toFixed(2)} MB`);
        console.log(`  Encryption : AES-256-GCM + Gzip Compression`);
        console.log(`  Integrity  : VERIFIED (100% roundtrip match)`);
        console.log('====================================================\n');
    } catch (processErr) {
        console.error('[Backup Error] Encryption/compression failed:', processErr.message);
        if (fs.existsSync(tempDumpFile)) fs.unlinkSync(tempDumpFile);
        process.exit(1);
    }
});
