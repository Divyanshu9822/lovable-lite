import { StateCreator } from 'zustand';
import { ProjectSummary } from '../../types';
import { ProjectService } from '../../services/supabase/projectService';

export interface ProjectsState {
  // Projects list state
  projects: ProjectSummary[];
  isLoadingProjects: boolean;
  projectsError: string | null;
  
  // Delete state
  deletingProjectId: string | null;
  projectToDelete: ProjectSummary | null;
  
  // Actions
  loadProjects: () => Promise<void>;
  setProjectToDelete: (project: ProjectSummary | null) => void;
  confirmDeleteProject: (onProjectDeleted?: (projectId: string) => void) => Promise<void>;
  cancelDeleteProject: () => void;
  refreshProjects: () => Promise<void>;
}

export const createProjectsSlice: StateCreator<ProjectsState> = (set, get) => ({
  // Initial state
  projects: [],
  isLoadingProjects: false,
  projectsError: null,
  deletingProjectId: null,
  projectToDelete: null,

  loadProjects: async () => {
    set({ isLoadingProjects: true, projectsError: null });
    
    try {
      const userProjects = await ProjectService.getUserProjects();
      set({ 
        projects: userProjects,
        isLoadingProjects: false 
      });
    } catch (error) {
      console.error('Error loading projects:', error);
      set({ 
        isLoadingProjects: false,
        projectsError: error instanceof Error ? error.message : 'Failed to load projects'
      });
    }
  },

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
      set(state => ({
        projects: state.projects.filter(p => p.id !== projectToDelete.id),
        projectToDelete: null,
        deletingProjectId: null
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
      deletingProjectId: null 
    });
  },

  refreshProjects: async () => {
    await get().loadProjects();
  }
});
