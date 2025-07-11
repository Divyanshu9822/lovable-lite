/**
 * Edit operations management
 * Manages prompt-based edits to site sections with wrapping/unwrapping mechanism
 */

import { StateCreator } from 'zustand';
import { SiteMap, MultiPageFiles, MultiPageGenerationProgress } from '@/types';
import { identifyEditTargets, executeEditPlan } from '@/services/core/editing';
import {
  parseSectionsFromFiles,
  hasPlaceholders,
  unwrapSectionCode,
} from '@/utils/sectionPlaceholders';

export interface EditOperationsState {
  // Actions
  editSiteByPrompt: (
    userPrompt: string
  ) => Promise<{ affectedPages: string[]; changeDescription: string }>;

  // Restoration utilities with wrapping/unwrapping
  restoreSiteStateFromFiles: (siteFiles: MultiPageFiles, siteMap?: SiteMap) => void;
}

// Dependencies interface for type safety
interface EditOperationsDependencies {
  siteMap: SiteMap | null;
  setSiteMap: (siteMap: SiteMap) => void;
  setSiteFiles: (files: MultiPageFiles) => void;
  setSelectedFile: (type: string, pageId?: string) => void;
  setEditing: (isEditing: boolean) => void;
  setEditProgress: (
    progress: Partial<{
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
    }>
  ) => void;
  setSiteProgress: (progress: Partial<MultiPageGenerationProgress>) => void;
  getComposedSiteFiles: (siteMap: SiteMap) => Promise<MultiPageFiles>;
  saveProjectToStorage: () => Promise<void>;
}

export const createEditOperationsSlice: StateCreator<EditOperationsState> = (set, get) => ({
  editSiteByPrompt: async (userPrompt: string) => {
    // Get dependencies from combined store
    const state = get() as unknown as EditOperationsDependencies;
    const { siteMap } = state;

    if (!siteMap || siteMap.pages.length === 0) {
      throw new Error('No site generated yet. Please generate a site first.');
    }

    try {
      state.setEditing(true);
      state.setEditProgress({
        current: 0,
        total: 0,
        currentSection: 'Planning site edits...',
        affectedPages: [],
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
      const updatedSiteMap = {
        ...siteMap,
        pages: siteMap.pages.map((page) => {
          const updatedSections =
            page.sections?.map((section) => {
              const isInEditPlan = siteEditPlan.sections.some((es) => es.sectionId === section.id);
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
      };

      state.setSiteMap(updatedSiteMap);
      state.setEditProgress({
        current: 0,
        total: siteEditPlan.sections.length,
        currentSection: 'Planning complete',
        affectedPages: affectedPages,
      });

      // Step 4: Create a progress update function
      const updateProgress = (sectionId: string, status: 'editing' | 'updated' | 'failed') => {
        const currentState = get() as unknown as EditOperationsDependencies;
        const currentSiteMap = currentState.siteMap;

        if (!currentSiteMap) return;

        let completedCount = 0;
        const updatedPages = currentSiteMap.pages.map((page) => ({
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
          affectedPages?.map((page) => ({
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

        currentState.setSiteMap({
          ...currentSiteMap,
          pages: updatedPages,
        });

        currentState.setEditProgress({
          current: completedCount,
          total: siteEditPlan.sections.length,
          currentSection: status === 'editing' ? `Editing section...` : undefined,
          affectedPages: updatedAffectedPages,
        });
      };

      // Step 5: Execute edits across all affected pages
      const editResults = await executeEditPlan(userPrompt, siteMap, updateProgress);

      // Step 6: Update all sections with edited code (including shared components)
      const finalState = get() as unknown as EditOperationsDependencies;
      const finalSiteMap = finalState.siteMap;

      if (!finalSiteMap) {
        throw new Error('Site map lost during editing process');
      }

      // Check if shared components were edited
      const editedNavbar = editResults.get(finalSiteMap.sharedNavbar?.id || '');
      const editedFooter = editResults.get(finalSiteMap.sharedFooter?.id || '');

      const finalUpdatedSiteMap = {
        ...finalSiteMap,
        // Update shared navbar if edited
        sharedNavbar: editedNavbar
          ? {
              ...finalSiteMap.sharedNavbar!,
              html: editedNavbar.html,
              css: editedNavbar.css,
              js: editedNavbar.js,
              isGenerated: true,
              isGenerating: false,
            }
          : finalSiteMap.sharedNavbar,
        // Update shared footer if edited
        sharedFooter: editedFooter
          ? {
              ...finalSiteMap.sharedFooter!,
              html: editedFooter.html,
              css: editedFooter.css,
              js: editedFooter.js,
              isGenerated: true,
              isGenerating: false,
            }
          : finalSiteMap.sharedFooter,
        // Update page sections
        pages: finalSiteMap.pages.map((page) => ({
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
      };

      finalState.setSiteMap(finalUpdatedSiteMap);
      finalState.setEditing(false);
      finalState.setEditProgress({
        current: siteEditPlan.sections.length,
        total: siteEditPlan.sections.length,
        affectedPages: affectedPages.map((page) => ({
          ...page,
          sections: page.sections.map((section) => ({
            ...section,
            status: 'completed' as const,
          })),
        })),
      });

      // Recompose site files after edits
      const composedFiles = await finalState.getComposedSiteFiles(finalUpdatedSiteMap);
      finalState.setSiteFiles(composedFiles);

      // Save changes to storage
      await finalState.saveProjectToStorage();

      // Return information about the edited sections
      return {
        affectedPages: Array.from(affectedPagesMap.keys()),
        changeDescription: siteEditPlan.summary,
      };
    } catch (error) {
      console.error('Error editing site:', error);

      const errorState = get() as unknown as EditOperationsDependencies;
      const errorSiteMap = errorState.siteMap;

      errorState.setEditing(false);

      if (errorSiteMap) {
        errorState.setSiteMap({
          ...errorSiteMap,
          pages: errorSiteMap.pages.map((page) => ({
            ...page,
            sections:
              page.sections?.map((section) => ({
                ...section,
                isGenerating: false,
                isInEditPlan: false,
              })) || [],
          })),
        });
      }

      errorState.setEditProgress({
        current: 0,
        total: 0,
        affectedPages: [],
      });

      throw error;
    }
  },

  restoreSiteStateFromFiles: (siteFiles: MultiPageFiles, siteMap?: SiteMap) => {
    const state = get() as unknown as EditOperationsDependencies;
    const currentSiteMap = state.siteMap;

    // Prevent unnecessary restoration if we already have the same site loaded
    if (
      currentSiteMap?.id === siteMap?.id &&
      currentSiteMap?.pages &&
      currentSiteMap.pages.length > 0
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
            const sectionPlans = (pageInfo.sections || []).map((section) => ({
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
            });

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

      state.setSiteMap(restoredSiteMap);
      state.setSiteFiles(siteFiles);
      // Don't automatically select a file - let the user choose
      // state.setSelectedFile('html', restoredSiteMap.pages[0]?.id);
      state.setEditing(false);
      state.setSiteProgress({
        stage: 'complete',
        currentPage: null,
        currentSection: null,
        completedPages: restoredSiteMap.pages.map((p) => p.id),
        totalPages: restoredSiteMap.pages.length,
        currentPageProgress: { current: 0, total: 0 },
      });
    } else {
      // If no files or site map, reset to empty state
      if (siteMap) {
        state.setSiteMap(siteMap);
      }
      state.setSiteFiles(siteFiles);
      // Don't automatically select a file - let the user choose
      // if (siteMap && siteMap.pages[0]) {
      //   state.setSelectedFile('html', siteMap.pages[0].id);
      // } else {
      //   state.setSelectedFile('html');
      // }
      state.setEditing(false);
      state.setSiteProgress({
        stage: 'planning',
        currentPage: null,
        currentSection: null,
        completedPages: [],
        totalPages: 0,
        currentPageProgress: { current: 0, total: 0 },
      });
    }
  },
});
