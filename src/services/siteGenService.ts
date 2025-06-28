import { SiteMap, SitePage, MultiPageFiles } from '../types/multipage';
import { PagePlan, Section } from '../types';
import { createContentGenerator } from '../api/llm/geminiClient';
import { runWithRetries } from '../utils/retryWithLimit';
import { MAX_PARALLEL_LLM_REQUESTS } from '../config/constants';
import {
  SITE_PLANNING_SYSTEM_PROMPT,
  SITE_PAGE_PLANNING_SYSTEM_PROMPT,
  getSitePlanningPrompt,
  getSitePagePlanningPrompt,
  getSiteAwareSectionPrompt
} from '../prompts/siteGenPrompts';
import { generateSection } from './pageGenService';
import { SECTION_GENERATION_SYSTEM_PROMPT } from '../prompts/pageGenPrompts';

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
 * Generates a detailed page plan with sections for a specific page
 */
export async function generatePagePlanForSite(
  pageInfo: SitePage,
  siteMap: SiteMap,
  originalPrompt: string
): Promise<PagePlan> {
  return runWithRetries(
    async () => {
      const generateContent = createContentGenerator(SITE_PAGE_PLANNING_SYSTEM_PROMPT);
      
      const contextPrompt = getSitePagePlanningPrompt(pageInfo, siteMap, originalPrompt);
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
 * Generates a section with site context awareness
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

/**
 * Generates a complete page with all its sections
 */
export async function generatePageWithSections(
  pageInfo: SitePage,
  siteMap: SiteMap,
  originalPrompt: string,
  updateProgress?: (sectionId: string, status: 'generating' | 'completed' | 'failed') => void
): Promise<SitePage> {
  // 1. Generate detailed page plan with sections
  const pagePlan = await generatePagePlanForSite(pageInfo, siteMap, originalPrompt);
  
  // 2. Generate each section
  const sections: Section[] = [];
  
  for (const sectionPlan of pagePlan.sections) {
    try {
      updateProgress?.(sectionPlan.id, 'generating');
      
      const sectionContent = await generateSectionForSite(
        sectionPlan,
        pagePlan,
        originalPrompt,
        sections,
        siteMap
      );
      
      const section: Section = {
        id: sectionPlan.id,
        type: sectionPlan.type,
        name: sectionPlan.name,
        html: sectionContent.html,
        css: sectionContent.css,
        js: sectionContent.js,
        isGenerated: true,
        isGenerating: false
      };
      
      sections.push(section);
      updateProgress?.(sectionPlan.id, 'completed');
    } catch (error) {
      console.error(`Error generating section ${sectionPlan.name}:`, error);
      updateProgress?.(sectionPlan.id, 'failed');
      
      // Add error section
      const errorSection: Section = {
        id: sectionPlan.id,
        type: sectionPlan.type,
        name: sectionPlan.name,
        html: `<section class="error-section"><h2>Failed to generate ${sectionPlan.name}</h2></section>`,
        css: '.error-section { padding: 2rem; text-align: center; color: #e53e3e; }',
        js: '',
        isGenerated: false,
        isGenerating: false
      };
      
      sections.push(errorSection);
    }
  }
  
  return {
    ...pageInfo,
    sections
  };
}

/**
 * Orchestrates the generation of a complete multi-page site
 */
export async function generateCompleteSite(
  prompt: string,
  updateProgress?: (stage: string, pageId?: string, sectionId?: string) => void
): Promise<SiteMap> {
  updateProgress?.('planning');
  
  // 1. Generate site plan with page structure
  const siteMap = await generateSitePlan(prompt);
  
  updateProgress?.('pages');
  
  // 2. Generate each page with sections
  const pagesWithContent: SitePage[] = [];
  
  for (const pageInfo of siteMap.pages) {
    updateProgress?.('sections', pageInfo.id);
    
    const pageWithSections = await generatePageWithSections(
      pageInfo,
      siteMap,
      prompt,
      (sectionId, status) => updateProgress?.('sections', pageInfo.id, sectionId)
    );
    
    pagesWithContent.push(pageWithSections);
  }
  
  updateProgress?.('complete');
  
  // 3. Return complete site map
  return {
    ...siteMap,
    pages: pagesWithContent
  };
}

/**
 * Determines if a prompt should generate a multi-page site
 */
export function shouldGenerateMultiPageSite(prompt: string): boolean {
  const multiPageKeywords = [
    'website', 'site', 'pages', 'navigation', 'menu',
    'about page', 'contact page', 'services page',
    'portfolio', 'blog', 'company website',
    'business website', 'complete site',
    'multiple pages', 'full website'
  ];
  
  const singlePageKeywords = [
    'landing page', 'single page', 'one page',
    'promotional page', 'campaign page',
    'product launch', 'event page'
  ];
  
  const promptLower = prompt.toLowerCase();
  
  // Check for explicit single-page indicators
  const hasSinglePageKeywords = singlePageKeywords.some(keyword => 
    promptLower.includes(keyword)
  );
  
  if (hasSinglePageKeywords) {
    return false;
  }
  
  // Check for multi-page indicators
  const hasMultiPageKeywords = multiPageKeywords.some(keyword => 
    promptLower.includes(keyword)
  );
  
  // Also check for business types that typically need multiple pages
  const businessTypes = [
    'company', 'business', 'agency', 'startup',
    'saas', 'software', 'service', 'consulting',
    'portfolio', 'freelancer', 'studio'
  ];
  
  const hasBusinessKeywords = businessTypes.some(keyword => 
    promptLower.includes(keyword)
  );
  
  return hasMultiPageKeywords || hasBusinessKeywords;
}