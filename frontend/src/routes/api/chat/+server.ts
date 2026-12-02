import { json, type RequestEvent } from '@sveltejs/kit';
import { HONO_API_URL } from '$env/static/private';

export async function POST({ request }: RequestEvent) {
  try {
    const body = await request.json();
    const res = await fetch(`${HONO_API_URL}/api/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body)
    });
    
    const data = await res.json();
    return json(data);
  } catch (error) {
    console.error("Detail Error Chat:", error); // <-- Tambahkan ini
    return json({ success: false, error: 'Gagal menghubungi backend AI' }, { status: 500 });
  }
}