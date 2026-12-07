'use client';

import { EmployeeType, EmploymentStatus } from 'prisma-client-custom';
import { Edit2, Eye, Mail, Phone } from 'lucide-react';
import EmployeeTypeBadge from './EmployeeTypeBadge';

interface EmployeeListItemProps {
    id: string;
    employeeCode: string;
    firstName: string;
    lastName: string;
    employeeType: EmployeeType;
    phone: string;
    email?: string;
    employmentStatus: EmploymentStatus;
    photoUrl?: string;
    specialization?: string;
    onView: (id: string) => void;
    onEdit: (id: string) => void;
}

const statusColors: Record<EmploymentStatus, string> = {
    ACTIVE: 'bg-emerald-50 text-emerald-700 border-emerald-100',
    INACTIVE: 'bg-gray-50 text-gray-600 border-gray-100',
    ON_LEAVE: 'bg-amber-50 text-amber-700 border-amber-100',
    TERMINATED: 'bg-red-50 text-red-700 border-red-100',
};

const statusLabels: Record<EmploymentStatus, string> = {
    ACTIVE: 'Active',
    INACTIVE: 'Inactive',
    ON_LEAVE: 'On Leave',
    TERMINATED: 'Terminated',
};

export default function EmployeeListItem({
    id,
    employeeCode,
    firstName,
    lastName,
    employeeType,
    phone,
    email,
    employmentStatus,
    photoUrl,
    specialization,
    onView,
    onEdit,
}: EmployeeListItemProps) {
    return (
        <div className="group relative bg-white rounded-xl border border-gray-100 p-4 transition-all duration-300 hover:shadow-lg hover:border-blue-100 hover:-translate-y-0.5">
            {/* Left Accent Bar */}
            <div className="absolute left-0 top-0 bottom-0 w-1 bg-blue-500 rounded-l-xl opacity-0 group-hover:opacity-100 transition-opacity duration-300" />

            <div className="flex items-center gap-6">
                {/* Avatar Section */}
                <div className="flex-shrink-0 relative">
                    {photoUrl ? (
                        <img
                            src={photoUrl}
                            alt={`${firstName} ${lastName}`}
                            className="w-12 h-12 rounded-full object-cover ring-2 ring-gray-50 group-hover:ring-blue-50 transition-all"
                        />
                    ) : (
                        <div className="w-12 h-12 rounded-full bg-gradient-to-br from-gray-100 to-gray-200 flex items-center justify-center text-gray-500 font-bold text-sm ring-2 ring-gray-50 group-hover:ring-blue-50 transition-all">
                            {firstName[0]}{lastName[0]}
                        </div>
                    )}
                    <div className={`absolute -bottom-0.5 -right-0.5 w-3.5 h-3.5 rounded-full border-2 border-white ${employmentStatus === 'ACTIVE' ? 'bg-emerald-500' : 'bg-gray-300'}`} />
                </div>

                {/* Main Info */}
                <div className="flex-1 min-w-0 grid grid-cols-1 md:grid-cols-12 gap-4 items-center">

                    {/* Name & Role */}
                    <div className="col-span-1 md:col-span-3">
                        <h3 className="font-semibold text-gray-900 truncate group-hover:text-blue-600 transition-colors">
                            {firstName} {lastName}
                        </h3>
                        <p className="text-xs text-gray-500 font-medium mt-0.5 flex items-center gap-2">
                            {employeeCode}
                            <span className="w-1 h-1 rounded-full bg-gray-300" />
                            <span className="truncate">{specialization || 'General Staff'}</span>
                        </p>
                    </div>

                    {/* Badge */}
                    <div className="col-span-1 md:col-span-2">
                        <EmployeeTypeBadge type={employeeType} />
                    </div>

                    {/* Contact */}
                    <div className="col-span-1 md:col-span-4 flex flex-col gap-1">
                        <div className="flex items-center gap-2 text-sm text-gray-600">
                            <Phone className="w-3.5 h-3.5 text-gray-400" />
                            <span className="truncate">{phone}</span>
                        </div>
                        {email && (
                            <div className="flex items-center gap-2 text-sm text-gray-600">
                                <Mail className="w-3.5 h-3.5 text-gray-400" />
                                <span className="truncate">{email}</span>
                            </div>
                        )}
                    </div>

                    {/* Status badge */}
                    <div className="col-span-1 md:col-span-1 flex justify-start md:justify-center">
                        <span className={`px-2.5 py-1 text-xs font-semibold rounded-full border ${statusColors[employmentStatus]}`}>
                            {statusLabels[employmentStatus]}
                        </span>
                    </div>

                    {/* Actions */}
                    <div className="col-span-1 md:col-span-2 flex items-center justify-end gap-2 opacity-100 md:opacity-0 md:group-hover:opacity-100 transition-all duration-300">
                        <button
                            onClick={(e) => { e.stopPropagation(); onEdit(id); }}
                            className="p-2 text-gray-500 hover:text-blue-600 hover:bg-blue-50 rounded-lg transition-colors"
                            title="Edit"
                        >
                            <Edit2 className="w-4 h-4" />
                        </button>
                        <button
                            onClick={(e) => { e.stopPropagation(); onView(id); }}
                            className="flex items-center gap-2 px-3 py-1.5 bg-gray-900 text-white text-xs font-medium rounded-lg hover:bg-gray-800 transition-colors shadow-sm hover:shadow"
                        >
                            <Eye className="w-3.5 h-3.5" />
                            View
                        </button>
                    </div>
                </div>
            </div>
        </div>
    );
}
