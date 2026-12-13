import { sanitizeAndValidateText, sanitizeExternalUrl } from '@/lib/sanitization';
import { assertSafeClientEnvironment } from '@/lib/securityConfig';

export type AppEnvironment = 'development' | 'staging' | 'production' | 'test';

export interface AppConfig {
  appEnv: AppEnvironment;
  hospitalName: string;
  facilityCampus: string;
  clinicTimezone: string;
  apiBaseUrl: string;
  minReasonLength: number;
  maxReasonLength: number;
  enableTimingMetrics: boolean;
}

function parsePositiveInt(raw: unknown, fallback: number): number {
  if (typeof raw !== 'string' && typeof raw !== 'number') {
    return fallback;
  }
  const parsed = Number.parseInt(String(raw), 10);
  if (!Number.isFinite(parsed) || parsed <= 0) {
    return fallback;
  }
  return parsed;
}

function normalizeEnvMode(rawMode: string | undefined): AppEnvironment {
  if (rawMode === 'staging' || rawMode === 'production' || rawMode === 'test') {
    return rawMode;
  }
  return 'development';
}

export function buildAppConfig(
  rawEnv: Record<string, string | undefined>,
  viteMode: string,
): AppConfig {
  assertSafeClientEnvironment(rawEnv, viteMode);

  const appEnv = normalizeEnvMode(rawEnv.VITE_APP_ENV ?? viteMode);
  const hospitalName = sanitizeAndValidateText(
    rawEnv.VITE_HOSPITAL_NAME ?? 'Meridian General Hospital',
    'VITE_HOSPITAL_NAME',
  );
  const facilityCampus = sanitizeAndValidateText(
    rawEnv.VITE_FACILITY_CAMPUS ?? 'Central Clinical Pavilion · Boston',
    'VITE_FACILITY_CAMPUS',
  );
  const clinicTimezone = sanitizeAndValidateText(
    rawEnv.VITE_CLINIC_TIMEZONE ?? 'America/New_York',
    'VITE_CLINIC_TIMEZONE',
  );

  const defaultApiUrl =
    appEnv === 'development' || appEnv === 'test'
      ? 'http://127.0.0.1:3000/api/v1'
      : 'https://appointments.meridiangeneral.example/api/v1';

  const apiBaseUrl = sanitizeExternalUrl(
    rawEnv.VITE_API_BASE_URL ?? defaultApiUrl,
    appEnv,
    'VITE_API_BASE_URL',
  );

  const minReasonLength = parsePositiveInt(rawEnv.VITE_MIN_REASON_LENGTH, 10);
  const maxReasonLength = Math.max(
    minReasonLength + 10,
    parsePositiveInt(rawEnv.VITE_MAX_REASON_LENGTH, 300),
  );

  const enableTimingMetrics =
    String(rawEnv.VITE_ENABLE_TIMING_METRICS ?? 'true').toLowerCase() !== 'false';

  return Object.freeze({
    appEnv,
    hospitalName,
    facilityCampus,
    clinicTimezone,
    apiBaseUrl,
    minReasonLength,
    maxReasonLength,
    enableTimingMetrics,
  });
}

let cachedConfig: AppConfig | null = null;

export function getAppConfig(): AppConfig {
  if (!cachedConfig) {
    const metaEnv = (import.meta.env ?? {}) as Record<string, string | undefined>;
    const mode = typeof metaEnv.MODE === 'string' ? metaEnv.MODE : 'development';
    cachedConfig = buildAppConfig(metaEnv, mode);
  }
  return cachedConfig;
}
