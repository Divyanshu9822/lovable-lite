import { Message } from '../../../types';

/**
 * Creates a standardized error message for the chat interface
 * @param error - The error that occurred
 * @returns Formatted error message object
 */
export function createErrorMessage(error: Error): Message {
  return {
    id: (Date.now() + 1).toString(),
    type: 'assistant',
    content: error.message || 'An error occurred while processing your request.',
    timestamp: new Date(),
  };
}

/**
 * Formats error messages for consistent display
 * @param error - The error to format
 * @param context - Additional context about where the error occurred
 * @returns Formatted error string
 */
export function formatError(error: Error, context?: string): string {
  const baseMessage = error.message || 'An unknown error occurred';
  return context ? `${context}: ${baseMessage}` : baseMessage;
}

/**
 * Checks if an error is retryable based on common patterns
 * @param error - The error to check
 * @returns Whether the error should be retried
 */
export function isRetryableError(error: Error): boolean {
  const retryablePatterns = [
    'network',
    'timeout',
    'rate limit',
    'temporary',
    'service unavailable',
    'internal server error',
  ];

  const errorMessage = error.message.toLowerCase();
  return retryablePatterns.some((pattern) => errorMessage.includes(pattern));
}

/**
 * Checks if an error is related to API key issues
 * @param error - The error to check
 * @returns Whether the error is API key related
 */
export function isApiKeyError(error: Error): boolean {
  return error.message.includes('API key');
}
