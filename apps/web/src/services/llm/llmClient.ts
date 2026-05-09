import { API_BASE_URL, LLM_MODEL_NAME } from '@/config/constants';

export interface GenerateContentOptions {
  systemInstruction: string;
  prompt: string;
  responseMimeType?: string;
  modelName?: string;
}

const LLM_ENDPOINT = `${API_BASE_URL}/llm`;

/**
 * Calls the local server's LLM proxy. Provider, API key, and model selection
 * are all resolved server-side from .env + the settings table — the client
 * never sees secrets and never knows which provider is actually answering.
 */
export async function generateContent(options: GenerateContentOptions): Promise<string> {
  const {
    systemInstruction,
    prompt,
    responseMimeType = 'application/json',
    modelName = LLM_MODEL_NAME,
  } = options;

  const res = await fetch(`${LLM_ENDPOINT}/generate`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ systemInstruction, prompt, responseMimeType, modelName }),
  });

  if (!res.ok) {
    let detail = '';
    try {
      const body = await res.json();
      detail = body?.details || body?.error || '';
    } catch {
      // ignore parse errors
    }
    throw new Error(detail || `LLM request failed: ${res.status}`);
  }

  const body = (await res.json()) as { text: string };
  return body.text ?? '';
}

/**
 * Creates a reusable content generator with predefined system instruction
 */
export function createContentGenerator(systemInstruction: string) {
  return async (prompt: string): Promise<string> => {
    return generateContent({ systemInstruction, prompt });
  };
}
