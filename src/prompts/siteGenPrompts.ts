import { SiteMap, SitePage } from '../types';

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