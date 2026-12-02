import { json, type RequestEvent } from '@sveltejs/kit';
import { env } from '$env/dynamic/private';

export async function POST({ request }: RequestEvent) {
  const honoApiUrl = env.HONO_API_URL || 'http://localhost:8787';
  try {
    const body = await request.json();
    const res = await fetch(`${honoApiUrl}/api/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body)
    });
    
    const data = await res.json();
    return json(data, { status: res.status });
  } catch (error) {
    console.error("Detail Error Chat:", error);
    return json({ success: false, error: 'Gagal menghubungi backend AI' }, { status: 500 });
  }
}