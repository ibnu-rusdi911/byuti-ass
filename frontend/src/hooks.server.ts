import { createServerClient } from '@supabase/ssr';
import { json, redirect, type Handle } from '@sveltejs/kit';
import { env } from '$env/dynamic/private';
import { env as publicEnv } from '$env/dynamic/public';

const PUBLIC_PATHS = [
  '/',
  '/login',
  '/faq',
  '/privacy',
  '/terms',
  '/sitemap.xml',
  '/robots.txt',
  '/manifest.webmanifest',
  '/service-worker.js',
  '/icons',
  '/images',
  '/auth/google',
  '/auth/callback',
  '/auth/logout',
  '/api/ping'
];

export const handle: Handle = async ({ event, resolve }) => {
  const supabaseUrl = env.SUPABASE_URL || publicEnv.PUBLIC_SUPABASE_URL;
  const supabaseKey = env.SUPABASE_KEY || env.SUPABASE_ANON_KEY || publicEnv.PUBLIC_SUPABASE_ANON_KEY;

  if (!supabaseUrl || !supabaseKey) {
    throw new Error('Gagal memuat env: SUPABASE_URL atau SUPABASE_KEY kosong.');
  }

  event.locals.supabase = createServerClient(supabaseUrl, supabaseKey, {
    cookies: {
      getAll: () => event.cookies.getAll(),
      setAll: (cookiesToSet) => {
        cookiesToSet.forEach(({ name, value, options }) => {
          event.cookies.set(name, value, { ...options, path: '/' });
        });
      }
    }
  });

  event.locals.safeGetSession = async () => {
    const {
      data: { user },
      error: userError
    } = await event.locals.supabase.auth.getUser();

    if (userError || !user) {
      return { session: null, user: null };
    }

    const {
      data: { session }
    } = await event.locals.supabase.auth.getSession();

    return { session, user };
  };

  const { pathname } = event.url;
  const isPublicPath = PUBLIC_PATHS.some((p) =>
    p === '/' ? pathname === '/' : pathname === p || pathname.startsWith(`${p}/`)
  );

  const { user } = await event.locals.safeGetSession();

  if (!user && !isPublicPath) {
    if (pathname.startsWith('/api/')) {
      return json({ error: 'Unauthorized' }, { status: 401 });
    }
    throw redirect(303, '/login');
  }

  if (user && pathname === '/login') {
    throw redirect(303, '/');
  }

  const response = await resolve(event, {
    filterSerializedResponseHeaders(name) {
      return name === 'content-range' || name === 'x-supabase-api-version';
    }
  });

  const secured = new Response(response.body, response);
  secured.headers.set('X-Content-Type-Options', 'nosniff');
  secured.headers.set('X-Frame-Options', 'DENY');
  secured.headers.set('Referrer-Policy', 'strict-origin-when-cross-origin');
  secured.headers.set('Permissions-Policy', 'camera=(), geolocation=(), microphone=(self)');

  return secured;
};
