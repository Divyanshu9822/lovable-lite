/**
 * Pure helpers for translating an EditPlan into the structures needed by the
 * edit controller's progress tracker and site-map updater. No side effects.
 */

import type { EditPlan, SiteMap } from '@/types';

export interface AffectedPage {
  id: string;
  title: string;
  sections: Array<{
    id: string;
    name: string;
    status: 'pending' | 'editing' | 'completed';
  }>;
}

const SHARED_NAVBAR_BUCKET_ID = 'shared-navbar';
const SHARED_FOOTER_BUCKET_ID = 'shared-footer';

/**
 * Groups the sections in an EditPlan by their owning page (or the synthetic
 * "shared-navbar" / "shared-footer" buckets) so the UI can show a per-page
 * progress strip during the edit.
 */
export function buildAffectedPagesStructure(editPlan: EditPlan, siteMap: SiteMap): AffectedPage[] {
  const buckets = new Map<string, AffectedPage>();

  for (const planSection of editPlan.sections) {
    if (planSection.sectionId === siteMap.sharedNavbar?.id) {
      addToBucket(buckets, SHARED_NAVBAR_BUCKET_ID, 'Shared Navigation', {
        id: siteMap.sharedNavbar.id,
        name: siteMap.sharedNavbar.name,
      });
      continue;
    }
    if (planSection.sectionId === siteMap.sharedFooter?.id) {
      addToBucket(buckets, SHARED_FOOTER_BUCKET_ID, 'Shared Footer', {
        id: siteMap.sharedFooter.id,
        name: siteMap.sharedFooter.name,
      });
      continue;
    }

    for (const page of siteMap.pages) {
      const section = page.sections?.find((s) => s.id === planSection.sectionId);
      if (section) {
        addToBucket(buckets, page.id, page.title, { id: section.id, name: section.name });
        break;
      }
    }
  }

  return Array.from(buckets.values());
}

/**
 * Returns a new SiteMap with sections that appear in the EditPlan flagged
 * `isInEditPlan: true` and reset to `isGenerated: false` so the UI can render
 * "this section is about to be edited" feedback.
 */
export function markSiteMapForEditing(siteMap: SiteMap, editPlan: EditPlan): SiteMap {
  const editPlanIds = new Set(editPlan.sections.map((s) => s.sectionId));
  return {
    ...siteMap,
    pages: siteMap.pages.map((page) => ({
      ...page,
      sections:
        page.sections?.map((section) => {
          const isInEditPlan = editPlanIds.has(section.id);
          return {
            ...section,
            isInEditPlan,
            isGenerating: false,
            isGenerated: isInEditPlan ? false : section.isGenerated,
          };
        }) ?? [],
    })),
  };
}

function addToBucket(
  buckets: Map<string, AffectedPage>,
  bucketId: string,
  title: string,
  section: { id: string; name: string }
): void {
  if (!buckets.has(bucketId)) {
    buckets.set(bucketId, { id: bucketId, title, sections: [] });
  }
  buckets.get(bucketId)!.sections.push({ ...section, status: 'pending' });
}
