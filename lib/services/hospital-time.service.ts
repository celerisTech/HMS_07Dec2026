import { prisma } from '@/lib/prisma';
import { serverCache } from '@/lib/services/server-cache.service';
import { DEFAULT_HOSPITAL_TIME_CONFIG, HospitalTimeConfig } from '@/lib/utils/time';

const CACHE_KEY = 'hospital:time_config';

export async function getHospitalTimeConfig(): Promise<HospitalTimeConfig> {
    return serverCache.getOrSet(
        CACHE_KEY,
        async () => {
            try {
                const rows: any[] = await prisma.$queryRawUnsafe(
                    `SELECT settingValue FROM hospital_settings WHERE settingKey = 'time_settings' LIMIT 1`
                );
                if (rows && rows.length > 0 && rows[0].settingValue) {
                    const parsed = JSON.parse(rows[0].settingValue);
                    return {
                        timezone: parsed.timezone || DEFAULT_HOSPITAL_TIME_CONFIG.timezone,
                        timeFormat: parsed.timeFormat === '12H' ? '12H' : '24H',
                        dateFormat: parsed.dateFormat || DEFAULT_HOSPITAL_TIME_CONFIG.dateFormat,
                    };
                }
            } catch {
                // Fallback to default config if table or row doesn't exist yet
            }
            return DEFAULT_HOSPITAL_TIME_CONFIG;
        },
        { freshTtlMs: 60_000, staleTtlMs: 300_000 }
    );
}

export async function getServerHospitalTimezone(): Promise<string> {
    const cfg = await getHospitalTimeConfig();
    return cfg.timezone || DEFAULT_HOSPITAL_TIME_CONFIG.timezone;
}

export function invalidateHospitalTimeConfigCache(): void {
    serverCache.invalidate(CACHE_KEY);
}
