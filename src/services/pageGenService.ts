import { PagePlan, SectionPlan, SectionType } from '../types';
import { createModel } from '../api/llm/geminiClient';
import { runWithRetries } from '../utils/retryWithLimit';
import { PAGE_PLANNING_SYSTEM_PROMPT, getPagePlanningPrompt } from '../prompts/pageGenPrompts';
import { SECTION_GENERATION_SYSTEM_PROMPT, getSectionGenerationPrompt } from '../prompts/pageGenPrompts';

/**
 * Analyzes user requirements and generates a structured page plan with sections
 */
export async function generatePagePlan(prompt: string): Promise<PagePlan> {
  return runWithRetries(
    async () => {
      const model = createModel(PAGE_PLANNING_SYSTEM_PROMPT);
      
      const chat = model.startChat({
        history: [],
      });

      const result = await chat.sendMessage(getPagePlanningPrompt(prompt));
      const response = await result.response;
      const responseText = response.text();
      
      const parsedResponse = JSON.parse(responseText);

      if (!parsedResponse.title || !parsedResponse.sections || !Array.isArray(parsedResponse.sections)) {
        throw new Error('Invalid planning response format');
      }

      // Add IDs and order to sections
      const sectionsWithIds: SectionPlan[] = parsedResponse.sections.map((section: {
        type: string;
        name: string;
        description: string;
        requirements?: string[];
        visualPriority?: string;
        contentDensity?: string;
      }, index: number) => ({
        id: `section-${Date.now()}-${index}`,
        type: section.type as SectionType,
        name: section.name,
        description: section.description,
        order: index,
        requirements: section.requirements || [],
        visualPriority: (section.visualPriority as 'high' | 'medium' | 'low') || 'medium',
        contentDensity: (section.contentDensity as 'high' | 'medium' | 'low') || 'medium'
      }));

      return {
        id: `plan-${Date.now()}`,
        title: parsedResponse.title,
        description: parsedResponse.description,
        domain: parsedResponse.domain || 'Other',
        audience: parsedResponse.audience || 'Mixed',
        tone: parsedResponse.tone || 'Professional',
        sections: sectionsWithIds
      };
    },
    {
      onRetry: (error, attempt, maxAttempts) => {
        console.warn(`Error generating page plan (attempt ${attempt}/${maxAttempts}):`, error);
      },
      errorFilter: (error) => {
        // Don't retry API key errors
        return !error.message.includes('API key');
      }
    }
  );
}

/**
 * Generates HTML, CSS, and JS code for a specific section based on its plan
 */
export async function generateSection(
  sectionPlan: SectionPlan,
  pagePlan: PagePlan,
  originalPrompt: string,
  generatedSections: any[] = []
): Promise<{ html: string; css: string; js: string }> {
  return runWithRetries(
    async () => {
      const model = createModel(SECTION_GENERATION_SYSTEM_PROMPT);
      
      const contextPrompt = getSectionGenerationPrompt(sectionPlan, pagePlan, originalPrompt, generatedSections);

      const chat = model.startChat({
        history: [],
      });

      const result = await chat.sendMessage(contextPrompt);
      const response = await result.response;
      const responseText = response.text();
      
      const parsedResponse = JSON.parse(responseText);

      if (!parsedResponse.html) {
        throw new Error('Invalid section response format: missing HTML');
      }

      return {
        html: parsedResponse.html,
        css: parsedResponse.css || '',
        js: parsedResponse.js || ''
      };
    },
    {
      onRetry: (error, attempt, maxAttempts) => {
        console.warn(`Error generating section ${sectionPlan.name} (attempt ${attempt}/${maxAttempts}):`, error);
      },
      errorFilter: (error) => {
        // Don't retry API key errors
        return !error.message.includes('API key');
      },
      onFailure: (error, attempts) => {
        console.error(`Failed to generate section ${sectionPlan.name} after ${attempts} attempts:`, error);
        
        // Return a failed section instead of throwing
        return {
          html: `<section class="error-section ${sectionPlan.type}-section" data-section-id="${sectionPlan.id}">
                  <div class="error-container">
                    <h2>Failed to generate ${sectionPlan.name}</h2>
                    <p>This section could not be generated after multiple attempts.</p>
                    <p class="error-details">Error: ${error.message}</p>
                  </div>
                </section>`,
          css: `.error-section {
                  padding: 2rem;
                  background-color: #fff5f5;
                  border: 1px solid #feb2b2;
                  border-radius: 0.5rem;
                  margin: 1rem 0;
                  text-align: center;
                }
                .error-container {
                  max-width: 800px;
                  margin: 0 auto;
                }
                .error-section h2 {
                  color: #e53e3e;
                  margin-bottom: 1rem;
                }
                .error-details {
                  font-family: monospace;
                  background-color: #f7fafc;
                  padding: 0.5rem;
                  border-radius: 0.25rem;
                  margin-top: 1rem;
                  font-size: 0.875rem;
                  color: #718096;
                }`,
          js: ''
        };
      }
    }
  );
}