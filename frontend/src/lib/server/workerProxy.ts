import { json, type RequestEvent } from '@sveltejs/kit';
import { env } from '$env/dynamic/private';

/** Meneruskan request POST terautentikasi dari BFF SvelteKit ke Worker Hono. */
export async function forwardPostToWorker(event: RequestEvent, workerPath: string) {
  const { session, user } = await event.locals.safeGetSession();
  if (!user || !session?.access_token) {
    return json({ success: false, error: 'Unauthorized' }, { status: 401 });
  }

  const honoApiUrl = env.HONO_API_URL || 'http://localhost:8787';
  const byokApiKey = event.request.headers.get('x-byok-api-key');

  try {
    const body = await event.request.json();
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${session.access_token}`
    };

    if (byokApiKey?.trim()) {
      headers['x-byok-api-key'] = byokApiKey.trim();
    }

    const res = await fetch(`${honoApiUrl}${workerPath}`, {
      method: 'POST',
      headers,
      body: JSON.stringify(body)
    });

    const data = await res.json();
    return json(data, { status: res.status });
  } catch (error) {
    console.error(`Worker Proxy Error (${workerPath}):`, error);
    return json({ success: false, error: 'Gagal menghubungi backend AI' }, { status: 500 });
  }
}
