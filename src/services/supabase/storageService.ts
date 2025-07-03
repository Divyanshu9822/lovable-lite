import { supabase } from '../../lib/supabase';
import { ProjectFiles } from '../../types';

/**
 * Service for managing project files in Supabase Storage
 */
export class StorageService {
  private static readonly BUCKET_NAME = 'projects';

  /**
   * Generates storage folder path for a project
   */
  static getProjectStoragePath(userId: string, projectId: string): string {
    return `${userId}/${projectId}`;
  }

  /**
   * Uploads all project files to storage
   */
  static async uploadProjectFiles(
    userId: string,
    projectId: string,
    files: ProjectFiles
  ): Promise<void> {
    const folderPath = this.getProjectStoragePath(userId, projectId);
    
    try {
      // Upload global CSS
      await this.uploadFile(`${folderPath}/style.css`, files.css, 'text/css');
      
      // Upload global JS
      await this.uploadFile(`${folderPath}/script.js`, files.js, 'text/javascript');
      
      // Upload all HTML pages
      const uploadPromises = Object.entries(files.pages).map(([fileName, content]) => 
        this.uploadFile(`${folderPath}/${fileName}`, content, 'text/html')
      );
      
      await Promise.all(uploadPromises);
    } catch (error) {
      console.error('Error uploading project files:', error);
      // Cleanup on failure
      await this.deleteProjectFiles(userId, projectId);
      throw new Error('Failed to upload project files');
    }
  }

  /**
   * Downloads all project files from storage
   */
  static async downloadProjectFiles(
    userId: string,
    projectId: string
  ): Promise<ProjectFiles> {
    const folderPath = this.getProjectStoragePath(userId, projectId);
    
    try {
      // Download global files
      const [cssContent, jsContent] = await Promise.all([
        this.downloadFile(`${folderPath}/style.css`),
        this.downloadFile(`${folderPath}/script.js`)
      ]);

      // List and download all HTML files
      const { data: fileList, error: listError } = await supabase.storage
        .from(this.BUCKET_NAME)
        .list(folderPath);

      if (listError) {
        throw new Error(`Failed to list project files: ${listError.message}`);
      }

      const htmlFiles = fileList?.filter(file => file.name.endsWith('.html')) || [];
      
      const pagePromises = htmlFiles.map(async (file) => {
        const content = await this.downloadFile(`${folderPath}/${file.name}`);
        return [file.name, content] as [string, string];
      });

      const pageEntries = await Promise.all(pagePromises);
      const pages = Object.fromEntries(pageEntries);

      return {
        css: cssContent,
        js: jsContent,
        pages
      };
    } catch (error) {
      console.error('Error downloading project files:', error);
      throw new Error('Failed to download project files');
    }
  }

  /**
   * Updates a specific file in storage
   */
  static async updateProjectFile(
    userId: string,
    projectId: string,
    fileName: string,
    content: string
  ): Promise<void> {
    const folderPath = this.getProjectStoragePath(userId, projectId);
    const filePath = `${folderPath}/${fileName}`;
    
    try {
      const mimeType = this.getMimeType(fileName);
      await this.uploadFile(filePath, content, mimeType);
    } catch (error) {
      console.error(`Error updating file ${fileName}:`, error);
      throw new Error(`Failed to update ${fileName}`);
    }
  }

  /**
   * Deletes all project files from storage
   */
  static async deleteProjectFiles(userId: string, projectId: string): Promise<void> {
    const folderPath = this.getProjectStoragePath(userId, projectId);
    
    try {
      // List all files in the project folder
      const { data: fileList, error: listError } = await supabase.storage
        .from(this.BUCKET_NAME)
        .list(folderPath);

      if (listError) {
        console.warn('Error listing files for deletion:', listError);
        return;
      }

      if (!fileList || fileList.length === 0) {
        return;
      }

      // Delete all files
      const filePaths = fileList.map(file => `${folderPath}/${file.name}`);
      const { error: deleteError } = await supabase.storage
        .from(this.BUCKET_NAME)
        .remove(filePaths);

      if (deleteError) {
        console.error('Error deleting project files:', deleteError);
        throw new Error('Failed to delete project files');
      }
    } catch (error) {
      console.error('Error in deleteProjectFiles:', error);
      throw error;
    }
  }

  /**
   * Checks if project files exist in storage
   */
  static async projectFilesExist(userId: string, projectId: string): Promise<boolean> {
    const folderPath = this.getProjectStoragePath(userId, projectId);
    
    try {
      const { data, error } = await supabase.storage
        .from(this.BUCKET_NAME)
        .list(folderPath);

      if (error) {
        return false;
      }

      return data && data.length > 0;
    } catch (error) {
      return false;
    }
  }

  /**
   * Private helper to upload a single file
   */
  private static async uploadFile(
    filePath: string,
    content: string,
    mimeType: string
  ): Promise<void> {
    const { error } = await supabase.storage
      .from(this.BUCKET_NAME)
      .upload(filePath, new Blob([content], { type: mimeType }), {
        upsert: true,
        contentType: mimeType
      });

    if (error) {
      throw new Error(`Failed to upload ${filePath}: ${error.message}`);
    }
  }

  /**
   * Private helper to download a single file
   */
  private static async downloadFile(filePath: string): Promise<string> {
    const { data, error } = await supabase.storage
      .from(this.BUCKET_NAME)
      .download(filePath);

    if (error) {
      throw new Error(`Failed to download ${filePath}: ${error.message}`);
    }

    return await data.text();
  }

  /**
   * Private helper to determine MIME type from filename
   */
  private static getMimeType(fileName: string): string {
    if (fileName.endsWith('.html')) return 'text/html';
    if (fileName.endsWith('.css')) return 'text/css';
    if (fileName.endsWith('.js')) return 'text/javascript';
    return 'text/plain';
  }
}
