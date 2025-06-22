import { removePlaceholders } from './sectionPlaceholders';

/**
 * Prepares files for preview by removing placeholders
 */
export function prepareFilesForPreview(files: { html: string; css: string; js: string }): { html: string; css: string; js: string } {
  return removePlaceholders(files);
}

/**
 * Prepares files for export/download by removing placeholders
 */
export function prepareFilesForExport(files: { html: string; css: string; js: string }): { html: string; css: string; js: string } {
  return removePlaceholders(files);
}