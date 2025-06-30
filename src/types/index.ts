export interface Message {
  id: string;
  type: 'user' | 'assistant';
  content: string;
  timestamp: Date;
  siteMap?: SiteMap; // For multi-page results
  editResult?: {
    updatedSections?: Array<{ id: string; name: string }>;
  };
  generatedFiles?: GeneratedFiles;
  pagePlan?: PagePlan;
}

export interface GeneratedFiles {
  html: string;
  css: string;
  js: string;
}

export interface ChatState {
  messages: Message[];
  isLoading: boolean;
  error: string | null;
  currentLoadingMessageId: string | null;
}

export interface EditorFile {
  name: string;
  content: string;
  language: string;
}

export interface EditorState {
  files: EditorFile[];
  activeFile: string;
}

// Multi-page site types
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
  sharedNavbar: SharedComponent;
  sharedFooter: SharedComponent;
}

export interface SharedComponent {
  id: string;
  name: string;
  type: 'navbar' | 'footer';
  html: string;
  css: string;
  js: string;
  isGenerated: boolean;
  isGenerating: boolean;
  isInEditPlan?: boolean;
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
  pageType?: 'home' | 'about' | 'services' | 'products' | 'contact' | 'blog' | 'pricing' | 'faq' | 'team' | 'portfolio' | 'careers';
  url?: string;
}

export interface SectionPlan {
  id: string;
  type: SectionType;
  name: string;
  description: string;
  order: number;
  requirements: string[];
  visualPriority: 'high' | 'medium' | 'low';
  contentDensity: 'high' | 'medium' | 'low';
}

export type SectionType = 
  | 'header'
  | 'hero'
  | 'features'
  | 'about'
  | 'services'
  | 'pricing'
  | 'testimonials'
  | 'cta'
  | 'contact'
  | 'footer'
  | 'comparison'
  | 'gallery'
  | 'timeline'
  | 'stats'
  | 'team'
  | 'faq'
  | 'process'
  | 'partners'
  | 'benefits';

export interface Section {
  id: string;
  type: SectionType;
  name: string;
  html: string;
  css?: string;
  js?: string;
  isGenerated: boolean;
  isGenerating: boolean;
  isInEditPlan?: boolean;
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

// Project management types
export interface Project {
  id: string;
  user_id: string;
  prompt: string;
  html: string;
  css: string;
  js: string;
  plan?: SiteMap; // Now stores SiteMap for multi-page projects
  created_at: string;
  updated_at: string;
}

export interface ProjectSummary {
  id: string;
  prompt: string;
  created_at: string;
}
