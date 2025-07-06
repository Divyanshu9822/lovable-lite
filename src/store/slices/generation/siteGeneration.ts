/**
 * Site generation workflow management
 * Handles prompt-driven site generation flow and orchestration
 */

import { StateCreator } from 'zustand';
import {
  SiteMap,
  Section,
  SectionPlan,
  PagePlan,
  MultiPageFiles,
  MultiPageGenerationProgress,
} from '../../../types';
import { generatePagePlan, generateSection } from '../../../services/core/generation';
import { SiteGenerationOrchestrator } from '../../../services/core/orchestration';
import { MAX_PARALLEL_LLM_REQUESTS } from '../../../config/constants';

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

  // Internal helpers for orchestration
  generateSectionsInParallel: (
    sectionPlans: SectionPlan[],
    plan: PagePlan,
    originalPrompt: string,
    pageId: string
  ) => Promise<{
    results: { [key: string]: { html: string; css: string; js: string } };
    errors: { [key: string]: Error };
  }>;
  planAllPages: (
    siteMap: SiteMap,
    prompt: string
  ) => Promise<
    Array<{
      id: string;
      title: string;
      description: string;
      url: string;
      priority: string;
      pageType: string;
      plan: PagePlan;
    }>
  >;
  generateAllPageSections: (
    pagesWithPlans: Array<{
      id: string;
      title: string;
      description: string;
      url: string;
      priority: string;
      pageType: string;
      plan: PagePlan;
    }>,
    prompt: string
  ) => Promise<
    Array<{
      id: string;
      title: string;
      description: string;
      url: string;
      priority: 'primary' | 'secondary' | 'tertiary';
      pageType:
        | 'home'
        | 'about'
        | 'services'
        | 'products'
        | 'contact'
        | 'blog'
        | 'pricing'
        | 'faq'
        | 'team'
        | 'portfolio'
        | 'careers';
      sections: Section[];
    }>
  >;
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

      // Use the SiteGenerationOrchestrator with dependency injection
      await SiteGenerationOrchestrator.executeSiteGenerationFlow(prompt, {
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
        planAllPages: get().planAllPages,
        generateAllPageSections: get().generateAllPageSections,
        saveProjectToStorage: state.saveProjectToStorage,
      });
    } catch (error) {
      console.error('Error generating site:', error);
      throw error;
    }
  },

  generateSectionsInParallel: async (
    sectionPlans: SectionPlan[],
    plan: PagePlan,
    originalPrompt: string,
    pageId: string
  ) => {
    const results: { [key: string]: { html: string; css: string; js: string } } = {};
    const errors: { [key: string]: Error } = {};
    let completedCount = 0;

    // Get progress update function from combined store
    const state = get() as unknown as Pick<SiteGenerationDependencies, 'setSiteProgress'>;

    // Function to process a single section batch
    const processSectionBatch = async (batch: SectionPlan[]) => {
      // Mark all sections in this batch as generating
      batch.forEach((sectionPlan) => {
        set((state) => {
          if (!state.siteMap) return state;

          return {
            siteMap: {
              ...state.siteMap,
              pages: state.siteMap.pages.map((page) =>
                page.id === pageId
                  ? {
                      ...page,
                      sections:
                        page.sections?.map((section) =>
                          section.id === sectionPlan.id
                            ? { ...section, isGenerating: true }
                            : section
                        ) || [],
                    }
                  : page
              ),
            },
          };
        });
      });

      const batchPromises = batch.map(async (sectionPlan) => {
        try {
          // Update progress
          state.setSiteProgress({
            currentSection: sectionPlan.name,
            currentPageProgress: {
              current: completedCount,
              total: sectionPlans.length,
            },
          });

          // Get current site map for context
          const currentState = get();
          const siteMap = currentState.siteMap;

          // Get already generated sections for context
          const currentPage = siteMap?.pages.find((p) => p.id === pageId);
          const generatedSections = currentPage?.sections?.filter((s) => s.isGenerated) || [];

          const sectionCode = await generateSection(
            sectionPlan,
            plan,
            originalPrompt,
            generatedSections
          );
          results[sectionPlan.id] = sectionCode;

          completedCount++;

          // Update section in site map
          set((state) => {
            if (!state.siteMap) return state;

            return {
              siteMap: {
                ...state.siteMap,
                pages: state.siteMap.pages.map((page) =>
                  page.id === pageId
                    ? {
                        ...page,
                        sections:
                          page.sections?.map((section) =>
                            section.id === sectionPlan.id
                              ? {
                                  ...section,
                                  html: sectionCode.html,
                                  css: sectionCode.css,
                                  js: sectionCode.js,
                                  isGenerated: true,
                                  isGenerating: false,
                                }
                              : section
                          ) || [],
                      }
                    : page
                ),
              },
            };
          });
        } catch (error) {
          console.error(`Error generating section ${sectionPlan.name}:`, error);
          errors[sectionPlan.id] = error instanceof Error ? error : new Error('Unknown error');
          completedCount++;

          // Mark section as failed but continue with others
          set((state) => {
            if (!state.siteMap) return state;

            return {
              siteMap: {
                ...state.siteMap,
                pages: state.siteMap.pages.map((page) =>
                  page.id === pageId
                    ? {
                        ...page,
                        sections:
                          page.sections?.map((section) =>
                            section.id === sectionPlan.id
                              ? {
                                  ...section,
                                  html: `<section class="error-section"><h2>Failed to generate ${sectionPlan.name}</h2><p>Please try regenerating this section.</p></section>`,
                                  isGenerated: false,
                                  isGenerating: false,
                                }
                              : section
                          ) || [],
                      }
                    : page
                ),
              },
            };
          });
        }
      });

      await Promise.all(batchPromises);
    };

    // Process sections in batches to respect concurrency limit
    for (let i = 0; i < sectionPlans.length; i += MAX_PARALLEL_LLM_REQUESTS) {
      const batch = sectionPlans.slice(i, i + MAX_PARALLEL_LLM_REQUESTS);
      await processSectionBatch(batch);
    }

    return { results, errors };
  },

  planAllPages: async (siteMap: SiteMap, prompt: string) => {
    // Get progress update function from combined store
    const state = get() as unknown as Pick<SiteGenerationDependencies, 'setSiteProgress'>;

    state.setSiteProgress({
      stage: 'pages',
      currentPage: null,
      currentSection: null,
      completedPages: [],
      totalPages: siteMap.pages.length,
      currentPageProgress: { current: 0, total: 0 },
    });

    const pagesWithPlans = [];

    for (let i = 0; i < siteMap.pages.length; i++) {
      const pageInfo = siteMap.pages[i];

      state.setSiteProgress({
        currentPage: `Planning ${pageInfo.title} (${i + 1}/${siteMap.pages.length})`,
        currentSection: null,
        currentPageProgress: { current: i, total: siteMap.pages.length },
      });

      // Generate page plan for this specific page
      const pagePlan = await generatePagePlan(prompt, {
        siteName: siteMap.siteName,
        siteDescription: siteMap.siteDescription,
        domain: siteMap.domain,
        audience: siteMap.audience,
        tone: siteMap.tone,
        pages: siteMap.pages.map((p) => ({
          title: p.title,
          url: p.url,
          description: p.description,
          pageType: p.pageType,
        })),
        id: pageInfo.id,
        title: pageInfo.title,
        description: pageInfo.description,
        url: pageInfo.url,
        priority: pageInfo.priority,
        pageType: pageInfo.pageType,
      });

      pagesWithPlans.push({
        id: pageInfo.id,
        title: pageInfo.title,
        description: pageInfo.description,
        url: pageInfo.url,
        priority: pageInfo.priority,
        pageType: pageInfo.pageType,
        plan: pagePlan,
      });
    }

    return pagesWithPlans;
  },

  generateAllPageSections: async (
    pagesWithPlans: Array<{
      id: string;
      title: string;
      description: string;
      url: string;
      priority: string;
      pageType: string;
      plan: PagePlan;
    }>,
    prompt: string
  ) => {
    const pagesWithContent = [];

    // Get progress update function from combined store
    const state = get() as unknown as Pick<
      SiteGenerationDependencies,
      'setSiteProgress' | 'markPageCompleted'
    >;

    for (let i = 0; i < pagesWithPlans.length; i++) {
      const pageWithPlan = pagesWithPlans[i];

      state.setSiteProgress({
        stage: 'sections',
        currentPage: pageWithPlan.title,
        currentSection: null,
        currentPageProgress: { current: 0, total: pageWithPlan.plan.sections.length },
      });

      // Generate all sections for this page in parallel
      await get().generateSectionsInParallel(
        pageWithPlan.plan.sections,
        pageWithPlan.plan,
        prompt,
        pageWithPlan.id
      );

      // Get the generated sections from the site map
      const currentState = get();
      const currentPage = currentState.siteMap?.pages.find((p) => p.id === pageWithPlan.id);
      const pageSections = currentPage?.sections || [];

      // Add completed page
      const pageWithSections = {
        id: pageWithPlan.id,
        title: pageWithPlan.title,
        description: pageWithPlan.description,
        url: pageWithPlan.url,
        priority: pageWithPlan.priority as 'primary' | 'secondary' | 'tertiary',
        pageType: pageWithPlan.pageType as
          | 'home'
          | 'about'
          | 'services'
          | 'products'
          | 'contact'
          | 'blog'
          | 'pricing'
          | 'faq'
          | 'team'
          | 'portfolio'
          | 'careers',
        sections: pageSections,
      };

      pagesWithContent.push(pageWithSections);

      // Update completed pages
      state.markPageCompleted(pageWithPlan.id);
      state.setSiteProgress({
        currentPageProgress: {
          current: pageWithPlan.plan.sections.length,
          total: pageWithPlan.plan.sections.length,
        },
      });
    }

    return pagesWithContent;
  },

  updateSiteSection: (pageId: string, sectionId: string, updates: Partial<Section>) => {
    set((state) => {
      if (!state.siteMap) return state;

      return {
        siteMap: {
          ...state.siteMap,
          pages: state.siteMap.pages.map((page) =>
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
        },
      };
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

    state.setSelectedFile({ type: 'html', pageId: siteMap.pages[0]?.id });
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

    // Compose site files
    state.getComposedSiteFiles(siteMap).then((composedFiles) => {
      state.setSiteFiles(composedFiles);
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
