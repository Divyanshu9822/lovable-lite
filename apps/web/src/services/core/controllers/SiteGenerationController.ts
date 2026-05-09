import {
  SiteMap,
  MultiPageFiles,
  PagePlan,
  SectionPlan,
  Section,
  EntityStatus,
  GenerationPhase,
  PageProgress,
} from '@/types';
import { generateSitePlan } from '@/services/core/generation/sitePlanningService';
import {
  generatePagePlan,
  generateSection,
} from '@/services/core/generation/pageGenerationService';
import { composeSite } from '@/services/core/composition/siteCompositionService';
import { validatePrompt, validateSiteMap } from '@/utils/validation';
import {
  applySectionUpdate,
  initializePagesWithSections,
} from '@/services/core/generation/sectionStateHelpers';
import { MAX_PARALLEL_LLM_REQUESTS } from '@/config/constants';

export interface SiteGenerationResult {
  siteMap: SiteMap;
  siteFiles: MultiPageFiles;
}

/**
 * Slim handle into the store. Each call is a per-entity delta — no snapshot
 * writes — so concurrent updates from parallel section generation can never
 * overwrite each other.
 */
export interface ProgressTracker {
  // Phase + per-entity progress (event-sourced)
  setPhase: (phase: GenerationPhase) => void;
  setTotalPages: (n: number) => void;
  upsertPage: (page: PageProgress) => void;
  setPagePlanningStatus: (pageId: string, status: EntityStatus) => void;
  setSectionStatus: (pageId: string, sectionId: string, status: EntityStatus) => void;

  // SiteMap mutations
  setSiteMap: (siteMap: SiteMap) => void;
  applyToSiteMap: (updater: (prev: SiteMap) => SiteMap) => void;

  // Files + flag
  setSiteFiles: (files: MultiPageFiles) => void;
  setIsGeneratingSite: (isGenerating: boolean) => void;
}

interface PageWithPlan {
  id: string;
  title: string;
  description: string;
  url: string;
  priority: string;
  pageType: string;
  plan: PagePlan;
}

/**
 * Orchestrates the prompt → SiteMap → MultiPageFiles pipeline.
 * Persistence (createVersion + assistant message) is the caller's job.
 */
export class SiteGenerationController {
  constructor(private progressTracker: ProgressTracker) {}

  async generateSite(prompt: string): Promise<SiteGenerationResult> {
    try {
      validatePrompt(prompt);

      this.progressTracker.setIsGeneratingSite(true);
      this.progressTracker.setPhase('planning');

      // Step 1: Plan site structure (also generates shared navbar + footer
      // internally; their progress is opaque to us so it folds into 'planning')
      const siteMap = await this.planSiteStructure(prompt);
      this.progressTracker.setSiteMap(siteMap);

      // Seed per-page progress entries before we start planning their sections.
      this.progressTracker.setTotalPages(siteMap.pages.length);
      for (const page of siteMap.pages) {
        this.progressTracker.upsertPage({
          id: page.id,
          title: page.title,
          planningStatus: 'pending',
          sections: {},
        });
      }

      // Step 2: Plan each page's section list
      this.progressTracker.setPhase('page-planning');
      const pagesWithPlans = await this.planAllPages(siteMap, prompt);

      // Step 3: Initialize page sections in the siteMap from the plans
      const initializedSiteMap = initializePagesWithSections(siteMap, pagesWithPlans);
      this.progressTracker.setSiteMap(initializedSiteMap);

      // Step 4: Generate sections page-by-page (parallel within a page)
      this.progressTracker.setPhase('sections');
      const completedSiteMap = await this.generateAllPageSections(
        initializedSiteMap,
        pagesWithPlans,
        prompt
      );

      // Step 5: Compose files + finalize
      this.progressTracker.setPhase('finalizing');
      const siteFiles = await this.composeSiteFiles(completedSiteMap);
      this.progressTracker.setIsGeneratingSite(false);

      return { siteMap: completedSiteMap, siteFiles };
    } catch (error) {
      console.error('Site generation controller error:', error);
      this.progressTracker.setIsGeneratingSite(false);
      this.progressTracker.setPhase('idle');
      throw error;
    }
  }

  // Step 1 ---------------------------------------------------------------------

  private async planSiteStructure(prompt: string): Promise<SiteMap> {
    const siteMap = await generateSitePlan(prompt);
    validateSiteMap(siteMap);
    return siteMap;
  }

  // Step 2 ---------------------------------------------------------------------

  private async planAllPages(siteMap: SiteMap, prompt: string): Promise<PageWithPlan[]> {
    const pagesWithPlans: PageWithPlan[] = [];

    for (const pageInfo of siteMap.pages) {
      this.progressTracker.setPagePlanningStatus(pageInfo.id, 'in-progress');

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

      // Seed sections in the progress tree (status 'pending' until generated).
      this.progressTracker.upsertPage({
        id: pageInfo.id,
        title: pageInfo.title,
        planningStatus: 'done',
        sections: Object.fromEntries(
          (pagePlan.sections ?? []).map((s) => [
            s.id,
            { id: s.id, name: s.name, status: 'pending' as EntityStatus },
          ])
        ),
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

  // Step 4 ---------------------------------------------------------------------

  private async generateAllPageSections(
    siteMap: SiteMap,
    pagesWithPlans: PageWithPlan[],
    prompt: string
  ): Promise<SiteMap> {
    let currentSiteMap = siteMap;

    for (const pageWithPlan of pagesWithPlans) {
      const updatedSections = await this.generateSectionsInParallel(
        pageWithPlan.plan.sections,
        pageWithPlan.plan,
        prompt,
        pageWithPlan.id
      );

      // Reflect the page's final sections in the controller-local siteMap so
      // the next page's section generation has up-to-date context.
      currentSiteMap = {
        ...currentSiteMap,
        pages: currentSiteMap.pages.map((page) =>
          page.id === pageWithPlan.id ? { ...page, sections: updatedSections } : page
        ),
      };
    }

    return currentSiteMap;
  }

  /**
   * Section generation for a single page, parallel within MAX_PARALLEL_LLM_REQUESTS.
   * SiteMap updates use applyToSiteMap (atomic read-modify-write) so concurrent
   * batch results can never overwrite each other.
   */
  private async generateSectionsInParallel(
    sectionPlans: SectionPlan[],
    plan: PagePlan,
    originalPrompt: string,
    pageId: string
  ): Promise<Section[]> {
    const completed: Section[] = [];

    for (let i = 0; i < sectionPlans.length; i += MAX_PARALLEL_LLM_REQUESTS) {
      const batch = sectionPlans.slice(i, i + MAX_PARALLEL_LLM_REQUESTS);

      // Mark every section in the batch as in-progress (both progress + siteMap).
      for (const sectionPlan of batch) {
        this.progressTracker.setSectionStatus(pageId, sectionPlan.id, 'in-progress');
        this.progressTracker.applyToSiteMap((prev) =>
          applySectionUpdate(prev, pageId, sectionPlan.id, { isGenerating: true })
        );
      }

      const batchPromises = batch.map(async (sectionPlan) => {
        try {
          const sectionCode = await generateSection(sectionPlan, plan, originalPrompt, completed);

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

          this.progressTracker.applyToSiteMap((prev) =>
            applySectionUpdate(prev, pageId, sectionPlan.id, {
              html: section.html,
              css: section.css,
              js: section.js,
              isGenerated: true,
              isGenerating: false,
            })
          );
          this.progressTracker.setSectionStatus(pageId, sectionPlan.id, 'done');
          return section;
        } catch (error) {
          console.error(`Error generating section ${sectionPlan.name}:`, error);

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

          this.progressTracker.applyToSiteMap((prev) =>
            applySectionUpdate(prev, pageId, sectionPlan.id, {
              html: failedSection.html,
              isGenerated: false,
              isGenerating: false,
            })
          );
          this.progressTracker.setSectionStatus(pageId, sectionPlan.id, 'failed');
          return failedSection;
        }
      });

      const batchResults = await Promise.all(batchPromises);
      completed.push(...batchResults);
    }

    return completed;
  }

  // Step 5 ---------------------------------------------------------------------

  private async composeSiteFiles(siteMap: SiteMap): Promise<MultiPageFiles> {
    const composedFiles = await composeSite(siteMap);
    this.progressTracker.setSiteFiles(composedFiles);
    return composedFiles;
  }
}
