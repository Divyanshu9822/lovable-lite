/**
 * Central configuration constants for the application.
 * This file contains all application-level configuration values
 * to ensure consistency and maintainability across the codebase.
 */

// ===== LLM Configuration =====

/**
 * Maximum number of retries for failed LLM API calls.
 */
export const MAX_LLM_RETRIES = 3;

/**
 * Base delay between retries (in milliseconds).
 * Uses exponential backoff: delay = RETRY_DELAY_BASE * 2^attempt
 */
export const RETRY_DELAY_BASE = 1000;

/**
 * Maximum number of parallel LLM requests for any operation.
 * Used for both section generation and editing operations.
 */
export const MAX_PARALLEL_LLM_REQUESTS = 4;

/**
 * Default LLM model name to use for content generation.
 */
export const LLM_MODEL_NAME = 'gemini-1.5-flash';

/**
 * LLM provider identifier.
 */
export const LLM_PROVIDER = 'google';

// ===== Feature Toggles =====

/**
 * Enable lazy loading for components and resources.
 */
export const ENABLE_LAZY_LOADING = true;

/**
 * Enable performance tracking and metrics collection.
 */
export const ENABLE_PERFORMANCE_TRACKING = false;

/**
 * Enable memory usage logging for debugging.
 */
export const ENABLE_MEMORY_LOGGING = false;

/**
 * Enable logging to file instead of console only.
 */
export const LOG_TO_FILE = false;

// ===== Export all constants as a single object for convenience =====
export const CONFIG = {
  // LLM Configuration
  MAX_LLM_RETRIES,
  RETRY_DELAY_BASE,
  MAX_PARALLEL_LLM_REQUESTS,
  LLM_MODEL_NAME,
  LLM_PROVIDER,

  // Feature Toggles
  ENABLE_LAZY_LOADING,
  ENABLE_PERFORMANCE_TRACKING,
  ENABLE_MEMORY_LOGGING,
  LOG_TO_FILE,
} as const;

export default CONFIG;
