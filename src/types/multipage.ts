export interface SiteMap {
  id: string;
  siteName: string;
  siteDescription: string;
  domain: 'B2B' | 'SaaS' | 'eCommerce' | 'Portfolio' | 'Event' | 'Product' | 'Agency' | 'Other';
  audience: 'Technical' | 'Business' | 'Consumer' | 'Creative' | 'Mixed';
  tone: 'Professional' | 'Friendly' | 'Bold' | 'Minimalist' | 'Luxurious' | 'Playful';
  pages: SitePage[];
  globalStyles?: string;
  globalScripts?: string;
}

export interface SitePage {
  id: string;
  title: string;
  description: string;
  url: string;
  priority: 'primary' | 'secondary' | 'tertiary';
  pageType: 'home' | 'about' | 'services' | 'products' | 'contact' | 'blog' | 'pricing' | 'faq' | 'team' | 'portfolio' | 'careers';
  sections?: Section[];
}

export interface MultiPageGenerationProgress {
  stage: 'planning' | 'pages' | 'sections' | 'complete';
  currentPage: string | null;
  currentSection: string | null;
  completedPages: string[];
  totalPages: number;
  currentPageProgress: {
    current: number;
    total: number;
  };
}

export interface MultiPageFiles {
  pages: { [pageId: string]: { html: string; css: string; js: string } };
  globalStyles: string;
  globalScripts: string;
}

// Re-export existing types for convenience
export type { Section, SectionPlan, SectionType, PagePlan } from './index';