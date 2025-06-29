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
  const { hasGeneratedFiles, hasMessages } = useWorkspaceSync();
  const { handleRegenerateSection } = useSectionUpdateHandler();
  const { handleDeployToNetlify } = useDeployment();

  const {
    // Chat
    messages,
    isLoading,
    currentLoadingMessageId,

    // Generation
    sections,
    composedFiles,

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

    // Helper functions
    isSiteProject
  } = useAppStore();

  const { sendMessage } = useChatFlow();

  // Handle project initialization after it's loaded
  useEffect(() => {
    if (currentProject && hasInitialized && projectProcessedRef.current !== currentProject.id) {
      projectProcessedRef.current = currentProject.id;
      
      const {
        restorePageStateFromFiles,
        loadProjectIntoChat,
      } = useAppStore.getState();

      // Check if this is a new project (no HTML content yet)
      const isNewProject = !currentProject.html && !currentProject.css && !currentProject.js;

      if (isNewProject) {
        // For new projects, start generation immediately
        startGenerationWithPrompt(currentProject.prompt);
      } else {
        // For existing projects, restore page state and load into chat
        restorePageStateFromFiles({
          html: currentProject.html,
          css: currentProject.css,
          js: currentProject.js
        }, currentProject.plan && 'sections' in currentProject.plan ? currentProject.plan : undefined);

        loadProjectIntoChat(currentProject.prompt, {
          html: currentProject.html,
          css: currentProject.css,
          js: currentProject.js
        }, currentProject.plan && 'sections' in currentProject.plan ? currentProject.plan : undefined);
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
            isCodeEditorCollapsed={isCodeEditorCollapsed}
            hasMessages={hasMessages}
            onSendMessage={sendMessage}
            onAuthRequired={onAuthRequired}
            onRegenerateSection={handleRegenerateSection}
          />

          <WorkspacePanel
            composedFiles={composedFiles}
            sections={sections}
            isCodeEditorCollapsed={isCodeEditorCollapsed}
            isDeploying={isDeploying}
            hasGeneratedFiles={!!hasGeneratedFiles}
            isSiteProject={isSiteProject()}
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
