/**
 * Frontend configuration. Server endpoints + a few retry knobs.
 * Anything LLM-provider-specific (model name, API key) is resolved server-side.
 */

const envInt = (raw: string | undefined, fallback: number): number => {
  const n = raw ? Number(raw) : NaN;
  return Number.isFinite(n) && n > 0 ? n : fallback;
};

// ===== Server endpoints =====

/** Base URL of the local server (Express). */
export const SERVER_BASE_URL = import.meta.env.VITE_SERVER_BASE ?? 'http://localhost:5001';

/** Root URL for the JSON API. */
export const API_BASE_URL = `${SERVER_BASE_URL}/api`;

// ===== LLM call tuning (frontend retry behavior) =====

/** How many times the frontend retries a failed LLM call before giving up. */
export const MAX_LLM_RETRIES = envInt(import.meta.env.VITE_MAX_LLM_RETRIES, 3);

/** Base delay (ms) for exponential backoff between retries. */
export const RETRY_DELAY_BASE = envInt(import.meta.env.VITE_RETRY_DELAY_BASE, 1000);

/** Max concurrent LLM requests for parallel batch operations (e.g. section generation). */
export const MAX_PARALLEL_LLM_REQUESTS = envInt(import.meta.env.VITE_MAX_PARALLEL_LLM_REQUESTS, 4);
