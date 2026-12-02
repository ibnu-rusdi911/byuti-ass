import { json, type RequestHandler } from '@sveltejs/kit';

export const GET: RequestHandler = async ({ locals }) => {
  const { user } = await locals.safeGetSession();
  if (!user) return json({ error: 'Unauthorized' }, { status: 401 });

  const { data, error } = await locals.supabase
    .from('briefings')
    .select('*')
    .order('created_at', { ascending: false })
    .limit(50);

  if (error) return json({ data: null, error }, { status: 400 });
  return json({ data, error: null });
};

export const PATCH: RequestHandler = async ({ request, locals }) => {
  const { user } = await locals.safeGetSession();
  if (!user) return json({ error: 'Unauthorized' }, { status: 401 });

  const body = await request.json();
  if (body.all) {
    const { error } = await locals.supabase
      .from('briefings')
      .update({ is_read: true })
      .eq('user_id', user.id)
      .eq('is_read', false);
    if (error) return json({ success: false, error }, { status: 400 });
    return json({ success: true });
  }

  if (body.id) {
    const { error } = await locals.supabase
      .from('briefings')
      .update({ is_read: true })
      .eq('id', body.id)
      .eq('user_id', user.id);
    if (error) return json({ success: false, error }, { status: 400 });
    return json({ success: true });
  }

  return json({ success: false, error: { message: 'Parameter tidak valid.' } }, { status: 400 });
};

export const DELETE: RequestHandler = async ({ request, locals }) => {
  const { user } = await locals.safeGetSession();
  if (!user) return json({ error: 'Unauthorized' }, { status: 401 });

  const { type, id, ids } = await request.json();
  let res;

  if (type === 'single' && id) {
    res = await locals.supabase.from('briefings').delete().eq('id', id).eq('user_id', user.id);
  } else if (type === 'bulk' && Array.isArray(ids) && ids.length > 0) {
    res = await locals.supabase.from('briefings').delete().in('id', ids).eq('user_id', user.id);
  } else if (type === 'all') {
    res = await locals.supabase.from('briefings').delete().eq('user_id', user.id);
  } else {
    return json({ success: false, error: { message: 'Parameter delete tidak valid.' } }, { status: 400 });
  }

  if (res.error) return json({ success: false, error: res.error }, { status: 400 });
  return json({ success: true });
};
