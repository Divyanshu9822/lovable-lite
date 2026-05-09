import express from 'express';
import { GoogleGenAI } from '@google/genai';
import { env } from '../env.ts';

const router = express.Router();

let cachedClient: GoogleGenAI | null = null;
function getClient(): GoogleGenAI {
  if (!env.GEMINI_API_KEY) {
    throw new Error(
      'GEMINI_API_KEY is not set. Add it to your .env. Get a key from https://aistudio.google.com/app/apikey'
    );
  }
  if (!cachedClient) {
    cachedClient = new GoogleGenAI({ apiKey: env.GEMINI_API_KEY });
  }
  return cachedClient;
}

interface GenerateRequest {
  systemInstruction: string;
  prompt: string;
  responseMimeType?: string;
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
  if (!modelName || typeof modelName !== 'string') {
    return res.status(400).json({ error: 'modelName is required' });
  }

  try {
    const response = await getClient().models.generateContent({
      model: modelName,
      contents: [{ role: 'user', parts: [{ text: prompt }] }],
      config: {
        responseMimeType,
        systemInstruction: [{ text: systemInstruction }],
      },
    });
    res.json({ text: response.text ?? '' });
  } catch (err) {
    console.error('[llm] generate failed:', err);
    res.status(500).json({
      error: 'LLM generation failed',
      details: err instanceof Error ? err.message : String(err),
    });
  }
});

export default router;
