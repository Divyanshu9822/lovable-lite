import { useCallback } from 'react';
import { useAppStore } from '../store';
import { deployToNetlify } from '../services/netlifyApi';
import { createMultiPageZipStructure } from '../utils/multiPageUtils';

/**
 * Hook to handle deployment operations.
 * Manages Netlify deployment for both single-page and multi-page projects.
 * @returns Object containing deployment functions
 */
export function useDeployment() {
  const {
    composedFiles,
    multiPageFiles,
    siteMap,
    isMultiPageProject,
    setDeployment,
    showDeployModal,
  } = useAppStore();

  /**
   * Handles deployment of the current project to Netlify.
   * Supports both single-page and multi-page projects.
   */
  const handleDeployToNetlify = useCallback(async () => {
    const isMultiPage = isMultiPageProject();
    
    if (isMultiPage && multiPageFiles) {
      // Handle multi-page deployment
      setDeployment(true, null);

      try {
        // For multi-page, we'll deploy the home page as index.html
        // In a full implementation, you'd want to deploy all pages
        const homePage = Object.values(multiPageFiles.pages)[0];
        
        if (!homePage) {
          const errorResult = {
            success: false,
            error: 'No pages available for deployment. Please generate your site first.'
          };
          setDeployment(false, errorResult);
          showDeployModal(true);
          return;
        }

        const deployFiles = [
          {
            name: 'index.html',
            content: `<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>${siteMap?.siteName || 'Generated Website'}</title>
    <link rel="stylesheet" href="style.css">
</head>
<body>
    ${homePage.html}
    <script src="script.js"></script>
</body>
</html>`,
            language: 'html'
          },
          {
            name: 'style.css',
            content: multiPageFiles.globalStyles,
            language: 'css'
          },
          {
            name: 'script.js',
            content: multiPageFiles.globalScripts,
            language: 'javascript'
          }
        ];

        const result = await deployToNetlify(deployFiles);
        setDeployment(false, result);
        showDeployModal(true);
      } catch (error) {
        const errorResult = {
          success: false,
          error: error instanceof Error ? error.message : 'An unexpected error occurred'
        };
        setDeployment(false, errorResult);
        showDeployModal(true);
      }
    } else if (composedFiles) {
      // Handle single-page deployment (existing logic)
      setDeployment(true, null);

      try {
        const deployFiles = [
          {
            name: 'index.html',
            content: composedFiles.html,
            language: 'html'
          },
          {
            name: 'style.css',
            content: composedFiles.css,
            language: 'css'
          },
          {
            name: 'script.js',
            content: composedFiles.js,
            language: 'javascript'
          }
        ];

        const result = await deployToNetlify(deployFiles);
        setDeployment(false, result);
        showDeployModal(true);
      } catch (error) {
        const errorResult = {
          success: false,
          error: error instanceof Error ? error.message : 'An unexpected error occurred'
        };
        setDeployment(false, errorResult);
        showDeployModal(true);
      }
    } else {
      // No files available
      const errorResult = {
        success: false,
        error: 'No files available for deployment. Please generate your project first.'
      };
      setDeployment(false, errorResult);
      showDeployModal(true);
    }
  }, [composedFiles, multiPageFiles, siteMap, isMultiPageProject, setDeployment, showDeployModal]);

  return {
    handleDeployToNetlify,
  };
}