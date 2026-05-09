/**
 * UI state management
 * Handles modal visibility, toasts, loading overlays, and UI interactions
 */

import { StateCreator } from 'zustand';

interface DeployResult {
  success: boolean;
  deployUrl?: string;
  claimUrl?: string;
  error?: string;
}

export interface UIState {
  // Modal states
  showDeployResult: boolean;

  // Sidebar states
  sidebarVisible: boolean;
  isSidebarHovering: boolean;

  // Editor states
  isCodeEditorCollapsed: boolean;
  viewMode: 'preview' | 'code';
  isFullscreen: boolean;

  // Deployment states
  isDeploying: boolean;
  deployResult: DeployResult | null;

  // Loading states for various operations
  isCreatingProject: boolean;

  // Actions
  setSidebarVisible: (visible: boolean) => void;
  toggleCodeEditor: () => void;
  setViewMode: (mode: 'preview' | 'code') => void;
  setFullscreen: (fullscreen: boolean) => void;
  setDeployment: (isDeploying: boolean, result?: DeployResult | null) => void;
  showDeployModal: (show: boolean) => void;
  setSidebarHovering: (hovering: boolean) => void;
  setCreatingProject: (creating: boolean) => void;

  // Utility actions
  resetUIState: () => void;
}

const initialState = {
  showDeployResult: false,
  sidebarVisible: false,
  isSidebarHovering: false,
  isCodeEditorCollapsed: false,
  viewMode: 'preview' as const,
  isFullscreen: false,
  isDeploying: false,
  deployResult: null,
  isCreatingProject: false,
};

export const createUISlice: StateCreator<UIState> = (set, get) => ({
  ...initialState,

  setSidebarVisible: (visible: boolean) => {
    set({ sidebarVisible: visible });
  },

  toggleCodeEditor: () => {
    set((state) => ({ isCodeEditorCollapsed: !state.isCodeEditorCollapsed }));
  },

  setViewMode: (mode: 'preview' | 'code') => {
    set({ viewMode: mode });
  },

  setFullscreen: (fullscreen: boolean) => {
    set({ isFullscreen: fullscreen });
  },

  setDeployment: (isDeploying: boolean, result?: DeployResult | null) => {
    set({
      isDeploying,
      deployResult: result !== undefined ? result : get().deployResult,
      showDeployResult: false, // Reset modal when starting new deployment
    });
  },

  showDeployModal: (show: boolean) => {
    set({ showDeployResult: show });
  },

  setSidebarHovering: (hovering: boolean) => {
    set({ isSidebarHovering: hovering });
  },

  setCreatingProject: (creating: boolean) => {
    set({ isCreatingProject: creating });
  },

  resetUIState: () => {
    set({ ...initialState });
  },
});
