import type { PushSubscriptionRow } from './types';

export interface WebPushPayload {
  title: string;
  body: string;
  url?: string;
  tag?: string;
}

export interface NotificationDeliveryResult {
  ok: boolean;
  status?: number;
  expired?: boolean;
  error?: string;
}

const encoder = new TextEncoder();

export function toBase64Url(bytes: Uint8Array): string {
  let binary = '';
  for (const b of bytes) binary += String.fromCharCode(b);
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

export function fromBase64Url(str: string): Uint8Array {
  const normalized = str.replace(/-/g, '+').replace(/_/g, '/');
  const pad = normalized.length % 4 === 0 ? '' : '='.repeat(4 - (normalized.length % 4));
  const binary = atob(normalized + pad);
  const out = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) out[i] = binary.charCodeAt(i);
  return out;
}

function concatBytes(...arrays: Uint8Array[]): Uint8Array {
  const total = arrays.reduce((acc, a) => acc + a.length, 0);
  const out = new Uint8Array(total);
  let offset = 0;
  for (const a of arrays) {
    out.set(a, offset);
    offset += a.length;
  }
  return out;
}

function toArrayBuffer(bytes: Uint8Array): ArrayBuffer {
  const copy = new Uint8Array(bytes.byteLength);
  copy.set(bytes);
  return copy.buffer;
}

async function hmacSha256(keyBytes: Uint8Array, data: Uint8Array): Promise<Uint8Array> {
  const key = await crypto.subtle.importKey(
    'raw',
    toArrayBuffer(keyBytes),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign']
  );
  const sig = await crypto.subtle.sign('HMAC', key, toArrayBuffer(data));
  return new Uint8Array(sig);
}

export function escapeTelegramHtml(text: string): string {
  return text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

export function summarizeNotificationBody(markdown: string, maxLen = 220): string {
  const plain = markdown
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/[#*_`>~]/g, '')
    .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
    .replace(/\s+/g, ' ')
    .trim();
  if (plain.length <= maxLen) return plain;
  return `${plain.slice(0, maxLen - 1).trimEnd()}…`;
}

export async function sendTelegramMessage(params: {
  botToken: string;
  chatId: string;
  title: string;
  body: string;
  appUrl?: string;
}): Promise<NotificationDeliveryResult> {
  const cleanBody = params.body.replace(/\*\*(.+?)\*\*/g, '$1').trim();
  const safeTitle = escapeTelegramHtml(params.title);
  const safeBody = escapeTelegramHtml(cleanBody).slice(0, 3600);
  const footer = params.appUrl
    ? `\n\n<a href="${escapeTelegramHtml(params.appUrl)}">Buka Workspace Hava</a>`
    : '';
  const text = `<b>${safeTitle}</b>\n\n${safeBody}${footer}`;

  try {
    const res = await fetch(`https://api.telegram.org/bot${params.botToken}/sendMessage`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        chat_id: params.chatId.trim(),
        text,
        parse_mode: 'HTML',
        disable_web_page_preview: true
      })
    });

    const data = (await res.json().catch(() => null)) as { ok?: boolean; description?: string } | null;
    if (!res.ok || !data?.ok) {
      return {
        ok: false,
        status: res.status,
        error: `Telegram: ${data?.description || `HTTP ${res.status}`}`
      };
    }

    return { ok: true, status: res.status };
  } catch (error: unknown) {
    return {
      ok: false,
      error: error instanceof Error ? error.message : 'Gagal mengirim pesan Telegram'
    };
  }
}

export async function createVapidJwt(params: {
  audience: string;
  subject: string;
  vapidPublicKey: string;
  vapidPrivateKey: string;
  expirationSeconds?: number;
}): Promise<string> {
  const pubBytes = fromBase64Url(params.vapidPublicKey.trim());
  if (pubBytes.length !== 65 || pubBytes[0] !== 0x04) {
    throw new Error('VAPID_PUBLIC_KEY tidak valid (harus uncompressed P-256 65 byte).');
  }

  const x = toBase64Url(pubBytes.slice(1, 33));
  const y = toBase64Url(pubBytes.slice(33, 65));
  const d = params.vapidPrivateKey.trim();

  const signingKey = await crypto.subtle.importKey(
    'jwk',
    { kty: 'EC', crv: 'P-256', x, y, d },
    { name: 'ECDSA', namedCurve: 'P-256' },
    false,
    ['sign']
  );

  const nowSec = Math.floor(Date.now() / 1000);
  const headerB64 = toBase64Url(encoder.encode(JSON.stringify({ typ: 'JWT', alg: 'ES256' })));
  const payloadB64 = toBase64Url(
    encoder.encode(
      JSON.stringify({
        aud: params.audience,
        exp: nowSec + (params.expirationSeconds ?? 12 * 60 * 60),
        sub: params.subject
      })
    )
  );
  const unsigned = `${headerB64}.${payloadB64}`;

  const signature = await crypto.subtle.sign(
    { name: 'ECDSA', hash: 'SHA-256' },
    signingKey,
    toArrayBuffer(encoder.encode(unsigned))
  );

  return `${unsigned}.${toBase64Url(new Uint8Array(signature))}`;
}

/** Enkripsi payload Web Push sesuai RFC 8291 (aes128gcm) dengan Web Crypto murni. */
export async function encryptWebPushPayload(params: {
  plaintext: string;
  userPublicKeyB64: string;
  userAuthSecretB64: string;
}): Promise<Uint8Array> {
  const uaPublic = fromBase64Url(params.userPublicKeyB64);
  const authSecret = fromBase64Url(params.userAuthSecretB64);

  if (uaPublic.length !== 65 || uaPublic[0] !== 0x04) {
    throw new Error('Subscription p256dh key tidak valid.');
  }
  if (authSecret.length !== 16) {
    throw new Error('Subscription auth secret tidak valid.');
  }

  const subscriberKey = await crypto.subtle.importKey(
    'raw',
    toArrayBuffer(uaPublic),
    { name: 'ECDH', namedCurve: 'P-256' },
    false,
    []
  );

  const ephemeral = (await crypto.subtle.generateKey(
    { name: 'ECDH', namedCurve: 'P-256' },
    true,
    ['deriveBits']
  )) as CryptoKeyPair;

  const asPublic = new Uint8Array(await crypto.subtle.exportKey('raw', ephemeral.publicKey));
  const ecdhSecret = new Uint8Array(
    await crypto.subtle.deriveBits({ name: 'ECDH', public: subscriberKey }, ephemeral.privateKey, 256)
  );

  const salt = new Uint8Array(16);
  crypto.getRandomValues(salt);

  // RFC 8291 Section 3.3: IKM = HKDF-Expand(HKDF-Extract(auth_secret, ecdh_secret), "WebPush: info\0" || ua_public || as_public, 32)
  const prkKey = await hmacSha256(authSecret, ecdhSecret);
  const keyInfo = concatBytes(encoder.encode('WebPush: info\0'), uaPublic, asPublic, new Uint8Array([0x01]));
  const ikm = await hmacSha256(prkKey, keyInfo);

  // RFC 8188 Section 2.2/2.3: CEK (16B) & NONCE (12B)
  const prk = await hmacSha256(salt, ikm);
  const cekFull = await hmacSha256(prk, concatBytes(encoder.encode('Content-Encoding: aes128gcm\0'), new Uint8Array([0x01])));
  const nonceFull = await hmacSha256(prk, concatBytes(encoder.encode('Content-Encoding: nonce\0'), new Uint8Array([0x01])));

  const cek = cekFull.slice(0, 16);
  const nonce = nonceFull.slice(0, 12);

  const aesKey = await crypto.subtle.importKey('raw', toArrayBuffer(cek), { name: 'AES-GCM' }, false, ['encrypt']);
  const paddedPlaintext = concatBytes(encoder.encode(params.plaintext), new Uint8Array([0x02]));
  const ciphertext = new Uint8Array(
    await crypto.subtle.encrypt(
      { name: 'AES-GCM', iv: toArrayBuffer(nonce), tagLength: 128 },
      aesKey,
      toArrayBuffer(paddedPlaintext)
    )
  );

  // Header: salt (16) || rs (4, BE=4096) || idlen (1, =65) || asPublic (65)
  const recordSize = new Uint8Array(4);
  new DataView(recordSize.buffer).setUint32(0, 4096, false);

  return concatBytes(salt, recordSize, new Uint8Array([asPublic.length]), asPublic, ciphertext);
}

export async function sendWebPushNotification(params: {
  subscription: Pick<PushSubscriptionRow, 'endpoint' | 'p256dh' | 'auth'>;
  payload: WebPushPayload;
  vapidPublicKey: string;
  vapidPrivateKey: string;
  vapidSubject: string;
}): Promise<NotificationDeliveryResult> {
  try {
    const endpointUrl = new URL(params.subscription.endpoint);
    const jwt = await createVapidJwt({
      audience: endpointUrl.origin,
      subject: params.vapidSubject,
      vapidPublicKey: params.vapidPublicKey,
      vapidPrivateKey: params.vapidPrivateKey
    });

    const encryptedBody = await encryptWebPushPayload({
      plaintext: JSON.stringify(params.payload),
      userPublicKeyB64: params.subscription.p256dh,
      userAuthSecretB64: params.subscription.auth
    });

    const res = await fetch(params.subscription.endpoint, {
      method: 'POST',
      headers: {
        Authorization: `vapid t=${jwt}, k=${params.vapidPublicKey.trim()}`,
        'Content-Encoding': 'aes128gcm',
        'Content-Type': 'application/octet-stream',
        TTL: '86400',
        Urgency: 'normal'
      },
      body: toArrayBuffer(encryptedBody)
    });

    if (res.status === 404 || res.status === 410) {
      return { ok: false, status: res.status, expired: true, error: `Subscription expired (${res.status})` };
    }

    if (!res.ok) {
      const errText = await res.text().catch(() => '');
      return {
        ok: false,
        status: res.status,
        error: `Web Push HTTP ${res.status}${errText ? `: ${errText.slice(0, 120)}` : ''}`
      };
    }

    return { ok: true, status: res.status };
  } catch (error: unknown) {
    return {
      ok: false,
      error: error instanceof Error ? error.message : 'Gagal mengirim Web Push'
    };
  }
}
