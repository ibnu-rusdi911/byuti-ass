import type { RequestHandler } from '@sveltejs/kit';
import { forwardPostToWorker } from '$lib/server/workerProxy';

/** Menukarkan kode voucher untuk aktivasi Hava Pro Selamanya. */
export const POST: RequestHandler = async (event) => {
  return forwardPostToWorker(event, '/api/billing/redeem');
};
