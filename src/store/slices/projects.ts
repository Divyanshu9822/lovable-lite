/**
 * Unified project management
 * Handles both individual project state and projects list management
 */

import { StateCreator } from 'zustand';
import { Project, ProjectSummary, SiteMap, MultiPageFiles } from '../../types';
import { ProjectService } from '../../services/supabase/projectService';

export interface ProjectsState {
  // Current project state
  currentProject: Project | null;
  isLoadingProject: boolean;
  projectLoadError: string | null;
  hasInitialized: boolean;

  // Projects list state
  userProjects: ProjectSummary[];
  isLoadingProjects: boolean;
  projectsError: string | null;

  // Delete state
  deletingProjectId: string | null;
  projectToDelete: ProjectSummary | null;

  // General loading and error states
  isLoading: boolean;
  error: string | null;

  // Current project actions
  createProject: (prompt: string) => Promise<Project>;
  createProjectWithStorage: (
    prompt: string,
    multiPageFiles: MultiPageFiles,
    siteMap: SiteMap
  ) => Promise<Project>;
  loadProject: (projectId: string) => Promise<Project>;
  loadProjectWithFiles: (
    projectId: string
  ) => Promise<{ project: Project; files: MultiPageFiles | null }>;
  // Note: updateProject is replaced by updateProjectFiles for the new architecture
  updateProjectFiles: (multiPageFiles: MultiPageFiles, siteMap?: SiteMap) => Promise<Project>;
  updateProjectFile: (fileName: string, content: string) => Promise<void>;
  clearProject: () => void;
  setCurrentProject: (project: Project | null) => void;
  initializeProject: (projectId: string) => Promise<Project>;
  resetProjectState: () => void;

  // Projects list actions
  loadProjects: () => Promise<void>;
  refreshProjects: () => Promise<void>;

  // Delete actions
  setProjectToDelete: (project: ProjectSummary | null) => void;
  confirmDeleteProject: (onProjectDeleted?: (projectId: string) => void) => Promise<void>;
  cancelDeleteProject: () => void;
  deleteProject: (projectId: string) => Promise<void>;

  // Storage integration
  saveProjectToStorage: () => Promise<void>;
  loadProjectFromStorage: (projectId: string) => Promise<void>;
}

const initialState = {
  currentProject: null,
  isLoadingProject: false,
  projectLoadError: null,
  hasInitialized: false,
  userProjects: [],
  isLoadingProjects: false,
  projectsError: null,
  deletingProjectId: null,
  projectToDelete: null,
  isLoading: false,
  error: null,
};

export const createProjectsSlice: StateCreator<ProjectsState> = (set, get) => ({
  ...initialState,

  // Current project actions
  createProject: async (prompt: string) => {
    set({ isLoading: true, error: null });

    try {
      const project = await ProjectService.createProject(prompt);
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

      // Refresh projects list to include the new project
      await get().loadProjects();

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

  // Note: updateProject method removed - use updateProjectFiles instead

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

  // Projects list actions
  loadProjects: async () => {
    set({ isLoadingProjects: true, projectsError: null });

    try {
      const userProjects = await ProjectService.getUserProjects();
      set({
        userProjects,
        isLoadingProjects: false,
      });
    } catch (error) {
      console.error('Error loading projects:', error);
      set({
        isLoadingProjects: false,
        projectsError: error instanceof Error ? error.message : 'Failed to load projects',
      });
    }
  },

  refreshProjects: async () => {
    await get().loadProjects();
  },

  // Delete actions
  setProjectToDelete: (project: ProjectSummary | null) => {
    set({ projectToDelete: project });
  },

  confirmDeleteProject: async (onProjectDeleted?: (projectId: string) => void) => {
    const { projectToDelete } = get();
    if (!projectToDelete) return;

    set({ deletingProjectId: projectToDelete.id });

    try {
      // Delete project using ProjectService directly
      await ProjectService.deleteProject(projectToDelete.id);

      // Remove the project from the local state
      set((state) => ({
        userProjects: state.userProjects.filter((p) => p.id !== projectToDelete.id),
        projectToDelete: null,
        deletingProjectId: null,
        // Clear current project if it's the one being deleted
        currentProject:
          state.currentProject?.id === projectToDelete.id ? null : state.currentProject,
      }));

      // Notify parent component if callback provided
      if (onProjectDeleted) {
        onProjectDeleted(projectToDelete.id);
      }
    } catch (error) {
      console.error('Error deleting project:', error);
      set({ deletingProjectId: null });
      throw error;
    }
  },

  cancelDeleteProject: () => {
    set({
      projectToDelete: null,
      deletingProjectId: null,
    });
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

  // Storage integration
  saveProjectToStorage: async () => {
    const state = get();
    const { currentProject } = state;

    // Access the full store state to get site files and map
    const fullState = state as typeof state & {
      siteFiles?: MultiPageFiles;
      siteMap?: SiteMap;
    };

    if (currentProject?.storage_folder && fullState.siteFiles && fullState.siteMap) {
      try {
        // Update existing project files in storage
        await get().updateProjectFiles(fullState.siteFiles, fullState.siteMap);
        console.log('Project files updated in storage');
      } catch (error) {
        console.error('Error saving project to storage:', error);
        // Don't throw - this is a background operation
      }
    } else {
      console.warn('Cannot save to storage: project must have storage_folder and site files');
    }
  },

  loadProjectFromStorage: async (projectId: string) => {
    try {
      const { project, files } = await get().loadProjectWithFiles(projectId);

      // Access the full store state to call restoration methods
      const fullState = get() as unknown as {
        restoreSiteStateFromFiles: (files: MultiPageFiles, siteMap?: SiteMap) => void;
        restoreSiteStateFromPlan: (siteMap: SiteMap) => void;
      };

      if (project.plan && files) {
        // Restore state from storage
        fullState.restoreSiteStateFromFiles(files, project.plan);
      } else if (project.plan) {
        // Restore from plan only
        fullState.restoreSiteStateFromPlan(project.plan);
      }
    } catch (error) {
      console.error('Error loading project from storage:', error);
      throw error;
    }
  },
});
