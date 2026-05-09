/**
 * Central configuration constants for the application.
 */

// ===== Server endpoints =====

/** Base URL of the local server (Express). */
export const SERVER_BASE_URL = import.meta.env.VITE_SERVER_BASE ?? 'http://localhost:5001';

/** Root URL for the JSON API. */
export const API_BASE_URL = `${SERVER_BASE_URL}/api`;

/** Port the preview server is listening on (used by the in-app URL badge). */
export const PREVIEW_PORT = 5001;

// ===== LLM defaults =====

/** Maximum number of retries for failed LLM API calls. */
export const MAX_LLM_RETRIES = 3;

/** Base delay between retries (ms). Exponential backoff: delay = base * 2^attempt. */
export const RETRY_DELAY_BASE = 1000;

/** Maximum number of parallel LLM requests for any operation. */
export const MAX_PARALLEL_LLM_REQUESTS = 4;

/** Default LLM model. The server's getLLMConfig() resolves the actual model from settings. */
export const LLM_MODEL_NAME = 'gemini-2.5-flash';

// ===== Feature toggles =====

/** Enable lazy loading for components and resources. */
export const ENABLE_LAZY_LOADING = true;
