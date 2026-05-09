/**
 * Returns true when an error appears to be an LLM API-key problem.
 * Used by retry logic to fail fast instead of burning attempts on a bad key.
 */
export function isApiKeyError(error: Error): boolean {
  return error.message.includes('API key');
}
