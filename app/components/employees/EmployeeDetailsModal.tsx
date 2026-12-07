'use client';

import { useState, useEffect } from 'react';
import {
    User,
    Mail,
    Phone,
    MapPin,
    Calendar,
    Briefcase,
    Building,
    Stethoscope,
    Edit,
    Trash2,
    X,
    Loader2,
    ShieldCheck,
    Clock,
    DollarSign,
    GraduationCap
} from 'lucide-react';
import { EmployeeType, EmploymentStatus } from 'prisma-client-custom';
import { formatDate, formatCurrency } from '@/lib/utils/format';
import { toast } from 'sonner';

interface Employee {
    id: string;
    employeeCode: string;
    firstName: string;
    lastName: string;
    employeeType: EmployeeType;
    department?: string;
    designation?: string;
    specialization?: string;
    qualification?: string;
    experience?: number;
    phone: string;
    email?: string;
    dateOfBirth: string;
    gender: string;
    bloodGroup?: string;
    address: string;
    city?: string;
    state?: string;
    pincode?: string;
    nationality?: string;
    dateOfJoining: string;
    dateOfLeaving?: string;
    employmentStatus: EmploymentStatus;
    salary?: number;
    shiftStartTime?: string;
    shiftEndTime?: string;
    photoUrl?: string;
    emergencyContactName?: string;
    emergencyContactPhone?: string;
}

interface EmployeeDetailsModalProps {
    employeeId: string;
    onClose: () => void;
    onEdit: () => void;
    onDelete?: () => void;
}

export default function EmployeeDetailsModal({ employeeId, onClose, onEdit, onDelete }: EmployeeDetailsModalProps) {
    const [employee, setEmployee] = useState<Employee | null>(null);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        const fetchEmployee = async () => {
            try {
                setLoading(true);
                const response = await fetch(`/api/employees/${employeeId}`);
                const result = await response.json();

                if (result.success) {
                    setEmployee(result.data);
                } else {
                    toast.error(result.error || 'Failed to load employee');
                }
            } catch (error) {
                console.error('Error fetching employee:', error);
                toast.error('Failed to load employee details');
            } finally {
                setLoading(false);
            }
        };

        if (employeeId) {
            fetchEmployee();
        }
    }, [employeeId]);

    if (!employeeId) return null;

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-xs p-3 sm:p-4 md:p-6 overflow-y-auto animate-in fade-in duration-200">
            <div className="bg-white rounded-lg shadow-2xl border border-slate-300 w-full max-w-4xl max-h-[92vh] flex flex-col overflow-hidden">
                {/* ── Top Header matching Manage OP ── */}
                <div className="flex justify-between items-center px-5 py-3 border-b border-slate-300 bg-[#f8fafc] shrink-0">
                    <div className="flex items-center gap-2">
                        <User className="w-4 h-4 text-teal-600" />
                        <h2 className="text-xs font-bold text-slate-800 uppercase tracking-wider">
                            Employee Clinical & HR Profile
                        </h2>
                        {employee && (
                            <span className="font-mono font-bold text-blue-800 bg-blue-50 border border-blue-200 px-2 py-0.5 rounded text-[11px] shadow-2xs">
                                {employee.employeeCode}
                            </span>
                        )}
                    </div>
                    <button
                        type="button"
                        onClick={onClose}
                        className="w-7 h-7 flex items-center justify-center rounded text-slate-400 hover:text-slate-700 hover:bg-slate-200 transition cursor-pointer"
                        title="Close (Esc)"
                    >
                        <X className="w-4 h-4" />
                    </button>
                </div>

                {/* ── Modal Scrollable Body ── */}
                <div className="flex-1 min-h-0 overflow-y-auto p-4 sm:p-5 space-y-4 bg-slate-50/50">
                    {loading ? (
                        <div className="flex flex-col items-center justify-center py-16 space-y-3">
                            <Loader2 className="w-7 h-7 text-teal-600 animate-spin" />
                            <p className="text-xs font-semibold text-slate-500">Loading staff records...</p>
                        </div>
                    ) : employee ? (
                        <>
                            {/* Profile Highlight Card */}
                            <div className="bg-white border border-slate-200 rounded-lg p-4 shadow-2xs flex items-center justify-between flex-wrap gap-4">
                                <div className="flex items-center gap-3.5">
                                    {employee.photoUrl ? (
                                        <img
                                            src={employee.photoUrl}
                                            alt={`${employee.firstName} ${employee.lastName}`}
                                            className="w-16 h-16 rounded-full object-cover border-2 border-teal-500 shadow-2xs"
                                        />
                                    ) : (
                                        <div className="w-16 h-16 bg-teal-50 text-teal-700 border border-teal-200 rounded-full flex items-center justify-center shadow-2xs shrink-0">
                                            <User className="w-8 h-8" />
                                        </div>
                                    )}
                                    <div>
                                        <h1 className="text-base sm:text-lg font-bold text-slate-900 leading-snug">
                                            {employee.employeeType === 'DOCTOR' ? 'Dr. ' : ''}{employee.firstName} {employee.lastName}
                                        </h1>
                                        <div className="flex items-center gap-2 mt-1 flex-wrap">
                                            <span className="font-mono font-bold text-blue-800 bg-blue-50 border border-blue-200 px-2 py-0.5 rounded text-[11px]">
                                                {employee.employeeCode}
                                            </span>
                                            <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider border shadow-2xs ${
                                                employee.employmentStatus === 'ACTIVE'
                                                    ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                                    : employee.employmentStatus === 'ON_LEAVE'
                                                        ? 'bg-amber-50 text-amber-700 border-amber-200'
                                                        : 'bg-rose-50 text-rose-700 border-rose-200'
                                            }`}>
                                                <span className={`w-1.5 h-1.5 rounded-full ${employee.employmentStatus === 'ACTIVE' ? 'bg-emerald-500' : 'bg-rose-500'}`} />
                                                <span>{employee.employmentStatus}</span>
                                            </span>
                                            <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-slate-100 text-slate-700 border border-slate-200 uppercase tracking-wider">
                                                {employee.employeeType.replace(/_/g, ' ')}
                                            </span>
                                        </div>
                                    </div>
                                </div>

                                <div className="flex items-center gap-2">
                                    <button
                                        type="button"
                                        onClick={onEdit}
                                        className="px-3.5 py-1.5 bg-[#ea580c] hover:bg-[#c2410c] text-white text-xs font-semibold rounded shadow-xs transition-colors cursor-pointer flex items-center gap-1.5"
                                    >
                                        <Edit className="w-3.5 h-3.5" />
                                        <span>Edit Profile</span>
                                    </button>
                                    {onDelete && (
                                        <button
                                            type="button"
                                            onClick={onDelete}
                                            className="px-3 py-1.5 bg-rose-50 hover:bg-rose-600 text-rose-700 hover:text-white text-xs font-semibold rounded border border-rose-200 shadow-2xs transition-colors cursor-pointer flex items-center gap-1"
                                        >
                                            <Trash2 className="w-3.5 h-3.5" />
                                            <span>Delete</span>
                                        </button>
                                    )}
                                </div>
                            </div>

                            {/* 4 Multi-Column Information Cards */}
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                {/* 1. Professional Information */}
                                <div className="bg-white border border-slate-200 rounded-lg p-3.5 shadow-2xs space-y-2.5">
                                    <h3 className="text-xs font-bold text-[#b45309] uppercase tracking-wider pb-2 border-b border-slate-200 flex items-center gap-1.5">
                                        <Stethoscope className="w-3.5 h-3.5 text-[#b45309]" />
                                        <span>Professional Info</span>
                                    </h3>
                                    <div className="space-y-1.5 text-xs">
                                        <div className="flex justify-between py-1 border-b border-slate-100">
                                            <span className="text-slate-500 font-medium">Department</span>
                                            <span className="font-semibold text-slate-800">{employee.department || '—'}</span>
                                        </div>
                                        <div className="flex justify-between py-1 border-b border-slate-100">
                                            <span className="text-slate-500 font-medium">Designation</span>
                                            <span className="font-semibold text-slate-800">{employee.designation || '—'}</span>
                                        </div>
                                        {employee.specialization && (
                                            <div className="flex justify-between py-1 border-b border-slate-100">
                                                <span className="text-slate-500 font-medium">Specialization</span>
                                                <span className="font-semibold text-slate-800">{employee.specialization}</span>
                                            </div>
                                        )}
                                        <div className="flex justify-between py-1 border-b border-slate-100">
                                            <span className="text-slate-500 font-medium">Qualification</span>
                                            <span className="font-semibold text-slate-800">{employee.qualification || '—'}</span>
                                        </div>
                                        <div className="flex justify-between py-1">
                                            <span className="text-slate-500 font-medium">Experience</span>
                                            <span className="font-semibold text-slate-800">
                                                {employee.experience ? `${employee.experience} years` : '—'}
                                            </span>
                                        </div>
                                    </div>
                                </div>

                                {/* 2. Employment Information */}
                                <div className="bg-white border border-slate-200 rounded-lg p-3.5 shadow-2xs space-y-2.5">
                                    <h3 className="text-xs font-bold text-[#b45309] uppercase tracking-wider pb-2 border-b border-slate-200 flex items-center gap-1.5">
                                        <Building className="w-3.5 h-3.5 text-[#b45309]" />
                                        <span>Employment Details</span>
                                    </h3>
                                    <div className="space-y-1.5 text-xs">
                                        <div className="flex justify-between py-1 border-b border-slate-100">
                                            <span className="text-slate-500 font-medium">Date of Joining</span>
                                            <span className="font-semibold text-slate-800">{formatDate(employee.dateOfJoining)}</span>
                                        </div>
                                        <div className="flex justify-between py-1 border-b border-slate-100">
                                            <span className="text-slate-500 font-medium">Salary</span>
                                            <span className="font-semibold text-slate-800 font-mono">
                                                {employee.salary ? formatCurrency(employee.salary) : '—'}
                                            </span>
                                        </div>
                                        <div className="flex justify-between py-1 border-b border-slate-100">
                                            <span className="text-slate-500 font-medium">Shift</span>
                                            <span className="font-semibold text-slate-800">
                                                {employee.shiftStartTime && employee.shiftEndTime
                                                    ? `${employee.shiftStartTime} - ${employee.shiftEndTime}`
                                                    : '—'}
                                            </span>
                                        </div>
                                        {employee.dateOfLeaving && (
                                            <div className="flex justify-between py-1">
                                                <span className="text-slate-500 font-medium">Date of Leaving</span>
                                                <span className="font-semibold text-rose-700">{formatDate(employee.dateOfLeaving)}</span>
                                            </div>
                                        )}
                                    </div>
                                </div>

                                {/* 3. Personal Information */}
                                <div className="bg-white border border-slate-200 rounded-lg p-3.5 shadow-2xs space-y-2.5">
                                    <h3 className="text-xs font-bold text-[#b45309] uppercase tracking-wider pb-2 border-b border-slate-200 flex items-center gap-1.5">
                                        <User className="w-3.5 h-3.5 text-[#b45309]" />
                                        <span>Personal Info</span>
                                    </h3>
                                    <div className="space-y-1.5 text-xs">
                                        <div className="flex justify-between py-1 border-b border-slate-100">
                                            <span className="text-slate-500 font-medium">Date of Birth</span>
                                            <span className="font-semibold text-slate-800">{formatDate(employee.dateOfBirth)}</span>
                                        </div>
                                        <div className="flex justify-between py-1 border-b border-slate-100">
                                            <span className="text-slate-500 font-medium">Gender</span>
                                            <span className="font-semibold text-slate-800">{employee.gender || '—'}</span>
                                        </div>
                                        <div className="flex justify-between py-1 border-b border-slate-100">
                                            <span className="text-slate-500 font-medium">Blood Group</span>
                                            <span className="font-semibold text-slate-800">{employee.bloodGroup || '—'}</span>
                                        </div>
                                        <div className="flex justify-between py-1">
                                            <span className="text-slate-500 font-medium">Nationality</span>
                                            <span className="font-semibold text-slate-800">{employee.nationality || '—'}</span>
                                        </div>
                                    </div>
                                </div>

                                {/* 4. Contact Information */}
                                <div className="bg-white border border-slate-200 rounded-lg p-3.5 shadow-2xs space-y-2.5">
                                    <h3 className="text-xs font-bold text-[#b45309] uppercase tracking-wider pb-2 border-b border-slate-200 flex items-center gap-1.5">
                                        <Phone className="w-3.5 h-3.5 text-[#b45309]" />
                                        <span>Contact Info</span>
                                    </h3>
                                    <div className="space-y-1.5 text-xs">
                                        <div className="flex items-center justify-between py-1 border-b border-slate-100">
                                            <span className="text-slate-500 font-medium">Phone</span>
                                            <span className="font-mono font-semibold text-slate-800">{employee.phone || '—'}</span>
                                        </div>
                                        {employee.email && (
                                            <div className="flex items-center justify-between py-1 border-b border-slate-100">
                                                <span className="text-slate-500 font-medium">Email</span>
                                                <span className="font-semibold text-slate-800">{employee.email}</span>
                                            </div>
                                        )}
                                        <div className="py-1 border-b border-slate-100 space-y-0.5">
                                            <span className="text-slate-500 font-medium block">Address</span>
                                            <span className="font-medium text-slate-700 block text-[11px] leading-relaxed">
                                                {employee.address || '—'}
                                                {employee.city && `, ${employee.city}`}
                                                {employee.state && `, ${employee.state}`}
                                                {employee.pincode && ` - ${employee.pincode}`}
                                            </span>
                                        </div>
                                        {employee.emergencyContactName && (
                                            <div className="pt-1 text-[11px]">
                                                <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider block">
                                                    Emergency Contact
                                                </span>
                                                <span className="font-semibold text-slate-800">
                                                    {employee.emergencyContactName}
                                                </span>
                                                {employee.emergencyContactPhone && (
                                                    <span className="text-slate-600 font-mono ml-2">
                                                        ({employee.emergencyContactPhone})
                                                    </span>
                                                )}
                                            </div>
                                        )}
                                    </div>
                                </div>
                            </div>
                        </>
                    ) : (
                        <div className="text-center py-16 text-slate-500 text-xs font-semibold">
                            Employee record not found.
                        </div>
                    )}
                </div>

                {/* ── Modal Footer matching Manage OP ── */}
                <div className="px-5 py-2.5 border-t border-slate-300 bg-[#f8fafc] flex justify-end shrink-0">
                    <button
                        type="button"
                        onClick={onClose}
                        className="px-5 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold rounded border border-slate-300 shadow-2xs transition-colors cursor-pointer"
                    >
                        Close
                    </button>
                </div>
            </div>
        </div>
    );
}
