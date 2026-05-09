import { MultiPageFiles, SiteMap } from '@/types';
import { getPageFileName } from './siteCompositionService';

/**
 * Creates a ZIP-ready file structure for sites with proper file names based on URLs
 */
export function createSiteZipStructure(
  siteFiles: MultiPageFiles,
  siteMap: SiteMap
): { [fileName: string]: string } {
  const zipFiles: { [fileName: string]: string } = {};

  // Add global files with complete styling and functionality
  zipFiles['style.css'] = siteFiles.globalStyles;
  zipFiles['script.js'] = siteFiles.globalScripts;

  // Add page files with proper naming based on URL structure
  Object.entries(siteFiles.pages).forEach(([pageId, pageFiles]) => {
    // Find the page in the site map to get its URL
    const page = siteMap.pages.find((p) => p.id === pageId);
    const fileName = page ? getPageFileName(page.url, pageId) : `${pageId}.html`;

    zipFiles[fileName] = pageFiles.html;
  });

  return zipFiles;
}
