import { Hono } from 'hono';
import { cors } from 'hono/cors';
import { createClient } from '@supabase/supabase-js';
import {
  callAiProvider,
  DEFAULT_MODELS,
  extractJsonObject,
  pingGeminiWithFallback,
  resolveAiConfig,
  transcribeAudioWithGemini
} from './ai';
import { buildBriefingPrompt, buildChatSystemPrompt, buildReportPrompt, normalizeDateToTz } from './prompts';
import { sendTelegramMessage, sendWebPushNotification } from './notifications';
import { runScheduledBriefings } from './scheduler';
import {
  checkBriefingQuota,
  checkChatQuota,
  fetchUserUsageSummary,
  incrementUsageCounter,
  isProPlan,
  processSociaBuzzWebhook,
  PRO_PRICE_IDR,
  redeemVoucherForUser
} from './billing';
import type {
  AiDecision,
  Bindings,
  ChatMessageRow,
  ChatRequestBody,
  ProfileRow,
  PushSubscriptionRow,
  TaskRow,
  TestAiRequestBody,
  TestNotificationRequestBody,
  TranscribeRequestBody
} from './types';

function getErrorMessage(error: unknown): string {
  if (error instanceof Error) return error.message;
  if (typeof error === 'object' && error !== null && 'message' in error) {
    return String((error as { message: unknown }).message);
  }
  return 'Unknown error';
}

const app = new Hono<{ Bindings: Bindings }>();

function createAdminSupabase(env: Bindings) {
  const serviceKey = env.SUPABASE_SERVICE_ROLE_KEY?.trim();
  const url = env.SUPABASE_URL?.trim();
  if (!serviceKey || !url) return null;
  return createClient(url, serviceKey, {
    auth: { persistSession: false, autoRefreshToken: false }
  });
}

async function authenticateRequest(c: {
  req: { header: (name: string) => string | undefined };
  env: Bindings;
}) {
  const authHeader = c.req.header('Authorization');
  if (!authHeader?.startsWith('Bearer ')) {
    return { error: 'Missing Bearer token', status: 401 as const };
  }

  const token = authHeader.slice(7).trim();
  const byokKey = c.req.header('x-byok-api-key');

  if (!c.env.SUPABASE_URL?.trim() || !c.env.SUPABASE_ANON_KEY?.trim()) {
    return {
      error: 'Konfigurasi SUPABASE_URL / SUPABASE_ANON_KEY belum lengkap di backend.',
      status: 500 as const
    };
  }

  const supabase = createClient(c.env.SUPABASE_URL, c.env.SUPABASE_ANON_KEY, {
    global: { headers: { Authorization: `Bearer ${token}` } }
  });

  const {
    data: { user },
    error: authError
  } = await supabase.auth.getUser(token);

  if (authError || !user) {
    const detail = authError?.message ? ` (${authError.message})` : '';
    return { error: `Unauthorized${detail}`, status: 401 as const };
  }

  return { supabase, user, byokKey };
}

app.use('/*', async (c, next) => {
  const allowedRaw = c.env.ALLOWED_ORIGINS?.trim();
  const allowedList = allowedRaw
    ? allowedRaw.split(',').map((o) => o.trim()).filter(Boolean)
    : [];

  const handler = cors({
    origin: (origin) => {
      if (allowedList.length === 0) return origin || '*';
      return allowedList.includes(origin) ? origin : '';
    },
    allowHeaders: ['Content-Type', 'Authorization', 'x-byok-api-key'],
    allowMethods: ['GET', 'POST', 'OPTIONS']
  });

  return handler(c, next);
});

app.post('/api/chat', async (c) => {
  try {
    const auth = await authenticateRequest(c);
    if ('error' in auth) {
      return c.json({ success: false, reply: 'Sesi login tidak valid.', error: auth.error }, auth.status);
    }
    const { supabase, user, byokKey } = auth;

    const body = await c.req.json<ChatRequestBody>();
    const mode = body.mode || 'chat';

    // Muat profile & konteks tugas user secara aman lewat RLS
    const { data: profileData } = await supabase
      .from('profiles')
      .select('*')
      .eq('id', user.id)
      .maybeSingle();

    const profile: ProfileRow = (profileData as ProfileRow | null) ?? {
      id: user.id,
      display_name: 'Bos',
      assistant_name: 'Asisten',
      timezone: 'Asia/Jakarta',
      morning_briefing_time: '07:00',
      evening_briefing_time: '17:00',
      weekly_recap_day: 5,
      custom_personality_prompt: '',
      ai_provider: 'gemini',
      preferred_model: DEFAULT_MODELS.gemini,
      plan_tier: 'free'
    };

    const isPro = isProPlan(profile.plan_tier);
    const effectiveProvider = isPro ? profile.ai_provider : 'gemini';
    const effectiveModel = isPro ? profile.preferred_model : DEFAULT_MODELS.gemini;
    const effectiveByok = isPro ? byokKey : undefined;

    const resolvedAi = resolveAiConfig(
      effectiveProvider,
      effectiveModel,
      effectiveByok,
      c.env.GEMINI_API_KEY
    );

    const adminSupabase = createAdminSupabase(c.env);
    const usageSummary = await fetchUserUsageSummary(
      adminSupabase ?? supabase,
      user.id,
      profile.plan_tier
    );
    const usingProByok = isPro && resolvedAi.usingByok;

    const fourteenDaysAgo = new Date(Date.now() - 14 * 24 * 60 * 60 * 1000).toISOString();
    const { data: taskRows } = await supabase
      .from('tasks')
      .select('*')
      .neq('status', 'archived')
      .or(`status.neq.done,completed_at.gte.${fourteenDaysAgo}`)
      .order('due_date', { ascending: true, nullsFirst: false })
      .limit(120);

    const tasks = (taskRows ?? []) as TaskRow[];

    // Mode 1: Briefing (Pagi / Sore / Mingguan)
    if (mode === 'briefing') {
      const briefingType = body.briefing_type || 'morning_briefing';
      const briefingCheck = checkBriefingQuota({
        planTier: profile.plan_tier,
        briefingType,
        morningCount: usageSummary.morning_briefing_used,
        eveningCount: usageSummary.evening_briefing_used,
        weeklyCount: usageSummary.weekly_recap_used
      });
      if (!briefingCheck.allowed) {
        return c.json(
          {
            success: false,
            code: 'QUOTA_EXCEEDED',
            reply: briefingCheck.error,
            error: briefingCheck.error
          },
          429
        );
      }

      const systemInstruction = buildBriefingPrompt({ type: briefingType, profile, tasks });
      const rawText = await callAiProvider({
        ...resolvedAi,
        systemInstruction,
        userContent: `Generate ${briefingType} sekarang.`
      });
      const aiDecision = extractJsonObject<AiDecision>(rawText);
      const title =
        aiDecision.title ||
        `${briefingType === 'morning_briefing' ? 'Briefing Pagi' : briefingType === 'evening_briefing' ? 'Evaluasi Sore' : 'Rekap Mingguan'} — ${profile.assistant_name}`;

      const { data: savedBriefing, error: briefingError } = await supabase
        .from('briefings')
        .insert({
          user_id: user.id,
          type: briefingType,
          title,
          content: aiDecision.reply_message
        })
        .select('*')
        .single();

      if (briefingError) throw briefingError;

      let nextUsage = usageSummary;
      if (adminSupabase) {
        const usageField =
          briefingType === 'morning_briefing'
            ? 'morning_briefing_count'
            : briefingType === 'evening_briefing'
              ? 'evening_briefing_count'
              : briefingType === 'weekly_recap'
                ? 'weekly_recap_count'
                : null;
        if (usageField) {
          const inc = await incrementUsageCounter(adminSupabase, user.id, usageField);
          if (inc.ok) {
            nextUsage = await fetchUserUsageSummary(adminSupabase, user.id, profile.plan_tier);
          }
        }
      }

      return c.json({
        success: true,
        mode: 'briefing',
        reply: aiDecision.reply_message,
        briefing: savedBriefing,
        provider_used: resolvedAi.provider,
        usage: nextUsage
      });
    }

    // Cek kuota chat harian untuk mode report, extract_preview, dan chat
    const chatQuota = checkChatQuota({
      planTier: profile.plan_tier,
      usingByok: usingProByok,
      currentChatCount: usageSummary.chat_used
    });
    if (!chatQuota.allowed) {
      return c.json(
        {
          success: false,
          code: 'QUOTA_EXCEEDED',
          reply: chatQuota.error,
          error: chatQuota.error
        },
        429
      );
    }

    // Mode 2: Boss / Client Report Generator
    if (mode === 'report') {
      const scope = body.report_options?.scope || 'today';
      const clientFilter = body.report_options?.client_filter?.trim();
      let filteredTasks = tasks;

      if (clientFilter) {
        const lower = clientFilter.toLowerCase();
        filteredTasks = tasks.filter(
          (t) =>
            t.project_or_client?.toLowerCase().includes(lower) ||
            t.requester?.toLowerCase().includes(lower) ||
            t.tags?.some((tag) => tag.toLowerCase().includes(lower))
        );
      }

      const systemInstruction = buildReportPrompt({
        profile,
        tasks: filteredTasks,
        scope,
        clientFilter
      });
      const rawText = await callAiProvider({
        ...resolvedAi,
        systemInstruction,
        userContent: body.message?.trim() || `Buat laporan progres scope ${scope}.`
      });
      const aiDecision = extractJsonObject<AiDecision>(rawText);
      const title = aiDecision.title || 'Laporan Progres Tugas';

      if (body.report_options?.save_to_history) {
        await supabase.from('briefings').insert({
          user_id: user.id,
          type: 'boss_report',
          title,
          content: `### Versi WhatsApp\n${aiDecision.wa_text || ''}\n\n### Versi Email\n${aiDecision.email_text || ''}`
        });
      }

      let nextUsage = usageSummary;
      if (adminSupabase && !usingProByok) {
        const inc = await incrementUsageCounter(adminSupabase, user.id, 'chat_count');
        if (inc.ok) {
          nextUsage = await fetchUserUsageSummary(adminSupabase, user.id, profile.plan_tier);
        }
      }

      return c.json({
        success: true,
        mode: 'report',
        title,
        wa_text: aiDecision.wa_text || aiDecision.reply_message,
        email_text: aiDecision.email_text || aiDecision.reply_message,
        reply: aiDecision.reply_message,
        provider_used: resolvedAi.provider,
        usage: nextUsage
      });
    }

    // Mode 3 & 4: Chat atau Extract Preview (Smart Paste)
    const userMessage = body.message?.trim();
    if (!userMessage) {
      return c.json({ success: false, reply: 'Pesan tidak boleh kosong.', error: 'Empty message' }, 400);
    }

    const { data: msgRows } = await supabase
      .from('chat_messages')
      .select('role, content, created_at')
      .order('created_at', { ascending: false })
      .limit(10);

    const recentMessages = ((msgRows ?? []) as ChatMessageRow[]).reverse();

    const promptMode = mode === 'extract_preview' ? 'extract_preview' : 'chat';
    const systemInstruction = buildChatSystemPrompt({
      profile,
      tasks,
      recentMessages,
      mode: promptMode
    });

    const rawText = await callAiProvider({
      ...resolvedAi,
      systemInstruction,
      userContent: userMessage
    });

    const aiDecision = extractJsonObject<AiDecision>(rawText);
    const taskList = aiDecision.tasks || [];
    const inputMode = body.input_mode || (promptMode === 'extract_preview' ? 'paste' : 'text');

    if (promptMode === 'extract_preview') {
      const previewTasks = taskList.map((t) => ({
        title: t.title || 'Tugas tanpa judul',
        status: t.status || 'todo',
        priority: t.priority || 'medium',
        tags: Array.isArray(t.tags) ? t.tags : [],
        project_or_client: t.project_or_client ?? null,
        requester: t.requester ?? null,
        source_type: inputMode === 'paste' ? 'wa_paste' : 'chat',
        raw_source_text: userMessage,
        start_date: normalizeDateToTz(t.start_date, profile.timezone, '09:00:00'),
        due_date: normalizeDateToTz(t.due_date, profile.timezone, '23:59:00'),
        notes: t.notes ?? null,
        external_links: Array.isArray(t.external_links)
          ? t.external_links.map((l) => (typeof l === 'string' ? { title: 'Link', url: l } : l))
          : [],
        selected: true
      }));

      await supabase.from('chat_messages').insert([
        { user_id: user.id, role: 'user', input_mode: inputMode, content: userMessage },
        {
          user_id: user.id,
          role: 'assistant',
          input_mode: 'text',
          content: aiDecision.reply_message,
          action_taken: 'preview',
          ai_provider: resolvedAi.provider
        }
      ]);

      let nextUsage = usageSummary;
      if (adminSupabase && !usingProByok) {
        const inc = await incrementUsageCounter(adminSupabase, user.id, 'chat_count');
        if (inc.ok) {
          nextUsage = await fetchUserUsageSummary(adminSupabase, user.id, profile.plan_tier);
        }
      }

      return c.json({
        success: true,
        mode: 'extract_preview',
        reply: aiDecision.reply_message,
        preview_tasks: previewTasks,
        action_taken: 'preview',
        provider_used: resolvedAi.provider,
        usage: nextUsage
      });
    }

    // Eksekusi mutasi DB untuk mode chat biasa
    const affectedTaskIds: string[] = [];

    if (aiDecision.action === 'create' && taskList.length > 0) {
      const insertPayload = taskList.map(({ id: _ignored, ...rest }) => ({
        ...rest,
        user_id: user.id,
        start_date: normalizeDateToTz(rest.start_date, profile.timezone, '09:00:00'),
        due_date: normalizeDateToTz(rest.due_date, profile.timezone, '23:59:00'),
        source_type: inputMode === 'voice' ? 'voice' : inputMode === 'paste' ? 'wa_paste' : 'chat',
        raw_source_text: inputMode === 'paste' ? userMessage : null,
        external_links: Array.isArray(rest.external_links)
          ? rest.external_links.map((l) => (typeof l === 'string' ? { title: 'Link', url: l } : l))
          : []
      }));

      const { data: inserted, error } = await supabase.from('tasks').insert(insertPayload).select('id');
      if (error) throw error;
      for (const row of inserted ?? []) affectedTaskIds.push(row.id);
    } else if ((aiDecision.action === 'update' || aiDecision.action === 'delete') && taskList.length > 0) {
      for (const task of taskList) {
        const finalStatus = aiDecision.action === 'delete' ? 'archived' : task.status;

        const rawPayload: Record<string, unknown> = {
          status: finalStatus,
          priority: task.priority,
          tags: task.tags,
          project_or_client: task.project_or_client,
          requester: task.requester,
          notes: task.notes,
          start_date:
            task.start_date !== undefined
              ? normalizeDateToTz(task.start_date, profile.timezone, '09:00:00')
              : undefined,
          due_date:
            task.due_date !== undefined
              ? normalizeDateToTz(task.due_date, profile.timezone, '23:59:00')
              : undefined,
          external_links: task.external_links
            ? task.external_links.map((l) => (typeof l === 'string' ? { title: 'Link', url: l } : l))
            : undefined
        };

        const updatePayload = Object.fromEntries(
          Object.entries(rawPayload).filter(([, value]) => value !== undefined)
        );

        if (Object.keys(updatePayload).length === 0) continue;

        let query = supabase.from('tasks').update(updatePayload).eq('user_id', user.id);

        if (task.title === 'ALL') {
          query = query.not('id', 'is', null);
        } else if (task.id && String(task.id).trim() !== '') {
          query = query.eq('id', task.id);
        } else if (task.title) {
          query = query.ilike('title', `%${task.title}%`);
        } else {
          continue;
        }

        const { data: updated, error } = await query.select('id');
        if (error) throw error;
        for (const row of updated ?? []) affectedTaskIds.push(row.id);
      }
    }

    await supabase.from('chat_messages').insert([
      { user_id: user.id, role: 'user', input_mode: inputMode, content: userMessage },
      {
        user_id: user.id,
        role: 'assistant',
        input_mode: 'text',
        content: aiDecision.reply_message,
        action_taken: aiDecision.action,
        ai_provider: resolvedAi.provider,
        affected_task_ids: affectedTaskIds
      }
    ]);

    let nextUsage = usageSummary;
    if (adminSupabase && !usingProByok) {
      const inc = await incrementUsageCounter(adminSupabase, user.id, 'chat_count');
      if (inc.ok) {
        nextUsage = await fetchUserUsageSummary(adminSupabase, user.id, profile.plan_tier);
      }
    }

    return c.json({
      success: true,
      mode: 'chat',
      reply: aiDecision.reply_message,
      action_taken: aiDecision.action,
      affected_task_ids: affectedTaskIds,
      provider_used: resolvedAi.provider,
      usage: nextUsage
    });
  } catch (error: unknown) {
    console.error('Backend Chat Error:', getErrorMessage(error));
    return c.json(
      { success: false, reply: 'Maaf bos, ada kendala saat memproses permintaan.', error: getErrorMessage(error) },
      500
    );
  }
});

// Endpoint Cek Koneksi + Test Ping ke Gemini AI
app.get('/api/ping', async (c) => {
  try {
    const geminiKey = c.env.GEMINI_API_KEY?.trim();
    if (!geminiKey) {
      return c.json(
        {
          status: 'online_with_warning',
          message: 'Hono menyala, tetapi GEMINI_API_KEY belum diset di backend.',
          error: 'GEMINI_API_KEY belum dikonfigurasi'
        },
        500
      );
    }

    const { reply, model } = await pingGeminiWithFallback(geminiKey);

    return c.json({
      status: 'online',
      message: 'Hono dan Gemini AI terhubung sempurna!',
      model,
      ai_test_response: reply,
      timestamp: new Date().toISOString()
    });
  } catch (error: unknown) {
    return c.json(
      {
        status: 'offline',
        message: 'Hono menyala, tapi tes ke Gemini gagal!',
        error: getErrorMessage(error)
      },
      500
    );
  }
});

// Endpoint Tes Koneksi API Key (BYOK / Hosted) untuk Gemini, OpenAI, Claude
app.post('/api/test-ai', async (c) => {
  try {
    const auth = await authenticateRequest(c);
    if ('error' in auth) {
      return c.json({ success: false, error: auth.error }, auth.status);
    }

    const body = await c.req.json<TestAiRequestBody>();
    const { data: profileData } = await auth.supabase
      .from('profiles')
      .select('plan_tier')
      .eq('id', auth.user.id)
      .maybeSingle();

    const isPro = isProPlan((profileData as { plan_tier?: string } | null)?.plan_tier);
    if (!isPro && (auth.byokKey?.trim() || (body.ai_provider && body.ai_provider !== 'gemini'))) {
      return c.json(
        {
          success: false,
          error: 'Fitur BYOK & pilihan provider lain hanya tersedia di Hava Pro Selamanya (Rp29.000).'
        },
        403
      );
    }

    const resolved = resolveAiConfig(
      isPro ? body.ai_provider : 'gemini',
      isPro ? body.preferred_model : DEFAULT_MODELS.gemini,
      isPro ? auth.byokKey : undefined,
      c.env.GEMINI_API_KEY
    );

    const reply = await callAiProvider({
      ...resolved,
      systemInstruction: 'Jawab sangat singkat.',
      userContent: 'Balas hanya dengan satu kata: OK',
      jsonMode: false
    });

    return c.json({
      success: true,
      provider: resolved.provider,
      model: resolved.model,
      usingByok: resolved.usingByok,
      reply: reply.trim().slice(0, 40)
    });
  } catch (error: unknown) {
    return c.json({ success: false, error: getErrorMessage(error) }, 400);
  }
});

// Endpoint Fallback Transkripsi Audio (MediaRecorder -> Gemini Multimodal)
app.post('/api/transcribe', async (c) => {
  try {
    const auth = await authenticateRequest(c);
    if ('error' in auth) {
      return c.json({ success: false, error: auth.error }, auth.status);
    }

    const body = await c.req.json<TranscribeRequestBody>();
    if (!body.audio_base64) {
      return c.json({ success: false, error: 'Data audio kosong.' }, 400);
    }

    const MAX_AUDIO_BASE64_LEN = 10 * 1024 * 1024;
    if (body.audio_base64.length > MAX_AUDIO_BASE64_LEN) {
      return c.json({ success: false, error: 'Ukuran rekaman audio terlalu besar (maks ~7 MB).' }, 413);
    }

    const { data: profileData } = await auth.supabase
      .from('profiles')
      .select('plan_tier')
      .eq('id', auth.user.id)
      .maybeSingle();

    const planTier = (profileData as { plan_tier?: string } | null)?.plan_tier || 'free';
    const isPro = isProPlan(planTier);
    const usingProByok = Boolean(isPro && body.ai_provider === 'gemini' && auth.byokKey?.trim());

    const adminSupabase = createAdminSupabase(c.env);
    const usageSummary = await fetchUserUsageSummary(adminSupabase ?? auth.supabase, auth.user.id, planTier);
    const quotaCheck = checkChatQuota({
      planTier,
      usingByok: usingProByok,
      currentChatCount: usageSummary.chat_used
    });
    if (!quotaCheck.allowed) {
      return c.json({ success: false, code: 'QUOTA_EXCEEDED', error: quotaCheck.error }, 429);
    }

    const geminiKey =
      (usingProByok && auth.byokKey?.trim()) || c.env.GEMINI_API_KEY?.trim();

    if (!geminiKey) {
      return c.json(
        { success: false, error: 'Gemini API key tidak tersedia untuk transkripsi audio.' },
        400
      );
    }

    const transcript = await transcribeAudioWithGemini({
      apiKey: geminiKey,
      base64Audio: body.audio_base64,
      mimeType: body.mime_type || 'audio/webm'
    });

    if (adminSupabase && !usingProByok) {
      await incrementUsageCounter(adminSupabase, auth.user.id, 'chat_count');
    }

    return c.json({ success: true, transcript });
  } catch (error: unknown) {
    return c.json({ success: false, error: getErrorMessage(error) }, 500);
  }
});

// Konfigurasi publik notifikasi (VAPID public key & status konfigurasi Telegram)
app.get('/api/notifications/config', (c) => {
  return c.json({
    vapidPublicKey: c.env.VAPID_PUBLIC_KEY?.trim() || '',
    telegramConfigured: Boolean(c.env.TELEGRAM_BOT_TOKEN?.trim())
  });
});

// Uji kirim notifikasi langsung ke Telegram atau perangkat Web Push user
app.post('/api/notifications/test', async (c) => {
  try {
    const auth = await authenticateRequest(c);
    if ('error' in auth) {
      return c.json({ success: false, error: auth.error }, auth.status);
    }

    const body = await c.req.json<TestNotificationRequestBody>();
    const { supabase, user } = auth;

    const { data: profileData } = await supabase
      .from('profiles')
      .select('display_name, assistant_name, telegram_chat_id, plan_tier')
      .eq('id', user.id)
      .maybeSingle();

    if (!isProPlan((profileData as { plan_tier?: string } | null)?.plan_tier)) {
      return c.json(
        {
          success: false,
          error: 'Notifikasi Proaktif (Telegram & Web Push) hanya tersedia di paket Hava Pro Selamanya (Rp29.000).'
        },
        403
      );
    }

    const assistantName = (profileData as { assistant_name?: string } | null)?.assistant_name || 'Hava';
    const displayName = (profileData as { display_name?: string } | null)?.display_name || 'Bos';
    const appUrl = c.env.APP_PUBLIC_URL?.trim() || 'https://hava-ai.my.id';

    if (body.channel === 'telegram') {
      const botToken = c.env.TELEGRAM_BOT_TOKEN?.trim();
      if (!botToken) {
        return c.json({ success: false, error: 'TELEGRAM_BOT_TOKEN belum diset di backend.' }, 400);
      }
      const chatId = (
        body.telegram_chat_id?.trim() ||
        (profileData as { telegram_chat_id?: string | null } | null)?.telegram_chat_id ||
        ''
      ).trim();
      if (!chatId) {
        return c.json({ success: false, error: 'Telegram Chat ID belum diisi.' }, 400);
      }

      const tgRes = await sendTelegramMessage({
        botToken,
        chatId,
        title: `Tes Notifikasi — ${assistantName}`,
        body: `Halo ${displayName}! Koneksi notifikasi Telegram Hava berhasil terhubung. Briefing pagi & evaluasi sore akan dikirim ke chat ini.`,
        appUrl
      });

      if (!tgRes.ok) {
        return c.json({ success: false, error: tgRes.error || 'Gagal kirim ke Telegram.' }, 400);
      }
      return c.json({ success: true, message: 'Pesan tes berhasil dikirim ke Telegram!' });
    }

    if (body.channel === 'web_push') {
      const vapidPublicKey = c.env.VAPID_PUBLIC_KEY?.trim();
      const vapidPrivateKey = c.env.VAPID_PRIVATE_KEY?.trim();
      if (!vapidPublicKey || !vapidPrivateKey) {
        return c.json({ success: false, error: 'VAPID_PUBLIC_KEY / VAPID_PRIVATE_KEY belum diset di backend.' }, 400);
      }

      const { data: subs } = await supabase.from('push_subscriptions').select('*');
      const list = (subs ?? []) as PushSubscriptionRow[];
      if (list.length === 0) {
        return c.json(
          { success: false, error: 'Belum ada perangkat Web Push terdaftar. Klik Aktifkan Push terlebih dahulu.' },
          400
        );
      }

      let sentCount = 0;
      let lastErr = '';
      const vapidSubject = c.env.VAPID_SUBJECT?.trim() || 'mailto:admin@hava-ai.my.id';

      for (const sub of list) {
        const res = await sendWebPushNotification({
          subscription: sub,
          payload: {
            title: `Tes Notifikasi — ${assistantName}`,
            body: `Halo ${displayName}! Web Push Notification di perangkat ini sudah aktif.`,
            url: '/',
            tag: 'hava-test-push'
          },
          vapidPublicKey,
          vapidPrivateKey,
          vapidSubject
        });
        if (res.ok) {
          sentCount += 1;
        } else {
          lastErr = res.error || 'Gagal mengirim Web Push';
          if (res.expired) {
            await supabase.from('push_subscriptions').delete().eq('id', sub.id);
          }
        }
      }

      if (sentCount === 0) {
        return c.json({ success: false, error: lastErr || 'Semua subscription perangkat gagal menerima push.' }, 400);
      }
      return c.json({
        success: true,
        message: `Web Push berhasil dikirim ke ${sentCount} perangkat!`
      });
    }

    return c.json({ success: false, error: 'Channel notifikasi tidak dikenal.' }, 400);
  } catch (error: unknown) {
    return c.json({ success: false, error: getErrorMessage(error) }, 500);
  }
});

// Webhook opsional Telegram: membalas Chat ID otomatis saat user mengirim /start ke bot
app.post('/api/telegram/webhook', async (c) => {
  try {
    const botToken = c.env.TELEGRAM_BOT_TOKEN?.trim();
    if (!botToken) {
      return c.json({ ok: true });
    }

    const update = (await c.req.json().catch(() => null)) as {
      message?: { chat?: { id?: number | string }; text?: string };
    } | null;

    const chatId = update?.message?.chat?.id;
    const text = update?.message?.text?.trim() || '';

    if (chatId && text.startsWith('/start')) {
      await sendTelegramMessage({
        botToken,
        chatId: String(chatId),
        title: 'Bot Hava Siap Menghubungkan',
        body: `Telegram Chat ID kamu adalah: ${chatId}\n\nSalin angka tersebut lalu tempel ke menu Pengaturan → Notifikasi Proaktif di aplikasi Hava.`,
        appUrl: c.env.APP_PUBLIC_URL?.trim() || 'https://hava-ai.my.id'
      });
    }

    return c.json({ ok: true });
  } catch {
    return c.json({ ok: true });
  }
});

// Ringkasan kuota harian & tier user (Free vs Pro Selamanya)
app.get('/api/usage', async (c) => {
  try {
    const auth = await authenticateRequest(c);
    if ('error' in auth) {
      return c.json({ success: false, error: auth.error }, auth.status);
    }

    const { data: profileData } = await auth.supabase
      .from('profiles')
      .select('plan_tier, plan_upgraded_at, plan_source')
      .eq('id', auth.user.id)
      .maybeSingle();

    const p = profileData as {
      plan_tier?: string;
      plan_upgraded_at?: string | null;
      plan_source?: string | null;
    } | null;

    const adminSupabase = createAdminSupabase(c.env);
    const usage = await fetchUserUsageSummary(
      adminSupabase ?? auth.supabase,
      auth.user.id,
      p?.plan_tier
    );

    return c.json({
      success: true,
      usage,
      plan_upgraded_at: p?.plan_upgraded_at ?? null,
      plan_source: p?.plan_source ?? null
    });
  } catch (error: unknown) {
    return c.json({ success: false, error: getErrorMessage(error) }, 500);
  }
});

// Redeem kode voucher Pro Selamanya
app.post('/api/billing/redeem', async (c) => {
  try {
    const auth = await authenticateRequest(c);
    if ('error' in auth) {
      return c.json({ success: false, error: auth.error }, auth.status);
    }

    const adminSupabase = createAdminSupabase(c.env);
    if (!adminSupabase) {
      return c.json(
        { success: false, error: 'SUPABASE_SERVICE_ROLE_KEY belum dikonfigurasi di server.' },
        500
      );
    }

    const body = (await c.req.json().catch(() => ({}))) as { code?: string };
    const result = await redeemVoucherForUser({
      adminSupabase,
      userId: auth.user.id,
      userEmail: auth.user.email ?? null,
      rawCode: body.code || ''
    });

    if (!result.ok) {
      return c.json({ success: false, error: result.error }, result.status as 400 | 404);
    }

    return c.json({ success: true, message: result.message });
  } catch (error: unknown) {
    return c.json({ success: false, error: getErrorMessage(error) }, 500);
  }
});

// Webhook SociaBuzz Tribe: aktivasi otomatis Hava Pro Selamanya jika nominal >= Rp29.000
app.post('/api/billing/sociabuzz', async (c) => {
  try {
    const expectedToken = c.env.SOCIABUZZ_WEBHOOK_TOKEN?.trim();
    if (!expectedToken) {
      return c.json(
        { ok: false, error: 'SOCIABUZZ_WEBHOOK_TOKEN belum dikonfigurasi di server.' },
        503
      );
    }

    const rawBody = (await c.req.json().catch(() => ({}))) as Record<string, unknown>;
    const headerToken =
      c.req.header('x-webhook-token') ||
      c.req.header('x-sociabuzz-token') ||
      c.req.header('authorization')?.replace(/^Bearer\s+/i, '') ||
      c.req.query('token') ||
      (typeof rawBody.webhook_token === 'string' ? rawBody.webhook_token : '') ||
      (typeof rawBody.token === 'string' ? rawBody.token : '');

    if (headerToken.trim() !== expectedToken) {
      return c.json({ ok: false, error: 'Invalid webhook token' }, 401);
    }

    const adminSupabase = createAdminSupabase(c.env);
    if (!adminSupabase) {
      return c.json({ ok: false, error: 'SUPABASE_SERVICE_ROLE_KEY belum diset.' }, 500);
    }

    const minAmount = Number(c.env.PRO_MIN_AMOUNT_IDR || PRO_PRICE_IDR) || PRO_PRICE_IDR;
    const result = await processSociaBuzzWebhook({
      adminSupabase,
      rawBody,
      minAmountIdr: minAmount
    });

    return c.json(result);
  } catch (error: unknown) {
    return c.json({ ok: false, error: getErrorMessage(error) }, 500);
  }
});

interface CronController {
  scheduledTime?: number;
  cron?: string;
}

interface CronContext {
  waitUntil(promise: Promise<unknown>): void;
}

export default {
  fetch: app.fetch,
  async scheduled(_controller: CronController, env: Bindings, ctx: CronContext) {
    ctx.waitUntil(runScheduledBriefings(env));
  }
};
