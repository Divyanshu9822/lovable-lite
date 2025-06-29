import React, { useEffect, memo } from 'react';
import { useAppStore } from '../store';
import { useChatFlow } from '../hooks/useChatFlow';
import { useProjectInitializer } from '../hooks/useProjectInitializer';
import { useWorkspaceSync } from '../hooks/useWorkspaceSync';
import { useSectionUpdateHandler } from '../hooks/useSectionUpdateHandler';
import { useDeployment } from '../hooks/useDeployment';
import { useAuthNavigation } from '../hooks/useAuthNavigation';
import { ProjectLoader } from '../components/common';
import { ChatPanel } from '../components/chat';
import { WorkspacePanel } from '../components/workspace';
import { DeploymentModal } from '../components/modals';
import bg from '../assets/bg.png';

interface ProjectPageProps {
  onAuthRequired: () => void;
  header?: React.ReactNode;
}

export const ProjectPage = memo(function ProjectPage({ onAuthRequired, header }: ProjectPageProps) {
  // Custom hooks for business logic
  const { shouldShowLoader } = useAuthNavigation();
  const { projectProcessedRef, startGenerationWithPrompt } = useProjectInitializer();
  const { hasGeneratedSite, hasMessages } = useWorkspaceSync();
  const { handleRegenerateSection } = useSectionUpdateHandler();
  const { handleDeployToNetlify } = useDeployment();

  const {
    // Chat
    messages,
    isLoading,
    currentLoadingMessageId,

    // Site
    siteProgress,

    // Project state
    currentProject,
    isLoadingProject,
    projectLoadError,
    hasInitialized,

    // UI state
    isCodeEditorCollapsed,
    showDeployResult,
    deployResult,
    isDeploying,
    toggleCodeEditor,
    showDeployModal,

    // Edit state
    isEditing,
    editProgress,

    // Helper functions
    hasGeneratedSite: hasGeneratedSiteFromStore
  } = useAppStore();

  const { sendMessage } = useChatFlow();

  // Handle project initialization after it's loaded
  useEffect(() => {
    if (currentProject && hasInitialized && projectProcessedRef.current !== currentProject.id) {
      projectProcessedRef.current = currentProject.id;
      
      const {
        restoreSiteStateFromPlan,
        loadProjectIntoChat,
      } = useAppStore.getState();

      // Check if this is a site project (has SiteMap in plan)
      const isSiteProject = currentProject.plan && 'siteName' in currentProject.plan;

      if (isSiteProject) {
        // Restore site state from plan
        restoreSiteStateFromPlan(currentProject.plan as any);
        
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
          content: '✅ Site loaded successfully! You can continue editing or make changes to your website.',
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
  }, [currentProject, hasInitialized, startGenerationWithPrompt]);

  const handleToggleCodeEditor = () => {
    toggleCodeEditor();
  };

  // Show project loader if loading or error
  if (shouldShowLoader || isLoadingProject || projectLoadError) {
    return (
      <ProjectLoader
        isLoadingProject={isLoadingProject}
        projectLoadError={projectLoadError}
        authLoading={shouldShowLoader}
      />
    );
  }

  return (
    <div
      className="h-screen flex flex-col overflow-hidden"
      style={{
        backgroundImage: hasMessages ? undefined : `url(${bg})`,
        backgroundSize: 'cover',
        backgroundPosition: 'bottom center',
      }}
    >
      {/* Header as part of the flex layout */}
      {header}

      <main className="flex-1 min-h-0 overflow-hidden">
        <div className="relative w-full h-full">
          <ChatPanel
            messages={messages}
            isLoading={isLoading}
            currentLoadingMessageId={currentLoadingMessageId}
            siteProgress={siteProgress}
            editProgress={editProgress}
            isEditing={isEditing}
            isCodeEditorCollapsed={isCodeEditorCollapsed}
            hasMessages={hasMessages}
            onSendMessage={sendMessage}
            onAuthRequired={onAuthRequired}
            onRegenerateSection={handleRegenerateSection}
          />

          <WorkspacePanel
            isCodeEditorCollapsed={isCodeEditorCollapsed}
            isDeploying={isDeploying}
            hasGeneratedSite={!!hasGeneratedSite}
            onToggleCodeEditor={handleToggleCodeEditor}
            onDeploy={handleDeployToNetlify}
          />
        </div>
      </main>

      <DeploymentModal
        show={showDeployResult}
        result={deployResult}
        onClose={() => showDeployModal(false)}
      />
    </div>
  );
});