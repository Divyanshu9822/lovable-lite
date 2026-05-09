/**
 * Shared contracts between the web frontend and the local server.
 * Anything here MUST be safe to import from both Node and the browser.
 * No runtime dependencies, no environment-specific APIs — pure types only.
 */

// ============================================================================
// Domain: Project / Message / Version
// ============================================================================

export interface Project {
  id: string;
  name: string | null;
  head_version_id: string | null;
  created_at: string;
  updated_at: string;
}

/** Project record enriched with the first user prompt for sidebar display. */
export interface ProjectSummary extends Project {
  first_prompt: string | null;
}

export type MessageRole = 'user' | 'assistant';

export interface Message {
  id: string;
  project_id: string;
  role: MessageRole;
  content: string;
  metadata: Record<string, unknown> | null;
  created_at: string;
}

export interface Version {
  id: string;
  project_id: string;
  parent_version_id: string | null;
  label: string | null;
  plan: SiteMap;
  message_id: string | null;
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
// Storage shape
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

export interface CreateProjectResponse {
  project: Project;
  firstMessage: Message;
}

export interface AppendMessageRequest {
  role: MessageRole;
  content: string;
  metadata?: Record<string, unknown>;
}

export interface CreateVersionRequest {
  plan: SiteMap;
  files: ProjectFiles;
  parentVersionId?: string | null;
  label?: string | null;
  messageId?: string | null;
}

export interface UpdateProjectFileRequest {
  content: string;
}

export interface OkResponse {
  ok: true;
}

// ============================================================================
// API contracts: /api/settings/llm
// ============================================================================

export type LLMProvider = 'gemini'; // ready to grow: 'gemini' | 'openai' | 'anthropic'

export interface LLMSettings {
  currentProvider: LLMProvider;
  currentModel: string;
  availableProviders: LLMProvider[];
  modelsByProvider: Record<LLMProvider, string[]>;
}

export interface UpdateLLMSettingsRequest {
  provider: LLMProvider;
  model: string;
}

/** Static catalog. Future providers append here + add a server adapter. */
export const MODELS_BY_PROVIDER: Record<LLMProvider, string[]> = {
  gemini: ['gemini-2.5-flash', 'gemini-2.5-pro'],
};

export const DEFAULT_MODEL_BY_PROVIDER: Record<LLMProvider, string> = {
  gemini: 'gemini-2.5-flash',
};

// ============================================================================
// API contracts: /api/generate-site (preview write)
// ============================================================================

export interface GeneratedSitePayload {
  files: { [fileName: string]: string };
}

export interface GeneratedSiteResponse {
  success: true;
  previewUrl: string;
  filesGenerated: number;
}
