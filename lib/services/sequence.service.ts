import prisma from '@/lib/prisma';

let sequenceTableEnsured = false;

async function ensureSequenceTable(): Promise<void> {
    if (sequenceTableEnsured) return;
    await prisma.$executeRawUnsafe(`
        CREATE TABLE IF NOT EXISTS \`hms_id_sequences\` (
            \`seq_key\` VARCHAR(100) NOT NULL PRIMARY KEY,
            \`current_val\` BIGINT UNSIGNED NOT NULL DEFAULT 0,
            \`updated_at\` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
    `);
    sequenceTableEnsured = true;
}

/**
 * Generates the next strictly monotonic sequence number for a given key using a single-row
 * atomic MySQL counter (`LAST_INSERT_ID(current_val + 1)`), eliminating full-table scans
 * and table-wide `FOR UPDATE` locks at 10M+ rows.
 *
 * @param seqKey Unique sequence identifier (e.g. 'PAT', 'EMP', 'OPB-20261207')
 * @param seedInitializer Optional callback run ONLY when the key does not exist yet to seed from existing data.
 */
export async function getNextSequenceValue(
    seqKey: string,
    seedInitializer?: () => Promise<number>
): Promise<number> {
    await ensureSequenceTable();

    // Check if sequence key is already seeded (fast PK point lookup)
    const existing = await prisma.$queryRawUnsafe<Array<{ seq_key: string }>>(
        `SELECT seq_key FROM hms_id_sequences WHERE seq_key = ? LIMIT 1`,
        seqKey
    );

    if (!existing || existing.length === 0) {
        let initialVal = 0;
        if (seedInitializer) {
            try {
                initialVal = Math.max(0, Math.floor(await seedInitializer()));
            } catch {
                initialVal = 0;
            }
        }
        await prisma.$executeRawUnsafe(
            `INSERT IGNORE INTO hms_id_sequences (seq_key, current_val) VALUES (?, ?)`,
            seqKey,
            initialVal
        );
    }

    // Atomic single-row increment + return in the same transaction/connection
    const nextVal = await prisma.$transaction(async (tx) => {
        await tx.$executeRawUnsafe(
            `UPDATE hms_id_sequences SET current_val = LAST_INSERT_ID(current_val + 1) WHERE seq_key = ?`,
            seqKey
        );
        const rows = await tx.$queryRawUnsafe<Array<{ val: bigint | number }>>(
            `SELECT LAST_INSERT_ID() AS val`
        );
        return Number(rows?.[0]?.val ?? 1);
    });

    return nextVal;
}

/**
 * Peeks at the next sequence value without mutating the counter (for GET preview labels).
 */
export async function peekNextSequenceValue(
    seqKey: string,
    seedInitializer?: () => Promise<number>
): Promise<number> {
    await ensureSequenceTable();

    const rows = await prisma.$queryRawUnsafe<Array<{ current_val: bigint | number }>>(
        `SELECT current_val FROM hms_id_sequences WHERE seq_key = ? LIMIT 1`,
        seqKey
    );

    if (rows && rows.length > 0) {
        return Number(rows[0].current_val) + 1;
    }

    if (seedInitializer) {
        try {
            const initialVal = Math.max(0, Math.floor(await seedInitializer()));
            return initialVal + 1;
        } catch {
            return 1;
        }
    }
    return 1;
}
