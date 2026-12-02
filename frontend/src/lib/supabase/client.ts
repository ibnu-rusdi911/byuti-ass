import { createBrowserClient } from '@supabase/ssr';
import { env } from '$env/dynamic/public';

export function createSupabaseBrowserClient() {
  const url = env.PUBLIC_SUPABASE_URL;
  const key = env.PUBLIC_SUPABASE_ANON_KEY;

  if (!url || !key) {
    throw new Error('PUBLIC_SUPABASE_URL atau PUBLIC_SUPABASE_ANON_KEY belum diisi.');
  }

  return createBrowserClient(url, key);
}
