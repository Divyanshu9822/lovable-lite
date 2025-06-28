import { useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAppStore } from '../store';
import { useAuthNavigation } from './useAuthNavigation';
import { Message } from '../types';

/**
 * Hook that manages multi-page site generation workflow
 */
export function useMultiPageFlow() {
  const navigate = useNavigate();
  const { requireAuth } = useAuthNavigation({ 
    redirectOnUnauthenticated: false
  });
  
  const {
    // Multi-page state
    siteMap,
    isGeneratingMultiPage,
    multiPageProgress,
    generateMultiPageSite,
    shouldUseMultiPageFlow,
    
    // Project state
    createProject,
    currentProject,
    
    // Chat state
    addMessage,
    setLoading,
    setError,
    
    // Regular generation state
    hasGeneratedPage
  } = useAppStore();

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

    const isOnHomePage = window.location.pathname === '/';
    
    // Add user message
    const userMessage: Message = {
      id: Date.now().toString(),
      type: 'user',
      content: prompt,
      timestamp: new Date(),
    };

    addMessage(userMessage);
    setLoading(true, 'multipage-' + Date.now().toString());
    setError(null);

    try {
      // Create project if on home page
      if (isOnHomePage) {
        const project = await createProject(prompt);
        navigate(`/project/${project.id}`);
        return;
      }

      // Generate multi-page site
      await generateMultiPageSite(prompt);
      
      // Create success message
      const successMessage: Message = {
        id: (Date.now() + 1).toString(),
        type: 'assistant',
        content: `✅ Multi-page site generated successfully!\n\nCreated ${siteMap?.pages.length || 0} pages for your ${siteMap?.siteName || 'website'}. You can now preview each page and edit the content using the file explorer.`,
        timestamp: new Date(),
        // Note: We could add a custom field for multi-page results
      };
      
      addMessage(successMessage);
      setLoading(false);
      
    } catch (error) {
      const errorMessage: Message = {
        id: (Date.now() + 1).toString(),
        type: 'assistant',
        content: error instanceof Error ? error.message : 'An error occurred while generating your multi-page site.',
        timestamp: new Date(),
      };

      addMessage(errorMessage);
      setLoading(false);
      setError(error instanceof Error ? error.message : 'An error occurred');
    }
  }, [
    requireAuth,
    addMessage,
    setLoading,
    setError,
    createProject,
    navigate,
    generateMultiPageSite,
    siteMap
  ]);

  /**
   * Handles editing for multi-page sites
   */
  const editMultiPageSite = useCallback(async (prompt: string) => {
    // For now, this would be similar to single-page editing
    // but would need to determine which page(s) to edit
    console.log('Multi-page editing not yet implemented:', prompt);
  }, []);

  return {
    // State
    siteMap,
    isGeneratingMultiPage,
    multiPageProgress,
    
    // Actions
    shouldGenerateMultiPage,
    startMultiPageGeneration,
    editMultiPageSite,
    
    // Utilities
    hasMultiPageSite: !!siteMap,
    isMultiPageProject: !!siteMap && siteMap.pages.length > 1
  };
}