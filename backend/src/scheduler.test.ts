import { describe, expect, it } from 'vitest';
import { getLocalDateAndMinutes, parseTimeToMinutes, shouldTriggerBriefing } from './scheduler';

describe('Cron Briefing Scheduler helpers', () => {
  it('mengonversi UTC Date ke tanggal dan menit WIB (Asia/Jakarta)', () => {
    // 2026-12-07 00:15:00Z == 2026-12-07 07:15 WIB (435 menit)
    const dt = new Date('2026-12-07T00:15:00.000Z');
    const local = getLocalDateAndMinutes(dt, 'Asia/Jakarta');
    expect(local.dateStr).toBe('2026-12-07');
    expect(local.minutesOfDay).toBe(7 * 60 + 15);
  });

  it('mem-parse format HH:MM dan HH:MM:SS dari PostgreSQL time', () => {
    expect(parseTimeToMinutes('07:00')).toBe(420);
    expect(parseTimeToMinutes('17:30:00')).toBe(1050);
    expect(parseTimeToMinutes('invalid')).toBeNull();
  });

  it('hanya memicu briefing di dalam jendela waktu target dan mencegah duplikasi di hari sama', () => {
    // Sebelum jam 07:00 -> tidak jalan
    expect(
      shouldTriggerBriefing({
        nowMinutes: 415,
        targetTime: '07:00:00',
        lastSentDate: null,
        todayDate: '2026-12-07'
      })
    ).toBe(false);

    // Jam 07:15 -> masuk jendela [07:00, 08:00) -> jalan
    expect(
      shouldTriggerBriefing({
        nowMinutes: 435,
        targetTime: '07:00:00',
        lastSentDate: '2026-12-06',
        todayDate: '2026-12-07'
      })
    ).toBe(true);

    // Sudah terkirim hari ini -> tidak jalan lagi
    expect(
      shouldTriggerBriefing({
        nowMinutes: 435,
        targetTime: '07:00:00',
        lastSentDate: '2026-12-07',
        todayDate: '2026-12-07'
      })
    ).toBe(false);

    // Lewat jendela 60 menit (jam 08:15) -> tidak jalan telat
    expect(
      shouldTriggerBriefing({
        nowMinutes: 495,
        targetTime: '07:00:00',
        lastSentDate: null,
        todayDate: '2026-12-07'
      })
    ).toBe(false);
  });
});
