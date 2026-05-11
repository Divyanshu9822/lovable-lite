/**
 * Frontend configuration. Server endpoints + a few retry knobs.
 * Anything LLM-provider-specific (model name, API key) is resolved server-side.
 */

const envInt = (raw: string | undefined, fallback: number): number => {
  const n = raw ? Number(raw) : NaN;
  return Number.isFinite(n) && n > 0 ? n : fallback;
};

// ===== Server endpoints =====

/**
 * Origin of the Express server — used only for the preview iframe src.
 * For remote self-hosting set VITE_SERVER_BASE=http://yourhost:5001 and rebuild.
 */
export const SERVER_BASE_URL = import.meta.env.VITE_SERVER_BASE ?? 'http://localhost:5001';

/**
 * Root URL for all JSON API fetch calls.
 * Always a relative path so it works via the Vite dev proxy and the nginx proxy in Docker
 * without baking a hostname into the bundle.
 */
export const API_BASE_URL = '/api';

// ===== LLM call tuning (frontend retry behavior) =====

/** How many times the frontend retries a failed LLM call before giving up. */
export const MAX_LLM_RETRIES = envInt(import.meta.env.VITE_MAX_LLM_RETRIES, 3);

/** Base delay (ms) for exponential backoff between retries. */
export const RETRY_DELAY_BASE = envInt(import.meta.env.VITE_RETRY_DELAY_BASE, 1000);

/** Max concurrent LLM requests for parallel batch operations (e.g. section generation). */
export const MAX_PARALLEL_LLM_REQUESTS = envInt(import.meta.env.VITE_MAX_PARALLEL_LLM_REQUESTS, 4);
