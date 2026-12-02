import { json, type RequestHandler } from '@sveltejs/kit';

export const GET: RequestHandler = async ({ locals, url }) => {
  const { user } = await locals.safeGetSession();
  if (!user) return json({ error: 'Unauthorized' }, { status: 401 });

  let query = locals.supabase
    .from('tasks')
    .select('*')
    .order('due_date', { ascending: true, nullsFirst: false })
    .order('created_at', { ascending: false });

  const status = url.searchParams.get('status');
  if (status) query = query.eq('status', status);

  const client = url.searchParams.get('client');
  if (client) query = query.eq('project_or_client', client);

  const { data, error } = await query;
  if (error) return json({ data: null, error }, { status: 400 });
  return json({ data, error: null });
};

export const POST: RequestHandler = async ({ request, locals }) => {
  const { user } = await locals.safeGetSession();
  if (!user) return json({ error: 'Unauthorized' }, { status: 401 });

  const raw = await request.json();
  const rows = (Array.isArray(raw) ? raw : [raw]).map((item) => ({
    user_id: user.id,
    title: String(item.title || '').trim(),
    status: item.status || 'todo',
    priority: item.priority || 'medium',
    tags: Array.isArray(item.tags) ? item.tags : [],
    project_or_client: item.project_or_client || null,
    requester: item.requester || null,
    source_type: item.source_type || 'manual',
    raw_source_text: item.raw_source_text || null,
    notes: item.notes ?? null,
    external_links: Array.isArray(item.external_links) ? item.external_links : [],
    start_date: item.start_date || null,
    due_date: item.due_date || null
  }));

  if (rows.some((r) => !r.title)) {
    return json({ data: null, error: { message: 'Judul tugas tidak boleh kosong.' } }, { status: 400 });
  }

  const { data, error } = await locals.supabase.from('tasks').insert(rows).select('*');
  if (error) return json({ data: null, error }, { status: 400 });
  return json({ data, error: null });
};

export const PUT: RequestHandler = async ({ request, locals }) => {
  const { user } = await locals.safeGetSession();
  if (!user) return json({ error: 'Unauthorized' }, { status: 401 });

  const { id, payload } = await request.json();
  if (!id || !payload) {
    return json({ data: null, error: { message: 'ID dan payload wajib diisi.' } }, { status: 400 });
  }

  const allowedKeys = [
    'title',
    'status',
    'priority',
    'tags',
    'project_or_client',
    'requester',
    'notes',
    'external_links',
    'start_date',
    'due_date',
    'completed_at'
  ];

  const sanitized: Record<string, unknown> = {};
  for (const key of allowedKeys) {
    if (key in payload && payload[key] !== undefined) {
      sanitized[key] = payload[key];
    }
  }

  const { data, error } = await locals.supabase
    .from('tasks')
    .update(sanitized)
    .eq('id', id)
    .eq('user_id', user.id)
    .select('*');

  if (error) return json({ data: null, error }, { status: 400 });
  return json({ data, error: null });
};

export const DELETE: RequestHandler = async ({ request, locals }) => {
  const { user } = await locals.safeGetSession();
  if (!user) return json({ error: 'Unauthorized' }, { status: 401 });

  const { type, id, ids, date } = await request.json();
  let result;

  if (type === 'single' && id) {
    result = await locals.supabase.from('tasks').delete().eq('id', id).eq('user_id', user.id);
  } else if (type === 'bulk' && Array.isArray(ids) && ids.length > 0) {
    result = await locals.supabase.from('tasks').delete().in('id', ids).eq('user_id', user.id);
  } else if (type === 'empty_archive') {
    result = await locals.supabase.from('tasks').delete().eq('status', 'archived').eq('user_id', user.id);
  } else if (type === 'by_date' && date) {
    result = await locals.supabase
      .from('tasks')
      .delete()
      .eq('status', 'archived')
      .eq('user_id', user.id)
      .lt('created_at', date);
  } else {
    return json({ data: null, error: { message: 'Parameter delete tidak valid.' } }, { status: 400 });
  }

  return json(result);
};
