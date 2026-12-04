import { env } from '$env/dynamic/private';
import {
  GOOGLE_OAUTH_COOKIE_NAME,
  randomBase64Url,
  sanitizeNextPath,
  sha256Base64Url,
  sha256Hex,
  type GoogleOAuthStatePayload
} from '$lib/utils/oauthCrypto';

export {
  randomBase64Url,
  sanitizeNextPath,
  sha256Base64Url,
  sha256Hex,
  type GoogleOAuthStatePayload
};

export function getGoogleOAuthCookieName(): string {
  return GOOGLE_OAUTH_COOKIE_NAME;
}

export function getGoogleOAuthCredentials(platform?: App.Platform): {
  clientId: string;
  clientSecret: string;
} | null {
  const clientId = (env.GOOGLE_CLIENT_ID || platform?.env?.GOOGLE_CLIENT_ID || '').trim();
  const clientSecret = (env.GOOGLE_CLIENT_SECRET || platform?.env?.GOOGLE_CLIENT_SECRET || '').trim();
  if (!clientId || !clientSecret) return null;
  return { clientId, clientSecret };
}
