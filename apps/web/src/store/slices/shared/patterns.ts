/**
 * Shared patterns and utilities for Zustand store slices
 * Provides common async state management patterns and helper functions
 */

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
