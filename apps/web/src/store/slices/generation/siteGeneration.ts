/**
 * Site generation state.
 * Owns the in-memory siteMap. Generation business logic is delegated to the
 * SiteGenerationController, which receives a small ProgressTracker handle so
 * progress events flow into the progress slice via per-entity deltas.
 */

import { StateCreator } from 'zustand';
import { SiteMap, Section, MultiPageFiles } from '@/types';
import { SiteGenerationController } from '@/services/core/controllers';
import type { AppState } from '@/store';

export interface SiteGenerationState {
  // Site state
  siteMap: SiteMap | null;

  // Actions
  generateSite: (prompt: string) => Promise<void>;
  setSiteMap: (siteMap: SiteMap) => void;
  /** Atomic update — read-modify-write the latest siteMap. Use during parallel work. */
  applyToSiteMap: (updater: (prev: SiteMap) => SiteMap) => void;
  updateSiteSection: (pageId: string, sectionId: string, updates: Partial<Section>) => void;
  hasGeneratedSite: () => boolean;
  restoreSiteStateFromPlan: (siteMap: SiteMap) => void;
  restoreSiteStateFromFiles: (siteFiles: MultiPageFiles, siteMap?: SiteMap) => void;
  resetSiteState: () => void;
}

export const createSiteGenerationSlice: StateCreator<AppState, [], [], SiteGenerationState> = (
  set,
  get
) => ({
  siteMap: null,

  setSiteMap: (siteMap) => {
    set({ siteMap });
  },

  applyToSiteMap: (updater) => {
    set((state) => (state.siteMap ? { siteMap: updater(state.siteMap) } : state));
  },

  generateSite: async (prompt: string) => {
    try {
      const state = get();

      const controller = new SiteGenerationController({
        // Phase + page + section deltas
        setPhase: state.setPhase,
        setTotalPages: state.setTotalPages,
        upsertPage: state.upsertPage,
        setPagePlanningStatus: state.setPagePlanningStatus,
        setSectionStatus: state.setSectionStatus,

        // SiteMap mutations
        setSiteMap: (siteMap) => set({ siteMap }),
        applyToSiteMap: get().applyToSiteMap,

        // Files + flag
        setSiteFiles: state.setSiteFiles,
        setIsGeneratingSite: state.setGeneratingSite,
      });

      await controller.generateSite(prompt);
    } catch (error) {
      console.error('Error generating site:', error);
      throw error;
    }
  },

  updateSiteSection: (pageId, sectionId, updates) => {
    const currentState = get();
    if (!currentState.siteMap) return;

    const updatedSiteMap: SiteMap = {
      ...currentState.siteMap,
      pages: currentState.siteMap.pages.map((page) =>
        page.id === pageId
          ? {
              ...page,
              sections:
                page.sections?.map((section) =>
                  section.id === sectionId ? { ...section, ...updates } : section
                ) ?? [],
            }
          : page
      ),
    };

    set({ siteMap: updatedSiteMap });

    get()
      .getComposedSiteFiles(updatedSiteMap)
      .catch((error) => {
        console.error('Failed to sync section update to preview server:', error);
      });
  },

  hasGeneratedSite: () => {
    const { siteMap } = get();
    return siteMap !== null && siteMap.pages.length > 0;
  },

  restoreSiteStateFromPlan: (siteMap) => {
    const state = get();

    set({ siteMap });

    state.setEditing(false);
    state.setGeneratingSite(false);
    state.setPhase('complete');

    state.getComposedSiteFiles(siteMap).then((composedFiles) => {
      state.setSiteFiles(composedFiles);
    });
  },

  restoreSiteStateFromFiles: (siteFiles, siteMap) => {
    if (siteMap) {
      set({ siteMap });
      get().restoreSiteStateFromPlan(siteMap);
    }
  },

  resetSiteState: () => {
    set({ siteMap: null });
  },
});
