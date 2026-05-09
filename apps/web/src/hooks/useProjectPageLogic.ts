import { useEffect, useCallback } from 'react';
import { useAppStore } from '@/store';
import { useChatFlow } from '@/hooks/useChatFlow';
import { useProjectInitializer } from '@/hooks/useProjectInitializer';
import { useWorkspaceSync } from '@/hooks/useWorkspaceSync';
import { useDeployment } from '@/hooks/useDeployment';

export const useProjectPageLogic = () => {
  const { projectProcessedRef, startGenerationWithPrompt } = useProjectInitializer();
  const { hasGeneratedSite, hasMessages } = useWorkspaceSync();
  const { handleDeployToNetlify } = useDeployment();

  const {
    currentProject,
    isLoadingProject,
    projectLoadError,
    hasInitialized,
    isCodeEditorCollapsed,
    toggleCodeEditor,
    messages,
  } = useAppStore();

  const { sendMessage } = useChatFlow();

  // Once the project is loaded, decide what to do:
  //  - head_version_id is null  → first generation; use the first persisted user message as the prompt
  //  - head_version_id is set   → site state was restored by initializeProject; nothing to kick off
  useEffect(() => {
    if (!currentProject || !hasInitialized) return;
    if (projectProcessedRef.current === currentProject.id) return;
    projectProcessedRef.current = currentProject.id;

    if (currentProject.head_version_id) return;

    const firstUserMessage = messages.find((m) => m.role === 'user');
    if (firstUserMessage) {
      startGenerationWithPrompt(firstUserMessage.content);
    }
  }, [currentProject, hasInitialized, messages, startGenerationWithPrompt, projectProcessedRef]);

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
    handleDeployToNetlify,
    handleToggleCodeEditor,
  };
};
