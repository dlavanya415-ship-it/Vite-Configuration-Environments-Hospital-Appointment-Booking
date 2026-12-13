import { describe, expect, it } from 'vitest';
import {
  registerAppointment,
  validateBookingRequest,
  type AppointmentRecord,
  type BookingInput,
} from '@/lib/bookingEngine';
import { BookingDomainError, BookingErrorCode } from '@/lib/errors';

// Fixed reference Wednesday 2026-12-16 at 09:00 AM local
const FIXED_NOW = new Date(2026, 11, 16, 9, 0, 0);
const VALID_FUTURE_DATE = '2026-12-17'; // Thursday

function makeValidInput(overrides: Partial<BookingInput> = {}): BookingInput {
  return {
    patientId: 'PAT-40921',
    patientName: 'Elena Rostova',
    patientEmail: 'elena.rostova@example.org',
    doctorId: 'DOC-CARD01',
    appointmentDate: VALID_FUTURE_DATE,
    appointmentSlot: '10:30',
    visitType: 'in-person',
    reason: 'Annual preventive cardiology follow-up and resting ECG review.',
    ...overrides,
  };
}

describe('Hospital Appointment Booking Engine', () => {
  it('registers a valid appointment and records execution timings', () => {
    const record = registerAppointment(makeValidInput(), [], {
      now: FIXED_NOW,
      minReasonLength: 10,
      maxReasonLength: 300,
    });

    expect(record.id).toMatch(/^APT-001-\d{4}$/);
    expect(record.patientId).toBe('PAT-40921');
    expect(record.doctorId).toBe('DOC-CARD01');
    expect(record.doctorName).toBe('Dr. Sarah Chen');
    expect(record.departmentName).toBe('Cardiology');
    expect(record.status).toBe('confirmed');
    expect(record.timings.validationMs).toBeGreaterThanOrEqual(0);
    expect(record.timings.registrationMs).toBeGreaterThanOrEqual(0);
    expect(record.timings.totalMs).toBeGreaterThanOrEqual(0);
  });

  it('strips ASCII control characters from patient inputs without altering valid clinical text', () => {
    const validated = validateBookingRequest(
      makeValidInput({
        patientName: '  Elena\u0000 Rostova\u0007 ',
        reason: 'Follow-up\u001F consultation for mild\t\n hypertension check.',
      }),
      { now: FIXED_NOW },
    );

    expect(validated.patientName).toBe('Elena Rostova');
    expect(validated.reason).toBe('Follow-up consultation for mild hypertension check.');
  });

  it('rejects duplicate bookings for the same physician, date, and slot', () => {
    const first = registerAppointment(makeValidInput(), [], { now: FIXED_NOW });

    expect(() =>
      registerAppointment(
        makeValidInput({
          patientId: 'PAT-88210',
          patientName: 'Marcus Vance',
          patientEmail: 'marcus.vance@example.org',
        }),
        [first],
        { now: FIXED_NOW },
      ),
    ).toThrowError(BookingDomainError);

    try {
      registerAppointment(
        makeValidInput({
          patientId: 'PAT-88210',
          patientName: 'Marcus Vance',
          patientEmail: 'marcus.vance@example.org',
        }),
        [first],
        { now: FIXED_NOW },
      );
    } catch (err) {
      expect(err).toBeInstanceOf(BookingDomainError);
      const domainErr = err as BookingDomainError;
      expect(domainErr.code).toBe(BookingErrorCode.DUPLICATE_SLOT);
      expect(domainErr.httpStatus).toBe(409);
    }
  });

  it('rejects overlapping bookings for the same patient at the same date and slot', () => {
    const first = registerAppointment(
      makeValidInput({ doctorId: 'DOC-CARD01', appointmentSlot: '10:30' }),
      [],
      { now: FIXED_NOW },
    );

    expect(() =>
      registerAppointment(
        makeValidInput({ doctorId: 'DOC-ORTH03', appointmentSlot: '10:30' }),
        [first],
        { now: FIXED_NOW },
      ),
    ).toThrowError(BookingDomainError);
  });

  it('allows rebooking a slot once the prior appointment is cancelled', () => {
    const first = registerAppointment(makeValidInput(), [], { now: FIXED_NOW });
    const cancelledLedger: AppointmentRecord[] = [{ ...first, status: 'cancelled' }];

    const rebooked = registerAppointment(
      makeValidInput({ patientId: 'PAT-77512', patientName: 'Nadia Patel' }),
      cancelledLedger,
      { now: FIXED_NOW },
    );

    expect(rebooked.status).toBe('confirmed');
    expect(rebooked.appointmentSlot).toBe('10:30');
  });

  it('rejects malformed patient IDs with INVALID_PATIENT_ID', () => {
    for (const badId of ['PAT-12', 'USER-40921', '40921', 'PAT-123456789']) {
      try {
        validateBookingRequest(makeValidInput({ patientId: badId }), { now: FIXED_NOW });
        expect.unreachable(`Expected error for patientId: ${badId}`);
      } catch (err) {
        expect((err as BookingDomainError).code).toBe(BookingErrorCode.INVALID_PATIENT_ID);
      }
    }
  });

  it('rejects unknown or malformed physician IDs with INVALID_DOCTOR_ID', () => {
    for (const badDoc of ['DOC-999999', 'INVALID', 'DOC-1']) {
      try {
        validateBookingRequest(makeValidInput({ doctorId: badDoc }), { now: FIXED_NOW });
        expect.unreachable(`Expected error for doctorId: ${badDoc}`);
      } catch (err) {
        expect((err as BookingDomainError).code).toBe(BookingErrorCode.INVALID_DOCTOR_ID);
      }
    }
  });

  it('rejects past dates, impossible calendar dates, Sundays, and out-of-hours slots', () => {
    const badSchedules: Array<{ appointmentDate: string; appointmentSlot: string }> = [
      { appointmentDate: '2026-12-15', appointmentSlot: '10:30' }, // Past date
      { appointmentDate: '2026-02-30', appointmentSlot: '10:30' }, // Impossible date
      { appointmentDate: '2026-12-20', appointmentSlot: '10:30' }, // Sunday clinic closed
      { appointmentDate: VALID_FUTURE_DATE, appointmentSlot: '21:00' }, // Outside clinic hours
      { appointmentDate: VALID_FUTURE_DATE, appointmentSlot: '08:15' }, // Not in physician slots
      { appointmentDate: '2026-12-16', appointmentSlot: '08:30' }, // Already passed at 09:00 today
    ];

    for (const schedule of badSchedules) {
      try {
        validateBookingRequest(makeValidInput(schedule), { now: FIXED_NOW });
        expect.unreachable(
          `Expected INVALID_APPOINTMENT_TIME for ${schedule.appointmentDate} ${schedule.appointmentSlot}`,
        );
      } catch (err) {
        expect((err as BookingDomainError).code).toBe(BookingErrorCode.INVALID_APPOINTMENT_TIME);
      }
    }
  });

  it('rejects reason strings shorter than minimum or longer than maximum bounds', () => {
    try {
      validateBookingRequest(makeValidInput({ reason: 'Short' }), {
        now: FIXED_NOW,
        minReasonLength: 10,
        maxReasonLength: 300,
      });
      expect.unreachable('Expected error for too-short reason');
    } catch (err) {
      expect((err as BookingDomainError).code).toBe(BookingErrorCode.INVALID_REASON_LENGTH);
    }

    try {
      validateBookingRequest(makeValidInput({ reason: 'A'.repeat(301) }), {
        now: FIXED_NOW,
        minReasonLength: 10,
        maxReasonLength: 300,
      });
      expect.unreachable('Expected error for too-long reason');
    } catch (err) {
      expect((err as BookingDomainError).code).toBe(BookingErrorCode.INVALID_REASON_LENGTH);
    }
  });

  it('rejects HTML injection attempts containing angle brackets across fields', () => {
    const payloads = [
      makeValidInput({ reason: '<script>alert("xss")</script> chest checkup' }),
      makeValidInput({ reason: 'Recurring migraine <img src=x onerror=alert(1)>' }),
      makeValidInput({ patientName: 'Elena <b>Rostova</b>' }),
      makeValidInput({ patientEmail: 'elena+<script>@example.org' }),
    ];

    for (const payload of payloads) {
      try {
        validateBookingRequest(payload, { now: FIXED_NOW });
        expect.unreachable('Expected UNSAFE_INPUT error for HTML angle brackets');
      } catch (err) {
        expect((err as BookingDomainError).code).toBe(BookingErrorCode.UNSAFE_INPUT);
        expect((err as BookingDomainError).httpStatus).toBe(422);
      }
    }
  });
});
