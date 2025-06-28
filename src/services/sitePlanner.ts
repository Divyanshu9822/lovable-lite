import { SiteMap, SitePage, PagePlan } from '../types';
import { createContentGenerator } from '../api/llm/geminiClient';
import { runWithRetries } from '../utils/retryWithLimit';
import { SECTION_GENERATION_SYSTEM_PROMPT, PAGE_PLANNING_SYSTEM_PROMPT } from '../prompts/pageGenPrompts';

/**
 * System prompt for site planning - determines overall site structure
 */
export const SITE_PLANNING_SYSTEM_PROMPT = `You are an expert web architect specializing in creating complete websites. Your task is to analyze a user's request and create a comprehensive site structure with multiple pages.

Respond strictly with a JSON object in the following format:
{
  "siteName": "Website name",
  "siteDescription": "Brief description of the website's purpose",
  "domain": "B2B|SaaS|eCommerce|Portfolio|Event|Product|Agency|Other",
  "audience": "Technical|Business|Consumer|Creative|Mixed",
  "tone": "Professional|Friendly|Bold|Minimalist|Luxurious|Playful",
  "pages": [
    {
      "id": "home",
      "title": "Home Page Title",
      "description": "Purpose of this page",
      "url": "/",
      "priority": "primary|secondary|tertiary",
      "pageType": "home|about|services|products|contact|blog|pricing|faq|team|portfolio|careers"
    }
  ]
}

Domain-Specific Guidelines:
- SaaS: Focus on features, pricing, integrations, and customer success
- eCommerce: Emphasize products, categories, checkout, and customer service
- Portfolio: Highlight work examples, skills, about, and contact
- Agency: Showcase services, team, process, and case studies
- B2B: Focus on solutions, case studies, team, and enterprise features

Page Type Guidelines:
- Always include a home page with URL "/"
- Include 3-7 pages based on complexity and domain
- Use appropriate page types for the business domain
- Ensure logical information architecture

URL Structure:
- Home page: "/"
- Other pages: "/about", "/contact", "/services", etc.
- Keep URLs simple and SEO-friendly

IMPORTANT:
- Return ONLY the JSON object, no explanations or markdown
- Include appropriate pages for the specific domain and business type
- Ensure all pages have clear purposes and logical flow
- Consider user journey and conversion goals`;

/**
 * Generates the site planning prompt with user request
 */
export const getSitePlanningPrompt = (prompt: string): string => {
  return `Analyze this request and create a complete website structure: ${prompt}

Consider:
- Does this need multiple pages or just a single landing page?
- What type of business/organization is this for?
- What pages would be essential for this use case?
- What would be the logical user journey?

Create an appropriate site structure with the right pages for this specific request.`;
};

/**
 * Enhanced section generation prompt with site context
 */
export const getSiteAwareSectionPrompt = (
  sectionPlan: any,
  pagePlan: any,
  originalPrompt: string,
  generatedSections: any[],
  siteContext: SiteMap
): string => {
  const pageLinks = siteContext.pages.map(page => 
    `- ${page.title}: Link using "${page.url === '/' ? 'index.html' : page.url.replace('/', '') + '.html'}"`
  ).join('\n');
  
  return `
Original Request: ${originalPrompt}

Site Context:
- Site Name: ${siteContext.siteName}
- Site Description: ${siteContext.siteDescription}
- Domain: ${siteContext.domain}
- Audience: ${siteContext.audience}
- Tone: ${siteContext.tone}

Page Context:
- Page Type: ${pagePlan.pageType}
- Title: ${pagePlan.title}
- Description: ${pagePlan.description}
- URL: ${pagePlan.url || '/'}

Section to Generate:
- Type: ${sectionPlan.type}
- Name: ${sectionPlan.name}
- Description: ${sectionPlan.description}
- Requirements: ${sectionPlan.requirements?.join(', ') || 'None specified'}
- Visual Priority: ${sectionPlan.visualPriority}
- Content Density: ${sectionPlan.contentDensity}

Available Pages for Navigation:
${pageLinks}

Already Generated Sections on This Page:
${generatedSections.length > 0 ? generatedSections.map(s => `- ${s.name}`).join('\n') : 'None yet'}

Generate the HTML, CSS, and JavaScript for this section. When creating navigation or links to other pages in the site, use the file names provided above (e.g., "about.html", "contact.html"). Ensure the section fits well with the overall site design and page purpose.

IMPORTANT:
- Use relative links to other pages (e.g., href="about.html")
- Maintain consistent styling with the site's tone and domain
- Consider this section's role in the page's conversion goals
- Include appropriate calls-to-action that guide users through the site`;
};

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
 * Determines if a prompt should generate a multi-page site
 */
export function shouldGenerateSite(prompt: string): boolean {
  const siteKeywords = [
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
  const hasSiteKeywords = siteKeywords.some(keyword => 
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
  
  return hasSiteKeywords || hasBusinessKeywords;
}