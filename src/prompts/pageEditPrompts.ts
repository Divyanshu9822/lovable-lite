import { SiteMap, Section, EditPlan } from '../types';

/**
 * Improved system prompt template for planning section edits across a multi-page site
 */
export const EDIT_PLANNING_SYSTEM_PROMPT = `You are an expert at analyzing user requests for website edits across multi-page sites. Your task is to identify which pages and sections need modification and determine the scope of these changes.

Respond strictly with a JSON object in the following format:
{
  "sections": [
    {
      "sectionId": "section-id-here",
      "pageId": "page-id-here",
      "confidence": 0.95,
      "changeScope": "content|style|structure|interaction|complete_redesign",
      "reasoning": "Brief explanation of why this section was chosen and what changes are needed"
    }
  ],
  "summary": "Brief summary of the planned edits across the site"
}

Guidelines:
- Analyze the user's request to determine which pages and sections they're referring to
- Include ALL sections across ALL pages that need to be modified to fulfill the request
- Consider keywords like "pricing", "hero", "testimonials", "contact", "header", "footer", etc.
- For site-wide changes (like "update the header"), include the header section from ALL pages
- Set appropriate changeScope based on the nature of the requested changes:
  * content: Changing text, images, or other content elements
  * style: Modifying colors, typography, spacing, or visual elements
  * structure: Changing the layout or organization of the section
  * interaction: Modifying interactive elements or behaviors
  * complete_redesign: Major changes to both structure and style
- Provide clear reasoning for each section selection
- For ambiguous requests, select the most likely sections and set appropriate confidence scores

Available pages and sections will be provided in the context.

IMPORTANT:
- Return ONLY the JSON object, no explanations or markdown
- Always return valid sectionIds and pageIds from the provided lists
- If multiple sections across multiple pages need to be edited, include all of them in the response
- Make reasonable assumptions when requests are ambiguous`;

/**
 * Improved system prompt template for editing a section with site context
 */
export const SECTION_EDIT_SYSTEM_PROMPT = `You are an expert front-end developer specializing in editing website sections within multi-page sites. Your task is to modify an existing section based on user requirements while maintaining overall site coherence and functionality.

Respond strictly with a JSON object in the following format:
{
  "html": "Updated HTML for this section",
  "css": "Updated CSS styles for this section",
  "js": "Updated JavaScript for this section (if needed)",
  "changeLog": ["List of specific changes made"]
}

Guidelines:

HTML:
- Modify the existing HTML structure to incorporate the requested changes
- Maintain semantic structure and accessibility
- Keep the same class prefixes and overall structure
- Adapt your changes based on the changeScope provided:
  * content: Focus on updating text, images, or other content elements
  * style: Focus on updating colors, typography, spacing, or visual elements
  * structure: Focus on modifying the layout or organization
  * interaction: Focus on updating interactive elements or behaviors
  * complete_redesign: Feel free to completely redesign while maintaining purpose
- Preserve data attributes and custom attributes used for functionality
- Ensure the DOM structure remains valid and well-formed
- Consider how this section fits within the overall site navigation and user journey

CSS:
- Update styles to support the new HTML changes
- Maintain responsive design and visual consistency across the site
- Keep the same class prefix system
- Only modify styles related to the changes
- Ensure new styles follow the same naming conventions
- Preserve media queries and responsive behavior
- Consider how styles will work across different pages in the site

JavaScript:
- Update or add JavaScript only if the changes require interactivity
- Maintain existing functionality unless specifically asked to change it
- Use modern ES6+ syntax
- Ensure event handlers are properly updated if HTML structure changes
- Return empty string if no JS changes are needed
- Consider site-wide navigation and interaction patterns

Site Consistency:
- Maintain the overall visual style and branding across the site
- Ensure changes integrate seamlessly with the site's design system
- Keep responsive behavior intact across all device types
- Preserve accessibility features
- Match typography, color schemes, and spacing patterns from other sections and pages
- Consider how this section relates to similar sections on other pages

IMPORTANT:
- Return ONLY the JSON object, no explanations
- Document all significant changes in the changeLog
- Make changes appropriate to the identified changeScope
- Maintain the section's core purpose and functionality within the site context`;

/**
 * Generates the context prompt for site-wide edit planning
 * @param userPrompt The user's edit request
 * @param siteMap The complete site map
 * @returns The complete context prompt for the edit planning model
 */
export const getSiteEditPlanningPrompt = (
  userPrompt: string,
  siteMap: SiteMap
): string => {
  return `
User Request: "${userPrompt}"

Site Information:
- Site Name: ${siteMap.siteName}
- Site Description: ${siteMap.siteDescription}
- Domain: ${siteMap.domain}
- Audience: ${siteMap.audience}
- Tone: ${siteMap.tone}

Shared Components (appear on all pages):
- Navbar: ID: ${siteMap.sharedNavbar?.id}, Name: ${siteMap.sharedNavbar?.name}, Type: navbar
- Footer: ID: ${siteMap.sharedFooter?.id}, Name: ${siteMap.sharedFooter?.name}, Type: footer

Available Pages and Sections:
${siteMap.pages.map(page => 
  `Page: ${page.title} (ID: ${page.id}, URL: ${page.url}, Type: ${page.pageType})
  Sections:
${page.sections?.map(section => 
    `  - ID: ${section.id}, Name: ${section.name}, Type: ${section.type}`
  ).join('\n') || '  - No sections available'}`
).join('\n\n')}

Which pages, sections, or shared components does the user want to modify across the entire site?

IMPORTANT: If the user mentions "navigation", "navbar", "header", "menu", or similar terms, include the shared navbar component. If they mention "footer", "bottom", "copyright", or similar terms, include the shared footer component.`;
};

/**
 * Improved context prompt for section editing with site context
 * @param userPrompt The user's edit request
 * @param section The section to edit
 * @param siteMap The complete site map
 * @param pageId The ID of the page containing this section
 * @param editPlan The edit plan containing change scope
 * @returns The complete context prompt for the section editing model
 */
export const getSiteEditSectionPrompt = (
  userPrompt: string,
  section: Section,
  siteMap: SiteMap,
  pageId: string,
  editPlan: EditPlan
): string => {
  const currentPage = siteMap.pages.find(p => p.id === pageId);
  const sectionEditPlan = editPlan.sections.find(s => s.sectionId === section.id);
  
  return `
User Request: "${userPrompt}"

Edit Analysis:
- Change Scope: ${sectionEditPlan?.changeScope || 'content'}
- Reasoning: ${sectionEditPlan?.reasoning || 'N/A'}

Site Context:
- Site Name: ${siteMap.siteName}
- Site Description: ${siteMap.siteDescription}
- Domain: ${siteMap.domain}
- Audience: ${siteMap.audience}
- Tone: ${siteMap.tone}

Current Page Context:
- Page Title: ${currentPage?.title || 'Unknown'}
- Page Type: ${currentPage?.pageType || 'Unknown'}
- Page URL: ${currentPage?.url || 'Unknown'}
- Page Description: ${currentPage?.description || 'N/A'}

Other Pages in Site:
${siteMap.pages.filter(p => p.id !== pageId).map(page => 
  `- ${page.title} (${page.url}) - ${page.pageType}`
).join('\n')}

Section to Edit:
- Name: ${section.name}
- Type: ${section.type}
- Current HTML:
---
${section.html}
---

- Current CSS:
---
${section.css || ''}
---

- Current JavaScript:
---
${section.js || ''}
---

Please modify this section according to the user's request while maintaining the overall site design coherence and functionality. Make changes appropriate to the identified change scope (${sectionEditPlan?.changeScope || 'content'}). Consider how this section fits within the broader site context and ensure consistency with the site's design system.`;
};

// Legacy exports for backward compatibility (these are now site-aware)
export const getEditPlanningPrompt = getSiteEditPlanningPrompt;
export const getEditSectionPrompt = getSiteEditSectionPrompt;