import { json, type RequestHandler } from '@sveltejs/kit';

interface PushSubscriptionBody {
  endpoint?: string;
  p256dh?: string;
  auth?: string;
  user_agent?: string;
}

/** Mengambil jumlah perangkat Web Push yang terdaftar untuk user saat ini. */
export const GET: RequestHandler = async ({ locals }) => {
  const { user } = await locals.safeGetSession();
  if (!user) return json({ error: 'Unauthorized' }, { status: 401 });

  const { data, error } = await locals.supabase
    .from('push_subscriptions')
    .select('endpoint, created_at')
    .eq('user_id', user.id);

  if (error) return json({ error: error.message, count: 0 }, { status: 400 });
  return json({ count: data?.length ?? 0, subscriptions: data ?? [] });
};

/** Menyimpan subscription Web Push perangkat browser ke Supabase & mengaktifkan web_push_enabled. */
export const POST: RequestHandler = async ({ request, locals }) => {
  const { user } = await locals.safeGetSession();
  if (!user) return json({ error: 'Unauthorized' }, { status: 401 });

  const { data: profileData } = await locals.supabase
    .from('profiles')
    .select('plan_tier')
    .eq('id', user.id)
    .maybeSingle();

  if ((profileData as { plan_tier?: string } | null)?.plan_tier !== 'pro') {
    return json(
      { error: 'Web Push Notification hanya tersedia di paket Hava Pro Selamanya (Rp29.000).' },
      { status: 403 }
    );
  }

  const body = (await request.json().catch(() => null)) as PushSubscriptionBody | null;
  const endpoint = body?.endpoint?.trim() || '';
  const p256dh = body?.p256dh?.trim() || '';
  const auth = body?.auth?.trim() || '';

  if (!endpoint || !p256dh || !auth) {
    return json({ error: 'Payload subscription Web Push tidak lengkap.' }, { status: 400 });
  }

  const { error: upsertErr } = await locals.supabase
    .from('push_subscriptions')
    .upsert(
      {
        user_id: user.id,
        endpoint,
        p256dh,
        auth,
        user_agent: body?.user_agent?.slice(0, 250) || null
      },
      { onConflict: 'user_id,endpoint' }
    );

  if (upsertErr) {
    return json({ error: upsertErr.message }, { status: 400 });
  }

  const { error: profileErr } = await locals.supabase
    .from('profiles')
    .update({ web_push_enabled: true })
    .eq('id', user.id);

  if (profileErr) {
    return json({ error: profileErr.message }, { status: 400 });
  }

  const { count } = await locals.supabase
    .from('push_subscriptions')
    .select('id', { count: 'exact', head: true })
    .eq('user_id', user.id);

  return json({ success: true, count: count ?? 1 });
};

/** Menghapus subscription Web Push perangkat tertentu atau seluruh perangkat user. */
export const DELETE: RequestHandler = async ({ request, locals }) => {
  const { user } = await locals.safeGetSession();
  if (!user) return json({ error: 'Unauthorized' }, { status: 401 });

  const body = (await request.json().catch(() => ({}))) as { endpoint?: string; all?: boolean };

  let query = locals.supabase.from('push_subscriptions').delete().eq('user_id', user.id);
  if (!body.all && body.endpoint?.trim()) {
    query = query.eq('endpoint', body.endpoint.trim());
  }

  const { error: deleteErr } = await query;
  if (deleteErr) {
    return json({ error: deleteErr.message }, { status: 400 });
  }

  const { count } = await locals.supabase
    .from('push_subscriptions')
    .select('id', { count: 'exact', head: true })
    .eq('user_id', user.id);

  const remaining = count ?? 0;
  if (body.all || remaining === 0) {
    await locals.supabase
      .from('profiles')
      .update({ web_push_enabled: false })
      .eq('id', user.id);
  }

  return json({ success: true, count: remaining });
};
