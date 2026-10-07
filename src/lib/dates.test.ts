import { describe, expect, it } from 'vitest';
import { addDays, dateKeyToDate, diffDays, isDateKey, toDateKey } from './dates';

describe('dates', () => {
  it('formats local dates with zero padding', () => {
    expect(toDateKey(new Date(2026, 0, 5, 23, 59))).toBe('2026-01-05');
    expect(toDateKey(new Date(2026, 11, 31, 0, 0))).toBe('2026-12-31');
  });

  it('adds days across months, years and leap days', () => {
    expect(addDays('2026-01-31', 1)).toBe('2026-02-01');
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
    expect(addDays('2028-02-28', 1)).toBe('2028-02-29');
    expect(addDays('2026-03-01', -1)).toBe('2026-02-28');
  });

  it('is not shifted by daylight-saving changes', () => {
    // Montréal springs forward on 2026-03-08 and falls back on 2026-11-01.
    expect(addDays('2026-03-07', 1)).toBe('2026-03-08');
    expect(addDays('2026-03-07', 2)).toBe('2026-03-09');
    expect(diffDays('2026-10-31', '2026-11-02')).toBe(2);
    expect(diffDays('2026-03-01', '2026-03-31')).toBe(30);
  });

  it('counts days in both directions', () => {
    expect(diffDays('2026-10-07', '2026-10-14')).toBe(7);
    expect(diffDays('2026-10-14', '2026-10-07')).toBe(-7);
    expect(diffDays('2026-10-07', '2026-10-07')).toBe(0);
  });

  it('round-trips through a local Date', () => {
    expect(toDateKey(dateKeyToDate('2026-03-08'))).toBe('2026-03-08');
  });

  it('validates keys', () => {
    expect(isDateKey('2026-10-07')).toBe(true);
    expect(isDateKey('2026-02-30')).toBe(false);
    expect(isDateKey('2026-1-7')).toBe(false);
    expect(isDateKey(20261007)).toBe(false);
  });
});
