import { SiteMap, Section, EditPlan } from '../../../types';
import { formatCode } from '../../../utils/codeFormatter';
import { createContentGenerator } from '../../llm/geminiClient';
import { runWithRetries } from '../../../utils/retryWithLimit';
import { validatePrompt, validateSiteMap } from '../../infrastructure/validation';
import { isApiKeyError } from '../../infrastructure/errors';
import { MAX_PARALLEL_LLM_REQUESTS } from '../../../config/constants';
import {
  EDIT_PLANNING_SYSTEM_PROMPT,
  SECTION_EDIT_SYSTEM_PROMPT,
  getSiteEditPlanningPrompt,
  getSiteEditSectionPrompt,
} from '../../../prompts/pageEditPrompts';
import { wrapSectionCode } from '../../../utils/sectionPlaceholders';

/**
 * Analyzes user edit request and identifies which sections need to be modified across the entire site.
 * Uses AI to determine which pages and sections should be updated based on the user's request.
 * @param userPrompt - The user's edit request
 * @param siteMap - The current site map for context
 * @returns Promise resolving to an edit plan with target sections across pages
 */
export async function identifyEditTargets(userPrompt: string, siteMap: SiteMap): Promise<EditPlan> {
  validatePrompt(userPrompt);
  validateSiteMap(siteMap);

  return runWithRetries(
    async () => {
      const generateContent = createContentGenerator(EDIT_PLANNING_SYSTEM_PROMPT);

      const contextPrompt = getSiteEditPlanningPrompt(userPrompt, siteMap);

      const responseText = await generateContent(contextPrompt);

      const parsedResponse = JSON.parse(responseText);

      if (
        !parsedResponse.sections ||
        !Array.isArray(parsedResponse.sections) ||
        parsedResponse.sections.length === 0
      ) {
        throw new Error('Invalid edit planning response: missing or empty sections array');
      }

      return {
        sections: parsedResponse.sections.map(
          (section: {
            sectionId: string;
            pageId?: string;
            confidence?: number;
            changeScope?: string;
            reasoning?: string;
          }) => ({
            sectionId: section.sectionId,
            pageId: section.pageId,
            confidence: section.confidence || 0.5,
            changeScope: section.changeScope || 'content',
            reasoning: section.reasoning || 'Section identified based on user request',
          })
        ),
        summary:
          parsedResponse.summary || 'Multiple sections will be updated based on your request',
      };
    },
    {
      onRetry: (error, attempt, maxAttempts) => {
        console.warn(`Error planning site edits (attempt ${attempt}/${maxAttempts}):`, error);
      },
    }
  );
}

/**
 * Regenerates a single section based on user edit requirements with site context.
 * Uses AI to modify section content while maintaining consistency with the overall site.
 * @param userPrompt - The user's edit request
 * @param section - The section to regenerate
 * @param siteMap - The site map for context
 * @param pageId - The ID of the page containing this section
 * @param editPlan - The edit plan containing change details
 * @returns Promise resolving to updated section code and change log
 */
export async function regenerateSection(
  userPrompt: string,
  section: Section,
  siteMap: SiteMap,
  pageId: string,
  editPlan: EditPlan
): Promise<{ html: string; css: string; js: string; changeLog: string[] }> {
  validatePrompt(userPrompt);
  validateSiteMap(siteMap);

  return runWithRetries(
    async () => {
      const generateContent = createContentGenerator(SECTION_EDIT_SYSTEM_PROMPT);

      const contextPrompt = getSiteEditSectionPrompt(
        userPrompt,
        section,
        siteMap,
        pageId,
        editPlan
      );

      const responseText = await generateContent(contextPrompt);

      const parsedResponse = JSON.parse(responseText);

      if (!parsedResponse.html) {
        throw new Error('Invalid edit response format: missing HTML');
      }

      const formattedHtml = await formatCode(parsedResponse.html, 'html');
      const formattedCss = parsedResponse.css
        ? await formatCode(parsedResponse.css, 'css')
        : section.css || '';
      const formattedJs = parsedResponse.js
        ? await formatCode(parsedResponse.js, 'js')
        : section.js || '';

      const editedSection: Section = {
        ...section,
        html: formattedHtml,
        css: formattedCss,
        js: formattedJs,
      };

      const wrappedSection = wrapSectionCode(editedSection);
      return {
        html: wrappedSection.html,
        css: wrappedSection.css || '',
        js: wrappedSection.js || '',
        changeLog: parsedResponse.changeLog || ['Section updated based on user request'],
      };
    },
    {
      onRetry: (error, attempt, maxAttempts) => {
        console.warn(
          `Error editing section ${section.name} (attempt ${attempt}/${maxAttempts}):`,
          error
        );
      },
      errorFilter: (error) => {
        return !isApiKeyError(error);
      },
      onFailure: (error, attempts) => {
        console.error(`Failed to edit section ${section.name} after ${attempts} attempts:`, error);

        const wrappedSection = wrapSectionCode(section);
        return {
          html: wrappedSection.html,
          css: wrappedSection.css || '',
          js: wrappedSection.js || '',
          changeLog: [`Failed to edit section: ${error.message}`],
        };
      },
    }
  );
}

/**
 * Orchestrates editing of multiple sections across pages in parallel batches.
 * Manages the complete edit workflow including planning, execution, and progress tracking.
 * @param userPrompt - The user's edit request
 * @param siteMap - The site map for context
 * @param updateProgress - Callback to update progress for each section
 * @returns Promise resolving to a map of updated section content by section ID
 */
export async function executeEditPlan(
  userPrompt: string,
  siteMap: SiteMap,
  updateProgress: (sectionId: string, status: 'editing' | 'updated' | 'failed') => void
): Promise<Map<string, { html: string; css: string; js: string }>> {
  validatePrompt(userPrompt);
  validateSiteMap(siteMap);

  const results = new Map<string, { html: string; css: string; js: string }>();

  const editPlan = await identifyEditTargets(userPrompt, siteMap);

  // Collect all sections to edit from across all pages
  const sectionsToEdit: Array<{ section: Section; pageId: string }> = [];

  editPlan.sections.forEach((planSection) => {
    // Check if this is a shared component
    if (planSection.sectionId === siteMap.sharedNavbar?.id) {
      // Convert SharedComponent to Section for editing
      const navbarSection: Section = {
        id: siteMap.sharedNavbar.id,
        type: 'header',
        name: siteMap.sharedNavbar.name,
        html: siteMap.sharedNavbar.html,
        css: siteMap.sharedNavbar.css,
        js: siteMap.sharedNavbar.js,
        isGenerated: siteMap.sharedNavbar.isGenerated,
        isGenerating: siteMap.sharedNavbar.isGenerating,
      };
      sectionsToEdit.push({ section: navbarSection, pageId: 'shared-navbar' });
      return;
    }

    if (planSection.sectionId === siteMap.sharedFooter?.id) {
      // Convert SharedComponent to Section for editing
      const footerSection: Section = {
        id: siteMap.sharedFooter.id,
        type: 'footer',
        name: siteMap.sharedFooter.name,
        html: siteMap.sharedFooter.html,
        css: siteMap.sharedFooter.css,
        js: siteMap.sharedFooter.js,
        isGenerated: siteMap.sharedFooter.isGenerated,
        isGenerating: siteMap.sharedFooter.isGenerating,
      };
      sectionsToEdit.push({ section: footerSection, pageId: 'shared-footer' });
      return;
    }

    // Check regular page sections
    for (const page of siteMap.pages) {
      const section = page.sections?.find((s) => s.id === planSection.sectionId);
      if (section) {
        sectionsToEdit.push({ section, pageId: page.id });
        break; // Found the section, move to next plan section
      }
    }
  });

  if (sectionsToEdit.length === 0) {
    throw new Error('No sections found matching the edit plan');
  }

  sectionsToEdit.forEach(({ section }) => {
    updateProgress(section.id, 'editing');
  });

  const processSectionsInBatches = async (
    sectionsToEdit: Array<{ section: Section; pageId: string }>
  ) => {
    for (let i = 0; i < sectionsToEdit.length; i += MAX_PARALLEL_LLM_REQUESTS) {
      const batch = sectionsToEdit.slice(i, i + MAX_PARALLEL_LLM_REQUESTS);

      const batchPromises = batch.map(async ({ section, pageId }) => {
        try {
          const result = await regenerateSection(userPrompt, section, siteMap, pageId, editPlan);
          results.set(section.id, {
            html: result.html,
            css: result.css,
            js: result.js,
          });
          updateProgress(section.id, 'updated');
          return { sectionId: section.id, success: true };
        } catch (error) {
          console.error(`Error editing section ${section.name}:`, error);
          updateProgress(section.id, 'failed');
          return { sectionId: section.id, success: false };
        }
      });

      await Promise.all(batchPromises);
    }
  };

  await processSectionsInBatches(sectionsToEdit);

  return results;
}
