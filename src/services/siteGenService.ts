import { SiteMap, SitePage, MultiPageFiles } from '../types';
import { PagePlan, Section } from '../types';
import { createContentGenerator } from '../api/llm/geminiClient';
import { runWithRetries } from '../utils/retryWithLimit';
import { MAX_PARALLEL_LLM_REQUESTS } from '../config/constants';
import {
  SITE_PLANNING_SYSTEM_PROMPT,
  getSitePlanningPrompt,
  getSiteAwareSectionPrompt,
  shouldGenerateMultiPageSite
} from '../prompts/siteGenPrompts';
import { generateSection } from './pageGenService';
import { SECTION_GENERATION_SYSTEM_PROMPT, PAGE_PLANNING_SYSTEM_PROMPT } from '../prompts/pageGenPrompts';

/**
 * Analyzes user requirements and generates a complete site structure
 */
export async function generateSitePlan(prompt: string): Promise<SiteMap> {
  return runWithRetries(
    async () => {
      const generateContent = createContentGenerator(SITE_PLANNING_SYSTEM_PROMPT);
      
      const contextPrompt = getSitePlanningPrompt(prompt);
      const responseText = await generateContent(contextPrompt);
      
      const parsedResponse = JSON.parse(responseText);

      if (!parsedResponse.siteName || !parsedResponse.pages || !Array.isArray(parsedResponse.pages)) {
        throw new Error('Invalid site planning response format');
      }

      // Validate each page has required properties
      parsedResponse.pages.forEach((page: any, index: number) => {
        if (!page.id || !page.title || !page.pageType) {
          throw new Error(`Invalid page definition at index ${index}`);
        }
        // Ensure home page has correct URL
        if (page.pageType === 'home' && page.url !== '/') {
          page.url = '/';
        }
      });

      return {
        id: `site-${Date.now()}`,
        siteName: parsedResponse.siteName,
        siteDescription: parsedResponse.siteDescription,
        domain: parsedResponse.domain || 'Other',
        audience: parsedResponse.audience || 'Mixed',
        tone: parsedResponse.tone || 'Professional',
        pages: parsedResponse.pages.map((page: any) => ({
          ...page,
          sections: [] // Will be populated during generation
        })),
        globalStyles: '',
        globalScripts: ''
      };
    },
    {
      onRetry: (error, attempt, maxAttempts) => {
        console.warn(`Error generating site plan (attempt ${attempt}/${maxAttempts}):`, error);
      }
    }
  );
}

/**
 * Generates a detailed page plan with sections for a specific page using existing page planning logic
 */
export async function generatePagePlanForSite(
  pageInfo: SitePage,
  siteMap: SiteMap,
  originalPrompt: string
): Promise<PagePlan> {
  return runWithRetries(
    async () => {
      const generateContent = createContentGenerator(PAGE_PLANNING_SYSTEM_PROMPT);
      
      // Create a context prompt that includes site information
      const contextPrompt = `
Original Request: ${originalPrompt}

Site Context:
- Site Name: ${siteMap.siteName}
- Site Description: ${siteMap.siteDescription}
- Domain: ${siteMap.domain}
- Audience: ${siteMap.audience}
- Tone: ${siteMap.tone}
- Pages in Site: ${siteMap.pages.map(p => `${p.title} (${p.url})`).join(', ')}

Page to Plan:
- Title: ${pageInfo.title}
- Description: ${pageInfo.description}
- Type: ${pageInfo.pageType}
- URL: ${pageInfo.url}
- Priority: ${pageInfo.priority}

Create a detailed page plan with appropriate sections for this ${pageInfo.pageType} page. Consider how this page fits into the overall site structure and user journey.`;

      const responseText = await generateContent(contextPrompt);
      
      const parsedResponse = JSON.parse(responseText);

      if (!parsedResponse.title || !parsedResponse.sections || !Array.isArray(parsedResponse.sections)) {
        throw new Error('Invalid page planning response format');
      }

      const sectionsWithIds = parsedResponse.sections.map((section: any, index: number) => ({
        id: `${pageInfo.id}-section-${Date.now()}-${index}`,
        type: section.type,
        name: section.name,
        description: section.description,
        order: index,
        requirements: section.requirements || [],
        visualPriority: section.visualPriority || 'medium',
        contentDensity: section.contentDensity || 'medium'
      }));

      return {
        id: `${pageInfo.id}-plan-${Date.now()}`,
        title: parsedResponse.title,
        description: parsedResponse.description,
        domain: siteMap.domain,
        audience: siteMap.audience,
        tone: siteMap.tone,
        sections: sectionsWithIds,
        pageType: pageInfo.pageType,
        url: pageInfo.url
      };
    },
    {
      onRetry: (error, attempt, maxAttempts) => {
        console.warn(`Error generating page plan for ${pageInfo.title} (attempt ${attempt}/${maxAttempts}):`, error);
      }
    }
  );
}

/**
 * Generates a section with site context awareness using existing section generation logic
 */
export async function generateSectionForSite(
  sectionPlan: any,
  pagePlan: PagePlan,
  originalPrompt: string,
  generatedSections: Section[],
  siteContext: SiteMap
): Promise<{ html: string; css: string; js: string }> {
  return runWithRetries(
    async () => {
      const generateContent = createContentGenerator(SECTION_GENERATION_SYSTEM_PROMPT);
      
      const contextPrompt = getSiteAwareSectionPrompt(
        sectionPlan,
        pagePlan,
        originalPrompt,
        generatedSections,
        siteContext
      );

      const responseText = await generateContent(contextPrompt);
      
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
      onFailure: (error, attempts) => {
        console.error(`Failed to generate section ${sectionPlan.name} after ${attempts} attempts:`, error);
        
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

// Export the detection function
export { shouldGenerateMultiPageSite };