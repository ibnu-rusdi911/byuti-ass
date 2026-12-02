import { describe, expect, it } from 'vitest';
import { DEFAULT_MODELS, extractJsonObject, resolveAiConfig } from './ai';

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
    const res = resolveAiConfig('gemini', 'gemini-2.5-pro', '  user-key-123  ', 'server-key');
    expect(res).toEqual({
      provider: 'gemini',
      model: 'gemini-2.5-pro',
      apiKey: 'user-key-123',
      usingByok: true
    });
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

describe('extractJsonObject', () => {
  it('mem-parse JSON murni dan JSON yang dibungkus code fence', () => {
    expect(extractJsonObject<{ action: string }>('{"action":"chat"}')).toEqual({ action: 'chat' });
    expect(
      extractJsonObject<{ action: string }>('```json\n{"action":"preview"}\n```')
    ).toEqual({ action: 'preview' });
  });
});
