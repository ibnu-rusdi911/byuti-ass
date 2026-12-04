import { json, type RequestHandler } from '@sveltejs/kit';
import { callBackendWorker } from '$lib/server/workerProxy';

export const GET: RequestHandler = async (event) => {
  try {
    const { status, data } = await callBackendWorker(event, '/api/ping', {
      method: 'GET',
      headers: { 'Content-Type': 'application/json' }
    });

    return json(data, { status });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Unknown error';
    return json(
      {
        status: 'offline',
        message: 'Gagal menjangkau Server AI',
        error: message
      },
      { status: 500 }
    );
  }
};
