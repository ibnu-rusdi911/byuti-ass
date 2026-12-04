import { redirect, type RequestHandler } from '@sveltejs/kit';
import {
  getGoogleOAuthCookieName,
  getGoogleOAuthCredentials,
  sanitizeNextPath,
  type GoogleOAuthStatePayload
} from '$lib/server/googleOAuth';

export const GET: RequestHandler = async ({ url, cookies, locals, platform }) => {
  const cookieName = getGoogleOAuthCookieName();
  const rawCookie = cookies.get(cookieName);
  cookies.delete(cookieName, { path: '/auth/google' });

  const oauthError = url.searchParams.get('error');
  const code = url.searchParams.get('code');
  const returnedState = url.searchParams.get('state');

  if (oauthError || !code || !returnedState || !rawCookie) {
    throw redirect(303, '/login?error=auth_failed');
  }

  let saved: GoogleOAuthStatePayload | null = null;
  try {
    saved = JSON.parse(rawCookie) as GoogleOAuthStatePayload;
  } catch {
    throw redirect(303, '/login?error=auth_failed');
  }

  if (!saved || saved.state !== returnedState || !saved.codeVerifier || !saved.rawNonce) {
    throw redirect(303, '/login?error=auth_failed');
  }

  const creds = getGoogleOAuthCredentials(platform);
  if (!creds) {
    throw redirect(303, '/login?error=oauth_unconfigured');
  }

  try {
    const tokenRes = await fetch('https://oauth2.googleapis.com/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        client_id: creds.clientId,
        client_secret: creds.clientSecret,
        code,
        code_verifier: saved.codeVerifier,
        grant_type: 'authorization_code',
        redirect_uri: `${url.origin}/auth/google/callback`
      })
    });

    if (!tokenRes.ok) {
      console.error('Google OAuth token exchange failed:', tokenRes.status);
      throw redirect(303, '/login?error=auth_failed');
    }

    const tokenData = (await tokenRes.json()) as {
      id_token?: string;
      access_token?: string;
    };

    if (!tokenData.id_token) {
      throw redirect(303, '/login?error=auth_failed');
    }

    const { error } = await locals.supabase.auth.signInWithIdToken({
      provider: 'google',
      token: tokenData.id_token,
      access_token: tokenData.access_token,
      nonce: saved.rawNonce
    });

    if (error) {
      console.error('Supabase signInWithIdToken failed:', error.message);
      throw redirect(303, '/login?error=auth_failed');
    }

    throw redirect(303, sanitizeNextPath(saved.next));
  } catch (err) {
    if (err && typeof err === 'object' && 'status' in err && 'location' in err) {
      throw err;
    }
    console.error('Direct Google OAuth error:', err);
    throw redirect(303, '/login?error=auth_failed');
  }
};
