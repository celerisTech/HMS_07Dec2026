/**
 * apiClient — centralised Axios instance for all HMS API calls.
 *
 * Replaces the dangerouslySetInnerHTML fetch interceptor in app/layout.tsx.
 * Base URL is automatically set from NEXT_PUBLIC_API_URL env var.
 *
 * Usage:
 *   import apiClient from '@/lib/api-client';
 *   const { data } = await apiClient.get('/patients');
 *   const { data } = await apiClient.post('/patients', body);
 */
import axios from 'axios';

const baseURL =
    typeof window !== 'undefined'
        ? '/api'
        : (process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3000/api');

const apiClient = axios.create({
    baseURL,
    timeout: 30000,
    withCredentials: true,
    headers: {
        'Content-Type': 'application/json',
    },
});

// Response interceptor — normalise errors
apiClient.interceptors.response.use(
    (response) => response,
    (error) => {
        if (error.response?.status === 401) {
            // Redirect to login if session expired
            if (typeof window !== 'undefined' && !window.location.pathname.startsWith('/login')) {
                window.location.href = '/login';
            }
        }
        return Promise.reject(error);
    }
);

export default apiClient;
