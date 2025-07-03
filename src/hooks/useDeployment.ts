import { useCallback } from 'react';
import { useAppStore } from '../store';
import { deployToNetlify } from '../services/deployment/netlify';
import { createSiteZipStructure } from '../services/core/siteCompositionService';

/**
 * Hook to handle deployment operations for multi-page sites.
 * Manages Netlify deployment for complete sites.
 * @returns Object containing deployment functions
 */
export function useDeployment() {
  const {
    siteFiles,
    siteMap,
    setDeployment,
    showDeployModal,
  } = useAppStore();

  /**
   * Handles deployment of the current site to Netlify.
   * Supports complete multi-page site deployment.
   */
  const handleDeployToNetlify = useCallback(async () => {
    if (!siteFiles || !siteMap) {
      const errorResult = {
        success: false,
        error: 'No site available for deployment. Please generate your site first.'
      };
      setDeployment(false, errorResult);
      showDeployModal(true);
      return;
    }

    setDeployment(true, null);

    try {
      // Create ZIP structure for the entire site
      const zipFiles = createSiteZipStructure(siteFiles);
      
      // Convert to the format expected by deployToNetlify
      const deployFiles = Object.entries(zipFiles).map(([name, content]) => ({
        name,
        content,
        language: name.endsWith('.html') ? 'html' : name.endsWith('.css') ? 'css' : 'javascript'
      }));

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
  }, [siteFiles, siteMap, setDeployment, showDeployModal]);

  return {
    handleDeployToNetlify,
  };
}
