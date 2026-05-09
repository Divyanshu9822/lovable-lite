import { SiteMap, MultiPageFiles, GeneratedSitePayload } from '@/types';
import { API_BASE_URL } from '@/config/constants';

export class StaticSiteService {
  /** Build the payload the preview server expects. Files are passed through as-is. */
  static generateSitePayload(siteMap: SiteMap, siteFiles: MultiPageFiles): GeneratedSitePayload {
    const files: { [filename: string]: string } = {};

    files['style.css'] = siteFiles.globalStyles || '';
    files['script.js'] = siteFiles.globalScripts || '';

    siteMap.pages.forEach((page) => {
      const filename = page.url === '/' ? 'index.html' : `${page.url.replace('/', '')}.html`;
      const pageFiles = siteFiles.pages[page.id];
      files[filename] = pageFiles?.html || '';
    });

    return { files };
  }

  /** POST the payload to the preview server so subsequent iframe loads see new content. */
  static async sendToPreviewServer(
    payload: GeneratedSitePayload
  ): Promise<{ success: boolean; previewUrl?: string; error?: string }> {
    try {
      const response = await fetch(`${API_BASE_URL}/generate-site`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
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
