import { json, type RequestEvent } from '@sveltejs/kit';
import { HONO_API_URL } from '$env/static/private';

export async function GET({}: RequestEvent) {
  try {
    // Server SvelteKit yang nembak ke Hono di Docker
    const res = await fetch(`${HONO_API_URL}/api/ping`, {
      method: 'GET',
      headers: { 'Content-Type': 'application/json' }
    });
    const data = await res.json();

    return json(data);
  } catch (error: any) {
    return json({ 
      status: 'offline', 
      message: 'Gagal menjangkau Server AI', 
      error: error.message 
    }, { status: 500 });
  }
}