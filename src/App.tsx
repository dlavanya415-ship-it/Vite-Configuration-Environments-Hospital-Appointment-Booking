import { useEffect, useMemo, useState } from 'react';
import meridianMarkUrl from '@/assets/meridian-mark.svg';
import { AppointmentLedger } from '@/components/AppointmentLedger';
import { BookingForm } from '@/components/BookingForm';
import { PhysicianDirectory } from '@/components/PhysicianDirectory';
import { getAppConfig } from '@/config/env';
import {
  HOSPITAL_DEPARTMENTS,
  HOSPITAL_PHYSICIANS,
  type DepartmentId,
} from '@/data/hospitalCatalog';
import { HOSPITAL_HERO_IMAGE } from '@/data/physicianMedia';
import {
  getNextSchedulableDates,
  registerAppointment,
  type AppointmentRecord,
  type BookingInput,
} from '@/lib/bookingEngine';
import { BookingDomainError, isBookingDomainError } from '@/lib/errors';

const STORAGE_KEY = 'meridian_general_appointments_v1';

function buildInitialAppointments(defaultDate: string): AppointmentRecord[] {
  return [
    {
      id: 'APT-001-4812',
      patientId: 'PAT-10482',
      patientName: 'Claire Bennett',
      patientEmail: 'claire.bennett@example.org',
      doctorId: 'DOC-CARD01',
      doctorName: 'Dr. Sarah Chen',
      departmentName: 'Cardiology',
      room: 'Suite 408-B',
      appointmentDate: defaultDate,
      appointmentSlot: '09:30',
      visitType: 'in-person',
      reason: 'Routine lipid panel and resting blood pressure review.',
      status: 'confirmed',
      createdAt: new Date().toISOString(),
      timings: { validationMs: 0.142, registrationMs: 0.068, totalMs: 0.21 },
    },
    {
      id: 'APT-002-7391',
      patientId: 'PAT-22819',
      patientName: 'David Okafor',
      patientEmail: 'david.okafor@example.org',
      doctorId: 'DOC-NEUR02',
      doctorName: 'Dr. Alexander Finch',
      departmentName: 'Neurology',
      room: 'Suite 312-A',
      appointmentDate: defaultDate,
      appointmentSlot: '11:00',
      visitType: 'telehealth',
      reason: 'Follow-up consultation for migraine frequency tracking.',
      status: 'confirmed',
      createdAt: new Date().toISOString(),
      timings: { validationMs: 0.118, registrationMs: 0.054, totalMs: 0.172 },
    },
  ];
}

function loadStoredAppointments(fallbackDate: string): AppointmentRecord[] {
  if (typeof window === 'undefined') {
    return buildInitialAppointments(fallbackDate);
  }
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      return buildInitialAppointments(fallbackDate);
    }
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed) || parsed.length === 0) {
      return buildInitialAppointments(fallbackDate);
    }
    return parsed as AppointmentRecord[];
  } catch {
    return buildInitialAppointments(fallbackDate);
  }
}

export default function App() {
  const config = useMemo(() => getAppConfig(), []);
  const schedulableDates = useMemo(() => {
    const tomorrow = new Date();
    tomorrow.setDate(tomorrow.getDate() + 1);
    return getNextSchedulableDates(6, tomorrow);
  }, []);

  const defaultDate = schedulableDates[0] ?? '2026-12-17';

  const [appointments, setAppointments] = useState<AppointmentRecord[]>(() =>
    loadStoredAppointments(defaultDate),
  );
  const [selectedDepartment, setSelectedDepartment] = useState<DepartmentId | 'ALL'>('ALL');
  const [heroImageError, setHeroImageError] = useState(false);

  const [formState, setFormState] = useState<BookingInput>({
    patientId: 'PAT-40921',
    patientName: '',
    patientEmail: '',
    doctorId: HOSPITAL_PHYSICIANS[0].id,
    appointmentDate: defaultDate,
    appointmentSlot: '10:30',
    visitType: 'in-person',
    reason: '',
  });

  const [bookingError, setBookingError] = useState<BookingDomainError | null>(null);
  const [lastConfirmed, setLastConfirmed] = useState<AppointmentRecord | null>(null);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(appointments));
    } catch {
      // Ignore storage quota errors in private browsing contexts
    }
  }, [appointments]);

  const handleFormPatch = (patch: Partial<BookingInput>) => {
    setFormState((prev) => ({ ...prev, ...patch }));
    if (bookingError) {
      setBookingError(null);
    }
  };

  const handlePickSlot = (doctorId: string, slot: string) => {
    setFormState((prev) => ({
      ...prev,
      doctorId,
      appointmentSlot: slot,
    }));
    setBookingError(null);
    document.getElementById('book-visit')?.scrollIntoView({ behavior: 'smooth' });
  };

  const handleBookingSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setBookingError(null);

    try {
      const record = registerAppointment(formState, appointments, {
        minReasonLength: config.minReasonLength,
        maxReasonLength: config.maxReasonLength,
      });

      setAppointments((prev) => [record, ...prev]);
      setLastConfirmed(record);
      setFormState((prev) => ({
        ...prev,
        reason: '',
      }));
    } catch (err) {
      if (isBookingDomainError(err)) {
        setBookingError(err);
      } else {
        setBookingError(
          new BookingDomainError(
            'INVALID_APPOINTMENT_TIME' as never,
            'Unable to register appointment due to an unexpected validation error.',
          ),
        );
      }
    }
  };

  const handleReset = () => {
    setFormState({
      patientId: 'PAT-40921',
      patientName: '',
      patientEmail: '',
      doctorId: HOSPITAL_PHYSICIANS[0].id,
      appointmentDate: defaultDate,
      appointmentSlot: '10:30',
      visitType: 'in-person',
      reason: '',
    });
    setBookingError(null);
    setLastConfirmed(null);
  };

  const handleCancelAppointment = (id: string) => {
    setAppointments((prev) =>
      prev.map((appt) => (appt.id === id ? { ...appt, status: 'cancelled' } : appt)),
    );
  };

  const confirmedCount = appointments.filter((a) => a.status === 'confirmed').length;
  const totalAvailableSlots =
    HOSPITAL_PHYSICIANS.reduce((acc, doc) => acc + doc.slots.length, 0) -
    appointments.filter(
      (a) => a.status === 'confirmed' && a.appointmentDate === formState.appointmentDate,
    ).length;

  return (
    <div className="min-h-screen flex flex-col bg-[#F8FAFC] text-slate-900">
      {/* Top Bar Contract: 3 zones separated by gap-8 */}
      <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-xs border-b border-slate-200">
        <div className="max-w-6xl mx-auto px-6 h-16 flex items-center justify-between gap-8">
          <a
            href="#top"
            className="text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0"
          >
            Meridian General
          </a>

          <nav
            aria-label="Primary clinical navigation"
            className="hidden md:flex items-center gap-7 text-sm font-medium text-slate-600"
          >
            <a
              href="#departments"
              className="hover:text-slate-900 hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
            >
              Departments
            </a>
            <a
              href="#physicians"
              className="hover:text-slate-900 hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
            >
              Physicians
            </a>
            <a
              href="#book-visit"
              className="hover:text-slate-900 hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
            >
              Schedule
            </a>
            <a
              href="#appointments"
              className="hover:text-slate-900 hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
            >
              Appointments
            </a>
          </nav>

          <div className="flex items-center shrink-0">
            <a
              href="#book-visit"
              className="px-4 py-2 rounded-lg bg-teal-700 text-white text-xs font-semibold hover:bg-teal-800 transition-colors whitespace-nowrap shrink-0"
            >
              Book Visit
            </a>
          </div>
        </div>
      </header>

      <main id="top" className="flex-1 max-w-6xl w-full mx-auto px-6">
        {/* Hero Split */}
        <section className="py-12 lg:py-16">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-stretch">
            <div className="lg:col-span-6 flex flex-col justify-center">
              <p className="text-sm font-medium text-teal-700 mb-3">{config.facilityCampus}</p>
              <h1 className="text-4xl sm:text-5xl font-bold tracking-tight text-slate-900 leading-[1.12] [text-wrap:balance]">
                Direct outpatient scheduling across specialist clinics
              </h1>
              <p className="text-base text-slate-600 mt-5 leading-relaxed max-w-xl">
                Reserve verified consultation slots with {config.hospitalName} attending physicians.
                Real-time slot conflict checks and structured intake validation confirm your visit
                in milliseconds.
              </p>

              <div className="flex flex-wrap items-center gap-4 mt-8">
                <a
                  href="#book-visit"
                  className="px-6 py-3 rounded-lg bg-teal-700 text-white text-sm font-semibold hover:bg-teal-800 transition-colors whitespace-nowrap shrink-0"
                >
                  Schedule Consultation
                </a>
                <a
                  href="#physicians"
                  className="px-5 py-3 rounded-lg bg-white text-slate-800 border border-slate-300 text-sm font-medium hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0"
                >
                  Browse Physicians
                </a>
              </div>

              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-500 mt-6">
                <span>Monday–Saturday</span>
                <span aria-hidden="true">·</span>
                <span className="font-mono tabular-nums">08:00–17:30</span>
                <span aria-hidden="true">·</span>
                <span>{config.clinicTimezone}</span>
              </div>
            </div>

            <div className="lg:col-span-6">
              {heroImageError ? (
                <div className="w-full h-72 lg:h-full min-h-[320px] rounded-xl bg-slate-100 border border-slate-200 flex items-center justify-center p-8 text-center">
                  <div>
                    <p className="font-display font-bold text-slate-800">{config.hospitalName}</p>
                    <p className="text-sm text-slate-500 mt-1">{config.facilityCampus}</p>
                  </div>
                </div>
              ) : (
                <img
                  src={HOSPITAL_HERO_IMAGE}
                  alt="Meridian General Hospital sunlit central clinical atrium"
                  referrerPolicy="no-referrer"
                  onError={() => setHeroImageError(true)}
                  className="w-full h-72 lg:h-full min-h-[320px] rounded-xl object-cover border border-slate-200 bg-slate-100"
                />
              )}
            </div>
          </div>

          {/* 4-column Outpatient Overview Strip */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-6 mt-10 pt-8 border-t border-slate-200">
            <div>
              <div className="font-mono text-2xl font-semibold text-slate-900 tabular-nums">
                {HOSPITAL_DEPARTMENTS.length}
              </div>
              <div className="text-xs text-slate-500 mt-1">Specialist outpatient clinics</div>
            </div>
            <div>
              <div className="font-mono text-2xl font-semibold text-slate-900 tabular-nums">
                {Math.max(0, totalAvailableSlots)}
              </div>
              <div className="text-xs text-slate-500 mt-1">
                Open slots on {formState.appointmentDate}
              </div>
            </div>
            <div>
              <div className="font-mono text-2xl font-semibold text-slate-900 tabular-nums">
                {confirmedCount}
              </div>
              <div className="text-xs text-slate-500 mt-1">Confirmed bookings in ledger</div>
            </div>
            <div>
              <div className="font-mono text-2xl font-semibold text-slate-900 tabular-nums">
                30 min
              </div>
              <div className="text-xs text-slate-500 mt-1">Standard clinical consultation</div>
            </div>
          </div>
        </section>

        {/* Clinical Departments */}
        <section id="departments" className="py-12 border-t border-slate-200">
          <div className="mb-8">
            <p className="text-sm font-medium text-teal-700 mb-2">Clinical Units</p>
            <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
              Outpatient departments
            </h2>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {HOSPITAL_DEPARTMENTS.map((dept, idx) => (
              <button
                key={dept.id}
                type="button"
                onClick={() => {
                  setSelectedDepartment(dept.id);
                  document.getElementById('physicians')?.scrollIntoView({ behavior: 'smooth' });
                }}
                className="text-left p-5 rounded-xl bg-white border border-slate-200 hover:border-teal-600 transition-colors cursor-pointer"
              >
                <div className="flex items-center justify-between text-xs text-slate-500 mb-2">
                  <span className="font-mono tabular-nums">0{idx + 1}.</span>
                  <span>{dept.wing}</span>
                </div>
                <h3 className="text-base font-bold text-slate-900">{dept.name}</h3>
                <p className="text-xs text-slate-600 mt-2 leading-relaxed">{dept.summary}</p>
              </button>
            ))}
          </div>
        </section>

        <PhysicianDirectory
          selectedDepartment={selectedDepartment}
          onSelectDepartment={setSelectedDepartment}
          selectedDoctorId={formState.doctorId}
          selectedDate={formState.appointmentDate}
          selectedSlot={formState.appointmentSlot}
          appointments={appointments}
          onPickSlot={handlePickSlot}
        />

        <BookingForm
          config={config}
          formState={formState}
          schedulableDates={schedulableDates}
          appointments={appointments}
          error={bookingError}
          lastConfirmed={lastConfirmed}
          onChange={handleFormPatch}
          onSubmit={handleBookingSubmit}
          onReset={handleReset}
        />

        <AppointmentLedger
          appointments={appointments}
          onCancelAppointment={handleCancelAppointment}
          onJumpToBooking={() =>
            document.getElementById('book-visit')?.scrollIntoView({ behavior: 'smooth' })
          }
        />
      </main>

      <footer className="border-t border-slate-200 bg-white mt-12">
        <div className="max-w-6xl mx-auto px-6 py-8 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <img
              src={meridianMarkUrl}
              alt="Meridian General emblem"
              className="w-7 h-7 rounded"
              referrerPolicy="no-referrer"
            />
            <div>
              <div className="text-sm font-bold text-slate-900">{config.hospitalName}</div>
              <div className="text-xs text-slate-500">
                {config.facilityCampus} · {config.clinicTimezone}
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-6 text-xs text-slate-600">
            <a href="#departments" className="hover:text-slate-900">
              Departments
            </a>
            <a href="#physicians" className="hover:text-slate-900">
              Physicians
            </a>
            <a href="#book-visit" className="hover:text-slate-900">
              Schedule
            </a>
            <a href="#appointments" className="hover:text-slate-900">
              Appointments
            </a>
          </div>
        </div>
      </footer>
    </div>
  );
}
