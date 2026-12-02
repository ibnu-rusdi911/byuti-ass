import { json, type RequestEvent } from '@sveltejs/kit';
import { supabaseAdmin } from '$lib/server/supabase';

export async function GET() {
  const { data, error } = await supabaseAdmin
    .from('tasks')
    .select('*')
    .order('due_date', { ascending: true });
  return json({ data, error });
}

export async function POST({ request }: RequestEvent) {
  const payload = await request.json();
  const { data, error } = await supabaseAdmin.from('tasks').insert([payload]);
  return json({ data, error });
}

export async function PUT({ request }: RequestEvent) {
  const { id, payload } = await request.json();
  const { data, error } = await supabaseAdmin.from('tasks').update(payload).eq('id', id);
  return json({ data, error });
}

export async function DELETE({ request }: RequestEvent) {
  const { type, id, ids, date } = await request.json();
  let result;

  if (type === 'single') {
    result = await supabaseAdmin.from('tasks').delete().eq('id', id);
  } else if (type === 'bulk') {
    result = await supabaseAdmin.from('tasks').delete().in('id', ids);
  } else if (type === 'empty_archive') {
    result = await supabaseAdmin.from('tasks').delete().eq('status', 'archived');
  } else if (type === 'by_date') {
    result = await supabaseAdmin.from('tasks').delete().eq('status', 'archived').lt('created_at', date);
  }

  return json(result);
}