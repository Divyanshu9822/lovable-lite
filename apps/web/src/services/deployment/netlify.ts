import { EditorFile } from '@/types';
import { buildSiteZip } from '@/utils/buildZip';

const NETLIFY_TOKEN = import.meta.env.VITE_NETLIFY_TOKEN;

export interface NetlifyDeployResponse {
  id: string;
  deploy_id: string;
  url: string;
  deploy_url: string;
  admin_url: string;
  state: string;
  created_at: string;
}

export interface DeployResult {
  success: boolean;
  deployUrl?: string;
  claimUrl?: string;
  error?: string;
}

/**
 * Deploys files to Netlify using the Netlify API.
 * Handles both single-page and multi-page sites.
 * Creates a ZIP archive from the provided files and uploads it to Netlify for deployment.
 * @param files - Array of editor files to deploy (HTML, CSS, JS)
 * @returns Promise resolving to deployment result with success status and URLs
 */
export async function deployToNetlify(files: EditorFile[]): Promise<DeployResult> {
  if (!NETLIFY_TOKEN) {
    return {
      success: false,
      error:
        'Netlify token not found. Please add VITE_NETLIFY_TOKEN to your .env file. Get your token from https://app.netlify.com/user/applications#personal-access-tokens',
    };
  }

  try {
    // Check if we have any HTML files
    const htmlFiles = files.filter((f) => f.name.endsWith('.html'));

    if (htmlFiles.length === 0) {
      return {
        success: false,
        error: 'At least one HTML file is required for deployment',
      };
    }

    // Build site structure with all files (works for both single and multi-page)
    const siteFiles: { [fileName: string]: string } = {};

    // Add all files to the site structure
    files.forEach((file) => {
      siteFiles[file.name] = file.content;
    });

    const zipBlob = await buildSiteZip(siteFiles);

    const isDevelopment = import.meta.env.DEV;
    const apiUrl = isDevelopment
      ? '/api/netlify/api/v1/sites'
      : 'https://api.netlify.com/api/v1/sites';

    const response = await fetch(apiUrl, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${NETLIFY_TOKEN}`,
        'Content-Type': 'application/zip',
      },
      body: zipBlob,
    });

    if (!response.ok) {
      const errorText = await response.text();
      let errorMessage = `Deployment failed: ${response.status} ${response.statusText}`;

      try {
        const errorData = JSON.parse(errorText);
        if (errorData.message) {
          errorMessage = errorData.message;
        }
      } catch (parseError) {
        console.error('Failed to parse error response:', parseError);
      }

      return {
        success: false,
        error: errorMessage,
      };
    }

    const deployData: NetlifyDeployResponse = await response.json();

    return {
      success: true,
      deployUrl: deployData.url || deployData.deploy_url,
    };
  } catch (error) {
    console.error('Error deploying to Netlify:', error);
    return {
      success: false,
      error:
        error instanceof Error ? error.message : 'An unexpected error occurred during deployment',
    };
  }
}
