import { BookingDomainError, BookingErrorCode } from './errors.ts';

const CONTROL_CHARS_REGEX = /[\u0000-\u001F\u007F]/g;
const HTML_ANGLE_BRACKET_REGEX = /[<>]/;
const UNSAFE_URL_SCHEME_REGEX = /^(javascript|data|vbscript|file):/i;

/**
 * Strips ASCII control characters (0x00-0x1F, 0x7F) and trims outer whitespace.
 */
export function stripControlCharacters(raw: string): string {
  return raw.replace(CONTROL_CHARS_REGEX, '').trim();
}

/**
 * Rejects any input containing HTML angle brackets ('<' or '>') to prevent
 * markup injection before rendering or submission.
 */
export function assertNoHtmlAngleBrackets(value: string, field: string): string {
  if (HTML_ANGLE_BRACKET_REGEX.test(value)) {
    throw new BookingDomainError(
      BookingErrorCode.UNSAFE_INPUT,
      `Field "${field}" cannot contain HTML angle brackets (< or >).`,
      {
        field,
        httpStatus: 422,
        details: { rejectedPattern: 'HTML_ANGLE_BRACKETS' },
      },
    );
  }
  return value;
}

/**
 * Strips control characters, collapses repeated internal whitespace, and
 * rejects HTML angle brackets.
 */
export function sanitizeAndValidateText(raw: unknown, field: string): string {
  if (typeof raw !== 'string') {
    throw new BookingDomainError(
      BookingErrorCode.UNSAFE_INPUT,
      `Field "${field}" must be a valid text value.`,
      { field, httpStatus: 400 },
    );
  }

  const stripped = stripControlCharacters(raw).replace(/\s+/g, ' ');
  return assertNoHtmlAngleBrackets(stripped, field);
}

export function isLocalLoopbackHost(hostname: string): boolean {
  const normalized = hostname.toLowerCase();
  return (
    normalized === 'localhost' ||
    normalized === '127.0.0.1' ||
    normalized === '[::1]' ||
    normalized === '::1'
  );
}

/**
 * Enforces safe HTTPS URLs outside local development environments.
 * Blocks javascript:/data:/vbscript:/file: schemes, embedded credentials,
 * and remote plain HTTP endpoints.
 */
export function sanitizeExternalUrl(
  rawUrl: string,
  mode: string,
  field = 'VITE_API_BASE_URL',
): string {
  const cleaned = stripControlCharacters(rawUrl);

  if (!cleaned) {
    throw new BookingDomainError(
      BookingErrorCode.INVALID_ENV_URL,
      `${field} must not be empty.`,
      { field, httpStatus: 500 },
    );
  }

  if (UNSAFE_URL_SCHEME_REGEX.test(cleaned)) {
    throw new BookingDomainError(
      BookingErrorCode.INVALID_ENV_URL,
      `${field} uses a forbidden URL scheme.`,
      { field, httpStatus: 500 },
    );
  }

  let parsed: URL;
  try {
    parsed = new URL(cleaned);
  } catch {
    throw new BookingDomainError(
      BookingErrorCode.INVALID_ENV_URL,
      `${field} is not a valid absolute URL.`,
      { field, httpStatus: 500 },
    );
  }

  if (parsed.username || parsed.password) {
    throw new BookingDomainError(
      BookingErrorCode.INVALID_ENV_URL,
      `${field} must not embed credentials in the URL.`,
      { field, httpStatus: 500 },
    );
  }

  const normalizedMode = mode.toLowerCase();
  const allowsLocalHttp = normalizedMode === 'development' || normalizedMode === 'test';

  if (parsed.protocol === 'https:') {
    return parsed.toString().replace(/\/$/, '');
  }

  if (parsed.protocol === 'http:' && allowsLocalHttp && isLocalLoopbackHost(parsed.hostname)) {
    return parsed.toString().replace(/\/$/, '');
  }

  throw new BookingDomainError(
    BookingErrorCode.INVALID_ENV_URL,
    `${field} must use HTTPS in "${normalizedMode}" mode (non-HTTPS URL "${parsed.origin}" rejected).`,
    {
      field,
      httpStatus: 500,
      details: { mode: normalizedMode, protocol: parsed.protocol },
    },
  );
}
