'use client';

import React from 'react';
import Link from 'next/link';
import { LucideIcon } from 'lucide-react';

interface AnalyticsCardProps {
    title: string;
    value: string | number;
    subtitle?: string;
    icon: LucideIcon;
    trend?: 'up' | 'down' | 'neutral';
    color: 'blue' | 'green' | 'purple' | 'orange' | 'red' | 'amber' | 'emerald' | 'rose';
    href?: string;
}

const AnalyticsCard = React.memo(({
    title,
    value,
    subtitle,
    icon: Icon,
    trend,
    color,
    href
}: AnalyticsCardProps) => {
    const colorClasses = {
        blue: {
            bg: 'from-blue-500 to-blue-600',
            light: 'from-blue-50 to-white',
            text: 'text-blue-600',
            iconBg: 'from-blue-500 to-blue-600',
            trendUp: 'text-blue-600',
            trendDown: 'text-red-600'
        },
        green: {
            bg: 'from-green-500 to-green-600',
            light: 'from-green-50 to-white',
            text: 'text-green-600',
            iconBg: 'from-green-500 to-green-600',
            trendUp: 'text-green-600',
            trendDown: 'text-red-600'
        },
        purple: {
            bg: 'from-purple-500 to-purple-600',
            light: 'from-purple-50 to-white',
            text: 'text-purple-600',
            iconBg: 'from-purple-500 to-purple-600',
            trendUp: 'text-purple-600',
            trendDown: 'text-red-600'
        },
        orange: {
            bg: 'from-orange-500 to-orange-600',
            light: 'from-orange-50 to-white',
            text: 'text-orange-600',
            iconBg: 'from-orange-500 to-orange-600',
            trendUp: 'text-orange-600',
            trendDown: 'text-red-600'
        },
        red: {
            bg: 'from-red-500 to-red-600',
            light: 'from-red-50 to-white',
            text: 'text-red-600',
            iconBg: 'from-red-500 to-red-600',
            trendUp: 'text-red-600',
            trendDown: 'text-red-600'
        },
        amber: {
            bg: 'from-amber-500 to-amber-600',
            light: 'from-amber-50 to-white',
            text: 'text-amber-600',
            iconBg: 'from-amber-500 to-amber-600',
            trendUp: 'text-amber-600',
            trendDown: 'text-red-600'
        },
        emerald: {
            bg: 'from-emerald-500 to-emerald-600',
            light: 'from-emerald-50 to-white',
            text: 'text-emerald-600',
            iconBg: 'from-emerald-500 to-emerald-600',
            trendUp: 'text-emerald-600',
            trendDown: 'text-red-600'
        },
        rose: {
            bg: 'from-rose-500 to-rose-600',
            light: 'from-rose-50 to-white',
            text: 'text-rose-600',
            iconBg: 'from-rose-500 to-rose-600',
            trendUp: 'text-rose-600',
            trendDown: 'text-red-600'
        }
    };

    const colors = colorClasses[color] || colorClasses.blue;

    const CardContent = (
        <div className={`relative bg-white p-6 rounded-2xl border border-gray-100 shadow-sm hover:shadow-lg transition-transform transition-shadow duration-300 group hover:-translate-y-1 ${href ? 'cursor-pointer' : ''}`}>
            <div className="relative">
                <div className="flex items-start justify-between mb-4">
                    <div className="flex-1">
                        <p className="text-sm font-medium text-gray-600 mb-1">{title}</p>
                        <h3 className="text-3xl font-bold text-gray-900">{value}</h3>
                        {subtitle && (
                            <p className="text-sm text-gray-500 mt-1">{subtitle}</p>
                        )}
                    </div>

                    <div className={`p-3 bg-gradient-to-br ${colors.iconBg} rounded-xl shadow-sm`}>
                        <Icon className="w-6 h-6 text-white" />
                    </div>
                </div>

                {trend && trend !== 'neutral' && (
                    <div className="flex items-center gap-2 mt-4">
                        <span className={`text-sm font-medium ${trend === 'up' ? 'text-emerald-600' : 'text-rose-600'}`}>
                            {trend === 'up' ? (
                                <span className="flex items-center gap-1">
                                    ↗ Up
                                </span>
                            ) : (
                                <span className="flex items-center gap-1">
                                    ↘ Down
                                </span>
                            )}
                        </span>
                    </div>
                )}
            </div>
        </div>
    );

    if (href) {
        return (
            <Link href={href}>
                {CardContent}
            </Link>
        );
    }

    return CardContent;
});

export default AnalyticsCard;
