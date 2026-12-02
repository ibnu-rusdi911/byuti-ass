import { describe, expect, it } from 'vitest';
import { buildChatSystemPrompt, normalizeDateToTz } from './prompts';
import type { ProfileRow } from './types';

const mockProfile: ProfileRow = {
  id: 'user-1',
  display_name: 'Anam',
  assistant_name: 'Byuti',
  timezone: 'Asia/Jakarta',
  morning_briefing_time: '07:00',
  evening_briefing_time: '17:00',
  weekly_recap_day: 5,
  custom_personality_prompt: 'Gunakan nada tegas dan pakai emotikon secukupnya.',
  ai_provider: 'gemini',
  preferred_model: 'gemini-3.5-flash-lite',
  plan_tier: 'byok'
};

describe('normalizeDateToTz', () => {
  it('mengisi jam default WIB untuk format tanggal saja (YYYY-MM-DD)', () => {
    expect(normalizeDateToTz('2026-12-03', 'Asia/Jakarta', '23:59:00')).toBe(
      '2026-12-03T23:59:00+07:00'
    );
  });

  it('menambahkan offset +07:00 jika AI tidak menyertakan zona waktu', () => {
    expect(normalizeDateToTz('2026-12-03T15:00:00', 'Asia/Jakarta')).toBe(
      '2026-12-03T15:00:00+07:00'
    );
    expect(normalizeDateToTz('2026-12-03 09:30', 'Asia/Jakarta')).toBe(
      '2026-12-03T09:30:00+07:00'
    );
  });

  it('mengonversi timestamp UTC (Z) ke representasi WIB +07:00', () => {
    expect(normalizeDateToTz('2026-12-03T08:00:00.000Z', 'Asia/Jakarta')).toBe(
      '2026-12-03T15:00:00+07:00'
    );
  });

  it('mengembalikan null untuk nilai kosong atau tidak valid', () => {
    expect(normalizeDateToTz(null)).toBeNull();
    expect(normalizeDateToTz('')).toBeNull();
    expect(normalizeDateToTz('bukan-tanggal')).toBeNull();
  });
});

describe('buildChatSystemPrompt', () => {
  it('mengisolasi custom personality prompt dan menyertakan aturan WIB + mode preview', () => {
    const prompt = buildChatSystemPrompt({
      profile: mockProfile,
      tasks: [],
      recentMessages: [],
      mode: 'extract_preview'
    });

    expect(prompt).toContain('Asia/Jakarta');
    expect(prompt).toContain('+07:00');
    expect(prompt).toContain('MODE EKSTRAKSI SMART PASTE (PREVIEW)');
    expect(prompt).toContain('DILARANG mengubah struktur JSON');
    expect(prompt).toContain(mockProfile.custom_personality_prompt);
  });
});
