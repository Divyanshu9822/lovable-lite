import { Section, PagePlan } from '../types';

// Placeholder patterns for different file types
export const PLACEHOLDER_PATTERNS = {
  html: {
    start: (id: string) => `<!-- ONYX_SECTION_START:${id} -->`,
    end: (id: string) => `<!-- ONYX_SECTION_END:${id} -->`
  },
  css: {
    start: (id: string) => `/* ONYX_SECTION_START:${id} */`,
    end: (id: string) => `/* ONYX_SECTION_END:${id} */`
  },
  js: {
    start: (id: string) => `// ONYX_SECTION_START:${id}`,
    end: (id: string) => `// ONYX_SECTION_END:${id}`
  }
} as const;

/**
 * Wraps section code with identifiable placeholders
 */
export function wrapSectionCode(section: Section): Section {
  const { html, css, js, id } = section;
  
  return {
    ...section,
    html: html ? `${PLACEHOLDER_PATTERNS.html.start(id)}\n${html}\n${PLACEHOLDER_PATTERNS.html.end(id)}` : html,
    css: css ? `${PLACEHOLDER_PATTERNS.css.start(id)}\n${css}\n${PLACEHOLDER_PATTERNS.css.end(id)}` : css,
    js: js ? `${PLACEHOLDER_PATTERNS.js.start(id)}\n${js}\n${PLACEHOLDER_PATTERNS.js.end(id)}` : js
  };
}

/**
 * Extracts section content from wrapped code
 */
export function unwrapSectionCode(wrappedCode: string, sectionId: string, fileType: 'html' | 'css' | 'js'): string {
  const pattern = PLACEHOLDER_PATTERNS[fileType];
  const startMarker = pattern.start(sectionId);
  const endMarker = pattern.end(sectionId);
  
  const startIndex = wrappedCode.indexOf(startMarker);
  const endIndex = wrappedCode.indexOf(endMarker);
  
  if (startIndex === -1 || endIndex === -1) {
    return '';
  }
  
  const contentStart = startIndex + startMarker.length;
  const content = wrappedCode.substring(contentStart, endIndex).trim();
  
  return content;
}

/**
 * Parses files with placeholders to extract individual sections
 */
export function parseSectionsFromFiles(
  files: { html: string; css: string; js: string },
  pagePlan?: PagePlan
): Section[] {
  const sections: Section[] = [];
  
  if (!pagePlan?.sections) {
    // If no plan available, try to extract sections from placeholders
    const extractedSectionIds = extractSectionIdsFromFiles(files);
    
    extractedSectionIds.forEach(sectionId => {
      const html = unwrapSectionCode(files.html, sectionId, 'html');
      const css = unwrapSectionCode(files.css, sectionId, 'css');
      const js = unwrapSectionCode(files.js, sectionId, 'js');
      
      if (html || css || js) {
        sections.push({
          id: sectionId,
          type: 'hero', // Default type when we can't determine it
          name: `Section ${sectionId}`,
          html,
          css: css || '',
          js: js || '',
          isGenerated: true,
          isGenerating: false
        });
      }
    });
    
    return sections;
  }
  
  // Use the plan to reconstruct sections
  pagePlan.sections.forEach(sectionPlan => {
    const html = unwrapSectionCode(files.html, sectionPlan.id, 'html');
    const css = unwrapSectionCode(files.css, sectionPlan.id, 'css');
    const js = unwrapSectionCode(files.js, sectionPlan.id, 'js');
    
    // Only create section if we found content for it
    if (html || css || js) {
      sections.push({
        id: sectionPlan.id,
        type: sectionPlan.type,
        name: sectionPlan.name,
        html,
        css: css || '',
        js: js || '',
        isGenerated: true,
        isGenerating: false
      });
    }
  });
  
  return sections;
}

/**
 * Extracts all section IDs found in the files
 */
function extractSectionIdsFromFiles(files: { html: string; css: string; js: string }): string[] {
  const sectionIds = new Set<string>();
  
  // Extract from HTML
  const htmlMatches = files.html.match(/<!-- ONYX_SECTION_START:([^-]+) -->/g);
  if (htmlMatches) {
    htmlMatches.forEach(match => {
      const id = match.match(/<!-- ONYX_SECTION_START:([^-]+) -->/)?.[1];
      if (id) sectionIds.add(id);
    });
  }
  
  // Extract from CSS
  const cssMatches = files.css.match(/\/\* ONYX_SECTION_START:([^*]+) \*\//g);
  if (cssMatches) {
    cssMatches.forEach(match => {
      const id = match.match(/\/\* ONYX_SECTION_START:([^*]+) \*\//)?.[1];
      if (id) sectionIds.add(id);
    });
  }
  
  // Extract from JS
  const jsMatches = files.js.match(/\/\/ ONYX_SECTION_START:([^\n]+)/g);
  if (jsMatches) {
    jsMatches.forEach(match => {
      const id = match.match(/\/\/ ONYX_SECTION_START:([^\n]+)/)?.[1];
      if (id) sectionIds.add(id);
    });
  }
  
  return Array.from(sectionIds);
}

/**
 * Checks if files contain section placeholders
 */
export function hasPlaceholders(files: { html: string; css: string; js: string }): boolean {
  return files.html.includes('ONYX_SECTION_START:') ||
         files.css.includes('ONYX_SECTION_START:') ||
         files.js.includes('ONYX_SECTION_START:');
}

/**
 * Removes all placeholders from files for clean output
 */
export function removePlaceholders(files: { html: string; css: string; js: string }): { html: string; css: string; js: string } {
  return {
    html: files.html.replace(/<!-- ONYX_SECTION_(START|END):[^-]+ -->\n?/g, ''),
    css: files.css.replace(/\/\* ONYX_SECTION_(START|END):[^*]+ \*\/\n?/g, ''),
    js: files.js.replace(/\/\/ ONYX_SECTION_(START|END):[^\n]+\n?/g, '')
  };
}