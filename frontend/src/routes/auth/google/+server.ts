import { redirect, type RequestHandler } from '@sveltejs/kit';
import {
  getGoogleOAuthCookieName,
  getGoogleOAuthCredentials,
  randomBase64Url,
  sanitizeNextPath,
  sha256Base64Url,
  sha256Hex,
  type GoogleOAuthStatePayload
} from '$lib/server/googleOAuth';

export const GET: RequestHandler = async ({ url, cookies, platform }) => {
  const creds = getGoogleOAuthCredentials(platform);
  if (!creds) {
    throw redirect(303, '/login?error=oauth_unconfigured');
  }

  const state = randomBase64Url(24);
  const codeVerifier = randomBase64Url(32);
  const rawNonce = randomBase64Url(24);
  const next = sanitizeNextPath(url.searchParams.get('next'));

  const [codeChallenge, hashedNonce] = await Promise.all([
    sha256Base64Url(codeVerifier),
    sha256Hex(rawNonce)
  ]);

  const payload: GoogleOAuthStatePayload = { state, codeVerifier, rawNonce, next };

  cookies.set(getGoogleOAuthCookieName(), JSON.stringify(payload), {
    path: '/auth/google',
    httpOnly: true,
    sameSite: 'lax',
    secure: url.protocol === 'https:',
    maxAge: 600
  });

  const authUrl = new URL('https://accounts.google.com/o/oauth2/v2/auth');
  authUrl.searchParams.set('client_id', creds.clientId);
  authUrl.searchParams.set('redirect_uri', `${url.origin}/auth/google/callback`);
  authUrl.searchParams.set('response_type', 'code');
  authUrl.searchParams.set('scope', 'openid email profile');
  authUrl.searchParams.set('code_challenge', codeChallenge);
  authUrl.searchParams.set('code_challenge_method', 'S256');
  authUrl.searchParams.set('state', state);
  authUrl.searchParams.set('nonce', hashedNonce);
  authUrl.searchParams.set('prompt', 'select_account');

  throw redirect(302, authUrl.toString());
};
