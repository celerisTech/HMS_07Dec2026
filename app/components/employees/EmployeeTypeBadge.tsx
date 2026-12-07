'use client';

import { EmployeeType } from 'prisma-client-custom';

interface EmployeeTypeBadgeProps {
    type: EmployeeType;
}

const typeColors: Partial<Record<EmployeeType, string>> = {
    DOCTOR: 'bg-blue-100 text-blue-800',
    NURSE: 'bg-green-100 text-green-800',
    ATTENDANT: 'bg-gray-100 text-gray-800',
    LAB_TECHNICIAN: 'bg-purple-100 text-purple-800',
    PHARMACIST: 'bg-yellow-100 text-yellow-800',
    CONSULTANT: 'bg-indigo-100 text-indigo-800',
    PHYSIOTHERAPIST: 'bg-pink-100 text-pink-800',
    SERVANT_MAID: 'bg-orange-100 text-orange-800',
    RECEPTIONIST: 'bg-cyan-100 text-cyan-800',
    BILLING_CLERK: 'bg-teal-100 text-teal-800',
    ACCOUNTANT: 'bg-red-100 text-red-800',
};

const typeLabels: Partial<Record<EmployeeType, string>> = {
    DOCTOR: 'Doctor',
    NURSE: 'Nurse',
    ATTENDANT: 'Attendant',
    LAB_TECHNICIAN: 'Lab Technician',
    PHARMACIST: 'Pharmacist',
    CONSULTANT: 'Consultant',
    PHYSIOTHERAPIST: 'Physiotherapist',
    SERVANT_MAID: 'Servant Maid',
    RECEPTIONIST: 'Receptionist',
    BILLING_CLERK: 'Billing Clerk',
    ACCOUNTANT: 'Accountant',
};

export default function EmployeeTypeBadge({ type }: EmployeeTypeBadgeProps) {
    return (
        <span className={`px-2 py-1 text-xs font-semibold rounded-full ${typeColors[type] || 'bg-gray-100 text-gray-800'}`}>
            {typeLabels[type] || type}
        </span>
    );
}

