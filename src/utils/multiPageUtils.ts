import { SiteMap, MultiPageFiles } from '../types/multipage';
import { formatCode } from '../services/formatterService';

/**
 * Composes a complete multi-page site from the site map
 */
export async function composeMultiPageSite(siteMap: SiteMap): Promise<MultiPageFiles> {
  const pages: { [pageId: string]: { html: string; css: string; js: string } } = {};
  
  // Generate each page
  for (const page of siteMap.pages) {
    const fileName = page.url === '/' ? 'index' : page.url.replace('/', '');
    
    // Combine sections for this page
    const combinedHtml = `<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>${page.title} - ${siteMap.siteName}</title>
    <link rel="stylesheet" href="styles.css">
</head>
<body>
    ${page.sections?.map(section => section.html).join('\n    ') || ''}
    <script src="scripts.js"></script>
</body>
</html>`;

    const combinedCss = page.sections?.map(section => section.css || '').join('\n\n') || '';
    const combinedJs = page.sections?.map(section => section.js || '').join('\n\n') || '';

    try {
      const formattedHtml = await formatCode(combinedHtml, 'html');
      const formattedCss = await formatCode(combinedCss, 'css');
      const formattedJs = await formatCode(combinedJs, 'js');

      pages[page.id] = {
        html: formattedHtml,
        css: formattedCss,
        js: formattedJs
      };
    } catch (error) {
      console.error(`Error formatting page ${page.title}:`, error);
      pages[page.id] = {
        html: combinedHtml,
        css: combinedCss,
        js: combinedJs
      };
    }
  }

  // Global styles and scripts
  const globalStyles = `/* Global Styles */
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

/* Site-wide styles */
${siteMap.globalStyles || ''}`;

  const globalScripts = `// Global Scripts
document.addEventListener('DOMContentLoaded', function() {
    console.log('${siteMap.siteName} loaded successfully!');
    
    // Global site functionality
    ${siteMap.globalScripts || ''}
});`;

  try {
    const formattedGlobalStyles = await formatCode(globalStyles, 'css');
    const formattedGlobalScripts = await formatCode(globalScripts, 'js');

    return {
      pages,
      globalStyles: formattedGlobalStyles,
      globalScripts: formattedGlobalScripts
    };
  } catch (error) {
    console.error('Error formatting global files:', error);
    return {
      pages,
      globalStyles,
      globalScripts
    };
  }
}

/**
 * Gets the file name for a page based on its URL
 */
export function getPageFileName(url: string, extension: 'html' | 'css' | 'js' = 'html'): string {
  const baseName = url === '/' ? 'index' : url.replace('/', '');
  return `${baseName}.${extension}`;
}

/**
 * Validates a site map structure
 */
export function validateSiteMap(siteMap: SiteMap): { isValid: boolean; errors: string[] } {
  const errors: string[] = [];

  if (!siteMap.siteName) {
    errors.push('Site name is required');
  }

  if (!siteMap.pages || siteMap.pages.length === 0) {
    errors.push('At least one page is required');
  }

  // Check for home page
  const hasHomePage = siteMap.pages.some(page => page.url === '/' || page.pageType === 'home');
  if (!hasHomePage) {
    errors.push('A home page is required');
  }

  // Check for duplicate URLs
  const urls = siteMap.pages.map(page => page.url);
  const duplicateUrls = urls.filter((url, index) => urls.indexOf(url) !== index);
  if (duplicateUrls.length > 0) {
    errors.push(`Duplicate URLs found: ${duplicateUrls.join(', ')}`);
  }

  // Check for duplicate page IDs
  const pageIds = siteMap.pages.map(page => page.id);
  const duplicateIds = pageIds.filter((id, index) => pageIds.indexOf(id) !== index);
  if (duplicateIds.length > 0) {
    errors.push(`Duplicate page IDs found: ${duplicateIds.join(', ')}`);
  }

  return {
    isValid: errors.length === 0,
    errors
  };
}

/**
 * Creates a ZIP-ready file structure for multi-page sites
 */
export function createMultiPageZipStructure(multiPageFiles: MultiPageFiles): { [fileName: string]: string } {
  const zipFiles: { [fileName: string]: string } = {};

  // Add global files
  zipFiles['styles.css'] = multiPageFiles.globalStyles;
  zipFiles['scripts.js'] = multiPageFiles.globalScripts;

  // Add page files
  Object.entries(multiPageFiles.pages).forEach(([pageId, pageFiles]) => {
    // For now, we'll use the pageId as filename, but in a real implementation
    // you'd want to map this to the actual URL structure
    const fileName = pageId === 'home' ? 'index.html' : `${pageId}.html`;
    zipFiles[fileName] = pageFiles.html;
  });

  return zipFiles;
}

/**
 * Extracts navigation links from a site map
 */
export function extractNavigationLinks(siteMap: SiteMap): Array<{ title: string; url: string; fileName: string }> {
  return siteMap.pages.map(page => ({
    title: page.title,
    url: page.url,
    fileName: getPageFileName(page.url)
  }));
}