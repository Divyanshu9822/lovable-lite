import { StateCreator } from 'zustand';

export interface DeployResult {
  success: boolean;
  deployUrl?: string;
  claimUrl?: string;
  error?: string;
}

export interface UIState {
  sidebarVisible: boolean;
  showAuthModal: boolean;
  workspaceViewMode: 'preview' | 'code';
  isCodeEditorCollapsed: boolean;
  showDeployResult: boolean;
  deployResult: DeployResult | null;
  isDeploying: boolean;
  
  // Sidebar trigger state
  isSidebarHovering: boolean;
  
  // User menu state
  isUserMenuOpen: boolean;
  
  // Loading states for various operations
  isCreatingProject: boolean;
  
  // Actions
  setSidebarVisible: (visible: boolean) => void;
  setShowAuthModal: (show: boolean) => void;
  setWorkspaceViewMode: (mode: 'preview' | 'code') => void;
  toggleCodeEditor: () => void;
  setDeployment: (isDeploying: boolean, result?: DeployResult | null) => void;
  showDeployModal: (show: boolean) => void;
  setSidebarHovering: (hovering: boolean) => void;
  setUserMenuOpen: (open: boolean) => void;
  setCreatingProject: (creating: boolean) => void;
}

export const createUISlice: StateCreator<UIState> = (set, get) => ({
  sidebarVisible: false,
  showAuthModal: false,
  workspaceViewMode: 'preview',
  isCodeEditorCollapsed: false,
  showDeployResult: false,
  deployResult: null,
  isDeploying: false,
  isSidebarHovering: false,
  isUserMenuOpen: false,
  isCreatingProject: false,

  setSidebarVisible: (visible: boolean) => {
    set({ sidebarVisible: visible });
  },

  setShowAuthModal: (show: boolean) => {
    set({ showAuthModal: show });
  },

  setWorkspaceViewMode: (mode: 'preview' | 'code') => {
    set({ workspaceViewMode: mode });
  },

  toggleCodeEditor: () => {
    set((state) => ({ isCodeEditorCollapsed: !state.isCodeEditorCollapsed }));
  },

  setDeployment: (isDeploying: boolean, result?: DeployResult | null) => {
    set({
      isDeploying,
      deployResult: result !== undefined ? result : get().deployResult,
      showDeployResult: false // Reset modal when starting new deployment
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
});
