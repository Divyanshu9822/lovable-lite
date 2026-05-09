import type {
  AppendMessageRequest,
  CreateProjectResponse,
  CreateVersionRequest,
  Message,
  MessageRole,
  Project,
  ProjectFiles,
  ProjectSummary,
  SiteMap,
  Version,
  LLMSettings,
  UpdateLLMSettingsRequest,
} from '@onyx/shared';
import type { MultiPageFiles } from '@/types';
import { convertToStorageFormat, convertFromStorageFormat } from '@/services/core';
import { API_BASE_URL } from '@/config/constants';

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${API_BASE_URL}${path}`, {
    ...init,
    headers: { 'Content-Type': 'application/json', ...(init?.headers ?? {}) },
  });
  if (!res.ok) {
    let detail = '';
    try {
      const body = await res.json();
      detail = body?.error || body?.details || '';
    } catch {
      // ignore parse errors
    }
    throw new Error(detail || `Request failed: ${res.status}`);
  }
  return res.json() as Promise<T>;
}

// In-memory plan cache. Populated on createVersion. Used by getCurrentFiles to
// recompose MultiPageFiles without a separate /version endpoint.
const cachedPlans = new Map<string, SiteMap>();
export function cacheCurrentPlan(projectId: string, plan: SiteMap): void {
  cachedPlans.set(projectId, plan);
}
export function clearCachedPlan(projectId: string): void {
  cachedPlans.delete(projectId);
}

export class ProjectService {
  // Projects -----------------------------------------------------------------

  static async createProject(prompt: string): Promise<CreateProjectResponse> {
    return request<CreateProjectResponse>('/projects', {
      method: 'POST',
      body: JSON.stringify({ prompt }),
    });
  }

  static async getProject(id: string): Promise<Project | null> {
    try {
      return await request<Project>(`/projects/${id}`);
    } catch (err) {
      if (err instanceof Error && /404|not found/i.test(err.message)) return null;
      throw err;
    }
  }

  static async listProjects(): Promise<ProjectSummary[]> {
    return request<ProjectSummary[]>('/projects');
  }

  static async deleteProject(id: string): Promise<void> {
    await request<{ ok: true }>(`/projects/${id}`, { method: 'DELETE' });
    cachedPlans.delete(id);
  }

  // Messages -----------------------------------------------------------------

  static async listMessages(projectId: string): Promise<Message[]> {
    return request<Message[]>(`/projects/${projectId}/messages`);
  }

  static async appendMessage(
    projectId: string,
    role: MessageRole,
    content: string,
    metadata?: Record<string, unknown>
  ): Promise<Message> {
    const body: AppendMessageRequest = { role, content, metadata };
    return request<Message>(`/projects/${projectId}/messages`, {
      method: 'POST',
      body: JSON.stringify(body),
    });
  }

  // Versions + files ---------------------------------------------------------

  static async getCurrentVersion(projectId: string): Promise<Version | null> {
    try {
      const version = await request<Version>(`/projects/${projectId}/version`);
      cachedPlans.set(projectId, version.plan);
      return version;
    } catch (err) {
      if (err instanceof Error && /404|no current version/i.test(err.message)) return null;
      throw err;
    }
  }

  static async getCurrentFiles(projectId: string): Promise<MultiPageFiles | null> {
    let plan = cachedPlans.get(projectId);
    if (!plan) {
      const version = await this.getCurrentVersion(projectId);
      if (!version) return null;
      plan = version.plan;
    }

    let raw: ProjectFiles;
    try {
      raw = await request<ProjectFiles>(`/projects/${projectId}/files`);
    } catch (err) {
      if (err instanceof Error && /404|no current version/i.test(err.message)) return null;
      throw err;
    }
    return convertFromStorageFormat(raw, plan);
  }

  static async createVersion(
    projectId: string,
    multiPageFiles: MultiPageFiles,
    siteMap: SiteMap,
    options?: { parentVersionId?: string | null; label?: string | null; messageId?: string | null }
  ): Promise<Version> {
    const files = convertToStorageFormat(multiPageFiles, siteMap);
    const body: CreateVersionRequest = {
      plan: siteMap,
      files,
      parentVersionId: options?.parentVersionId ?? null,
      label: options?.label ?? null,
      messageId: options?.messageId ?? null,
    };
    const version = await request<Version>(`/projects/${projectId}/versions`, {
      method: 'POST',
      body: JSON.stringify(body),
    });
    cachedPlans.set(projectId, version.plan);
    return version;
  }

  static async updateProjectFile(
    projectId: string,
    fileName: string,
    content: string
  ): Promise<void> {
    await request<{ ok: true }>(`/projects/${projectId}/files/${encodeURIComponent(fileName)}`, {
      method: 'PUT',
      body: JSON.stringify({ content }),
    });
  }

  // Settings -----------------------------------------------------------------

  static async getLLMSettings(): Promise<LLMSettings> {
    return request<LLMSettings>('/settings/llm');
  }

  static async updateLLMSettings(provider: string, model: string): Promise<LLMSettings> {
    const body: UpdateLLMSettingsRequest = {
      provider: provider as UpdateLLMSettingsRequest['provider'],
      model,
    };
    return request<LLMSettings>('/settings/llm', {
      method: 'PUT',
      body: JSON.stringify(body),
    });
  }

  // Pure helpers -------------------------------------------------------------

  static generateProjectTitle(prompt: string): string {
    const cleaned = prompt.trim().replace(/\s+/g, ' ');
    if (cleaned.length <= 50) return cleaned;
    const truncated = cleaned.substring(0, 47);
    const lastSpace = truncated.lastIndexOf(' ');
    if (lastSpace > 20) return truncated.substring(0, lastSpace) + '...';
    return truncated + '...';
  }
}
