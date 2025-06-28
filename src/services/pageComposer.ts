import { Section, PagePlan } from '../types';
import { formatCode } from './formatterService';
import { wrapSectionCode } from '../utils/sectionPlaceholders';

/**
 * Composes a complete page from individual sections and a page plan.
 * Combines HTML, CSS, and JavaScript from all sections into formatted files.
 * @param sections - Array of page sections to compose
 * @param pagePlan - Optional page plan containing global styles and metadata
 * @returns Promise resolving to composed HTML, CSS, and JavaScript files
 */
export async function composePage(sections: Section[], pagePlan?: PagePlan): Promise<{ html: string; css: string; js: string }> {
  const sortedSections = [...sections].sort((a, b) => {
    const aOrder = pagePlan?.sections.find(s => s.id === a.id)?.order ?? 999;
    const bOrder = pagePlan?.sections.find(s => s.id === b.id)?.order ?? 999;
    return aOrder - bOrder;
  });

  const combinedHtml = `<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>${pagePlan?.title || 'Generated Landing Page'}</title>
    <link rel="stylesheet" href="style.css">
</head>
<body>
    ${sortedSections.map(section => wrapSectionCode(section).html).join('\n    ')}
    <script src="script.js"></script>
</body>
</html>`;

  const combinedCss = `/* Global Styles */
* {
    margin: 0;
    padding: 0;
    box-sizing: border-box;
}

body {
    font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif;
    line-height: 1.6;
    color: #333;
}

/* Section Styles */
${pagePlan?.globalStyles || ''}

${sortedSections.map(section => wrapSectionCode(section).css || '').join('\n\n')}`;

  const combinedJs = `// Page JavaScript
document.addEventListener('DOMContentLoaded', function() {
    console.log('Landing page loaded successfully!');
    
    // Global page functionality
    ${pagePlan?.globalScripts || ''}
    
    // Section-specific functionality
    ${sortedSections.map(section => wrapSectionCode(section).js || '').join('\n\n    ')}
});`;

  try {
    const formattedHtml = await formatCode(combinedHtml, 'html');
    const formattedCss = await formatCode(combinedCss, 'css');
    const formattedJs = await formatCode(combinedJs, 'js');

    return {
      html: formattedHtml,
      css: formattedCss,
      js: formattedJs
    };
  } catch (error) {
    console.error('Error formatting page code:', error);
    return {
      html: combinedHtml,
      css: combinedCss,
      js: combinedJs
    };
  }
}

/**
 * Updates a specific section in the page and recomposes the entire page.
 * Replaces the target section with the updated version and regenerates the page.
 * @param sections - Array of current page sections
 * @param updatedSection - The updated section to replace
 * @param pagePlan - Optional page plan containing global styles and metadata
 * @returns Promise resolving to recomposed HTML, CSS, and JavaScript files
 */
export async function updateSectionInPage(
  sections: Section[],
  updatedSection: Section,
  pagePlan?: PagePlan
): Promise<{ html: string; css: string; js: string }> {
  const updatedSections = sections.map(section => 
    section.id === updatedSection.id ? updatedSection : section
  );
  
  return composePage(updatedSections, pagePlan);
}
