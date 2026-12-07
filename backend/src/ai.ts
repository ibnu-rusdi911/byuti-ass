import type { AiProvider } from './types';

export const DEFAULT_MODELS: Record<AiProvider, string> = {
  gemini: 'gemini-3.5-flash-lite',
  openai: 'gpt-4o-mini',
  claude: 'claude-3-5-haiku-latest'
};

export const GEMINI_FALLBACK_MODELS = ['gemini-3.5-flash-lite', 'gemini-3.6-flash'] as const;

const DEPRECATED_GEMINI_MODEL_RE = /^gemini-(?:1|2)\./i;

export function normalizeGeminiModel(model: string): string {
  const clean = model.trim();
  if (!clean || DEPRECATED_GEMINI_MODEL_RE.test(clean)) {
    return DEFAULT_MODELS.gemini;
  }
  return clean;
}

export interface ResolvedAiConfig {
  provider: AiProvider;
  model: string;
  apiKey: string;
  usingByok: boolean;
}

export function resolveAiConfig(
  providerInput: string | undefined,
  preferredModel: string | undefined,
  byokKey: string | undefined,
  serverGeminiKey: string | undefined
): ResolvedAiConfig {
  const provider: AiProvider =
    providerInput === 'openai' || providerInput === 'claude' ? providerInput : 'gemini';

  const trimmedByok = byokKey?.trim();
  const model = resolveModelForProvider(provider, preferredModel);

  if (trimmedByok) {
    return { provider, model, apiKey: trimmedByok, usingByok: true };
  }

  if (provider === 'gemini' && serverGeminiKey?.trim()) {
    return { provider: 'gemini', model, apiKey: serverGeminiKey.trim(), usingByok: false };
  }

  throw new Error(
    `API key BYOK untuk provider "${provider}" belum diisi. Silakan masukkan API key Anda di Pengaturan atau pilih Gemini.`
  );
}

function resolveModelForProvider(provider: AiProvider, preferredModel: string | undefined): string {
  const model = preferredModel?.trim();
  if (!model) return DEFAULT_MODELS[provider];

  if (provider === 'gemini' && model.startsWith('gemini-')) return normalizeGeminiModel(model);
  if (provider === 'openai' && (model.startsWith('gpt-') || model.startsWith('o'))) return model;
  if (provider === 'claude' && model.startsWith('claude-')) return model;
  return DEFAULT_MODELS[provider];
}

export function buildGeminiModelCandidates(primaryModel: string): string[] {
  const candidates: string[] = [];
  for (const candidate of [normalizeGeminiModel(primaryModel), ...GEMINI_FALLBACK_MODELS]) {
    const clean = candidate.trim();
    if (clean && !candidates.includes(clean)) {
      candidates.push(clean);
    }
  }
  return candidates;
}

export function isTransientGeminiError(status: number, message?: string): boolean {
  if (
    status === 404 ||
    status === 429 ||
    status === 500 ||
    status === 502 ||
    status === 503 ||
    status === 504
  ) {
    return true;
  }
  if (!message) return false;
  return /high demand|unavailable|overloaded|temporar|try again later|rate limit|resource exhausted|no longer available|not found|deprecated/i.test(
    message
  );
}

async function safeParseJson<T>(res: Response): Promise<T | null> {
  try {
    return (await res.json()) as T;
  } catch {
    return null;
  }
}

async function callGeminiWithFallback(params: {
  primaryModel: string;
  apiKey: string;
  payload: Record<string, unknown>;
  errorPrefix: string;
}): Promise<{ text: string; modelUsed: string }> {
  const candidates = buildGeminiModelCandidates(params.primaryModel);
  let lastErrorMessage = 'Unknown Gemini error';

  for (let i = 0; i < candidates.length; i++) {
    const model = candidates[i];
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`;

    try {
      const res = await fetch(url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-goog-api-key': params.apiKey
        },
        body: JSON.stringify(params.payload)
      });

      const data = await safeParseJson<{
        candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
        error?: { message?: string };
      }>(res);

      const text = data?.candidates?.[0]?.content?.parts?.[0]?.text;
      if (res.ok && text) {
        return { text, modelUsed: model };
      }

      lastErrorMessage = data?.error?.message || `HTTP ${res.status}`;
      const hasNext = i < candidates.length - 1;
      if (hasNext && isTransientGeminiError(res.status, lastErrorMessage)) {
        continue;
      }

      throw new Error(`${params.errorPrefix}: ${lastErrorMessage}`);
    } catch (error: unknown) {
      if (error instanceof Error && error.message.startsWith(`${params.errorPrefix}:`)) {
        throw error;
      }
      lastErrorMessage = error instanceof Error ? error.message : 'Network error';
      if (i < candidates.length - 1) {
        continue;
      }
      throw new Error(`${params.errorPrefix}: ${lastErrorMessage}`);
    }
  }

  throw new Error(`${params.errorPrefix}: ${lastErrorMessage}`);
}

export async function pingGeminiWithFallback(
  apiKey: string,
  primaryModel = DEFAULT_MODELS.gemini
): Promise<{ reply: string; model: string }> {
  const result = await callGeminiWithFallback({
    primaryModel,
    apiKey,
    payload: {
      contents: [{ parts: [{ text: 'Jawab dengan satu kata: OK' }] }]
    },
    errorPrefix: 'Gemini error'
  });

  return { reply: result.text.trim(), model: result.modelUsed };
}

export async function callAiProvider(params: {
  provider: AiProvider;
  model: string;
  apiKey: string;
  systemInstruction: string;
  userContent: string;
  jsonMode?: boolean;
}): Promise<string> {
  const { provider, model, apiKey, systemInstruction, userContent, jsonMode = true } = params;

  if (provider === 'gemini') {
    const body: Record<string, unknown> = {
      system_instruction: { parts: [{ text: systemInstruction }] },
      contents: [{ parts: [{ text: userContent }] }]
    };
    if (jsonMode) {
      body.generationConfig = { response_mime_type: 'application/json' };
    }

    const { text } = await callGeminiWithFallback({
      primaryModel: model,
      apiKey,
      payload: body,
      errorPrefix: 'Gemini error'
    });
    return text;
  }

  if (provider === 'openai') {
    const payload: Record<string, unknown> = {
      model,
      messages: [
        { role: 'system', content: systemInstruction },
        { role: 'user', content: userContent }
      ]
    };
    if (jsonMode) {
      payload.response_format = { type: 'json_object' };
    }

    const res = await fetch('https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey}`
      },
      body: JSON.stringify(payload)
    });

    const data = await safeParseJson<{
      choices?: Array<{ message?: { content?: string } }>;
      error?: { message?: string };
    }>(res);

    const text = data?.choices?.[0]?.message?.content;
    if (!res.ok || !text) {
      throw new Error(`OpenAI error: ${data?.error?.message || `HTTP ${res.status}`}`);
    }
    return text;
  }

  // Claude (Anthropic Messages API)
  const res = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-api-key': apiKey,
      'anthropic-version': '2023-06-01'
    },
    body: JSON.stringify({
      model,
      max_tokens: 2048,
      system: systemInstruction,
      messages: [{ role: 'user', content: userContent }]
    })
  });

  const data = await safeParseJson<{
    content?: Array<{ type?: string; text?: string }>;
    error?: { message?: string };
  }>(res);

  const text = data?.content?.find((c) => c.type === 'text')?.text;
  if (!res.ok || !text) {
    throw new Error(`Claude error: ${data?.error?.message || `HTTP ${res.status}`}`);
  }
  return text;
}

export async function transcribeAudioWithGemini(params: {
  apiKey: string;
  model?: string;
  base64Audio: string;
  mimeType: string;
}): Promise<string> {
  const { text } = await callGeminiWithFallback({
    primaryModel: params.model || DEFAULT_MODELS.gemini,
    apiKey: params.apiKey,
    payload: {
      contents: [
        {
          parts: [
            {
              text: 'Transkrip rekaman suara berbahasa Indonesia (atau campuran Inggris) ini secara akurat menjadi teks biasa saja tanpa pembuka, penjelasan, atau tanda kutip.'
            },
            {
              inlineData: {
                mimeType: params.mimeType || 'audio/webm',
                data: params.base64Audio
              }
            }
          ]
        }
      ]
    },
    errorPrefix: 'Transkripsi audio gagal'
  });

  return text.trim();
}

export function extractJsonObject<T>(rawText: string): T {
  const trimmed = rawText.trim();
  const fencedMatch = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const candidate = fencedMatch ? fencedMatch[1].trim() : trimmed;
  return JSON.parse(candidate) as T;
}
