export interface TimingSample {
  operation: string;
  durationMs: number;
  status: 'ok' | 'error';
  recordedAt: string;
}

export interface TimedOutcome<T> {
  value: T;
  sample: TimingSample;
}

function nowHighRes(): number {
  if (typeof performance !== 'undefined' && typeof performance.now === 'function') {
    return performance.now();
  }
  return Date.now();
}

export function measureSync<T>(operation: string, fn: () => T): TimedOutcome<T> {
  const start = nowHighRes();
  try {
    const value = fn();
    const durationMs = Number((nowHighRes() - start).toFixed(3));
    return {
      value,
      sample: {
        operation,
        durationMs,
        status: 'ok',
        recordedAt: new Date().toISOString(),
      },
    };
  } catch (err) {
    const durationMs = Number((nowHighRes() - start).toFixed(3));
    if (err && typeof err === 'object') {
      Object.defineProperty(err, '__timingSample', {
        value: {
          operation,
          durationMs,
          status: 'error',
          recordedAt: new Date().toISOString(),
        } satisfies TimingSample,
        enumerable: false,
        configurable: true,
      });
    }
    throw err;
  }
}

export function extractErrorTiming(err: unknown): TimingSample | undefined {
  if (err && typeof err === 'object' && '__timingSample' in err) {
    return (err as { __timingSample?: TimingSample }).__timingSample;
  }
  return undefined;
}
