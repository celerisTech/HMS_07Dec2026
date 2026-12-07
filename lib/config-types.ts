import { z } from 'zod';

export const DatabaseConfigSchema = z.object({
    host: z.string().min(1, 'Host is required').default('localhost'),
    port: z.coerce.number().int().min(1).max(65535).default(3306),
    username: z.string().min(1, 'Username is required').default('root'),
    password: z.string().default(''),
    database: z.string().min(1, 'Database name is required').default('hospital_management_db'),
});

export type DatabaseConfig = z.infer<typeof DatabaseConfigSchema>;
