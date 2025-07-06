import { useEffect, useRef } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useAppStore } from '@/store';
import { useChatFlow } from '@/hooks/useChatFlow';

/**
 * Hook to handle project initialization logic.
 * Manages loading, error handling, and initial setup of projects.
 * @returns Object containing project initialization utilities
 */
export function useProjectInitializer() {
  const { projectId } = useParams<{ projectId: string }>();
  const navigate = useNavigate();

  const {
    isAuthenticated,
    hasInitialized,
    initializeProject,
    resetProjectState,
    loadProjectFromStorage,
  } = useAppStore();

  const { startGenerationWithPrompt } = useChatFlow();

  const loadingProjectRef = useRef<string | null>(null);
  const initializationRef = useRef<boolean>(false);
  const projectProcessedRef = useRef<string | null>(null);

  useEffect(() => {
    if (
      projectId &&
      isAuthenticated &&
      !hasInitialized &&
      loadingProjectRef.current !== projectId &&
      !initializationRef.current
    ) {
      initializationRef.current = true;
      loadingProjectRef.current = projectId;

      const { resetProgress, clearFiles, resetSiteState, clearChat } = useAppStore.getState();

      const currentMessages = useAppStore.getState().messages;
      if (currentMessages.length === 0) {
        clearChat();
      }

      resetProgress();
      clearFiles();
      resetSiteState();

      initializeProject(projectId)
        .then(async () => {
          // Try to load project files from storage
          try {
            await loadProjectFromStorage(projectId);
            console.log('Project loaded from storage successfully');
          } catch (storageError) {
            console.warn('Could not load project from storage:', storageError);
            // Continue with project initialization even if storage loading fails
          }
        })
        .catch((error) => {
          console.error('Failed to load project:', error);
          loadingProjectRef.current = null;
          initializationRef.current = false;
          setTimeout(() => {
            navigate('/');
          }, 3000);
        });
    }
  }, [
    projectId,
    isAuthenticated,
    hasInitialized,
    navigate,
    initializeProject,
    loadProjectFromStorage,
  ]);

  useEffect(() => {
    resetProjectState();
    loadingProjectRef.current = null;
    initializationRef.current = false;
    projectProcessedRef.current = null;
  }, [projectId, resetProjectState]);

  return {
    projectProcessedRef,
    startGenerationWithPrompt,
  };
}
