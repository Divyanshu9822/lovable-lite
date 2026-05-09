/**
 * Pure helpers for site/section state transitions during generation.
 * No side effects, no I/O — every function returns a new SiteMap or Section
 * given inputs. Safe to unit-test in isolation.
 */

import type { Section, SectionType, SiteMap } from '@/types';

interface PagePlanForInit {
  id: string;
  plan: { sections: Array<{ id: string; type: SectionType; name: string }> };
}

/**
 * Replaces each page's `sections` with skeleton Section[] derived from its
 * planned sections. Used after page planning, before section generation.
 */
export function initializePagesWithSections(
  siteMap: SiteMap,
  pagesWithPlans: PagePlanForInit[]
): SiteMap {
  const planById = new Map(pagesWithPlans.map((p) => [p.id, p.plan]));

  const updatedPages = siteMap.pages.map((page) => {
    const plan = planById.get(page.id);
    if (!plan?.sections) return page;
    const initialSections: Section[] = plan.sections.map((sectionPlan) => ({
      id: sectionPlan.id,
      type: sectionPlan.type,
      name: sectionPlan.name,
      html: '',
      css: '',
      js: '',
      isGenerated: false,
      isGenerating: false,
    }));
    return { ...page, sections: initialSections };
  });

  return { ...siteMap, pages: updatedPages };
}

/**
 * Returns a new SiteMap with the named section's state merged with `updates`.
 * Used to flag a section as generating/generated/failed during a parallel batch.
 */
export function applySectionUpdate(
  siteMap: SiteMap,
  pageId: string,
  sectionId: string,
  updates: Partial<Section>
): SiteMap {
  return {
    ...siteMap,
    pages: siteMap.pages.map((page) =>
      page.id === pageId
        ? {
            ...page,
            sections:
              page.sections?.map((section) =>
                section.id === sectionId ? { ...section, ...updates } : section
              ) ?? [],
          }
        : page
    ),
  };
}
