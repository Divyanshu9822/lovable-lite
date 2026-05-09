import { useEffect, useCallback } from 'react';
import { useAppStore } from '@/store';
import { useChatFlow } from '@/hooks/useChatFlow';
import { useProjectInitializer } from '@/hooks/useProjectInitializer';
import { useWorkspaceSync } from '@/hooks/useWorkspaceSync';
import { useSectionUpdateHandler } from '@/hooks/useSectionUpdateHandler';
import { useDeployment } from '@/hooks/useDeployment';

export const useProjectPageLogic = () => {
  const { projectProcessedRef, startGenerationWithPrompt } = useProjectInitializer();
  const { hasGeneratedSite, hasMessages } = useWorkspaceSync();
  const { handleRegenerateSection } = useSectionUpdateHandler();
  const { handleDeployToNetlify } = useDeployment();

  const {
    currentProject,
    isLoadingProject,
    projectLoadError,
    hasInitialized,
    isCodeEditorCollapsed,
    toggleCodeEditor,
  } = useAppStore();

  const { sendMessage } = useChatFlow();

  // Once the project is loaded, decide what to do:
  //  - head_version_id is null AND messages contains exactly the first user prompt → kick off the initial generation
  //  - head_version_id is set → state is already restored by initializeProject; nothing to do
  useEffect(() => {
    if (!currentProject || !hasInitialized) return;
    if (projectProcessedRef.current === currentProject.id) return;
    projectProcessedRef.current = currentProject.id;

    if (currentProject.head_version_id) {
      // Already generated; initializeProject restored site state.
      return;
    }

    // No head version yet — first generation. Use the first persisted user
    // message as the prompt (server created it during POST /api/projects).
    const { messages } = useAppStore.getState();
    const firstUserMessage = messages.find((m) => m.role === 'user');
    if (firstUserMessage) {
      startGenerationWithPrompt(firstUserMessage.content);
    }
  }, [currentProject, hasInitialized, startGenerationWithPrompt, projectProcessedRef]);

  const handleToggleCodeEditor = useCallback(() => {
    toggleCodeEditor();
  }, [toggleCodeEditor]);

  return {
    shouldShowLoader: isLoadingProject,
    isLoadingProject,
    projectLoadError,
    isCodeEditorCollapsed,
    hasMessages,
    hasGeneratedSite,
    sendMessage,
    handleRegenerateSection,
    handleDeployToNetlify,
    handleToggleCodeEditor,
  };
};
