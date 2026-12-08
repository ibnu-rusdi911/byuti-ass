import { json, type RequestEvent } from '@sveltejs/kit';
import { dev } from '$app/environment';
import { env } from '$env/dynamic/private';

/** Memanggil Worker backend lewat Cloudflare Service Binding (produksi) atau HTTP URL lokal (Docker/dev). */
export async function callBackendWorker(
  event: RequestEvent,
  workerPath: string,
  init: RequestInit
): Promise<{ status: number; data: Record<string, unknown> }> {
  const binding = !dev ? event.platform?.env?.BACKEND : undefined;
  let res: Response;

  if (binding) {
    res = await binding.fetch(`https://hava-backend${workerPath}`, init);
  } else {
    const rawBaseUrl = env.HONO_API_URL || event.platform?.env?.HONO_API_URL || 'http://localhost:8787';
    const baseUrl = rawBaseUrl.replace(/\/+$/, '');
    res = await fetch(`${baseUrl}${workerPath}`, init);
  }

  const rawText = await res.text();
  try {
    const parsed = JSON.parse(rawText) as Record<string, unknown>;
    return { status: res.status, data: parsed };
  } catch {
    return {
      status: res.ok ? 502 : res.status,
      data: {
        success: false,
        status: 'offline',
        error: `Respons backend bukan JSON (${res.status}): ${rawText.slice(0, 160)}`
      }
    };
  }
}

/** Meneruskan request POST terautentikasi dari BFF SvelteKit ke Worker Hono. */
export async function forwardPostToWorker(event: RequestEvent, workerPath: string) {
  const { session, user } = await event.locals.safeGetSession();
  if (!user || !session?.access_token) {
    return json(
      { success: false, error: 'Sesi login berakhir, silakan muat ulang halaman lalu coba lagi.' },
      { status: 401 }
    );
  }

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

    const { status, data } = await callBackendWorker(event, workerPath, {
      method: 'POST',
      headers,
      body: JSON.stringify(body)
    });

    return json(data, { status });
  } catch (error) {
    console.error(`Worker Proxy Error (${workerPath}):`, error);
    return json({ success: false, error: 'Gagal menghubungi backend AI' }, { status: 500 });
  }
}
