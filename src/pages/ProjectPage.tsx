import React, { useEffect, useRef, useMemo } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useAppStore } from '../store';
import { useChatFlow } from '../hooks/useChatFlow';
import { deployToNetlify } from '../services/netlifyApi';
import { ProjectLoader } from '../components/ProjectLoader';
import { ChatPanel } from '../components/ChatPanel';
import { WorkspacePanel } from '../components/WorkspacePanel';
import { DeploymentModal } from '../components/DeploymentModal';
import bg from '../assets/bg.png';

interface ProjectPageProps {
  onAuthRequired: () => void;
  header?: React.ReactNode;
}

export function ProjectPage({ onAuthRequired, header }: ProjectPageProps) {
  const { projectId } = useParams<{ projectId: string }>();
  const navigate = useNavigate();

  const {
    // Auth
    isAuthenticated,
    loading: authLoading,

    // Chat
    messages,
    isLoading,
    currentLoadingMessageId,

    // Generation
    plan,
    sections,
    isPlanning,
    isGenerating,
    isEditing,
    generationProgress,
    composedFiles,
    getComposedPage,
    setComposedFiles,

    // Project state
    currentProject,
    isLoadingProject,
    projectLoadError,
    hasInitialized,
    initializeProject,
    resetProjectState,

    // UI state
    isCodeEditorCollapsed,
    showDeployResult,
    deployResult,
    isDeploying,
    toggleCodeEditor,
    setDeployment,
    showDeployModal
  } = useAppStore();

  const {
    sendMessage,
    startGenerationWithPrompt
  } = useChatFlow();

  // Compose pageState for components that still need it
  const pageState = useMemo(() => ({
    plan,
    sections,
    isPlanning,
    isGenerating,
    isEditing,
    generationProgress
  }), [plan, sections, isPlanning, isGenerating, isEditing, generationProgress]);


  const loadingProjectRef = useRef<string | null>(null);
  const initializationRef = useRef<boolean>(false); // Track if initialization has started
  const projectProcessedRef = useRef<string | null>(null); // Track if project has been processed
  const hasMessages = messages.length > 0;
  const latestMessage = messages[messages.length - 1];
  const hasGeneratedFiles = latestMessage?.type === 'assistant' && latestMessage.generatedFiles;

  // Load project when projectId changes
  useEffect(() => {
    if (projectId && isAuthenticated && !hasInitialized && loadingProjectRef.current !== projectId && !initializationRef.current) {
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
    initializationRef.current = false; // Reset initialization flag
    projectProcessedRef.current = null; // Reset project processed flag
  }, [projectId, resetProjectState]);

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
        }, currentProject.plan);

        loadProjectIntoChat(currentProject.prompt, {
          html: currentProject.html,
          css: currentProject.css,
          js: currentProject.js
        }, currentProject.plan);
      }
    }
  }, [currentProject, hasInitialized, startGenerationWithPrompt]);

  // Fetch composed page when needed or when sections are available
  useEffect(() => {
    if ((hasGeneratedFiles || (sections.length > 0 && sections.some(s => s.isGenerated))) && getComposedPage) {
      const fetchComposedPage = async () => {
        try {
          const files = await getComposedPage();
          setComposedFiles(files);
        } catch (error) {
          console.error('Error fetching composed page:', error);
        }
      };

      fetchComposedPage();
    }
  }, [hasGeneratedFiles, sections, getComposedPage]);

  // Redirect to home if not authenticated
  useEffect(() => {
    if (!authLoading && !isAuthenticated) {
      navigate('/');
    }
  }, [authLoading, isAuthenticated, navigate]);

  const handleRegenerateSection = async (sectionId: string) => {
    const userMessage = messages.find(m => m.type === 'user');
    if (userMessage) {
      // Implementation would go here
      console.log('Regenerate section:', sectionId);
    }
  };

  const handleToggleCodeEditor = () => {
    toggleCodeEditor();
  };

  const handleDeployToNetlify = async () => {
    if (!composedFiles) {
      const errorResult = {
        success: false,
        error: 'No files available for deployment. Please generate your project first.'
      };
      setDeployment(false, errorResult);
      showDeployModal(true);
      return;
    }

    setDeployment(true, null);

    try {
      // Convert GeneratedFiles to the format expected by deployToNetlify
      const deployFiles = [
        {
          name: 'index.html',
          content: composedFiles.html,
          language: 'html'
        },
        {
          name: 'style.css',
          content: composedFiles.css,
          language: 'css'
        },
        {
          name: 'script.js',
          content: composedFiles.js,
          language: 'javascript'
        }
      ];

      const result = await deployToNetlify(deployFiles);
      setDeployment(false, result);
      showDeployModal(true);
    } catch (error) {
      const errorResult = {
        success: false,
        error: error instanceof Error ? error.message : 'An unexpected error occurred'
      };
      setDeployment(false, errorResult);
      showDeployModal(true);
    }
  };

  // Show project loader if loading or error
  if (authLoading || isLoadingProject || projectLoadError) {
    return (
      <ProjectLoader
        isLoadingProject={isLoadingProject}
        projectLoadError={projectLoadError}
        authLoading={authLoading}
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
            pageState={pageState}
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
}
