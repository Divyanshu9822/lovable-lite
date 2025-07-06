/**
 * Unified Zustand store with refactored slice architecture
 * Combines all slices into a single store with improved separation of concerns
 */

import { create } from 'zustand';
import { devtools } from 'zustand/middleware';

// Import all slice creators
import { AuthState, createAuthSlice } from '@/store/slices/auth';
import { UIState, createUISlice } from '@/store/slices/ui';
import { ProjectsState, createProjectsSlice } from '@/store/slices/projects';
import { ChatState, createChatSlice } from '@/store/slices/chat';

// Import shared slices
import { LoadingState, createLoadingSlice } from '@/store/slices/shared/loading';
import { ErrorState, createErrorSlice } from '@/store/slices/shared/errors';

// Import generation slices
import { GenerationProgressState, createProgressSlice } from '@/store/slices/generation/progress';
import { FilesState, createFilesSlice } from '@/store/slices/generation/files';
import {
  SiteGenerationState,
  createSiteGenerationSlice,
} from '@/store/slices/generation/siteGeneration';
import {
  EditOperationsState,
  createEditOperationsSlice,
} from '@/store/slices/generation/editOperations';

// Combined app state interface
interface AppState
  extends AuthState,
    UIState,
    ProjectsState,
    ChatState,
    LoadingState,
    ErrorState,
    GenerationProgressState,
    FilesState,
    SiteGenerationState,
    EditOperationsState {
  // Global reset action
  resetAllState: () => void;
}

export const useAppStore = create<AppState>()(
  devtools(
    (...args) => ({
      // Auth slice
      ...createAuthSlice(...args),

      // UI slice
      ...createUISlice(...args),

      // Projects slice (unified)
      ...createProjectsSlice(...args),

      // Chat slice
      ...createChatSlice(...args),

      // Shared slices
      ...createLoadingSlice(...args),
      ...createErrorSlice(...args),

      // Generation slices
      ...createProgressSlice(...args),
      ...createFilesSlice(...args),
      ...createSiteGenerationSlice(...args),
      ...createEditOperationsSlice(...args),

      // Global reset action
      resetAllState: () => {
        const [set] = args;
        set((state) => {
          // Call individual reset methods if they exist
          if (typeof state.resetUIState === 'function') {
            state.resetUIState();
          }
          if (typeof state.resetProjectState === 'function') {
            state.resetProjectState();
          }
          if (typeof state.resetChatState === 'function') {
            state.resetChatState();
          }
          if (typeof state.resetAllLoading === 'function') {
            state.resetAllLoading();
          }
          if (typeof state.clearAllErrors === 'function') {
            state.clearAllErrors();
          }
          if (typeof state.resetProgress === 'function') {
            state.resetProgress();
          }
          if (typeof state.clearFiles === 'function') {
            state.clearFiles();
          }
          if (typeof state.resetSiteState === 'function') {
            state.resetSiteState();
          }

          return state;
        });
      },
    }),
    {
      name: 'onyx-store',
      // Enable Redux DevTools with better organization
      serialize: {
        options: {
          // Group related state for better debugging
          map: {
            auth: ['user', 'session', 'isAuthenticated', 'loading'],
            ui: [
              'sidebarVisible',
              'showAuthModal',
              'isCodeEditorCollapsed',
              'showDeployResult',
              'deployResult',
              'isDeploying',
            ],
            projects: ['currentProject', 'userProjects', 'isLoadingProject', 'isLoadingProjects'],
            chat: ['messages', 'isLoading', 'error', 'currentLoadingMessageId'],
            generation: [
              'siteMap',
              'siteFiles',
              'selectedFile',
              'siteProgress',
              'editProgress',
              'isGeneratingSite',
              'isEditing',
            ],
            shared: ['globalLoading', 'loadingStates', 'errors', 'errorHistory'],
          },
        },
      },
    }
  )
);

// Export individual slice types for component usage
export type {
  AuthState,
  UIState,
  ProjectsState,
  ChatState,
  LoadingState,
  ErrorState,
  GenerationProgressState,
  FilesState,
  SiteGenerationState,
  EditOperationsState,
};

// Export the combined app state type
export type { AppState };
