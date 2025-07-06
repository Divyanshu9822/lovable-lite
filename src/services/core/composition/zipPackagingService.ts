import { MultiPageFiles } from '../../../types';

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
