import express from 'express';
import { GoogleGenAI } from '@google/genai';
import type { LLMProvider } from '@onyx/shared';
import { getLLMConfig } from '../services/settingsStore.ts';

const router = express.Router();

let cachedClient: { provider: LLMProvider; apiKey: string; client: GoogleGenAI } | null = null;
function geminiClient(apiKey: string): GoogleGenAI {
  if (!cachedClient || cachedClient.provider !== 'gemini' || cachedClient.apiKey !== apiKey) {
    cachedClient = { provider: 'gemini', apiKey, client: new GoogleGenAI({ apiKey }) };
  }
  return cachedClient.client;
}

interface GenerateRequest {
  systemInstruction: string;
  prompt: string;
  responseMimeType?: string;
  /** Optional per-call override; defaults to the model in settings. */
  modelName?: string;
}

router.post('/generate', async (req, res) => {
  const body = (req.body ?? {}) as Partial<GenerateRequest>;
  const { systemInstruction, prompt, responseMimeType = 'application/json', modelName } = body;

  if (typeof systemInstruction !== 'string' || !systemInstruction) {
    return res.status(400).json({ error: 'systemInstruction is required' });
  }
  if (typeof prompt !== 'string' || !prompt) {
    return res.status(400).json({ error: 'prompt is required' });
  }

  const config = getLLMConfig();
  if (!config.apiKey) {
    return res.status(503).json({
      error: `Provider "${config.provider}" has no API key configured. Set it in .env and restart.`,
    });
  }

  const model = modelName ?? config.model;

  try {
    if (config.provider === 'gemini') {
      const response = await geminiClient(config.apiKey).models.generateContent({
        model,
        contents: [{ role: 'user', parts: [{ text: prompt }] }],
        config: {
          responseMimeType,
          systemInstruction: [{ text: systemInstruction }],
        },
      });
      return res.json({ text: response.text ?? '' });
    }

    // Defensive — shouldn't be reachable while there's only one provider.
    return res.status(500).json({ error: `Provider "${config.provider}" is not implemented` });
  } catch (err) {
    console.error('[llm] generate failed:', err);
    res.status(500).json({
      error: 'LLM generation failed',
      details: err instanceof Error ? err.message : String(err),
    });
  }
});

export default router;
