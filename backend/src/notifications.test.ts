import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  createVapidJwt,
  encryptWebPushPayload,
  escapeTelegramHtml,
  sendTelegramMessage,
  sendWebPushNotification,
  summarizeNotificationBody,
  toBase64Url
} from './notifications';

afterEach(() => {
  vi.unstubAllGlobals();
});

async function generateTestP256Pair() {
  const pair = (await crypto.subtle.generateKey(
    { name: 'ECDSA', namedCurve: 'P-256' },
    true,
    ['sign', 'verify']
  )) as CryptoKeyPair;
  const rawPub = new Uint8Array(await crypto.subtle.exportKey('raw', pair.publicKey));
  const jwkPriv = await crypto.subtle.exportKey('jwk', pair.privateKey);
  return {
    publicKeyB64: toBase64Url(rawPub),
    privateKeyB64: jwkPriv.d as string
  };
}

describe('Telegram notifications', () => {
  it('melakukan HTML escaping dan memformat pesan dengan aman', () => {
    expect(escapeTelegramHtml('<script>a & b</script>')).toBe('&lt;script&gt;a &amp; b&lt;/script&gt;');
  });

  it('mengirim pesan ke Telegram Bot API dengan parse_mode HTML', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(new Response(JSON.stringify({ ok: true }), { status: 200 }));
    vi.stubGlobal('fetch', fetchMock);

    const res = await sendTelegramMessage({
      botToken: '123:token',
      chatId: '987654',
      title: 'Briefing Pagi',
      body: 'Ada **2 tugas** prioritas <urgent>',
      appUrl: 'https://hava-ai.my.id'
    });

    expect(res.ok).toBe(true);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0];
    expect(String(url)).toContain('/bot123:token/sendMessage');
    const parsedBody = JSON.parse(String((init as RequestInit).body));
    expect(parsedBody.chat_id).toBe('987654');
    expect(parsedBody.parse_mode).toBe('HTML');
    expect(parsedBody.text).toContain('&lt;urgent&gt;');
    expect(parsedBody.text).toContain('https://hava-ai.my.id');
  });
});

describe('Web Push RFC 8291 & VAPID RFC 8292', () => {
  it('meringkas teks markdown menjadi preview notifikasi bersih', () => {
    const summary = summarizeNotificationBody('### Fokus Pagi\n- **Revisi deck** [Klien](https://example.com)', 40);
    expect(summary).toContain('Fokus Pagi');
    expect(summary).not.toContain('**');
    expect(summary.length).toBeLessThanOrEqual(40);
  });

  it('membuat VAPID JWT ES256 yang valid dan mengenkripsi payload aes128gcm', async () => {
    const vapid = await generateTestP256Pair();
    const jwt = await createVapidJwt({
      audience: 'https://fcm.googleapis.com',
      subject: 'mailto:admin@hava-ai.my.id',
      vapidPublicKey: vapid.publicKeyB64,
      vapidPrivateKey: vapid.privateKeyB64
    });

    const parts = jwt.split('.');
    expect(parts).toHaveLength(3);

    const subscriber = await generateTestP256Pair();
    const authBytes = new Uint8Array(16);
    crypto.getRandomValues(authBytes);

    const encrypted = await encryptWebPushPayload({
      plaintext: JSON.stringify({ title: 'Halo', body: 'Tes' }),
      userPublicKeyB64: subscriber.publicKeyB64,
      userAuthSecretB64: toBase64Url(authBytes)
    });

    // Header: 16B salt + 4B rs (4096) + 1B idlen (65) + 65B asPub = 86B + ciphertext + 16B GCM tag
    expect(encrypted.length).toBeGreaterThan(86 + 16);
    expect(new DataView(encrypted.buffer, encrypted.byteOffset, encrypted.byteLength).getUint32(16, false)).toBe(4096);
    expect(encrypted[20]).toBe(65);
    expect(encrypted[21]).toBe(0x04);
  });

  it('menandai subscription expired saat push service mengembalikan HTTP 410', async () => {
    const vapid = await generateTestP256Pair();
    const subscriber = await generateTestP256Pair();
    const authBytes = new Uint8Array(16);
    crypto.getRandomValues(authBytes);

    const fetchMock = vi.fn().mockResolvedValueOnce(new Response('Gone', { status: 410 }));
    vi.stubGlobal('fetch', fetchMock);

    const res = await sendWebPushNotification({
      subscription: {
        endpoint: 'https://fcm.googleapis.com/fcm/send/abc',
        p256dh: subscriber.publicKeyB64,
        auth: toBase64Url(authBytes)
      },
      payload: { title: 'Tes', body: 'Isi' },
      vapidPublicKey: vapid.publicKeyB64,
      vapidPrivateKey: vapid.privateKeyB64,
      vapidSubject: 'mailto:admin@hava-ai.my.id'
    });

    expect(res.ok).toBe(false);
    expect(res.expired).toBe(true);
    expect(res.status).toBe(410);
  });
});
