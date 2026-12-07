import type { RequestHandler } from '@sveltejs/kit';
import { forwardPostToWorker } from '$lib/server/workerProxy';

/** Meneruskan permintaan tes notifikasi Telegram atau Web Push ke Worker backend. */
export const POST: RequestHandler = async (event) => {
  return forwardPostToWorker(event, '/api/notifications/test');
};
