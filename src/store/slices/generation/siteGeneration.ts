/**
 * Site generation state management
 * Handles site generation state - business logic moved to controllers
 */

import { StateCreator } from 'zustand';
import { SiteMap, Section, MultiPageFiles, MultiPageGenerationProgress } from '@/types';
import { SiteGenerationController } from '@/services/core/controllers';

// Dependencies interface for type safety
interface SiteGenerationDependencies {
  setSiteProgress: (progress: Partial<MultiPageGenerationProgress>) => void;
  setSiteFiles: (files: MultiPageFiles | null) => void;
  setGeneratingSite: (isGenerating: boolean) => void;
  setSelectedFile: (file: { type: string; pageId?: string }) => void;
  setEditing: (isEditing: boolean) => void;
  markPageCompleted: (pageId: string) => void;
  getComposedSiteFiles: (siteMap: SiteMap) => Promise<MultiPageFiles>;
  saveProjectToStorage: () => Promise<void>;
}

export interface SiteGenerationState {
  // Site state
  siteMap: SiteMap | null;

  // Actions
  generateSite: (prompt: string) => Promise<void>;
  setSiteMap: (siteMap: SiteMap) => void;
  updateSiteSection: (pageId: string, sectionId: string, updates: Partial<Section>) => void;
  hasGeneratedSite: () => boolean;
  restoreSiteStateFromPlan: (siteMap: SiteMap) => void;
  restoreSiteStateFromFiles: (siteFiles: MultiPageFiles, siteMap?: SiteMap) => void;
  resetSiteState: () => void;
}

export const createSiteGenerationSlice: StateCreator<
  SiteGenerationState,
  [],
  [],
  SiteGenerationState
> = (set, get) => ({
  siteMap: null,

  setSiteMap: (siteMap: SiteMap) => {
    set({ siteMap });
  },

  generateSite: async (prompt: string) => {
    try {
      // Get dependencies from the combined store
      const state = get() as unknown as SiteGenerationDependencies;

      // Create controller with dependencies
      const controller = new SiteGenerationController(
        {
          setSiteProgress: (progress) => {
            // Ensure proper typing for sharedComponentsProgress
            const typedProgress: Partial<MultiPageGenerationProgress> = {
              ...progress,
              sharedComponentsProgress: progress.sharedComponentsProgress
                ? {
                    ...progress.sharedComponentsProgress,
                    currentComponent: progress.sharedComponentsProgress.currentComponent as
                      | 'navbar'
                      | 'footer'
                      | undefined,
                  }
                : undefined,
            };
            state.setSiteProgress(typedProgress);
          },
          setSiteMap: (siteMap) => set({ siteMap }),
          setSiteFiles: state.setSiteFiles,
          setIsGeneratingSite: state.setGeneratingSite,
          setSelectedFile: state.setSelectedFile,
          markPageCompleted: state.markPageCompleted,
        },
        {
          saveProjectToStorage: state.saveProjectToStorage,
        }
      );

      // Execute generation
      await controller.generateSite(prompt);
    } catch (error) {
      console.error('Error generating site:', error);
      throw error;
    }
  },

  updateSiteSection: (pageId: string, sectionId: string, updates: Partial<Section>) => {
    const updatedSiteMap = (() => {
      const currentState = get();
      if (!currentState.siteMap) return null;

      return {
        ...currentState.siteMap,
        pages: currentState.siteMap.pages.map((page) =>
          page.id === pageId
            ? {
                ...page,
                sections:
                  page.sections?.map((section) =>
                    section.id === sectionId ? { ...section, ...updates } : section
                  ) || [],
              }
            : page
        ),
      };
    })();

    if (!updatedSiteMap) return;

    // Update state first
    set({ siteMap: updatedSiteMap });

    // Then sync to preview server
    const state = get() as unknown as SiteGenerationDependencies;
    state
      .getComposedSiteFiles(updatedSiteMap)
      .then(() => {
        console.log('🔄 Section updated and synced to preview server');
      })
      .catch((error) => {
        console.warn('Failed to sync section update to preview server:', error);
      });
  },

  hasGeneratedSite: () => {
    const { siteMap } = get();
    return siteMap !== null && siteMap.pages.length > 0;
  },

  restoreSiteStateFromPlan: (siteMap: SiteMap) => {
    // Get dependencies from combined store
    const state = get() as unknown as SiteGenerationDependencies;

    set({ siteMap });

    // Don't automatically select a file - let the user choose
    // state.setSelectedFile({ type: 'html', pageId: siteMap.pages[0]?.id });
    state.setEditing(false);
    state.setGeneratingSite(false);
    state.setSiteProgress({
      stage: 'complete',
      currentPage: null,
      currentSection: null,
      completedPages: siteMap.pages.map((p) => p.id),
      totalPages: siteMap.pages.length,
      currentPageProgress: { current: 0, total: 0 },
    });

    // Compose site files and auto-sync to preview server
    state.getComposedSiteFiles(siteMap).then((composedFiles) => {
      state.setSiteFiles(composedFiles);
      console.log('🔄 Project restored and synced to preview server');
    });
  },

  restoreSiteStateFromFiles: (siteFiles: MultiPageFiles, siteMap?: SiteMap) => {
    // This is a complex method that will be implemented with the restoration logic
    // For now, we'll implement a basic version
    if (siteMap) {
      set({ siteMap });
      get().restoreSiteStateFromPlan(siteMap);
    }
  },

  resetSiteState: () => {
    set({ siteMap: null });
  },
});
