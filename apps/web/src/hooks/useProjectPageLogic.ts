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
    // Project state
    currentProject,
    isLoadingProject,
    projectLoadError,
    hasInitialized,

    // UI state
    isCodeEditorCollapsed,
    toggleCodeEditor,
  } = useAppStore();

  const { sendMessage } = useChatFlow();

  // Handle project initialization after it's loaded
  useEffect(() => {
    if (currentProject && hasInitialized && projectProcessedRef.current !== currentProject.id) {
      projectProcessedRef.current = currentProject.id;

      const { restoreSiteStateFromPlan } = useAppStore.getState();

      // Check if this is a site project (has SiteMap in plan)
      const isSiteProject = currentProject.plan && 'siteName' in currentProject.plan;

      if (isSiteProject) {
        // Restore site state from plan
        restoreSiteStateFromPlan(currentProject.plan!);

        // Only seed chat when empty. Skipping when messages already exist prevents
        // duplicate user/assistant messages after generation, since currentProject.id
        // changes mid-flow when the temp project is replaced by the storage project,
        // re-firing this effect.
        const { addMessage, messages } = useAppStore.getState();
        if (messages.length === 0) {
          const userMessage = {
            id: `user-${Date.now()}`,
            type: 'user' as const,
            content: currentProject.prompt,
            timestamp: new Date(),
          };

          const assistantMessage = {
            id: `assistant-${Date.now()}`,
            type: 'assistant' as const,
            content:
              '✅ Site loaded successfully! You can continue editing or make changes to your website.',
            timestamp: new Date(),
            siteMap: currentProject.plan,
          };

          addMessage(userMessage);
          addMessage(assistantMessage);
        }
      } else {
        // For new projects or projects without site plans, start generation
        startGenerationWithPrompt(currentProject.prompt);
      }
    }
  }, [currentProject, hasInitialized, startGenerationWithPrompt, projectProcessedRef]);

  const handleToggleCodeEditor = useCallback(() => {
    toggleCodeEditor();
  }, [toggleCodeEditor]);

  return {
    // Loading states
    shouldShowLoader: isLoadingProject,
    isLoadingProject,
    projectLoadError,

    // UI state
    isCodeEditorCollapsed,
    hasMessages,
    hasGeneratedSite,

    // Handlers
    sendMessage,
    handleRegenerateSection,
    handleDeployToNetlify,
    handleToggleCodeEditor,
  };
};
