import { AlertCircle, CheckCircle2 } from 'lucide-react';
import { type AppConfig } from '@/config/env';
import { findPhysicianById, HOSPITAL_PHYSICIANS } from '@/data/hospitalCatalog';
import { type AppointmentRecord, type BookingInput, type VisitType } from '@/lib/bookingEngine';
import { type BookingDomainError } from '@/lib/errors';

interface BookingFormProps {
  config: AppConfig;
  formState: BookingInput;
  schedulableDates: string[];
  appointments: readonly AppointmentRecord[];
  error: BookingDomainError | null;
  lastConfirmed: AppointmentRecord | null;
  onChange: (patch: Partial<BookingInput>) => void;
  onSubmit: (e: React.FormEvent<HTMLFormElement>) => void;
  onReset: () => void;
}

export function BookingForm({
  config,
  formState,
  schedulableDates,
  appointments,
  error,
  lastConfirmed,
  onChange,
  onSubmit,
  onReset,
}: BookingFormProps) {
  const selectedDoctor = findPhysicianById(formState.doctorId) ?? HOSPITAL_PHYSICIANS[0];

  const isSlotBooked = (slot: string) =>
    appointments.some(
      (appt) =>
        appt.status === 'confirmed' &&
        appt.doctorId === formState.doctorId &&
        appt.appointmentDate === formState.appointmentDate &&
        appt.appointmentSlot === slot,
    );

  return (
    <section id="book-visit" className="py-14 border-t border-slate-200">
      <div className="mb-8">
        <p className="text-sm font-medium text-teal-700 mb-2">Patient Intake & Slot Registration</p>
        <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
          Schedule an outpatient appointment
        </h2>
        <p className="text-sm text-slate-600 mt-2 max-w-2xl">
          All patient entries are validated against clinic hours, physician rosters, duplicate
          reservations, and strict text sanitization before registration.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        <form
          onSubmit={onSubmit}
          noValidate
          className="lg:col-span-8 bg-white border border-slate-200 rounded-xl p-6 sm:p-8 space-y-6"
        >
          {error && (
            <div
              role="alert"
              className="p-4 rounded-lg bg-red-50 border border-red-200 flex items-start gap-3"
            >
              <AlertCircle className="w-5 h-5 text-red-600 shrink-0 mt-0.5" aria-hidden="true" />
              <div className="min-w-0 flex-1 text-sm">
                <div className="flex flex-wrap items-center gap-2 font-semibold text-red-900">
                  <span>Booking Rejected</span>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono text-xs text-red-700">
                    {error.code} (HTTP {error.httpStatus})
                  </span>
                  {error.field && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono text-xs text-red-700">field: {error.field}</span>
                    </>
                  )}
                </div>
                <p className="text-red-800 mt-1">{error.message}</p>
              </div>
            </div>
          )}

          {lastConfirmed && !error && (
            <div
              role="status"
              className="p-4 rounded-lg bg-teal-50 border border-teal-200 flex items-start gap-3"
            >
              <CheckCircle2
                className="w-5 h-5 text-teal-700 shrink-0 mt-0.5"
                aria-hidden="true"
              />
              <div className="min-w-0 flex-1 text-sm">
                <div className="flex flex-wrap items-center gap-2 font-semibold text-slate-900">
                  <span>Appointment Confirmed</span>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono text-xs text-teal-800 tabular-nums">
                    {lastConfirmed.id}
                  </span>
                </div>
                <p className="text-slate-700 mt-1">
                  {lastConfirmed.patientName} ({lastConfirmed.patientId}) scheduled with{' '}
                  {lastConfirmed.doctorName} on {lastConfirmed.appointmentDate} at{' '}
                  {lastConfirmed.appointmentSlot} ({lastConfirmed.room}).
                </p>
                {config.enableTimingMetrics && (
                  <p className="font-mono text-xs text-slate-600 tabular-nums mt-1.5">
                    Validation {lastConfirmed.timings.validationMs.toFixed(3)} ms · Registration{' '}
                    {lastConfirmed.timings.registrationMs.toFixed(3)} ms · Total{' '}
                    {lastConfirmed.timings.totalMs.toFixed(3)} ms
                  </p>
                )}
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
            <div>
              <label htmlFor="patientId" className="block text-sm font-medium text-slate-800 mb-1.5">
                Patient Medical ID
              </label>
              <input
                id="patientId"
                name="patientId"
                type="text"
                value={formState.patientId}
                onChange={(e) => onChange({ patientId: e.target.value })}
                placeholder="PAT-40921"
                autoComplete="off"
                className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 bg-white font-mono text-sm text-slate-900 focus:outline-none focus:border-teal-700"
              />
              <p className="text-xs text-slate-500 mt-1">Format: PAT-XXXX (4 to 8 digits)</p>
            </div>

            <div>
              <label
                htmlFor="patientName"
                className="block text-sm font-medium text-slate-800 mb-1.5"
              >
                Patient Full Name
              </label>
              <input
                id="patientName"
                name="patientName"
                type="text"
                value={formState.patientName}
                onChange={(e) => onChange({ patientName: e.target.value })}
                placeholder="Elena Rostova"
                autoComplete="name"
                className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 bg-white text-sm text-slate-900 focus:outline-none focus:border-teal-700"
              />
            </div>

            <div>
              <label
                htmlFor="patientEmail"
                className="block text-sm font-medium text-slate-800 mb-1.5"
              >
                Confirmation Email
              </label>
              <input
                id="patientEmail"
                name="patientEmail"
                type="email"
                value={formState.patientEmail}
                onChange={(e) => onChange({ patientEmail: e.target.value })}
                placeholder="elena.rostova@example.org"
                autoComplete="email"
                className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 bg-white text-sm text-slate-900 focus:outline-none focus:border-teal-700"
              />
            </div>

            <div>
              <label htmlFor="doctorId" className="block text-sm font-medium text-slate-800 mb-1.5">
                Attending Physician
              </label>
              <select
                id="doctorId"
                name="doctorId"
                value={formState.doctorId}
                onChange={(e) => {
                  const nextDoc = findPhysicianById(e.target.value);
                  onChange({
                    doctorId: e.target.value,
                    appointmentSlot: nextDoc?.slots[0] ?? formState.appointmentSlot,
                  });
                }}
                className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 bg-white text-sm text-slate-900 focus:outline-none focus:border-teal-700"
              >
                {HOSPITAL_PHYSICIANS.map((doc) => (
                  <option key={doc.id} value={doc.id}>
                    {doc.name} — {doc.departmentName} ({doc.id})
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
            <div>
              <label
                htmlFor="appointmentDate"
                className="block text-sm font-medium text-slate-800 mb-1.5"
              >
                Appointment Date
              </label>
              <input
                id="appointmentDate"
                name="appointmentDate"
                type="date"
                value={formState.appointmentDate}
                onChange={(e) => onChange({ appointmentDate: e.target.value })}
                className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 bg-white font-mono text-sm text-slate-900 tabular-nums focus:outline-none focus:border-teal-700"
              />
              <div className="flex flex-wrap gap-1.5 mt-2">
                {schedulableDates.slice(0, 4).map((dateStr) => (
                  <button
                    key={dateStr}
                    type="button"
                    onClick={() => onChange({ appointmentDate: dateStr })}
                    className={`px-2 py-1 rounded text-xs font-mono tabular-nums border cursor-pointer transition-colors whitespace-nowrap shrink-0 ${
                      formState.appointmentDate === dateStr
                        ? 'bg-slate-900 text-white border-slate-900'
                        : 'bg-slate-50 text-slate-600 border-slate-200 hover:border-slate-400'
                    }`}
                  >
                    {dateStr}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <span className="block text-sm font-medium text-slate-800 mb-1.5">
                Consultation Format
              </span>
              <div className="grid grid-cols-2 gap-2 p-1 bg-slate-100 rounded-lg border border-slate-200">
                {(['in-person', 'telehealth'] as VisitType[]).map((mode) => (
                  <button
                    key={mode}
                    type="button"
                    onClick={() => onChange({ visitType: mode })}
                    className={`py-2 px-3 rounded-md text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      formState.visitType === mode
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {mode === 'in-person' ? 'In-Person Visit' : 'Telehealth Video'}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div>
            <span className="block text-sm font-medium text-slate-800 mb-2">
              Available Time Slots ({selectedDoctor.name})
            </span>
            <div className="flex flex-wrap gap-2">
              {selectedDoctor.slots.map((slot) => {
                const booked = isSlotBooked(slot);
                const selected = formState.appointmentSlot === slot;
                return (
                  <button
                    key={slot}
                    type="button"
                    disabled={booked}
                    onClick={() => onChange({ appointmentSlot: slot })}
                    className={`px-3.5 py-2 rounded-lg font-mono text-xs tabular-nums border transition-colors whitespace-nowrap shrink-0 ${
                      booked
                        ? 'bg-slate-100 text-slate-400 border-slate-200 line-through cursor-not-allowed'
                        : selected
                          ? 'bg-teal-700 text-white border-teal-700 cursor-pointer'
                          : 'bg-white text-slate-700 border-slate-300 hover:border-teal-600 cursor-pointer'
                    }`}
                  >
                    {slot}
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label htmlFor="reason" className="block text-sm font-medium text-slate-800">
                Clinical Reason for Visit
              </label>
              <span className="font-mono text-xs text-slate-500 tabular-nums">
                {formState.reason.trim().length} / {config.maxReasonLength} chars (min{' '}
                {config.minReasonLength})
              </span>
            </div>
            <textarea
              id="reason"
              name="reason"
              rows={3}
              value={formState.reason}
              onChange={(e) => onChange({ reason: e.target.value })}
              placeholder="Describe primary symptoms, referral notes, or routine follow-up details..."
              className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 bg-white text-sm text-slate-900 focus:outline-none focus:border-teal-700"
            />
            <p className="text-xs text-slate-500 mt-1">
              Plain clinical text only. Control characters are stripped and HTML angle brackets are
              rejected.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 pt-2">
            <button
              type="submit"
              className="px-6 py-2.5 rounded-lg bg-teal-700 text-white text-sm font-semibold hover:bg-teal-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700"
            >
              Confirm Appointment
            </button>
            <button
              type="button"
              onClick={onReset}
              className="px-5 py-2.5 rounded-lg bg-white text-slate-700 border border-slate-300 text-sm font-medium hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Reset Form
            </button>
          </div>
        </form>

        <aside className="lg:col-span-4 space-y-6">
          <div className="bg-white border border-slate-200 rounded-xl p-6">
            <h3 className="text-base font-bold text-slate-900 mb-4">Visit Summary</h3>
            <dl className="space-y-3 text-sm">
              <div className="flex justify-between gap-4 py-2 border-b border-slate-100">
                <dt className="text-slate-500">Physician</dt>
                <dd className="font-medium text-slate-900 text-right">{selectedDoctor.name}</dd>
              </div>
              <div className="flex justify-between gap-4 py-2 border-b border-slate-100">
                <dt className="text-slate-500">Clinic</dt>
                <dd className="text-slate-800 text-right">{selectedDoctor.departmentName}</dd>
              </div>
              <div className="flex justify-between gap-4 py-2 border-b border-slate-100">
                <dt className="text-slate-500">Location</dt>
                <dd className="font-mono text-xs text-slate-700 text-right">
                  {selectedDoctor.room}
                </dd>
              </div>
              <div className="flex justify-between gap-4 py-2 border-b border-slate-100">
                <dt className="text-slate-500">Date & Slot</dt>
                <dd className="font-mono text-xs text-slate-900 tabular-nums text-right">
                  {formState.appointmentDate} · {formState.appointmentSlot}
                </dd>
              </div>
              <div className="flex justify-between gap-4 py-2">
                <dt className="text-slate-500">Format</dt>
                <dd className="text-slate-800 text-right capitalize">{formState.visitType}</dd>
              </div>
            </dl>
          </div>

          <div className="bg-white border border-slate-200 rounded-xl p-6">
            <h3 className="text-base font-bold text-slate-900 mb-3">Runtime Configuration</h3>
            <dl className="space-y-2.5 text-xs">
              <div className="flex justify-between gap-3">
                <dt className="text-slate-500">Environment</dt>
                <dd className="font-mono text-slate-900">{config.appEnv}</dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-slate-500">Timezone</dt>
                <dd className="font-mono text-slate-900">{config.clinicTimezone}</dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-slate-500">Reason Bounds</dt>
                <dd className="font-mono text-slate-900 tabular-nums">
                  {config.minReasonLength}–{config.maxReasonLength} chars
                </dd>
              </div>
              <div className="pt-2 border-t border-slate-100">
                <dt className="text-slate-500 mb-1">Validated Intake Endpoint</dt>
                <dd className="font-mono text-[11px] text-slate-700 break-all">
                  {config.apiBaseUrl}
                </dd>
              </div>
            </dl>
          </div>
        </aside>
      </div>
    </section>
  );
}
