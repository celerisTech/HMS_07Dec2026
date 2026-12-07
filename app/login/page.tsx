'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import {
    Lock,
    User,
    Eye,
    EyeOff,
    LogIn,
    AlertCircle,
    Calendar,
    Users,
    ShieldCheck,
    BarChart3,
    Activity,
    Phone,
    Mail,
    X,
    CheckCircle2,
    Clock,
    KeyRound,
    ArrowLeft,
    Smartphone
} from 'lucide-react';
import { toast } from 'sonner';
import { authService } from '@/lib/services/auth.service';

export default function LoginPage() {
    const router = useRouter();

    // Login state
    const [username, setUsername] = useState('');
    const [password, setPassword] = useState('');
    const [showPassword, setShowPassword] = useState(false);

    // Validation & error states
    const [isLoading, setIsLoading] = useState(false);
    const [error, setError] = useState('');
    const [errorField, setErrorField] = useState<'username' | 'password' | 'general' | null>(null);

    // Forgot password modal state (3-step: Mobile -> OTP Verify -> Reset Password)
    const [isForgotOpen, setIsForgotOpen] = useState(false);
    const [forgotStep, setForgotStep] = useState<'MOBILE' | 'OTP' | 'NEW_PASSWORD'>('MOBILE');
    const [forgotUsername, setForgotUsername] = useState('');
    const [forgotMobile, setForgotMobile] = useState('');
    const [targetUserConfirmed, setTargetUserConfirmed] = useState('');
    const [targetMobileConfirmed, setTargetMobileConfirmed] = useState('');
    const [forgotOtp, setForgotOtp] = useState('');
    const [maskedPhone, setMaskedPhone] = useState('');
    const [newPassword, setNewPassword] = useState('');
    const [confirmNewPassword, setConfirmNewPassword] = useState('');
    const [showNewPassword, setShowNewPassword] = useState(false);
    const [showConfirmPassword, setShowConfirmPassword] = useState(false);
    const [isForgotLoading, setIsForgotLoading] = useState(false);
    const [forgotModalError, setForgotModalError] = useState('');
    const [forgotModalSuccess, setForgotModalSuccess] = useState('');
    const [otpCountdown, setOtpCountdown] = useState(0);

    // Support modal state
    const [isSupportOpen, setIsSupportOpen] = useState(false);

    // OTP countdown timer
    useEffect(() => {
        let timer: any;
        if (otpCountdown > 0) {
            timer = setTimeout(() => setOtpCountdown(otpCountdown - 1), 1000);
        }
        return () => clearTimeout(timer);
    }, [otpCountdown]);

    // Clear field-specific error as user types
    const handleUsernameChange = (val: string) => {
        setUsername(val);
        if (errorField === 'username' || errorField === 'general') {
            setError('');
            setErrorField(null);
        }
    };

    const handlePasswordChange = (val: string) => {
        setPassword(val);
        if (errorField === 'password' || errorField === 'general') {
            setError('');
            setErrorField(null);
        }
    };

    const handleLogin = async (e: React.FormEvent) => {
        e.preventDefault();
        setError('');
        setErrorField(null);

        const trimmedUser = username.trim();

        // Client-side quick checks
        if (!trimmedUser) {
            setError('Please enter your employee code, username or mobile number');
            setErrorField('username');
            return;
        }

        // If identifier is entered as a mobile number (digits only), ensure exactly 10 digits
        if (/^\d+$/.test(trimmedUser) && trimmedUser.length !== 10) {
            setError('Mobile number must be exactly 10 digits');
            setErrorField('username');
            return;
        }

        if (!password) {
            setError('Please enter your password');
            setErrorField('password');
            return;
        }

        setIsLoading(true);

        try {
            const result = await authService.login({ username: trimmedUser, password });

            if (!result.success) {
                const msg = result.error || 'Login failed';
                setError(msg);

                // Map error message to relevant field for proper highlight
                const lower = msg.toLowerCase();
                if (lower.includes('password')) {
                    setErrorField('password');
                } else if (lower.includes('username') || lower.includes('mobile') || lower.includes('user not found') || lower.includes('not found')) {
                    setErrorField('username');
                } else {
                    setErrorField('general');
                }
            } else {
                toast.success('Login successful!');
                setTimeout(() => {
                    window.location.href = '/dashboard';
                }, 700);
            }
        } catch (err: any) {
            const msg = err.message || 'An unexpected error occurred';
            setError(msg);

            const lower = msg.toLowerCase();
            if (lower.includes('password')) {
                setErrorField('password');
            } else if (lower.includes('username') || lower.includes('mobile') || lower.includes('not found')) {
                setErrorField('username');
            } else {
                setErrorField('general');
            }
        } finally {
            setIsLoading(false);
        }
    };

    const handleOpenForgotModal = () => {
        setIsForgotOpen(true);
        setForgotStep('MOBILE');
        const trimmed = username.trim();
        const digits = trimmed.replace(/\D/g, '');
        if (digits.length === 10) {
            setForgotMobile(digits);
        } else {
            setForgotMobile('');
        }
        setForgotUsername('');
        setTargetUserConfirmed('');
        setTargetMobileConfirmed('');
        setForgotOtp('');
        setMaskedPhone('');
        setNewPassword('');
        setConfirmNewPassword('');
        setShowNewPassword(false);
        setShowConfirmPassword(false);
        setForgotModalError('');
        setForgotModalSuccess('');
    };

    const handleSendOtp = async (e?: React.FormEvent) => {
        if (e) e.preventDefault();
        setForgotModalError('');
        setForgotModalSuccess('');

        const mobile = forgotMobile.trim().replace(/\D/g, '');

        if (!mobile || mobile.length !== 10) {
            setForgotModalError('Please enter a valid 10-digit mobile number');
            return;
        }

        setIsForgotLoading(true);
        try {
            const res = await authService.sendForgotPasswordOtp({
                mobile: mobile,
            });

            if (!res.success) {
                setForgotModalError(res.error || 'Failed to send OTP to mobile number');
            } else {
                setTargetUserConfirmed(res.username || '');
                setTargetMobileConfirmed(res.mobile || mobile);
                setMaskedPhone(res.maskedPhone || mobile);
                setForgotStep('OTP');
                setOtpCountdown(60);
                setForgotModalSuccess(res.message || 'OTP sent successfully! Check terminal / SMS.');
            }
        } catch (err: any) {
            setForgotModalError(err.message || 'Failed to send OTP');
        } finally {
            setIsForgotLoading(false);
        }
    };

    const handleVerifyOtp = async (e: React.FormEvent) => {
        e.preventDefault();
        setForgotModalError('');
        setForgotModalSuccess('');

        const otp = forgotOtp.trim().replace(/\D/g, '');
        if (!otp || otp.length < 4) {
            setForgotModalError('Please enter the 6-digit OTP code');
            return;
        }

        setIsForgotLoading(true);
        try {
            const res = await authService.verifyForgotPasswordOtp({
                mobile: targetMobileConfirmed || forgotMobile.trim(),
                username: targetUserConfirmed,
                otp: otp,
            });

            if (!res.success) {
                setForgotModalError(res.error || 'Invalid or expired OTP');
            } else {
                setForgotStep('NEW_PASSWORD');
                setForgotModalSuccess('OTP verified successfully! Now please create your new password.');
            }
        } catch (err: any) {
            setForgotModalError(err.message || 'Failed to verify OTP');
        } finally {
            setIsForgotLoading(false);
        }
    };

    const handleResetPassword = async (e: React.FormEvent) => {
        e.preventDefault();
        setForgotModalError('');
        setForgotModalSuccess('');

        if (!newPassword || newPassword.length < 4) {
            setForgotModalError('New password must be at least 4 characters');
            return;
        }

        if (newPassword !== confirmNewPassword) {
            setForgotModalError('Passwords do not match');
            return;
        }

        setIsForgotLoading(true);
        try {
            const res = await authService.resetPasswordWithOtp({
                username: targetUserConfirmed,
                mobile: targetMobileConfirmed || forgotMobile.trim(),
                otp: forgotOtp.trim(),
                newPassword,
                confirmPassword: confirmNewPassword,
            });

            if (!res.success) {
                setForgotModalError(res.error || 'Failed to reset password');
            } else {
                setForgotModalSuccess('Password reset successfully! Updating login credentials...');
                toast.success('Password reset successfully!');
                const loginUser = res.username || targetUserConfirmed || targetMobileConfirmed || forgotMobile.trim();
                setTimeout(() => {
                    setIsForgotOpen(false);
                    setUsername(loginUser);
                    setPassword(newPassword);
                }, 1200);
            }
        } catch (err: any) {
            setForgotModalError(err.message || 'An unexpected error occurred');
        } finally {
            setIsForgotLoading(false);
        }
    };

    return (
        <div className="login-page-root min-h-screen w-full flex flex-col lg:flex-row bg-[#f6f9fc] select-none font-sans">
            {/* ================= LEFT SECTION: BRAND HERO & FEATURES (50%) ================= */}
            <div className="login-left-pane relative w-full lg:w-1/2 bg-gradient-to-br from-[#0252cf] via-[#0962ea] to-[#1e44ce] flex flex-col justify-between p-6 sm:p-10 lg:p-12 xl:p-14 overflow-hidden min-h-[520px] lg:min-h-screen text-white">

                {/* Background Doctor Photo Layer */}
                <div className="login-doctor-photo absolute right-0 top-0 bottom-0 w-[55%] sm:w-[50%] lg:w-[50%] pointer-events-none select-none z-0 overflow-hidden">
                    <img
                        src="/images/doctor-hero.jpg"
                        alt="Healthcare Professional"
                        className="w-full h-full object-cover object-[center_top] opacity-90 brightness-[1.02] contrast-105"
                    />
                    {/* Seamless left-edge fade into background gradient */}
                    <div className="absolute inset-0 bg-gradient-to-r from-[#0962ea] via-[#0962ea]/40 to-transparent w-full h-full" />
                    {/* Top and bottom subtle vignettes */}
                    <div className="absolute inset-0 bg-gradient-to-b from-[#0252cf]/60 via-transparent to-[#1a40c6]/80" />
                </div>



                {/* --- Top Left Header: Brand Logo & Title --- */}
                <div className="login-brand-header relative z-10 flex items-center gap-3.5">
                    <div className="login-brand-icon w-11 h-11 rounded-lg bg-white shadow-md shadow-blue-900/40 flex items-center justify-center p-2">
                        <div className="w-full h-full rounded-md bg-blue-600 flex items-center justify-center text-white">
                            <svg className="w-5 h-5 fill-current" viewBox="0 0 24 24">
                                <path d="M19 10.5h-5.5V5a1.5 1.5 0 0 0-3 0v5.5H5a1.5 1.5 0 0 0 0 3h5.5V19a1.5 1.5 0 0 0 3 0v-5.5H19a1.5 1.5 0 0 0 0-3z" />
                            </svg>
                        </div>
                    </div>
                    <div>
                        <h1 className="login-brand-title text-xl sm:text-2xl font-bold tracking-tight text-white drop-shadow-sm">
                            Hospital Management
                        </h1>
                        <p className="login-brand-subtitle text-xs sm:text-[13px] text-blue-100 font-medium tracking-wide">
                            Better Care <span className="text-blue-300 mx-1">|</span> Smarter Management
                        </p>
                    </div>
                </div>

                {/* --- Middle Content: Big Title & 4 Feature Cards --- */}
                <div className="login-hero-middle relative z-10 my-auto py-8 sm:py-12 max-w-sm sm:max-w-md">
                    <h2 className="login-hero-title text-3xl sm:text-4xl lg:text-[40px] xl:text-5xl font-extrabold text-white leading-[1.15] tracking-tight">
                        Smarter Healthcare <br />
                        <span className="text-white">Management</span>
                    </h2>

                    <p className="login-hero-desc text-blue-100 text-sm sm:text-base mt-4 max-w-sm font-normal leading-relaxed">
                        Streamline your hospital operations, manage patients, staff and records with ease.
                    </p>

                    {/* Features List (Box Styling) */}
                    <div className="login-features-list mt-8 sm:mt-10 space-y-3.5 max-w-xs sm:max-w-sm">
                        {/* 1. Patient Management */}
                        <div className="login-feature-item flex items-center gap-3.5 group">
                            <div className="login-feature-icon w-10 h-10 rounded-lg bg-white/15 backdrop-blur-md border border-white/25 flex items-center justify-center text-white shadow-sm transition-transform duration-200 group-hover:scale-105">
                                <Users className="w-5 h-5 text-white stroke-[2]" />
                            </div>
                            <div>
                                <div className="login-feature-title text-sm font-semibold text-white tracking-wide">Patient Management</div>
                                <div className="login-feature-desc text-xs text-blue-200/90 font-normal">Quick &amp; Easy Access</div>
                            </div>
                        </div>

                        {/* 2. Appointment Scheduling */}
                        <div className="login-feature-item flex items-center gap-3.5 group">
                            <div className="login-feature-icon w-10 h-10 rounded-lg bg-white/15 backdrop-blur-md border border-white/25 flex items-center justify-center text-white shadow-sm transition-transform duration-200 group-hover:scale-105">
                                <Calendar className="w-5 h-5 text-white stroke-[2]" />
                            </div>
                            <div>
                                <div className="login-feature-title text-sm font-semibold text-white tracking-wide">Appointment Scheduling</div>
                                <div className="login-feature-desc text-xs text-blue-200/90 font-normal">Better Patient Flow</div>
                            </div>
                        </div>

                        {/* 3. Medical Records */}
                        <div className="login-feature-item flex items-center gap-3.5 group">
                            <div className="login-feature-icon w-10 h-10 rounded-lg bg-white/15 backdrop-blur-md border border-white/25 flex items-center justify-center text-white shadow-sm transition-transform duration-200 group-hover:scale-105">
                                <ShieldCheck className="w-5 h-5 text-white stroke-[2]" />
                            </div>
                            <div>
                                <div className="login-feature-title text-sm font-semibold text-white tracking-wide">Medical Records</div>
                                <div className="login-feature-desc text-xs text-blue-200/90 font-normal">Secure &amp; Reliable</div>
                            </div>
                        </div>

                        {/* 4. Reports & Analytics */}
                        <div className="login-feature-item flex items-center gap-3.5 group">
                            <div className="login-feature-icon w-10 h-10 rounded-lg bg-white/15 backdrop-blur-md border border-white/25 flex items-center justify-center text-white shadow-sm transition-transform duration-200 group-hover:scale-105">
                                <BarChart3 className="w-5 h-5 text-white stroke-[2]" />
                            </div>
                            <div>
                                <div className="login-feature-title text-sm font-semibold text-white tracking-wide">Reports &amp; Analytics</div>
                                <div className="login-feature-desc text-xs text-blue-200/90 font-normal">Data Driven Decisions</div>
                            </div>
                        </div>
                    </div>
                </div>

                {/* --- Bottom Left: Health Line & Motto --- */}
                <div className="login-bottom-motto relative z-10 flex items-center gap-3 text-white text-xs sm:text-sm font-medium pt-4">
                    <Activity className="w-5 h-5 text-cyan-300 stroke-[2.5]" />
                    <span>Healthy People <span className="text-blue-300 mx-1">|</span> Healthy Tomorrow</span>
                </div>

                {/* Bottom Layered Smooth Wave Graphic */}
                <div className="login-bottom-wave absolute -bottom-1 left-0 right-0 pointer-events-none z-[5] overflow-hidden leading-none">
                    <svg viewBox="0 0 1200 140" preserveAspectRatio="none" className="w-full h-20 sm:h-28">
                        <path
                            d="M0,40 C150,90 350,10 600,60 C850,110 1050,40 1200,70 L1200,140 L0,140 Z"
                            fill="#0284c7"
                            opacity="0.35"
                        />
                        <path
                            d="M0,70 C200,20 400,110 700,50 C950,-5 1100,70 1200,60 L1200,140 L0,140 Z"
                            fill="#3b82f6"
                            opacity="0.5"
                        />
                        <path
                            d="M0,90 C300,50 550,130 850,80 C1050,40 1150,90 1200,85 L1200,140 L0,140 Z"
                            fill="#4f46e5"
                            opacity="0.6"
                        />
                    </svg>
                </div>
            </div>

            {/* ================= RIGHT SECTION: SIGN IN CARD (50% - CRISP BOX DESIGN) ================= */}
            <div className="login-right-pane relative w-full lg:w-1/2 bg-[#f4f7fc] flex flex-col justify-center items-center p-6 sm:p-10 lg:p-12 min-h-screen">

                {/* Subtle Decorative Plus Watermarks */}
                <div className="absolute top-10 right-10 text-blue-200/50 font-bold text-6xl pointer-events-none select-none">+</div>
                <div className="absolute bottom-12 right-14 text-blue-200/35 font-bold text-8xl pointer-events-none select-none">+</div>

                {/* Clean Box Login Card (Zero Curve - Pure Box) */}
                <div className="login-card w-full max-w-[430px] bg-white rounded-none shadow-[0_10px_35px_-10px_rgba(20,50,100,0.12)] border border-slate-300 p-8 sm:p-9 relative z-10">

                    {/* Top Icon Badge: Pure Square Box with Lock */}
                    <div className="login-lock-badge w-14 h-14 rounded-none bg-gradient-to-tr from-[#2563eb] to-[#4f46e5] flex items-center justify-center mx-auto mb-5 shadow-md shadow-blue-500/25 text-white">
                        <Lock className="w-7 h-7 stroke-[2.2]" />
                    </div>

                    {/* Heading & Subtitle */}
                    <div className="login-card-header text-center mb-6">
                        <h2 className="login-card-title text-2xl sm:text-[25px] font-bold text-slate-800 tracking-tight">
                            Hospital Management
                        </h2>
                        <p className="login-card-subtitle text-slate-500 text-xs sm:text-sm mt-1 font-normal">
                            Please sign in to continue
                        </p>
                    </div>

                    {/* Alert Banner: Proper Warning & Error Box */}
                    {error && (
                        <div className="login-alert-banner mb-5 bg-red-50 border border-red-300 rounded-none p-3.5 flex items-start gap-3 shadow-xs animate-in fade-in duration-200">
                            <div className="w-5 h-5 rounded-none bg-red-100 flex items-center justify-center flex-shrink-0 mt-0.5">
                                <AlertCircle size={15} className="text-red-600" />
                            </div>
                            <div className="flex-1 text-left">
                                <div className="text-xs sm:text-sm text-red-800 font-semibold">
                                    {errorField === 'password'
                                        ? 'Password Verification Error'
                                        : errorField === 'username'
                                            ? 'User Identification Error'
                                            : 'Sign In Error'}
                                </div>
                                <div className="text-xs text-red-700 mt-0.5 font-normal leading-relaxed">
                                    {error}
                                </div>
                            </div>
                        </div>
                    )}

                    {/* Box Form */}
                    <form onSubmit={handleLogin} className="login-card-form space-y-4">
                        {/* Username / Mobile Field */}
                        <div className="login-field-group">
                            <div className="flex justify-between items-center mb-1.5">
                                <label className="login-form-label block text-xs sm:text-sm font-semibold text-slate-700">
                                    Employee Code, Username or Mobile
                                </label>
                            </div>
                            <div className="relative flex items-center">
                                <div className={`absolute left-3.5 pointer-events-none flex items-center ${errorField === 'username' ? 'text-red-500' : 'text-slate-400'
                                    }`}>
                                    <User className="w-4 h-4 stroke-[2]" />
                                </div>
                                <input
                                    type="text"
                                    value={username}
                                    onChange={(e) => handleUsernameChange(e.target.value)}
                                    placeholder="Enter employee code (e.g. DOC-001), username or mobile"
                                    autoCapitalize="none"
                                    autoCorrect="off"
                                    required
                                    disabled={isLoading}
                                    className={`login-form-input no-capitalize w-full pl-10 pr-4 py-2.5 sm:py-3 bg-white border rounded-none text-xs sm:text-sm text-slate-800 placeholder-slate-400 focus:outline-none transition-all duration-150 ${errorField === 'username'
                                        ? 'border-red-500 bg-red-50/20 ring-2 ring-red-200 focus:border-red-600'
                                        : 'border-slate-300 hover:border-slate-400 focus:border-blue-600 focus:ring-1 focus:ring-blue-600'
                                        }`}
                                />
                            </div>
                            {errorField === 'username' && (
                                <p className="text-[11px] text-red-600 mt-1 flex items-center gap-1 font-medium text-left">
                                    <AlertCircle size={12} className="flex-shrink-0" />
                                    <span>Please check employee code, username or mobile number</span>
                                </p>
                            )}
                        </div>

                        {/* Password Field */}
                        <div className="login-field-group">
                            <div className="flex justify-between items-center mb-1.5">
                                <label className="login-form-label block text-xs sm:text-sm font-semibold text-slate-700">
                                    Password
                                </label>
                            </div>
                            <div className="relative flex items-center">
                                <div className={`absolute left-3.5 pointer-events-none flex items-center ${errorField === 'password' ? 'text-red-500' : 'text-slate-400'
                                    }`}>
                                    <Lock className="w-4 h-4 stroke-[2]" />
                                </div>
                                <input
                                    type={showPassword ? 'text' : 'password'}
                                    value={password}
                                    onChange={(e) => handlePasswordChange(e.target.value)}
                                    placeholder="Enter password"
                                    autoCapitalize="none"
                                    autoCorrect="off"
                                    required
                                    disabled={isLoading}
                                    className={`login-form-input no-capitalize w-full pl-10 pr-10 py-2.5 sm:py-3 bg-white border rounded-none text-xs sm:text-sm text-slate-800 placeholder-slate-400 focus:outline-none transition-all duration-150 ${errorField === 'password'
                                        ? 'border-red-500 bg-red-50/20 ring-2 ring-red-200 focus:border-red-600'
                                        : 'border-slate-300 hover:border-slate-400 focus:border-blue-600 focus:ring-1 focus:ring-blue-600'
                                        }`}
                                />
                                <button
                                    type="button"
                                    onClick={() => setShowPassword(!showPassword)}
                                    className="absolute right-3 text-slate-400 hover:text-slate-600 transition-colors focus:outline-none cursor-pointer p-1"
                                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                                >
                                    {showPassword ? (
                                        <EyeOff className="w-4 h-4 stroke-[2]" />
                                    ) : (
                                        <Eye className="w-4 h-4 stroke-[2]" />
                                    )}
                                </button>
                            </div>
                            {errorField === 'password' && (
                                <p className="text-[11px] text-red-600 mt-1 flex items-center gap-1 font-medium text-left">
                                    <AlertCircle size={12} className="flex-shrink-0" />
                                    <span>Incorrect password. Please try again.</span>
                                </p>
                            )}
                        </div>

                        {/* Forgot Password Row */}
                        <div className="login-forgot-row flex items-center justify-end text-xs sm:text-sm pt-0.5">
                            <button
                                type="button"
                                onClick={handleOpenForgotModal}
                                className="text-blue-600 hover:text-blue-700 font-medium hover:underline focus:outline-none cursor-pointer"
                            >
                                Forgot password?
                            </button>
                        </div>
                        {/* Sign In Submit Box Button (Pure Box) */}
                        <button
                            type="submit"
                            disabled={isLoading}
                            className="login-submit-btn w-full mt-2 py-3 px-5 rounded-none bg-gradient-to-r from-[#2563eb] to-[#4f46e5] hover:from-[#1d4ed8] hover:to-[#4338ca] text-white font-semibold text-sm shadow-md shadow-blue-500/20 hover:shadow-lg hover:shadow-blue-500/30 transition-all duration-200 flex items-center justify-center gap-2 group disabled:opacity-60 cursor-pointer"
                        >
                            {isLoading ? (
                                <>
                                    <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                                    <span>Signing in...</span>
                                </>
                            ) : (
                                <>
                                    <LogIn className="w-4 h-4 stroke-[2.3] transition-transform duration-200 group-hover:translate-x-0.5" />
                                    <span>Sign In</span>
                                </>
                            )}
                        </button>
                    </form>

                    {/* Divider Line */}
                    <div className="login-divider relative my-5 text-center">
                        <div className="absolute inset-0 flex items-center">
                            <div className="w-full border-t border-slate-200"></div>
                        </div>
                        <span className="relative bg-white px-3 text-xs text-slate-400">or</span>
                    </div>

                    {/* Contact Support Link */}
                    <div className="login-support-row text-center text-xs sm:text-sm text-slate-500">
                        Need help?{' '}
                        <button
                            type="button"
                            onClick={() => setIsSupportOpen(true)}
                            className="text-blue-600 hover:text-blue-700 font-semibold hover:underline focus:outline-none cursor-pointer"
                        >
                            Contact support
                        </button>
                    </div>

                    {/* Copyright Footer */}
                    <div className="login-copyright text-center text-xs text-slate-400 mt-6">
                        Hospital Management System © 2025
                    </div>
                </div>
            </div>

            {/* ================= FORGOT PASSWORD MODAL (2-STEP OTP FLOW - BOX DESIGN) ================= */}
            {isForgotOpen && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-sm p-4">
                    <div className="w-full max-w-md bg-white rounded-none shadow-2xl p-6 sm:p-7 relative border border-slate-300 animate-in fade-in zoom-in-95 duration-200">
                        <button
                            onClick={() => setIsForgotOpen(false)}
                            className="absolute right-4 top-4 text-slate-400 hover:text-slate-600 transition-colors p-1.5 rounded-none hover:bg-slate-100 cursor-pointer"
                        >
                            <X className="w-5 h-5" />
                        </button>
                        {/* Top Header */}
                        <div className="flex items-center gap-3 mb-4">
                            <div className="w-10 h-10 rounded-none bg-blue-100 flex items-center justify-center text-blue-600 flex-shrink-0">
                                {forgotStep === 'MOBILE' && <Smartphone className="w-5 h-5" />}
                                {forgotStep === 'OTP' && <CheckCircle2 className="w-5 h-5" />}
                                {forgotStep === 'NEW_PASSWORD' && <KeyRound className="w-5 h-5" />}
                            </div>
                            <div>
                                <h3 className="text-base sm:text-lg font-bold text-slate-900">
                                    {forgotStep === 'MOBILE' && 'Reset Password Via OTP'}
                                    {forgotStep === 'OTP' && 'Verify OTP Code'}
                                    {forgotStep === 'NEW_PASSWORD' && 'Set New Password'}
                                </h3>
                                <p className="text-xs text-slate-500">
                                    {forgotStep === 'MOBILE' && 'Enter your registered mobile number to receive OTP'}
                                    {forgotStep === 'OTP' && `Enter the 6-digit code sent to +91 ${maskedPhone || forgotMobile}`}
                                    {forgotStep === 'NEW_PASSWORD' && 'OTP verified! Enter your new password below.'}
                                </p>
                            </div>
                        </div>

                        {/* Modal In-Card Alert Box */}
                        {forgotModalError && (
                            <div className="mb-4 bg-red-50 border border-red-300 rounded-none p-3 flex items-start gap-2.5 text-left shadow-2xs">
                                <AlertCircle size={15} className="text-red-600 flex-shrink-0 mt-0.5" />
                                <div className="text-xs text-red-700 leading-relaxed font-medium">
                                    {forgotModalError}
                                </div>
                            </div>
                        )}

                        {forgotModalSuccess && (
                            <div className="mb-4 bg-emerald-50 border border-emerald-300 rounded-none p-3 flex items-start gap-2.5 text-left shadow-2xs">
                                <CheckCircle2 size={15} className="text-emerald-600 flex-shrink-0 mt-0.5" />
                                <div className="text-xs text-emerald-800 leading-relaxed font-medium">
                                    {forgotModalSuccess}
                                </div>
                            </div>
                        )}

                        {/* STEP 1: ONLY MOBILE NUMBER */}
                        {forgotStep === 'MOBILE' && (
                            <form onSubmit={handleSendOtp} className="space-y-4">
                                <div>
                                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                                        Registered Mobile Number
                                    </label>
                                    <div className="relative">
                                        <span className="absolute left-3 top-1/2 -translate-y-1/2 text-xs font-semibold text-slate-500 select-none">
                                            +91
                                        </span>
                                        <input
                                            type="tel"
                                            maxLength={10}
                                            value={forgotMobile}
                                            onChange={(e) => setForgotMobile(e.target.value.replace(/\D/g, '').slice(0, 10))}
                                            placeholder="Enter 10-digit mobile number"
                                            required
                                            autoFocus
                                            className="w-full pl-11 pr-3 py-2.5 bg-slate-50 border border-slate-300 rounded-none text-sm text-slate-800 focus:outline-none focus:border-blue-600 focus:bg-white shadow-2xs placeholder:text-slate-400 font-mono tracking-wider"
                                        />
                                    </div>
                                    <p className="text-[11px] text-slate-500 mt-1.5">
                                        The 6-digit OTP will be dispatched via SMS to your mobile number.
                                    </p>
                                </div>

                                <div className="flex items-center justify-end gap-2.5 pt-2">
                                    <button
                                        type="button"
                                        onClick={() => setIsForgotOpen(false)}
                                        className="px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100 rounded-none transition-colors border border-slate-300 cursor-pointer"
                                    >
                                        Cancel
                                    </button>
                                    <button
                                        type="submit"
                                        disabled={isForgotLoading}
                                        className="px-5 py-2 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-none shadow-sm transition-all disabled:opacity-50 cursor-pointer flex items-center gap-2"
                                    >
                                        {isForgotLoading ? (
                                            <>
                                                <div className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                                                <span>Sending OTP...</span>
                                            </>
                                        ) : (
                                            <span>Send OTP to Mobile</span>
                                        )}
                                    </button>
                                </div>
                            </form>
                        )}

                        {/* STEP 2: ENTER OTP & VERIFY */}
                        {forgotStep === 'OTP' && (
                            <form onSubmit={handleVerifyOtp} className="space-y-4">
                                <div>
                                    <div className="flex items-center justify-between mb-1">
                                        <label className="block text-xs font-semibold text-slate-700">
                                            6-Digit OTP Code
                                        </label>
                                        {otpCountdown > 0 ? (
                                            <span className="text-[11px] text-slate-400 font-medium">
                                                Resend in {otpCountdown}s
                                            </span>
                                        ) : (
                                            <button
                                                type="button"
                                                onClick={() => handleSendOtp()}
                                                disabled={isForgotLoading}
                                                className="text-[11px] text-blue-600 hover:text-blue-700 font-semibold hover:underline cursor-pointer"
                                            >
                                                Resend OTP
                                            </button>
                                        )}
                                    </div>
                                    <input
                                        type="text"
                                        value={forgotOtp}
                                        maxLength={6}
                                        onChange={(e) => setForgotOtp(e.target.value.replace(/\D/g, '').slice(0, 6))}
                                        placeholder="Enter 6-digit OTP"
                                        required
                                        autoFocus
                                        className="w-full px-3 py-2.5 bg-slate-50 border border-slate-300 rounded-none text-lg tracking-[0.35em] text-center font-bold text-slate-800 focus:outline-none focus:border-blue-600 focus:bg-white shadow-2xs"
                                    />
                                    <p className="text-[11px] text-slate-500 mt-1.5 text-center">
                                        Enter the 6-digit code received on your phone or check your server terminal.
                                    </p>
                                </div>

                                <div className="flex items-center justify-between pt-2">
                                    <button
                                        type="button"
                                        onClick={() => {
                                            setForgotStep('MOBILE');
                                            setForgotModalError('');
                                            setForgotModalSuccess('');
                                        }}
                                        className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-100 rounded-none border border-slate-300 cursor-pointer"
                                    >
                                        <ArrowLeft className="w-3.5 h-3.5" />
                                        <span>Change Mobile</span>
                                    </button>
                                    <button
                                        type="submit"
                                        disabled={isForgotLoading}
                                        className="px-5 py-2 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-none shadow-sm transition-all disabled:opacity-50 cursor-pointer flex items-center gap-2"
                                    >
                                        {isForgotLoading ? (
                                            <>
                                                <div className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                                                <span>Verifying...</span>
                                            </>
                                        ) : (
                                            <span>Verify OTP</span>
                                        )}
                                    </button>
                                </div>
                            </form>
                        )}

                        {/* STEP 3: NEW PASSWORD & CONFIRM PASSWORD (ONLY AFTER OTP VERIFIED!) */}
                        {forgotStep === 'NEW_PASSWORD' && (
                            <form onSubmit={handleResetPassword} className="space-y-3.5">
                                <div>
                                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                                        New Password
                                    </label>
                                    <div className="relative">
                                        <input
                                            type={showNewPassword ? 'text' : 'password'}
                                            value={newPassword}
                                            onChange={(e) => setNewPassword(e.target.value)}
                                            placeholder="Enter new password (min. 4 characters)"
                                            autoCapitalize="none"
                                            autoCorrect="off"
                                            required
                                            autoFocus
                                            className="no-capitalize w-full pl-3 pr-8 py-2 bg-slate-50 border border-slate-300 rounded-none text-xs sm:text-sm text-slate-800 focus:outline-none focus:border-blue-600 focus:bg-white shadow-2xs placeholder:text-slate-400"
                                        />
                                        <button
                                            type="button"
                                            onClick={() => setShowNewPassword(!showNewPassword)}
                                            className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
                                        >
                                            {showNewPassword ? <EyeOff size={14} /> : <Eye size={14} />}
                                        </button>
                                    </div>
                                </div>

                                <div>
                                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                                        Confirm New Password
                                    </label>
                                    <div className="relative">
                                        <input
                                            type={showConfirmPassword ? 'text' : 'password'}
                                            value={confirmNewPassword}
                                            onChange={(e) => setConfirmNewPassword(e.target.value)}
                                            placeholder="Re-enter new password"
                                            autoCapitalize="none"
                                            autoCorrect="off"
                                            required
                                            className="no-capitalize w-full pl-3 pr-8 py-2 bg-slate-50 border border-slate-300 rounded-none text-xs sm:text-sm text-slate-800 focus:outline-none focus:border-blue-600 focus:bg-white shadow-2xs placeholder:text-slate-400"
                                        />
                                        <button
                                            type="button"
                                            onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                                            className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
                                        >
                                            {showConfirmPassword ? <EyeOff size={14} /> : <Eye size={14} />}
                                        </button>
                                    </div>
                                </div>

                                <div className="flex items-center justify-end gap-2.5 pt-2">
                                    <button
                                        type="button"
                                        onClick={() => setIsForgotOpen(false)}
                                        className="px-3.5 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-100 rounded-none border border-slate-300 cursor-pointer"
                                    >
                                        Cancel
                                    </button>
                                    <button
                                        type="submit"
                                        disabled={isForgotLoading}
                                        className="px-5 py-2 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-none shadow-sm transition-all disabled:opacity-50 cursor-pointer flex items-center gap-1.5"
                                    >
                                        {isForgotLoading ? (
                                            <>
                                                <div className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                                                <span>Updating Password...</span>
                                            </>
                                        ) : (
                                            <span>Update Password</span>
                                        )}
                                    </button>
                                </div>
                            </form>
                        )}
                    </div>
                </div>
            )}

            {/* ================= CONTACT SUPPORT MODAL (BOX DESIGN) ================= */}
            {isSupportOpen && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-sm p-4">
                    <div className="w-full max-w-md bg-white rounded-none shadow-2xl p-6 sm:p-8 relative border border-slate-300 animate-in fade-in zoom-in-95 duration-200">
                        <button
                            onClick={() => setIsSupportOpen(false)}
                            className="absolute right-4 top-4 text-slate-400 hover:text-slate-600 transition-colors p-1.5 rounded-none hover:bg-slate-100"
                        >
                            <X className="w-5 h-5" />
                        </button>

                        <div className="flex items-center gap-3 mb-5">
                            <div className="w-10 h-10 rounded-none bg-blue-100 flex items-center justify-center text-blue-600">
                                <Phone className="w-5 h-5" />
                            </div>
                            <div>
                                <h3 className="text-lg font-bold text-slate-800">Hospital IT Helpdesk</h3>
                                <p className="text-xs text-slate-500">24/7 Technical &amp; System Support</p>
                            </div>
                        </div>

                        <div className="space-y-3 text-sm">
                            <div className="flex items-start gap-3 p-3.5 rounded-none bg-blue-50/70 border border-blue-100">
                                <Phone className="w-5 h-5 text-blue-600 mt-0.5" />
                                <div>
                                    <div className="text-xs text-slate-500 font-medium">Helpline / Intercom</div>
                                    <div className="font-semibold text-slate-800">+91 98765 43210 / Ext: 104</div>
                                </div>
                            </div>

                            <div className="flex items-start gap-3 p-3.5 rounded-none bg-slate-50 border border-slate-200">
                                <Mail className="w-5 h-5 text-slate-600 mt-0.5" />
                                <div>
                                    <div className="text-xs text-slate-500 font-medium">IT Support Email</div>
                                    <div className="font-semibold text-slate-800">support@hospitalhms.local</div>
                                </div>
                            </div>

                            <div className="flex items-start gap-3 p-3.5 rounded-none bg-slate-50 border border-slate-200">
                                <Clock className="w-5 h-5 text-slate-600 mt-0.5" />
                                <div>
                                    <div className="text-xs text-slate-500 font-medium">Working Hours</div>
                                    <div className="font-semibold text-slate-800">24 Hours / 7 Days a week</div>
                                </div>
                            </div>
                        </div>

                        <div className="mt-6 flex justify-end">
                            <button
                                onClick={() => setIsSupportOpen(false)}
                                className="w-full py-2.5 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-none transition-colors shadow-sm"
                            >
                                Close
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}
