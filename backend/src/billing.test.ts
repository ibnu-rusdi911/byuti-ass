import { describe, expect, it } from 'vitest';
import {
  checkBriefingQuota,
  checkChatQuota,
  FREE_DAILY_CHAT_LIMIT,
  getDailyChatLimit,
  getWibDateInfo,
  isProPlan,
  normalizePlanTier,
  normalizeVoucherCode,
  parseSociaBuzzPayload,
  PRO_DAILY_CHAT_LIMIT
} from './billing';

describe('billing plan & quota rules', () => {
  it('memetakan plan_tier ke free atau pro (legacy byok dianggap free)', () => {
    expect(isProPlan('pro')).toBe(true);
    expect(isProPlan('free')).toBe(false);
    expect(isProPlan('byok')).toBe(false);
    expect(normalizePlanTier('byok')).toBe('free');
    expect(normalizePlanTier('pro')).toBe('pro');
    expect(getDailyChatLimit('free')).toBe(FREE_DAILY_CHAT_LIMIT);
    expect(getDailyChatLimit('pro')).toBe(PRO_DAILY_CHAT_LIMIT);
  });

  it('membatasi Free pada 21 chat/hari dan Pro pada 100 chat/hari (server key) atau unlimited jika BYOK', () => {
    expect(checkChatQuota({ planTier: 'free', usingByok: false, currentChatCount: 20 })).toEqual({
      allowed: true,
      limit: 21,
      remaining: 1
    });

    const blockedFree = checkChatQuota({ planTier: 'free', usingByok: false, currentChatCount: 21 });
    expect(blockedFree.allowed).toBe(false);
    expect(blockedFree.remaining).toBe(0);
    expect(blockedFree.error).toContain('21/21');

    // Pro memakai server key dibatasi fair-use 100/hari
    expect(checkChatQuota({ planTier: 'pro', usingByok: false, currentChatCount: 99 }).allowed).toBe(true);
    expect(checkChatQuota({ planTier: 'pro', usingByok: false, currentChatCount: 100 }).allowed).toBe(false);

    // Pro memakai BYOK selalu unlimited
    expect(checkChatQuota({ planTier: 'pro', usingByok: true, currentChatCount: 500 })).toEqual({
      allowed: true,
      limit: null,
      remaining: null
    });
  });

  it('membatasi briefing Free pada 1x pagi, 1x sore, 1x mingguan, sementara Pro bebas', () => {
    expect(
      checkBriefingQuota({
        planTier: 'free',
        briefingType: 'morning_briefing',
        morningCount: 0,
        eveningCount: 0,
        weeklyCount: 0
      }).allowed
    ).toBe(true);

    expect(
      checkBriefingQuota({
        planTier: 'free',
        briefingType: 'morning_briefing',
        morningCount: 1,
        eveningCount: 0,
        weeklyCount: 0
      }).allowed
    ).toBe(false);

    expect(
      checkBriefingQuota({
        planTier: 'free',
        briefingType: 'evening_briefing',
        morningCount: 1,
        eveningCount: 1,
        weeklyCount: 0
      }).allowed
    ).toBe(false);

    expect(
      checkBriefingQuota({
        planTier: 'free',
        briefingType: 'weekly_recap',
        morningCount: 0,
        eveningCount: 0,
        weeklyCount: 1
      }).allowed
    ).toBe(false);

    expect(
      checkBriefingQuota({
        planTier: 'pro',
        briefingType: 'morning_briefing',
        morningCount: 5,
        eveningCount: 5,
        weeklyCount: 5
      }).allowed
    ).toBe(true);
  });

  it('menghitung tanggal WIB dan awal minggu (Senin) dengan benar', () => {
    // 2026-12-07 17:30 UTC = 2026-12-08 00:30 WIB (Selasa)
    const info = getWibDateInfo(new Date('2026-12-07T17:30:00Z'));
    expect(info.dateKey).toBe('2026-12-08');
    expect(info.dayOfWeek).toBe(2);
    expect(info.weekStartDateKey).toBe('2026-12-07');
  });

  it('menormalisasi kode voucher dan mem-parse payload SociaBuzz webhook', () => {
    expect(normalizeVoucherCode('  hava-pro-01  ')).toBe('HAVA-PRO-01');

    const parsed = parseSociaBuzzPayload({
      id: 'sb_12345',
      email_supporter: 'Anam@Example.com ',
      amount_raw: 29000,
      currency: 'idr',
      supporter: 'Anam',
      message: 'Upgrade Pro'
    });

    expect(parsed).toEqual({
      externalId: 'sb_12345',
      email: 'anam@example.com',
      amount: 29000,
      currency: 'IDR',
      supporterName: 'Anam',
      message: 'Upgrade Pro'
    });
  });
});
