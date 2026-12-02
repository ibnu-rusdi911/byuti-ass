import { json } from '@sveltejs/kit';
import { env } from '$env/dynamic/private';

export async function GET() {
  const honoApiUrl = env.HONO_API_URL || 'http://localhost:8787';
  try {
    // Server SvelteKit yang nembak ke Hono di Docker / lokal
    const res = await fetch(`${honoApiUrl}/api/ping`, {
      method: 'GET',
      headers: { 'Content-Type': 'application/json' }
    });
    const data = await res.json();

    return json(data, { status: res.status });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Unknown error';
    return json({ 
      status: 'offline', 
      message: 'Gagal menjangkau Server AI', 
      error: message 
    }, { status: 500 });
  }
}