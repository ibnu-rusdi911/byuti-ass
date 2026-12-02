import { json, type RequestEvent } from '@sveltejs/kit';
import { supabaseAdmin } from '$lib/server/supabase';

export async function GET({ url }: RequestEvent) {
  const taskId = url.searchParams.get('taskId');
  const { data, error } = await supabaseAdmin
    .from('task_logs')
    .select('*')
    .eq('task_id', taskId)
    .order('changed_at', { ascending: false });

  return json({ data, error });
}