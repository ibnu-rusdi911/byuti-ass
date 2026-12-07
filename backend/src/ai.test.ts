import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  buildGeminiModelCandidates,
  callAiProvider,
  DEFAULT_MODELS,
  extractJsonObject,
  isTransientGeminiError,
  resolveAiConfig
} from './ai';

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('resolveAiConfig', () => {
  it('memakai hosted Gemini key jika provider gemini dan BYOK kosong', () => {
    const res = resolveAiConfig('gemini', undefined, '', 'server-gemini-key');
    expect(res).toEqual({
      provider: 'gemini',
      model: DEFAULT_MODELS.gemini,
      apiKey: 'server-gemini-key',
      usingByok: false
    });
  });

  it('memprioritaskan BYOK key jika user mengisi key sendiri', () => {
    const res = resolveAiConfig('gemini', 'gemini-3.6-flash', '  user-key-123  ', 'server-key');
    expect(res).toEqual({
      provider: 'gemini',
      model: 'gemini-3.6-flash',
      apiKey: 'user-key-123',
      usingByok: true
    });
  });

  it('otomatis memigrasi model Gemini lama (2.5/2.0) ke default gemini-3.5-flash-lite', () => {
    const res = resolveAiConfig('gemini', 'gemini-2.5-flash', '', 'server-gemini-key');
    expect(res.model).toBe('gemini-3.5-flash-lite');
  });

  it('memakai model default provider jika preferred_model tidak cocok dengan provider', () => {
    const res = resolveAiConfig('openai', 'gemini-3.5-flash-lite', 'sk-openai-test', 'server-key');
    expect(res.provider).toBe('openai');
    expect(res.model).toBe(DEFAULT_MODELS.openai);
    expect(res.usingByok).toBe(true);
  });

  it('melempar error eksplisit jika openai/claude dipilih tanpa BYOK key', () => {
    expect(() => resolveAiConfig('openai', 'gpt-4o-mini', '', 'server-key')).toThrow(
      /API key BYOK untuk provider "openai"/
    );
    expect(() => resolveAiConfig('claude', 'claude-3-5-haiku-latest', undefined, 'server-key')).toThrow(
      /API key BYOK untuk provider "claude"/
    );
  });
});

describe('Gemini auto-fallback helpers', () => {
  it('menyusun daftar model kandidat tanpa duplikasi dengan model utama di posisi pertama', () => {
    expect(buildGeminiModelCandidates('gemini-3.5-flash-lite')).toEqual([
      'gemini-3.5-flash-lite',
      'gemini-3.6-flash'
    ]);
    expect(buildGeminiModelCandidates('gemini-3.6-flash')).toEqual([
      'gemini-3.6-flash',
      'gemini-3.5-flash-lite'
    ]);
    expect(buildGeminiModelCandidates('gemini-2.5-flash')).toEqual([
      'gemini-3.5-flash-lite',
      'gemini-3.6-flash'
    ]);
  });

  it('mengenali error sementara / model tidak tersedia dan tidak menganggap invalid key sebagai transient', () => {
    expect(isTransientGeminiError(503, 'This model is currently experiencing high demand.')).toBe(true);
    expect(isTransientGeminiError(429, 'Rate limit exceeded')).toBe(true);
    expect(isTransientGeminiError(404, 'This model models/gemini-2.5-flash is no longer available.')).toBe(true);
    expect(isTransientGeminiError(400, 'API key not valid. Please pass a valid API key.')).toBe(false);
  });

  it('otomatis fallback ke gemini-3.6-flash saat model utama mengembalikan 503 high demand', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ error: { message: 'This model is currently experiencing high demand.' } }), {
          status: 503
        })
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            candidates: [{ content: { parts: [{ text: '{"action":"chat","reply_message":"Siap!"}' }] } }]
          }),
          { status: 200 }
        )
      );

    vi.stubGlobal('fetch', fetchMock);

    const out = await callAiProvider({
      provider: 'gemini',
      model: 'gemini-3.5-flash-lite',
      apiKey: 'test-key',
      systemInstruction: 'test',
      userContent: 'halo'
    });

    expect(out).toBe('{"action":"chat","reply_message":"Siap!"}');
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(String(fetchMock.mock.calls[0][0])).toContain('gemini-3.5-flash-lite');
    expect(String(fetchMock.mock.calls[1][0])).toContain('gemini-3.6-flash');
  });

  it('tidak fallback jika Gemini mengembalikan error permanen 400 (misal API key invalid)', async () => {
    const fetchMock = vi.fn().mockResolvedValueOnce(
      new Response(JSON.stringify({ error: { message: 'API_KEY_INVALID' } }), {
        status: 400
      })
    );

    vi.stubGlobal('fetch', fetchMock);

    await expect(
      callAiProvider({
        provider: 'gemini',
        model: 'gemini-3.5-flash-lite',
        apiKey: 'bad-key',
        systemInstruction: 'test',
        userContent: 'halo'
      })
    ).rejects.toThrow(/API_KEY_INVALID/);

    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
});

describe('extractJsonObject', () => {
  it('mem-parse JSON murni dan JSON yang dibungkus code fence', () => {
    expect(extractJsonObject<{ action: string }>('{"action":"chat"}')).toEqual({ action: 'chat' });
    expect(
      extractJsonObject<{ action: string }>('```json\n{"action":"preview"}\n```')
    ).toEqual({ action: 'preview' });
  });
});
