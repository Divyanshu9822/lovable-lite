import { SiteMap } from '../types';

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

Navigation Guidelines:
- Ensure all internal links use proper relative URLs
- For navigation menus, use href="/about" not href="about.html"
- Make sure navigation is consistent across all pages
- Include proper navigation structure in header/footer sections

IMPORTANT:
- Return ONLY the JSON object, no explanations or markdown
- Include appropriate pages for the specific domain and business type
- Ensure all pages have clear purposes and logical flow
- Consider user journey and conversion goals
- Plan for proper internal linking and navigation`;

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
- How should internal navigation work between pages?

Create an appropriate site structure with the right pages for this specific request. Ensure all internal navigation uses proper relative URLs (e.g., "/about" not "about.html").`;
};

/**
 * Enhanced section generation prompt with site context and navigation awareness
 */
export const getSiteAwareSectionPrompt = (
  sectionPlan: any,
  pagePlan: any,
  originalPrompt: string,
  generatedSections: any[],
  siteContext: SiteMap
): string => {
  const pageLinks = siteContext.pages.map(page => 
    `- ${page.title}: Use href="${page.url}" (e.g., href="/about" for About page)`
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

Generate the HTML, CSS, and JavaScript for this section. When creating navigation or links to other pages in the site, use the proper relative URLs provided above (e.g., href="/about", href="/contact"). Ensure the section fits well with the overall site design and page purpose.

IMPORTANT NAVIGATION RULES:
- Use relative URLs for internal links (e.g., href="/about" NOT href="about.html")
- For external links, use full URLs with target="_blank"
- Ensure navigation is consistent with the site's structure
- Include proper hover states and active states for navigation elements
- Make sure all internal links point to valid pages in the site structure

IMPORTANT STYLING RULES:
- Include comprehensive CSS that will work across all pages
- Use consistent color schemes, typography, and spacing
- Ensure responsive design works on all device sizes
- Include proper hover effects and transitions
- Make sure styles don't conflict with other sections

IMPORTANT FUNCTIONALITY RULES:
- Include any necessary JavaScript for interactivity
- Ensure scripts work properly across different pages
- Handle navigation events appropriately
- Include proper error handling and fallbacks`;
};