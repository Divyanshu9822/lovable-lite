import { SiteMap } from '../types';
import { createContentGenerator } from '../api/llm/geminiClient';
import { runWithRetries } from '../utils/retryWithLimit';
import { SITE_PLANNING_SYSTEM_PROMPT, getSitePlanningPrompt } from '../prompts/siteGenPrompts';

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
      parsedResponse.pages.forEach((page: {
        id?: string;
        title?: string;
        pageType?: string;
        url?: string;
      }, index: number) => {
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
        pages: parsedResponse.pages.map((page: {
          id: string;
          title: string;
          description: string;
          url: string;
          priority: string;
          pageType: string;
        }) => ({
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
