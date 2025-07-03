import { supabase } from '../../lib/supabase';
import {
  Project,
  ProjectSummary,
  GeneratedFiles,
  PagePlan,
  SiteMap,
  MultiPageFiles,
  ProjectFiles,
} from '../../types';
import { StorageService } from './storageService';
import { convertToStorageFormat, convertFromStorageFormat } from '../core/siteCompositionService';

export class ProjectService {
  /**
   * Creates a new project with storage integration
   */
  static async createProject(
    prompt: string,
    files?: GeneratedFiles,
    plan?: PagePlan
  ): Promise<Project> {
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      throw new Error('User must be authenticated to create a project');
    }

    // For backward compatibility, handle both old GeneratedFiles and new SiteMap
    let projectData: Partial<Project> = {
      user_id: user.id,
      prompt,
      plan: (plan as SiteMap) || null,
    };

    // If we have files but no plan, this is a legacy single-page project
    if (files && !plan) {
      // Store legacy files directly in database for now
      // TODO: Migrate these to storage in a future update
      projectData = {
        ...projectData,
        // Note: html, css, js fields have been removed from schema
        // Legacy projects will need special handling
      };
    }

    const { data, error } = await supabase.from('projects').insert(projectData).select().single();

    if (error) {
      console.error('Error creating project:', error);
      throw new Error('Failed to save project');
    }

    return data;
  }

  /**
   * Creates a new project with files stored in Supabase Storage
   */
  static async createProjectWithStorage(
    prompt: string,
    multiPageFiles: MultiPageFiles,
    siteMap: SiteMap
  ): Promise<Project> {
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      throw new Error('User must be authenticated to create a project');
    }

    // Create project record first
    const { data: project, error: dbError } = await supabase
      .from('projects')
      .insert({
        user_id: user.id,
        prompt,
        plan: siteMap,
        storage_folder: StorageService.getProjectStoragePath(user.id, 'temp'), // Will be updated
      })
      .select()
      .single();

    if (dbError) {
      console.error('Error creating project:', dbError);
      throw new Error('Failed to save project');
    }

    try {
      // Convert to storage format and upload files
      const projectFiles = convertToStorageFormat(multiPageFiles, siteMap);
      const storagePath = StorageService.getProjectStoragePath(user.id, project.id);

      await StorageService.uploadProjectFiles(user.id, project.id, projectFiles);

      // Update project with correct storage path
      const { data: updatedProject, error: updateError } = await supabase
        .from('projects')
        .update({ storage_folder: storagePath })
        .eq('id', project.id)
        .select()
        .single();

      if (updateError) {
        // Cleanup storage on database update failure
        await StorageService.deleteProjectFiles(user.id, project.id);
        throw new Error('Failed to update project storage reference');
      }

      return updatedProject;
    } catch (error) {
      // Cleanup project record on storage failure
      await supabase.from('projects').delete().eq('id', project.id);
      throw error;
    }
  }

  /**
   * Gets a project with files loaded from storage
   */
  static async getProjectWithFiles(
    projectId: string
  ): Promise<{ project: Project; files: MultiPageFiles | null }> {
    const project = await this.getProject(projectId);
    if (!project) {
      throw new Error('Project not found');
    }

    let files: MultiPageFiles | null = null;

    // Check if project uses storage
    if (project.storage_folder && project.plan) {
      try {
        const projectFiles = await StorageService.downloadProjectFiles(project.user_id, projectId);
        files = convertFromStorageFormat(projectFiles, project.plan);
      } catch (error) {
        console.error('Error loading project files from storage:', error);
        // Continue without files - they can be regenerated
      }
    }

    return { project, files };
  }

  /**
   * Updates project files in storage
   */
  static async updateProjectFiles(
    projectId: string,
    multiPageFiles: MultiPageFiles,
    siteMap?: SiteMap
  ): Promise<Project> {
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      throw new Error('User must be authenticated to update project');
    }

    const project = await this.getProject(projectId);
    if (!project) {
      throw new Error('Project not found');
    }

    if (project.user_id !== user.id) {
      throw new Error('Unauthorized to update this project');
    }

    // Update database with new plan if provided
    let updateData: Partial<Project> = {
      updated_at: new Date().toISOString(),
    };

    if (siteMap) {
      updateData.plan = siteMap;
    }

    const { data: updatedProject, error: dbError } = await supabase
      .from('projects')
      .update(updateData)
      .eq('id', projectId)
      .select()
      .single();

    if (dbError) {
      console.error('Error updating project:', dbError);
      throw new Error('Failed to update project');
    }

    // Update files in storage if project uses storage
    if (project.storage_folder && (siteMap || project.plan)) {
      try {
        const projectFiles = convertToStorageFormat(multiPageFiles, siteMap || project.plan!);
        await StorageService.uploadProjectFiles(user.id, projectId, projectFiles);
      } catch (error) {
        console.error('Error updating project files in storage:', error);
        throw new Error('Failed to update project files');
      }
    }

    return updatedProject;
  }

  /**
   * Updates a specific file in project storage
   */
  static async updateProjectFile(
    projectId: string,
    fileName: string,
    content: string
  ): Promise<void> {
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      throw new Error('User must be authenticated to update project');
    }

    const project = await this.getProject(projectId);
    if (!project) {
      throw new Error('Project not found');
    }

    if (project.user_id !== user.id) {
      throw new Error('Unauthorized to update this project');
    }

    if (!project.storage_folder) {
      throw new Error('Project does not use storage');
    }

    try {
      await StorageService.updateProjectFile(user.id, projectId, fileName, content);

      // Update project timestamp
      await supabase
        .from('projects')
        .update({ updated_at: new Date().toISOString() })
        .eq('id', projectId);
    } catch (error) {
      console.error('Error updating project file:', error);
      throw new Error(`Failed to update ${fileName}`);
    }
  }

  /**
   * Gets a project by ID (database only)
   */
  static async getProject(projectId: string): Promise<Project | null> {
    const { data, error } = await supabase
      .from('projects')
      .select('*')
      .eq('id', projectId)
      .single();

    if (error) {
      if (error.code === 'PGRST116') {
        return null;
      }
      console.error('Error fetching project:', error);
      throw new Error('Failed to load project');
    }

    return data;
  }

  /**
   * Gets all projects for the current user (summary view)
   */
  static async getUserProjects(): Promise<ProjectSummary[]> {
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return [];
    }

    const { data, error } = await supabase
      .from('projects')
      .select('id, prompt, created_at')
      .eq('user_id', user.id)
      .order('created_at', { ascending: false });

    if (error) {
      console.error('Error fetching user projects:', error);
      throw new Error('Failed to load projects');
    }

    return data || [];
  }

  /**
   * Deletes a project and its storage files
   */
  static async deleteProject(projectId: string): Promise<void> {
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      throw new Error('User must be authenticated to delete project');
    }

    const project = await this.getProject(projectId);
    if (!project) {
      return; // Project doesn't exist, nothing to delete
    }

    if (project.user_id !== user.id) {
      throw new Error('Unauthorized to delete this project');
    }

    // Delete storage files if project uses storage
    if (project.storage_folder) {
      try {
        await StorageService.deleteProjectFiles(user.id, projectId);
      } catch (error) {
        console.warn('Error deleting project files from storage:', error);
        // Continue with database deletion even if storage cleanup fails
      }
    }

    // Delete project record
    const { error } = await supabase.from('projects').delete().eq('id', projectId);

    if (error) {
      console.error('Error deleting project:', error);
      throw new Error('Failed to delete project');
    }
  }

  /**
   * Checks if a project uses the new storage system
   */
  static projectUsesStorage(project: Project): boolean {
    return !!project.storage_folder;
  }

  /**
   * Migrates a legacy project to storage (for future use)
   */
  static async migrateProjectToStorage(projectId: string): Promise<Project> {
    // TODO: Implement migration from legacy database fields to storage
    // This will be used to gradually migrate existing projects
    throw new Error('Migration not yet implemented');
  }

  /**
   * Legacy method - maintained for backward compatibility
   */
  static async updateProject(
    projectId: string,
    files: GeneratedFiles,
    plan?: PagePlan
  ): Promise<Project> {
    // This method is kept for backward compatibility
    // New code should use updateProjectFiles or updateProjectFile
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      throw new Error('User must be authenticated to update project');
    }

    const updateData: {
      updated_at: string;
      plan?: PagePlan;
    } = {
      updated_at: new Date().toISOString(),
    };

    if (plan) {
      updateData.plan = plan;
    }

    const { data, error } = await supabase
      .from('projects')
      .update(updateData)
      .eq('id', projectId)
      .select()
      .single();

    if (error) {
      console.error('Error updating project:', error);
      throw new Error('Failed to update project');
    }

    return data;
  }

  /**
   * Generates a truncated title from a prompt
   */
  static generateProjectTitle(prompt: string): string {
    const cleaned = prompt.trim().replace(/\s+/g, ' ');
    if (cleaned.length <= 50) {
      return cleaned;
    }

    const truncated = cleaned.substring(0, 47);
    const lastSpace = truncated.lastIndexOf(' ');

    if (lastSpace > 20) {
      return truncated.substring(0, lastSpace) + '...';
    }

    return truncated + '...';
  }
}
