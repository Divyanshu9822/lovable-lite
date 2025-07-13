import { SiteMap, MultiPageFiles, GeneratedSitePayload } from '@/types';

/**
 * Service for generating static site files for the preview server
 */
export class StaticSiteService {
  /**
   * Generate a static site payload from SiteMap and MultiPageFiles
   * Frontend sends complete files - just use them as-is
   */
  static generateSitePayload(siteMap: SiteMap, siteFiles: MultiPageFiles): GeneratedSitePayload {
    const files: { [filename: string]: string } = {};

    // Use the complete files from frontend as-is
    files['style.css'] = siteFiles.globalStyles || '';
    files['script.js'] = siteFiles.globalScripts || '';

    // Use the complete HTML files from frontend as-is
    siteMap.pages.forEach((page) => {
      const filename = page.url === '/' ? 'index.html' : `${page.url.replace('/', '')}.html`;
      const pageFiles = siteFiles.pages[page.id];
      files[filename] = pageFiles?.html || '';
    });

    return { files };
  }

  /**
   * Send the generated site to the preview server
   */
  static async sendToPreviewServer(
    payload: GeneratedSitePayload
  ): Promise<{ success: boolean; previewUrl?: string; error?: string }> {
    try {
      const response = await fetch('http://localhost:5001/api/generate-site', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(payload),
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || 'Failed to generate site');
      }

      const result = await response.json();
      return {
        success: true,
        previewUrl: result.previewUrl,
      };
    } catch (error) {
      console.error('Error sending site to preview server:', error);
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Unknown error occurred',
      };
    }
  }
}
