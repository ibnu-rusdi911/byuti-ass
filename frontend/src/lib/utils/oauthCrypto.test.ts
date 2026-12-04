import { describe, expect, it } from 'vitest';
import { randomBase64Url, sanitizeNextPath, sha256Base64Url, sha256Hex } from './oauthCrypto';

describe('oauthCrypto helpers', () => {
  it('mensanitasi path redirect internal dengan aman', () => {
    expect(sanitizeNextPath(null)).toBe('/');
    expect(sanitizeNextPath('/?view=board')).toBe('/?view=board');
    expect(sanitizeNextPath('//evil.com')).toBe('/');
    expect(sanitizeNextPath('https://evil.com')).toBe('/');
  });

  it('menghasilkan SHA-256 hex dan base64url PKCE sesuai standar', async () => {
    const hex = await sha256Hex('abc');
    expect(hex).toBe('ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad');

    const challenge = await sha256Base64Url('abc');
    expect(challenge).toBe('ungWv48Bz-pBQUDeXa4iI7ADYaOWF3qctBD_YfIAFa0');
    expect(challenge).not.toContain('=');
    expect(challenge).not.toContain('+');
    expect(challenge).not.toContain('/');
  });

  it('menghasilkan nilai random URL-safe dengan panjang cukup', () => {
    const a = randomBase64Url(32);
    const b = randomBase64Url(32);
    expect(a.length).toBeGreaterThanOrEqual(43);
    expect(a).not.toBe(b);
  });
});
