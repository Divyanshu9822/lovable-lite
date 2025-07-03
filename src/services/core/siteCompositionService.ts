import { SiteMap, MultiPageFiles, ProjectFiles } from '../../types';
import { formatCode } from '../../utils/codeFormatter';
import { wrapSectionCode } from '../../utils/sectionPlaceholders';

/**
 * Composes a complete site from the site map with proper styling and navigation
 */
export async function composeSite(siteMap: SiteMap): Promise<MultiPageFiles> {
  const pages: { [pageId: string]: { html: string; css: string; js: string } } = {};

  // Collect all CSS and JS from all pages for complete styling (with placeholders)
  const allPageStyles = siteMap.pages
    .flatMap((page) => page.sections?.map((s) => wrapSectionCode(s).css || '') || [])
    .join('\n\n');

  const allPageScripts = siteMap.pages
    .flatMap((page) => page.sections?.map((s) => wrapSectionCode(s).js || '') || [])
    .join('\n\n');

  // Generate each page with shared components injected
  for (const page of siteMap.pages) {
    // Wrap shared components with placeholders for editing
    const wrappedNavbar = siteMap.sharedNavbar
      ? wrapSectionCode({
          id: siteMap.sharedNavbar.id,
          type: 'header',
          name: siteMap.sharedNavbar.name,
          html: siteMap.sharedNavbar.html,
          css: siteMap.sharedNavbar.css,
          js: siteMap.sharedNavbar.js,
          isGenerated: siteMap.sharedNavbar.isGenerated,
          isGenerating: siteMap.sharedNavbar.isGenerating,
        })
      : null;

    const wrappedFooter = siteMap.sharedFooter
      ? wrapSectionCode({
          id: siteMap.sharedFooter.id,
          type: 'footer',
          name: siteMap.sharedFooter.name,
          html: siteMap.sharedFooter.html,
          css: siteMap.sharedFooter.css,
          js: siteMap.sharedFooter.js,
          isGenerated: siteMap.sharedFooter.isGenerated,
          isGenerating: siteMap.sharedFooter.isGenerating,
        })
      : null;

    const navbarHtml = wrappedNavbar?.html || '';
    const footerHtml = wrappedFooter?.html || '';

    // Wrap page sections with placeholders for editing
    const wrappedSections = page.sections?.map((section) => wrapSectionCode(section)) || [];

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
    ${wrappedSections.map((section) => section.html).join('\n    ')}
    
    <!-- SHARED FOOTER -->
    ${footerHtml}
    
    <script src="script.js"></script>
</body>
</html>`;

    // Include styles from wrapped sections with placeholders
    const pageSpecificCss = wrappedSections.map((section) => section.css || '').join('\n\n');

    // Include scripts from wrapped sections with placeholders
    const pageSpecificJs = wrappedSections.map((section) => section.js || '').join('\n\n');

    try {
      const formattedHtml = await formatCode(combinedHtml, 'html');
      const formattedCss = await formatCode(pageSpecificCss, 'css');
      const formattedJs = await formatCode(pageSpecificJs, 'js');

      pages[page.id] = {
        html: formattedHtml,
        css: formattedCss,
        js: formattedJs,
      };
    } catch (error) {
      console.error(`Error formatting page ${page.title}:`, error);
      pages[page.id] = {
        html: combinedHtml,
        css: pageSpecificCss,
        js: pageSpecificJs,
      };
    }
  }

  // Wrap shared component styles with placeholders for global CSS
  const wrappedNavbarCss = siteMap.sharedNavbar
    ? wrapSectionCode({
        id: siteMap.sharedNavbar.id,
        type: 'header',
        name: siteMap.sharedNavbar.name,
        html: '',
        css: siteMap.sharedNavbar.css,
        js: '',
        isGenerated: siteMap.sharedNavbar.isGenerated,
        isGenerating: siteMap.sharedNavbar.isGenerating,
      }).css
    : '';

  const wrappedFooterCss = siteMap.sharedFooter
    ? wrapSectionCode({
        id: siteMap.sharedFooter.id,
        type: 'footer',
        name: siteMap.sharedFooter.name,
        html: '',
        css: siteMap.sharedFooter.css,
        js: '',
        isGenerated: siteMap.sharedFooter.isGenerated,
        isGenerating: siteMap.sharedFooter.isGenerating,
      }).css
    : '';

  // Wrap shared component scripts with placeholders for global JS
  const wrappedNavbarJs = siteMap.sharedNavbar
    ? wrapSectionCode({
        id: siteMap.sharedNavbar.id,
        type: 'header',
        name: siteMap.sharedNavbar.name,
        html: '',
        css: '',
        js: siteMap.sharedNavbar.js,
        isGenerated: siteMap.sharedNavbar.isGenerated,
        isGenerating: siteMap.sharedNavbar.isGenerating,
      }).js
    : '';

  const wrappedFooterJs = siteMap.sharedFooter
    ? wrapSectionCode({
        id: siteMap.sharedFooter.id,
        type: 'footer',
        name: siteMap.sharedFooter.name,
        html: '',
        css: '',
        js: siteMap.sharedFooter.js,
        isGenerated: siteMap.sharedFooter.isGenerated,
        isGenerating: siteMap.sharedFooter.isGenerating,
      }).js
    : '';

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
${wrappedNavbarCss}

/* Shared Footer Styles */
${wrappedFooterCss}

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
    ${wrappedNavbarJs}
    
    // Shared Footer Scripts
    ${wrappedFooterJs}
    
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
        footer: siteMap.sharedFooter,
      },
    };
  } catch (error) {
    console.error('Error formatting global files:', error);
    return {
      pages,
      globalStyles,
      globalScripts,
      sharedComponents: {
        navbar: siteMap.sharedNavbar,
        footer: siteMap.sharedFooter,
      },
    };
  }
}

/**
 * Converts MultiPageFiles to storage-optimized ProjectFiles format
 */
export function convertToStorageFormat(
  multiPageFiles: MultiPageFiles,
  siteMap: SiteMap
): ProjectFiles {
  const pages: { [fileName: string]: string } = {};

  // Convert page IDs to filenames
  Object.entries(multiPageFiles.pages).forEach(([pageId, pageFiles]) => {
    const page = siteMap.pages.find((p) => p.id === pageId);
    const fileName = getPageFileName(page?.url || '/', pageId);
    pages[fileName] = pageFiles.html;
  });

  return {
    css: multiPageFiles.globalStyles,
    js: multiPageFiles.globalScripts,
    pages,
  };
}

/**
 * Converts storage ProjectFiles back to MultiPageFiles format
 */
export function convertFromStorageFormat(
  projectFiles: ProjectFiles,
  siteMap: SiteMap
): MultiPageFiles {
  const pages: { [pageId: string]: { html: string; css: string; js: string } } = {};

  // Convert filenames back to page IDs
  Object.entries(projectFiles.pages).forEach(([fileName, html]) => {
    const pageId = getPageIdFromFileName(fileName, siteMap);
    if (pageId) {
      pages[pageId] = {
        html,
        css: '', // CSS is stored globally
        js: '', // JS is stored globally
      };
    }
  });

  return {
    pages,
    globalStyles: projectFiles.css,
    globalScripts: projectFiles.js,
    sharedComponents: {
      navbar: siteMap.sharedNavbar,
      footer: siteMap.sharedFooter,
    },
  };
}

/**
 * Gets the file name for a page based on its URL
 */
export function getPageFileName(url: string, pageId?: string): string {
  if (url === '/') return 'index.html';

  // Remove leading slash and convert to filename
  const baseName = url.replace(/^\//, '').replace(/\//g, '-');
  return baseName ? `${baseName}.html` : `${pageId || 'page'}.html`;
}

/**
 * Gets page ID from filename using site map
 */
function getPageIdFromFileName(fileName: string, siteMap: SiteMap): string | null {
  // Handle index.html -> home page
  if (fileName === 'index.html') {
    const homePage = siteMap.pages.find((p) => p.url === '/');
    return homePage?.id || siteMap.pages[0]?.id || null;
  }

  // Convert filename back to URL and find matching page
  const baseName = fileName.replace('.html', '');
  const url = `/${baseName.replace(/-/g, '/')}`;

  const page = siteMap.pages.find((p) => p.url === url);
  return page?.id || null;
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
