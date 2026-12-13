import { useState } from 'react';
import { Calendar, Clock, Stethoscope } from 'lucide-react';
import {
  HOSPITAL_DEPARTMENTS,
  HOSPITAL_PHYSICIANS,
  type DepartmentId,
  type Physician,
} from '@/data/hospitalCatalog';
import { PHYSICIAN_PORTRAITS } from '@/data/physicianMedia';
import type { AppointmentRecord } from '@/lib/bookingEngine';

interface PhysicianDirectoryProps {
  selectedDepartment: DepartmentId | 'ALL';
  onSelectDepartment: (dept: DepartmentId | 'ALL') => void;
  selectedDoctorId: string;
  selectedDate: string;
  selectedSlot: string;
  appointments: readonly AppointmentRecord[];
  onPickSlot: (doctorId: string, slot: string) => void;
}

function PortraitWithFallback({ doctor }: { doctor: Physician }) {
  const [failed, setFailed] = useState(false);

  const portraitUrl = PHYSICIAN_PORTRAITS[doctor.id];

  if (failed || !portraitUrl) {
    return (
      <div className="w-20 h-20 rounded-lg bg-slate-100 border border-slate-200 flex items-center justify-center shrink-0">
        <Stethoscope className="w-7 h-7 text-slate-500" aria-hidden="true" />
      </div>
    );
  }

  return (
    <img
      src={portraitUrl}
      alt={`${doctor.name}, ${doctor.departmentName}`}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className="w-20 h-20 rounded-lg object-cover border border-slate-200 shrink-0 bg-slate-100"
    />
  );
}

export function PhysicianDirectory({
  selectedDepartment,
  onSelectDepartment,
  selectedDoctorId,
  selectedDate,
  selectedSlot,
  appointments,
  onPickSlot,
}: PhysicianDirectoryProps) {
  const filteredPhysicians =
    selectedDepartment === 'ALL'
      ? HOSPITAL_PHYSICIANS
      : HOSPITAL_PHYSICIANS.filter((doc) => doc.departmentId === selectedDepartment);

  const isSlotBooked = (doctorId: string, slot: string) =>
    appointments.some(
      (appt) =>
        appt.status === 'confirmed' &&
        appt.doctorId === doctorId &&
        appt.appointmentDate === selectedDate &&
        appt.appointmentSlot === slot,
    );

  return (
    <section id="physicians" className="py-14 border-t border-slate-200">
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 mb-8">
        <div>
          <p className="text-sm font-medium text-teal-700 mb-2">Attending Specialists</p>
          <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
            Select a physician and available slot
          </h2>
        </div>

        <div
          role="tablist"
          aria-label="Filter physicians by department"
          className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-lg border border-slate-200"
        >
          <button
            type="button"
            role="tab"
            aria-selected={selectedDepartment === 'ALL'}
            onClick={() => onSelectDepartment('ALL')}
            className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 ${
              selectedDepartment === 'ALL'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            All Clinics
          </button>
          {HOSPITAL_DEPARTMENTS.map((dept) => (
            <button
              key={dept.id}
              type="button"
              role="tab"
              aria-selected={selectedDepartment === dept.id}
              onClick={() => onSelectDepartment(dept.id)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 ${
                selectedDepartment === dept.id
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {dept.name}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {filteredPhysicians.map((doctor) => {
          const isSelectedDoctor = doctor.id === selectedDoctorId;
          return (
            <article
              key={doctor.id}
              className={`p-6 rounded-xl bg-white border transition-colors ${
                isSelectedDoctor ? 'border-teal-600' : 'border-slate-200'
              }`}
            >
              <div className="flex items-start gap-4">
                <PortraitWithFallback doctor={doctor} />
                <div className="min-w-0 flex-1">
                  <div className="flex items-baseline justify-between gap-2">
                    <h3 className="text-lg font-bold text-slate-900 truncate">{doctor.name}</h3>
                    <span className="font-mono text-xs text-slate-500 tabular-nums shrink-0">
                      {doctor.id}
                    </span>
                  </div>
                  <p className="text-sm text-slate-700 mt-0.5">{doctor.specialty}</p>
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-500 mt-2">
                    <span>{doctor.credentials}</span>
                    <span aria-hidden="true">·</span>
                    <span>{doctor.room}</span>
                    <span aria-hidden="true">·</span>
                    <span className="tabular-nums">{doctor.yearsExperience} yrs experience</span>
                    <span aria-hidden="true">·</span>
                    <span>{doctor.languages.join(', ')}</span>
                  </div>
                </div>
              </div>

              <div className="mt-5 pt-4 border-t border-slate-100">
                <div className="flex items-center justify-between text-xs text-slate-500 mb-3">
                  <span className="inline-flex items-center gap-1.5">
                    <Calendar className="w-3.5 h-3.5 text-slate-400" aria-hidden="true" />
                    <span className="font-mono tabular-nums">{selectedDate}</span>
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <Clock className="w-3.5 h-3.5 text-slate-400" aria-hidden="true" />
                    <span>30 min consultation</span>
                  </span>
                </div>

                <div className="flex flex-wrap gap-2">
                  {doctor.slots.map((slot) => {
                    const booked = isSlotBooked(doctor.id, slot);
                    const active = isSelectedDoctor && selectedSlot === slot;
                    return (
                      <button
                        key={slot}
                        type="button"
                        disabled={booked}
                        onClick={() => onPickSlot(doctor.id, slot)}
                        aria-label={
                          booked
                            ? `${slot} booked with ${doctor.name}`
                            : `Select ${slot} with ${doctor.name}`
                        }
                        className={`px-3 py-1.5 rounded-md font-mono text-xs tabular-nums transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 ${
                          booked
                            ? 'bg-slate-100 text-slate-400 line-through cursor-not-allowed border border-slate-200'
                            : active
                              ? 'bg-teal-700 text-white border border-teal-700 cursor-pointer'
                              : 'bg-white text-slate-700 border border-slate-200 hover:border-teal-600 hover:text-teal-800 cursor-pointer'
                        }`}
                      >
                        {slot}
                      </button>
                    );
                  })}
                </div>
              </div>
            </article>
          );
        })}
      </div>
    </section>
  );
}
