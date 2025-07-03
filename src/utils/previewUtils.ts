import { removePlaceholders } from './sectionPlaceholders';
import { MultiPageFiles } from '../types';

/**
 * Prepares files for preview by removing placeholders.
 * Cleans up section placeholders to create a clean preview version.
 * @param files - Object containing HTML, CSS, and JS content
 * @returns Cleaned files ready for preview
 */
export function prepareFilesForPreview(files: { html: string; css: string; js: string }): {
  html: string;
  css: string;
  js: string;
} {
  return removePlaceholders(files);
}

/**
 * Prepares files for export/download by removing placeholders.
 * Cleans up section placeholders to create production-ready files.
 * @param files - Object containing HTML, CSS, and JS content
 * @returns Cleaned files ready for export or download
 */
export function prepareFilesForExport(files: { html: string; css: string; js: string }): {
  html: string;
  css: string;
  js: string;
} {
  return removePlaceholders(files);
}

/**
 * Prepares multi-page site files for preview by removing placeholders.
 * Cleans up section placeholders from all pages and global files.
 * @param siteFiles - Multi-page site files with placeholders
 * @returns Cleaned site files ready for preview
 */
export function prepareSiteFilesForPreview(siteFiles: MultiPageFiles): MultiPageFiles {
  const cleanedPages: { [pageId: string]: { html: string; css: string; js: string } } = {};

  // Clean placeholders from each page
  Object.entries(siteFiles.pages).forEach(([pageId, pageFiles]) => {
    cleanedPages[pageId] = removePlaceholders(pageFiles);
  });

  // Clean placeholders from global files
  const cleanedGlobalStyles = removePlaceholders({
    html: '',
    css: siteFiles.globalStyles,
    js: '',
  }).css;

  const cleanedGlobalScripts = removePlaceholders({
    html: '',
    css: '',
    js: siteFiles.globalScripts,
  }).js;

  return {
    pages: cleanedPages,
    globalStyles: cleanedGlobalStyles,
    globalScripts: cleanedGlobalScripts,
    sharedComponents: {
      navbar: siteFiles.sharedComponents.navbar,
      footer: siteFiles.sharedComponents.footer,
    },
  };
}

/**
 * Prepares multi-page site files for export by removing placeholders.
 * Cleans up section placeholders from all pages and global files for production.
 * @param siteFiles - Multi-page site files with placeholders
 * @returns Cleaned site files ready for export
 */
export function prepareSiteFilesForExport(siteFiles: MultiPageFiles): MultiPageFiles {
  return prepareSiteFilesForPreview(siteFiles);
}
