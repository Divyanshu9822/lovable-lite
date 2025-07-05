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
  showAuthModal: boolean;
  showDeployResult: boolean;

  // Sidebar states
  sidebarVisible: boolean;
  isSidebarHovering: boolean;

  // Editor states
  isCodeEditorCollapsed: boolean;
  viewMode: 'preview' | 'code';
  isFullscreen: boolean;

  // User menu state
  isUserMenuOpen: boolean;

  // Deployment states
  isDeploying: boolean;
  deployResult: DeployResult | null;

  // Loading states for various operations
  isCreatingProject: boolean;

  // Actions
  setSidebarVisible: (visible: boolean) => void;
  setShowAuthModal: (show: boolean) => void;
  toggleCodeEditor: () => void;
  setViewMode: (mode: 'preview' | 'code') => void;
  setFullscreen: (fullscreen: boolean) => void;
  setDeployment: (isDeploying: boolean, result?: DeployResult | null) => void;
  showDeployModal: (show: boolean) => void;
  setSidebarHovering: (hovering: boolean) => void;
  setUserMenuOpen: (open: boolean) => void;
  setCreatingProject: (creating: boolean) => void;

  // Utility actions
  resetUIState: () => void;
}

const initialState = {
  showAuthModal: false,
  showDeployResult: false,
  sidebarVisible: false,
  isSidebarHovering: false,
  isCodeEditorCollapsed: false,
  viewMode: 'preview' as const,
  isFullscreen: false,
  isUserMenuOpen: false,
  isDeploying: false,
  deployResult: null,
  isCreatingProject: false,
};

export const createUISlice: StateCreator<UIState> = (set, get) => ({
  ...initialState,

  setSidebarVisible: (visible: boolean) => {
    set({ sidebarVisible: visible });
  },

  setShowAuthModal: (show: boolean) => {
    set({ showAuthModal: show });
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

  setUserMenuOpen: (open: boolean) => {
    set({ isUserMenuOpen: open });
  },

  setCreatingProject: (creating: boolean) => {
    set({ isCreatingProject: creating });
  },

  resetUIState: () => {
    set({ ...initialState });
  },
});
