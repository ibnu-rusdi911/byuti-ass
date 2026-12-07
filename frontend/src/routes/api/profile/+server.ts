import { json, type RequestHandler } from '@sveltejs/kit';

export const GET: RequestHandler = async ({ locals }) => {
  const { user } = await locals.safeGetSession();
  if (!user) return json({ error: 'Unauthorized' }, { status: 401 });

  const { data, error } = await locals.supabase
    .from('profiles')
    .select('*')
    .eq('id', user.id)
    .single();

  if (error) return json({ data: null, error }, { status: 400 });
  return json({ data, error: null });
};

export const PUT: RequestHandler = async ({ request, locals }) => {
  const { user } = await locals.safeGetSession();
  if (!user) return json({ error: 'Unauthorized' }, { status: 401 });

  const body = await request.json();
  const allowedFields = [
    'display_name',
    'assistant_name',
    'timezone',
    'morning_briefing_time',
    'evening_briefing_time',
    'weekly_recap_day',
    'custom_personality_prompt',
    'ai_provider',
    'preferred_model',
    'ui_theme',
    'telegram_chat_id',
    'telegram_enabled',
    'web_push_enabled'
  ];

  const updatePayload: Record<string, unknown> = {};
  for (const field of allowedFields) {
    if (field in body && body[field] !== undefined) {
      updatePayload[field] = body[field];
    }
  }

  const { data, error } = await locals.supabase
    .from('profiles')
    .update(updatePayload)
    .eq('id', user.id)
    .select('*')
    .single();

  if (error) return json({ data: null, error }, { status: 400 });
  return json({ data, error: null });
};
