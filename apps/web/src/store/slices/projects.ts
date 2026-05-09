/**
 * Project state — backed by /api/projects.
 *
 * The current project is just metadata (id, name, head_version_id, timestamps).
 * Messages live in the chat slice. Site plan + files live in the generation slices.
 * `initializeProject` orchestrates loading all three from the server in one shot.
 */

import { StateCreator } from 'zustand';
import type { MultiPageFiles, SiteMap } from '@/types';
import type { Message, Project, ProjectSummary, Version } from '@onyx/shared';
import { ProjectService, clearCachedPlan } from '@/services/projects/projectService';

export interface ProjectsState {
  // Current project
  currentProject: Project | null;
  isLoadingProject: boolean;
  projectLoadError: string | null;
  hasInitialized: boolean;

  // Projects list
  userProjects: ProjectSummary[];
  isLoadingProjects: boolean;
  projectsError: string | null;

  // Delete UX
  deletingProjectId: string | null;
  projectToDelete: ProjectSummary | null;

  // Generic flags (kept for API parity with other slices)
  isLoading: boolean;
  error: string | null;

  // Actions — current project
  createProject: (prompt: string) => Promise<{ project: Project; firstMessage: Message }>;
  initializeProject: (projectId: string) => Promise<Project>;
  createVersion: (
    multiPageFiles: MultiPageFiles,
    siteMap: SiteMap,
    options?: { label?: string | null; messageId?: string | null }
  ) => Promise<Version>;
  updateProjectFile: (fileName: string, content: string) => Promise<void>;
  clearProject: () => void;
  setCurrentProject: (project: Project | null) => void;
  resetProjectState: () => void;

  // Actions — projects list
  loadProjects: () => Promise<void>;
  refreshProjects: () => Promise<void>;

  // Actions — delete UX
  setProjectToDelete: (project: ProjectSummary | null) => void;
  confirmDeleteProject: (onProjectDeleted?: (projectId: string) => void) => Promise<void>;
  cancelDeleteProject: () => void;
  deleteProject: (projectId: string) => Promise<void>;
}

const initialState = {
  currentProject: null,
  isLoadingProject: false,
  projectLoadError: null,
  hasInitialized: false,
  userProjects: [] as ProjectSummary[],
  isLoadingProjects: false,
  projectsError: null,
  deletingProjectId: null,
  projectToDelete: null,
  isLoading: false,
  error: null,
};

interface CrossSliceDeps {
  loadMessages: (messages: Message[]) => void;
  restoreSiteStateFromFiles: (files: MultiPageFiles, siteMap?: SiteMap) => void;
  restoreSiteStateFromPlan: (siteMap: SiteMap) => void;
}

export const createProjectsSlice: StateCreator<ProjectsState> = (set, get) => ({
  ...initialState,

  createProject: async (prompt) => {
    set({ isLoading: true, error: null });
    try {
      const result = await ProjectService.createProject(prompt);
      set({ currentProject: result.project, isLoading: false });
      return result;
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to create project';
      set({ error: message, isLoading: false });
      throw err;
    }
  },

  initializeProject: async (projectId) => {
    set({ isLoadingProject: true, projectLoadError: null, hasInitialized: false });

    try {
      const project = await ProjectService.getProject(projectId);
      if (!project) throw new Error('Project not found');

      const cross = get() as unknown as CrossSliceDeps;

      // Load chat thread.
      const messages = await ProjectService.listMessages(projectId);
      cross.loadMessages(messages);

      // If a head version exists, restore site state from it.
      if (project.head_version_id) {
        const version = await ProjectService.getCurrentVersion(projectId);
        const files = version ? await ProjectService.getCurrentFiles(projectId) : null;
        if (version && files) {
          cross.restoreSiteStateFromFiles(files, version.plan);
        } else if (version) {
          cross.restoreSiteStateFromPlan(version.plan);
        }
      }

      set({
        currentProject: project,
        isLoadingProject: false,
        hasInitialized: true,
        projectLoadError: null,
      });
      return project;
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to load project';
      set({
        projectLoadError: message,
        isLoadingProject: false,
        hasInitialized: false,
      });
      throw err;
    }
  },

  createVersion: async (multiPageFiles, siteMap, options) => {
    const { currentProject } = get();
    if (!currentProject) throw new Error('No current project');

    set({ isLoading: true, error: null });
    try {
      const version = await ProjectService.createVersion(
        currentProject.id,
        multiPageFiles,
        siteMap,
        {
          parentVersionId: currentProject.head_version_id ?? null,
          label: options?.label ?? null,
          messageId: options?.messageId ?? null,
        }
      );
      // Refresh the project record so head_version_id reflects the swap.
      const updated = await ProjectService.getProject(currentProject.id);
      set({
        currentProject: updated ?? { ...currentProject, head_version_id: version.id },
        isLoading: false,
      });
      return version;
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to create version';
      set({ error: message, isLoading: false });
      throw err;
    }
  },

  updateProjectFile: async (fileName, content) => {
    const { currentProject } = get();
    if (!currentProject) throw new Error('No current project');
    try {
      await ProjectService.updateProjectFile(currentProject.id, fileName, content);
      set((state) => ({
        currentProject: state.currentProject
          ? { ...state.currentProject, updated_at: new Date().toISOString() }
          : null,
      }));
    } catch (err) {
      const message = err instanceof Error ? err.message : `Failed to update ${fileName}`;
      set({ error: message });
      throw err;
    }
  },

  clearProject: () => {
    const { currentProject } = get();
    if (currentProject) clearCachedPlan(currentProject.id);
    set({ currentProject: null, error: null });
  },

  setCurrentProject: (project) => {
    set({ currentProject: project });
  },

  resetProjectState: () => {
    set({
      currentProject: null,
      isLoadingProject: false,
      projectLoadError: null,
      hasInitialized: false,
      error: null,
    });
  },

  // Projects list ------------------------------------------------------------

  loadProjects: async () => {
    set({ isLoadingProjects: true, projectsError: null });
    try {
      const userProjects = await ProjectService.listProjects();
      set({ userProjects, isLoadingProjects: false });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to load projects';
      console.error('Error loading projects:', err);
      set({ isLoadingProjects: false, projectsError: message });
    }
  },

  refreshProjects: async () => {
    await get().loadProjects();
  },

  // Delete -------------------------------------------------------------------

  setProjectToDelete: (project) => {
    set({ projectToDelete: project });
  },

  confirmDeleteProject: async (onProjectDeleted) => {
    const { projectToDelete } = get();
    if (!projectToDelete) return;

    set({ deletingProjectId: projectToDelete.id });
    try {
      await ProjectService.deleteProject(projectToDelete.id);
      set((state) => ({
        userProjects: state.userProjects.filter((p) => p.id !== projectToDelete.id),
        projectToDelete: null,
        deletingProjectId: null,
        currentProject:
          state.currentProject?.id === projectToDelete.id ? null : state.currentProject,
      }));
      if (onProjectDeleted) onProjectDeleted(projectToDelete.id);
    } catch (err) {
      console.error('Error deleting project:', err);
      set({ deletingProjectId: null });
      throw err;
    }
  },

  cancelDeleteProject: () => {
    set({ projectToDelete: null, deletingProjectId: null });
  },

  deleteProject: async (projectId) => {
    try {
      await ProjectService.deleteProject(projectId);
      set((state) => ({
        userProjects: state.userProjects.filter((p) => p.id !== projectId),
        currentProject: state.currentProject?.id === projectId ? null : state.currentProject,
      }));
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to delete project';
      set({ error: message });
      throw err;
    }
  },
});
