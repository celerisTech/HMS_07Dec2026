'use client';

import React, { useState, useEffect, useCallback, useMemo } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  Calendar as CalendarIcon, Clock, Plus, Search, ChevronLeft, ChevronRight,
  UserPlus, Settings, CheckCircle, XCircle, AlertCircle, Edit2, FileText,
  Phone, RefreshCw, X, ArrowLeft, Stethoscope, Repeat, User
} from 'lucide-react';
import { toast } from 'sonner';
import StandardHeader from '@/app/components/StandardHeader';
import DoctorAvailabilityForm from '@/app/components/employees/DoctorAvailabilityForm';
import { format, startOfWeek, endOfWeek, startOfMonth, endOfMonth, addDays, addWeeks, addMonths, subDays, subWeeks, subMonths, isSameDay } from 'date-fns';

interface DoctorOption {
  id: string;
  name: string;
  specialization: string;
  consultationFee: number;
  availability: Array<{
    dayOfWeek: string;
    startTime: string;
    endTime: string;
    maxTokens: number;
    isAvailable: boolean;
  }>;
}

interface AppointmentItem {
  id: string;
  patientId?: string | null;
  uhid?: string | null;
  doctorId: string;
  doctorName: string;
  doctorSpecialization?: string;
  appointmentDate: string;
  appointmentTime: string;
  durationMinutes: number;
  title?: string | null;
  visitorName: string;
  visitorMobile: string;
  alternatePhone?: string | null;
  visitorEmail?: string | null;
  visitorAge?: string | null;
  visitorGender?: string | null;
  bookingType: string;
  purpose: string;
  source?: string | null;
  referenceDetails?: string | null;
  tag?: string | null;
  notes?: string | null;
  isRecurring?: boolean;
  anySlot?: boolean;
  status: 'scheduled' | 'checked_in' | 'no_show' | 'cancelled';
  opVisitId?: string | null;
  tokenNumber?: number | null;
}

type CalendarView = 'day' | 'week' | 'month' | 'list';
type StatusFilter = 'ALL' | 'scheduled' | 'checked_in' | 'no_show' | 'cancelled';

const TIME_SLOTS: string[] = [];
for (let h = 8; h <= 20; h++) {
  TIME_SLOTS.push(`${String(h).padStart(2, '0')}:00`);
  TIME_SLOTS.push(`${String(h).padStart(2, '0')}:30`);
}

function addMinutesToTime(timeStr: string, mins: number): string {
  const [hStr, mStr] = timeStr.split(':');
  const total = (parseInt(hStr || '9', 10) * 60) + parseInt(mStr || '0', 10) + mins;
  const h = Math.floor(total / 60) % 24;
  const m = total % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

export default function AppointmentsPage() {
  const router = useRouter();
  const [currentDate, setCurrentDate] = useState<Date>(new Date());
  const [viewMode, setViewMode] = useState<CalendarView>('day');
  const [selectedDoctorId, setSelectedDoctorId] = useState<string>('ALL');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('ALL');
  const [searchQuery, setSearchQuery] = useState<string>('');

  const [appointments, setAppointments] = useState<AppointmentItem[]>([]);
  const [doctors, setDoctors] = useState<DoctorOption[]>([]);
  const [counts, setCounts] = useState({ waiting: 0, checked: 0, noshow: 0, cancelled: 0 });
  const [loading, setLoading] = useState(true);

  // Booking / Edit Modal State
  const [showBookModal, setShowBookModal] = useState(false);
  const [editingApptId, setEditingApptId] = useState<string | null>(null);
  const [savingBook, setSavingBook] = useState(false);

  // Patient autocomplete in booking modal
  const [patientSearchInput, setPatientSearchInput] = useState('');
  const [patientResults, setPatientResults] = useState<any[]>([]);
  const [searchingPatients, setSearchingPatients] = useState(false);

  const [formDoctorId, setFormDoctorId] = useState('');
  const [formDate, setFormDate] = useState(format(new Date(), 'yyyy-MM-dd'));
  const [formTime, setFormTime] = useState('09:00');
  const [formBookingType, setFormBookingType] = useState('Call');
  const [formTitle, setFormTitle] = useState('None');
  const [formPatientId, setFormPatientId] = useState<string | null>(null);
  const [formVisitorName, setFormVisitorName] = useState('');
  const [formEmail, setFormEmail] = useState('');
  const [formMobile, setFormMobile] = useState('');
  const [formAltPhone, setFormAltPhone] = useState('');
  const [formAge, setFormAge] = useState('');
  const [formGender, setFormGender] = useState('Male');
  const [formPurpose, setFormPurpose] = useState('Consultation');
  const [formSource, setFormSource] = useState('');
  const [formNotes, setFormNotes] = useState('');
  const [formReference, setFormReference] = useState('');
  const [formIsRecurring, setFormIsRecurring] = useState(false);
  const [formRecurringWeeks, setFormRecurringWeeks] = useState(2);
  const [formAnySlot, setFormAnySlot] = useState(false);

  // Appointment Actions Modal State (Screenshot 4)
  const [selectedAppt, setSelectedAppt] = useState<AppointmentItem | null>(null);
  const [actionSubMode, setActionSubMode] = useState<'MENU' | 'NOTES' | 'RESCHEDULE' | 'CANCEL'>('MENU');
  const [subNotes, setSubNotes] = useState('');
  const [subReschedDate, setSubReschedDate] = useState('');
  const [subReschedTime, setSubReschedTime] = useState('');
  const [subReschedDoctorId, setSubReschedDoctorId] = useState('');
  const [subCancelReason, setSubCancelReason] = useState('');
  const [processingAction, setProcessingAction] = useState(false);

  // Manage Calendar (Doctor Availability) Modal
  const [showManageCalendarModal, setShowManageCalendarModal] = useState(false);
  const [manageCalDoctorId, setManageCalDoctorId] = useState('');

  const dateRange = useMemo(() => {
    if (viewMode === 'day') {
      const d = format(currentDate, 'yyyy-MM-dd');
      return { startDate: d, endDate: d };
    }
    if (viewMode === 'week') {
      return {
        startDate: format(startOfWeek(currentDate, { weekStartsOn: 1 }), 'yyyy-MM-dd'),
        endDate: format(endOfWeek(currentDate, { weekStartsOn: 1 }), 'yyyy-MM-dd'),
      };
    }
    return {
      startDate: format(startOfMonth(currentDate), 'yyyy-MM-dd'),
      endDate: format(endOfMonth(currentDate), 'yyyy-MM-dd'),
    };
  }, [currentDate, viewMode]);

  const fetchAppointments = useCallback(async () => {
    setLoading(true);
    try {
      const qs = new URLSearchParams({
        startDate: dateRange.startDate,
        endDate: dateRange.endDate,
      });
      if (selectedDoctorId !== 'ALL') qs.set('doctorId', selectedDoctorId);
      if (searchQuery.trim()) qs.set('search', searchQuery.trim());

      const res = await fetch(`/api/appointments?${qs.toString()}`);
      const json = await res.json();
      if (json.success) {
        setAppointments(Array.isArray(json.data) ? json.data : []);
        if (Array.isArray(json.doctors)) {
          setDoctors(json.doctors);
          if (!formDoctorId && json.doctors.length > 0) {
            setFormDoctorId(json.doctors[0].id);
          }
        }
        if (json.counts) setCounts(json.counts);
      }
    } catch (err) {
      console.error('Failed to fetch appointments:', err);
      toast.error('Failed to load appointments');
    } finally {
      setLoading(false);
    }
  }, [dateRange, selectedDoctorId, searchQuery]);

  useEffect(() => {
    fetchAppointments();
  }, [fetchAppointments]);

  // Live patient lookup in booking modal
  useEffect(() => {
    const q = patientSearchInput.trim();
    if (!showBookModal || q.length < 2) {
      setPatientResults([]);
      return;
    }
    const timer = setTimeout(async () => {
      setSearchingPatients(true);
      try {
        const res = await fetch(`/api/patients?search=${encodeURIComponent(q)}&limit=8`);
        const json = await res.json();
        const list = Array.isArray(json.data) ? json.data : (Array.isArray(json) ? json : []);
        setPatientResults(list);
      } catch {
        setPatientResults([]);
      } finally {
        setSearchingPatients(false);
      }
    }, 250);
    return () => clearTimeout(timer);
  }, [patientSearchInput, showBookModal]);

  const visibleAppointments = useMemo(() => {
    if (statusFilter === 'ALL') return appointments.filter((a) => a.status !== 'cancelled');
    return appointments.filter((a) => a.status === statusFilter);
  }, [appointments, statusFilter]);

  const openNewAppointmentModal = (presetDate?: string, presetTime?: string) => {
    setEditingApptId(null);
    setPatientSearchInput('');
    setPatientResults([]);
    setFormDoctorId(selectedDoctorId !== 'ALL' ? selectedDoctorId : (doctors[0]?.id || ''));
    setFormDate(presetDate || format(currentDate, 'yyyy-MM-dd'));
    setFormTime(presetTime || '09:00');
    setFormBookingType('Call');
    setFormTitle('None');
    setFormPatientId(null);
    setFormVisitorName('');
    setFormEmail('');
    setFormMobile('');
    setFormAltPhone('');
    setFormAge('');
    setFormGender('Male');
    setFormPurpose('Consultation');
    setFormSource('');
    setFormNotes('');
    setFormReference('');
    setFormIsRecurring(false);
    setFormAnySlot(false);
    setShowBookModal(true);
  };

  const openEditAppointmentModal = (appt: AppointmentItem) => {
    setEditingApptId(appt.id);
    setPatientSearchInput('');
    setPatientResults([]);
    setFormDoctorId(appt.doctorId);
    setFormDate(appt.appointmentDate);
    setFormTime(appt.appointmentTime);
    setFormBookingType(appt.bookingType || 'Call');
    setFormTitle(appt.title || 'None');
    setFormPatientId(appt.patientId || null);
    setFormVisitorName(appt.visitorName);
    setFormEmail(appt.visitorEmail || '');
    setFormMobile(appt.visitorMobile);
    setFormAltPhone(appt.alternatePhone || '');
    setFormAge(appt.visitorAge || '');
    setFormGender(appt.visitorGender || 'Male');
    setFormPurpose(appt.purpose || 'Consultation');
    setFormSource(appt.source || '');
    setFormNotes(appt.notes || '');
    setFormReference(appt.referenceDetails || '');
    setFormIsRecurring(Boolean(appt.isRecurring));
    setFormAnySlot(Boolean(appt.anySlot));
    setSelectedAppt(null);
    setShowBookModal(true);
  };

  const handleSaveBooking = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formDoctorId || !formVisitorName.trim() || !formMobile.trim()) {
      toast.error('Doctor, Visitor Name, and Mobile are required');
      return;
    }
    setSavingBook(true);
    try {
      const payload = {
        doctorId: formDoctorId,
        patientId: formPatientId,
        appointmentDate: formDate,
        appointmentTime: formTime,
        title: formTitle === 'None' ? null : formTitle,
        visitorName: formVisitorName.trim(),
        visitorMobile: formMobile.trim(),
        alternatePhone: formAltPhone.trim() || null,
        visitorEmail: formEmail.trim() || null,
        visitorAge: formAge.trim() || null,
        visitorGender: formGender,
        bookingType: formBookingType,
        purpose: formPurpose.trim() || 'Consultation',
        source: formSource || null,
        referenceDetails: formReference.trim() || null,
        notes: formNotes.trim() || null,
        isRecurring: formIsRecurring,
        recurringWeeks: formRecurringWeeks,
        anySlot: formAnySlot,
      };

      const url = editingApptId ? `/api/appointments/${editingApptId}` : '/api/appointments';
      const method = editingApptId ? 'PATCH' : 'POST';

      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const json = await res.json();
      if (json.success) {
        toast.success(editingApptId ? 'Appointment updated!' : 'Appointment booked!');
        setShowBookModal(false);
        fetchAppointments();
      } else {
        toast.error(json.error || 'Failed to save appointment');
      }
    } catch {
      toast.error('Network error saving appointment');
    } finally {
      setSavingBook(false);
    }
  };

  const handleQuickAction = async (action: 'cancel' | 'no_show' | 'edit_notes' | 'reschedule') => {
    if (!selectedAppt) return;
    setProcessingAction(true);
    try {
      const res = await fetch(`/api/appointments/${selectedAppt.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action,
          notes: subNotes,
          appointmentDate: subReschedDate,
          appointmentTime: subReschedTime,
          doctorId: subReschedDoctorId,
          cancelReason: subCancelReason,
        }),
      });
      const json = await res.json();
      if (json.success) {
        toast.success(
          action === 'cancel' ? 'Appointment cancelled' :
          action === 'no_show' ? 'Marked as No-Show' :
          action === 'edit_notes' ? 'Notes updated' : 'Appointment rescheduled'
        );
        setSelectedAppt(null);
        fetchAppointments();
      } else {
        toast.error(json.error || 'Action failed');
      }
    } catch {
      toast.error('Network error performing action');
    } finally {
      setProcessingAction(false);
    }
  };

  const handleRegisterFromAppointment = (appt: AppointmentItem) => {
    router.push(`/op/register?appointmentId=${appt.id}`);
  };

  const navigateDate = (dir: -1 | 1) => {
    if (viewMode === 'day') setCurrentDate((d) => (dir === 1 ? addDays(d, 1) : subDays(d, 1)));
    else if (viewMode === 'week') setCurrentDate((d) => (dir === 1 ? addWeeks(d, 1) : subWeeks(d, 1)));
    else setCurrentDate((d) => (dir === 1 ? addMonths(d, 1) : subMonths(d, 1)));
  };

  const selectedDayName = format(currentDate, 'EEEE').toUpperCase();
  const selectedDayAvailability = useMemo(() => {
    if (selectedDoctorId === 'ALL') return null;
    const doc = doctors.find((d) => d.id === selectedDoctorId);
    if (!doc || !doc.availability || doc.availability.length === 0) return null;
    return doc.availability.find((a) => a.dayOfWeek === selectedDayName) || null;
  }, [doctors, selectedDoctorId, selectedDayName]);

  const formDoctorAvailability = useMemo(() => {
    const doc = doctors.find((d) => d.id === formDoctorId);
    if (!doc || !doc.availability || doc.availability.length === 0) return null;
    const dayName = format(new Date(`${formDate}T00:00:00`), 'EEEE').toUpperCase();
    return doc.availability.find((a) => a.dayOfWeek === dayName) || null;
  }, [doctors, formDoctorId, formDate]);

  const bookedTimesForForm = useMemo(() => {
    return new Set(
      appointments
        .filter(
          (a) =>
            a.doctorId === formDoctorId &&
            a.appointmentDate === formDate &&
            (a.status === 'scheduled' || a.status === 'checked_in') &&
            a.id !== editingApptId
        )
        .map((a) => a.appointmentTime)
    );
  }, [appointments, formDoctorId, formDate, editingApptId]);

  const availableTimeSlotsForForm = useMemo(() => {
    if (formAnySlot) return TIME_SLOTS;
    let slots = TIME_SLOTS;
    if (formDoctorAvailability) {
      if (!formDoctorAvailability.isAvailable) return [];
      slots = slots.filter(
        (t) => t >= formDoctorAvailability.startTime && t < formDoctorAvailability.endTime
      );
    }
    return slots.filter((t) => !bookedTimesForForm.has(t));
  }, [formAnySlot, formDoctorAvailability, bookedTimesForForm]);

  // Auto-pick first free slot if current formTime is booked or outside doctor hours
  useEffect(() => {
    if (!showBookModal || formAnySlot) return;
    if (availableTimeSlotsForForm.length > 0 && !availableTimeSlotsForForm.includes(formTime)) {
      setFormTime(availableTimeSlotsForForm[0]);
    }
  }, [showBookModal, formAnySlot, availableTimeSlotsForForm, formTime]);

  const availableDoctorsForFormDate = useMemo(() => {
    const dayName = format(new Date(`${formDate}T00:00:00`), 'EEEE').toUpperCase();
    return doctors.filter((d) => {
      if (!d.availability || d.availability.length === 0) return true;
      const slot = d.availability.find((a) => a.dayOfWeek === dayName);
      if (!slot) return true;
      if (!slot.isAvailable) return false;
      if (!formAnySlot && formTime) {
        return formTime >= slot.startTime && formTime < slot.endTime;
      }
      return true;
    });
  }, [doctors, formDate, formTime, formAnySlot]);

  return (
    <div className="min-h-screen bg-[#f8fafc] flex flex-col font-sans text-slate-800">
      <StandardHeader />

      {/* Sub-navigation bar */}
      <div className="bg-[#f1f5f9] border-b border-slate-300 px-4 pt-1 flex items-center justify-between text-xs shrink-0">
        <div className="flex items-center gap-1">
          <span className="px-4 py-1.5 border-t-2 border-[#ea580c] bg-white text-[#ea580c] border-x border-slate-300 -mb-[1px] font-semibold shadow-2xs">
            Appointments
          </span>
          <Link
            href="/op/register"
            className="px-4 py-1.5 text-slate-700 hover:text-slate-900 bg-transparent hover:bg-slate-200/50 font-medium transition-colors"
          >
            OP Registration
          </Link>
          <Link
            href="/op/visits"
            className="px-4 py-1.5 text-slate-700 hover:text-slate-900 bg-transparent hover:bg-slate-200/50 font-medium transition-colors"
          >
            OP Visits &amp; Queue
          </Link>
        </div>

        <Link
          href="/dashboard"
          className="flex items-center gap-1 px-2.5 py-1 text-slate-600 hover:text-slate-900 hover:bg-slate-200 rounded font-semibold text-xs transition -mt-0.5"
        >
          <ArrowLeft size={13} />
          <span>Dashboard</span>
        </Link>
      </div>

      <main className="flex-1 w-full max-w-[1600px] mx-auto px-4 py-3 space-y-3">
        {/* Title + Top Action Bar (Matches Screenshot 1) */}
        <div className="bg-white border border-slate-200 rounded-lg p-3 shadow-2xs space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-slate-200">
            <h1 className="text-sm font-bold text-teal-700 flex items-center gap-2">
              <CalendarIcon size={16} />
              <span>Appointment Calendar</span>
            </h1>
            <div className="relative w-64">
              <Search size={13} className="absolute left-2.5 top-2 text-slate-400" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="ID, Name or Mobile..."
                className="w-full pl-8 pr-3 py-1.5 border border-slate-300 rounded text-xs focus:outline-none focus:border-teal-600"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Doctor Filter */}
            <select
              value={selectedDoctorId}
              onChange={(e) => setSelectedDoctorId(e.target.value)}
              className="px-2.5 py-1.5 bg-white border border-slate-300 rounded text-xs font-semibold text-slate-800 focus:outline-none focus:border-teal-600 min-w-[200px]"
            >
              <option value="ALL">All Doctors ({doctors.length})</option>
              {doctors.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.name} ({d.specialization})
                </option>
              ))}
            </select>

            <button
              type="button"
              onClick={() => openNewAppointmentModal()}
              className="px-3.5 py-1.5 bg-[#6b1d45] hover:bg-[#561536] text-white text-xs font-bold rounded flex items-center gap-1.5 cursor-pointer shadow-2xs"
            >
              <Plus size={14} />
              <span>New Appointment</span>
            </button>

            <Link
              href="/op/register"
              className="px-3.5 py-1.5 bg-[#ea580c] hover:bg-[#c2410c] text-white text-xs font-bold rounded flex items-center gap-1.5 shadow-2xs"
            >
              <UserPlus size={14} />
              <span>Direct Checkin</span>
            </Link>

            <button
              type="button"
              onClick={() => {
                const docId = selectedDoctorId !== 'ALL' ? selectedDoctorId : (doctors[0]?.id || '');
                setManageCalDoctorId(docId);
                setShowManageCalendarModal(true);
              }}
              className="px-3.5 py-1.5 bg-[#7c1d54] hover:bg-[#611541] text-white text-xs font-bold rounded flex items-center gap-1.5 shadow-2xs cursor-pointer"
            >
              <Settings size={14} />
              <span>Manage Calendar</span>
            </button>

            <button
              type="button"
              onClick={() => setStatusFilter(statusFilter === 'scheduled' ? 'ALL' : 'scheduled')}
              className={`px-3 py-1.5 text-xs font-bold rounded cursor-pointer transition border ${
                statusFilter === 'scheduled'
                  ? 'bg-emerald-700 text-white border-emerald-800 ring-2 ring-emerald-300'
                  : 'bg-[#4ade80] hover:bg-[#22c55e] text-slate-900 border-emerald-500'
              }`}
            >
              Waiting List ({counts.waiting})
            </button>

            <button
              type="button"
              onClick={() => setStatusFilter(statusFilter === 'checked_in' ? 'ALL' : 'checked_in')}
              className={`px-3 py-1.5 text-xs font-bold rounded cursor-pointer transition border ${
                statusFilter === 'checked_in'
                  ? 'bg-[#581c4f] text-white border-[#3b1035] ring-2 ring-purple-300'
                  : 'bg-[#7c1d54] hover:bg-[#611541] text-white border-[#7c1d54]'
              }`}
            >
              Checked List ({counts.checked})
            </button>

            <button
              type="button"
              onClick={() => setStatusFilter(statusFilter === 'no_show' ? 'ALL' : 'no_show')}
              className={`px-3 py-1.5 text-xs font-bold rounded cursor-pointer transition border ${
                statusFilter === 'no_show'
                  ? 'bg-emerald-800 text-white border-emerald-900 ring-2 ring-emerald-300'
                  : 'bg-[#22c55e] hover:bg-[#16a34a] text-white border-emerald-600'
              }`}
            >
              NoShow List ({counts.noshow})
            </button>

            <button
              type="button"
              onClick={fetchAppointments}
              className="ml-auto p-1.5 border border-slate-300 rounded hover:bg-slate-100 text-slate-700 cursor-pointer"
              title="Refresh Calendar"
            >
              <RefreshCw size={14} className={loading ? 'animate-spin' : ''} />
            </button>
          </div>

          {/* Calendar Date & View Switcher */}
          <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100">
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setCurrentDate(new Date())}
                className="px-2.5 py-1 bg-slate-100 hover:bg-slate-200 border border-slate-300 rounded text-xs font-semibold cursor-pointer"
              >
                Today
              </button>
              <button
                type="button"
                onClick={() => navigateDate(-1)}
                className="p-1 bg-white hover:bg-slate-100 border border-slate-300 rounded cursor-pointer"
              >
                <ChevronLeft size={15} />
              </button>
              <button
                type="button"
                onClick={() => navigateDate(1)}
                className="p-1 bg-white hover:bg-slate-100 border border-slate-300 rounded cursor-pointer"
              >
                <ChevronRight size={15} />
              </button>
            </div>

            <h2 className="text-base font-bold text-slate-900">
              {viewMode === 'day'
                ? format(currentDate, 'MMMM d, yyyy')
                : viewMode === 'week'
                  ? `${format(startOfWeek(currentDate, { weekStartsOn: 1 }), 'MMM d')} – ${format(endOfWeek(currentDate, { weekStartsOn: 1 }), 'MMM d, yyyy')}`
                  : format(currentDate, 'MMMM yyyy')}
            </h2>

            <div className="flex items-center border border-slate-300 rounded overflow-hidden text-xs">
              {(['list', 'month', 'week', 'day'] as CalendarView[]).map((v) => (
                <button
                  key={v}
                  type="button"
                  onClick={() => setViewMode(v)}
                  className={`px-3 py-1 capitalize font-semibold cursor-pointer transition ${
                    viewMode === v ? 'bg-teal-700 text-white' : 'bg-white text-slate-700 hover:bg-slate-100'
                  }`}
                >
                  {v}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* ── Calendar Body ── */}
        <div className="bg-white border border-slate-300 rounded-lg shadow-2xs overflow-hidden">
          {viewMode === 'day' && (
            <div>
              <div className="bg-[#527977] text-white text-center py-2 text-xs font-bold uppercase tracking-wider">
                {format(currentDate, 'EEEE')}
              </div>
              <div className="divide-y divide-slate-200">
                {TIME_SLOTS.map((slot) => {
                  const dateStr = format(currentDate, 'yyyy-MM-dd');
                  const slotAppts = visibleAppointments.filter(
                    (a) => a.appointmentDate === dateStr && a.appointmentTime === slot
                  );
                  const isSlotUnavailable = Boolean(
                    selectedDayAvailability &&
                    (!selectedDayAvailability.isAvailable ||
                      slot < selectedDayAvailability.startTime ||
                      slot >= selectedDayAvailability.endTime)
                  );
                  return (
                    <div key={slot} className="flex min-h-[42px] group">
                      <div className="w-20 shrink-0 px-3 py-2 text-xs font-mono text-slate-600 bg-slate-50 border-r border-slate-200 flex items-center justify-center">
                        {slot}
                      </div>
                      <div
                        onClick={() => {
                          if (slotAppts.length === 0) {
                            if (isSlotUnavailable) {
                              toast.error(
                                !selectedDayAvailability?.isAvailable
                                  ? `Selected doctor is not available on ${selectedDayName}`
                                  : `Doctor is only available from ${selectedDayAvailability.startTime} to ${selectedDayAvailability.endTime}`
                              );
                              return;
                            }
                            openNewAppointmentModal(dateStr, slot);
                          }
                        }}
                        className={`flex-1 p-1 flex flex-col gap-1 transition-colors ${
                          isSlotUnavailable && slotAppts.length === 0
                            ? 'bg-slate-100/80 text-slate-400 cursor-not-allowed'
                            : 'bg-[#fefce8]/70 hover:bg-[#fef9c3]/80 cursor-pointer'
                        }`}
                      >
                        {isSlotUnavailable && slotAppts.length === 0 && (
                          <span className="text-[10px] text-slate-400 italic px-2 py-1">
                            Off Duty / Outside Working Hours
                          </span>
                        )}
                        {slotAppts.map((appt) => {
                          const endTimeStr = addMinutesToTime(appt.appointmentTime, appt.durationMinutes || 30);
                          const isChecked = appt.status === 'checked_in';
                          const isNoShow = appt.status === 'no_show';
                          return (
                            <div
                              key={appt.id}
                              onClick={(e) => {
                                e.stopPropagation();
                                setSelectedAppt(appt);
                                setActionSubMode('MENU');
                                setSubNotes(appt.notes || '');
                                setSubReschedDate(appt.appointmentDate);
                                setSubReschedTime(appt.appointmentTime);
                                setSubReschedDoctorId(appt.doctorId);
                                setSubCancelReason('');
                              }}
                              className={`w-full px-3 py-1.5 rounded text-xs font-semibold flex flex-wrap items-center justify-between gap-2 shadow-2xs cursor-pointer transition ${
                                isChecked
                                  ? 'bg-emerald-800 text-white'
                                  : isNoShow
                                    ? 'bg-slate-600 text-white'
                                    : 'bg-[#1e0a45] hover:bg-[#2e1065] text-white'
                              }`}
                            >
                              <div className="flex flex-wrap items-center gap-3">
                                <span className="font-mono font-bold">
                                  {appt.appointmentTime}–{endTimeStr}
                                </span>
                                <span className="font-bold">
                                  {appt.title ? `${appt.title} ` : ''}{appt.visitorName}
                                </span>
                                <span className="text-white/80">{appt.visitorGender || ''}</span>
                                <span className="text-white/90">{appt.purpose}</span>
                                <span className="px-1.5 py-0.5 bg-white/15 rounded text-[10px]">
                                  {appt.bookingType}
                                </span>
                                {(appt.tag === 'IP_FOLLOW_UP' || appt.source === 'IP Follow-Up' || (appt.referenceDetails || '').startsWith('IP_ADMISSION:')) && (
                                  <span className="px-1.5 py-0.5 bg-teal-400 text-slate-950 rounded text-[10px] font-extrabold uppercase">
                                    IP Follow-Up
                                  </span>
                                )}
                                <span className="text-[11px] text-amber-200">{appt.doctorName}</span>
                              </div>

                              <div className="flex items-center gap-2" onClick={(e) => e.stopPropagation()}>
                                {isChecked ? (
                                  <span className="px-2 py-0.5 bg-emerald-500 text-white rounded text-[10px] font-bold">
                                    ✓ Checked In {appt.tokenNumber ? `(T-${appt.tokenNumber})` : ''}
                                  </span>
                                ) : (
                                  <button
                                    type="button"
                                    onClick={() => handleRegisterFromAppointment(appt)}
                                    className="px-2.5 py-0.5 bg-amber-400 hover:bg-amber-300 text-slate-900 rounded text-[11px] font-extrabold cursor-pointer flex items-center gap-1"
                                  >
                                    <Plus size={12} />
                                    <span>Register</span>
                                  </button>
                                )}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {viewMode === 'week' && (
            <div className="grid grid-cols-7 divide-x divide-slate-200">
              {Array.from({ length: 7 }, (_, idx) => {
                const day = addDays(startOfWeek(currentDate, { weekStartsOn: 1 }), idx);
                const dStr = format(day, 'yyyy-MM-dd');
                const dayAppts = visibleAppointments.filter((a) => a.appointmentDate === dStr);
                return (
                  <div key={dStr} className="min-h-[380px] flex flex-col">
                    <div className={`py-2 px-2 text-center border-b border-slate-200 text-xs font-bold ${isSameDay(day, new Date()) ? 'bg-teal-700 text-white' : 'bg-[#527977] text-white'}`}>
                      <div>{format(day, 'EEE')}</div>
                      <div className="text-[11px] font-normal">{format(day, 'dd MMM')}</div>
                    </div>
                    <div className="flex-1 p-1.5 space-y-1.5 bg-[#fefce8]/50">
                      <button
                        type="button"
                        onClick={() => openNewAppointmentModal(dStr, '09:00')}
                        className="w-full py-1 text-[10px] font-bold text-teal-700 border border-dashed border-teal-300 rounded hover:bg-teal-50 cursor-pointer"
                      >
                        + Book
                      </button>
                      {dayAppts.map((appt) => (
                        <div
                          key={appt.id}
                          onClick={() => {
                            setSelectedAppt(appt);
                            setActionSubMode('MENU');
                          }}
                          className={`p-1.5 rounded text-[11px] cursor-pointer shadow-2xs ${
                            appt.status === 'checked_in' ? 'bg-emerald-800 text-white' : 'bg-[#1e0a45] text-white'
                          }`}
                        >
                          <div className="font-mono font-bold flex items-center justify-between gap-1">
                            <span>{appt.appointmentTime}</span>
                            {(appt.tag === 'IP_FOLLOW_UP' || appt.source === 'IP Follow-Up' || (appt.referenceDetails || '').startsWith('IP_ADMISSION:')) && (
                              <span className="px-1 py-0.2 bg-teal-400 text-slate-950 rounded text-[9px] font-extrabold uppercase">IP</span>
                            )}
                          </div>
                          <div className="font-bold truncate">{appt.visitorName}</div>
                          <div className="text-[10px] text-amber-200 truncate">{appt.doctorName}</div>
                        </div>
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {viewMode === 'month' && (
            <div className="grid grid-cols-7 divide-x divide-y divide-slate-200">
              {['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((d) => (
                <div key={d} className="py-2 bg-[#527977] text-white text-center text-xs font-bold uppercase">
                  {d}
                </div>
              ))}
              {(() => {
                const mStart = startOfMonth(currentDate);
                const mEnd = endOfMonth(currentDate);
                const gridStart = startOfWeek(mStart, { weekStartsOn: 1 });
                const cells: Date[] = [];
                let cur = gridStart;
                while (cur <= mEnd || cells.length % 7 !== 0) {
                  cells.push(cur);
                  cur = addDays(cur, 1);
                }
                return cells.map((day) => {
                  const dStr = format(day, 'yyyy-MM-dd');
                  const dayAppts = visibleAppointments.filter((a) => a.appointmentDate === dStr);
                  return (
                    <div
                      key={dStr}
                      onClick={() => {
                        setCurrentDate(day);
                        setViewMode('day');
                      }}
                      className="min-h-[92px] p-1.5 hover:bg-teal-50/40 cursor-pointer transition"
                    >
                      <div className={`text-xs font-bold mb-1 ${isSameDay(day, new Date()) ? 'text-teal-700 underline' : 'text-slate-700'}`}>
                        {format(day, 'd')}
                      </div>
                      <div className="space-y-0.5">
                        {dayAppts.slice(0, 3).map((a) => (
                          <div key={a.id} className="text-[10px] px-1 py-0.5 rounded bg-[#1e0a45] text-white truncate">
                            {a.appointmentTime} {a.visitorName}
                          </div>
                        ))}
                        {dayAppts.length > 3 && (
                          <div className="text-[10px] font-bold text-teal-700">+{dayAppts.length - 3} more</div>
                        )}
                      </div>
                    </div>
                  );
                });
              })()}
            </div>
          )}

          {viewMode === 'list' && (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead className="bg-slate-100 text-[11px] uppercase font-bold text-slate-700 border-b border-slate-200">
                  <tr>
                    <th className="py-2.5 px-3">Date &amp; Time</th>
                    <th className="py-2.5 px-3">Patient / Visitor</th>
                    <th className="py-2.5 px-3">Mobile</th>
                    <th className="py-2.5 px-3">Doctor</th>
                    <th className="py-2.5 px-3">Purpose / Type</th>
                    <th className="py-2.5 px-3">Status</th>
                    <th className="py-2.5 px-3 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {visibleAppointments.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="py-8 text-center text-slate-400 italic">No appointments found for this filter.</td>
                    </tr>
                  ) : (
                    visibleAppointments.map((appt) => (
                      <tr key={appt.id} className="hover:bg-slate-50">
                        <td className="py-2 px-3 font-mono font-semibold">
                          {appt.appointmentDate} · {appt.appointmentTime}
                        </td>
                        <td className="py-2 px-3 font-bold text-slate-900">
                          {appt.visitorName} {appt.uhid ? <span className="text-[10px] font-mono text-teal-700">({appt.uhid})</span> : null}
                          {(appt.tag === 'IP_FOLLOW_UP' || appt.source === 'IP Follow-Up' || (appt.referenceDetails || '').startsWith('IP_ADMISSION:')) && (
                            <span className="ml-1.5 px-1.5 py-0.5 bg-teal-100 text-teal-800 border border-teal-300 rounded text-[10px] font-bold uppercase">
                              IP Follow-Up
                            </span>
                          )}
                        </td>
                        <td className="py-2 px-3 font-mono">{appt.visitorMobile}</td>
                        <td className="py-2 px-3">{appt.doctorName}</td>
                        <td className="py-2 px-3">{appt.purpose} ({appt.bookingType})</td>
                        <td className="py-2 px-3">
                          <span className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase ${
                            appt.status === 'checked_in' ? 'bg-emerald-100 text-emerald-800' :
                            appt.status === 'no_show' ? 'bg-amber-100 text-amber-800' :
                            appt.status === 'cancelled' ? 'bg-rose-100 text-rose-800' :
                            'bg-indigo-100 text-indigo-800'
                          }`}>
                            {appt.status.replace('_', ' ')}
                          </span>
                        </td>
                        <td className="py-2 px-3 text-right space-x-1.5">
                          {appt.status === 'scheduled' && (
                            <button
                              type="button"
                              onClick={() => handleRegisterFromAppointment(appt)}
                              className="px-2.5 py-1 bg-teal-700 hover:bg-teal-800 text-white rounded text-[11px] font-bold cursor-pointer"
                            >
                              + Register
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => {
                              setSelectedAppt(appt);
                              setActionSubMode('MENU');
                              setSubNotes(appt.notes || '');
                              setSubReschedDate(appt.appointmentDate);
                              setSubReschedTime(appt.appointmentTime);
                              setSubReschedDoctorId(appt.doctorId);
                            }}
                            className="px-2.5 py-1 bg-slate-100 hover:bg-slate-200 text-slate-800 rounded text-[11px] font-semibold cursor-pointer"
                          >
                            Actions
                          </button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </main>

      {/* ── Modal 1: New / Edit Appointment (Matches Screenshot 2) ── */}
      {showBookModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white w-full max-w-4xl rounded-lg shadow-2xl border border-slate-300 overflow-hidden my-auto">
            <div className="px-5 py-3 bg-slate-50 border-b border-slate-200 flex items-center justify-between">
              <h3 className="text-base font-black text-slate-900">
                {editingApptId ? 'Edit Appointment' : `Appointment on ${formDate.split('-').reverse().join('/')} ${formTime}`}
              </h3>
              <button
                type="button"
                onClick={() => setShowBookModal(false)}
                className="p-1 text-slate-500 hover:text-slate-900 rounded cursor-pointer"
              >
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleSaveBooking} className="p-5 space-y-4 text-xs">
              {/* Top Row: Doctor + Date/Time + Booking Type */}
              <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 items-end">
                <div className="sm:col-span-2">
                  <label className="block text-[11px] font-bold text-slate-700 mb-1">
                    Doctor <span className="text-emerald-700 font-semibold">({availableDoctorsForFormDate.length} doctors available)</span>
                  </label>
                  <select
                    value={formDoctorId}
                    onChange={(e) => setFormDoctorId(e.target.value)}
                    className="w-full px-2.5 py-1.5 border border-slate-300 rounded font-semibold bg-white"
                  >
                    {doctors.map((d) => (
                      <option key={d.id} value={d.id}>
                        {d.name} ({d.specialization})
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-1">Date</label>
                  <input
                    type="date"
                    value={formDate}
                    onChange={(e) => setFormDate(e.target.value)}
                    className="w-full px-2.5 py-1.5 border border-slate-300 rounded font-mono"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-1">
                    Time
                    {formDoctorAvailability && formDoctorAvailability.isAvailable && (
                      <span className="text-[10px] text-teal-700 font-semibold ml-1">
                        ({formDoctorAvailability.startTime}–{formDoctorAvailability.endTime})
                      </span>
                    )}
                  </label>
                  <select
                    value={formTime}
                    onChange={(e) => setFormTime(e.target.value)}
                    className="w-full px-2.5 py-1.5 border border-slate-300 rounded font-mono bg-white"
                  >
                    {availableTimeSlotsForForm.length === 0 ? (
                      <option value="">Off Duty (No Slots)</option>
                    ) : (
                      availableTimeSlotsForForm.map((t) => (
                        <option key={t} value={t}>{t}</option>
                      ))
                    )}
                  </select>
                </div>
              </div>

              {!formAnySlot && formDoctorAvailability && (!formDoctorAvailability.isAvailable || !availableTimeSlotsForForm.includes(formTime)) && (
                <div className="px-3 py-2 bg-rose-50 border border-rose-200 rounded text-xs text-rose-800 font-semibold flex items-center gap-2">
                  <AlertCircle size={14} className="shrink-0" />
                  <span>
                    {!formDoctorAvailability.isAvailable
                      ? 'Selected doctor is off-duty on this day. Choose another doctor/day or enable "Any Slot Booking".'
                      : `Time ${formTime} is outside this doctor's working hours (${formDoctorAvailability.startTime} – ${formDoctorAvailability.endTime}). Please pick an available slot.`}
                  </span>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 items-center">
                <div className="flex items-center gap-2">
                  <input
                    id="recurring-chk"
                    type="checkbox"
                    checked={formIsRecurring}
                    onChange={(e) => setFormIsRecurring(e.target.checked)}
                    className="accent-teal-700"
                  />
                  <label htmlFor="recurring-chk" className="font-bold text-slate-700 cursor-pointer">
                    Recurring Appointment
                  </label>
                  {formIsRecurring && (
                    <input
                      type="number"
                      min={2}
                      max={12}
                      value={formRecurringWeeks}
                      onChange={(e) => setFormRecurringWeeks(Number(e.target.value) || 2)}
                      className="w-14 px-1.5 py-0.5 border border-slate-300 rounded text-center font-mono"
                      title="Weeks"
                    />
                  )}
                </div>
                <div className="flex items-center gap-2">
                  <input
                    id="anyslot-chk"
                    type="checkbox"
                    checked={formAnySlot}
                    onChange={(e) => setFormAnySlot(e.target.checked)}
                    className="accent-teal-700"
                  />
                  <label htmlFor="anyslot-chk" className="font-bold text-slate-700 cursor-pointer">
                    Any Slot Booking
                  </label>
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-[11px] font-bold text-slate-700 mb-1">Booking Type</label>
                  <select
                    value={formBookingType}
                    onChange={(e) => setFormBookingType(e.target.value)}
                    className="w-full px-2.5 py-1.5 border border-slate-300 rounded font-semibold bg-white"
                  >
                    <option value="Call">Call</option>
                    <option value="Walk-in">Walk-in</option>
                    <option value="Online">Online</option>
                    <option value="WhatsApp">WhatsApp</option>
                    <option value="Follow-up">Follow-up</option>
                  </select>
                </div>
              </div>

              {/* Search Existing Patient + Visitor Name */}
              <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                <div className="relative">
                  <label className="block text-[11px] font-bold text-slate-700 mb-1">Search Existing Patient</label>
                  <input
                    type="text"
                    value={patientSearchInput}
                    onChange={(e) => setPatientSearchInput(e.target.value)}
                    placeholder="Name or ID or Mobile"
                    className="w-full px-2.5 py-1.5 border border-teal-400 rounded focus:outline-none focus:border-teal-600"
                  />
                  <span className="text-[10px] text-slate-400 block mt-0.5">Type ID, Name or Mobile for old patient</span>
                  {patientResults.length > 0 && (
                    <div className="absolute z-30 left-0 right-0 mt-1 bg-white border border-slate-300 rounded shadow-lg max-h-48 overflow-y-auto divide-y divide-slate-100">
                      {patientResults.map((p) => (
                        <button
                          key={p.id}
                          type="button"
                          onClick={() => {
                            setFormPatientId(p.id);
                            setFormVisitorName(`${p.firstName} ${p.lastName || ''}`.trim());
                            setFormMobile(p.phone || '');
                            setFormEmail(p.email || '');
                            setFormAge(p.age ? String(p.age) : '');
                            setFormGender(p.gender || 'Male');
                            setPatientSearchInput(`${p.firstName} (${p.patientId})`);
                            setPatientResults([]);
                          }}
                          className="w-full text-left px-2.5 py-1.5 hover:bg-teal-50 cursor-pointer"
                        >
                          <div className="font-bold text-slate-900">{p.firstName} {p.lastName || ''}</div>
                          <div className="text-[10px] text-slate-500 font-mono">{p.patientId} · {p.phone}</div>
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-1">Title</label>
                  <select
                    value={formTitle}
                    onChange={(e) => setFormTitle(e.target.value)}
                    className="w-full px-2.5 py-1.5 border border-slate-300 rounded bg-white"
                  >
                    <option value="None">None</option>
                    <option value="Mr.">Mr.</option>
                    <option value="Mrs.">Mrs.</option>
                    <option value="Ms.">Ms.</option>
                    <option value="Master">Master</option>
                    <option value="Baby">Baby</option>
                  </select>
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-1">Visitor Name *</label>
                  <input
                    type="text"
                    required
                    value={formVisitorName}
                    onChange={(e) => setFormVisitorName(e.target.value)}
                    placeholder="Name"
                    className="w-full px-2.5 py-1.5 border border-slate-300 rounded font-semibold"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-1">Email</label>
                  <input
                    type="email"
                    value={formEmail}
                    onChange={(e) => setFormEmail(e.target.value)}
                    placeholder="Email"
                    className="w-full px-2.5 py-1.5 border border-slate-300 rounded"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-1">Visitor Mobile *</label>
                  <input
                    type="text"
                    required
                    value={formMobile}
                    onChange={(e) => setFormMobile(e.target.value)}
                    placeholder="Mobile Number"
                    className="w-full px-2.5 py-1.5 border border-slate-300 rounded font-mono"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-1">Alternate Phone</label>
                  <input
                    type="text"
                    value={formAltPhone}
                    onChange={(e) => setFormAltPhone(e.target.value)}
                    placeholder="Alternate Phone"
                    className="w-full px-2.5 py-1.5 border border-slate-300 rounded font-mono"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-1">Age</label>
                  <input
                    type="text"
                    value={formAge}
                    onChange={(e) => setFormAge(e.target.value)}
                    placeholder="e.g. 32"
                    className="w-full px-2.5 py-1.5 border border-slate-300 rounded"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-1">Gender</label>
                  <select
                    value={formGender}
                    onChange={(e) => setFormGender(e.target.value)}
                    className="w-full px-2.5 py-1.5 border border-slate-300 rounded bg-white"
                  >
                    <option value="Male">Male</option>
                    <option value="Female">Female</option>
                    <option value="Other">Other</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-1">Purpose of visit</label>
                  <input
                    type="text"
                    value={formPurpose}
                    onChange={(e) => setFormPurpose(e.target.value)}
                    placeholder="Consultation"
                    className="w-full px-2.5 py-1.5 border border-slate-300 rounded"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-1">How do you know us?</label>
                  <select
                    value={formSource}
                    onChange={(e) => setFormSource(e.target.value)}
                    className="w-full px-2.5 py-1.5 border border-slate-300 rounded bg-white"
                  >
                    <option value="">Select a source</option>
                    <option value="Walk-in">Walk-in</option>
                    <option value="Doctor Referral">Doctor Referral</option>
                    <option value="Google / Online">Google / Online</option>
                    <option value="Friend / Family">Friend / Family</option>
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-1">Notes</label>
                  <textarea
                    rows={2}
                    value={formNotes}
                    onChange={(e) => setFormNotes(e.target.value)}
                    placeholder="Additional Notes"
                    className="w-full px-2.5 py-1.5 border border-slate-300 rounded"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-1">Reference Details</label>
                  <input
                    type="text"
                    value={formReference}
                    onChange={(e) => setFormReference(e.target.value)}
                    placeholder="Detail"
                    className="w-full px-2.5 py-1.5 border border-slate-300 rounded"
                  />
                </div>
              </div>

              <div className="pt-3 border-t border-slate-200 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowBookModal(false)}
                  className="px-4 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold rounded cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingBook}
                  className="px-5 py-1.5 bg-teal-700 hover:bg-teal-800 text-white font-bold rounded cursor-pointer disabled:opacity-50"
                >
                  {savingBook ? 'Saving...' : (editingApptId ? 'Update Appointment' : 'Save Appointment')}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ── Modal 2: Appointment Actions (Matches Screenshot 4) ── */}
      {selectedAppt && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 flex items-center justify-center p-4">
          <div className="bg-white w-full max-w-lg rounded-lg shadow-2xl border border-slate-300 overflow-hidden">
            <div className="px-4 py-2.5 bg-[#ea580c] text-white flex items-center justify-between">
              <h3 className="text-sm font-bold">Appointment Actions...</h3>
              <button
                type="button"
                onClick={() => setSelectedAppt(null)}
                className="text-white/80 hover:text-white cursor-pointer"
              >
                <X size={16} />
              </button>
            </div>

            <div className="p-4 space-y-4 text-xs">
              {/* Green Summary Card */}
              <div className="bg-emerald-50 border border-emerald-200 rounded p-3 text-emerald-950 space-y-1">
                <div className="font-bold flex items-center justify-between gap-2">
                  <span>Doctor Name: {selectedAppt.doctorName}</span>
                  {(selectedAppt.tag === 'IP_FOLLOW_UP' || selectedAppt.source === 'IP Follow-Up' || (selectedAppt.referenceDetails || '').startsWith('IP_ADMISSION:')) && (
                    <span className="px-2 py-0.5 bg-teal-700 text-white rounded text-[10px] font-bold uppercase">
                      IP Follow-Up
                    </span>
                  )}
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div><strong>Name:</strong> {selectedAppt.title ? `${selectedAppt.title} ` : ''}{selectedAppt.visitorName}</div>
                  <div><strong>Date:</strong> {selectedAppt.appointmentDate.split('-').reverse().join('/')} {selectedAppt.appointmentTime}</div>
                  <div><strong>Mobile:</strong> {selectedAppt.visitorMobile}</div>
                  <div><strong>Age:</strong> {selectedAppt.visitorAge || '—'}</div>
                </div>
                <div><strong>Notes:</strong> {selectedAppt.notes || '—'}</div>
              </div>

              {actionSubMode === 'MENU' && (
                <div className="grid grid-cols-3 gap-2.5">
                  <button
                    type="button"
                    onClick={() => setActionSubMode('CANCEL')}
                    className="py-2 bg-rose-600 hover:bg-rose-700 text-white font-bold rounded cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setSubNotes(selectedAppt.notes || '');
                      setActionSubMode('NOTES');
                    }}
                    className="py-2 bg-emerald-500 hover:bg-emerald-600 text-white font-bold rounded cursor-pointer"
                  >
                    Edit notes
                  </button>
                  <button
                    type="button"
                    onClick={() => openEditAppointmentModal(selectedAppt)}
                    className="py-2 bg-amber-400 hover:bg-amber-500 text-slate-900 font-bold rounded cursor-pointer"
                  >
                    Edit
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setSubReschedDate(selectedAppt.appointmentDate);
                      setSubReschedTime(selectedAppt.appointmentTime);
                      setSubReschedDoctorId(selectedAppt.doctorId);
                      setActionSubMode('RESCHEDULE');
                    }}
                    className="py-2 bg-amber-400 hover:bg-amber-500 text-slate-900 font-bold rounded cursor-pointer"
                  >
                    Reschedule
                  </button>
                  <button
                    type="button"
                    disabled={selectedAppt.status === 'checked_in'}
                    onClick={() => handleRegisterFromAppointment(selectedAppt)}
                    className="py-2 bg-[#7c1d54] hover:bg-[#611541] text-white font-bold rounded cursor-pointer disabled:opacity-40"
                  >
                    {selectedAppt.status === 'checked_in' ? 'Registered ✓' : 'Register'}
                  </button>
                  <button
                    type="button"
                    disabled={processingAction}
                    onClick={() => handleQuickAction('no_show')}
                    className="py-2 bg-emerald-500 hover:bg-emerald-600 text-white font-bold rounded cursor-pointer disabled:opacity-40"
                  >
                    NoShow
                  </button>
                </div>
              )}

              {actionSubMode === 'NOTES' && (
                <div className="space-y-2">
                  <label className="block font-bold text-slate-700">Update Notes</label>
                  <textarea
                    rows={3}
                    value={subNotes}
                    onChange={(e) => setSubNotes(e.target.value)}
                    className="w-full px-2.5 py-1.5 border border-slate-300 rounded"
                  />
                  <div className="flex justify-end gap-2">
                    <button type="button" onClick={() => setActionSubMode('MENU')} className="px-3 py-1 bg-slate-100 rounded cursor-pointer">Back</button>
                    <button type="button" disabled={processingAction} onClick={() => handleQuickAction('edit_notes')} className="px-4 py-1 bg-emerald-600 text-white font-bold rounded cursor-pointer">Save Notes</button>
                  </div>
                </div>
              )}

              {actionSubMode === 'RESCHEDULE' && (
                <div className="space-y-2">
                  <div className="grid grid-cols-3 gap-2">
                    <div>
                      <label className="block font-bold text-slate-700 mb-1">Doctor</label>
                      <select value={subReschedDoctorId} onChange={(e) => setSubReschedDoctorId(e.target.value)} className="w-full px-2 py-1.5 border border-slate-300 rounded">
                        {doctors.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
                      </select>
                    </div>
                    <div>
                      <label className="block font-bold text-slate-700 mb-1">New Date</label>
                      <input type="date" value={subReschedDate} onChange={(e) => setSubReschedDate(e.target.value)} className="w-full px-2 py-1.5 border border-slate-300 rounded" />
                    </div>
                    <div>
                      <label className="block font-bold text-slate-700 mb-1">New Time</label>
                      <select value={subReschedTime} onChange={(e) => setSubReschedTime(e.target.value)} className="w-full px-2 py-1.5 border border-slate-300 rounded">
                        {TIME_SLOTS.map((t) => <option key={t} value={t}>{t}</option>)}
                      </select>
                    </div>
                  </div>
                  <div className="flex justify-end gap-2">
                    <button type="button" onClick={() => setActionSubMode('MENU')} className="px-3 py-1 bg-slate-100 rounded cursor-pointer">Back</button>
                    <button type="button" disabled={processingAction} onClick={() => handleQuickAction('reschedule')} className="px-4 py-1 bg-amber-500 text-white font-bold rounded cursor-pointer">Confirm Reschedule</button>
                  </div>
                </div>
              )}

              {actionSubMode === 'CANCEL' && (
                <div className="space-y-2">
                  <label className="block font-bold text-slate-700">Cancellation Reason (Optional)</label>
                  <input
                    type="text"
                    value={subCancelReason}
                    onChange={(e) => setSubCancelReason(e.target.value)}
                    placeholder="e.g. Patient requested cancellation"
                    className="w-full px-2.5 py-1.5 border border-slate-300 rounded"
                  />
                  <div className="flex justify-end gap-2">
                    <button type="button" onClick={() => setActionSubMode('MENU')} className="px-3 py-1 bg-slate-100 rounded cursor-pointer">Back</button>
                    <button type="button" disabled={processingAction} onClick={() => handleQuickAction('cancel')} className="px-4 py-1 bg-rose-600 text-white font-bold rounded cursor-pointer">Confirm Cancel</button>
                  </div>
                </div>
              )}

              <div className="pt-2 border-t border-slate-200 flex justify-end">
                <button
                  type="button"
                  onClick={() => setSelectedAppt(null)}
                  className="px-4 py-1.5 bg-slate-500 hover:bg-slate-600 text-white font-semibold rounded cursor-pointer"
                >
                  Close
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ── Modal 3: Manage Doctor Calendar / Availability ── */}
      {showManageCalendarModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white w-full max-w-3xl rounded-lg shadow-2xl border border-slate-300 overflow-hidden my-auto">
            <div className="px-5 py-3 bg-[#7c1d54] text-white flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Settings size={16} />
                <h3 className="text-sm font-bold">Manage Doctor Calendar &amp; Slot Availability</h3>
              </div>
              <button
                type="button"
                onClick={() => setShowManageCalendarModal(false)}
                className="text-white/80 hover:text-white cursor-pointer"
              >
                <X size={16} />
              </button>
            </div>

            <div className="p-5 space-y-4">
              <div className="flex flex-wrap items-center gap-3 pb-3 border-b border-slate-200 text-xs">
                <label className="font-bold text-slate-700">Select Doctor:</label>
                <select
                  value={manageCalDoctorId}
                  onChange={(e) => setManageCalDoctorId(e.target.value)}
                  className="px-3 py-1.5 border border-slate-300 rounded font-semibold bg-white min-w-[260px]"
                >
                  {doctors.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.name} ({d.specialization})
                    </option>
                  ))}
                </select>
              </div>

              {manageCalDoctorId && (() => {
                const doc = doctors.find((d) => d.id === manageCalDoctorId);
                return (
                  <DoctorAvailabilityForm
                    key={manageCalDoctorId}
                    doctorId={manageCalDoctorId}
                    initialAvailability={(doc?.availability || []) as any}
                    onSave={() => {
                      fetchAppointments();
                      setShowManageCalendarModal(false);
                    }}
                  />
                );
              })()}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
