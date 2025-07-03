import { StateCreator } from 'zustand';
import {
  SiteMap,
  MultiPageGenerationProgress,
  MultiPageFiles,
  Section,
  SectionPlan,
  PagePlan,
} from '../../types';
import { generatePagePlan, generateSection } from '../../services/core/pageGenerationService';
import { generateSitePlan } from '../../services/core/sitePlanningService';
import { composeSite } from '../../services/core/siteCompositionService';
import { identifyEditTargets, executeEditPlan } from '../../services/core/siteEditService';
import {
  parseSectionsFromFiles,
  hasPlaceholders,
  unwrapSectionCode,
} from '../../utils/sectionPlaceholders';
import { MAX_PARALLEL_LLM_REQUESTS } from '../../config/constants';

export interface GenerationState {
  // Site state (unified approach)
  siteMap: SiteMap | null;
  siteFiles: MultiPageFiles | null;
  isGeneratingSite: boolean;
  siteProgress: MultiPageGenerationProgress;
  selectedFile: {
    type: 'html' | 'css' | 'js' | 'global-css' | 'global-js';
    pageId?: string;
  } | null;

  // Status flags
  isEditing: boolean;

  // Progress tracking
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

  // Actions
  generateSite: (prompt: string) => Promise<void>;
  editSiteByPrompt: (
    userPrompt: string
  ) => Promise<{ affectedPages: string[]; changeDescription: string }>;
  updateSiteSection: (pageId: string, sectionId: string, updates: Partial<Section>) => void;
  getComposedSiteFiles: () => Promise<MultiPageFiles>;
  setSiteFiles: (files: MultiPageFiles | null) => void;
  setSelectedFile: (type: string, pageId?: string) => void;
  hasGeneratedSite: () => boolean;
  restoreSiteStateFromPlan: (siteMap: SiteMap) => void;
  restoreSiteStateFromFiles: (siteFiles: MultiPageFiles, siteMap?: SiteMap) => void;
  resetGenerationState: () => void;

  // Storage integration
  saveProjectToStorage: () => Promise<void>;
  loadProjectFromStorage: (projectId: string) => Promise<void>;

  // Internal helpers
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

export const createGenerationSlice: StateCreator<GenerationState> = (set, get) => ({
  // Initial state
  siteMap: null,
  siteFiles: null,
  isGeneratingSite: false,
  siteProgress: {
    stage: 'planning',
    currentPage: null,
    currentSection: null,
    completedPages: [],
    totalPages: 0,
    currentPageProgress: {
      current: 0,
      total: 0,
    },
  },
  selectedFile: null,
  isEditing: false,
  editProgress: {
    current: 0,
    total: 0,
    affectedPages: [],
  },

  // Helper function to process sections in parallel with concurrency limit
  generateSectionsInParallel: async (
    sectionPlans: SectionPlan[],
    plan: PagePlan,
    originalPrompt: string,
    pageId: string
  ) => {
    const results: { [key: string]: { html: string; css: string; js: string } } = {};
    const errors: { [key: string]: Error } = {};
    let completedCount = 0;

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
          set((state) => ({
            siteProgress: {
              ...state.siteProgress,
              currentSection: sectionPlan.name,
              currentPageProgress: {
                current: completedCount,
                total: sectionPlans.length,
              },
            },
          }));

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
              siteProgress: {
                ...state.siteProgress,
                currentPageProgress: {
                  current: completedCount,
                  total: sectionPlans.length,
                },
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
              siteProgress: {
                ...state.siteProgress,
                currentPageProgress: {
                  current: completedCount,
                  total: sectionPlans.length,
                },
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

  generateSite: async (prompt: string) => {
    set({
      isGeneratingSite: true,
      siteProgress: {
        stage: 'planning',
        currentPage: null,
        currentSection: null,
        completedPages: [],
        totalPages: 0,
        currentPageProgress: { current: 0, total: 0 },
      },
    });

    try {
      // Step 1: Generate site plan (now includes shared components)
      set({
        siteProgress: {
          stage: 'shared-components',
          currentPage: null,
          currentSection: 'Generating shared navigation and footer...',
          completedPages: [],
          totalPages: 0,
          currentPageProgress: { current: 0, total: 0 },
          sharedComponentsProgress: {
            current: 0,
            total: 2,
            currentComponent: 'navbar',
          },
        },
      });

      const siteMap = await generateSitePlan(prompt);

      set({
        siteMap,
        siteProgress: {
          stage: 'pages',
          currentPage: null,
          currentSection: null,
          completedPages: [],
          totalPages: siteMap.pages.length,
          currentPageProgress: { current: 0, total: 0 },
          sharedComponentsProgress: {
            current: 2,
            total: 2,
          },
        },
      });

      // Step 2: Plan all pages first
      const pagesWithPlans = await get().planAllPages(siteMap, prompt);

      // Step 3: Initialize all pages with their planned sections immediately
      set((state) => {
        if (!state.siteMap) return state;

        const updatedPages = state.siteMap.pages.map((page) => {
          const pageWithPlan = pagesWithPlans.find((p) => p.id === page.id);
          if (pageWithPlan && pageWithPlan.plan.sections) {
            const initialSections: Section[] = pageWithPlan.plan.sections.map(
              (sectionPlan: SectionPlan) => ({
                id: sectionPlan.id,
                type: sectionPlan.type,
                name: sectionPlan.name,
                html: '',
                css: '',
                js: '',
                isGenerated: false,
                isGenerating: false,
              })
            );

            return {
              ...page,
              sections: initialSections,
            };
          }
          return page;
        });

        return {
          siteMap: {
            ...state.siteMap,
            pages: updatedPages,
          },
        };
      });

      // Step 4: Generate sections for each planned page
      const pagesWithContent = await get().generateAllPageSections(pagesWithPlans, prompt);

      // Step 5: Update site map with generated content
      const completedSiteMap = {
        ...siteMap,
        pages: pagesWithContent,
      };

      set({
        siteMap: completedSiteMap,
        selectedFile: { type: 'html', pageId: completedSiteMap.pages[0]?.id },
        siteProgress: {
          stage: 'complete',
          currentPage: null,
          currentSection: null,
          completedPages: completedSiteMap.pages.map((p) => p.id),
          totalPages: completedSiteMap.pages.length,
          currentPageProgress: { current: 0, total: 0 },
        },
        isGeneratingSite: false,
      });

      // Step 6: Compose files for editor and preview
      const composedFiles = await get().getComposedSiteFiles();
      set({ siteFiles: composedFiles });

      // Step 7: Save to storage - this is the key fix!
      await get().saveProjectToStorage();
    } catch (error) {
      console.error('Error generating site:', error);
      set({
        isGeneratingSite: false,
        siteProgress: {
          stage: 'planning',
          currentPage: null,
          currentSection: null,
          completedPages: [],
          totalPages: 0,
          currentPageProgress: { current: 0, total: 0 },
        },
      });
      throw error;
    }
  },

  editSiteByPrompt: async (userPrompt: string) => {
    const { siteMap } = get();
    if (!siteMap || siteMap.pages.length === 0) {
      throw new Error('No site generated yet. Please generate a site first.');
    }

    try {
      set({
        isEditing: true,
        editProgress: {
          current: 0,
          total: 0,
          currentSection: 'Planning site edits...',
          affectedPages: [],
        },
      });

      // Step 1: Plan which pages and sections to edit across the entire site
      const siteEditPlan = await identifyEditTargets(userPrompt, siteMap);

      if (siteEditPlan.sections.length === 0) {
        throw new Error('Could not identify any sections to edit. Please be more specific.');
      }

      // Step 2: Build affected pages structure for progress tracking
      const affectedPagesMap = new Map<
        string,
        {
          id: string;
          title: string;
          sections: Array<{
            id: string;
            name: string;
            status: 'pending' | 'editing' | 'completed';
          }>;
        }
      >();

      siteEditPlan.sections.forEach((planSection) => {
        for (const page of siteMap.pages) {
          const section = page.sections?.find((s) => s.id === planSection.sectionId);
          if (section) {
            if (!affectedPagesMap.has(page.id)) {
              affectedPagesMap.set(page.id, {
                id: page.id,
                title: page.title,
                sections: [],
              });
            }
            affectedPagesMap.get(page.id)!.sections.push({
              id: section.id,
              name: section.name,
              status: 'pending',
            });
            break;
          }
        }
      });

      const affectedPages = Array.from(affectedPagesMap.values());

      // Step 3: Mark sections that are part of the edit plan across all pages
      set((state) => {
        if (!state.siteMap) return state;

        return {
          siteMap: {
            ...state.siteMap,
            pages: state.siteMap.pages.map((page) => {
              const updatedSections =
                page.sections?.map((section) => {
                  const isInEditPlan = siteEditPlan.sections.some(
                    (es) => es.sectionId === section.id
                  );
                  return {
                    ...section,
                    isInEditPlan: isInEditPlan,
                    isGenerating: false,
                    isGenerated: isInEditPlan ? false : section.isGenerated,
                  };
                }) || [];

              return {
                ...page,
                sections: updatedSections,
              };
            }),
          },
          editProgress: {
            current: 0,
            total: siteEditPlan.sections.length,
            currentSection: 'Planning complete',
            affectedPages: affectedPages,
          },
        };
      });

      // Step 4: Create a progress update function
      const updateProgress = (sectionId: string, status: 'editing' | 'updated' | 'failed') => {
        set((state) => {
          if (!state.siteMap) return state;

          let completedCount = 0;
          const updatedPages = state.siteMap.pages.map((page) => ({
            ...page,
            sections:
              page.sections?.map((section) => {
                if (section.id === sectionId) {
                  return {
                    ...section,
                    isGenerating: status === 'editing',
                    isGenerated: status === 'updated',
                  };
                }
                if (section.isInEditPlan && section.isGenerated) {
                  completedCount++;
                }
                return section;
              }) || [],
          }));

          if (status === 'updated') {
            completedCount++;
          }

          // Update affected pages status
          const updatedAffectedPages =
            state.editProgress.affectedPages?.map((page) => ({
              ...page,
              sections: page.sections.map((section) => {
                if (section.id === sectionId) {
                  return {
                    ...section,
                    status:
                      status === 'editing'
                        ? ('editing' as const)
                        : status === 'updated'
                          ? ('completed' as const)
                          : ('pending' as const),
                  };
                }
                return section;
              }),
            })) || [];

          return {
            siteMap: {
              ...state.siteMap,
              pages: updatedPages,
            },
            editProgress: {
              current: completedCount,
              total: siteEditPlan.sections.length,
              currentSection: status === 'editing' ? `Editing section...` : undefined,
              affectedPages: updatedAffectedPages,
            },
          };
        });
      };

      // Step 5: Execute edits across all affected pages
      const editResults = await executeEditPlan(userPrompt, siteMap, updateProgress);

      // Step 6: Update all sections with edited code (including shared components)
      set((state) => {
        if (!state.siteMap) return state;

        // Check if shared components were edited
        const editedNavbar = editResults.get(state.siteMap.sharedNavbar?.id || '');
        const editedFooter = editResults.get(state.siteMap.sharedFooter?.id || '');

        return {
          siteMap: {
            ...state.siteMap,
            // Update shared navbar if edited
            sharedNavbar: editedNavbar
              ? {
                  ...state.siteMap.sharedNavbar!,
                  html: editedNavbar.html,
                  css: editedNavbar.css,
                  js: editedNavbar.js,
                  isGenerated: true,
                  isGenerating: false,
                }
              : state.siteMap.sharedNavbar,
            // Update shared footer if edited
            sharedFooter: editedFooter
              ? {
                  ...state.siteMap.sharedFooter!,
                  html: editedFooter.html,
                  css: editedFooter.css,
                  js: editedFooter.js,
                  isGenerated: true,
                  isGenerating: false,
                }
              : state.siteMap.sharedFooter,
            // Update page sections
            pages: state.siteMap.pages.map((page) => ({
              ...page,
              sections:
                page.sections?.map((section) => {
                  const editedSection = editResults.get(section.id);
                  if (editedSection) {
                    // Unwrap the section code from placeholders for storage in state
                    const unwrappedHtml = unwrapSectionCode(editedSection.html, section.id, 'html');
                    const unwrappedCss = unwrapSectionCode(editedSection.css, section.id, 'css');
                    const unwrappedJs = unwrapSectionCode(editedSection.js, section.id, 'js');

                    return {
                      ...section,
                      html: unwrappedHtml || editedSection.html,
                      css: unwrappedCss || editedSection.css,
                      js: unwrappedJs || editedSection.js,
                      isGenerating: false,
                      isGenerated: true,
                      isInEditPlan: false,
                    };
                  }
                  return {
                    ...section,
                    isInEditPlan: false,
                  };
                }) || [],
            })),
          },
          isEditing: false,
          editProgress: {
            current: siteEditPlan.sections.length,
            total: siteEditPlan.sections.length,
            affectedPages: affectedPages.map((page) => ({
              ...page,
              sections: page.sections.map((section) => ({
                ...section,
                status: 'completed' as const,
              })),
            })),
          },
        };
      });

      // Recompose site files after edits
      const composedFiles = await get().getComposedSiteFiles();
      set({ siteFiles: composedFiles });

      // Save changes to storage
      await get().saveProjectToStorage();

      // Return information about the edited sections
      return {
        affectedPages: Array.from(affectedPagesMap.keys()),
        changeDescription: siteEditPlan.summary,
      };
    } catch (error) {
      console.error('Error editing site:', error);
      set((state) => ({
        isEditing: false,
        siteMap: state.siteMap
          ? {
              ...state.siteMap,
              pages: state.siteMap.pages.map((page) => ({
                ...page,
                sections:
                  page.sections?.map((section) => ({
                    ...section,
                    isGenerating: false,
                    isInEditPlan: false,
                  })) || [],
              })),
            }
          : null,
        editProgress: {
          current: 0,
          total: 0,
          affectedPages: [],
        },
      }));
      throw error;
    }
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

  getComposedSiteFiles: async () => {
    const { siteMap } = get();
    if (!siteMap) {
      throw new Error('No site map available');
    }

    return composeSite(siteMap);
  },

  setSiteFiles: (files: MultiPageFiles | null) => {
    set({ siteFiles: files });
  },

  setSelectedFile: (type: string, pageId?: string) => {
    set({
      selectedFile: {
        type: type as 'html' | 'css' | 'js' | 'global-css' | 'global-js',
        pageId,
      },
    });
  },

  hasGeneratedSite: () => {
    const { siteMap } = get();
    return siteMap !== null && siteMap.pages.length > 0;
  },

  restoreSiteStateFromPlan: (siteMap: SiteMap) => {
    set({
      siteMap,
      selectedFile: { type: 'html', pageId: siteMap.pages[0]?.id },
      isEditing: false,
      isGeneratingSite: false,
      editProgress: { current: 0, total: 0, affectedPages: [] },
      siteProgress: {
        stage: 'complete',
        currentPage: null,
        currentSection: null,
        completedPages: siteMap.pages.map((p) => p.id),
        totalPages: siteMap.pages.length,
        currentPageProgress: { current: 0, total: 0 },
      },
    });

    // Compose site files
    get()
      .getComposedSiteFiles()
      .then((composedFiles) => {
        set({ siteFiles: composedFiles });
      });
  },

  restoreSiteStateFromFiles: (siteFiles: MultiPageFiles, siteMap?: SiteMap) => {
    const currentState = get();

    // Prevent unnecessary restoration if we already have the same site loaded
    if (
      currentState.siteMap?.id === siteMap?.id &&
      currentState.siteMap?.pages &&
      currentState.siteMap.pages.length > 0
    ) {
      console.log('Skipping restoration - same site already loaded');
      return;
    }

    console.log('Restoring site state from files:', {
      hasFiles: !!(Object.keys(siteFiles.pages).length > 0),
      siteMap: !!siteMap,
      hasPlaceholders:
        Object.values(siteFiles.pages).some((page) => hasPlaceholders(page)) ||
        hasPlaceholders({ html: '', css: siteFiles.globalStyles, js: siteFiles.globalScripts }),
    });

    if (Object.keys(siteFiles.pages).length > 0 && siteMap) {
      let restoredSiteMap: SiteMap;

      // Check if files contain section placeholders
      const filesHavePlaceholders =
        Object.values(siteFiles.pages).some((page) => hasPlaceholders(page)) ||
        hasPlaceholders({ html: '', css: siteFiles.globalStyles, js: siteFiles.globalScripts });

      if (filesHavePlaceholders) {
        // Parse sections from placeholders across all pages
        const restoredPages = siteMap.pages.map((pageInfo) => {
          const pageFiles = siteFiles.pages[pageInfo.id];
          if (pageFiles) {
            // Parse sections from this page's files
            const sectionPlans: SectionPlan[] = (pageInfo.sections || []).map((section) => ({
              id: section.id,
              type: section.type,
              name: section.name,
              description: `Restored section: ${section.name}`,
              order: 0,
              requirements: [],
              visualPriority: 'medium' as const,
              contentDensity: 'medium' as const,
            }));

            const restoredSections = parseSectionsFromFiles(pageFiles, {
              id: pageInfo.id,
              title: pageInfo.title,
              description: pageInfo.description,
              domain: siteMap.domain,
              audience: siteMap.audience,
              tone: siteMap.tone,
              sections: sectionPlans,
            } as PagePlan);

            return {
              ...pageInfo,
              sections: restoredSections,
            };
          }
          return pageInfo;
        });

        // Restore shared components from placeholders if they exist
        let restoredNavbar = siteMap.sharedNavbar;
        let restoredFooter = siteMap.sharedFooter;

        if (siteMap.sharedNavbar && siteFiles.sharedComponents.navbar) {
          // Try to extract navbar content from global files or first page
          const firstPageFiles = Object.values(siteFiles.pages)[0];
          if (firstPageFiles && hasPlaceholders(firstPageFiles)) {
            const navbarHtml = unwrapSectionCode(
              firstPageFiles.html,
              siteMap.sharedNavbar.id,
              'html'
            );
            const navbarCss = unwrapSectionCode(
              siteFiles.globalStyles,
              siteMap.sharedNavbar.id,
              'css'
            );
            const navbarJs = unwrapSectionCode(
              siteFiles.globalScripts,
              siteMap.sharedNavbar.id,
              'js'
            );

            if (navbarHtml || navbarCss || navbarJs) {
              restoredNavbar = {
                ...siteMap.sharedNavbar,
                html: navbarHtml || siteMap.sharedNavbar.html,
                css: navbarCss || siteMap.sharedNavbar.css,
                js: navbarJs || siteMap.sharedNavbar.js,
                isGenerated: true,
                isGenerating: false,
              };
            }
          }
        }

        if (siteMap.sharedFooter && siteFiles.sharedComponents.footer) {
          // Try to extract footer content from global files or first page
          const firstPageFiles = Object.values(siteFiles.pages)[0];
          if (firstPageFiles && hasPlaceholders(firstPageFiles)) {
            const footerHtml = unwrapSectionCode(
              firstPageFiles.html,
              siteMap.sharedFooter.id,
              'html'
            );
            const footerCss = unwrapSectionCode(
              siteFiles.globalStyles,
              siteMap.sharedFooter.id,
              'css'
            );
            const footerJs = unwrapSectionCode(
              siteFiles.globalScripts,
              siteMap.sharedFooter.id,
              'js'
            );

            if (footerHtml || footerCss || footerJs) {
              restoredFooter = {
                ...siteMap.sharedFooter,
                html: footerHtml || siteMap.sharedFooter.html,
                css: footerCss || siteMap.sharedFooter.css,
                js: footerJs || siteMap.sharedFooter.js,
                isGenerated: true,
                isGenerating: false,
              };
            }
          }
        }

        restoredSiteMap = {
          ...siteMap,
          pages: restoredPages,
          sharedNavbar: restoredNavbar,
          sharedFooter: restoredFooter,
        };

        console.log(
          'Site state restored from placeholders:',
          restoredPages.length,
          'pages with sections'
        );
      } else {
        // Legacy: When we have a site map but no placeholders, use the provided site map as-is
        restoredSiteMap = siteMap;
        console.log('Site state restored with legacy site map');
      }

      set({
        siteMap: restoredSiteMap,
        siteFiles,
        selectedFile: { type: 'html', pageId: restoredSiteMap.pages[0]?.id },
        isEditing: false,
        isGeneratingSite: false,
        editProgress: { current: 0, total: 0, affectedPages: [] },
        siteProgress: {
          stage: 'complete',
          currentPage: null,
          currentSection: null,
          completedPages: restoredSiteMap.pages.map((p) => p.id),
          totalPages: restoredSiteMap.pages.length,
          currentPageProgress: { current: 0, total: 0 },
        },
      });
    } else {
      // If no files or site map, reset to empty state
      set({
        siteMap: siteMap || null,
        siteFiles: null,
        selectedFile: null,
        isEditing: false,
        isGeneratingSite: false,
        editProgress: { current: 0, total: 0, affectedPages: [] },
        siteProgress: {
          stage: 'planning',
          currentPage: null,
          currentSection: null,
          completedPages: [],
          totalPages: 0,
          currentPageProgress: { current: 0, total: 0 },
        },
      });
    }
  },

  resetGenerationState: () => {
    set({
      siteMap: null,
      siteFiles: null,
      selectedFile: null,
      isEditing: false,
      isGeneratingSite: false,
      editProgress: { current: 0, total: 0, affectedPages: [] },
      siteProgress: {
        stage: 'planning',
        currentPage: null,
        currentSection: null,
        completedPages: [],
        totalPages: 0,
        currentPageProgress: { current: 0, total: 0 },
      },
    });
  },

  // Storage integration methods
  saveProjectToStorage: async () => {
    const state = get();
    const { siteMap, siteFiles } = state;

    // Get project slice methods
    const projectSlice = state as unknown as {
      currentProject: { id: string; prompt: string; plan?: SiteMap } | null;
      createProjectWithStorage: (
        prompt: string,
        files: MultiPageFiles,
        siteMap: SiteMap
      ) => Promise<{ id: string; prompt: string; plan?: SiteMap }>;
      updateProjectFiles: (files: MultiPageFiles, siteMap?: SiteMap) => Promise<{ id: string; prompt: string; plan?: SiteMap }>;
    };

    if (siteMap && siteFiles) {
      try {
        if (projectSlice.currentProject) {
          // Update existing project
          await projectSlice.updateProjectFiles(siteFiles, siteMap);
          console.log('Project files updated in storage');
        } else {
          // This shouldn't happen in normal flow, but handle it gracefully
          console.warn('No current project found when trying to save to storage');
        }
      } catch (error) {
        console.error('Error saving project to storage:', error);
        // Don't throw - this is a background operation
      }
    }
  },

  loadProjectFromStorage: async (projectId: string) => {
    // Get project slice methods
    const state = get();
    const projectSlice = state as unknown as {
      loadProjectWithFiles: (
        projectId: string
      ) => Promise<{ project: { id: string; prompt: string; plan?: SiteMap }; files: MultiPageFiles | null }>;
    };

    try {
      const { project, files } = await projectSlice.loadProjectWithFiles(projectId);

      if (project.plan && files) {
        // Restore state from storage
        get().restoreSiteStateFromFiles(files, project.plan);
      } else if (project.plan) {
        // Restore from plan only
        get().restoreSiteStateFromPlan(project.plan);
      }
    } catch (error) {
      console.error('Error loading project from storage:', error);
      throw error;
    }
  },

  // Modular function to plan all pages sequentially
  planAllPages: async (siteMap: SiteMap, prompt: string) => {
    set({
      siteProgress: {
        stage: 'pages',
        currentPage: null,
        currentSection: null,
        completedPages: [],
        totalPages: siteMap.pages.length,
        currentPageProgress: { current: 0, total: 0 },
      },
    });

    const pagesWithPlans = [];

    for (let i = 0; i < siteMap.pages.length; i++) {
      const pageInfo = siteMap.pages[i];

      set((state) => ({
        siteProgress: {
          ...state.siteProgress,
          currentPage: `Planning ${pageInfo.title} (${i + 1}/${siteMap.pages.length})`,
          currentSection: null,
          currentPageProgress: { current: i, total: siteMap.pages.length },
        },
      }));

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

  // Modular function to generate sections for all planned pages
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

    for (let i = 0; i < pagesWithPlans.length; i++) {
      const pageWithPlan = pagesWithPlans[i];

      set((state) => ({
        siteProgress: {
          ...state.siteProgress,
          stage: 'sections',
          currentPage: pageWithPlan.title,
          currentSection: null,
          currentPageProgress: { current: 0, total: pageWithPlan.plan.sections.length },
        },
      }));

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
      set((state) => ({
        siteProgress: {
          ...state.siteProgress,
          completedPages: [...state.siteProgress.completedPages, pageWithPlan.id],
          currentPageProgress: {
            current: pageWithPlan.plan.sections.length,
            total: pageWithPlan.plan.sections.length,
          },
        },
      }));
    }

    return pagesWithContent;
  },
});
