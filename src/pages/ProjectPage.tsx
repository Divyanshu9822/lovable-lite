import React, { memo } from 'react';
import { useAppStore } from '../store';
import { useProjectPageLogic } from '../hooks/useProjectPageLogic';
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
  const {
    shouldShowLoader,
    isLoadingProject,
    projectLoadError,
    isCodeEditorCollapsed,
    hasMessages,
    hasGeneratedSite,
    sendMessage,
    handleRegenerateSection,
    handleDeployToNetlify,
    handleToggleCodeEditor,
  } = useProjectPageLogic(onAuthRequired);

  const {
    // Chat
    messages,
    isLoading,
    currentLoadingMessageId,

    // Site
    siteProgress,

    // UI state
    showDeployResult,
    deployResult,
    isDeploying,
    showDeployModal,

    // Edit state
    isEditing,
    editProgress,
  } = useAppStore();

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
