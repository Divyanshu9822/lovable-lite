import { useCallback, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAppStore } from '../store';
import { useAuthNavigation } from './useAuthNavigation';
import { Message } from '../types';
import { ChatFlowService } from '../services/chatFlowService';

export function useChatFlow() {
  const navigate = useNavigate();
  const { requireAuth } = useAuthNavigation({ 
    redirectOnUnauthenticated: false // Handle auth manually in this hook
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
    hasGeneratedPage
  } = useAppStore();

  // Compose pageState for components that still need it
  const pageState = useMemo(() => ({
    plan,
    sections,
    isPlanning,
    isGenerating,
    isEditing,
    generationProgress
  }), [plan, sections, isPlanning, isGenerating, isEditing, generationProgress]);

  const sendMessage = useCallback(async (content: string) => {
    if (!requireAuth()) {
      return;
    }

    // Handle project creation/routing if we're on the home page
    const isOnHomePage = window.location.pathname === '/';
    if (isOnHomePage) {
      // Add user message immediately for home page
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
        // Create project and navigate
        const project = await createProject(content);
        navigate(`/project/${project.id}`);
        return; // Exit here - the generation will be handled by ProjectPage
      } catch (error) {
        setLoading(false);
        setError(error instanceof Error ? error.message : 'An error occurred');
        throw error;
      }
    }

    // For existing projects, add user message and process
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
      // Determine if this is an initial generation or an edit
      const isInitialGeneration = !hasGeneratedPage();
      
      if (isInitialGeneration) {
        // Execute generation flow
        await ChatFlowService.executeGenerationFlow(content);
        
        // Get composed page and create success message
        const composedPage = await getComposedPage();
        const successMessage = ChatFlowService.createGenerationSuccessMessage(composedPage);
        
        addMessage(successMessage);
        setLoading(false);
      } else {
        // Execute edit flow
        const editResult = await ChatFlowService.executeEditFlow(content);
        
        // Get composed page and create success message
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
    createProject,
    currentProject,
    addMessage,
    setLoading,
    setError,
    navigate,
    getComposedPage,
    hasGeneratedPage
  ]);

  const startGenerationWithPrompt = useCallback(async (prompt: string) => {
    // Prevent duplicate calls by checking if we're already loading
    const currentState = useAppStore.getState();
    if (currentState.isLoading || currentState.isPlanning || currentState.isGenerating) {
      console.log('Generation already in progress, skipping duplicate call');
      return;
    }

    // Check if user message already exists to prevent duplicates
    const existingUserMessage = currentState.messages.find(
      msg => msg.type === 'user' && msg.content === prompt
    );

    if (!existingUserMessage) {
      // Add the user message for new projects only if it doesn't exist
      const userMessage: Message = {
        id: Date.now().toString(),
        type: 'user',
        content: prompt,
        timestamp: new Date(),
      };

      addMessage(userMessage);
    }

    // Add initial system message that will be updated throughout the process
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
      // Execute generation flow with message updates
      await ChatFlowService.executeGenerationFlowWithUpdates(prompt, processingMessageId);
      
      setLoading(false);
    } catch (error) {
      const errorMessage = ChatFlowService.createErrorMessage(
        error instanceof Error ? error : new Error('An error occurred while processing your request.')
      );

      // Replace the processing message with error message
      const { updateMessage } = useAppStore.getState();
      updateMessage(processingMessageId, {
        content: errorMessage.content,
        timestamp: new Date()
      });
      
      setLoading(false);
      setError(error instanceof Error ? error.message : 'An error occurred');
    }
  }, [addMessage, setLoading, setError, getComposedPage]);

  return {
    sendMessage,
    startGenerationWithPrompt,
    pageState,
    currentLoadingMessageId,
    getComposedPage
  };
}
