import { describe, expect, it, vi } from 'vitest';

import { formatClockTime, formatDateTime, formatTimeLeft } from './dateTime';

const labels = {
  day: 'd',
  hour: 'h',
  minute: 'm',
  now: 'Now',
};

describe('dateTime', () => {
  it('formats overdue timestamps as now', () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-03-18T10:00:00.000Z'));

    expect(formatTimeLeft(Date.now() - 1_000, labels)).toBe('Now');

    vi.useRealTimers();
  });

  it('formats day and hour deltas', () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-03-18T10:00:00.000Z'));

    expect(
      formatTimeLeft(
        Date.now() + (2 * 24 * 60 * 60 + 5 * 60 * 60) * 1000,
        labels
      )
    ).toBe('2d 5h');

    vi.useRealTimers();
  });

  it('formats hour and minute deltas', () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-03-18T10:00:00.000Z'));

    expect(formatTimeLeft(Date.now() + (3 * 60 + 15) * 60 * 1000, labels)).toBe(
      '3h 15m'
    );

    vi.useRealTimers();
  });

  it('reuses cached Intl.DateTimeFormat instances across repeated calls', () => {
    const RealDateTimeFormat = Intl.DateTimeFormat;
    const spy = vi
      .spyOn(Intl, 'DateTimeFormat')
      .mockImplementation(function (this: unknown, ...args: Parameters<typeof Intl.DateTimeFormat>) {
        return new RealDateTimeFormat(...args);
      } as unknown as typeof Intl.DateTimeFormat);
    const timestamp = Date.parse('2026-06-15T14:30:00.000Z');

    const firstDateTime = formatDateTime(timestamp, 'en-US');
    const secondDateTime = formatDateTime(timestamp + 60_000, 'en-US');
    const firstClock = formatClockTime(timestamp, 'en-US');
    const secondClock = formatClockTime(timestamp + 60_000, 'en-US');

    expect(firstDateTime).toBeTruthy();
    expect(secondDateTime).toBeTruthy();
    expect(firstClock).toBeTruthy();
    expect(secondClock).toBeTruthy();
    expect(spy).toHaveBeenCalledTimes(2);

    spy.mockRestore();
  });
});
