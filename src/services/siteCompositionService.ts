import { SiteMap, MultiPageFiles } from '../types';
import { formatCode } from '../utils/codeFormatter';

/**
 * Composes a complete site from the site map with proper styling and navigation
 */
export async function composeSite(siteMap: SiteMap): Promise<MultiPageFiles> {
  const pages: { [pageId: string]: { html: string; css: string; js: string } } = {};
  
  // Collect all CSS and JS from all pages for complete styling
  const allPageStyles = siteMap.pages
    .flatMap(page => page.sections?.map(s => s.css || '') || [])
    .join('\n\n');

  const allPageScripts = siteMap.pages
    .flatMap(page => page.sections?.map(s => s.js || '') || [])
    .join('\n\n');

  // Generate each page with shared components injected
  for (const page of siteMap.pages) {
    // Ensure shared components exist and have content
    const navbarHtml = siteMap.sharedNavbar?.html || '';
    const footerHtml = siteMap.sharedFooter?.html || '';
    
    const combinedHtml = `<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>${page.title} - ${siteMap.siteName}</title>
    <link rel="stylesheet" href="style.css">
</head>
<body>
    <!-- SHARED NAVBAR -->
    ${navbarHtml}
    
    <!-- PAGE CONTENT -->
    ${page.sections?.map(section => section.html).join('\n    ') || ''}
    
    <!-- SHARED FOOTER -->
    ${footerHtml}
    
    <script src="script.js"></script>
</body>
</html>`;

    // Include styles from this page only (global styles are separate)
    const pageSpecificCss = page.sections?.map(section => section.css || '').join('\n\n') || '';
    
    // Include scripts from this page only (global scripts are separate)
    const pageSpecificJs = page.sections?.map(section => section.js || '').join('\n\n') || '';

    try {
      const formattedHtml = await formatCode(combinedHtml, 'html');
      const formattedCss = await formatCode(pageSpecificCss, 'css');
      const formattedJs = await formatCode(pageSpecificJs, 'js');

      pages[page.id] = {
        html: formattedHtml,
        css: formattedCss,
        js: formattedJs
      };
    } catch (error) {
      console.error(`Error formatting page ${page.title}:`, error);
      pages[page.id] = {
        html: combinedHtml,
        css: pageSpecificCss,
        js: pageSpecificJs
      };
    }
  }

  // Global styles include shared components, site-wide styles, and all page styles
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

/* Shared Navbar Styles */
${siteMap.sharedNavbar.css}

/* Shared Footer Styles */
${siteMap.sharedFooter.css}

/* Site-wide styles */
${siteMap.globalStyles || ''}

/* All page styles for complete styling */
${allPageStyles}`;

  // Global scripts include shared components, site-wide scripts, and all page scripts
  const globalScripts = `// Global Scripts
document.addEventListener('DOMContentLoaded', function() {
    console.log('${siteMap.siteName} loaded successfully!');
    
    // Handle navigation for static site
    document.addEventListener('click', function(e) {
        if (e.target.tagName === 'A' && e.target.href) {
            const url = new URL(e.target.href);
            const pathname = url.pathname;
            
            // Check if this is an internal link
            if (url.origin === window.location.origin) {
                // For static sites, we need to handle navigation properly
                // This will work when the site is deployed as static files
                return true; // Allow normal navigation
            }
        }
    });
    
    // Shared Navbar Scripts
    ${siteMap.sharedNavbar.js}
    
    // Shared Footer Scripts
    ${siteMap.sharedFooter.js}
    
    // Global site functionality
    ${siteMap.globalScripts || ''}
    
    // All page scripts for complete functionality
    ${allPageScripts}
});`;

  try {
    const formattedGlobalStyles = await formatCode(globalStyles, 'css');
    const formattedGlobalScripts = await formatCode(globalScripts, 'js');

    return {
      pages,
      globalStyles: formattedGlobalStyles,
      globalScripts: formattedGlobalScripts,
      sharedComponents: {
        navbar: siteMap.sharedNavbar,
        footer: siteMap.sharedFooter
      }
    };
  } catch (error) {
    console.error('Error formatting global files:', error);
    return {
      pages,
      globalStyles,
      globalScripts,
      sharedComponents: {
        navbar: siteMap.sharedNavbar,
        footer: siteMap.sharedFooter
      }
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
 * Creates a ZIP-ready file structure for sites with proper file names
 */
export function createSiteZipStructure(siteFiles: MultiPageFiles): { [fileName: string]: string } {
  const zipFiles: { [fileName: string]: string } = {};

  // Add global files with complete styling and functionality
  zipFiles['style.css'] = siteFiles.globalStyles;
  zipFiles['script.js'] = siteFiles.globalScripts;

  // Add page files with proper naming
  Object.entries(siteFiles.pages).forEach(([pageId, pageFiles], index) => {
    // Find the corresponding page in the site map to get the URL
    const fileName = index === 0 ? 'index.html' : `${pageId}.html`;
    zipFiles[fileName] = pageFiles.html;
  });

  return zipFiles;
}
