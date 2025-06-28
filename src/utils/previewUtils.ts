import { removePlaceholders } from './sectionPlaceholders';

/**
 * Prepares files for preview by removing placeholders.
 * Cleans up section placeholders to create a clean preview version.
 * @param files - Object containing HTML, CSS, and JS content
 * @returns Cleaned files ready for preview
 */
export function prepareFilesForPreview(files: { html: string; css: string; js: string }): { html: string; css: string; js: string } {
  return removePlaceholders(files);
}

/**
 * Prepares files for export/download by removing placeholders.
 * Cleans up section placeholders to create production-ready files.
 * @param files - Object containing HTML, CSS, and JS content
 * @returns Cleaned files ready for export or download
 */
export function prepareFilesForExport(files: { html: string; css: string; js: string }): { html: string; css: string; js: string } {
  return removePlaceholders(files);
}
