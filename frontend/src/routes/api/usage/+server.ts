import { json, type RequestHandler } from '@sveltejs/kit';
import { callBackendWorker } from '$lib/server/workerProxy';

/** Mengambil ringkasan kuota harian (WIB) & status tier Free/Pro user saat ini. */
export const GET: RequestHandler = async (event) => {
  const { session, user } = await event.locals.safeGetSession();
  if (!user || !session?.access_token) {
    return json({ success: false, error: 'Unauthorized' }, { status: 401 });
  }

  try {
    const { status, data } = await callBackendWorker(event, '/api/usage', {
      method: 'GET',
      headers: {
        Authorization: `Bearer ${session.access_token}`
      }
    });
    return json(data, { status });
  } catch {
    return json({ success: false, error: 'Gagal memuat ringkasan kuota.' }, { status: 500 });
  }
};
