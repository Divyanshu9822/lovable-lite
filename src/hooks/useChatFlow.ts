import { useCallback, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAppStore } from '../store';
import { useAuthNavigation } from './useAuthNavigation';
import { Message } from '../types';
import { ChatFlowService } from '../services/chatFlowService';

/**
 * Hook that manages chat flow functionality including message sending and generation workflows.
 * Handles both single-page and multi-page generation flows with proper authentication checks.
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
    currentProject,
    
    // Chat
    addMessage,
    setLoading,
    setError,
    currentLoadingMessageId,
    
    // Generation
    plan,
    sections,
    isPlanning,
    isGenerating,
    isEditing,
    generationProgress,
    getComposedPage,
    hasGeneratedPage,
    
    // Multi-page
    siteMap,
    isGeneratingMultiPage,
    multiPageProgress,
    generateMultiPageSite,
    shouldUseMultiPageFlow,
    isMultiPageProject
  } = useAppStore();

  const pageState = useMemo(() => ({
    plan,
    sections,
    isPlanning,
    isGenerating,
    isEditing,
    generationProgress
  }), [plan, sections, isPlanning, isGenerating, isEditing, generationProgress]);

  const multiPageState = useMemo(() => ({
    siteMap,
    isGeneratingMultiPage,
    multiPageProgress
  }), [siteMap, isGeneratingMultiPage, multiPageProgress]);

  /**
   * Determines if a prompt should use multi-page generation
   */
  const shouldGenerateMultiPage = useCallback((prompt: string) => {
    return shouldUseMultiPageFlow(prompt);
  }, [shouldUseMultiPageFlow]);

  /**
   * Starts multi-page site generation
   */
  const startMultiPageGeneration = useCallback(async (prompt: string) => {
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

    const processingMessageId = 'multipage-' + Date.now().toString();
    const processingMessage: Message = {
      id: processingMessageId,
      type: 'assistant',
      content: 'Planning your multi-page site...',
      timestamp: new Date(),
    };

    addMessage(processingMessage);
    setLoading(true, processingMessageId);

    try {
      await generateMultiPageSite(prompt);
      
      // Get the final site map from state
      const finalState = useAppStore.getState();
      const finalSiteMap = finalState.siteMap;
      
      // Create success message with site map
      const successMessage: Message = {
        id: (Date.now() + 1).toString(),
        type: 'assistant',
        content: `✅ Multi-page site generated successfully!\n\nCreated ${finalSiteMap?.pages.length || 0} pages for your ${finalSiteMap?.siteName || 'website'}. You can now preview each page and edit the content using the file explorer.`,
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
        error instanceof Error ? error : new Error('An error occurred while generating your multi-page site.')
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
    generateMultiPageSite
  ]);

  /**
   * Sends a message and processes it through the appropriate flow (single-page, multi-page, or edit).
   * Handles project creation for home page interactions and routing.
   * @param content - The message content to send and process
   */
  const sendMessage = useCallback(async (content: string) => {
    if (!requireAuth()) {
      return;
    }

    const isOnHomePage = window.location.pathname === '/';
    
    // Determine if this should be a multi-page generation
    const useMultiPage = shouldGenerateMultiPage(content);
    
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

    // For project pages, determine the appropriate flow
    if (useMultiPage && !hasGeneratedPage() && !isMultiPageProject()) {
      // Start multi-page generation
      await startMultiPageGeneration(content);
      return;
    }

    // Use existing single-page flow for edits or single-page generation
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
      const isInitialGeneration = !hasGeneratedPage() && !isMultiPageProject();
      
      if (isInitialGeneration) {
        await ChatFlowService.executeGenerationFlow(content);
        
        const composedPage = await getComposedPage();
        const successMessage = ChatFlowService.createGenerationSuccessMessage(composedPage);
        
        addMessage(successMessage);
        setLoading(false);
      } else {
        const editResult = await ChatFlowService.executeEditFlow(content);
        
        const composedPage = await getComposedPage();
        const successMessage = ChatFlowService.createEditSuccessMessage(editResult, composedPage);
        
        addMessage(successMessage);
        setLoading(false);
      }
      
    } catch (error) {
      const errorMessage = ChatFlowService.createErrorMessage(
        error instanceof Error ? error : new Error('An error occurred while processing your request.')
      );

      addMessage(errorMessage);
      setLoading(false);
      setError(error instanceof Error ? error.message : 'An error occurred');
    }
  }, [
    requireAuth,
    shouldGenerateMultiPage,
    startMultiPageGeneration,
    createProject,
    currentProject,
    addMessage,
    setLoading,
    setError,
    navigate,
    getComposedPage,
    hasGeneratedPage,
    isMultiPageProject
  ]);

  /**
   * Starts the generation process with a given prompt for new projects.
   * Handles duplicate prevention and message management throughout the generation flow.
   * @param prompt - The initial prompt to start generation with
   */
  const startGenerationWithPrompt = useCallback(async (prompt: string) => {
    const currentState = useAppStore.getState();
    if (currentState.isLoading || currentState.isPlanning || currentState.isGenerating || currentState.isGeneratingMultiPage) {
      console.log('Generation already in progress, skipping duplicate call');
      return;
    }

    // Determine if this should be multi-page
    const useMultiPage = shouldGenerateMultiPage(prompt);
    
    if (useMultiPage) {
      await startMultiPageGeneration(prompt);
      return;
    }

    // Use existing single-page generation logic
    const existingUserMessage = currentState.messages.find(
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

    const processingMessageId = 'processing-' + Date.now().toString();
    const processingMessage: Message = {
      id: processingMessageId,
      type: 'assistant',
      content: 'Planning your page...',
      timestamp: new Date(),
    };

    addMessage(processingMessage);
    setLoading(true, processingMessageId);

    try {
      await ChatFlowService.executeGenerationFlowWithUpdates(prompt, processingMessageId);
      
      setLoading(false);
    } catch (error) {
      const errorMessage = ChatFlowService.createErrorMessage(
        error instanceof Error ? error : new Error('An error occurred while processing your request.')
      );

      const { updateMessage } = useAppStore.getState();
      updateMessage(processingMessageId, {
        content: errorMessage.content,
        timestamp: new Date()
      });
      
      setLoading(false);
      setError(error instanceof Error ? error.message : 'An error occurred');
    }
  }, [addMessage, setLoading, setError, getComposedPage, shouldGenerateMultiPage, startMultiPageGeneration]);

  return {
    sendMessage,
    startGenerationWithPrompt,
    pageState,
    multiPageState,
    currentLoadingMessageId,
    getComposedPage,
    
    // Multi-page specific
    isMultiPageProject: isMultiPageProject(),
    shouldGenerateMultiPage
  };
}