/**
 * Shared contracts between the web frontend and the local server.
 * Anything in here MUST be safe to import from both Node and the browser.
 * No runtime dependencies, no environment-specific APIs — pure types only.
 */

// ============================================================================
// Domain: Project
// ============================================================================

export interface Project {
  id: string;
  prompt: string;
  storage_folder?: string;
  plan?: SiteMap;
  created_at: string;
  updated_at: string;
}

export interface ProjectSummary {
  id: string;
  prompt: string;
  created_at: string;
}

// ============================================================================
// Domain: Site / Page / Section
// ============================================================================

export type SiteDomain =
  | 'B2B'
  | 'SaaS'
  | 'eCommerce'
  | 'Portfolio'
  | 'Event'
  | 'Product'
  | 'Agency'
  | 'Other';

export type SiteAudience = 'Technical' | 'Business' | 'Consumer' | 'Creative' | 'Mixed';

export type SiteTone =
  | 'Professional'
  | 'Friendly'
  | 'Bold'
  | 'Minimalist'
  | 'Luxurious'
  | 'Playful';

export type PageType =
  | 'home'
  | 'about'
  | 'services'
  | 'products'
  | 'contact'
  | 'blog'
  | 'pricing'
  | 'faq'
  | 'team'
  | 'portfolio'
  | 'careers';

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

export interface SitePage {
  id: string;
  title: string;
  description: string;
  url: string;
  priority: 'primary' | 'secondary' | 'tertiary';
  pageType: PageType;
  sections?: Section[];
}

export interface SiteMap {
  id: string;
  siteName: string;
  siteDescription: string;
  domain: SiteDomain;
  audience: SiteAudience;
  tone: SiteTone;
  pages: SitePage[];
  globalStyles?: string;
  globalScripts?: string;
  sharedNavbar: SharedComponent;
  sharedFooter: SharedComponent;
}

// ============================================================================
// Storage shape (what the server reads/writes per project)
// ============================================================================

export interface ProjectFiles {
  css: string;
  js: string;
  pages: { [fileName: string]: string };
}

// ============================================================================
// API contracts: /api/projects
// ============================================================================

export interface CreateProjectRequest {
  prompt: string;
}

export interface CreateProjectWithFilesRequest {
  prompt: string;
  files: ProjectFiles;
  siteMap?: SiteMap;
}

export interface UpdateProjectRequest {
  files?: ProjectFiles;
  siteMap?: SiteMap;
}

export interface UpdateProjectFileRequest {
  content: string;
}

export interface OkResponse {
  ok: true;
}

// ============================================================================
// API contracts: /api/generate-site (preview)
// ============================================================================

export interface GeneratedSitePayload {
  files: { [fileName: string]: string };
}

export interface GeneratedSiteResponse {
  success: true;
  previewUrl: string;
  filesGenerated: number;
}
