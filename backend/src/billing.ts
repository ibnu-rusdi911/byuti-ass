import type { SupabaseClient } from '@supabase/supabase-js';
import type { BriefingType } from './types';

export const FREE_DAILY_CHAT_LIMIT = 21;
export const PRO_DAILY_CHAT_LIMIT = 100;
export const PRO_PRICE_IDR = 29000;

export type EffectivePlanTier = 'free' | 'pro';

export interface UsageRow {
  user_id: string;
  usage_date: string;
  chat_count: number;
  morning_briefing_count: number;
  evening_briefing_count: number;
  weekly_recap_count: number;
}

export interface UsageSummary {
  tier: EffectivePlanTier;
  is_pro: boolean;
  chat_used: number;
  chat_limit: number;
  chat_remaining: number;
  morning_briefing_used: number;
  morning_briefing_limit: number | null;
  evening_briefing_used: number;
  evening_briefing_limit: number | null;
  weekly_recap_used: number;
  weekly_recap_limit: number | null;
  usage_date: string;
  resets_at_wib: string;
  pro_price_idr: number;
}

export function isProPlan(planTier?: string | null): boolean {
  return planTier === 'pro';
}

export function normalizePlanTier(planTier?: string | null): EffectivePlanTier {
  return isProPlan(planTier) ? 'pro' : 'free';
}

export function getDailyChatLimit(planTier?: string | null): number {
  return isProPlan(planTier) ? PRO_DAILY_CHAT_LIMIT : FREE_DAILY_CHAT_LIMIT;
}

/** Mengembalikan tanggal YYYY-MM-DD dan hari (0=Min..6=Sab) dalam zona waktu WIB (Asia/Jakarta). */
export function getWibDateInfo(now: Date = new Date()): {
  dateKey: string;
  dayOfWeek: number;
  weekStartDateKey: string;
} {
  const formatter = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Jakarta',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    weekday: 'short'
  });

  const parts = formatter.formatToParts(now);
  const year = parts.find((p) => p.type === 'year')?.value || '2026';
  const month = parts.find((p) => p.type === 'month')?.value || '01';
  const day = parts.find((p) => p.type === 'day')?.value || '01';
  const weekdayStr = parts.find((p) => p.type === 'weekday')?.value || 'Mon';

  const dayMap: Record<string, number> = {
    Sun: 0,
    Mon: 1,
    Tue: 2,
    Wed: 3,
    Thu: 4,
    Fri: 5,
    Sat: 6
  };
  const dayOfWeek = dayMap[weekdayStr] ?? 1;
  const dateKey = `${year}-${month}-${day}`;

  // Hitung tanggal Senin pada minggu berjalan (WIB) untuk batas 1x weekly recap per minggu
  const daysSinceMonday = (dayOfWeek + 6) % 7;
  const utcDate = new Date(Date.UTC(Number(year), Number(month) - 1, Number(day)));
  utcDate.setUTCDate(utcDate.getUTCDate() - daysSinceMonday);
  const weekStartDateKey = utcDate.toISOString().slice(0, 10);

  return { dateKey, dayOfWeek, weekStartDateKey };
}

export function checkChatQuota(params: {
  planTier?: string | null;
  usingByok: boolean;
  currentChatCount: number;
}): { allowed: boolean; limit: number | null; remaining: number | null; error?: string } {
  const isPro = isProPlan(params.planTier);

  // Pro dengan API key sendiri (BYOK) bebas kuota server
  if (isPro && params.usingByok) {
    return { allowed: true, limit: null, remaining: null };
  }

  const limit = getDailyChatLimit(params.planTier);
  const used = Math.max(0, params.currentChatCount);

  if (used >= limit) {
    const error = isPro
      ? `Batas fair-use AI bawaan server (${limit} chat/hari) sudah tercapai. Gunakan API key sendiri (BYOK) di Pengaturan untuk akses unlimited, atau tunggu reset 00:00 WIB.`
      : `Kuota chat gratis hari ini (${limit}/${limit}) sudah habis. Reset otomatis pukul 00:00 WIB, atau upgrade ke Pro Selamanya (Rp29.000) untuk 100 chat/hari + BYOK unlimited.`;
    return { allowed: false, limit, remaining: 0, error };
  }

  return { allowed: true, limit, remaining: Math.max(0, limit - used) };
}

export function checkBriefingQuota(params: {
  planTier?: string | null;
  briefingType: BriefingType;
  morningCount: number;
  eveningCount: number;
  weeklyCount: number;
}): { allowed: boolean; error?: string } {
  if (isProPlan(params.planTier)) {
    return { allowed: true };
  }

  if (params.briefingType === 'morning_briefing' && params.morningCount >= 1) {
    return {
      allowed: false,
      error:
        'Kuota Briefing Pagi paket Free (1x/hari) sudah terpakai hari ini. Upgrade ke Pro Selamanya (Rp29.000) untuk briefing tanpa batas + kirim otomatis ke Telegram.'
    };
  }

  if (params.briefingType === 'evening_briefing' && params.eveningCount >= 1) {
    return {
      allowed: false,
      error:
        'Kuota Evaluasi Sore paket Free (1x/hari) sudah terpakai hari ini. Upgrade ke Pro Selamanya (Rp29.000) untuk evaluasi tanpa batas + kirim otomatis ke Telegram.'
    };
  }

  if (params.briefingType === 'weekly_recap' && params.weeklyCount >= 1) {
    return {
      allowed: false,
      error:
        'Kuota Rekap Mingguan paket Free (1x/minggu) sudah terpakai minggu ini. Upgrade ke Pro Selamanya (Rp29.000) untuk akses tanpa batas.'
    };
  }

  return { allowed: true };
}

export function normalizeVoucherCode(raw: string): string {
  return raw.trim().toUpperCase().replace(/\s+/g, '');
}

export interface ParsedSociaBuzzPayload {
  externalId: string;
  email: string;
  amount: number;
  currency: string;
  supporterName: string;
  message: string;
}

export function parseSociaBuzzPayload(body: Record<string, unknown>): ParsedSociaBuzzPayload {
  const rawId = body.id ?? body.transaction_id ?? body.order_id ?? '';
  const rawEmail =
    body.email_supporter ?? body.supporter_email ?? body.email ?? body.buyer_email ?? '';
  const rawAmount = body.amount_raw ?? body.amount ?? body.total ?? 0;
  const rawCurrency = body.currency ?? 'IDR';
  const rawName = body.supporter ?? body.supporter_name ?? body.name ?? '';
  const rawMessage = body.message ?? body.note ?? '';

  const parsedAmount =
    typeof rawAmount === 'number'
      ? Math.round(rawAmount)
      : Number(String(rawAmount).replace(/[^\d]/g, '')) || 0;

  return {
    externalId: String(rawId || '').trim(),
    email: String(rawEmail || '').trim().toLowerCase(),
    amount: parsedAmount,
    currency: String(rawCurrency || 'IDR').trim().toUpperCase(),
    supporterName: String(rawName || '').trim(),
    message: String(rawMessage || '').trim()
  };
}

export async function fetchUserUsageSummary(
  supabase: SupabaseClient,
  userId: string,
  planTier?: string | null,
  now: Date = new Date()
): Promise<UsageSummary> {
  const tier = normalizePlanTier(planTier);
  const isPro = tier === 'pro';
  const { dateKey, weekStartDateKey } = getWibDateInfo(now);

  const { data: rows } = await supabase
    .from('ai_usage_daily')
    .select('usage_date, chat_count, morning_briefing_count, evening_briefing_count, weekly_recap_count')
    .eq('user_id', userId)
    .gte('usage_date', weekStartDateKey)
    .lte('usage_date', dateKey);

  const list = (rows ?? []) as Array<Partial<UsageRow>>;
  const todayRow = list.find((r) => r.usage_date === dateKey);
  const weeklyUsed = list.reduce((sum, r) => sum + Number(r.weekly_recap_count || 0), 0);

  const chatUsed = Number(todayRow?.chat_count || 0);
  const chatLimit = getDailyChatLimit(tier);

  return {
    tier,
    is_pro: isPro,
    chat_used: chatUsed,
    chat_limit: chatLimit,
    chat_remaining: Math.max(0, chatLimit - chatUsed),
    morning_briefing_used: Number(todayRow?.morning_briefing_count || 0),
    morning_briefing_limit: isPro ? null : 1,
    evening_briefing_used: Number(todayRow?.evening_briefing_count || 0),
    evening_briefing_limit: isPro ? null : 1,
    weekly_recap_used: weeklyUsed,
    weekly_recap_limit: isPro ? null : 1,
    usage_date: dateKey,
    resets_at_wib: '00:00 WIB',
    pro_price_idr: PRO_PRICE_IDR
  };
}

export async function incrementUsageCounter(
  adminSupabase: SupabaseClient,
  userId: string,
  field: 'chat_count' | 'morning_briefing_count' | 'evening_briefing_count' | 'weekly_recap_count',
  now: Date = new Date()
): Promise<{ ok: boolean; error?: string }> {
  const { dateKey } = getWibDateInfo(now);

  const { data: existing, error: selectErr } = await adminSupabase
    .from('ai_usage_daily')
    .select('chat_count, morning_briefing_count, evening_briefing_count, weekly_recap_count')
    .eq('user_id', userId)
    .eq('usage_date', dateKey)
    .maybeSingle();

  if (selectErr) {
    console.error('incrementUsageCounter select error:', selectErr.message);
    return { ok: false, error: selectErr.message };
  }

  const row = (existing as Partial<UsageRow> | null) ?? {};
  const nextPayload = {
    user_id: userId,
    usage_date: dateKey,
    chat_count: Number(row.chat_count || 0) + (field === 'chat_count' ? 1 : 0),
    morning_briefing_count:
      Number(row.morning_briefing_count || 0) + (field === 'morning_briefing_count' ? 1 : 0),
    evening_briefing_count:
      Number(row.evening_briefing_count || 0) + (field === 'evening_briefing_count' ? 1 : 0),
    weekly_recap_count:
      Number(row.weekly_recap_count || 0) + (field === 'weekly_recap_count' ? 1 : 0),
    updated_at: new Date().toISOString()
  };

  const { error: upsertErr } = await adminSupabase
    .from('ai_usage_daily')
    .upsert(nextPayload, { onConflict: 'user_id,usage_date' });

  if (upsertErr) {
    console.error('incrementUsageCounter upsert error:', upsertErr.message);
    return { ok: false, error: upsertErr.message };
  }

  return { ok: true };
}

export async function redeemVoucherForUser(params: {
  adminSupabase: SupabaseClient;
  userId: string;
  userEmail: string | null;
  rawCode: string;
}): Promise<{ ok: boolean; status: number; message?: string; error?: string }> {
  const code = normalizeVoucherCode(params.rawCode);
  if (!code || code.length < 4) {
    return { ok: false, status: 400, error: 'Masukkan kode voucher yang valid.' };
  }

  const { data: profileData } = await params.adminSupabase
    .from('profiles')
    .select('plan_tier')
    .eq('id', params.userId)
    .maybeSingle();

  if ((profileData as { plan_tier?: string } | null)?.plan_tier === 'pro') {
    return { ok: false, status: 400, error: 'Akun kamu sudah berstatus Pro Selamanya.' };
  }

  const { data: voucher, error: voucherErr } = await params.adminSupabase
    .from('vouchers')
    .select('*')
    .eq('code', code)
    .maybeSingle();

  if (voucherErr || !voucher) {
    return { ok: false, status: 404, error: 'Kode voucher tidak ditemukan.' };
  }

  const v = voucher as {
    code: string;
    plan_tier: string;
    max_uses: number;
    used_count: number;
    is_active: boolean;
    expires_at: string | null;
  };

  if (!v.is_active) {
    return { ok: false, status: 400, error: 'Kode voucher sudah tidak aktif.' };
  }
  if (v.expires_at && new Date(v.expires_at).getTime() < Date.now()) {
    return { ok: false, status: 400, error: 'Kode voucher sudah kedaluwarsa.' };
  }
  if (v.used_count >= v.max_uses) {
    return { ok: false, status: 400, error: 'Kuota pemakaian kode voucher ini sudah habis.' };
  }

  // Catat penukaran (unique(voucher_code, user_id) mencegah double redeem)
  const { error: redeemErr } = await params.adminSupabase.from('voucher_redemptions').insert({
    voucher_code: v.code,
    user_id: params.userId
  });

  if (redeemErr) {
    return { ok: false, status: 400, error: 'Kamu sudah pernah menukarkan voucher ini.' };
  }

  // Increment used_count & aktifkan Pro selamanya
  await params.adminSupabase
    .from('vouchers')
    .update({ used_count: v.used_count + 1 })
    .eq('code', v.code);

  await params.adminSupabase
    .from('profiles')
    .update({
      plan_tier: 'pro',
      plan_upgraded_at: new Date().toISOString(),
      plan_source: 'voucher'
    })
    .eq('id', params.userId);

  await params.adminSupabase.from('billing_transactions').insert({
    user_id: params.userId,
    provider: 'voucher',
    external_id: `voucher:${v.code}:${params.userId}`,
    email: params.userEmail,
    amount: 0,
    currency: 'IDR',
    status: 'completed',
    raw_payload: { code: v.code }
  });

  return {
    ok: true,
    status: 200,
    message: 'Selamat! Akun kamu berhasil di-upgrade ke Hava Pro Selamanya.'
  };
}

export async function processSociaBuzzWebhook(params: {
  adminSupabase: SupabaseClient;
  rawBody: Record<string, unknown>;
  minAmountIdr?: number;
}): Promise<{ ok: boolean; status: string; matchedUserId?: string; message: string }> {
  const parsed = parseSociaBuzzPayload(params.rawBody);
  const minAmount = params.minAmountIdr ?? PRO_PRICE_IDR;
  const externalId = parsed.externalId || `sb-${Date.now()}-${parsed.email || 'anon'}`;

  // Idempotensi: jika transaksi dengan external_id sama sudah pernah diproses, lewati
  const { data: existingTx } = await params.adminSupabase
    .from('billing_transactions')
    .select('id, status')
    .eq('external_id', externalId)
    .maybeSingle();

  if (existingTx) {
    return { ok: true, status: 'duplicate', message: 'Transaksi sudah pernah diproses.' };
  }

  if (parsed.amount < minAmount) {
    await params.adminSupabase.from('billing_transactions').insert({
      user_id: null,
      provider: 'sociabuzz',
      external_id: externalId,
      email: parsed.email || null,
      amount: parsed.amount,
      currency: parsed.currency,
      status: 'ignored',
      raw_payload: params.rawBody
    });
    return {
      ok: true,
      status: 'ignored',
      message: `Nominal Rp${parsed.amount} di bawah batas Pro (Rp${minAmount}).`
    };
  }

  // Cari user berdasarkan email Google di profiles (case-insensitive)
  let matchedUserId: string | undefined;
  if (parsed.email) {
    const { data: matchedProfile } = await params.adminSupabase
      .from('profiles')
      .select('id')
      .ilike('email', parsed.email)
      .maybeSingle();

    if (matchedProfile && (matchedProfile as { id?: string }).id) {
      matchedUserId = (matchedProfile as { id: string }).id;
    }
  }

  if (matchedUserId) {
    await params.adminSupabase
      .from('profiles')
      .update({
        plan_tier: 'pro',
        plan_upgraded_at: new Date().toISOString(),
        plan_source: 'sociabuzz'
      })
      .eq('id', matchedUserId);

    await params.adminSupabase.from('billing_transactions').insert({
      user_id: matchedUserId,
      provider: 'sociabuzz',
      external_id: externalId,
      email: parsed.email || null,
      amount: parsed.amount,
      currency: parsed.currency,
      status: 'completed',
      raw_payload: params.rawBody
    });

    return {
      ok: true,
      status: 'completed',
      matchedUserId,
      message: `Akun ${parsed.email} berhasil di-upgrade ke Pro Selamanya.`
    };
  }

  // Email belum terdaftar / berbeda dengan email Google login → catat untuk dibantu via voucher
  await params.adminSupabase.from('billing_transactions').insert({
    user_id: null,
    provider: 'sociabuzz',
    external_id: externalId,
    email: parsed.email || null,
    amount: parsed.amount,
    currency: parsed.currency,
    status: 'unmatched_email',
    raw_payload: params.rawBody
  });

  return {
    ok: true,
    status: 'unmatched_email',
    message: `Transaksi dicatat, namun email "${parsed.email}" belum cocok dengan akun Hava.`
  };
}
