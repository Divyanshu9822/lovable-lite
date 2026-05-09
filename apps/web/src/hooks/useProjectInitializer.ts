import { useEffect, useRef } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useAppStore } from '@/store';
import { useChatFlow } from '@/hooks/useChatFlow';

/**
 * Loads the current project (metadata + messages + current site state) when
 * the URL :projectId changes. Resets all per-project slices on switch so
 * stale state from a previous project never leaks across.
 */
export function useProjectInitializer() {
  const { projectId } = useParams<{ projectId: string }>();
  const navigate = useNavigate();

  const {
    hasInitialized,
    initializeProject,
    resetProjectState,
    resetProgress,
    clearFiles,
    resetSiteState,
    clearChat,
  } = useAppStore();

  const { startGenerationWithPrompt } = useChatFlow();

  const loadingProjectRef = useRef<string | null>(null);
  const initializationRef = useRef<boolean>(false);
  const projectProcessedRef = useRef<string | null>(null);

  useEffect(() => {
    if (
      projectId &&
      !hasInitialized &&
      loadingProjectRef.current !== projectId &&
      !initializationRef.current
    ) {
      initializationRef.current = true;
      loadingProjectRef.current = projectId;

      clearChat();
      resetProgress();
      clearFiles();
      resetSiteState();

      initializeProject(projectId).catch((error) => {
        console.error('Failed to load project:', error);
        loadingProjectRef.current = null;
        initializationRef.current = false;
        setTimeout(() => navigate('/'), 3000);
      });
    }
  }, [
    projectId,
    hasInitialized,
    navigate,
    initializeProject,
    clearChat,
    resetProgress,
    clearFiles,
    resetSiteState,
  ]);

  // Whenever the URL projectId changes, reset the per-project guards so the
  // initializer above can re-fire for the new id.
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
