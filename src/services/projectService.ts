import { supabase } from '../lib/supabase';
import { Project, ProjectSummary, GeneratedFiles, PagePlan } from '../types';

export class ProjectService {
  /**
   * Creates a new project in the database.
   * Stores the project with user association and optional generated files and plan.
   * @param prompt - The original user prompt for the project
   * @param files - Optional generated files (HTML, CSS, JS)
   * @param plan - Optional page plan structure
   * @returns Promise resolving to the created project
   */
  static async createProject(prompt: string, files?: GeneratedFiles, plan?: PagePlan): Promise<Project> {
    const { data: { user } } = await supabase.auth.getUser();
    
    if (!user) {
      throw new Error('User must be authenticated to create a project');
    }

    const { data, error } = await supabase
      .from('projects')
      .insert({
        user_id: user.id,
        prompt,
        html: files?.html || '',
        css: files?.css || '',
        js: files?.js || '',
        plan: plan || null
      })
      .select()
      .single();

    if (error) {
      console.error('Error creating project:', error);
      throw new Error('Failed to save project');
    }

    return data;
  }

  /**
   * Updates an existing project.
   * Updates project files and optionally the page plan with a new timestamp.
   * @param projectId - The unique identifier of the project to update
   * @param files - The updated generated files (HTML, CSS, JS)
   * @param plan - Optional updated page plan structure
   * @returns Promise resolving to the updated project
   */
  static async updateProject(projectId: string, files: GeneratedFiles, plan?: PagePlan): Promise<Project> {
    const updateData: {
      html: string;
      css: string;
      js: string;
      updated_at: string;
      plan?: PagePlan;
    } = {
      html: files.html,
      css: files.css,
      js: files.js,
      updated_at: new Date().toISOString()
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
   * Gets a project by ID.
   * Retrieves a complete project record from the database.
   * @param projectId - The unique identifier of the project to retrieve
   * @returns Promise resolving to the project or null if not found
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
   * Gets all projects for the current user (summary view).
   * Retrieves a list of project summaries ordered by creation date.
   * @returns Promise resolving to an array of project summaries
   */
  static async getUserProjects(): Promise<ProjectSummary[]> {
    const { data: { user } } = await supabase.auth.getUser();
    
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
   * Deletes a project.
   * Permanently removes a project from the database.
   * @param projectId - The unique identifier of the project to delete
   */
  static async deleteProject(projectId: string): Promise<void> {
    const { error } = await supabase
      .from('projects')
      .delete()
      .eq('id', projectId);

    if (error) {
      console.error('Error deleting project:', error);
      throw new Error('Failed to delete project');
    }
  }

  /**
   * Generates a truncated title from a prompt.
   * Creates a user-friendly title by cleaning and truncating the original prompt.
   * @param prompt - The original user prompt to convert to a title
   * @returns A cleaned and truncated title string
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
