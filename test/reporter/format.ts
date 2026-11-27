/** Small formatting helpers for the test report. Pure functions, no I/O. */

export type RateLevel = 'good' | 'warn' | 'bad';

export interface RateThresholds {
  /** A success rate at or above this value is "good" (green). */
  good: number;
  /** A success rate at or above this value, but below `good`, is "warn" (orange). Anything lower is "bad" (red). */
  warn: number;
}

export const DEFAULT_THRESHOLDS: RateThresholds = { good: 90, warn: 50 };

/**
 * Turns milliseconds into short human text: `340ms`, `1.5s`, `50s`, `3m 7s`, `1h 2m`.
 */
export function formatDuration(ms: number): string {
  if (Math.round(ms) < 1000) {
    return `${Math.round(ms)}ms`;
  }
  if (ms < 10_000) {
    return `${(ms / 1000).toFixed(1)}s`;
  }

  const totalSeconds = Math.round(ms / 1000);
  if (totalSeconds < 60) {
    return `${totalSeconds}s`;
  }

  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  if (hours > 0) {
    return `${hours}h ${minutes}m`;
  }
  return `${minutes}m ${totalSeconds % 60}s`;
}

/**
 * Percentage of test cases that passed, cut (not rounded) to one decimal place,
 * so a run with even one failure can never display as `100.0%`.
 * Returns `undefined` when there are no test cases to measure.
 */
export function successRate(tests: number, failures: number): number | undefined {
  if (tests <= 0) {
    return undefined;
  }
  const passed = Math.max(tests - failures, 0);
  // Integer maths first, so values like 29/100 do not suffer floating point noise.
  return Math.floor((passed * 1000) / tests) / 10;
}

export function formatRate(rate: number | undefined): string {
  return rate === undefined ? 'n/a' : `${rate.toFixed(1)}%`;
}

export function rateLevel(
  rate: number,
  thresholds: RateThresholds = DEFAULT_THRESHOLDS,
): RateLevel {
  if (rate >= thresholds.good) {
    return 'good';
  }
  return rate >= thresholds.warn ? 'warn' : 'bad';
}
