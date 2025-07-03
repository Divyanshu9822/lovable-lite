import { StateCreator } from 'zustand';
import {
  Project,
  ProjectSummary,
  GeneratedFiles,
  PagePlan,
  SiteMap,
  MultiPageFiles,
} from '../../types';
import { ProjectService } from '../../services/supabase/projectService';

export interface ProjectState {
  currentProject: Project | null;
  userProjects: ProjectSummary[];
  isLoading: boolean;
  error: string | null;
  isLoadingProject: boolean;
  projectLoadError: string | null;
  hasInitialized: boolean;

  // Actions
  createProject: (prompt: string, files?: GeneratedFiles, plan?: PagePlan) => Promise<Project>;
  createProjectWithStorage: (
    prompt: string,
    multiPageFiles: MultiPageFiles,
    siteMap: SiteMap
  ) => Promise<Project>;
  loadProject: (projectId: string) => Promise<Project>;
  loadProjectWithFiles: (
    projectId: string
  ) => Promise<{ project: Project; files: MultiPageFiles | null }>;
  updateProject: (files: GeneratedFiles, plan?: PagePlan) => Promise<Project>;
  updateProjectFiles: (multiPageFiles: MultiPageFiles, siteMap?: SiteMap) => Promise<Project>;
  updateProjectFile: (fileName: string, content: string) => Promise<void>;
  loadUserProjects: () => Promise<void>;
  deleteProject: (projectId: string) => Promise<void>;
  clearProject: () => void;
  setCurrentProject: (project: Project | null) => void;
  initializeProject: (projectId: string) => Promise<Project>;
  resetProjectState: () => void;
}

export const createProjectSlice: StateCreator<ProjectState> = (set, get) => ({
  currentProject: null,
  userProjects: [],
  isLoading: false,
  error: null,
  isLoadingProject: false,
  projectLoadError: null,
  hasInitialized: false,

  createProject: async (prompt: string, files?: GeneratedFiles, plan?: PagePlan) => {
    set({ isLoading: true, error: null });

    try {
      const project = await ProjectService.createProject(prompt, files, plan);
      set({ currentProject: project, isLoading: false });
      return project;
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'Failed to create project';
      set({ error: errorMessage, isLoading: false });
      throw err;
    }
  },

  createProjectWithStorage: async (
    prompt: string,
    multiPageFiles: MultiPageFiles,
    siteMap: SiteMap
  ) => {
    set({ isLoading: true, error: null });

    try {
      const project = await ProjectService.createProjectWithStorage(
        prompt,
        multiPageFiles,
        siteMap
      );
      set({ currentProject: project, isLoading: false });
      return project;
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'Failed to create project';
      set({ error: errorMessage, isLoading: false });
      throw err;
    }
  },

  loadProject: async (projectId: string) => {
    set({ isLoading: true, error: null });

    try {
      const project = await ProjectService.getProject(projectId);
      if (!project) {
        throw new Error('Project not found');
      }
      set({ currentProject: project, isLoading: false });
      return project;
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'Failed to load project';
      set({ error: errorMessage, isLoading: false });
      throw err;
    }
  },

  loadProjectWithFiles: async (projectId: string) => {
    set({ isLoading: true, error: null });

    try {
      const result = await ProjectService.getProjectWithFiles(projectId);
      set({ currentProject: result.project, isLoading: false });
      return result;
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'Failed to load project';
      set({ error: errorMessage, isLoading: false });
      throw err;
    }
  },

  updateProject: async (files: GeneratedFiles, plan?: PagePlan) => {
    const { currentProject } = get();
    if (!currentProject) {
      throw new Error('No current project to update');
    }

    set({ isLoading: true, error: null });

    try {
      const updatedProject = await ProjectService.updateProject(currentProject.id, files, plan);
      set({ currentProject: updatedProject, isLoading: false });
      return updatedProject;
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'Failed to update project';
      set({ error: errorMessage, isLoading: false });
      throw err;
    }
  },

  updateProjectFiles: async (multiPageFiles: MultiPageFiles, siteMap?: SiteMap) => {
    const { currentProject } = get();
    if (!currentProject) {
      throw new Error('No current project to update');
    }

    set({ isLoading: true, error: null });

    try {
      const updatedProject = await ProjectService.updateProjectFiles(
        currentProject.id,
        multiPageFiles,
        siteMap
      );
      set({ currentProject: updatedProject, isLoading: false });
      return updatedProject;
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'Failed to update project files';
      set({ error: errorMessage, isLoading: false });
      throw err;
    }
  },

  updateProjectFile: async (fileName: string, content: string) => {
    const { currentProject } = get();
    if (!currentProject) {
      throw new Error('No current project to update');
    }

    try {
      await ProjectService.updateProjectFile(currentProject.id, fileName, content);

      // Update project timestamp in state
      set((state) => ({
        currentProject: state.currentProject
          ? {
              ...state.currentProject,
              updated_at: new Date().toISOString(),
            }
          : null,
      }));
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : `Failed to update ${fileName}`;
      set({ error: errorMessage });
      throw err;
    }
  },

  loadUserProjects: async () => {
    set({ isLoading: true, error: null });

    try {
      const projects = await ProjectService.getUserProjects();
      set({ userProjects: projects, isLoading: false });
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'Failed to load projects';
      set({ error: errorMessage, isLoading: false });
      throw err;
    }
  },

  deleteProject: async (projectId: string) => {
    try {
      await ProjectService.deleteProject(projectId);
      set((state) => ({
        userProjects: state.userProjects.filter((p) => p.id !== projectId),
        currentProject: state.currentProject?.id === projectId ? null : state.currentProject,
      }));
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'Failed to delete project';
      set({ error: errorMessage });
      throw err;
    }
  },

  clearProject: () => {
    set({ currentProject: null, error: null });
  },

  setCurrentProject: (project: Project | null) => {
    set({ currentProject: project });
  },

  initializeProject: async (projectId: string) => {
    set({ isLoadingProject: true, projectLoadError: null, hasInitialized: false });

    try {
      const project = await ProjectService.getProject(projectId);
      if (!project) {
        throw new Error('Project not found');
      }
      set({
        currentProject: project,
        isLoadingProject: false,
        hasInitialized: true,
        projectLoadError: null,
      });
      return project;
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'Failed to load project';
      set({
        projectLoadError: errorMessage,
        isLoadingProject: false,
        hasInitialized: false,
      });
      throw err;
    }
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
});
