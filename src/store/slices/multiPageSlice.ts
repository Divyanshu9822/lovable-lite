import { StateCreator } from 'zustand';
import { SiteMap, MultiPageGenerationProgress, MultiPageFiles } from '../../types/multipage';
import { generateCompleteSite, shouldGenerateMultiPageSite } from '../../services/siteGenService';
import { composeMultiPageSite } from '../../utils/multiPageUtils';

export interface MultiPageState {
  // Site state
  siteMap: SiteMap | null;
  currentPageId: string | null;
  selectedFile: { type: 'html' | 'css' | 'js' | 'global-css' | 'global-js'; pageId?: string } | null;
  
  // Generation state
  isGeneratingMultiPage: boolean;
  multiPageProgress: MultiPageGenerationProgress;
  
  // Composed files
  multiPageFiles: MultiPageFiles | null;
  
  // Actions
  generateMultiPageSite: (prompt: string) => Promise<void>;
  setSiteMap: (siteMap: SiteMap) => void;
  setCurrentPage: (pageId: string) => void;
  setSelectedFile: (type: string, pageId?: string) => void;
  updateGlobalStyles: (css: string) => void;
  updateGlobalScripts: (js: string) => void;
  getComposedMultiPageFiles: () => Promise<MultiPageFiles>;
  setMultiPageFiles: (files: MultiPageFiles | null) => void;
  resetMultiPageState: () => void;
  isMultiPageProject: () => boolean;
  shouldUseMultiPageFlow: (prompt: string) => boolean;
}

export const createMultiPageSlice: StateCreator<MultiPageState> = (set, get) => ({
  // Initial state
  siteMap: null,
  currentPageId: null,
  selectedFile: null,
  isGeneratingMultiPage: false,
  multiPageProgress: {
    stage: 'planning',
    currentPage: null,
    currentSection: null,
    completedPages: [],
    totalPages: 0,
    currentPageProgress: {
      current: 0,
      total: 0
    }
  },
  multiPageFiles: null,

  generateMultiPageSite: async (prompt: string) => {
    set({
      isGeneratingMultiPage: true,
      multiPageProgress: {
        stage: 'planning',
        currentPage: null,
        currentSection: null,
        completedPages: [],
        totalPages: 0,
        currentPageProgress: { current: 0, total: 0 }
      }
    });

    try {
      const siteMap = await generateCompleteSite(
        prompt,
        (stage, pageId, sectionId) => {
          const currentState = get();
          
          if (stage === 'planning') {
            set({
              multiPageProgress: {
                ...currentState.multiPageProgress,
                stage: 'planning'
              }
            });
          } else if (stage === 'pages') {
            set({
              multiPageProgress: {
                ...currentState.multiPageProgress,
                stage: 'pages',
                totalPages: currentState.siteMap?.pages.length || 0
              }
            });
          } else if (stage === 'sections' && pageId) {
            const page = currentState.siteMap?.pages.find(p => p.id === pageId);
            const totalSections = page?.sections?.length || 0;
            const completedSections = page?.sections?.filter(s => s.isGenerated).length || 0;
            
            set({
              multiPageProgress: {
                ...currentState.multiPageProgress,
                stage: 'sections',
                currentPage: pageId,
                currentSection: sectionId || null,
                currentPageProgress: {
                  current: completedSections,
                  total: totalSections
                }
              }
            });
          } else if (stage === 'complete') {
            set({
              multiPageProgress: {
                ...currentState.multiPageProgress,
                stage: 'complete'
              }
            });
          }
        }
      );

      set({
        siteMap,
        currentPageId: siteMap.pages[0]?.id || null,
        selectedFile: { type: 'html', pageId: siteMap.pages[0]?.id },
        isGeneratingMultiPage: false
      });

      // Compose files for editor and preview
      const composedFiles = await get().getComposedMultiPageFiles();
      set({ multiPageFiles: composedFiles });

    } catch (error) {
      console.error('Error generating multi-page site:', error);
      set({
        isGeneratingMultiPage: false,
        multiPageProgress: {
          stage: 'planning',
          currentPage: null,
          currentSection: null,
          completedPages: [],
          totalPages: 0,
          currentPageProgress: { current: 0, total: 0 }
        }
      });
      throw error;
    }
  },

  setSiteMap: (siteMap: SiteMap) => {
    set({
      siteMap,
      currentPageId: siteMap.pages[0]?.id || null,
      selectedFile: { type: 'html', pageId: siteMap.pages[0]?.id }
    });
  },

  setCurrentPage: (pageId: string) => {
    set({ currentPageId: pageId });
  },

  setSelectedFile: (type: string, pageId?: string) => {
    set({
      selectedFile: {
        type: type as 'html' | 'css' | 'js' | 'global-css' | 'global-js',
        pageId
      }
    });
  },

  updateGlobalStyles: (css: string) => {
    const { siteMap } = get();
    if (siteMap) {
      set({
        siteMap: {
          ...siteMap,
          globalStyles: css
        }
      });
    }
  },

  updateGlobalScripts: (js: string) => {
    const { siteMap } = get();
    if (siteMap) {
      set({
        siteMap: {
          ...siteMap,
          globalScripts: js
        }
      });
    }
  },

  getComposedMultiPageFiles: async () => {
    const { siteMap } = get();
    if (!siteMap) {
      throw new Error('No site map available');
    }

    return composeMultiPageSite(siteMap);
  },

  setMultiPageFiles: (files: MultiPageFiles | null) => {
    set({ multiPageFiles: files });
  },

  resetMultiPageState: () => {
    set({
      siteMap: null,
      currentPageId: null,
      selectedFile: null,
      isGeneratingMultiPage: false,
      multiPageProgress: {
        stage: 'planning',
        currentPage: null,
        currentSection: null,
        completedPages: [],
        totalPages: 0,
        currentPageProgress: { current: 0, total: 0 }
      },
      multiPageFiles: null
    });
  },

  isMultiPageProject: () => {
    const { siteMap } = get();
    return siteMap !== null && siteMap.pages.length > 1;
  },

  shouldUseMultiPageFlow: (prompt: string) => {
    return shouldGenerateMultiPageSite(prompt);
  }
});