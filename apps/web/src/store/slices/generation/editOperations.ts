/**
 * Edit operations state management
 * Handles site editing state - business logic moved to controllers
 */

import { StateCreator } from 'zustand';
import { SiteMap, MultiPageFiles, MultiPageGenerationProgress } from '@/types';
import { SiteEditController } from '@/services/core/controllers';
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
      // Create controller with dependencies
      const controller = new SiteEditController(
        {
          setEditing: state.setEditing,
          setEditProgress: state.setEditProgress,
          setSiteMap: state.setSiteMap,
          setSiteFiles: state.setSiteFiles,
        },
        {
          getComposedSiteFiles: state.getComposedSiteFiles,
        }
      );

      // Execute edit
      return await controller.editSite(userPrompt, siteMap);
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

    // Skip if the same site is already loaded — avoids redundant work on revisits.
    if (
      currentSiteMap?.id === siteMap?.id &&
      currentSiteMap?.pages &&
      currentSiteMap.pages.length > 0
    ) {
      return;
    }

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
      } else {
        // No placeholders to splice in — use the supplied site map as-is.
        restoredSiteMap = siteMap;
      }

      state.setSiteMap(restoredSiteMap);
      state.setSiteFiles(siteFiles);
      state.setEditing(false);
      state.setSiteProgress({
        stage: 'complete',
        currentPage: null,
        currentSection: null,
        completedPages: restoredSiteMap.pages.map((p) => p.id),
        totalPages: restoredSiteMap.pages.length,
        currentPageProgress: { current: 0, total: 0 },
      });

      state.getComposedSiteFiles(restoredSiteMap).catch((error) => {
        console.error('Failed to sync restored site to preview server:', error);
      });
    } else {
      if (siteMap) {
        state.setSiteMap(siteMap);
        state.getComposedSiteFiles(siteMap).catch((error) => {
          console.error('Failed to sync site map to preview server:', error);
        });
      }
      state.setSiteFiles(siteFiles);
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
