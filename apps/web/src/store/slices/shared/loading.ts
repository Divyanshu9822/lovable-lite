/**
 * Shared loading states across the application
 * Centralizes loading state management for different operations
 */

import { StateCreator } from 'zustand';

export interface LoadingState {
  // Global loading states
  globalLoading: boolean;

  // Specific operation loading states
  loadingStates: {
    siteGeneration: boolean;
    siteEditing: boolean;
    projectSaving: boolean;
    projectLoading: boolean;
    projectCreating: boolean;
    projectDeleting: boolean;
    deployment: boolean;
    fileOperations: boolean;
  };

  // Actions
  setGlobalLoading: (loading: boolean) => void;
  setOperationLoading: (operation: keyof LoadingState['loadingStates'], loading: boolean) => void;
  isAnyLoading: () => boolean;
  getLoadingState: (operation: keyof LoadingState['loadingStates']) => boolean;
  resetAllLoading: () => void;
}

const initialLoadingStates: LoadingState['loadingStates'] = {
  siteGeneration: false,
  siteEditing: false,
  projectSaving: false,
  projectLoading: false,
  projectCreating: false,
  projectDeleting: false,
  deployment: false,
  fileOperations: false,
};

export const createLoadingSlice: StateCreator<LoadingState> = (set, get) => ({
  globalLoading: false,
  loadingStates: { ...initialLoadingStates },

  setGlobalLoading: (loading: boolean) => {
    set({ globalLoading: loading });
  },

  setOperationLoading: (operation: keyof LoadingState['loadingStates'], loading: boolean) => {
    set((state) => ({
      loadingStates: {
        ...state.loadingStates,
        [operation]: loading,
      },
    }));
  },

  isAnyLoading: () => {
    const { globalLoading, loadingStates } = get();
    return globalLoading || Object.values(loadingStates).some((loading) => loading);
  },

  getLoadingState: (operation: keyof LoadingState['loadingStates']) => {
    return get().loadingStates[operation];
  },

  resetAllLoading: () => {
    set({
      globalLoading: false,
      loadingStates: { ...initialLoadingStates },
    });
  },
});
