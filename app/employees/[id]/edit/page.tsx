'use client';

import { use } from 'react';
import EmployeeForm from '@/app/components/employees/EmployeeForm';

export default function EditEmployeePage({ params }: { params: Promise<{ id: string }> }) {
    const { id } = use(params);

    return (
        <div className="min-h-screen bg-white p-8">
            <div className="max-w-4xl mx-auto">
                <h1 className="text-3xl font-bold text-gray-900 mb-8">Edit Employee</h1>
                <EmployeeForm employeeId={id} />
            </div>
        </div>
    );
}

