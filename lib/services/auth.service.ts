import apiClient from './api-client';

export interface LoginCredentials {
    username: string;
    password: string;
}

export interface RegisterData {
    username: string;
    email?: string;
    password: string;
    confirmPassword: string;
    role?: 'DOCTOR' | 'EMPLOYEE' | 'ADMIN';
}

export interface ResetPasswordData {
    username: string;
    newPassword: string;
    confirmPassword: string;
}

export interface AuthUser {
    id: string;
    username: string;
    fullName?: string | null;
    role: string;
    privilege: string;
    branch?: string | null;
    doctorInfo?: {
        firstName?: string;
        lastName?: string;
        specialization?: string | null;
        qualification?: string | null;
    } | null;
}

interface AuthResponse {
    success: boolean;
    data?: {
        accessToken: string;
        refreshToken: string;
        user: AuthUser;
    };
    user?: AuthUser; // Support direct user object from login API
    error?: string;
}

interface RegisterResponse {
    success: boolean;
    data?: AuthUser;
    message?: string;
    error?: string;
}

const TOKEN_KEY = 'hms_access_token';
const REFRESH_TOKEN_KEY = 'hms_refresh_token';
const USER_KEY = 'hms_user';

export const authService = {
    /**
     * Login user and store tokens
     */
    async login(credentials: LoginCredentials): Promise<AuthResponse> {
        try {
            const response = await apiClient.post<AuthResponse>('/auth/login', credentials);

            if (response.success) {
                const userData = response.data?.user || response.user;
                if (userData) {
                    // Store user and tokens in localStorage
                    // If backend doesn't provide tokens yet, use a persistent flag to maintain session
                    localStorage.setItem(TOKEN_KEY, response.data?.accessToken || 'session-active');
                    localStorage.setItem(USER_KEY, JSON.stringify(userData));
                    if (response.data?.refreshToken) {
                        localStorage.setItem(REFRESH_TOKEN_KEY, response.data.refreshToken);
                    }
                }
            }

            return response;
        } catch (error: any) {
            console.error('Login error:', error);
            return {
                success: false,
                error: error.message || 'Login failed',
            };
        }
    },

    /**
     * Register new user
     */
    async register(data: RegisterData): Promise<RegisterResponse> {
        try {
            // Validate passwords match
            if (data.password !== data.confirmPassword) {
                return {
                    success: false,
                    error: 'Passwords do not match',
                };
            }

            const response = await apiClient.post<RegisterResponse>('/auth/register', {
                username: data.username,
                email: data.email,
                password: data.password,
                role: data.role,
            });

            return response;
        } catch (error: any) {
            console.error('Register error:', error);
            return {
                success: false,
                error: error.message || 'Registration failed',
            };
        }
    },

    /**
     * Send OTP to registered mobile number for forgot password
     */
    async sendForgotPasswordOtp(params: { username?: string; mobile?: string } | string): Promise<{ success: boolean; message?: string; username?: string; mobile?: string; maskedPhone?: string; devOtp?: string; error?: string }> {
        try {
            const payload = typeof params === 'string'
                ? { action: 'send-otp', username: params }
                : { action: 'send-otp', username: params.username, mobile: params.mobile };
            const response = await apiClient.post<any>('/auth/forgot-password', payload);
            return response;
        } catch (error: any) {
            console.error('Send OTP error:', error);
            return {
                success: false,
                error: error.message || 'Failed to send OTP to mobile number',
            };
        }
    },

    /**
     * Verify OTP code before revealing new password form
     */
    async verifyForgotPasswordOtp(data: { username?: string; mobile?: string; otp: string }): Promise<{ success: boolean; message?: string; error?: string }> {
        try {
            const response = await apiClient.post<any>('/auth/forgot-password', {
                action: 'verify-otp',
                username: data.username,
                mobile: data.mobile,
                otp: data.otp,
            });
            return response;
        } catch (error: any) {
            console.error('Verify OTP error:', error);
            return {
                success: false,
                error: error.message || 'Failed to verify OTP',
            };
        }
    },

    /**
     * Reset password using OTP
     */
    async resetPasswordWithOtp(data: { username?: string; mobile?: string; otp?: string; newPassword: string; confirmPassword: string }): Promise<{ success: boolean; message?: string; username?: string; error?: string }> {
        try {
            const response = await apiClient.post<any>('/auth/forgot-password', {
                action: 'verify-and-reset',
                username: data.username,
                mobile: data.mobile,
                otp: data.otp,
                newPassword: data.newPassword,
                confirmPassword: data.confirmPassword,
            });
            return response;
        } catch (error: any) {
            console.error('Reset password error:', error);
            return {
                success: false,
                error: error.message || 'Failed to reset password',
            };
        }
    },

    /**
     * Legacy reset password method
     */
    async resetPassword(data: ResetPasswordData): Promise<{ success: boolean; message?: string; error?: string }> {
        try {
            const response = await apiClient.post<any>('/auth/forgot-password', {
                username: data.username,
                newPassword: data.newPassword,
                confirmPassword: data.confirmPassword,
            });
            return response;
        } catch (error: any) {
            console.error('Reset password error:', error);
            return {
                success: false,
                error: error.message || 'Password reset failed',
            };
        }
    },

    /**
     * Logout user (clear tokens)
     */
    async logout(): Promise<void> {
        try {
            // Call backend logout endpoint (optional, for logging purposes)
            await apiClient.post('/auth/logout', {});
        } catch (error) {
            console.error('Logout error:', error);
        } finally {
            // Always clear local storage
            localStorage.removeItem(TOKEN_KEY);
            localStorage.removeItem(REFRESH_TOKEN_KEY);
            localStorage.removeItem(USER_KEY);
        }
    },

    /**
     * Get current authenticated user
     */
    getCurrentUser(): AuthUser | null {
        if (typeof window === 'undefined') return null;
        const user = localStorage.getItem(USER_KEY);
        return user ? JSON.parse(user) : null;
    },

    /**
     * Check if user is authenticated
     */
    isAuthenticated(): boolean {
        if (typeof window === 'undefined') return false;
        return !!localStorage.getItem(TOKEN_KEY);
    },

    /**
     * Get access token
     */
    getToken(): string | null {
        if (typeof window === 'undefined') return null;
        return localStorage.getItem(TOKEN_KEY);
    },

    /**
     * Get refresh token
     */
    getRefreshToken(): string | null {
        return localStorage.getItem(REFRESH_TOKEN_KEY);
    },

    /**
     * Refresh access token
     */
    async refreshToken(): Promise<boolean> {
        try {
            const refreshToken = this.getRefreshToken();
            if (!refreshToken) return false;

            const response = await apiClient.post<{ success: boolean; data?: { accessToken: string } }>('/auth/refresh', {
                refreshToken,
            });

            if (response.success && response.data) {
                localStorage.setItem(TOKEN_KEY, response.data.accessToken);
                return true;
            }

            return false;
        } catch (error) {
            console.error('Refresh token error:', error);
            return false;
        }
    },
};
