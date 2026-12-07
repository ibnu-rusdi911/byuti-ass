import { createClient } from '@supabase/supabase-js';
import { callAiProvider, DEFAULT_MODELS, extractJsonObject } from './ai';
import { sendTelegramMessage, sendWebPushNotification, summarizeNotificationBody } from './notifications';
import { buildBriefingPrompt } from './prompts';
import type { AiDecision, Bindings, ProfileRow, PushSubscriptionRow, TaskRow } from './types';

export function getLocalDateAndMinutes(now: Date, timeZone = 'Asia/Jakarta'): {
  dateStr: string;
  minutesOfDay: number;
} {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false
  }).formatToParts(now);

  const get = (type: Intl.DateTimeFormatPartTypes) => parts.find((p) => p.type === type)?.value || '00';
  const rawHour = Number(get('hour'));
  const hour = rawHour === 24 ? 0 : rawHour;
  const minute = Number(get('minute'));

  return {
    dateStr: `${get('year')}-${get('month')}-${get('day')}`,
    minutesOfDay: hour * 60 + minute
  };
}

export function parseTimeToMinutes(timeStr: string | null | undefined): number | null {
  if (!timeStr) return null;
  const match = timeStr.trim().match(/^(\d{1,2}):(\d{2})(?::\d{2})?$/);
  if (!match) return null;
  const h = Number(match[1]);
  const m = Number(match[2]);
  if (h < 0 || h > 23 || m < 0 || m > 59) return null;
  return h * 60 + m;
}

/**
 * Menentukan apakah briefing terjadwal harus dijalankan pada tick Cron saat ini.
 * Menggunakan jendela 60 menit setelah jam target agar toleran terhadap keterlambatan Cron,
 * sekaligus menolak eksekusi ganda di tanggal lokal yang sama.
 */
export function shouldTriggerBriefing(params: {
  nowMinutes: number;
  targetTime: string | null | undefined;
  lastSentDate: string | null | undefined;
  todayDate: string;
  windowMinutes?: number;
}): boolean {
  if (params.lastSentDate === params.todayDate) return false;
  const targetMinutes = parseTimeToMinutes(params.targetTime);
  if (targetMinutes === null) return false;
  const windowSize = params.windowMinutes ?? 60;
  return params.nowMinutes >= targetMinutes && params.nowMinutes < targetMinutes + windowSize;
}

export interface CronRunSummary {
  checkedProfiles: number;
  briefingsGenerated: number;
  telegramSent: number;
  webPushSent: number;
  expiredSubscriptionsRemoved: number;
  errors: string[];
}

export async function runScheduledBriefings(env: Bindings, now = new Date()): Promise<CronRunSummary> {
  const summary: CronRunSummary = {
    checkedProfiles: 0,
    briefingsGenerated: 0,
    telegramSent: 0,
    webPushSent: 0,
    expiredSubscriptionsRemoved: 0,
    errors: []
  };

  const serviceRoleKey = env.SUPABASE_SERVICE_ROLE_KEY?.trim();
  const geminiApiKey = env.GEMINI_API_KEY?.trim();
  if (!serviceRoleKey || !env.SUPABASE_URL?.trim() || !geminiApiKey) {
    summary.errors.push('Cron dilewati: SUPABASE_SERVICE_ROLE_KEY, SUPABASE_URL, atau GEMINI_API_KEY belum diset.');
    return summary;
  }

  const admin = createClient(env.SUPABASE_URL, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false }
  });

  const { data: profilesData, error: profilesError } = await admin
    .from('profiles')
    .select('*')
    .eq('plan_tier', 'pro')
    .or('telegram_enabled.eq.true,web_push_enabled.eq.true');

  if (profilesError) {
    summary.errors.push(`Gagal memuat profiles: ${profilesError.message}`);
    return summary;
  }

  const profiles = (profilesData ?? []) as ProfileRow[];
  summary.checkedProfiles = profiles.length;
  const appUrl = env.APP_PUBLIC_URL?.trim() || 'https://hava-ai.my.id';
  const vapidSubject = env.VAPID_SUBJECT?.trim() || 'mailto:admin@hava-ai.my.id';

  for (const profile of profiles) {
    const tz = profile.timezone || 'Asia/Jakarta';
    const { dateStr: todayDate, minutesOfDay: nowMinutes } = getLocalDateAndMinutes(now, tz);

    const dueTypes: Array<'morning_briefing' | 'evening_briefing'> = [];
    if (
      shouldTriggerBriefing({
        nowMinutes,
        targetTime: profile.morning_briefing_time,
        lastSentDate: profile.last_morning_briefing_date,
        todayDate
      })
    ) {
      dueTypes.push('morning_briefing');
    }

    if (
      shouldTriggerBriefing({
        nowMinutes,
        targetTime: profile.evening_briefing_time,
        lastSentDate: profile.last_evening_briefing_date,
        todayDate
      })
    ) {
      dueTypes.push('evening_briefing');
    }

    if (dueTypes.length === 0) continue;

    const fourteenDaysAgo = new Date(now.getTime() - 14 * 24 * 60 * 60 * 1000).toISOString();
    const { data: taskRows } = await admin
      .from('tasks')
      .select('*')
      .eq('user_id', profile.id)
      .neq('status', 'archived')
      .or(`status.neq.done,completed_at.gte.${fourteenDaysAgo}`)
      .order('due_date', { ascending: true, nullsFirst: false })
      .limit(120);

    const tasks = (taskRows ?? []) as TaskRow[];

    for (const briefingType of dueTypes) {
      try {
        const model =
          profile.ai_provider === 'gemini' && profile.preferred_model?.startsWith('gemini-')
            ? profile.preferred_model
            : DEFAULT_MODELS.gemini;

        const systemInstruction = buildBriefingPrompt({ type: briefingType, profile, tasks });
        const rawText = await callAiProvider({
          provider: 'gemini',
          model,
          apiKey: geminiApiKey,
          systemInstruction,
          userContent: `Generate ${briefingType} sekarang.`
        });

        const aiDecision = extractJsonObject<AiDecision>(rawText);
        const title =
          aiDecision.title ||
          `${briefingType === 'morning_briefing' ? 'Briefing Pagi' : 'Evaluasi Sore'} — ${profile.assistant_name}`;
        const content = aiDecision.reply_message || 'Waktunya cek prioritas tugas hari ini di Hava.';

        await admin.from('briefings').insert({
          user_id: profile.id,
          type: briefingType,
          title,
          content
        });

        const dateColumn =
          briefingType === 'morning_briefing' ? 'last_morning_briefing_date' : 'last_evening_briefing_date';
        await admin
          .from('profiles')
          .update({ [dateColumn]: todayDate })
          .eq('id', profile.id);

        summary.briefingsGenerated += 1;

        if (profile.telegram_enabled && profile.telegram_chat_id?.trim() && env.TELEGRAM_BOT_TOKEN?.trim()) {
          const tgRes = await sendTelegramMessage({
            botToken: env.TELEGRAM_BOT_TOKEN.trim(),
            chatId: profile.telegram_chat_id.trim(),
            title,
            body: content,
            appUrl
          });
          if (tgRes.ok) {
            summary.telegramSent += 1;
          } else {
            summary.errors.push(`Telegram (${profile.id}): ${tgRes.error}`);
          }
        }

        if (profile.web_push_enabled && env.VAPID_PUBLIC_KEY?.trim() && env.VAPID_PRIVATE_KEY?.trim()) {
          const { data: subRows } = await admin
            .from('push_subscriptions')
            .select('*')
            .eq('user_id', profile.id);

          const subs = (subRows ?? []) as PushSubscriptionRow[];
          const bodyPreview = summarizeNotificationBody(content);

          for (const sub of subs) {
            const pushRes = await sendWebPushNotification({
              subscription: sub,
              payload: {
                title,
                body: bodyPreview,
                url: '/',
                tag: `${briefingType}-${todayDate}`
              },
              vapidPublicKey: env.VAPID_PUBLIC_KEY.trim(),
              vapidPrivateKey: env.VAPID_PRIVATE_KEY.trim(),
              vapidSubject
            });

            if (pushRes.ok) {
              summary.webPushSent += 1;
            } else if (pushRes.expired) {
              await admin.from('push_subscriptions').delete().eq('id', sub.id);
              summary.expiredSubscriptionsRemoved += 1;
            } else {
              summary.errors.push(`WebPush (${profile.id}): ${pushRes.error}`);
            }
          }
        }
      } catch (err: unknown) {
        summary.errors.push(
          `Briefing ${briefingType} (${profile.id}): ${err instanceof Error ? err.message : 'Unknown error'}`
        );
      }
    }
  }

  return summary;
}
