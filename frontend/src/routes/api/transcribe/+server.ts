import type { RequestHandler } from '@sveltejs/kit';
import { forwardPostToWorker } from '$lib/server/workerProxy';

export const POST: RequestHandler = (event) => forwardPostToWorker(event, '/api/transcribe');
