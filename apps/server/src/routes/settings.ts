import express from 'express';
import type { UpdateLLMSettingsRequest } from '@onyx/shared';
import { getLLMSettings, updateLLMSettings } from '../services/settingsStore.ts';

const router = express.Router();

router.get('/llm', (_req, res) => {
  res.json(getLLMSettings());
});

router.put('/llm', (req, res) => {
  const { provider, model } = (req.body ?? {}) as UpdateLLMSettingsRequest;
  if (!provider || !model) {
    return res.status(400).json({ error: 'provider and model are required' });
  }
  try {
    res.json(updateLLMSettings(provider, model));
  } catch (err) {
    res.status(400).json({ error: err instanceof Error ? err.message : String(err) });
  }
});

export default router;
