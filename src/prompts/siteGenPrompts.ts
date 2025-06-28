import { SiteMap, SitePage } from '../types/multipage';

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
 * System prompt for page planning within a site context
 */
export const SITE_PAGE_PLANNING_SYSTEM_PROMPT = `You are an expert UX/UI designer creating detailed page plans for specific pages within a larger website. Your task is to plan the sections and content structure for a single page, considering its role in the overall site.

Respond strictly with a JSON object in the following format:
{
  "title": "Page title",
  "description": "Page purpose and goals",
  "pageType": "home|about|services|products|contact|blog|pricing|faq|team|portfolio|careers",
  "sections": [
    {
      "type": "header|hero|features|about|services|pricing|testimonials|cta|contact|footer|comparison|gallery|timeline|stats|team|faq|process|partners|benefits",
      "name": "Human-readable section name",
      "description": "What this section should accomplish",
      "requirements": ["Specific requirement 1", "Specific requirement 2"],
      "visualPriority": "high|medium|low",
      "contentDensity": "high|medium|low"
    }
  ]
}

Page Type Specific Guidelines:
- home: Hero, key benefits, social proof, clear CTAs
- about: Story, mission, team highlights, values
- services: Service offerings, process, benefits, pricing hints
- products: Product showcase, features, specifications, comparisons
- contact: Contact form, location, hours, multiple contact methods
- pricing: Plans comparison, features, FAQs, trial/demo CTAs
- team: Team members, roles, expertise, culture
- portfolio: Work examples, case studies, results, testimonials
- blog: Article listings, categories, featured content
- faq: Common questions, organized by category, search functionality

IMPORTANT:
- Return ONLY the JSON object, no explanations or markdown
- Consider this page's role in the overall site navigation
- Include appropriate sections for the specific page type
- Ensure sections work together to achieve page goals
- Plan for internal linking to other site pages where appropriate`;

/**
 * Generates page planning prompt with site context
 */
export const getSitePagePlanningPrompt = (
  pageInfo: SitePage,
  siteMap: SiteMap,
  originalPrompt: string
): string => {
  return `
Original Request: ${originalPrompt}

Site Context:
- Site Name: ${siteMap.siteName}
- Site Description: ${siteMap.siteDescription}
- Domain: ${siteMap.domain}
- Audience: ${siteMap.audience}
- Tone: ${siteMap.tone}
- Pages in Site: ${siteMap.pages.map(p => `${p.title} (${p.url})`).join(', ')}

Page to Plan:
- ID: ${pageInfo.id}
- Title: ${pageInfo.title}
- Description: ${pageInfo.description}
- Type: ${pageInfo.pageType}
- URL: ${pageInfo.url}
- Priority: ${pageInfo.priority}

Available Pages for Navigation:
${siteMap.pages.map(page => `- ${page.title}: Link using "${page.url}"`).join('\n')}

Create a detailed page plan with appropriate sections for this ${pageInfo.pageType} page. Consider how this page fits into the overall site structure and user journey.`;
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