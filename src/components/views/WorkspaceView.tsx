import React, { useState, useEffect, useRef, useMemo } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useAppStore } from '../../store';
import { useChatFlow } from '../../hooks/useChatFlow';
import { MessageBubble } from '../MessageBubble';
import { ChatInput } from '../ChatInput';
import { CodePreviewPanel } from '../CodePreviewPanel';
import { GeneratedFiles } from '../../types';
import { deployToNetlify, DeployResult } from '../../services/netlifyApi';
import { CheckCircle, AlertCircle, Copy } from 'lucide-react';
import bg from '../../assets/bg.png';

interface WorkspaceViewProps {
  onAuthRequired: () => void;
  header?: React.ReactNode;
}

export function WorkspaceView({ onAuthRequired, header }: WorkspaceViewProps) {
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
    getComposedPage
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

  const [isLoadingProject, setIsLoadingProject] = useState(false);
  const [projectLoadError, setProjectLoadError] = useState<string | null>(null);
  const [hasInitialized, setHasInitialized] = useState(false);
  const [composedFiles, setComposedFiles] = useState<GeneratedFiles | null>(null);
  const [isCodeEditorCollapsed, setIsCodeEditorCollapsed] = useState(false);
  const [isDeploying, setIsDeploying] = useState(false);
  const [deployResult, setDeployResult] = useState<DeployResult | null>(null);
  const [showDeployResult, setShowDeployResult] = useState(false);

  const messagesEndRef = useRef<HTMLDivElement>(null);
  const loadingProjectRef = useRef<string | null>(null);
  const initializationRef = useRef<boolean>(false); // Track if initialization has started
  const hasMessages = messages.length > 0;
  const latestMessage = messages[messages.length - 1];
  const hasGeneratedFiles = latestMessage?.type === 'assistant' && latestMessage.generatedFiles;

  // Load project when projectId changes
  useEffect(() => {
    if (projectId && isAuthenticated && !hasInitialized && loadingProjectRef.current !== projectId && !initializationRef.current) {
      // Mark initialization as started to prevent duplicate calls
      initializationRef.current = true;
      loadingProjectRef.current = projectId;
      setIsLoadingProject(true);
      setProjectLoadError(null);

      const {
        loadProject,
        restorePageStateFromFiles,
        loadProjectIntoChat,
        resetGenerationState,
        clearChat
      } = useAppStore.getState();

      // Clear all previous state before loading new project
      resetGenerationState();
      clearChat();

      loadProject(projectId)
        .then((project) => {
          if (project) {
            // Check if this is a new project (no HTML content yet)
            const isNewProject = !project.html && !project.css && !project.js;

            if (isNewProject) {
              // For new projects, start generation immediately
              startGenerationWithPrompt(project.prompt);
            } else {
              // For existing projects, restore page state and load into chat
              restorePageStateFromFiles({
                html: project.html,
                css: project.css,
                js: project.js
              }, project.plan);

              loadProjectIntoChat(project.prompt, {
                html: project.html,
                css: project.css,
                js: project.js
              }, project.plan);
            }
            setIsLoadingProject(false);
            setHasInitialized(true);
          }
        })
        .catch((error) => {
          console.error('Failed to load project:', error);
          setProjectLoadError('Project not found or failed to load');
          setIsLoadingProject(false);
          loadingProjectRef.current = null;
          initializationRef.current = false;
          // Redirect to home if project not found
          setTimeout(() => {
            navigate('/');
          }, 3000);
        });
    }
  }, [projectId, isAuthenticated, hasInitialized, navigate, startGenerationWithPrompt]);

  // Reset initialization flag when projectId changes
  useEffect(() => {
    setHasInitialized(false);
    setComposedFiles(null);
    loadingProjectRef.current = null;
    initializationRef.current = false; // Reset initialization flag
  }, [projectId]);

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

  // Auto-scroll to bottom when messages change
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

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
    setIsCodeEditorCollapsed(!isCodeEditorCollapsed);
  };

  const handleDeployToNetlify = async () => {
    if (!composedFiles) {
      setDeployResult({
        success: false,
        error: 'No files available for deployment. Please generate your project first.'
      });
      setShowDeployResult(true);
      return;
    }

    setIsDeploying(true);
    setDeployResult(null);
    setShowDeployResult(false);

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
      setDeployResult(result);
      setShowDeployResult(true);
    } catch (error) {
      setDeployResult({
        success: false,
        error: error instanceof Error ? error.message : 'An unexpected error occurred'
      });
      setShowDeployResult(true);
    } finally {
      setIsDeploying(false);
    }
  };

  const copyToClipboard = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text);
    } catch (error) {
      console.error('Failed to copy to clipboard:', error);
    }
  };

  // Show loading state while checking authentication or loading project
  if (authLoading || isLoadingProject) {
    return (
      <div className="h-screen flex items-center justify-center bg-onyx-bg-primary">
        <div className="text-center">
          <div className="w-12 h-12 border-4 border-onyx-primary border-t-transparent rounded-full animate-spin mx-auto mb-4"></div>
          <p className="text-onyx-text-secondary">
            {isLoadingProject ? 'Preparing your workspace...' : 'Loading...'}
          </p>
        </div>
      </div>
    );
  }

  // Show error state if project failed to load
  if (projectLoadError) {
    return (
      <div className="h-screen flex items-center justify-center bg-onyx-bg-primary">
        <div className="text-center">
          <div className="w-16 h-16 bg-red-100 rounded-xl mx-auto mb-4 flex items-center justify-center border border-red-200">
            <span className="text-2xl text-red-600">⚠️</span>
          </div>
          <p className="text-lg font-medium mb-2 text-onyx-text-primary">Project Not Found</p>
          <p className="text-sm text-onyx-text-secondary mb-4">{projectLoadError}</p>
          <p className="text-xs text-onyx-text-secondary">Redirecting to home page...</p>
        </div>
      </div>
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
          {/* Left Panel - Chat History */}
          <div
            className={`${isCodeEditorCollapsed ? 'w-0' : 'w-2/5'
              } overflow-hidden transition-all duration-300 ease-in-out absolute left-0 top-0 bottom-0 z-10 bg-onyx-surface border-r border-onyx-border`}
          >
            <div className="flex flex-col h-full">
              {/* Scrollable chat area */}
              <div className="flex-1 overflow-y-auto">
                <div className="p-6 space-y-6 bg-onyx-bg-primary">
                  {messages.map((message, index) => {
                    const shouldShowPageState =
                      message.id === currentLoadingMessageId ||
                      (isLoading &&
                        message.type === 'assistant' &&
                        index === messages.length - 1);

                    return (
                      <MessageBubble
                        key={message.id}
                        message={message}
                        pageState={shouldShowPageState ? pageState : undefined}
                        onRegenerateSection={handleRegenerateSection}
                      />
                    );
                  })}

                  {/* Loading indicator */}
                  {isLoading && !currentLoadingMessageId && (
                    <div className="flex justify-start">
                      <div className="flex items-start gap-3 max-w-full w-full">
                        <div className="bg-onyx-surface p-4 rounded-2xl rounded-tl-md shadow-sm border border-onyx-border">
                          <div className="flex items-center gap-2">
                            <div className="w-2 h-2 bg-onyx-text-secondary rounded-full animate-bounce"></div>
                            <div
                              className="w-2 h-2 bg-onyx-text-secondary rounded-full animate-bounce"
                              style={{ animationDelay: '0.1s' }}
                            ></div>
                            <div
                              className="w-2 h-2 bg-onyx-text-secondary rounded-full animate-bounce"
                              style={{ animationDelay: '0.2s' }}
                            ></div>
                            <span className="ml-2 text-onyx-text-secondary text-sm">
                              {hasMessages
                                ? 'Processing your changes...'
                                : 'Generating your web application...'}
                            </span>
                          </div>
                        </div>
                      </div>
                    </div>
                  )}

                  {/* Placeholder loading message */}
                  {currentLoadingMessageId &&
                    !messages.some((m) => m.id === currentLoadingMessageId) && (
                      <div className="flex justify-start">
                        <div className="flex items-start gap-3 max-w-full w-full">
                          <MessageBubble
                            message={{
                              id: currentLoadingMessageId,
                              type: 'assistant',
                              content: '',
                              timestamp: new Date(),
                            }}
                            pageState={pageState}
                          />
                        </div>
                      </div>
                    )}

                  <div ref={messagesEndRef} />
                </div>
              </div>

              {/* Bottom Chat Input */}
              <div className="flex-shrink-0 border-t border-onyx-border bg-onyx-bg-primary">
                <ChatInput
                  onSendMessage={sendMessage}
                  isLoading={isLoading}
                  hasGeneratedPage={hasMessages}
                  onAuthRequired={onAuthRequired}
                />
              </div>
            </div>
          </div>

          {/* Right Panel - Workspace */}
          <div
            className={`${isCodeEditorCollapsed ? 'w-full' : 'w-3/5'
              } transition-all duration-300 ease-in-out overflow-hidden bg-onyx-bg-secondary absolute right-0 top-0 bottom-0`}
          >
            {(hasGeneratedFiles && composedFiles) || (composedFiles && sections.length > 0) ? (
              <CodePreviewPanel
                generatedFiles={composedFiles}
                isCodeEditorCollapsed={isCodeEditorCollapsed}
                onToggleCodeEditor={handleToggleCodeEditor}
                onDeploy={handleDeployToNetlify}
                isDeploying={isDeploying}
              />
            ) : (
              <div className="h-full flex items-center justify-center">
                <div className="text-center text-onyx-text-secondary">
                  <div className="w-16 h-16 bg-onyx-bg-primary rounded-xl mx-auto mb-4 flex items-center justify-center border border-onyx-border">
                    <span className="text-2xl">⚡</span>
                  </div>
                  <p className="text-lg font-medium mb-2 text-onyx-text-primary">Ready to generate</p>
                  <p className="text-sm">Your code and preview will appear here</p>
                </div>
              </div>
            )}
          </div>
        </div>
      </main>

      {/* Deploy Result Modal - Positioned at screen level */}
      {showDeployResult && deployResult && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-onyx-surface rounded-xl p-6 max-w-md w-full mx-4 shadow-2xl border border-onyx-border">
            <div className="flex items-center gap-3 mb-4">
              {deployResult.success ? (
                <CheckCircle className="w-6 h-6 text-onyx-accent" />
              ) : (
                <AlertCircle className="w-6 h-6 text-onyx-warning" />
              )}
              <h3 className="text-lg font-semibold text-onyx-text-primary">
                {deployResult.success ? 'Deployment Successful!' : 'Deployment Failed'}
              </h3>
            </div>
            
            {deployResult.success ? (
              <div className="space-y-4">
                <p className="text-onyx-text-secondary">
                  Your site has been successfully deployed to Netlify!
                </p>
                
                {deployResult.deployUrl && (
                  <div className="space-y-2">
                    <label className="text-sm font-medium text-onyx-text-primary">Live URL:</label>
                    <div className="flex items-center gap-2 p-3 bg-onyx-bg-primary rounded-lg border border-onyx-border">
                      <a
                        href={deployResult.deployUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-onyx-link hover:text-onyx-highlight text-sm flex-1 truncate"
                      >
                        {deployResult.deployUrl}
                      </a>
                      <button
                        onClick={() => copyToClipboard(deployResult.deployUrl!)}
                        className="p-1 hover:bg-onyx-bg-secondary rounded text-onyx-text-secondary"
                        title="Copy URL"
                      >
                        <Copy className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                )}
              </div>
            ) : (
              <div className="space-y-4">
                <p className="text-onyx-warning text-sm">
                  {deployResult.error}
                </p>
                {deployResult.error?.includes('token') && (
                  <div className="p-3 bg-onyx-accent/10 border border-onyx-accent/30 rounded-lg">
                    <p className="text-sm text-onyx-text-primary">
                      💡 <strong>Need a Netlify token?</strong> Get one from{' '}
                      <a
                        href="https://app.netlify.com/user/applications#personal-access-tokens"
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-onyx-link hover:text-onyx-highlight underline"
                      >
                        your Netlify account
                      </a>{' '}
                      and add it to your .env file.
                    </p>
                  </div>
                )}
              </div>
            )}
            
            <div className="flex justify-end gap-3 mt-6">
              <button
                onClick={() => setShowDeployResult(false)}
                className="px-4 py-2 text-onyx-text-secondary hover:text-onyx-text-primary transition-colors"
              >
                Close
              </button>
              {deployResult.success && deployResult.deployUrl && (
                <a
                  href={deployResult.deployUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="px-4 py-2 bg-onyx-primary text-white rounded-lg hover:bg-onyx-primary-hover transition-colors"
                >
                  Visit Site
                </a>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}