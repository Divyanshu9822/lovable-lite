import { useEffect, useCallback } from 'react';
import { useAppStore } from '@/store';
import { useChatFlow } from '@/hooks/useChatFlow';
import { useProjectInitializer } from '@/hooks/useProjectInitializer';
import { useWorkspaceSync } from '@/hooks/useWorkspaceSync';
import { useSectionUpdateHandler } from '@/hooks/useSectionUpdateHandler';
import { useDeployment } from '@/hooks/useDeployment';
import { useAuthNavigation } from '@/hooks/useAuthNavigation';

export const useProjectPageLogic = (onAuthRequired: () => void) => {
  // Custom hooks for business logic
  const { shouldShowLoader } = useAuthNavigation();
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

        // Load into chat with site context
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

        const { addMessage } = useAppStore.getState();
        addMessage(userMessage);
        addMessage(assistantMessage);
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
    shouldShowLoader,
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
    onAuthRequired,
  };
};
