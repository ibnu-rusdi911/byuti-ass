import { describe, expect, it } from 'vitest';
import { formatDateTimeTz, fromTzDateTimeInput, toTzDateTimeInput } from './datetime';

describe('datetime utilities (WIB / Asia/Jakarta)', () => {
  it('mengonversi UTC ISO dari database menjadi jam WIB untuk datetime-local input', () => {
    expect(toTzDateTimeInput('2026-12-03T08:00:00.000Z', 'Asia/Jakarta')).toBe('2026-12-03T15:00');
    expect(toTzDateTimeInput('2026-12-03T15:00:00+07:00', 'Asia/Jakarta')).toBe('2026-12-03T15:00');
  });

  it('mengonversi nilai datetime-local menjadi ISO dengan offset +07:00', () => {
    expect(fromTzDateTimeInput('2026-12-03T15:00', 'Asia/Jakarta')).toBe(
      '2026-12-03T15:00:00+07:00'
    );
    expect(fromTzDateTimeInput('', 'Asia/Jakarta')).toBeNull();
  });

  it('memformat tampilan tanggal dalam zona waktu WIB', () => {
    const formatted = formatDateTimeTz('2026-12-03T08:00:00.000Z', 'Asia/Jakarta', true);
    expect(formatted).toContain('WIB');
    expect(formatted).toMatch(/15[.:]00/);
  });
});
