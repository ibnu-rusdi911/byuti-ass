import { json, type RequestHandler } from '@sveltejs/kit';
import { env } from '$env/dynamic/private';

export const POST: RequestHandler = async ({ request, locals }) => {
  const { session, user } = await locals.safeGetSession();
  if (!user || !session?.access_token) {
    return json({ success: false, error: 'Unauthorized' }, { status: 401 });
  }

  const honoApiUrl = env.HONO_API_URL || 'http://localhost:8787';
  const byokApiKey = request.headers.get('x-byok-api-key');

  try {
    const body = await request.json();
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${session.access_token}`
    };

    if (byokApiKey && byokApiKey.trim()) {
      headers['x-byok-api-key'] = byokApiKey.trim();
    }

    const res = await fetch(`${honoApiUrl}/api/chat`, {
      method: 'POST',
      headers,
      body: JSON.stringify(body)
    });

    const data = await res.json();
    return json(data, { status: res.status });
  } catch (error) {
    console.error('Detail Error Chat Proxy:', error);
    return json({ success: false, error: 'Gagal menghubungi backend AI' }, { status: 500 });
  }
};
