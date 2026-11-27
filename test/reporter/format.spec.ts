import { formatDuration, formatRate, rateLevel, successRate } from './format.js';

describe('formatDuration', () => {
  it('shows milliseconds below one second', () => {
    expect(formatDuration(0)).toBe('0ms');
    expect(formatDuration(340)).toBe('340ms');
  });

  it('shows seconds with one decimal below ten seconds, whole seconds above', () => {
    expect(formatDuration(1500)).toBe('1.5s');
    expect(formatDuration(50_000)).toBe('50s');
  });

  it('never prints 1000ms', () => {
    expect(formatDuration(999.6)).toBe('1.0s');
  });

  it('shows minutes and seconds', () => {
    expect(formatDuration(187_000)).toBe('3m 7s');
    expect(formatDuration(59_600)).toBe('1m 0s');
  });

  it('shows hours and minutes', () => {
    expect(formatDuration(3_720_000)).toBe('1h 2m');
  });
});

describe('successRate', () => {
  it('is the share of test cases that passed', () => {
    expect(successRate(50, 4)).toBe(92);
    expect(successRate(100, 0)).toBe(100);
  });

  it('has no value when nothing ran', () => {
    expect(successRate(0, 0)).toBeUndefined();
  });

  it('cuts instead of rounding, so one failure never shows as 100%', () => {
    expect(successRate(3, 1)).toBe(66.6);
    expect(successRate(2000, 1)).toBe(99.9);
  });

  it('is not thrown off by floating point noise', () => {
    // 29 / 100 * 100 is 28.999999999999996 in floating point.
    expect(successRate(100, 71)).toBe(29);
  });

  it('never goes below zero', () => {
    expect(successRate(1, 5)).toBe(0);
  });
});

describe('formatRate', () => {
  it('always shows one decimal', () => {
    expect(formatRate(92)).toBe('92.0%');
    expect(formatRate(100)).toBe('100.0%');
  });

  it('shows n/a when there is no rate', () => {
    expect(formatRate(undefined)).toBe('n/a');
  });
});

describe('rateLevel', () => {
  it('uses green from 90%, orange from 50%, red below', () => {
    expect(rateLevel(100)).toBe('good');
    expect(rateLevel(90)).toBe('good');
    expect(rateLevel(89.9)).toBe('warn');
    expect(rateLevel(50)).toBe('warn');
    expect(rateLevel(49.9)).toBe('bad');
  });

  it('accepts custom thresholds', () => {
    expect(rateLevel(95, { good: 99, warn: 80 })).toBe('warn');
  });
});
