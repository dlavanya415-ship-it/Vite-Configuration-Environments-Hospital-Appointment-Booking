import { findPhysicianById, type Physician } from '@/data/hospitalCatalog';
import { BookingDomainError, BookingErrorCode } from '@/lib/errors';
import { sanitizeAndValidateText } from '@/lib/sanitization';
import { measureSync } from '@/lib/timing';

export type VisitType = 'in-person' | 'telehealth';
export type AppointmentStatus = 'confirmed' | 'cancelled';

export interface BookingInput {
  patientId: string;
  patientName: string;
  patientEmail: string;
  doctorId: string;
  appointmentDate: string;
  appointmentSlot: string;
  visitType: VisitType;
  reason: string;
}

export interface ValidatedBooking {
  patientId: string;
  patientName: string;
  patientEmail: string;
  doctor: Physician;
  appointmentDate: string;
  appointmentSlot: string;
  visitType: VisitType;
  reason: string;
}

export interface BookingTimings {
  validationMs: number;
  registrationMs: number;
  totalMs: number;
}

export interface AppointmentRecord {
  id: string;
  patientId: string;
  patientName: string;
  patientEmail: string;
  doctorId: string;
  doctorName: string;
  departmentName: string;
  room: string;
  appointmentDate: string;
  appointmentSlot: string;
  visitType: VisitType;
  reason: string;
  status: AppointmentStatus;
  createdAt: string;
  timings: BookingTimings;
}

export interface BookingValidationOptions {
  minReasonLength?: number;
  maxReasonLength?: number;
  now?: Date;
  maxBookingHorizonDays?: number;
}

const PATIENT_ID_REGEX = /^PAT-[0-9]{4,8}$/;
const PATIENT_NAME_REGEX = /^[A-Za-z][A-Za-z\s'.-]{1,79}$/;
const PATIENT_EMAIL_REGEX = /^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$/;
const DOCTOR_ID_REGEX = /^DOC-[A-Z0-9]{4,10}$/;
const ISO_DATE_REGEX = /^(\d{4})-(\d{2})-(\d{2})$/;
const SLOT_TIME_REGEX = /^([01]\d|2[0-3]):([0-5]\d)$/;

function formatLocalIsoDate(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function parseStrictCalendarDate(dateStr: string): Date | null {
  const match = ISO_DATE_REGEX.exec(dateStr);
  if (!match) {
    return null;
  }
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const parsed = new Date(year, month - 1, day);
  if (
    parsed.getFullYear() !== year ||
    parsed.getMonth() !== month - 1 ||
    parsed.getDate() !== day
  ) {
    return null;
  }
  return parsed;
}

function toMinutesOfDay(slot: string): number {
  const match = SLOT_TIME_REGEX.exec(slot);
  if (!match) {
    return -1;
  }
  return Number(match[1]) * 60 + Number(match[2]);
}

export function validateBookingRequest(
  rawInput: BookingInput,
  options: BookingValidationOptions = {},
): ValidatedBooking {
  const minReasonLength = options.minReasonLength ?? 10;
  const maxReasonLength = options.maxReasonLength ?? 300;
  const now = options.now ?? new Date();
  const maxHorizonDays = options.maxBookingHorizonDays ?? 90;

  // 1. Patient ID
  const patientId = sanitizeAndValidateText(rawInput.patientId, 'patientId').toUpperCase();
  if (!PATIENT_ID_REGEX.test(patientId)) {
    throw new BookingDomainError(
      BookingErrorCode.INVALID_PATIENT_ID,
      'Patient ID must follow format PAT-XXXX (4 to 8 digits, e.g. PAT-40921).',
      { field: 'patientId', httpStatus: 422 },
    );
  }

  // 2. Patient Name
  const patientName = sanitizeAndValidateText(rawInput.patientName, 'patientName');
  if (!PATIENT_NAME_REGEX.test(patientName)) {
    throw new BookingDomainError(
      BookingErrorCode.INVALID_PATIENT_NAME,
      'Patient full name must be 2 to 80 characters using standard alphabetic punctuation.',
      { field: 'patientName', httpStatus: 422 },
    );
  }

  // 3. Patient Email
  const patientEmail = sanitizeAndValidateText(rawInput.patientEmail, 'patientEmail').toLowerCase();
  if (patientEmail.length > 120 || !PATIENT_EMAIL_REGEX.test(patientEmail)) {
    throw new BookingDomainError(
      BookingErrorCode.INVALID_PATIENT_EMAIL,
      'Provide a valid contact email address for appointment confirmation.',
      { field: 'patientEmail', httpStatus: 422 },
    );
  }

  // 4. Physician lookup
  const doctorId = sanitizeAndValidateText(rawInput.doctorId, 'doctorId').toUpperCase();
  if (!DOCTOR_ID_REGEX.test(doctorId)) {
    throw new BookingDomainError(
      BookingErrorCode.INVALID_DOCTOR_ID,
      'Physician ID must follow format DOC-XXXXXX.',
      { field: 'doctorId', httpStatus: 422 },
    );
  }

  const doctor = findPhysicianById(doctorId);
  if (!doctor) {
    throw new BookingDomainError(
      BookingErrorCode.INVALID_DOCTOR_ID,
      `No active clinic physician matches ID "${doctorId}".`,
      { field: 'doctorId', httpStatus: 404 },
    );
  }
  if (!doctor.available) {
    throw new BookingDomainError(
      BookingErrorCode.DOCTOR_UNAVAILABLE,
      `${doctor.name} is currently unavailable for outpatient scheduling.`,
      { field: 'doctorId', httpStatus: 409 },
    );
  }

  // 5. Appointment Date & Slot
  const appointmentDate = sanitizeAndValidateText(rawInput.appointmentDate, 'appointmentDate');
  const parsedDate = parseStrictCalendarDate(appointmentDate);
  if (!parsedDate) {
    throw new BookingDomainError(
      BookingErrorCode.INVALID_APPOINTMENT_TIME,
      'Appointment date must be a valid calendar date in YYYY-MM-DD format.',
      { field: 'appointmentDate', httpStatus: 422 },
    );
  }

  const todayIso = formatLocalIsoDate(now);
  if (appointmentDate < todayIso) {
    throw new BookingDomainError(
      BookingErrorCode.INVALID_APPOINTMENT_TIME,
      'Appointment date cannot be in the past.',
      { field: 'appointmentDate', httpStatus: 422 },
    );
  }

  const todayMidnight = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const diffDays = Math.round(
    (parsedDate.getTime() - todayMidnight.getTime()) / (1000 * 60 * 60 * 24),
  );
  if (diffDays > maxHorizonDays) {
    throw new BookingDomainError(
      BookingErrorCode.INVALID_APPOINTMENT_TIME,
      `Appointments may only be scheduled up to ${maxHorizonDays} days in advance.`,
      { field: 'appointmentDate', httpStatus: 422 },
    );
  }

  if (parsedDate.getDay() === 0) {
    throw new BookingDomainError(
      BookingErrorCode.INVALID_APPOINTMENT_TIME,
      'Outpatient clinics are closed on Sundays. Select Monday through Saturday.',
      { field: 'appointmentDate', httpStatus: 422 },
    );
  }

  const appointmentSlot = sanitizeAndValidateText(rawInput.appointmentSlot, 'appointmentSlot');
  const slotMinutes = toMinutesOfDay(appointmentSlot);
  if (slotMinutes < 8 * 60 || slotMinutes > 17 * 60 + 30) {
    throw new BookingDomainError(
      BookingErrorCode.INVALID_APPOINTMENT_TIME,
      'Appointment time must fall within clinical operating hours (08:00 to 17:30).',
      { field: 'appointmentSlot', httpStatus: 422 },
    );
  }

  if (!doctor.slots.includes(appointmentSlot)) {
    throw new BookingDomainError(
      BookingErrorCode.INVALID_APPOINTMENT_TIME,
      `${appointmentSlot} is not in ${doctor.name}'s published consultation schedule.`,
      { field: 'appointmentSlot', httpStatus: 422 },
    );
  }

  if (appointmentDate === todayIso) {
    const currentMinutes = now.getHours() * 60 + now.getMinutes();
    if (slotMinutes <= currentMinutes) {
      throw new BookingDomainError(
        BookingErrorCode.INVALID_APPOINTMENT_TIME,
        `Slot ${appointmentSlot} has already passed for today (${todayIso}).`,
        { field: 'appointmentSlot', httpStatus: 422 },
      );
    }
  }

  // 6. Visit Type
  const visitType = sanitizeAndValidateText(rawInput.visitType, 'visitType');
  if (visitType !== 'in-person' && visitType !== 'telehealth') {
    throw new BookingDomainError(
      BookingErrorCode.UNSAFE_INPUT,
      'Visit type must be either "in-person" or "telehealth".',
      { field: 'visitType', httpStatus: 422 },
    );
  }

  // 7. Reason for visit (rejects HTML brackets first via sanitizeAndValidateText, then enforces range)
  const reason = sanitizeAndValidateText(rawInput.reason, 'reason');
  if (reason.length < minReasonLength || reason.length > maxReasonLength) {
    throw new BookingDomainError(
      BookingErrorCode.INVALID_REASON_LENGTH,
      `Clinical reason must be between ${minReasonLength} and ${maxReasonLength} characters (received ${reason.length}).`,
      {
        field: 'reason',
        httpStatus: 422,
        details: {
          minLength: minReasonLength,
          maxLength: maxReasonLength,
          actualLength: reason.length,
        },
      },
    );
  }

  return {
    patientId,
    patientName,
    patientEmail,
    doctor,
    appointmentDate,
    appointmentSlot,
    visitType,
    reason,
  };
}

function generateConfirmationCode(existingCount: number): string {
  const randomSuffix = Math.floor(1000 + Math.random() * 9000);
  const seq = String(existingCount + 1).padStart(3, '0');
  return `APT-${seq}-${randomSuffix}`;
}

export function registerAppointment(
  rawInput: BookingInput,
  existingAppointments: readonly AppointmentRecord[],
  options: BookingValidationOptions = {},
): AppointmentRecord {
  const validationResult = measureSync('booking_validation', () =>
    validateBookingRequest(rawInput, options),
  );

  const registrationResult = measureSync('booking_registration', () => {
    const validated = validationResult.value;

    const doctorSlotConflict = existingAppointments.find(
      (appt) =>
        appt.status === 'confirmed' &&
        appt.doctorId === validated.doctor.id &&
        appt.appointmentDate === validated.appointmentDate &&
        appt.appointmentSlot === validated.appointmentSlot,
    );

    if (doctorSlotConflict) {
      throw new BookingDomainError(
        BookingErrorCode.DUPLICATE_SLOT,
        `${validated.doctor.name} is already booked on ${validated.appointmentDate} at ${validated.appointmentSlot}.`,
        {
          field: 'appointmentSlot',
          httpStatus: 409,
          details: { conflictingAppointmentId: doctorSlotConflict.id },
        },
      );
    }

    const patientOverlapConflict = existingAppointments.find(
      (appt) =>
        appt.status === 'confirmed' &&
        appt.patientId === validated.patientId &&
        appt.appointmentDate === validated.appointmentDate &&
        appt.appointmentSlot === validated.appointmentSlot,
    );

    if (patientOverlapConflict) {
      throw new BookingDomainError(
        BookingErrorCode.DUPLICATE_SLOT,
        `Patient ${validated.patientId} already holds a confirmed appointment on ${validated.appointmentDate} at ${validated.appointmentSlot}.`,
        {
          field: 'appointmentSlot',
          httpStatus: 409,
          details: { conflictingAppointmentId: patientOverlapConflict.id },
        },
      );
    }

    const createdAt = (options.now ?? new Date()).toISOString();

    const record: AppointmentRecord = {
      id: generateConfirmationCode(existingAppointments.length),
      patientId: validated.patientId,
      patientName: validated.patientName,
      patientEmail: validated.patientEmail,
      doctorId: validated.doctor.id,
      doctorName: validated.doctor.name,
      departmentName: validated.doctor.departmentName,
      room: validated.doctor.room,
      appointmentDate: validated.appointmentDate,
      appointmentSlot: validated.appointmentSlot,
      visitType: validated.visitType,
      reason: validated.reason,
      status: 'confirmed',
      createdAt,
      timings: {
        validationMs: validationResult.sample.durationMs,
        registrationMs: 0,
        totalMs: 0,
      },
    };

    return record;
  });

  const record = registrationResult.value;
  record.timings.registrationMs = registrationResult.sample.durationMs;
  record.timings.totalMs = Number(
    (validationResult.sample.durationMs + registrationResult.sample.durationMs).toFixed(3),
  );

  return record;
}

export function getNextSchedulableDates(count = 6, baseDate = new Date()): string[] {
  const dates: string[] = [];
  const cursor = new Date(baseDate.getFullYear(), baseDate.getMonth(), baseDate.getDate());
  // Start from tomorrow if late in the day or today if slots remain
  while (dates.length < count) {
    if (cursor.getDay() !== 0) {
      dates.push(formatLocalIsoDate(cursor));
    }
    cursor.setDate(cursor.getDate() + 1);
  }
  return dates;
}
