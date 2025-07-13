import { SiteMap, MultiPageFiles, PagePlan, SectionPlan, Section, SectionType } from '@/types';
import { generateSitePlan } from '@/services/core/generation/sitePlanningService';
import {
  generatePagePlan,
  generateSection,
} from '@/services/core/generation/pageGenerationService';
import { composeSite } from '@/services/core/composition/siteCompositionService';
import { validatePrompt, validateSiteMap } from '@/services/infrastructure/validation';
import { MAX_PARALLEL_LLM_REQUESTS } from '@/config/constants';

export interface SiteGenerationResult {
  siteMap: SiteMap;
  siteFiles: MultiPageFiles;
}

export interface ProgressTracker {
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
  markPageCompleted: (pageId: string) => void;
}

export interface StorageService {
  saveProjectToStorage: () => Promise<void>;
}

/**
 * Centralized controller for AI-powered site generation.
 * Encapsulates the complete site generation workflow from prompt to final files.
 */
export class SiteGenerationController {
  constructor(
    private progressTracker: ProgressTracker,
    private storageService: StorageService
  ) {}

  /**
   * Main site generation flow
   * @param prompt - User's site generation prompt
   * @returns Complete site map and files
   */
  async generateSite(prompt: string): Promise<SiteGenerationResult> {
    try {
      validatePrompt(prompt);

      this.progressTracker.setIsGeneratingSite(true);
      this.progressTracker.setSiteProgress({
        stage: 'planning',
        currentPage: null,
        currentSection: null,
        completedPages: [],
        totalPages: 0,
        currentPageProgress: { current: 0, total: 0 },
      });

      // Step 1: Plan site structure (includes shared components)
      const siteMap = await this.planSiteStructure(prompt);
      this.progressTracker.setSiteMap(siteMap);

      // Step 2: Plan all pages
      const pagesWithPlans = await this.planAllPages(siteMap, prompt);

      // Step 3: Initialize pages with planned sections
      const initializedSiteMap = this.initializePagesWithSections(siteMap, pagesWithPlans);
      this.progressTracker.setSiteMap(initializedSiteMap);

      // Step 4: Generate all page sections
      const completedSiteMap = await this.generateAllPageSections(
        initializedSiteMap,
        pagesWithPlans,
        prompt
      );

      // Step 5: Compose final files
      const siteFiles = await this.composeSiteFiles(completedSiteMap);

      // Step 6: Finalize generation
      await this.finalizeGeneration(completedSiteMap);

      return { siteMap: completedSiteMap, siteFiles };
    } catch (error) {
      console.error('Site generation controller error:', error);
      this.progressTracker.setIsGeneratingSite(false);
      this.progressTracker.setSiteProgress({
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
   * Step 1: Plan site structure including shared components
   */
  private async planSiteStructure(prompt: string): Promise<SiteMap> {
    this.progressTracker.setSiteProgress({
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

    this.progressTracker.setSiteProgress({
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

    return siteMap;
  }

  /**
   * Step 2: Plan all pages with their sections
   */
  private async planAllPages(
    siteMap: SiteMap,
    prompt: string
  ): Promise<
    Array<{
      id: string;
      title: string;
      description: string;
      url: string;
      priority: string;
      pageType: string;
      plan: PagePlan;
    }>
  > {
    this.progressTracker.setSiteProgress({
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

      this.progressTracker.setSiteProgress({
        stage: 'pages',
        currentPage: `Planning ${pageInfo.title} (${i + 1}/${siteMap.pages.length})`,
        currentSection: null,
        completedPages: [],
        totalPages: siteMap.pages.length,
        currentPageProgress: { current: i, total: siteMap.pages.length },
      });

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
  }

  /**
   * Step 3: Initialize pages with their planned sections
   */
  private initializePagesWithSections(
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
   * Step 4: Generate all page sections
   */
  private async generateAllPageSections(
    siteMap: SiteMap,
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
  ): Promise<SiteMap> {
    let currentSiteMap = siteMap;

    for (let i = 0; i < pagesWithPlans.length; i++) {
      const pageWithPlan = pagesWithPlans[i];

      this.progressTracker.setSiteProgress({
        stage: 'sections',
        currentPage: pageWithPlan.title,
        currentSection: null,
        completedPages: currentSiteMap.pages.slice(0, i).map((p) => p.id),
        totalPages: currentSiteMap.pages.length,
        currentPageProgress: { current: 0, total: pageWithPlan.plan.sections.length },
      });

      // Generate all sections for this page
      const updatedSections = await this.generateSectionsInParallel(
        currentSiteMap,
        pageWithPlan.plan.sections,
        pageWithPlan.plan,
        prompt,
        pageWithPlan.id
      );

      // Update current site map with generated sections
      currentSiteMap = {
        ...currentSiteMap,
        pages: currentSiteMap.pages.map((page) =>
          page.id === pageWithPlan.id ? { ...page, sections: updatedSections } : page
        ),
      };

      // Update progress tracker
      this.progressTracker.setSiteMap(currentSiteMap);
      this.progressTracker.markPageCompleted(pageWithPlan.id);
    }

    this.progressTracker.setSiteProgress({
      stage: 'complete',
      currentPage: null,
      currentSection: null,
      completedPages: currentSiteMap.pages.map((p) => p.id),
      totalPages: currentSiteMap.pages.length,
      currentPageProgress: { current: 0, total: 0 },
    });

    return currentSiteMap;
  }

  /**
   * Generate sections in parallel for a single page
   */
  private async generateSectionsInParallel(
    currentSiteMap: SiteMap,
    sectionPlans: SectionPlan[],
    plan: PagePlan,
    originalPrompt: string,
    pageId: string
  ): Promise<Section[]> {
    // Find the current page to get its initial sections
    const currentPage = currentSiteMap.pages.find((p) => p.id === pageId);
    const sections: Section[] = currentPage?.sections || [];
    let completedCount = 0;

    // Process sections in batches to respect concurrency limit
    for (let i = 0; i < sectionPlans.length; i += MAX_PARALLEL_LLM_REQUESTS) {
      const batch = sectionPlans.slice(i, i + MAX_PARALLEL_LLM_REQUESTS);

      // Mark all sections in this batch as generating
      batch.forEach((sectionPlan) => {
        const sectionIndex = sections.findIndex((s) => s.id === sectionPlan.id);
        if (sectionIndex !== -1) {
          sections[sectionIndex] = { ...sections[sectionIndex], isGenerating: true };
        }
        // Update site map to show section is generating
        this.updateSiteMapSectionState(currentSiteMap, pageId, sectionPlan.id, {
          isGenerating: true,
        });
      });

      const batchPromises = batch.map(async (sectionPlan) => {
        try {
          // Update progress with current section name
          this.progressTracker.setSiteProgress({
            stage: 'sections',
            currentPage: currentPage?.title || null,
            currentSection: sectionPlan.name,
            completedPages: currentSiteMap.pages
              .slice(
                0,
                currentSiteMap.pages.findIndex((p) => p.id === pageId)
              )
              .map((p) => p.id),
            totalPages: currentSiteMap.pages.length,
            currentPageProgress: {
              current: completedCount,
              total: sectionPlans.length,
            },
          });

          // Get already generated sections for context
          const generatedSections = sections.filter((s) => s.isGenerated);

          const sectionCode = await generateSection(
            sectionPlan,
            plan,
            originalPrompt,
            generatedSections
          );

          const section: Section = {
            id: sectionPlan.id,
            type: sectionPlan.type,
            name: sectionPlan.name,
            html: sectionCode.html,
            css: sectionCode.css,
            js: sectionCode.js,
            isGenerated: true,
            isGenerating: false,
          };

          // Update the section in the array
          const sectionIndex = sections.findIndex((s) => s.id === sectionPlan.id);
          if (sectionIndex !== -1) {
            sections[sectionIndex] = section;
          }

          // Update site map to show section is completed
          this.updateSiteMapSectionState(currentSiteMap, pageId, sectionPlan.id, {
            html: sectionCode.html,
            css: sectionCode.css,
            js: sectionCode.js,
            isGenerated: true,
            isGenerating: false,
          });

          completedCount++;
          return section;
        } catch (error) {
          console.error(`Error generating section ${sectionPlan.name}:`, error);
          completedCount++;

          const failedSection: Section = {
            id: sectionPlan.id,
            type: sectionPlan.type,
            name: sectionPlan.name,
            html: `<section class="error-section"><h2>Failed to generate ${sectionPlan.name}</h2><p>Please try regenerating this section.</p></section>`,
            css: '',
            js: '',
            isGenerated: false,
            isGenerating: false,
          };

          // Update the section in the array
          const sectionIndex = sections.findIndex((s) => s.id === sectionPlan.id);
          if (sectionIndex !== -1) {
            sections[sectionIndex] = failedSection;
          }

          // Update site map to show section failed
          this.updateSiteMapSectionState(currentSiteMap, pageId, sectionPlan.id, {
            html: failedSection.html,
            isGenerated: false,
            isGenerating: false,
          });

          return failedSection;
        }
      });

      await Promise.all(batchPromises);
    }

    return sections;
  }

  /**
   * Helper method to update section state in site map
   */
  private updateSiteMapSectionState(
    siteMap: SiteMap,
    pageId: string,
    sectionId: string,
    updates: Partial<Section>
  ): void {
    const updatedSiteMap = {
      ...siteMap,
      pages: siteMap.pages.map((page) =>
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
    this.progressTracker.setSiteMap(updatedSiteMap);
  }

  /**
   * Step 5: Compose final site files
   */
  private async composeSiteFiles(siteMap: SiteMap): Promise<MultiPageFiles> {
    const composedFiles = await composeSite(siteMap);
    this.progressTracker.setSiteFiles(composedFiles);
    return composedFiles;
  }

  /**
   * Step 6: Finalize generation
   */
  private async finalizeGeneration(siteMap: SiteMap): Promise<void> {
    this.progressTracker.setSelectedFile({ type: 'html', pageId: siteMap.pages[0]?.id });
    this.progressTracker.setIsGeneratingSite(false);

    // Save to storage
    await this.storageService.saveProjectToStorage();
  }
}
