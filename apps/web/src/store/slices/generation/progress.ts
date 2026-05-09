/**
 * Progress tracking for site generation and editing.
 *
 * Site progress is a single, normalized state (phase + per-page + per-section).
 * Every mutation is a delta via set(prev => ...) so concurrent updates from
 * parallel section generation can never overwrite each other.
 */

import { StateCreator } from 'zustand';
import type {
  EntityStatus,
  GenerationPhase,
  MultiPageGenerationProgress,
  PageProgress,
  SectionProgress,
} from '@/types';
import { ProgressState, createProgressState } from '@/store/slices/shared/patterns';

export interface GenerationProgressState {
  // Site generation progress (event-sourced)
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

  // Derived progress utilities
  getGenerationProgress: () => ProgressState;
  getEditProgress: () => ProgressState;

  // Site progress — per-entity deltas only
  setPhase: (phase: GenerationPhase) => void;
  setTotalPages: (total: number) => void;
  upsertPage: (page: PageProgress) => void;
  setPagePlanningStatus: (pageId: string, status: EntityStatus) => void;
  setSectionStatus: (pageId: string, sectionId: string, status: EntityStatus) => void;

  // Edit progress
  setEditProgress: (progress: Partial<GenerationProgressState['editProgress']>) => void;
  updateSectionProgress: (sectionId: string, status: 'editing' | 'completed' | 'failed') => void;

  // Flags
  setGeneratingSite: (isGenerating: boolean) => void;
  setEditing: (isEditing: boolean) => void;

  // Reset
  resetProgress: () => void;
}

const initialSiteProgress: MultiPageGenerationProgress = {
  phase: 'idle',
  totalPages: 0,
  pages: {},
};

const initialEditProgress: GenerationProgressState['editProgress'] = {
  current: 0,
  total: 0,
  affectedPages: [],
};

// Number of pages whose every section has status 'done'. Convenience for the
// caller; consumers can derive this themselves too.
export function countCompletedPages(progress: MultiPageGenerationProgress): number {
  let n = 0;
  for (const page of Object.values(progress.pages)) {
    const sections = Object.values(page.sections);
    if (sections.length > 0 && sections.every((s) => s.status === 'done')) n++;
  }
  return n;
}

export const createProgressSlice: StateCreator<GenerationProgressState> = (set, get) => ({
  siteProgress: { ...initialSiteProgress },
  editProgress: { ...initialEditProgress },
  isGeneratingSite: false,
  isEditing: false,

  getGenerationProgress: () => {
    const { siteProgress } = get();
    return createProgressState(countCompletedPages(siteProgress), siteProgress.totalPages);
  },

  getEditProgress: () => {
    const { editProgress } = get();
    return createProgressState(editProgress.current, editProgress.total);
  },

  // Site progress -------------------------------------------------------------

  setPhase: (phase) => {
    set((state) => ({ siteProgress: { ...state.siteProgress, phase } }));
  },

  setTotalPages: (total) => {
    set((state) => ({ siteProgress: { ...state.siteProgress, totalPages: total } }));
  },

  upsertPage: (page) => {
    set((state) => ({
      siteProgress: {
        ...state.siteProgress,
        pages: { ...state.siteProgress.pages, [page.id]: page },
      },
    }));
  },

  setPagePlanningStatus: (pageId, status) => {
    set((state) => {
      const page = state.siteProgress.pages[pageId];
      if (!page) return state;
      return {
        siteProgress: {
          ...state.siteProgress,
          pages: {
            ...state.siteProgress.pages,
            [pageId]: { ...page, planningStatus: status },
          },
        },
      };
    });
  },

  setSectionStatus: (pageId, sectionId, status) => {
    set((state) => {
      const page = state.siteProgress.pages[pageId];
      if (!page) return state;
      const section = page.sections[sectionId];
      if (!section) return state;

      const nextSection: SectionProgress = { ...section, status };
      return {
        siteProgress: {
          ...state.siteProgress,
          pages: {
            ...state.siteProgress.pages,
            [pageId]: {
              ...page,
              sections: { ...page.sections, [sectionId]: nextSection },
            },
          },
        },
      };
    });
  },

  // Edit progress -------------------------------------------------------------

  setEditProgress: (progress) => {
    set((state) => ({
      editProgress: { ...state.editProgress, ...progress },
    }));
  },

  updateSectionProgress: (sectionId, status) => {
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
        })) ?? [];

      let completedCount = 0;
      for (const page of updatedAffectedPages) {
        for (const section of page.sections) {
          if (section.status === 'completed') completedCount++;
        }
      }

      return {
        editProgress: {
          ...state.editProgress,
          current: completedCount,
          affectedPages: updatedAffectedPages,
        },
      };
    });
  },

  // Flags ---------------------------------------------------------------------

  setGeneratingSite: (isGenerating) => {
    set({ isGeneratingSite: isGenerating });
  },

  setEditing: (isEditing) => {
    set({ isEditing });
  },

  // Reset ---------------------------------------------------------------------

  resetProgress: () => {
    set({
      siteProgress: { ...initialSiteProgress },
      editProgress: { ...initialEditProgress },
      isGeneratingSite: false,
      isEditing: false,
    });
  },
});
