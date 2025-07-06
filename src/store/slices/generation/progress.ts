/**
 * Progress tracking for site generation and editing operations
 * Manages progress indicators, states, and flags for generation workflows
 */

import { StateCreator } from 'zustand';
import { MultiPageGenerationProgress } from '@/types';
import { ProgressState, createProgressState } from '@/store/slices/shared/patterns';

export interface GenerationProgressState {
  // Site generation progress
  siteProgress: MultiPageGenerationProgress;

  // Edit operation progress
  editProgress: {
    current: number;
    total: number;
    currentSection?: string;
    affectedPages?: Array<{
      id: string;
      title: string;
      sections: Array<{
        id: string;
        name: string;
        status: 'pending' | 'editing' | 'completed';
      }>;
    }>;
  };

  // Status flags
  isGeneratingSite: boolean;
  isEditing: boolean;

  // Progress utilities
  getGenerationProgress: () => ProgressState;
  getEditProgress: () => ProgressState;

  // Actions
  setSiteProgress: (progress: Partial<MultiPageGenerationProgress>) => void;
  setEditProgress: (progress: Partial<GenerationProgressState['editProgress']>) => void;
  setGeneratingSite: (isGenerating: boolean) => void;
  setEditing: (isEditing: boolean) => void;
  resetProgress: () => void;
  updateSectionProgress: (sectionId: string, status: 'editing' | 'completed' | 'failed') => void;
  markPageCompleted: (pageId: string) => void;
  setCurrentOperation: (stage: string, page?: string, section?: string) => void;
}

const initialSiteProgress: MultiPageGenerationProgress = {
  stage: 'planning',
  currentPage: null,
  currentSection: null,
  completedPages: [],
  totalPages: 0,
  currentPageProgress: {
    current: 0,
    total: 0,
  },
};

const initialEditProgress: GenerationProgressState['editProgress'] = {
  current: 0,
  total: 0,
  affectedPages: [],
};

export const createProgressSlice: StateCreator<GenerationProgressState> = (set, get) => ({
  siteProgress: { ...initialSiteProgress },
  editProgress: { ...initialEditProgress },
  isGeneratingSite: false,
  isEditing: false,

  getGenerationProgress: () => {
    const { siteProgress } = get();
    return createProgressState(siteProgress.completedPages.length, siteProgress.totalPages);
  },

  getEditProgress: () => {
    const { editProgress } = get();
    return createProgressState(editProgress.current, editProgress.total);
  },

  setSiteProgress: (progress: Partial<MultiPageGenerationProgress>) => {
    set((state) => ({
      siteProgress: {
        ...state.siteProgress,
        ...progress,
        // Ensure nested objects are properly merged
        currentPageProgress: progress.currentPageProgress
          ? { ...state.siteProgress.currentPageProgress, ...progress.currentPageProgress }
          : state.siteProgress.currentPageProgress,
        sharedComponentsProgress: progress.sharedComponentsProgress
          ? { ...state.siteProgress.sharedComponentsProgress, ...progress.sharedComponentsProgress }
          : state.siteProgress.sharedComponentsProgress,
      },
    }));
  },

  setEditProgress: (progress: Partial<GenerationProgressState['editProgress']>) => {
    set((state) => ({
      editProgress: {
        ...state.editProgress,
        ...progress,
      },
    }));
  },

  setGeneratingSite: (isGenerating: boolean) => {
    set({ isGeneratingSite: isGenerating });
  },

  setEditing: (isEditing: boolean) => {
    set({ isEditing: isEditing });
  },

  resetProgress: () => {
    set({
      siteProgress: { ...initialSiteProgress },
      editProgress: { ...initialEditProgress },
      isGeneratingSite: false,
      isEditing: false,
    });
  },

  updateSectionProgress: (sectionId: string, status: 'editing' | 'completed' | 'failed') => {
    set((state) => {
      const updatedAffectedPages =
        state.editProgress.affectedPages?.map((page) => ({
          ...page,
          sections: page.sections.map((section) => {
            if (section.id === sectionId) {
              return {
                ...section,
                status: (status === 'failed' ? 'pending' : status) as
                  | 'pending'
                  | 'editing'
                  | 'completed',
              };
            }
            return section;
          }),
        })) || [];

      // Calculate new progress
      let completedCount = 0;
      updatedAffectedPages.forEach((page) => {
        page.sections.forEach((section) => {
          if (section.status === 'completed') {
            completedCount++;
          }
        });
      });

      return {
        editProgress: {
          ...state.editProgress,
          current: completedCount,
          affectedPages: updatedAffectedPages,
        },
      };
    });
  },

  markPageCompleted: (pageId: string) => {
    set((state) => ({
      siteProgress: {
        ...state.siteProgress,
        completedPages: state.siteProgress.completedPages.includes(pageId)
          ? state.siteProgress.completedPages
          : [...state.siteProgress.completedPages, pageId],
      },
    }));
  },

  setCurrentOperation: (stage: string, page?: string, section?: string) => {
    set((state) => ({
      siteProgress: {
        ...state.siteProgress,
        stage: stage as MultiPageGenerationProgress['stage'],
        currentPage: page || null,
        currentSection: section || null,
      },
    }));
  },
});
