// ============================================================================
// CONFIGURATION
// ============================================================================

const API_BASE_URL =
    typeof window !== 'undefined'
        ? '/api'
        : (process.env.NEXT_PUBLIC_API_URL || 'http://127.0.0.1:3000/api');
const REQUEST_TIMEOUT = 30000; // 30 seconds

// ============================================================================
// TYPES
// ============================================================================

interface RequestConfig {
    method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
    body?: any;
    headers?: Record<string, string>;
    signal?: AbortSignal;
}

// ============================================================================
// API CLIENT (Fetch-based)
// ============================================================================

class ApiClient {
    private baseURL: string;
    private timeout: number;
    private inflightRequests: Map<string, Promise<any>>;

    constructor(baseURL: string, timeout: number) {
        this.baseURL = baseURL;
        this.timeout = timeout;
        this.inflightRequests = new Map();
    }

    private async request<T>(endpoint: string, config: RequestConfig = {}): Promise<T> {
        const { method = 'GET', body, headers = {}, signal } = config;

        // Deduplicate GET requests (only when caller didn't attach a per-request AbortSignal)
        const cacheKey = `${method}:${endpoint}:${JSON.stringify(body || {})}`;
        if (method === 'GET' && !signal && this.inflightRequests.has(cacheKey)) {
            return this.inflightRequests.get(cacheKey);
        }

        const requestPromise = (async () => {
            // Get token from localStorage
            const token = typeof window !== 'undefined' ? localStorage.getItem('hms_access_token') : null;

            // Build headers
            const requestHeaders: Record<string, string> = {
                'Content-Type': 'application/json',
                ...headers,
            };

            if (token) {
                requestHeaders.Authorization = `Bearer ${token}`;
            }

            // Build request options
            const requestOptions: RequestInit = {
                method,
                headers: requestHeaders,
                ...(method === 'GET' ? { cache: 'no-store' as RequestCache } : {}),
            };

            if (body && method !== 'GET') {
                requestOptions.body = JSON.stringify(body);
            }

            // Create abort controller for timeout and optional external cancellation
            const controller = new AbortController();
            const timeoutId = setTimeout(() => controller.abort(), this.timeout);
            const onExternalAbort = () => controller.abort();
            if (signal) {
                if (signal.aborted) {
                    clearTimeout(timeoutId);
                    controller.abort();
                } else {
                    signal.addEventListener('abort', onExternalAbort, { once: true });
                }
            }

            try {
                const response = await fetch(`${this.baseURL}${endpoint}`, {
                    ...requestOptions,
                    signal: controller.signal,
                });

                clearTimeout(timeoutId);
                if (signal) signal.removeEventListener('abort', onExternalAbort);

                // Handle 401 Unauthorized
                if (response.status === 401) {
                    const errorData = await response.json().catch(() => ({}));
                    if (endpoint !== '/auth/login' && typeof window !== 'undefined') {
                        localStorage.removeItem('hms_access_token');
                        localStorage.removeItem('hms_refresh_token');
                        localStorage.removeItem('hms_user');
                        window.location.href = '/login';
                    }
                    throw new Error(errorData.error || 'Unauthorized');
                }

                // Parse response
                if (!response.ok) {
                    const errorData = await response.json().catch(() => ({}));
                    throw new Error(errorData.error || `HTTP ${response.status}: ${response.statusText}`);
                }

                return await response.json();
            } catch (error: any) {
                clearTimeout(timeoutId);

                if (error.name === 'AbortError') {
                    console.error('[Timeout Error] Request took too long');
                    throw new Error('Request timeout');
                }

                console.error('[API Error]', error.message);
                throw error;
            } finally {
                // Clear from inflight map once done (success or error)
                if (method === 'GET') {
                    this.inflightRequests.delete(cacheKey);
                }
            }
        })();

        // Store the promise if it's a shared GET request
        if (method === 'GET' && !signal) {
            this.inflightRequests.set(cacheKey, requestPromise);
        }

        return requestPromise;
    }

    async get<T>(endpoint: string, options?: { signal?: AbortSignal }): Promise<T> {
        return this.request<T>(endpoint, { method: 'GET', signal: options?.signal });
    }

    async post<T>(endpoint: string, data: any): Promise<T> {
        return this.request<T>(endpoint, { method: 'POST', body: data });
    }

    async put<T>(endpoint: string, data: any): Promise<T> {
        return this.request<T>(endpoint, { method: 'PUT', body: data });
    }

    async patch<T>(endpoint: string, data: any): Promise<T> {
        return this.request<T>(endpoint, { method: 'PATCH', body: data });
    }

    async delete<T>(endpoint: string): Promise<T> {
        return this.request<T>(endpoint, { method: 'DELETE' });
    }
}

// Export singleton instance
const apiClient = new ApiClient(API_BASE_URL, REQUEST_TIMEOUT);

export default apiClient;
