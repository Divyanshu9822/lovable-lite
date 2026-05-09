/**
 * Central configuration constants for the application.
 */

// ===== LLM Configuration =====

/** Maximum number of retries for failed LLM API calls. */
export const MAX_LLM_RETRIES = 3;

/** Base delay between retries (ms). Exponential backoff: delay = base * 2^attempt. */
export const RETRY_DELAY_BASE = 1000;

/** Maximum number of parallel LLM requests for any operation. */
export const MAX_PARALLEL_LLM_REQUESTS = 4;

/** Default LLM model. The server's getLLMConfig() may override this from settings. */
export const LLM_MODEL_NAME = 'gemini-2.5-flash';

// ===== Feature Toggles =====

/** Enable lazy loading for components and resources. */
export const ENABLE_LAZY_LOADING = true;
