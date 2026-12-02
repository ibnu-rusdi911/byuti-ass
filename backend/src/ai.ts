import type { AiProvider } from './types';

export const DEFAULT_MODELS: Record<AiProvider, string> = {
  gemini: 'gemini-3.5-flash-lite',
  openai: 'gpt-4o-mini',
  claude: 'claude-3-5-haiku-latest'
};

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

  if (provider === 'gemini' && model.startsWith('gemini-')) return model;
  if (provider === 'openai' && (model.startsWith('gpt-') || model.startsWith('o'))) return model;
  if (provider === 'claude' && model.startsWith('claude-')) return model;
  return DEFAULT_MODELS[provider];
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
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`;
    const body: Record<string, unknown> = {
      system_instruction: { parts: [{ text: systemInstruction }] },
      contents: [{ parts: [{ text: userContent }] }]
    };
    if (jsonMode) {
      body.generationConfig = { response_mime_type: 'application/json' };
    }

    const res = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-goog-api-key': apiKey
      },
      body: JSON.stringify(body)
    });

    const data = (await res.json()) as {
      candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
      error?: { message?: string };
    };

    const text = data.candidates?.[0]?.content?.parts?.[0]?.text;
    if (!res.ok || !text) {
      throw new Error(`Gemini error: ${data.error?.message || `HTTP ${res.status}`}`);
    }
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

    const data = (await res.json()) as {
      choices?: Array<{ message?: { content?: string } }>;
      error?: { message?: string };
    };

    const text = data.choices?.[0]?.message?.content;
    if (!res.ok || !text) {
      throw new Error(`OpenAI error: ${data.error?.message || `HTTP ${res.status}`}`);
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

  const data = (await res.json()) as {
    content?: Array<{ type?: string; text?: string }>;
    error?: { message?: string };
  };

  const text = data.content?.find((c) => c.type === 'text')?.text;
  if (!res.ok || !text) {
    throw new Error(`Claude error: ${data.error?.message || `HTTP ${res.status}`}`);
  }
  return text;
}

export async function transcribeAudioWithGemini(params: {
  apiKey: string;
  model?: string;
  base64Audio: string;
  mimeType: string;
}): Promise<string> {
  const model = params.model || DEFAULT_MODELS.gemini;
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`;

  const res = await fetch(url, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-goog-api-key': params.apiKey
    },
    body: JSON.stringify({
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
    })
  });

  const data = (await res.json()) as {
    candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
    error?: { message?: string };
  };

  const text = data.candidates?.[0]?.content?.parts?.[0]?.text;
  if (!res.ok || !text) {
    throw new Error(`Transkripsi audio gagal: ${data.error?.message || `HTTP ${res.status}`}`);
  }
  return text.trim();
}

export function extractJsonObject<T>(rawText: string): T {
  const trimmed = rawText.trim();
  const fencedMatch = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const candidate = fencedMatch ? fencedMatch[1].trim() : trimmed;
  return JSON.parse(candidate) as T;
}
