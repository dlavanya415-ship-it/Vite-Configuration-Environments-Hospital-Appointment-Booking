export enum BookingErrorCode {
  INVALID_PATIENT_ID = 'INVALID_PATIENT_ID',
  INVALID_PATIENT_NAME = 'INVALID_PATIENT_NAME',
  INVALID_PATIENT_EMAIL = 'INVALID_PATIENT_EMAIL',
  INVALID_DEPARTMENT_ID = 'INVALID_DEPARTMENT_ID',
  INVALID_DOCTOR_ID = 'INVALID_DOCTOR_ID',
  INVALID_APPOINTMENT_TIME = 'INVALID_APPOINTMENT_TIME',
  INVALID_REASON_LENGTH = 'INVALID_REASON_LENGTH',
  UNSAFE_INPUT = 'UNSAFE_INPUT',
  DUPLICATE_SLOT = 'DUPLICATE_SLOT',
  DOCTOR_UNAVAILABLE = 'DOCTOR_UNAVAILABLE',
  INVALID_ENV_URL = 'INVALID_ENV_URL',
  SECRET_IN_CLIENT_ENV = 'SECRET_IN_CLIENT_ENV',
}

export interface BookingErrorPayload {
  code: BookingErrorCode;
  message: string;
  field?: string;
  httpStatus: number;
  timestamp: string;
  details?: Record<string, string | number | boolean>;
}

export class BookingDomainError extends Error {
  public readonly code: BookingErrorCode;
  public readonly field?: string;
  public readonly httpStatus: number;
  public readonly timestamp: string;
  public readonly details?: Record<string, string | number | boolean>;

  constructor(
    code: BookingErrorCode,
    message: string,
    options?: {
      field?: string;
      httpStatus?: number;
      details?: Record<string, string | number | boolean>;
    },
  ) {
    super(message);
    this.name = 'BookingDomainError';
    this.code = code;
    this.field = options?.field;
    this.httpStatus = options?.httpStatus ?? 400;
    this.timestamp = new Date().toISOString();
    this.details = options?.details;
  }

  public toJSON(): BookingErrorPayload {
    return {
      code: this.code,
      message: this.message,
      field: this.field,
      httpStatus: this.httpStatus,
      timestamp: this.timestamp,
      details: this.details,
    };
  }
}

export function isBookingDomainError(err: unknown): err is BookingDomainError {
  return err instanceof BookingDomainError;
}
