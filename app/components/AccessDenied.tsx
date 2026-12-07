'use client';

import Link from 'next/link';
import { Shield, Home, AlertCircle } from 'lucide-react';

interface AccessDeniedProps {
    userRole?: string;
    requiredRole?: string;
    message?: string;
}

export default function AccessDenied({ userRole, requiredRole, message }: AccessDeniedProps) {
    return (
        <div className="min-h-screen bg-white flex items-center justify-center p-4">
            <div className="max-w-md w-full">
                <div className="bg-white rounded-2xl shadow-lg border border-gray-200 p-8 text-center">
                    {/* Icon */}
                    <div className="w-20 h-20 bg-red-100 rounded-full flex items-center justify-center mx-auto mb-6">
                        <AlertCircle size={40} className="text-red-600" />
                    </div>

                    {/* Title */}
                    <h1 className="text-2xl font-bold text-gray-900 mb-3">
                        Access Denied
                    </h1>

                    {/* Message */}
                    <p className="text-gray-600 mb-6">
                        {message || 'You do not have permission to access this page.'}
                    </p>

                    {/* Role Info */}
                    {userRole && (
                        <div className="bg-gray-50 rounded-lg p-4 mb-6">
                            <div className="flex items-center justify-center gap-2 text-sm text-gray-700">
                                <Shield size={16} />
                                <span>Your role: <strong>{userRole}</strong></span>
                            </div>
                            {requiredRole && (
                                <div className="text-xs text-gray-500 mt-2">
                                    Required role: <strong>{requiredRole}</strong>
                                </div>
                            )}
                        </div>
                    )}

                    {/* Action Button */}
                    <Link
                        href="/dashboard"
                        className="inline-flex items-center gap-2 px-6 py-3 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors font-medium"
                    >
                        <Home size={18} />
                        Return to Dashboard
                    </Link>
                </div>
            </div>
        </div>
    );
}
