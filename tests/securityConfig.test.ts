import { describe, expect, it } from 'vitest';
import { buildAppConfig } from '@/config/env';
import { BookingDomainError, BookingErrorCode } from '@/lib/errors';
import { sanitizeExternalUrl } from '@/lib/sanitization';
import { assertSafeClientEnvironment } from '@/lib/securityConfig';

describe('Security Config & Environment URL Enforcement', () => {
  it('allows HTTPS URLs across staging and production modes', () => {
    const clean = sanitizeExternalUrl(
      'https://appointments.meridiangeneral.example/api/v1/',
      'production',
    );
    expect(clean).toBe('https://appointments.meridiangeneral.example/api/v1');
  });

  it('allows loopback HTTP only in development/test modes', () => {
    expect(sanitizeExternalUrl('http://127.0.0.1:3000/api/v1', 'development')).toBe(
      'http://127.0.0.1:3000/api/v1',
    );
    expect(sanitizeExternalUrl('http://localhost:3000/api/v1', 'test')).toBe(
      'http://localhost:3000/api/v1',
    );
  });

  it('rejects non-HTTPS URLs in staging and production modes', () => {
    for (const mode of ['staging', 'production']) {
      for (const unsafeUrl of [
        'http://appointments.meridiangeneral.example/api/v1',
        'http://127.0.0.1:3000/api/v1',
        'http://localhost:3000/api/v1',
      ]) {
        try {
          sanitizeExternalUrl(unsafeUrl, mode);
          expect.unreachable(`Expected rejection for ${unsafeUrl} in ${mode}`);
        } catch (err) {
          expect(err).toBeInstanceOf(BookingDomainError);
          expect((err as BookingDomainError).code).toBe(BookingErrorCode.INVALID_ENV_URL);
        }
      }
    }
  });

  it('rejects remote plain HTTP even in development mode', () => {
    expect(() =>
      sanitizeExternalUrl('http://remote-clinic.example/api/v1', 'development'),
    ).toThrowError(BookingDomainError);
  });

  it('rejects javascript:, data:, file:, and credential-embedded URLs', () => {
    for (const malicious of [
      'javascript:alert(1)',
      'data:text/html,<script>alert(1)</script>',
      'file:///etc/passwd',
      'https://admin:secret@appointments.example/api',
      'not-a-valid-url',
    ]) {
      expect(() => sanitizeExternalUrl(malicious, 'production')).toThrowError(BookingDomainError);
    }
  });

  it('rejects secret-like VITE_* variable names and credential values at config check', () => {
    const forbiddenKeys = [
      { VITE_API_KEY: 'public-demo' },
      { VITE_JWT_SECRET: 'something' },
      { VITE_AUTH_TOKEN: 'tok' },
      { VITE_ADMIN_PASSWORD: 'pass' },
      { VITE_DATABASE_URL: 'postgres://localhost/db' },
      { VITE_ENDPOINT: 'sk-1234567890abcdef12345678' },
      { VITE_PUBLIC_LABEL: 'AIzaSyTestCredentialKeyValue12345' },
    ];

    for (const badEnv of forbiddenKeys) {
      try {
        assertSafeClientEnvironment(badEnv, 'production');
        expect.unreachable(`Expected SECRET_IN_CLIENT_ENV for ${Object.keys(badEnv).join(',')}`);
      } catch (err) {
        expect((err as BookingDomainError).code).toBe(BookingErrorCode.SECRET_IN_CLIENT_ENV);
      }
    }
  });

  it('builds frozen externalized app configuration without exposing secrets', () => {
    const config = buildAppConfig(
      {
        VITE_APP_ENV: 'staging',
        VITE_HOSPITAL_NAME: 'Meridian General Hospital',
        VITE_API_BASE_URL: 'https://staging-appointments.meridiangeneral.example/api/v1',
        VITE_MIN_REASON_LENGTH: '12',
        VITE_MAX_REASON_LENGTH: '250',
        VITE_ENABLE_TIMING_METRICS: 'true',
      },
      'staging',
    );

    expect(Object.isFrozen(config)).toBe(true);
    expect(config.appEnv).toBe('staging');
    expect(config.minReasonLength).toBe(12);
    expect(config.maxReasonLength).toBe(250);
    expect(config.apiBaseUrl).toBe('https://staging-appointments.meridiangeneral.example/api/v1');
  });
});
