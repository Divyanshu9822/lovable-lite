import { SiteMap, MultiPageFiles } from '../types';
import { formatCode } from '../services/formatterService';

/**
 * Composes a complete multi-page site from the site map
 */
export async function composeMultiPageSite(siteMap: SiteMap): Promise<MultiPageFiles> {
  const pages: { [pageId: string]: { html: string; css: string; js: string } } = {};
  
  // Generate each page
  for (const page of siteMap.pages) {
    // Combine sections for this page
    const combinedHtml = `<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>${page.title} - ${siteMap.siteName}</title>
    <link rel="stylesheet" href="style.css">
</head>
<body>
    ${page.sections?.map(section => section.html).join('\n    ') || ''}
    <script src="script.js"></script>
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
 * Creates a ZIP-ready file structure for multi-page sites
 */
export function createMultiPageZipStructure(multiPageFiles: MultiPageFiles): { [fileName: string]: string } {
  const zipFiles: { [fileName: string]: string } = {};

  // Add global files
  zipFiles['style.css'] = multiPageFiles.globalStyles;
  zipFiles['script.js'] = multiPageFiles.globalScripts;

  // Add page files - use the first page as index.html for now
  const pageIds = Object.keys(multiPageFiles.pages);
  pageIds.forEach((pageId, index) => {
    const pageFiles = multiPageFiles.pages[pageId];
    const fileName = index === 0 ? 'index.html' : `${pageId}.html`;
    zipFiles[fileName] = pageFiles.html;
  });

  return zipFiles;
}