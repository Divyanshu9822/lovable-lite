export interface Message {
  id: string;
  type: 'user' | 'assistant';
  content: string;
  timestamp: Date;
  generatedFiles?: GeneratedFiles;
  pagePlan?: PagePlan;
  editResult?: EditResult;
  siteMap?: SiteMap; // For multi-page results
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

// Updated types for improved agentic system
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
  // Multi-page specific fields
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

export interface PageState {
  plan?: PagePlan;
  sections: Section[];
  isPlanning: boolean;
  isGenerating: boolean;
  isEditing: boolean;
  generationProgress: {
    current: number;
    total: number;
    currentSection?: string;
  };
}

// Updated types for improved edit functionality
export interface EditResult {
  sectionId: string;
  sectionName: string;
  changeDescription: string;
  updatedSections?: Array<{
    id: string;
    name: string;
  }>;
}

export interface EditPlan {
  summary: string;
  sections: Array<{
    sectionId: string;
    confidence: number;
    changeScope: 'content' | 'style' | 'structure' | 'interaction' | 'complete_redesign';
    reasoning: string;
  }>;
}

export interface EditRequest {
  userPrompt: string;
  targetSectionId: string;
  sectionName: string;
  originalContent: {
    html: string;
    css: string;
    js: string;
  };
}

// Project management types
export interface Project {
  id: string;
  user_id: string;
  prompt: string;
  html: string;
  css: string;
  js: string;
  plan?: PagePlan | SiteMap; // Can now store either single page plan or site map
  created_at: string;
  updated_at: string;
}

export interface ProjectSummary {
  id: string;
  prompt: string;
  created_at: string;
}

// Multi-page types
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