'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { Lock, User, AlertCircle, UserPlus, Mail, ArrowLeft } from 'lucide-react';
import { toast } from 'sonner';
import { authService } from '@/lib/services/auth.service';
import Link from 'next/link';

export default function AddDoctorPage() {
    const router = useRouter();
    const [signupUsername, setSignupUsername] = useState('');
    const [signupRole, setSignupRole] = useState<'DOCTOR' | 'EMPLOYEE'>('EMPLOYEE');
    const [signupEmail, setSignupEmail] = useState('');
    const [signupPassword, setSignupPassword] = useState('');
    const [confirmPassword, setConfirmPassword] = useState('');
    const [isLoading, setIsLoading] = useState(false);
    const [error, setError] = useState('');
    const [isAuthorized, setIsAuthorized] = useState(false);

    useEffect(() => {
        // Check if user is authenticated and is a DOCTOR or ADMIN
        const currentUser = authService.getCurrentUser();
        if (!currentUser || (currentUser.role !== 'DOCTOR' && currentUser.role !== 'ADMIN')) {
            toast.error('Access Denied: Only Doctors or Admins can add users');
            router.push('/dashboard');
            return;
        }
        setIsAuthorized(true);
    }, [router]);

    const handleSignup = async (e: React.FormEvent) => {
        e.preventDefault();
        setError('');
        setIsLoading(true);

        try {
            const result = await authService.register({
                username: signupUsername,
                email: signupEmail,
                password: signupPassword,
                confirmPassword,
                role: signupRole // Use selected role
            });

            if (!result.success) {
                setError(result.error || 'Signup failed');
                toast.error(result.error || 'Signup failed');
            } else {
                const roleLabel = signupRole === 'DOCTOR' ? 'Doctor' : 'Employee';
                toast.success(`${roleLabel} account created successfully!`);
                // Reset form
                setSignupUsername('');
                setSignupEmail('');
                setSignupPassword('');
                setConfirmPassword('');
                setSignupRole('EMPLOYEE'); // Reset to default
                // Redirect back to dashboard
                setTimeout(() => router.push('/dashboard'), 1500);
            }
        } catch (err) {
            setError('An unexpected error occurred');
            toast.error('An unexpected error occurred');
        } finally {
            setIsLoading(false);
        }
    };

    if (!isAuthorized) {
        return null; // Or loading spinner
    }

    return (
        <div className="min-h-screen bg-gradient-to-br from-blue-50 via-indigo-50 to-purple-50 flex items-center justify-center p-4">
            <div className="w-full max-w-md">
                {/* Add Doctor Card */}
                <div className="bg-white rounded-2xl shadow-2xl border border-gray-100 overflow-hidden">
                    {/* Header */}
                    <div className="bg-gradient-to-r from-blue-600 to-indigo-600 p-8 text-center">
                        <div className="w-20 h-20 bg-white rounded-full flex items-center justify-center mx-auto mb-4 shadow-lg">
                            <UserPlus size={40} className="text-blue-600" />
                        </div>
                        <h1 className="text-3xl font-bold text-white mb-2">
                            Add New User
                        </h1>
                        <p className="text-blue-100 text-sm">
                            Create a new Doctor or Employee account
                        </p>
                    </div>

                    {/* Form Container */}
                    <div className="p-8">
                        {error && (
                            <div className="mb-6 bg-red-50 border border-red-200 rounded-lg p-4 flex items-start gap-3">
                                <AlertCircle size={20} className="text-red-600 mt-0.5 flex-shrink-0" />
                                <div className="text-sm text-red-800">{error}</div>
                            </div>
                        )}

                        <form onSubmit={handleSignup} className="space-y-4">
                            <div>
                                <label className="block text-sm font-medium text-gray-700 mb-2">
                                    Username *
                                </label>
                                <div className="relative">
                                    <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                                        <User size={20} className="text-gray-400" />
                                    </div>
                                    <input
                                        type="text"
                                        value={signupUsername}
                                        onChange={(e) => setSignupUsername(e.target.value)}
                                        className="w-full pl-10 pr-4 py-2.5 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition-colors"
                                        placeholder="Choose a username"
                                        required
                                        disabled={isLoading}
                                    />
                                </div>
                            </div>

                            <div>
                                <label className="block text-sm font-medium text-gray-700 mb-2">
                                    Email (Optional)
                                </label>
                                <div className="relative">
                                    <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                                        <Mail size={20} className="text-gray-400" />
                                    </div>
                                    <input
                                        type="email"
                                        value={signupEmail}
                                        onChange={(e) => setSignupEmail(e.target.value)}
                                        className="w-full pl-10 pr-4 py-2.5 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition-colors"
                                        placeholder="doctor@example.com"
                                        disabled={isLoading}
                                    />
                                </div>
                            </div>

                            <div>
                                <label className="block text-sm font-medium text-gray-700 mb-2">
                                    Role *
                                </label>
                                <select
                                    value={signupRole}
                                    onChange={(e) => setSignupRole(e.target.value as 'DOCTOR' | 'EMPLOYEE')}
                                    className="w-full px-4 py-2.5 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition-colors"
                                    disabled={isLoading}
                                >
                                    <option value="EMPLOYEE">Employee (Nurse/Staff)</option>
                                    <option value="DOCTOR">Doctor</option>
                                </select>
                                <p className="text-xs text-gray-500 mt-1">Select the role for the new user</p>
                            </div>

                            <div>
                                <label className="block text-sm font-medium text-gray-700 mb-2">
                                    Password *
                                </label>
                                <div className="relative">
                                    <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                                        <Lock size={20} className="text-gray-400" />
                                    </div>
                                    <input
                                        type="password"
                                        value={signupPassword}
                                        onChange={(e) => setSignupPassword(e.target.value)}
                                        className="w-full pl-10 pr-4 py-2.5 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition-colors"
                                        placeholder="Choose a password (min 6 chars)"
                                        required
                                        disabled={isLoading}
                                        minLength={6}
                                    />
                                </div>
                            </div>

                            <div>
                                <label className="block text-sm font-medium text-gray-700 mb-2">
                                    Confirm Password *
                                </label>
                                <div className="relative">
                                    <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                                        <Lock size={20} className="text-gray-400" />
                                    </div>
                                    <input
                                        type="password"
                                        value={confirmPassword}
                                        onChange={(e) => setConfirmPassword(e.target.value)}
                                        className="w-full pl-10 pr-4 py-2.5 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition-colors"
                                        placeholder="Confirm your password"
                                        required
                                        disabled={isLoading}
                                    />
                                </div>
                            </div>

                            <div className="flex gap-3 pt-2">
                                <Link
                                    href="/dashboard"
                                    className="flex-1 bg-gray-100 text-gray-700 py-3 px-4 rounded-lg font-medium hover:bg-gray-200 focus:outline-none focus:ring-2 focus:ring-gray-500 focus:ring-offset-2 transition-all duration-200 flex items-center justify-center gap-2"
                                >
                                    <ArrowLeft size={20} />
                                    <span>Cancel</span>
                                </Link>
                                <button
                                    type="submit"
                                    disabled={isLoading}
                                    className="flex-1 bg-gradient-to-r from-green-600 to-emerald-600 text-white py-3 px-4 rounded-lg font-medium hover:from-green-700 hover:to-emerald-700 focus:outline-none focus:ring-2 focus:ring-green-500 focus:ring-offset-2 transition-all duration-200 disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
                                >
                                    {isLoading ? (
                                        <>
                                            <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                                            <span>Creating...</span>
                                        </>
                                    ) : (
                                        <>
                                            <UserPlus size={20} />
                                            <span>Create {signupRole === 'DOCTOR' ? 'Doctor' : 'Employee'}</span>
                                        </>
                                    )}
                                </button>
                            </div>
                        </form>
                    </div>

                    {/* Footer */}
                    <div className="bg-gray-50 px-8 py-4 border-t border-gray-100">
                        <p className="text-xs text-gray-500 text-center">
                            Hospital Management System © 2025
                        </p>
                    </div>
                </div>
            </div>
        </div>
    );
}
