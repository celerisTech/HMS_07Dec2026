import { z } from 'zod';

export const paginationSchema = z.object({
    page: z.coerce
        .number({ invalid_type_error: 'Page must be a valid number' })
        .int('Page must be an integer')
        .min(1, 'Page must be at least 1')
        .default(1),
    limit: z.coerce
        .number({ invalid_type_error: 'Limit must be a valid number' })
        .int('Limit must be an integer')
        .min(1, 'Limit must be at least 1')
        .max(100, 'Limit cannot exceed 100 items per request')
        .default(20),
    search: z.string().trim().max(100).optional(),
    sortBy: z.string().trim().max(50).optional(),
    sortOrder: z.enum(['asc', 'desc']).default('desc'),
});

export type PaginationQuery = z.infer<typeof paginationSchema>;

/**
 * Helper to safely extract pagination query parameters from URL search params
 */
export function parsePaginationParams(searchParams: URLSearchParams) {
    const raw = {
        page: searchParams.get('page') || undefined,
        limit: searchParams.get('limit') || undefined,
        search: searchParams.get('search') || undefined,
        sortBy: searchParams.get('sortBy') || undefined,
        sortOrder: searchParams.get('sortOrder') || undefined,
    };
    return paginationSchema.safeParse(raw);
}
