import { useCallback } from 'react';
import { useAppStore } from '../store';
import { deployToNetlify } from '../services/netlifyApi';

/**
 * Hook to handle deployment operations
 * Manages Netlify deployment and related UI state
 */
export function useDeployment() {
  const {
    composedFiles,
    setDeployment,
    showDeployModal,
  } = useAppStore();

  const handleDeployToNetlify = useCallback(async () => {
    if (!composedFiles) {
      const errorResult = {
        success: false,
        error: 'No files available for deployment. Please generate your project first.'
      };
      setDeployment(false, errorResult);
      showDeployModal(true);
      return;
    }

    setDeployment(true, null);

    try {
      // Convert GeneratedFiles to the format expected by deployToNetlify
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
  }, [composedFiles, setDeployment, showDeployModal]);

  return {
    handleDeployToNetlify,
  };
}
