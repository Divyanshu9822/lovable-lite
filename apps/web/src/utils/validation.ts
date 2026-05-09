import type { SiteMap } from '@/types';

/** Throws if the value isn't a structurally valid SiteMap. */
export function validateSiteMap(siteMap: unknown): asserts siteMap is SiteMap {
  if (!siteMap || typeof siteMap !== 'object') {
    throw new Error('Site map is required');
  }
  const m = siteMap as Record<string, unknown>;

  if (!m.siteName || typeof m.siteName !== 'string') {
    throw new Error('Site map must have a valid siteName');
  }
  if (!Array.isArray(m.pages)) {
    throw new Error('Site map must have a pages array');
  }
  m.pages.forEach((page: unknown, index: number) => {
    if (!page || typeof page !== 'object') {
      throw new Error(`Invalid page definition at index ${index}`);
    }
    const p = page as Record<string, unknown>;
    if (!p.id || !p.title || !p.pageType) {
      throw new Error(`Invalid page definition at index ${index}`);
    }
  });
}

/** Throws if the prompt is empty / whitespace-only. */
export function validatePrompt(prompt: string): void {
  if (!prompt || typeof prompt !== 'string' || prompt.trim().length === 0) {
    throw new Error('Prompt cannot be empty');
  }
}

/** Throws if the LLM returned content without an `html` field. */
export function validateGeneratedContent(content: unknown): void {
  if (!content || typeof content !== 'object') {
    throw new Error('Generated content must be an object');
  }
  const c = content as Record<string, unknown>;
  if (!c.html || typeof c.html !== 'string') {
    throw new Error('Generated content must have valid HTML');
  }
}
