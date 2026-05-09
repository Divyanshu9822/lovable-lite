/**
 * Pure formatters for chat messages.
 * No store, no React, no I/O — safe to import + unit test in isolation.
 */

import type { SiteMap } from '@onyx/shared';
import type { MessageMetadata } from '@/types';
import { validateSiteMap } from '@/services/infrastructure/validation';

export interface SiteEditResult {
  affectedPages: string[];
  changeDescription: string;
}

export function formatGenerationSuccess(siteMap: SiteMap): string {
  validateSiteMap(siteMap);
  return (
    `✅ Site generated successfully!\n\n` +
    `Created ${siteMap.pages.length} pages for your ${siteMap.siteName}. ` +
    `You can now preview each page and edit the content using the file explorer.`
  );
}

export function formatEditSuccess(editResult: SiteEditResult, siteMap: SiteMap): string {
  validateSiteMap(siteMap);
  const affectedPageNames = editResult.affectedPages.map((pageId) => {
    const page = siteMap.pages.find((p) => p.id === pageId);
    return page?.title ?? pageId;
  });
  return (
    `✅ Site updated successfully!\n\n` +
    `Applied changes across ${editResult.affectedPages.length} page(s): ${affectedPageNames.join(', ')}.\n\n` +
    `Changes made: ${editResult.changeDescription}`
  );
}

export function formatErrorMessage(error: unknown, fallback: string): string {
  const detail = error instanceof Error ? error.message : fallback;
  return `❌ Error: ${detail}`;
}

export function generationSuccessMetadata(siteMap: SiteMap): MessageMetadata {
  return { siteMap };
}

export function editSuccessMetadata(editResult: SiteEditResult, siteMap: SiteMap): MessageMetadata {
  return {
    siteMap,
    editResult: {
      updatedSections: extractUpdatedSections(editResult.affectedPages, siteMap),
    },
  };
}

function extractUpdatedSections(
  affectedPageIds: string[],
  siteMap: SiteMap
): Array<{ id: string; name: string }> {
  const updated: Array<{ id: string; name: string }> = [];
  for (const pageId of affectedPageIds) {
    const page = siteMap.pages.find((p) => p.id === pageId);
    if (!page?.sections) continue;
    for (const section of page.sections) {
      if (section.isGenerated) {
        updated.push({ id: section.id, name: section.name });
      }
    }
  }
  return updated;
}
