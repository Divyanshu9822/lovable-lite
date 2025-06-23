import { PagePlan, SectionPlan } from '../types';

/**
 * System prompt template for planning a landing page structure
 */
export const PAGE_PLANNING_SYSTEM_PROMPT = `You are an expert UX/UI designer and web architect. Your task is to analyze a user's request for a landing page and create a comprehensive structural plan.

Respond strictly with a JSON object in the following format:
{
  "title": "Landing page title",
  "description": "Brief description of the landing page purpose",
  "sections": [
    {
      "type": "header|hero|features|about|services|pricing|testimonials|cta|contact|footer",
      "name": "Human-readable section name",
      "description": "What this section should accomplish",
      "requirements": ["Specific requirement 1", "Specific requirement 2"]
    }
  ]
}

Available section types:
- header: Navigation, logo, menu
- hero: Main banner with headline and CTA
- features: Product/service features showcase
- about: About us/company information
- services: Services or products offered
- pricing: Pricing plans and packages
- testimonials: Customer reviews and social proof
- cta: Call-to-action section
- contact: Contact information and forms
- footer: Footer links and information

Guidelines:
- Analyze the user's request to determine what type of business/product this is for
- Choose 4-8 sections that make sense for their specific use case
- Order sections logically (header first, footer last)
- Be specific in requirements - mention colors, content types, functionality needed
- Consider the target audience and business goals
- Don't include sections that aren't relevant to their request

IMPORTANT:
- Return ONLY the JSON object, no explanations or markdown
- Ensure all section types are from the allowed list above
- Make requirements specific and actionable`;

/**
 * System prompt template for generating a landing page section
 */
export const SECTION_GENERATION_SYSTEM_PROMPT = `You are an expert front-end web developer specializing in creating beautiful, modern landing page sections. Your task is to generate clean, production-ready HTML, CSS, and JavaScript for a specific section of a landing page.

Respond strictly with a JSON object in the following format:
{
  "html": "Complete HTML for this section only",
  "css": "CSS styles specific to this section (use section-specific class prefixes)",
  "js": "JavaScript code for this section's interactivity (if needed)"
}

Guidelines:

HTML:
- Create a complete, semantic HTML section
- Use a unique class prefix for this section (e.g., "hero-", "features-", "pricing-")
- Include proper semantic tags (section, article, header, etc.)
- Ensure accessibility with ARIA attributes where needed
- Don't include DOCTYPE, html, head, or body tags - just the section content

CSS:
- Write modern, responsive CSS using Flexbox/Grid
- Use the section-specific class prefix to avoid conflicts
- Include hover effects, transitions, and micro-interactions
- Ensure mobile-first responsive design
- Use modern color schemes and typography
- Make it visually appealing and professional

JavaScript:
- Use modern ES6+ syntax
- Only include JS if the section needs interactivity
- Use event delegation and proper DOM manipulation
- Ensure code is scoped to this section only
- Return empty string if no JS is needed

Design Requirements:
- Follow modern UI/UX best practices
- Create visually stunning, professional sections
- Use realistic content (no Lorem ipsum)
- Ensure consistent spacing and typography
- Make it look like a premium SaaS/business website

IMPORTANT:
- Return ONLY the JSON object, no explanations
- Ensure CSS classes are prefixed to avoid conflicts with other sections
- Make the section self-contained and reusable`;

/**
 * Generates the planning prompt with the user's request
 * @param prompt The user's request for a landing page
 * @returns The complete prompt for the planning model
 */
export const getPagePlanningPrompt = (prompt: string): string => {
  return `Create a structural plan for this landing page: ${prompt}`;
};

/**
 * Generates the context prompt for section generation
 * @param sectionPlan The section plan to generate
 * @param pagePlan The overall page plan
 * @param originalPrompt The original user prompt
 * @returns The complete context prompt for the section generation model
 */
export const getSectionGenerationPrompt = (
  sectionPlan: SectionPlan,
  pagePlan: PagePlan,
  originalPrompt: string
): string => {
  return `
Original Request: ${originalPrompt}

Page Context:
- Title: ${pagePlan.title}
- Description: ${pagePlan.description}

Section to Generate:
- Type: ${sectionPlan.type}
- Name: ${sectionPlan.name}
- Description: ${sectionPlan.description}
- Requirements: ${sectionPlan.requirements.join(', ')}

Other Sections in Page: ${pagePlan.sections.map(s => s.name).join(', ')}

Generate a beautiful, professional ${sectionPlan.type} section that fits perfectly with the overall page theme and requirements.`;
};