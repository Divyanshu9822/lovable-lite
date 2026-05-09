/**
 * Centralized error handling for the application
 * Manages error states across different operations and provides error recovery mechanisms
 */

import { StateCreator } from 'zustand';

export interface AppError {
  id: string;
  message: string;
  code?: string;
  operation?: string;
  timestamp: Date;
  severity: 'low' | 'medium' | 'high' | 'critical';
  recoverable: boolean;
  context?: Record<string, unknown>;
}

export interface ErrorState {
  // Current errors by operation
  errors: {
    global: AppError | null;
    siteGeneration: AppError | null;
    siteEditing: AppError | null;
    projectOperations: AppError | null;
    deployment: AppError | null;
    fileOperations: AppError | null;
    authentication: AppError | null;
    chat: AppError | null;
  };

  // Error history for debugging
  errorHistory: AppError[];
  maxHistorySize: number;

  // Actions
  setOperationError: (
    operation: keyof ErrorState['errors'],
    error: string | Error | AppError | null
  ) => void;
  clearError: (operation: keyof ErrorState['errors']) => void;
  clearAllErrors: () => void;
  getError: (operation: keyof ErrorState['errors']) => AppError | null;
  hasErrors: () => boolean;
  getErrorsByOperation: (operation: keyof ErrorState['errors']) => AppError | null;
  addToHistory: (error: AppError) => void;
  clearHistory: () => void;
  createError: (
    message: string,
    options?: {
      code?: string;
      operation?: string;
      severity?: AppError['severity'];
      recoverable?: boolean;
      context?: Record<string, unknown>;
    }
  ) => AppError;
}

const initialErrors: ErrorState['errors'] = {
  global: null,
  siteGeneration: null,
  siteEditing: null,
  projectOperations: null,
  deployment: null,
  fileOperations: null,
  authentication: null,
  chat: null,
};

export const createErrorSlice: StateCreator<ErrorState> = (set, get) => ({
  errors: { ...initialErrors },
  errorHistory: [],
  maxHistorySize: 50,

  createError: (
    message: string,
    options: {
      code?: string;
      operation?: string;
      severity?: AppError['severity'];
      recoverable?: boolean;
      context?: Record<string, unknown>;
    } = {}
  ): AppError => {
    return {
      id: `error_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
      message,
      code: options.code,
      operation: options.operation,
      timestamp: new Date(),
      severity: options.severity || 'medium',
      recoverable: options.recoverable ?? true,
      context: options.context,
    };
  },

  setOperationError: (
    operation: keyof ErrorState['errors'],
    error: string | Error | AppError | null
  ) => {
    if (error === null) {
      set((state) => ({
        errors: {
          ...state.errors,
          [operation]: null,
        },
      }));
      return;
    }

    let appError: AppError;

    if (typeof error === 'string') {
      appError = get().createError(error, { operation });
    } else if (error instanceof Error) {
      appError = get().createError(error.message, {
        operation,
        code: error.name,
        context: { stack: error.stack },
      });
    } else {
      appError = error;
    }

    // Add to history
    get().addToHistory(appError);

    set((state) => ({
      errors: {
        ...state.errors,
        [operation]: appError,
      },
    }));
  },

  clearError: (operation: keyof ErrorState['errors']) => {
    set((state) => ({
      errors: {
        ...state.errors,
        [operation]: null,
      },
    }));
  },

  clearAllErrors: () => {
    set({
      errors: { ...initialErrors },
    });
  },

  getError: (operation: keyof ErrorState['errors']) => {
    return get().errors[operation];
  },

  hasErrors: () => {
    const { errors } = get();
    return Object.values(errors).some((error) => error !== null);
  },

  getErrorsByOperation: (operation: keyof ErrorState['errors']) => {
    return get().errors[operation];
  },

  addToHistory: (error: AppError) => {
    set((state) => {
      const newHistory = [error, ...state.errorHistory];

      // Limit history size
      if (newHistory.length > state.maxHistorySize) {
        newHistory.splice(state.maxHistorySize);
      }

      return {
        errorHistory: newHistory,
      };
    });
  },

  clearHistory: () => {
    set({ errorHistory: [] });
  },
});
