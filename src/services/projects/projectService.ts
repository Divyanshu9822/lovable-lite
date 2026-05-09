import { Project, ProjectSummary, SiteMap, MultiPageFiles } from '@/types';
import { convertToStorageFormat, convertFromStorageFormat } from '@/services/core';

const API_BASE = 'http://localhost:5001/api/projects';

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${API_BASE}${path}`, {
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

export class ProjectService {
  static async createProject(prompt: string): Promise<Project> {
    return request<Project>('', {
      method: 'POST',
      body: JSON.stringify({ prompt }),
    });
  }

  static async createProjectWithStorage(
    prompt: string,
    multiPageFiles: MultiPageFiles,
    siteMap: SiteMap
  ): Promise<Project> {
    const files = convertToStorageFormat(multiPageFiles, siteMap);
    return request<Project>('/with-files', {
      method: 'POST',
      body: JSON.stringify({ prompt, files, siteMap }),
    });
  }

  static async getProject(projectId: string): Promise<Project | null> {
    try {
      return await request<Project>(`/${projectId}`);
    } catch (err) {
      if (err instanceof Error && /404|not found/i.test(err.message)) return null;
      throw err;
    }
  }

  static async getProjectWithFiles(
    projectId: string
  ): Promise<{ project: Project; files: MultiPageFiles | null }> {
    const project = await this.getProject(projectId);
    if (!project) throw new Error('Project not found');

    let files: MultiPageFiles | null = null;
    if (project.storage_folder && project.plan) {
      try {
        const projectFiles = await request<{
          css: string;
          js: string;
          pages: Record<string, string>;
        }>(`/${projectId}/files`);
        files = convertFromStorageFormat(projectFiles, project.plan);
      } catch (error) {
        console.error('Error loading project files:', error);
      }
    }

    return { project, files };
  }

  static async getUserProjects(): Promise<ProjectSummary[]> {
    return request<ProjectSummary[]>('');
  }

  static async updateProjectFiles(
    projectId: string,
    multiPageFiles: MultiPageFiles,
    siteMap?: SiteMap
  ): Promise<Project> {
    const project = await this.getProject(projectId);
    if (!project) throw new Error('Project not found');

    const map = siteMap || project.plan;
    if (!map) throw new Error('Project has no plan to compose files against');

    const files = convertToStorageFormat(multiPageFiles, map);
    return request<Project>(`/${projectId}`, {
      method: 'PUT',
      body: JSON.stringify({ files, siteMap: siteMap ?? undefined }),
    });
  }

  static async updateProjectFile(
    projectId: string,
    fileName: string,
    content: string
  ): Promise<void> {
    await request<{ ok: true }>(`/${projectId}/files/${encodeURIComponent(fileName)}`, {
      method: 'PUT',
      body: JSON.stringify({ content }),
    });
  }

  static async deleteProject(projectId: string): Promise<void> {
    await request<{ ok: true }>(`/${projectId}`, { method: 'DELETE' });
  }

  static generateProjectTitle(prompt: string): string {
    const cleaned = prompt.trim().replace(/\s+/g, ' ');
    if (cleaned.length <= 50) return cleaned;

    const truncated = cleaned.substring(0, 47);
    const lastSpace = truncated.lastIndexOf(' ');
    if (lastSpace > 20) return truncated.substring(0, lastSpace) + '...';
    return truncated + '...';
  }
}
