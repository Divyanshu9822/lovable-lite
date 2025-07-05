import { SiteMap, Section, PagePlan, SectionPlan } from '../../../types';

/**
 * Validates that a site map has all required properties
 * @param siteMap - The site map to validate
 * @throws Error if validation fails
 */
export function validateSiteMap(siteMap: unknown): asserts siteMap is SiteMap {
  if (!siteMap || typeof siteMap !== 'object') {
    throw new Error('Site map is required');
  }

  const siteMapObj = siteMap as Record<string, unknown>;

  if (!siteMapObj.siteName || typeof siteMapObj.siteName !== 'string') {
    throw new Error('Site map must have a valid siteName');
  }

  if (!siteMapObj.pages || !Array.isArray(siteMapObj.pages)) {
    throw new Error('Site map must have a pages array');
  }

  siteMapObj.pages.forEach((page: unknown, index: number) => {
    if (!page || typeof page !== 'object') {
      throw new Error(`Invalid page definition at index ${index}`);
    }
    const pageObj = page as Record<string, unknown>;
    if (!pageObj.id || !pageObj.title || !pageObj.pageType) {
      throw new Error(`Invalid page definition at index ${index}`);
    }
  });
}

/**
 * Validates that a section has all required properties
 * @param section - The section to validate
 * @throws Error if validation fails
 */
export function validateSection(section: unknown): asserts section is Section {
  if (!section || typeof section !== 'object') {
    throw new Error('Section is required');
  }

  const sectionObj = section as Record<string, unknown>;

  if (!sectionObj.id || typeof sectionObj.id !== 'string') {
    throw new Error('Section must have a valid id');
  }

  if (!sectionObj.name || typeof sectionObj.name !== 'string') {
    throw new Error('Section must have a valid name');
  }

  if (!sectionObj.type || typeof sectionObj.type !== 'string') {
    throw new Error('Section must have a valid type');
  }
}

/**
 * Validates that a page plan has all required properties
 * @param pagePlan - The page plan to validate
 * @throws Error if validation fails
 */
export function validatePagePlan(pagePlan: unknown): asserts pagePlan is PagePlan {
  if (!pagePlan || typeof pagePlan !== 'object') {
    throw new Error('Page plan is required');
  }

  const pagePlanObj = pagePlan as Record<string, unknown>;

  if (!pagePlanObj.title || typeof pagePlanObj.title !== 'string') {
    throw new Error('Page plan must have a valid title');
  }

  if (!pagePlanObj.sections || !Array.isArray(pagePlanObj.sections)) {
    throw new Error('Page plan must have a sections array');
  }

  pagePlanObj.sections.forEach((section: unknown, index: number) => {
    if (!section || typeof section !== 'object') {
      throw new Error(`Invalid section plan at index ${index}`);
    }
    const sectionObj = section as Record<string, unknown>;
    if (!sectionObj.id || !sectionObj.name || !sectionObj.type) {
      throw new Error(`Invalid section plan at index ${index}`);
    }
  });
}

/**
 * Validates that a section plan has all required properties
 * @param sectionPlan - The section plan to validate
 * @throws Error if validation fails
 */
export function validateSectionPlan(sectionPlan: unknown): asserts sectionPlan is SectionPlan {
  if (!sectionPlan || typeof sectionPlan !== 'object') {
    throw new Error('Section plan is required');
  }

  const sectionPlanObj = sectionPlan as Record<string, unknown>;

  if (!sectionPlanObj.id || typeof sectionPlanObj.id !== 'string') {
    throw new Error('Section plan must have a valid id');
  }

  if (!sectionPlanObj.name || typeof sectionPlanObj.name !== 'string') {
    throw new Error('Section plan must have a valid name');
  }

  if (!sectionPlanObj.type || typeof sectionPlanObj.type !== 'string') {
    throw new Error('Section plan must have a valid type');
  }
}

/**
 * Validates that a prompt is not empty
 * @param prompt - The prompt to validate
 * @throws Error if validation fails
 */
export function validatePrompt(prompt: string): void {
  if (!prompt || typeof prompt !== 'string' || prompt.trim().length === 0) {
    throw new Error('Prompt cannot be empty');
  }
}

/**
 * Validates that generated content has required HTML
 * @param content - The generated content to validate
 * @throws Error if validation fails
 */
export function validateGeneratedContent(content: unknown): void {
  if (!content || typeof content !== 'object') {
    throw new Error('Generated content must be an object');
  }

  const contentObj = content as Record<string, unknown>;

  if (!contentObj.html || typeof contentObj.html !== 'string') {
    throw new Error('Generated content must have valid HTML');
  }
}
