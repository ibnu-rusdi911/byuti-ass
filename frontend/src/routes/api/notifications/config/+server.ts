import { json, type RequestHandler } from '@sveltejs/kit';
import { env } from '$env/dynamic/private';
import { callBackendWorker } from '$lib/server/workerProxy';

/** Mengambil konfigurasi publik notifikasi (VAPID public key & kesiapan bot Telegram). */
export const GET: RequestHandler = async (event) => {
  const { user } = await event.locals.safeGetSession();
  if (!user) return json({ error: 'Unauthorized' }, { status: 401 });

  const fallbackVapidKey = (
    env.PUBLIC_VAPID_PUBLIC_KEY ||
    event.platform?.env?.PUBLIC_VAPID_PUBLIC_KEY ||
    ''
  ).trim();

  try {
    const { status, data } = await callBackendWorker(event, '/api/notifications/config', {
      method: 'GET'
    });

    const vapidPublicKey =
      typeof data.vapidPublicKey === 'string' && data.vapidPublicKey.trim()
        ? data.vapidPublicKey.trim()
        : fallbackVapidKey;

    return json(
      {
        vapidPublicKey,
        telegramConfigured: Boolean(data.telegramConfigured)
      },
      { status: status >= 200 && status < 300 ? 200 : 200 }
    );
  } catch {
    return json({
      vapidPublicKey: fallbackVapidKey,
      telegramConfigured: false
    });
  }
};
