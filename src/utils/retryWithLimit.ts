import { MAX_LLM_RETRIES, RETRY_DELAY_BASE } from '../config/constants';

/**
 * Runs a function with retry logic and exponential backoff.
 * Provides configurable retry behavior with error filtering and fallback options.
 * @param fn - The async function to run with retries
 * @param options - Configuration options for the retry logic
 * @returns The result of the function if successful
 * @throws The last error encountered if all retries fail
 */
export async function runWithRetries<T>(
  fn: () => Promise<T>,
  options: {
    retries?: number;
    retryDelayBase?: number;
    onRetry?: (error: Error, attempt: number, maxAttempts: number) => void;
    onFailure?: (error: Error, attempts: number) => T | undefined;
    errorFilter?: (error: Error) => boolean;
  } = {}
): Promise<T> {
  const {
    retries = MAX_LLM_RETRIES,
    retryDelayBase = RETRY_DELAY_BASE,
    onRetry,
    onFailure,
    errorFilter = () => true
  } = options;

  let retryCount = 0;
  let lastError: Error | null = null;

  while (retryCount <= retries) {
    try {
      return await fn();
    } catch (error) {
      lastError = error instanceof Error ? error : new Error('Unknown error');
      
      if (!errorFilter(lastError)) {
        throw lastError;
      }
      
      if (retryCount < retries) {
        if (onRetry) {
          onRetry(lastError, retryCount + 1, retries + 1);
        }
        
        const delay = retryDelayBase * Math.pow(2, retryCount);
        
        await new Promise(resolve => setTimeout(resolve, delay));
        retryCount++;
      } else {
        if (onFailure) {
          const fallbackResult = onFailure(lastError, retries + 1);
          if (fallbackResult !== undefined) {
            return fallbackResult;
          }
        }
        
        throw lastError;
      }
    }
  }
  
  throw new Error('Failed after multiple attempts. Please try again.');
}
