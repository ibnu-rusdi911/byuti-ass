import { json, type RequestHandler } from '@sveltejs/kit';

export const GET: RequestHandler = async ({ locals, url }) => {
  const { user } = await locals.safeGetSession();
  if (!user) return json({ error: 'Unauthorized' }, { status: 401 });

  const limit = Math.min(Number(url.searchParams.get('limit') || '50'), 100);
  const { data, error } = await locals.supabase
    .from('chat_messages')
    .select('*')
    .order('created_at', { ascending: false })
    .limit(limit);

  if (error) return json({ data: null, error }, { status: 400 });
  return json({ data: (data ?? []).reverse(), error: null });
};

export const POST: RequestHandler = async ({ request, locals }) => {
  const { user } = await locals.safeGetSession();
  if (!user) return json({ error: 'Unauthorized' }, { status: 401 });

  const body = await request.json();
  const { data, error } = await locals.supabase
    .from('chat_messages')
    .insert({
      user_id: user.id,
      role: body.role || 'assistant',
      input_mode: body.input_mode || 'text',
      content: String(body.content || ''),
      action_taken: body.action_taken || null,
      ai_provider: body.ai_provider || null,
      affected_task_ids: Array.isArray(body.affected_task_ids) ? body.affected_task_ids : []
    })
    .select('*')
    .single();

  if (error) return json({ data: null, error }, { status: 400 });
  return json({ data, error: null });
};

export const DELETE: RequestHandler = async ({ locals }) => {
  const { user } = await locals.safeGetSession();
  if (!user) return json({ error: 'Unauthorized' }, { status: 401 });

  const { error } = await locals.supabase.from('chat_messages').delete().eq('user_id', user.id);
  if (error) return json({ success: false, error }, { status: 400 });
  return json({ success: true });
};
