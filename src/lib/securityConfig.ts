import { BookingDomainError, BookingErrorCode } from './errors.ts';
import { sanitizeExternalUrl } from './sanitization.ts';

const FORBIDDEN_SECRET_NAME_FRAGMENTS = [
  'SECRET',
  'TOKEN',
  'PASSWORD',
  'PASSCODE',
  'PRIVATE_KEY',
  'API_KEY',
  'AUTH_KEY',
  'CREDENTIAL',
  'SIGNING_KEY',
  'DATABASE_URL',
  'DB_URL',
] as const;

const FORBIDDEN_SECRET_VALUE_PATTERNS: ReadonlyArray<RegExp> = [
  /^AIza[0-9A-Za-z\-_]{16,}/,
  /^sk-[0-9A-Za-z\-_]{16,}/,
  /^ghp_[0-9A-Za-z]{20,}/,
  /^glpat-[0-9A-Za-z\-_]{16,}/,
  /^xox[baprs]-[0-9A-Za-z\-]{10,}/,
  /-----BEGIN (RSA |EC |OPENSSH )?PRIVATE KEY-----/,
];

export function isSecretLikeClientKey(key: string): boolean {
  if (!key.startsWith('VITE_')) {
    return false;
  }
  const upper = key.toUpperCase();
  return FORBIDDEN_SECRET_NAME_FRAGMENTS.some((fragment) => upper.includes(fragment));
}

export function isSecretLikeValue(value: string): boolean {
  const trimmed = value.trim();
  return FORBIDDEN_SECRET_VALUE_PATTERNS.some((pattern) => pattern.test(trimmed));
}

/**
 * Validates that no VITE_* client-exposed environment variable has a secret-like
 * key name or credential-like value, and validates VITE_API_BASE_URL when set.
 */
export function assertSafeClientEnvironment(
  env: Record<string, string | undefined>,
  mode: string,
): void {
  for (const [key, value] of Object.entries(env)) {
    if (!key.startsWith('VITE_')) {
      continue;
    }

    if (isSecretLikeClientKey(key)) {
      throw new BookingDomainError(
        BookingErrorCode.SECRET_IN_CLIENT_ENV,
        `Security policy violation: secret-like variable "${key}" must never be prefixed with VITE_ or exposed to client bundles.`,
        { field: key, httpStatus: 500 },
      );
    }

    if (typeof value === 'string' && value.length > 0 && isSecretLikeValue(value)) {
      throw new BookingDomainError(
        BookingErrorCode.SECRET_IN_CLIENT_ENV,
        `Security policy violation: "${key}" appears to contain a credential or private key.`,
        { field: key, httpStatus: 500 },
      );
    }
  }

  const apiUrl = env.VITE_API_BASE_URL;
  if (typeof apiUrl === 'string' && apiUrl.trim().length > 0) {
    sanitizeExternalUrl(apiUrl, mode, 'VITE_API_BASE_URL');
  }
}
