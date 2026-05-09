// Cross-cutting domain + API contracts (shared with the local server)
export * from '@onyx/shared';

// ============================================================================
// Frontend-only types
// ============================================================================

import type { SiteMap, SharedComponent, Section, PageType } from '@onyx/shared';

export interface GeneratedFiles {
  html: string;
  css: string;
  js: string;
}

export interface EditorFile {
  name: string;
  content: string;
  language: string;
}

export type GenerationPhase =
  | 'idle'
  | 'planning' // designing site map + shared navbar/footer
  | 'page-planning' // per-page section plans
  | 'sections' // generating sections for each page
  | 'finalizing' // composing files + persisting version
  | 'complete';

export type EntityStatus = 'pending' | 'in-progress' | 'done' | 'failed';

export interface SectionProgress {
  id: string;
  name: string;
  status: EntityStatus;
}

export interface PageProgress {
  id: string;
  title: string;
  planningStatus: EntityStatus;
  sections: Record<string, SectionProgress>;
}

/**
 * Single source of truth for site-generation progress. Updates are deltas:
 * setPhase / setTotalPages / upsertPage / setSectionStatus etc. — never full
 * snapshot writes. Page completion is derived from sections.
 */
export interface MultiPageGenerationProgress {
  phase: GenerationPhase;
  totalPages: number;
  pages: Record<string, PageProgress>;
}

export interface MultiPageFiles {
  pages: { [pageId: string]: { html: string; css: string; js: string } };
  globalStyles: string;
  globalScripts: string;
  sharedComponents: {
    navbar: SharedComponent;
    footer: SharedComponent;
  };
}

// Page planning types (used for individual pages within sites)
export interface PagePlan {
  id: string;
  title: string;
  description: string;
  domain: 'B2B' | 'SaaS' | 'eCommerce' | 'Portfolio' | 'Event' | 'Product' | 'Agency' | 'Other';
  audience: 'Technical' | 'Business' | 'Consumer' | 'Creative' | 'Mixed';
  tone: 'Professional' | 'Friendly' | 'Bold' | 'Minimalist' | 'Luxurious' | 'Playful';
  sections: SectionPlan[];
  globalStyles?: string;
  globalScripts?: string;
  pageType?: PageType;
  url?: string;
}

export interface SectionPlan {
  id: string;
  type: Section['type'];
  name: string;
  description: string;
  order: number;
  requirements: string[];
  visualPriority: 'high' | 'medium' | 'low';
  contentDensity: 'high' | 'medium' | 'low';
}

// Edit functionality types
export interface EditPlan {
  summary: string;
  sections: Array<{
    sectionId: string;
    pageId?: string;
    confidence: number;
    changeScope: 'content' | 'style' | 'structure' | 'interaction' | 'complete_redesign';
    reasoning: string;
  }>;
  sharedComponents?: Array<'navbar' | 'footer'>;
}

// ============================================================================
// Frontend message metadata — what we stuff in Message.metadata for UI rendering
// ============================================================================

export interface MessageMetadata {
  siteMap?: SiteMap;
  editResult?: {
    updatedSections?: Array<{ id: string; name: string }>;
  };
  pagePlan?: PagePlan;
  generatedFiles?: GeneratedFiles;
}
