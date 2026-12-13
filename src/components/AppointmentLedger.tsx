import { useState } from 'react';
import { Search } from 'lucide-react';
import type { AppointmentRecord, AppointmentStatus } from '@/lib/bookingEngine';

interface AppointmentLedgerProps {
  appointments: readonly AppointmentRecord[];
  onCancelAppointment: (id: string) => void;
  onJumpToBooking: () => void;
}

export function AppointmentLedger({
  appointments,
  onCancelAppointment,
  onJumpToBooking,
}: AppointmentLedgerProps) {
  const [statusFilter, setStatusFilter] = useState<'all' | AppointmentStatus>('all');
  const [query, setQuery] = useState('');

  const normalizedQuery = query.trim().toLowerCase();
  const visible = appointments.filter((appt) => {
    if (statusFilter !== 'all' && appt.status !== statusFilter) {
      return false;
    }
    if (!normalizedQuery) {
      return true;
    }
    return (
      appt.id.toLowerCase().includes(normalizedQuery) ||
      appt.patientId.toLowerCase().includes(normalizedQuery) ||
      appt.patientName.toLowerCase().includes(normalizedQuery) ||
      appt.doctorName.toLowerCase().includes(normalizedQuery) ||
      appt.departmentName.toLowerCase().includes(normalizedQuery)
    );
  });

  return (
    <section id="appointments" className="py-14 border-t border-slate-200">
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 mb-6">
        <div>
          <p className="text-sm font-medium text-teal-700 mb-2">Confirmed Schedule Ledger</p>
          <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
            Active & historical bookings
          </h2>
        </div>

        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
          <div className="relative">
            <Search
              className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2"
              aria-hidden="true"
            />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search ID, patient, or physician..."
              aria-label="Search appointments"
              className="pl-9 pr-3.5 py-2 rounded-lg border border-slate-300 bg-white text-sm text-slate-900 w-full sm:w-64 focus:outline-none focus:border-teal-700"
            />
          </div>

          <div
            role="tablist"
            aria-label="Filter appointments by status"
            className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg border border-slate-200"
          >
            {(['all', 'confirmed', 'cancelled'] as const).map((tab) => (
              <button
                key={tab}
                type="button"
                role="tab"
                aria-selected={statusFilter === tab}
                onClick={() => setStatusFilter(tab)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md capitalize transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  statusFilter === tab
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {tab}
              </button>
            ))}
          </div>
        </div>
      </div>

      {visible.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-xl p-10 text-center">
          <p className="text-base font-semibold text-slate-900">No matching appointments found</p>
          <p className="text-sm text-slate-600 mt-1">
            Adjust your search filter or register a new consultation slot.
          </p>
          <button
            type="button"
            onClick={onJumpToBooking}
            className="mt-4 px-5 py-2 rounded-lg bg-teal-700 text-white text-sm font-medium hover:bg-teal-800 transition-colors cursor-pointer"
          >
            Schedule Appointment
          </button>
        </div>
      ) : (
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                  <th className="py-3 px-4">Reference</th>
                  <th className="py-3 px-4">Patient</th>
                  <th className="py-3 px-4">Physician & Clinic</th>
                  <th className="py-3 px-4">Date & Slot</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right">Timing</th>
                  <th className="py-3 px-4 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {visible.map((appt) => (
                  <tr key={appt.id} className="hover:bg-slate-50/70 transition-colors">
                    <td className="py-3.5 px-4 font-mono text-xs text-slate-900 tabular-nums whitespace-nowrap">
                      {appt.id}
                    </td>
                    <td className="py-3.5 px-4">
                      <div className="font-medium text-slate-900">{appt.patientName}</div>
                      <div className="font-mono text-xs text-slate-500 tabular-nums">
                        {appt.patientId}
                      </div>
                    </td>
                    <td className="py-3.5 px-4">
                      <div className="font-medium text-slate-900">{appt.doctorName}</div>
                      <div className="text-xs text-slate-500">
                        {appt.departmentName} · {appt.room}
                      </div>
                    </td>
                    <td className="py-3.5 px-4 font-mono text-xs text-slate-800 tabular-nums whitespace-nowrap">
                      {appt.appointmentDate} · {appt.appointmentSlot}
                    </td>
                    <td className="py-3.5 px-4 whitespace-nowrap">
                      <span
                        className={`text-xs font-medium ${
                          appt.status === 'confirmed' ? 'text-teal-700' : 'text-slate-500'
                        }`}
                      >
                        {appt.status === 'confirmed' ? 'Confirmed' : 'Cancelled'}
                      </span>
                    </td>
                    <td className="py-3.5 px-4 font-mono text-xs text-slate-600 tabular-nums text-right whitespace-nowrap">
                      {appt.timings.totalMs.toFixed(3)} ms
                    </td>
                    <td className="py-3.5 px-4 text-right whitespace-nowrap">
                      {appt.status === 'confirmed' ? (
                        <button
                          type="button"
                          onClick={() => onCancelAppointment(appt.id)}
                          className="text-xs font-medium text-red-700 hover:underline cursor-pointer"
                        >
                          Cancel Slot
                        </button>
                      ) : (
                        <span className="text-xs text-slate-400">Released</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </section>
  );
}
