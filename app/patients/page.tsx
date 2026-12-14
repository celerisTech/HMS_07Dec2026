// app/patients/page.tsx
'use client';

import { useEffect, useState } from 'react';
import dynamic from 'next/dynamic';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { format } from 'date-fns';
import { toast } from 'sonner';
import {
  Plus, Search, Eye, Edit2, Trash2, X, RefreshCw, Printer,
  ArrowUpDown, ChevronLeft, ChevronRight, Stethoscope
} from 'lucide-react';
import ConfirmDialog from '../components/ConfirmDialog';
import StandardHeader from '../components/StandardHeader';
import { patientService, Patient } from '@/lib/services/patient.service';
import { hmsStore } from '@/lib/services/store.service';
import { formatDate } from '@/lib/utils/format';

const PatientDetailsModal = dynamic(() => import('../components/patients/PatientDetailsModal'), { ssr: false });
const PatientQuickView = dynamic(() => import('@/app/components/patient-hub/PatientQuickView'), { ssr: false });

export default function PatientsPage() {
  const router = useRouter();
  const [patients, setPatients] = useState<Patient[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState<number>(25);
  const [totalRecords, setTotalRecords] = useState(0);
  const [totalPages, setTotalPages] = useState(1);

  // Modal states
  const [selectedPatientId, setSelectedPatientId] = useState<string | null>(null);
  const [quickViewId, setQuickViewId] = useState<string | null>(null);
  const [patientToDelete, setPatientToDelete] = useState<string | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  // Debounce search input (300ms) so typing does not fire a DB query per keystroke
  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(search);
    }, search === '' ? 0 : 300);
    return () => clearTimeout(timer);
  }, [search]);

  useEffect(() => {
    const controller = new AbortController();
    const cacheKey = `patients_list_${debouncedSearch}_${page}_${pageSize}`;
    const cached = hmsStore.get<{ data: Patient[]; total: number; totalPages: number }>(cacheKey);
    if (cached) {
      setPatients(cached.data);
      setTotalRecords(cached.total);
      setTotalPages(cached.totalPages);
      setLoading(false);
      fetchPatients(false, debouncedSearch, controller.signal);
    } else {
      setLoading(true);
      fetchPatients(true, debouncedSearch, controller.signal);
    }
    return () => controller.abort();
  }, [debouncedSearch, page, pageSize]);

  const fetchPatients = async (showSpinner = true, searchQuery = debouncedSearch, signal?: AbortSignal) => {
    if (showSpinner) setLoading(true);
    try {
      const result = await patientService.getPatients({
        search: searchQuery,
        page,
        limit: pageSize,
        signal,
      });

      if (result.cancelled) return;

      if (result.success) {
        setPatients(result.data);
        setTotalRecords(result.pagination.total);
        const calcTotalPages = result.pagination.totalPages || Math.ceil(result.pagination.total / pageSize) || 1;
        setTotalPages(calcTotalPages);
        const cacheKey = `patients_list_${searchQuery}_${page}_${pageSize}`;
        hmsStore.set(cacheKey, { data: result.data, total: result.pagination.total, totalPages: calcTotalPages }, 120000);
      } else {
        if (showSpinner) {
          setPatients([]);
          setTotalRecords(0);
          toast.error('Failed to load patients');
        }
      }
    } catch (error) {
      if (signal?.aborted) return;
      console.error('Error fetching patients:', error);
      if (showSpinner) {
        setPatients([]);
        setTotalRecords(0);
        toast.error('Failed to load patients. Please check your connection.');
      }
    } finally {
      if (!signal?.aborted) {
        setLoading(false);
      }
    }
  };

  const handleView = (id: string) => {
    const found = patients.find(p => p.id === id || p.patientId === id);
    if (found && !hmsStore.has(`patient_summary_${found.id}`)) {
      const basicSummary: any = {
        patient: {
          id: found.id,
          patientId: found.patientId,
          name: `${found.title ? found.title + ' ' : ''}${found.firstName} ${found.lastName || ''}`.trim(),
          firstName: found.firstName,
          lastName: found.lastName || null,
          title: found.title || null,
          age: found.age ?? null,
          gender: found.gender || 'Unknown',
          dateOfBirth: found.dateOfBirth ? String(found.dateOfBirth) : null,
          bloodGroup: found.bloodGroup || null,
          phone: found.phone || '',
          phoneMasked: found.phone && found.phone.length >= 8 ? `${found.phone.slice(0, 2)}xxxxxx${found.phone.slice(-2)}` : (found.phone || ''),
          alternatePhone: found.alternatePhone || null,
          email: found.email || null,
          address: found.address || null,
          city: found.city || null,
          state: found.state || null,
          pincode: found.pincode || null,
          height: found.height ? Number(found.height) : null,
          weight: found.weight ? Number(found.weight) : null,
          emergencyContactName: found.emergencyContactName || null,
          emergencyContactPhone: found.emergencyContactPhone || null
        },
        alerts: { hasKnownAllergies: false, allergies: [], conditions: [], regularMedications: [] },
        today: null,
        activeAdmission: null,
        pending: { outstandingAmount: 0, unpaidRequests: 0, testsPending: 0, followUpDue: null },
        lastVitals: null,
        nextAppointment: null,
        counts: { visits: 0, admissions: 0, bills: 0, diagnosticOrders: 0, followUps: 0 }
      };
      // Short-lived 10s seed so patient demographics appear immediately on 1st frame while full data fetches in background
      hmsStore.set(`patient_summary_${found.id}`, basicSummary, 10000);
      hmsStore.set(`patient_summary_${found.patientId}`, basicSummary, 10000);
    }
    router.push(`/patients/${id}?returnUrl=${encodeURIComponent('/patients')}`);
  };

  const handleEdit = (id: string) => {
    router.push(`/patients/new?edit=${id}&returnUrl=/patients`);
  };

  const handleCreate = () => {
    router.push('/patients/new?returnUrl=/patients');
  };

  const confirmDelete = async () => {
    if (!patientToDelete) return;

    setIsDeleting(true);
    try {
      const result = await patientService.deletePatient(patientToDelete);

      if (result.success) {
        toast.success('Patient deleted successfully');
        hmsStore.clearStartsWith('patients_list_');
        fetchPatients();
      } else {
        toast.error(result.error || 'Failed to delete patient');
      }
    } catch (error) {
      console.error('Error deleting patient:', error);
      toast.error('Error deleting patient');
    } finally {
      setIsDeleting(false);
      setPatientToDelete(null);
    }
  };

  const formatDobDisplay = (dateOfBirth?: string | Date | null, age?: number | null) => {
    let dobStr = '—';
    if (dateOfBirth) {
      try {
        dobStr = format(new Date(dateOfBirth), 'dd/MM/yyyy');
      } catch {
        dobStr = String(dateOfBirth);
      }
    }
    const ageStr = age ? `${age} years` : (dateOfBirth ? `${Math.floor((Date.now() - new Date(dateOfBirth).getTime()) / (365.25 * 24 * 3600 * 1000))} years` : '—');
    return `${dobStr} / ${ageStr}`;
  };

  return (
    <div className="h-screen bg-[#f8fafc] flex flex-col font-sans text-slate-800 overflow-hidden">
      <StandardHeader onSync={() => fetchPatients()} />

      {/* ── Sub Navigation Strip matching Manage OP ── */}
      <div className="bg-[#f1f5f9] border-b border-slate-300 px-4 pt-1 flex items-center justify-between text-xs shrink-0">
        <div className="flex items-center gap-1">
          <Link
            href="/patients/new?returnUrl=/patients"
            className="px-4 py-1.5 text-slate-700 hover:text-slate-900 bg-transparent hover:bg-slate-200/50 font-medium transition-colors"
          >
            Patient Registration
          </Link>
          <span className="px-4 py-1.5 border-t-2 border-[#ea580c] bg-white text-[#ea580c] border-x border-slate-300 -mb-[1px] font-semibold shadow-2xs">
            Patient Directory
          </span>
        </div>
      </div>

      {/* ── Main Content Area matching Manage OP ── */}
      <main className="flex-1 w-full max-w-[1600px] mx-auto p-3 flex flex-col space-y-2 overflow-hidden min-h-0">
        {/* Filter and Action Bar */}
        <div className="bg-white border border-slate-300 rounded p-2 flex flex-wrap items-center justify-between gap-2 shadow-2xs shrink-0">
          <div className="flex items-center gap-2">
            <span className="bg-teal-50 text-teal-800 border border-teal-200 px-2.5 py-1 rounded text-xs font-bold shadow-2xs">
              Total Records: {totalRecords}
            </span>
            <span className="text-xs text-slate-500 font-medium hidden sm:inline">
              Standard Patient Master Data & Electronic Health Registrations
            </span>
          </div>

          {/* Action Buttons */}
          <div className="flex flex-wrap items-center gap-2">
            <button
              onClick={handleCreate}
              className="px-4 py-1.5 bg-[#ea580c] hover:bg-[#c2410c] text-white text-xs font-semibold rounded shadow-xs transition-colors cursor-pointer flex items-center gap-1.5"
            >
              <Plus size={14} />
              <span>New Patient Intake</span>
            </button>
            <button
              onClick={() => {
                hmsStore.clearStartsWith('patients_list_');
                fetchPatients(true, debouncedSearch);
              }}
              className="px-4 py-1.5 bg-[#16a34a] hover:bg-[#15803d] text-white text-xs font-semibold rounded shadow-xs transition-colors cursor-pointer flex items-center gap-1"
            >
              <RefreshCw size={12} className={loading ? 'animate-spin' : ''} />
              <span>Refresh</span>
            </button>
            <button
              onClick={() => window.print()}
              className="px-4 py-1.5 bg-[#475569] hover:bg-[#334155] text-white text-xs font-semibold rounded shadow-xs transition-colors cursor-pointer flex items-center gap-1"
            >
              <Printer size={12} />
              <span>Print</span>
            </button>
          </div>
        </div>

        {/* Entries and Search controls */}
        <div className="flex items-center justify-between text-xs text-slate-700 px-1 shrink-0">
          <div className="flex items-center gap-1.5">
            <span>Show</span>
            <select
              value={pageSize}
              onChange={(e) => {
                setPageSize(Number(e.target.value));
                setPage(1);
              }}
              className="border border-slate-300 rounded px-2 py-0.5 bg-white text-xs text-slate-800 font-medium"
            >
              <option value={10}>10</option>
              <option value={25}>25</option>
              <option value={50}>50</option>
              <option value={100}>100</option>
            </select>
            <span>entries</span>
          </div>

          <div className="flex items-center gap-2">
            <span className="font-medium text-slate-600">Search:</span>
            <div className="relative">
              <input
                type="text"
                placeholder="ID, Name, Phone, City..."
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setPage(1);
                }}
                className="border border-slate-300 rounded px-2 py-1 pr-6 text-xs bg-white text-slate-800 w-56 focus:outline-teal-600 shadow-2xs"
              />
              {search && (
                <button
                  onClick={() => { setSearch(''); setPage(1); }}
                  className="absolute right-1.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
                >
                  <X size={12} />
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Table Container matching Manage OP */}
        <div className="flex-1 min-h-0 bg-white border border-slate-300 rounded shadow-2xs flex flex-col overflow-hidden">
          <div className="flex-1 min-h-0 overflow-auto">
            <table className="w-full text-left text-xs border-collapse">
              {/* Header with Amber/Brown text matching Manage OP */}
              <thead className="bg-[#f8fafc] border-b border-slate-300 text-[#b45309] font-bold text-[11px] uppercase tracking-wider select-none sticky top-0 z-10 shadow-xs">
                <tr className="divide-x divide-slate-200">
                  <th className="py-2.5 px-3 text-center whitespace-nowrap w-12">
                    <div className="flex items-center justify-center gap-1">
                      <span>S.No</span>
                      <ArrowUpDown size={10} className="opacity-40" />
                    </div>
                  </th>
                  <th className="py-2.5 px-3 text-center whitespace-nowrap min-w-[100px]">
                    <div className="flex items-center justify-center gap-1">
                      <span>ID</span>
                      <ArrowUpDown size={10} className="opacity-40" />
                    </div>
                  </th>
                  <th className="py-2.5 px-3 whitespace-nowrap min-w-[170px]">
                    <div className="flex items-center gap-1">
                      <span>Name</span>
                      <ArrowUpDown size={10} className="opacity-40" />
                    </div>
                  </th>
                  <th className="py-2.5 px-3 whitespace-nowrap min-w-[150px]">
                    <div className="flex items-center gap-1">
                      <span>DOB/Age</span>
                      <ArrowUpDown size={10} className="opacity-40" />
                    </div>
                  </th>
                  <th className="py-2.5 px-3 text-center whitespace-nowrap min-w-[70px]">
                    <div className="flex items-center justify-center gap-1">
                      <span>Gender</span>
                      <ArrowUpDown size={10} className="opacity-40" />
                    </div>
                  </th>
                  <th className="py-2.5 px-3 whitespace-nowrap min-w-[110px]">
                    <div className="flex items-center gap-1">
                      <span>Phone</span>
                      <ArrowUpDown size={10} className="opacity-40" />
                    </div>
                  </th>
                  <th className="py-2.5 px-3 whitespace-nowrap min-w-[120px]">
                    <div className="flex items-center gap-1">
                      <span>City / Location</span>
                      <ArrowUpDown size={10} className="opacity-40" />
                    </div>
                  </th>
                  <th className="py-2.5 px-3 whitespace-nowrap min-w-[110px]">
                    <div className="flex items-center gap-1">
                      <span>District</span>
                      <ArrowUpDown size={10} className="opacity-40" />
                    </div>
                  </th>
                  <th className="py-2.5 px-3 text-center whitespace-nowrap min-w-[100px]">
                    <div className="flex items-center justify-center gap-1">
                      <span>Type</span>
                      <ArrowUpDown size={10} className="opacity-40" />
                    </div>
                  </th>
                  <th className="py-2.5 px-3 whitespace-nowrap min-w-[110px]">
                    <div className="flex items-center gap-1">
                      <span>Created Date</span>
                      <ArrowUpDown size={10} className="opacity-40" />
                    </div>
                  </th>
                  <th className="py-2.5 px-2 text-center whitespace-nowrap sticky right-0 bg-[#f8fafc] z-10 shadow-[-2px_0_4px_rgba(0,0,0,0.04)] min-w-[160px]">
                    <span>Actions</span>
                  </th>
                </tr>
              </thead>

              {/* Rows */}
              <tbody className="divide-y divide-slate-200">
                {loading ? (
                  Array.from({ length: 8 }).map((_, i) => (
                    <tr key={i} className="animate-pulse">
                      <td colSpan={11} className="py-3 px-4 text-center text-slate-400">
                        Loading patient records...
                      </td>
                    </tr>
                  ))
                ) : patients.length === 0 ? (
                  <tr>
                    <td colSpan={11} className="py-12 text-center text-slate-500 bg-slate-50">
                      <p className="text-sm font-semibold text-slate-700">No Patient Records Found</p>
                      <p className="text-xs text-slate-500 mt-1">
                        {search ? `No patients matched "${search}".` : 'No patient records registered.'}
                      </p>
                    </td>
                  </tr>
                ) : (
                  patients.map((patient, index) => {
                    const sNo = (page - 1) * pageSize + index + 1;
                    const genderCode = patient.gender?.toUpperCase() === 'FEMALE' ? 'F' : patient.gender?.toUpperCase() === 'MALE' ? 'M' : (patient.gender || '—');

                    return (
                      <tr
                        key={patient.id}
                        id={`patient-${patient.id}`}
                        className="divide-x divide-slate-200 hover:bg-slate-50 transition-colors"
                      >
                        {/* S.No */}
                        <td className="py-2.5 px-3 text-center font-mono text-[11px] font-bold text-slate-600">
                          {sNo}
                        </td>

                        {/* Patient ID */}
                        <td className="py-2.5 px-3 text-center font-mono font-semibold text-slate-800">
                          <button
                            type="button"
                            onClick={() => handleView(patient.id)}
                            className="font-mono font-bold text-teal-800 hover:text-teal-950 hover:underline cursor-pointer"
                            title="Open Patient Workspace"
                          >
                            {patient.patientId}
                          </button>
                        </td>

                        {/* Name with stethoscope & Tag matching Manage OP */}
                        <td className="py-2.5 px-3 whitespace-nowrap">
                          <div className="flex items-center gap-1.5">
                            <span
                              onClick={() => handleView(patient.id)}
                              className="font-bold text-slate-900 hover:text-teal-700 hover:underline cursor-pointer"
                              title="Click to open patient workspace"
                            >
                              {patient.gender?.toUpperCase() === 'FEMALE' ? 'Ms. ' : 'Mr. '}
                              {patient.firstName} {patient.lastName}
                            </span>
                            <button
                              type="button"
                              onClick={() => setQuickViewId(patient.id)}
                              className="text-teal-600 hover:text-teal-800 cursor-pointer p-0.5 rounded hover:bg-teal-50"
                              title="Quick Peek / Summary"
                            >
                              <Stethoscope size={13} className="hover:scale-110 transition-transform" />
                            </button>
                          </div>
                          <div className="text-[10px] text-slate-500">
                            Tag: {patient.patientType || 'Normal'}
                          </div>
                        </td>

                        {/* DOB / Age */}
                        <td className="py-2.5 px-3 whitespace-nowrap text-slate-700">
                          {formatDobDisplay(patient.dateOfBirth, patient.age)}
                        </td>

                        {/* Gender */}
                        <td className="py-2.5 px-3 text-center whitespace-nowrap font-semibold text-slate-700">
                          {genderCode}
                        </td>

                        {/* Phone */}
                        <td className="py-2.5 px-3 whitespace-nowrap font-mono text-slate-800 font-medium">
                          {patient.phone || '—'}
                        </td>

                        {/* City / Location */}
                        <td className="py-2.5 px-3 whitespace-nowrap text-slate-700">
                          {patient.city || '—'}
                        </td>

                        {/* District */}
                        <td className="py-2.5 px-3 whitespace-nowrap text-slate-700">
                          {patient.district || '—'}
                        </td>

                        {/* Patient Type Badge */}
                        <td className="py-2.5 px-3 text-center whitespace-nowrap">
                          <span className="inline-block px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wide bg-blue-50 text-blue-800 border border-blue-200">
                            {patient.patientType || 'Walk-in'}
                          </span>
                        </td>

                        {/* Created Date */}
                        <td className="py-2.5 px-3 whitespace-nowrap text-[11px] text-slate-600">
                          {patient.createdAt ? format(new Date(patient.createdAt), 'dd/MM/yyyy') : '—'}
                        </td>

                        {/* Actions matching Manage OP button style */}
                        <td className="py-2.5 px-2 text-center whitespace-nowrap sticky right-0 bg-white z-10 shadow-[-2px_0_4px_rgba(0,0,0,0.04)]">
                          <div className="flex items-center justify-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => handleView(patient.id)}
                              className="px-2.5 py-1 bg-blue-50 hover:bg-blue-600 text-blue-700 hover:text-white rounded text-[11px] font-bold border border-blue-200 transition shadow-2xs flex items-center gap-1 cursor-pointer"
                              title="Open Full Patient Workspace"
                            >
                              <Eye size={12} />
                              <span>Workspace</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => handleEdit(patient.id)}
                              className="px-2 py-1 bg-slate-100 hover:bg-slate-700 text-slate-700 hover:text-white rounded text-[11px] font-bold border border-slate-300 transition shadow-2xs flex items-center gap-1 cursor-pointer"
                              title="Edit Patient Details"
                            >
                              <Edit2 size={12} />
                              <span>Edit</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => setPatientToDelete(patient.id)}
                              className="px-2 py-1 bg-rose-50 hover:bg-rose-600 text-rose-700 hover:text-white rounded text-[11px] font-bold border border-rose-200 transition shadow-2xs flex items-center gap-1 cursor-pointer"
                              title="Delete Patient Record"
                            >
                              <Trash2 size={12} />
                              <span>Delete</span>
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>

          {/* Pagination Toolbar matching Manage OP */}
          <div className="bg-[#f8fafc] border-t border-slate-300 px-4 py-2 flex items-center justify-between text-xs text-slate-700 shrink-0">
            <div>
              Showing {patients.length > 0 ? (page - 1) * pageSize + 1 : 0} to{' '}
              {Math.min(page * pageSize, totalRecords)} of {totalRecords} entries
            </div>

            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                disabled={page <= 1}
                className="px-2.5 py-1 bg-white border border-slate-300 rounded hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer font-semibold shadow-2xs"
              >
                Previous
              </button>

              <span className="px-2.5 py-1 bg-teal-50 border border-teal-200 text-teal-800 rounded font-bold shadow-2xs">
                {page} / {totalPages}
              </span>

              <button
                type="button"
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                disabled={page >= totalPages}
                className="px-2.5 py-1 bg-white border border-slate-300 rounded hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer font-semibold shadow-2xs"
              >
                Next
              </button>
            </div>
          </div>
        </div>

        {/* View Modal */}
        {selectedPatientId && (
          <PatientDetailsModal
            patientId={selectedPatientId}
            onClose={() => setSelectedPatientId(null)}
            onEdit={() => handleEdit(selectedPatientId)}
            onDelete={() => setPatientToDelete(selectedPatientId)}
          />
        )}

        {/* Delete Confirmation Modal */}
        <ConfirmDialog
          isOpen={!!patientToDelete}
          title="Delete Patient"
          message="Are you sure you want to delete this patient? This action cannot be undone and will remove all associated records."
          onConfirm={confirmDelete}
          onCancel={() => setPatientToDelete(null)}
          isLoading={isDeleting}
        />

        {/* Patient Quick View Drawer */}
        <PatientQuickView
          patientId={quickViewId}
          isOpen={!!quickViewId}
          onClose={() => setQuickViewId(null)}
          onOpenWorkspace={(id) => router.push(`/patients/${id}?returnUrl=${encodeURIComponent('/patients')}`)}
        />
      </main>
    </div>
  );
}
