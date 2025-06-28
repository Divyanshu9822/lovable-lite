import { useEffect, useRef } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useAppStore } from '../store';
import { useChatFlow } from './useChatFlow';

/**
 * Hook to handle project initialization logic
 * Manages loading, error handling, and initial setup of projects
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

  // Refs to prevent duplicate initialization calls
  const loadingProjectRef = useRef<string | null>(null);
  const initializationRef = useRef<boolean>(false);
  const projectProcessedRef = useRef<string | null>(null);

  // Load project when projectId changes
  useEffect(() => {
    if (
      projectId && 
      isAuthenticated && 
      !hasInitialized && 
      loadingProjectRef.current !== projectId && 
      !initializationRef.current
    ) {
      // Mark initialization as started to prevent duplicate calls
      initializationRef.current = true;
      loadingProjectRef.current = projectId;

      const {
        resetGenerationState,
        clearChat
      } = useAppStore.getState();

      // Only clear chat if we don't have any messages yet (to preserve messages from home page)
      const currentMessages = useAppStore.getState().messages;
      if (currentMessages.length === 0) {
        clearChat();
      }
      
      // Always reset generation state for new project loading
      resetGenerationState();

      initializeProject(projectId)
        .catch((error) => {
          console.error('Failed to load project:', error);
          loadingProjectRef.current = null;
          initializationRef.current = false;
          // Redirect to home if project not found
          setTimeout(() => {
            navigate('/');
          }, 3000);
        });
    }
  }, [projectId, isAuthenticated, hasInitialized, navigate, initializeProject]);

  // Reset initialization flag when projectId changes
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
