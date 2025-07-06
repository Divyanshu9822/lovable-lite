import { SiteMap, MultiPageFiles, Message, PagePlan, Section, SectionType } from '@/types';
import { generateSitePlan } from '@/services/core/generation/sitePlanningService';
import { composeSite } from '@/services/core/composition/siteCompositionService';
import { validatePrompt, validateSiteMap } from '@/services/infrastructure/validation';
import { createErrorMessage } from '@/services/infrastructure/errors';

export interface SiteGenerationDependencies {
  // Progress tracking
  setSiteProgress: (progress: {
    stage: 'planning' | 'shared-components' | 'pages' | 'sections' | 'complete';
    currentPage?: string | null;
    currentSection?: string | null;
    completedPages: string[];
    totalPages: number;
    currentPageProgress: { current: number; total: number };
    sharedComponentsProgress?: { current: number; total: number; currentComponent?: string };
  }) => void;

  setSiteMap: (siteMap: SiteMap) => void;
  setSiteFiles: (files: MultiPageFiles) => void;
  setIsGeneratingSite: (isGenerating: boolean) => void;
  setSelectedFile: (file: {
    type: 'html' | 'css' | 'js' | 'global-css' | 'global-js';
    pageId?: string;
  }) => void;

  // Page generation methods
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

  // Storage integration
  saveProjectToStorage: () => Promise<void>;
}

/**
 * Orchestrates the complete site generation flow.
 * Manages site generation with proper state management and progress tracking.
 */
export class SiteGenerationOrchestrator {
  /**
   * Executes the complete site generation flow with dependency injection
   * @param prompt - The user prompt to generate the site
   * @param dependencies - Injected dependencies for generation operations
   */
  static async executeSiteGenerationFlow(
    prompt: string,
    dependencies: SiteGenerationDependencies
  ): Promise<{ siteMap: SiteMap; siteFiles: MultiPageFiles }> {
    try {
      validatePrompt(prompt);

      dependencies.setIsGeneratingSite(true);
      dependencies.setSiteProgress({
        stage: 'planning',
        currentPage: null,
        currentSection: null,
        completedPages: [],
        totalPages: 0,
        currentPageProgress: { current: 0, total: 0 },
      });

      // Step 1: Generate site plan (includes shared components)
      dependencies.setSiteProgress({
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
      });

      const siteMap = await generateSitePlan(prompt);
      validateSiteMap(siteMap);

      dependencies.setSiteMap(siteMap);
      dependencies.setSiteProgress({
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
      });

      // Step 2: Plan all pages first
      const pagesWithPlans = await dependencies.planAllPages(siteMap, prompt);

      // Step 3: Initialize all pages with their planned sections immediately
      const updatedSiteMap = this.initializePagesWithSections(siteMap, pagesWithPlans);
      dependencies.setSiteMap(updatedSiteMap);

      // Step 4: Generate sections for each planned page
      const pagesWithContent = await dependencies.generateAllPageSections(pagesWithPlans, prompt);

      // Step 5: Update site map with generated content
      const completedSiteMap = {
        ...updatedSiteMap,
        pages: pagesWithContent,
      };

      dependencies.setSiteMap(completedSiteMap);
      dependencies.setSelectedFile({ type: 'html', pageId: completedSiteMap.pages[0]?.id });
      dependencies.setSiteProgress({
        stage: 'complete',
        currentPage: null,
        currentSection: null,
        completedPages: completedSiteMap.pages.map((p) => p.id),
        totalPages: completedSiteMap.pages.length,
        currentPageProgress: { current: 0, total: 0 },
      });

      // Step 6: Compose files for editor and preview
      const composedFiles = await composeSite(completedSiteMap);
      dependencies.setSiteFiles(composedFiles);

      // Step 7: Save to storage
      await dependencies.saveProjectToStorage();

      dependencies.setIsGeneratingSite(false);

      return { siteMap: completedSiteMap, siteFiles: composedFiles };
    } catch (error) {
      console.error('Site generation flow error:', error);
      dependencies.setIsGeneratingSite(false);
      dependencies.setSiteProgress({
        stage: 'planning',
        currentPage: null,
        currentSection: null,
        completedPages: [],
        totalPages: 0,
        currentPageProgress: { current: 0, total: 0 },
      });
      throw error;
    }
  }

  /**
   * Initialize pages with their planned sections
   */
  private static initializePagesWithSections(
    siteMap: SiteMap,
    pagesWithPlans: Array<{
      id: string;
      plan: { sections: Array<{ id: string; type: SectionType; name: string }> };
    }>
  ): SiteMap {
    const updatedPages = siteMap.pages.map((page) => {
      const pageWithPlan = pagesWithPlans.find((p) => p.id === page.id);
      if (pageWithPlan && pageWithPlan.plan.sections) {
        const initialSections: Section[] = pageWithPlan.plan.sections.map((sectionPlan) => ({
          id: sectionPlan.id,
          type: sectionPlan.type,
          name: sectionPlan.name,
          html: '',
          css: '',
          js: '',
          isGenerated: false,
          isGenerating: false,
        }));

        return {
          ...page,
          sections: initialSections,
        };
      }
      return page;
    });

    return {
      ...siteMap,
      pages: updatedPages,
    };
  }

  /**
   * Create success message for site generation.
   * Builds a formatted success message for site generation operations.
   */
  static createSiteGenerationSuccessMessage(siteMap: SiteMap): Message {
    validateSiteMap(siteMap);

    const successMessage = `✅ Site generated successfully!\n\nCreated ${siteMap.pages.length} pages for your ${siteMap.siteName}. You can now preview each page and edit the content using the file explorer.`;

    return {
      id: (Date.now() + 1).toString(),
      type: 'assistant',
      content: successMessage,
      timestamp: new Date(),
      siteMap: siteMap,
    };
  }

  /**
   * Create error message for site generation.
   * Builds a formatted error message from an error object.
   */
  static createErrorMessage(error: Error): Message {
    return createErrorMessage(error);
  }

  /**
   * Wait for site generation to complete.
   * Polls the dependencies state until generation is finished or times out.
   */
  static waitForSiteGenerationCompletion(checkIsGenerating: () => boolean): Promise<void> {
    return new Promise((resolve, reject) => {
      const timeout = setTimeout(() => {
        reject(new Error('Site generation timeout'));
      }, 600000); // 10 minutes for site generation

      const checkGeneration = () => {
        if (!checkIsGenerating()) {
          clearTimeout(timeout);
          resolve();
        } else {
          setTimeout(checkGeneration, 1000);
        }
      };

      checkGeneration();
    });
  }
}
