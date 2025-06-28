import { PagePlan, Section, EditPlan } from '../types';
import { formatCode } from './formatterService';
import { createModel } from '../api/llm/geminiClient';
import { runWithRetries, MAX_PARALLEL_EDIT_REQUESTS } from '../utils/retryWithLimit';
import {
  EDIT_PLANNING_SYSTEM_PROMPT,
  SECTION_EDIT_SYSTEM_PROMPT,
  getEditPlanningPrompt,
  getEditSectionPrompt
} from '../prompts/pageEditPrompts';
import { wrapSectionCode } from '../utils/sectionPlaceholders';

/**
 * Analyzes user edit request and identifies which sections need to be modified.
 * Uses AI to determine which sections should be updated based on the user's request.
 * @param userPrompt - The user's edit request
 * @param pagePlan - The current page plan for context
 * @returns Promise resolving to an edit plan with target sections
 */
export async function identifyEditTargets(
  userPrompt: string,
  pagePlan: PagePlan
): Promise<EditPlan> {
  return runWithRetries(
    async () => {
      const model = createModel(EDIT_PLANNING_SYSTEM_PROMPT);
      
      const contextPrompt = getEditPlanningPrompt(userPrompt, pagePlan);

      const chat = model.startChat({ history: [] });
      const result = await chat.sendMessage(contextPrompt);
      const response = await result.response;
      const responseText = response.text();
      
      const parsedResponse = JSON.parse(responseText);

      if (!parsedResponse.sections || !Array.isArray(parsedResponse.sections) || parsedResponse.sections.length === 0) {
        throw new Error('Invalid edit planning response: missing or empty sections array');
      }

      return {
        sections: parsedResponse.sections.map((section: {
          sectionId: string;
          confidence?: number;
          changeScope?: string;
          reasoning?: string;
        }) => ({
          sectionId: section.sectionId,
          confidence: section.confidence || 0.5,
          changeScope: section.changeScope || 'content',
          reasoning: section.reasoning || 'Section identified based on user request'
        })),
        summary: parsedResponse.summary || 'Multiple sections will be updated based on your request'
      };
    },
    {
      onRetry: (error, attempt, maxAttempts) => {
        console.warn(`Error planning edits (attempt ${attempt}/${maxAttempts}):`, error);
      }
    }
  );
}

/**
 * Regenerates a single section based on user edit requirements.
 * Uses AI to modify section content while maintaining consistency with the overall page.
 * @param userPrompt - The user's edit request
 * @param section - The section to regenerate
 * @param pagePlan - The page plan for context
 * @param allSections - All sections for consistency
 * @param editPlan - The edit plan containing change details
 * @returns Promise resolving to updated section code and change log
 */
export async function regenerateSection(
  userPrompt: string,
  section: Section,
  pagePlan: PagePlan,
  allSections: Section[],
  editPlan: EditPlan
): Promise<{ html: string; css: string; js: string; changeLog: string[] }> {
  return runWithRetries(
    async () => {
      const model = createModel(SECTION_EDIT_SYSTEM_PROMPT);
      
      const contextPrompt = getEditSectionPrompt(userPrompt, section, pagePlan, allSections, editPlan);

      const chat = model.startChat({ history: [] });
      const result = await chat.sendMessage(contextPrompt);
      const response = await result.response;
      const responseText = response.text();
      
      const parsedResponse = JSON.parse(responseText);

      if (!parsedResponse.html) {
        throw new Error('Invalid edit response format: missing HTML');
      }

      const formattedHtml = await formatCode(parsedResponse.html, 'html');
      const formattedCss = parsedResponse.css ? await formatCode(parsedResponse.css, 'css') : section.css || '';
      const formattedJs = parsedResponse.js ? await formatCode(parsedResponse.js, 'js') : section.js || '';

      const editedSection: Section = {
        ...section,
        html: formattedHtml,
        css: formattedCss,
        js: formattedJs
      };

      const wrappedSection = wrapSectionCode(editedSection);
      return {
        html: wrappedSection.html,
        css: wrappedSection.css || '',
        js: wrappedSection.js || '',
        changeLog: parsedResponse.changeLog || ['Section updated based on user request']
      };
    },
    {
      onRetry: (error, attempt, maxAttempts) => {
        console.warn(`Error editing section ${section.name} (attempt ${attempt}/${maxAttempts}):`, error);
      },
      errorFilter: (error) => {
        return !error.message.includes('API key');
      },
      onFailure: (error, attempts) => {
        console.error(`Failed to edit section ${section.name} after ${attempts} attempts:`, error);
        
        const wrappedSection = wrapSectionCode(section);
        return {
          html: wrappedSection.html,
          css: wrappedSection.css || '',
          js: wrappedSection.js || '',
          changeLog: [`Failed to edit section: ${error.message}`]
        };
      }
    }
  );
}

/**
 * Orchestrates editing of multiple sections in parallel batches.
 * Manages the complete edit workflow including planning, execution, and progress tracking.
 * @param userPrompt - The user's edit request
 * @param pagePlan - The page plan for context
 * @param sections - All current sections
 * @param updateProgress - Callback to update progress for each section
 * @returns Promise resolving to a map of updated section content by section ID
 */
export async function executeEditPlan(
  userPrompt: string,
  pagePlan: PagePlan,
  sections: Section[],
  updateProgress: (sectionId: string, status: 'editing' | 'updated' | 'failed') => void
): Promise<Map<string, { html: string; css: string; js: string }>> {
  const results = new Map<string, { html: string; css: string; js: string }>();
  
  const editPlan = await identifyEditTargets(userPrompt, pagePlan);
  
  const sectionsToEdit = editPlan.sections.map(planSection => {
    const section = sections.find(s => s.id === planSection.sectionId);
    if (!section) {
      throw new Error(`Section with ID ${planSection.sectionId} not found`);
    }
    return section;
  });
  
  sectionsToEdit.forEach(section => {
    updateProgress(section.id, 'editing');
  });
  
  const processSectionsInBatches = async (sections: Section[]) => {
    for (let i = 0; i < sections.length; i += MAX_PARALLEL_EDIT_REQUESTS) {
      const batch = sections.slice(i, i + MAX_PARALLEL_EDIT_REQUESTS);
      
      const batchPromises = batch.map(async (section) => {
        try {
          const result = await regenerateSection(userPrompt, section, pagePlan, sections, editPlan);
          results.set(section.id, {
            html: result.html,
            css: result.css,
            js: result.js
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
