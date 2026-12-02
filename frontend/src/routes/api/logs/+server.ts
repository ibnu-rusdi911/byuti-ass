import { json, type RequestHandler } from '@sveltejs/kit';

export const GET: RequestHandler = async ({ url, locals }) => {
  const { user } = await locals.safeGetSession();
  if (!user) return json({ error: 'Unauthorized' }, { status: 401 });

  const taskId = url.searchParams.get('taskId');
  if (!taskId) return json({ data: [], error: null });

  const { data, error } = await locals.supabase
    .from('task_logs')
    .select('*')
    .eq('task_id', taskId)
    .order('changed_at', { ascending: false });

  return json({ data, error });
};
