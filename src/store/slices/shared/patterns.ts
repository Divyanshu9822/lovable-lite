/**
 * Shared patterns and utilities for Zustand store slices
 * Provides common async state management patterns and helper functions
 */

// Common async state pattern
export interface AsyncState {
  isLoading: boolean;
  error: string | null;
}

// Helper type for async actions
export type AsyncAction<T extends unknown[] = [], R = void> = (...args: T) => Promise<R>;

// Wrapper for async actions with consistent error handling
export const withAsync = <T extends unknown[], R>(
  action: AsyncAction<T, R>,
  setLoading: (loading: boolean) => void,
  setError: (error: string | null) => void
): AsyncAction<T, R> => {
  return async (...args: T): Promise<R> => {
    setLoading(true);
    setError(null);

    try {
      const result = await action(...args);
      setLoading(false);
      return result;
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'An unknown error occurred';
      setError(errorMessage);
      setLoading(false);
      throw error;
    }
  };
};

// Safe dispatch helper that catches and logs errors
export const safeDispatch = <T extends unknown[]>(
  action: (...args: T) => void,
  errorHandler?: (error: Error) => void
) => {
  return (...args: T): void => {
    try {
      action(...args);
    } catch (error) {
      const err = error instanceof Error ? error : new Error('Unknown error in dispatch');
      console.error('Error in safe dispatch:', err);
      if (errorHandler) {
        errorHandler(err);
      }
    }
  };
};

// Progress tracking utilities
export interface ProgressState {
  current: number;
  total: number;
  percentage: number;
}

export const createProgressState = (current: number = 0, total: number = 0): ProgressState => ({
  current,
  total,
  percentage: total > 0 ? Math.round((current / total) * 100) : 0,
});

export const updateProgress = (
  state: ProgressState,
  current?: number,
  total?: number
): ProgressState => ({
  current: current ?? state.current,
  total: total ?? state.total,
  percentage:
    (total ?? state.total) > 0
      ? Math.round(((current ?? state.current) / (total ?? state.total)) * 100)
      : 0,
});

// Retry mechanism for failed operations
export const withRetry = async <T>(
  operation: () => Promise<T>,
  maxRetries: number = 3,
  delay: number = 1000
): Promise<T> => {
  let lastError: Error;

  for (let attempt = 1; attempt <= maxRetries; attempt++) {
    try {
      return await operation();
    } catch (error) {
      lastError = error instanceof Error ? error : new Error('Unknown error');

      if (attempt === maxRetries) {
        throw lastError;
      }

      // Wait before retrying
      await new Promise((resolve) => setTimeout(resolve, delay * attempt));
    }
  }

  throw lastError!;
};

// Debounce utility for frequent updates
export const debounce = <T extends unknown[]>(
  func: (...args: T) => void,
  wait: number
): ((...args: T) => void) => {
  let timeout: NodeJS.Timeout;

  return (...args: T): void => {
    clearTimeout(timeout);
    timeout = setTimeout(() => func(...args), wait);
  };
};

// Common state reset pattern
export const createResetState = <T extends Record<string, unknown>>(initialState: T) => {
  return (): T => ({ ...initialState });
};
