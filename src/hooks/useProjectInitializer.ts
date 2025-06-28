import { useEffect, useRef } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useAppStore } from '../store';
import { useChatFlow } from './useChatFlow';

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
    setComposedFiles,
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

      const {
        resetGenerationState,
        clearChat
      } = useAppStore.getState();

      const currentMessages = useAppStore.getState().messages;
      if (currentMessages.length === 0) {
        clearChat();
      }
      
      resetGenerationState();

      initializeProject(projectId)
        .catch((error) => {
          console.error('Failed to load project:', error);
          loadingProjectRef.current = null;
          initializationRef.current = false;
          setTimeout(() => {
            navigate('/');
          }, 3000);
        });
    }
  }, [projectId, isAuthenticated, hasInitialized, navigate, initializeProject]);

  useEffect(() => {
    resetProjectState();
    setComposedFiles(null);
    loadingProjectRef.current = null;
    initializationRef.current = false;
    projectProcessedRef.current = null;
  }, [projectId, resetProjectState, setComposedFiles]);

  return {
    projectProcessedRef,
    startGenerationWithPrompt,
  };
}
