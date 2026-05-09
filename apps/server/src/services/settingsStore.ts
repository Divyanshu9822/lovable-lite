import {
  DEFAULT_MODEL_BY_PROVIDER,
  MODELS_BY_PROVIDER,
  type LLMProvider,
  type LLMSettings,
} from '@onyx/shared';
import { db } from '../db.ts';
import { env } from '../env.ts';

interface SettingsRow {
  id: number;
  llm_provider: LLMProvider;
  llm_model: string;
  updated_at: string;
}

/**
 * A provider is "available" when its API key is set in the environment.
 * Computed at request time so newly-added env vars take effect on next restart.
 */
export function getAvailableProviders(): LLMProvider[] {
  const list: LLMProvider[] = [];
  if (env.GEMINI_API_KEY) list.push('gemini');
  return list;
}

function getRow(): SettingsRow | undefined {
  return db.prepare('SELECT * FROM settings WHERE id = 1').get() as SettingsRow | undefined;
}

/** Idempotent: seeds defaults on first boot, repairs invalid state on later boots. */
export function ensureSettings(): void {
  const available = getAvailableProviders();
  const fallbackProvider: LLMProvider = available[0] ?? 'gemini';
  const fallbackModel = DEFAULT_MODEL_BY_PROVIDER[fallbackProvider];
  const now = new Date().toISOString();

  const existing = getRow();
  if (!existing) {
    db.prepare(
      `INSERT INTO settings (id, llm_provider, llm_model, updated_at)
       VALUES (1, ?, ?, ?)`
    ).run(fallbackProvider, fallbackModel, now);
    return;
  }

  // If the saved provider's key was removed from .env, repair forward.
  const savedAvailable = available.includes(existing.llm_provider);
  const savedModelValid =
    MODELS_BY_PROVIDER[existing.llm_provider]?.includes(existing.llm_model) ?? false;
  if (!savedAvailable || !savedModelValid) {
    db.prepare(
      `UPDATE settings SET llm_provider = ?, llm_model = ?, updated_at = ? WHERE id = 1`
    ).run(fallbackProvider, fallbackModel, now);
  }
}

export function getLLMSettings(): LLMSettings {
  const row = getRow();
  const available = getAvailableProviders();
  return {
    currentProvider: (row?.llm_provider ?? available[0] ?? 'gemini') as LLMProvider,
    currentModel: row?.llm_model ?? DEFAULT_MODEL_BY_PROVIDER.gemini,
    availableProviders: available,
    modelsByProvider: MODELS_BY_PROVIDER,
  };
}

export function updateLLMSettings(provider: LLMProvider, model: string): LLMSettings {
  const available = getAvailableProviders();
  if (!available.includes(provider)) {
    throw new Error(
      `Provider "${provider}" is not configured. Set its API key in .env and restart.`
    );
  }
  if (!(MODELS_BY_PROVIDER[provider]?.includes(model) ?? false)) {
    throw new Error(`Model "${model}" is not available for provider "${provider}".`);
  }
  db.prepare(
    `UPDATE settings SET llm_provider = ?, llm_model = ?, updated_at = ? WHERE id = 1`
  ).run(provider, model, new Date().toISOString());
  return getLLMSettings();
}

/** Resolves the runtime LLM config (provider + key + model) for the proxy route. */
export function getLLMConfig(): { provider: LLMProvider; apiKey: string; model: string } {
  const settings = getLLMSettings();
  return {
    provider: settings.currentProvider,
    model: settings.currentModel,
    apiKey: apiKeyFor(settings.currentProvider),
  };
}

function apiKeyFor(provider: LLMProvider): string {
  switch (provider) {
    case 'gemini':
      return env.GEMINI_API_KEY;
    default: {
      const _exhaustive: never = provider;
      return _exhaustive;
    }
  }
}
