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

export interface MultiPageGenerationProgress {
  stage: 'planning' | 'shared-components' | 'pages' | 'sections' | 'complete';
  currentPage: string | null;
  currentSection: string | null;
  completedPages: string[];
  totalPages: number;
  currentPageProgress: {
    current: number;
    total: number;
  };
  sharedComponentsProgress?: {
    current: number;
    total: number;
    currentComponent?: 'navbar' | 'footer';
  };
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
