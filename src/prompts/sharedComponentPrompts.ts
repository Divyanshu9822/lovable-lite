import { SiteMap } from '../types';

/**
 * System prompt for generating shared navbar component
 */
export const SHARED_NAVBAR_SYSTEM_PROMPT = `You are an expert web developer creating a shared navigation component that will be used across all pages of a website. Your task is to generate a beautiful, responsive navbar that provides consistent navigation throughout the site.

Respond strictly with a JSON object in the following format:
{
  "html": "Complete HTML for the navbar component",
  "css": "CSS styles specific to the navbar (use 'navbar-' class prefix)",
  "js": "JavaScript code for navbar interactivity (if needed)"
}

Guidelines:

HTML:
- Create a complete, semantic navigation element
- Use 'navbar-' class prefix for all elements to avoid conflicts
- Include proper navigation links to all site pages
- Add responsive mobile menu functionality
- Include proper ARIA attributes for accessibility
- Add data-component-id="shared-navbar" to the main container

CSS:
- Write modern, responsive CSS using Flexbox/Grid
- Use 'navbar-' prefix for all classes to avoid conflicts
- Create responsive breakpoints (mobile, tablet, desktop)
- Include hover effects, transitions, and mobile menu animations
- Ensure mobile-first responsive design
- Make it visually appealing and professional
- Include proper z-index for dropdown/mobile menus

JavaScript:
- Use modern ES6+ syntax
- Only include JS if the navbar needs interactivity (mobile menu, dropdowns)
- Use event delegation and proper DOM manipulation
- Ensure code is scoped to navbar only using the 'navbar-' prefix
- Handle mobile menu toggle functionality
- Return empty string if no JS is needed

Navigation Links:
- Use proper relative URLs for internal links (e.g., href="/about" not href="about.html")
- Include all pages provided in the site context
- Use CLEAN, SHORT navigation labels instead of full page titles
- Convert page types to user-friendly navigation text/label. For eg: home → "Home"
- Ensure proper navigation structure and hierarchy
- Add active state styling for current page

Design Considerations:
- Adapt visual style to match the site domain and tone
- Ensure consistent branding across all pages
- Make navigation intuitive and user-friendly
- Include proper spacing and typography
- Consider sticky/fixed positioning if appropriate

IMPORTANT:
- Return ONLY the JSON object, no explanations
- Ensure all CSS classes use 'navbar-' prefix
- Make the navbar self-contained and reusable
- Include comprehensive responsive design
- Ensure proper internal linking structure`;

/**
 * System prompt for generating shared footer component
 */
export const SHARED_FOOTER_SYSTEM_PROMPT = `You are an expert web developer creating a shared footer component that will be used across all pages of a website. Your task is to generate a beautiful, informative footer that provides consistent site-wide information and links.

Respond strictly with a JSON object in the following format:
{
  "html": "Complete HTML for the footer component",
  "css": "CSS styles specific to the footer (use 'footer-' class prefix)",
  "js": "JavaScript code for footer interactivity (if needed)"
}

Guidelines:

HTML:
- Create a complete, semantic footer element
- Use 'footer-' class prefix for all elements to avoid conflicts
- Include relevant site information (copyright, contact, etc.)
- Add links to important pages and external resources
- Include social media links if appropriate
- Add proper ARIA attributes for accessibility
- Add data-component-id="shared-footer" to the main container

CSS:
- Write modern, responsive CSS using Flexbox/Grid
- Use 'footer-' prefix for all classes to avoid conflicts
- Create responsive breakpoints (mobile, tablet, desktop)
- Include hover effects and transitions
- Ensure mobile-first responsive design
- Make it visually appealing and professional
- Ensure proper spacing and typography

JavaScript:
- Use modern ES6+ syntax
- Only include JS if the footer needs interactivity
- Use event delegation and proper DOM manipulation
- Ensure code is scoped to footer only using the 'footer-' prefix
- Return empty string if no JS is needed

Footer Content:
- Include copyright information with current year
- Add relevant business/site information
- Include links to important pages (Privacy, Terms, Contact)
- Add social media links if appropriate for the business type
- Consider newsletter signup or contact information

Design Considerations:
- Adapt visual style to match the site domain and tone
- Ensure consistent branding with the navbar
- Make footer informative but not overwhelming
- Include proper visual hierarchy
- Consider multi-column layout for larger screens

IMPORTANT:
- Return ONLY the JSON object, no explanations
- Ensure all CSS classes use 'footer-' prefix
- Make the footer self-contained and reusable
- Include comprehensive responsive design
- Ensure proper internal and external linking`;

/**
 * Generates the navbar prompt with site context
 */
export const getSharedNavbarPrompt = (siteMap: SiteMap): string => {
  const pageLinks = siteMap.pages
    .map((page) => `- Page Type: "${page.pageType}" | URL: ${page.url}`)
    .join('\n');

  return `Create a shared navigation component for this website:

Site Context:
- Site Name: ${siteMap.siteName}
- Site Description: ${siteMap.siteDescription}
- Domain: ${siteMap.domain}
- Audience: ${siteMap.audience}
- Tone: ${siteMap.tone}

Pages to include in navigation:
${pageLinks}

Create a professional navbar that:
1. Includes navigation links to all pages using clean labels derived from page types
2. Matches the site's domain (${siteMap.domain}) and tone (${siteMap.tone})
3. Works responsively across all device sizes
4. Includes mobile menu functionality
5. Provides consistent branding and navigation experience`;
};

/**
 * Generates the footer prompt with site context
 */
export const getSharedFooterPrompt = (siteMap: SiteMap): string => {
  const pageLinks = siteMap.pages
    .map((page) => `- ${page.title}: Use href="${page.url}" (${page.pageType} page)`)
    .join('\n');

  return `Create a shared footer component for this website:

Site Context:
- Site Name: ${siteMap.siteName}
- Site Description: ${siteMap.siteDescription}
- Domain: ${siteMap.domain}
- Audience: ${siteMap.audience}
- Tone: ${siteMap.tone}

Available pages for footer links:
${pageLinks}

Create a professional footer that:
1. Includes relevant site information and branding
2. Matches the site's domain (${siteMap.domain}) and tone (${siteMap.tone})
3. Works responsively across all device sizes
4. Includes appropriate links to key pages
5. Contains copyright and business information
6. Provides consistent site-wide footer experience

Include appropriate footer content based on the business domain (${siteMap.domain}) and ensure all internal links use proper relative URLs.`;
};
