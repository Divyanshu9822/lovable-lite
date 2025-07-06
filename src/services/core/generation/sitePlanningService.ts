import { SiteMap } from '@/types';
import { createContentGenerator } from '@/services/llm/geminiClient';
import { runWithRetries } from '@/utils/retryWithLimit';
import { validatePrompt } from '@/services/infrastructure/validation';
import { SITE_PLANNING_SYSTEM_PROMPT, getSitePlanningPrompt } from '@/prompts/siteGenPrompts';
import {
  generateSharedNavbar,
  generateSharedFooter,
} from '@/services/core/generation/sharedComponentService';

/**
 * Analyzes user requirements and generates a complete site structure with shared components
 */
export async function generateSitePlan(prompt: string): Promise<SiteMap> {
  validatePrompt(prompt);

  return runWithRetries(
    async () => {
      const generateContent = createContentGenerator(SITE_PLANNING_SYSTEM_PROMPT);

      const contextPrompt = getSitePlanningPrompt(prompt);
      const responseText = await generateContent(contextPrompt);

      const parsedResponse = JSON.parse(responseText);

      if (
        !parsedResponse.siteName ||
        !parsedResponse.pages ||
        !Array.isArray(parsedResponse.pages)
      ) {
        throw new Error('Invalid site planning response format');
      }

      // Validate each page has required properties
      parsedResponse.pages.forEach(
        (
          page: {
            id?: string;
            title?: string;
            pageType?: string;
            url?: string;
          },
          index: number
        ) => {
          if (!page.id || !page.title || !page.pageType) {
            throw new Error(`Invalid page definition at index ${index}`);
          }
          // Ensure home page has correct URL
          if (page.pageType === 'home' && page.url !== '/') {
            page.url = '/';
          }
        }
      );

      // Create initial site map structure
      const initialSiteMap: SiteMap = {
        id: `site-${Date.now()}`,
        siteName: parsedResponse.siteName,
        siteDescription: parsedResponse.siteDescription,
        domain: parsedResponse.domain || 'Other',
        audience: parsedResponse.audience || 'Mixed',
        tone: parsedResponse.tone || 'Professional',
        pages: parsedResponse.pages.map(
          (page: {
            id: string;
            title: string;
            description: string;
            url: string;
            priority: string;
            pageType: string;
          }) => ({
            ...page,
            sections: [], // Will be populated during generation
          })
        ),
        globalStyles: '',
        globalScripts: '',
        // Initialize with placeholder shared components
        sharedNavbar: {
          id: `temp-navbar-${Date.now()}`,
          name: 'Site Navigation',
          type: 'navbar',
          html: '',
          css: '',
          js: '',
          isGenerated: false,
          isGenerating: true,
        },
        sharedFooter: {
          id: `temp-footer-${Date.now()}`,
          name: 'Site Footer',
          type: 'footer',
          html: '',
          css: '',
          js: '',
          isGenerated: false,
          isGenerating: true,
        },
      };

      // Generate shared components
      const [sharedNavbar, sharedFooter] = await Promise.all([
        generateSharedNavbar(initialSiteMap),
        generateSharedFooter(initialSiteMap),
      ]);

      // Return complete site map with generated shared components
      return {
        ...initialSiteMap,
        sharedNavbar,
        sharedFooter,
      };
    },
    {
      onRetry: (error, attempt, maxAttempts) => {
        console.warn(`Error generating site plan (attempt ${attempt}/${maxAttempts}):`, error);
      },
    }
  );
}
