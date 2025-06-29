import { useCallback, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAppStore } from '../store';
import { useAuthNavigation } from './useAuthNavigation';
import { Message } from '../types';
import { ChatFlowService } from '../services/chatFlowService';

/**
 * Hook that manages chat flow functionality including message sending and generation workflows.
 * Handles site generation flows with proper authentication checks.
 * @returns Object containing chat flow functions and state
 */
export function useChatFlow() {
  const navigate = useNavigate();
  const { requireAuth } = useAuthNavigation({ 
    redirectOnUnauthenticated: false
  });
  
  const {
    // Project
    createProject,
    
    // Chat
    addMessage,
    updateMessage,
    setLoading,
    setError,
    currentLoadingMessageId,
    
    // Site
    siteMap,
    isGeneratingSite,
    siteProgress,
    generateSite,
    hasGeneratedSite,
    isEditing,
    editProgress
  } = useAppStore();

  const siteState = useMemo(() => ({
    siteMap,
    isGeneratingSite,
    siteProgress
  }), [siteMap, isGeneratingSite, siteProgress]);

  /**
   * Starts site generation
   */
  const startSiteGeneration = useCallback(async (prompt: string) => {
    if (!requireAuth()) {
      return;
    }

    const existingUserMessage = useAppStore.getState().messages.find(
      msg => msg.type === 'user' && msg.content === prompt
    );

    if (!existingUserMessage) {
      const userMessage: Message = {
        id: Date.now().toString(),
        type: 'user',
        content: prompt,
        timestamp: new Date(),
      };
      addMessage(userMessage);
    }

    const processingMessageId = 'site-' + Date.now().toString();
    const processingMessage: Message = {
      id: processingMessageId,
      type: 'assistant',
      content: 'Planning your site...',
      timestamp: new Date(),
    };

    addMessage(processingMessage);
    setLoading(true, processingMessageId);

    try {
      await generateSite(prompt);
      
      // Get the final site map from state
      const finalState = useAppStore.getState();
      const finalSiteMap = finalState.siteMap;
      
      // Create success message with site map
      const successMessage: Message = {
        id: (Date.now() + 1).toString(),
        type: 'assistant',
        content: `✅ Site generated successfully!\n\nCreated ${finalSiteMap?.pages.length || 0} pages for your ${finalSiteMap?.siteName || 'website'}. You can now preview each page and edit the content using the file explorer.`,
        timestamp: new Date(),
        siteMap: finalSiteMap || undefined
      };
      
      // Update the processing message with the success content
      const { updateMessage } = useAppStore.getState();
      updateMessage(processingMessageId, {
        content: successMessage.content,
        siteMap: successMessage.siteMap,
        timestamp: new Date()
      });
      
      setLoading(false);
      
    } catch (error) {
      const errorMessage = ChatFlowService.createErrorMessage(
        error instanceof Error ? error : new Error('An error occurred while generating your site.')
      );

      const { updateMessage } = useAppStore.getState();
      updateMessage(processingMessageId, {
        content: errorMessage.content,
        timestamp: new Date()
      });
      
      setLoading(false);
      setError(error instanceof Error ? error.message : 'An error occurred');
    }
  }, [
    requireAuth,
    addMessage,
    setLoading,
    setError,
    generateSite
  ]);

  /**
   * Handles site editing with proper messaging flow
   */
  const handleSiteEdit = useCallback(async (content: string) => {
    if (!requireAuth()) {
      return;
    }

    // Add user message
    const userMessage: Message = {
      id: Date.now().toString(),
      type: 'user',
      content,
      timestamp: new Date(),
    };
    addMessage(userMessage);

    // Create initial edit message
    const editMessageId = 'edit-' + Date.now().toString();
    const editMessage: Message = {
      id: editMessageId,
      type: 'assistant',
      content: 'Planning your edits...',
      timestamp: new Date(),
    };
    addMessage(editMessage);
    setLoading(true, editMessageId);
    setError(null);

    try {
      // Start the edit process
      const editResult = await ChatFlowService.executeSiteEditFlow(content);
      
      // Create success message with edit details
      const successMessage = ChatFlowService.createSiteEditSuccessMessage(editResult);
      
      // Update the edit message with success content
      updateMessage(editMessageId, {
        content: successMessage.content,
        siteMap: successMessage.siteMap,
        editResult: successMessage.editResult,
        timestamp: new Date()
      });
      
      setLoading(false);
      
    } catch (error) {
      const errorMessage = ChatFlowService.createErrorMessage(
        error instanceof Error ? error : new Error('An error occurred while processing your edits.')
      );

      updateMessage(editMessageId, {
        content: errorMessage.content,
        timestamp: new Date()
      });
      
      setLoading(false);
      setError(error instanceof Error ? error.message : 'An error occurred');
    }
  }, [
    requireAuth,
    addMessage,
    updateMessage,
    setLoading,
    setError
  ]);

  /**
   * Sends a message and processes it through the appropriate flow (site generation or edit).
   * Handles project creation for home page interactions and routing.
   * @param content - The message content to send and process
   */
  const sendMessage = useCallback(async (content: string) => {
    if (!requireAuth()) {
      return;
    }

    const isOnHomePage = window.location.pathname === '/';
    
    if (isOnHomePage) {
      // For home page, always create project first then navigate
      const userMessage: Message = {
        id: Date.now().toString(),
        type: 'user',
        content,
        timestamp: new Date(),
      };

      addMessage(userMessage);
      setLoading(true, 'loading-' + Date.now().toString());
      setError(null);

      try {
        const project = await createProject(content);
        navigate(`/project/${project.id}`);
        return;
      } catch (error) {
        setLoading(false);
        setError(error instanceof Error ? error.message : 'An error occurred');
        throw error;
      }
    }

    // For project pages, use site generation for initial generation or edits for existing projects
    if (!hasGeneratedSite()) {
      // Start site generation for new projects
      await startSiteGeneration(content);
      return;
    }

    // Use edit flow for existing projects
    await handleSiteEdit(content);
  }, [
    requireAuth,
    startSiteGeneration,
    handleSiteEdit,
    createProject,
    addMessage,
    setLoading,
    setError,
    navigate,
    hasGeneratedSite
  ]);

  /**
   * Starts the generation process with a given prompt for new projects.
   * Always uses site generation flow.
   * @param prompt - The initial prompt to start generation with
   */
  const startGenerationWithPrompt = useCallback(async (prompt: string) => {
    const currentState = useAppStore.getState();
    if (currentState.isLoading || currentState.isGeneratingSite) {
      console.log('Generation already in progress, skipping duplicate call');
      return;
    }

    // Always use site generation
    await startSiteGeneration(prompt);
  }, [startSiteGeneration]);

  return {
    sendMessage,
    startGenerationWithPrompt,
    siteState,
    currentLoadingMessageId,
    
    // Site specific
    hasGeneratedSite: hasGeneratedSite(),
    
    // Edit specific
    isEditing,
    editProgress
  };
}
