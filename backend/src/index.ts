import { Hono } from 'hono';
import { cors } from 'hono/cors';
import { createClient } from '@supabase/supabase-js';
import { callAiProvider, DEFAULT_MODELS, extractJsonObject, resolveAiConfig, transcribeAudioWithGemini } from './ai';
import { buildBriefingPrompt, buildChatSystemPrompt, buildReportPrompt, normalizeDateToTz } from './prompts';
import type {
  AiDecision,
  Bindings,
  ChatMessageRow,
  ChatRequestBody,
  ProfileRow,
  TaskRow,
  TestAiRequestBody,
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
  const supabase = createClient(c.env.SUPABASE_URL, c.env.SUPABASE_ANON_KEY, {
    global: { headers: { Authorization: `Bearer ${token}` } }
  });

  const {
    data: { user },
    error: authError
  } = await supabase.auth.getUser(token);

  if (authError || !user) {
    return { error: 'Unauthorized', status: 401 as const };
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
      plan_tier: 'byok'
    };

    const resolvedAi = resolveAiConfig(
      profile.ai_provider,
      profile.preferred_model,
      byokKey,
      c.env.GEMINI_API_KEY
    );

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

      return c.json({
        success: true,
        mode: 'briefing',
        reply: aiDecision.reply_message,
        briefing: savedBriefing,
        provider_used: resolvedAi.provider
      });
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

      return c.json({
        success: true,
        mode: 'report',
        title,
        wa_text: aiDecision.wa_text || aiDecision.reply_message,
        email_text: aiDecision.email_text || aiDecision.reply_message,
        reply: aiDecision.reply_message,
        provider_used: resolvedAi.provider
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

      return c.json({
        success: true,
        mode: 'extract_preview',
        reply: aiDecision.reply_message,
        preview_tasks: previewTasks,
        action_taken: 'preview',
        provider_used: resolvedAi.provider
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

    return c.json({
      success: true,
      mode: 'chat',
      reply: aiDecision.reply_message,
      action_taken: aiDecision.action,
      affected_task_ids: affectedTaskIds,
      provider_used: resolvedAi.provider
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
    if (!c.env.GEMINI_API_KEY?.trim()) {
      return c.json(
        {
          status: 'online_with_warning',
          message: 'Hono menyala, tetapi GEMINI_API_KEY belum diset di backend.',
          error: 'GEMINI_API_KEY belum dikonfigurasi'
        },
        500
      );
    }

    const geminiUrl = `https://generativelanguage.googleapis.com/v1beta/models/${DEFAULT_MODELS.gemini}:generateContent`;

    const geminiResponse = await fetch(geminiUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-goog-api-key': c.env.GEMINI_API_KEY
      },
      body: JSON.stringify({
        contents: [{ parts: [{ text: 'Jawab dengan satu kata: OK' }] }]
      })
    });

    const geminiData = (await geminiResponse.json()) as {
      candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
      error?: { message?: string };
    };
    const aiReply = geminiData.candidates?.[0]?.content?.parts?.[0]?.text;

    if (!aiReply) {
      return c.json(
        {
          status: 'online_with_warning',
          message: 'Hono menyala, tapi tes ke Gemini gagal!',
          error: geminiData.error?.message || 'Unknown Gemini error'
        },
        500
      );
    }

    return c.json({
      status: 'online',
      message: 'Hono dan Gemini AI terhubung sempurna!',
      ai_test_response: aiReply.trim(),
      timestamp: new Date().toISOString()
    });
  } catch (error: unknown) {
    return c.json(
      {
        status: 'offline',
        message: 'Gagal melakukan tes ping ke Gemini AI',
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
    const resolved = resolveAiConfig(
      body.ai_provider,
      body.preferred_model,
      auth.byokKey,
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

    const geminiKey =
      (body.ai_provider === 'gemini' && auth.byokKey?.trim()) || c.env.GEMINI_API_KEY?.trim();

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

    return c.json({ success: true, transcript });
  } catch (error: unknown) {
    return c.json({ success: false, error: getErrorMessage(error) }, 500);
  }
});

export default app;
