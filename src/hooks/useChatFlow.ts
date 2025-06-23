import { useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAppStore } from '../store';
import { Message } from '../types';

export function useChatFlow() {
  const navigate = useNavigate();
  const {
    // Auth
    isAuthenticated,
    
    // Project
    createProject,
    updateProject,
    currentProject,
    
    // Chat
    addMessage,
    setLoading,
    setError,
    currentLoadingMessageId,
    
    // UI
    setShowAuthModal,
    
    // Generation
    plan,
    sections,
    isPlanning,
    isGenerating,
    isEditing,
    generationProgress,
    generatePage,
    editSectionByPrompt,
    getComposedPage,
    hasGeneratedPage
  } = useAppStore();

  // Compose pageState for components that still need it
  const pageState = {
    plan,
    sections,
    isPlanning,
    isGenerating,
    isEditing,
    generationProgress
  };

  const sendMessage = useCallback(async (content: string) => {
    if (!isAuthenticated) {
      setShowAuthModal(true);
      return;
    }

    // Only handle project creation/routing if we're on the home page
    const isOnHomePage = window.location.pathname === '/';
    if (isOnHomePage) {
      // For new projects from home page, don't add message here
      // The message will be added in startGenerationWithPrompt
      setLoading(true, 'loading-' + Date.now().toString());
      setError(null);

      try {
        // Create project and navigate
        const project = await createProject(content);
        navigate(`/project/${project.id}`);
        return; // Exit here - the generation will be handled by WorkspaceView
      } catch (error) {
        setLoading(false);
        setError(error instanceof Error ? error.message : 'An error occurred');
        throw error;
      }
    }

    // For existing projects, add user message and process normally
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
        // Initial page generation
        await generatePage(content);
        
        // Save plan immediately after planning phase completes
        const waitForPlanningCompletion = () => {
          return new Promise<void>((resolve) => {
            const checkPlanningCompletion = () => {
              const state = useAppStore.getState();
              if (!state.isPlanning && state.plan) {
                // Plan is ready, save it immediately
                if (currentProject && state.plan) {
                  updateProject({ html: '', css: '', js: '' }, state.plan)
                    .then(() => {
                      console.log('Plan saved to database after planning phase');
                      resolve();
                    })
                    .catch((error) => {
                      console.warn('Failed to save plan after planning:', error);
                      resolve(); // Continue even if plan save fails
                    });
                } else {
                  resolve();
                }
              } else {
                setTimeout(checkPlanningCompletion, 100);
              }
            };
            checkPlanningCompletion();
          });
        };

        await waitForPlanningCompletion();
        
        // Wait for generation to complete and handle success
        const waitForCompletion = () => {
          return new Promise<void>((resolve) => {
            const checkCompletion = () => {
              const state = useAppStore.getState();
              if (!state.isPlanning && !state.isGenerating) {
                resolve();
              } else {
                setTimeout(checkCompletion, 500);
              }
            };
            checkCompletion();
          });
        };

        await waitForCompletion();
        
        // Handle generation completion
        const composedPage = await getComposedPage();
        
        // Get the current state after generation completion
        const finalState = useAppStore.getState();
        
        // Update project in database with both files and plan
        if (currentProject) {
          await updateProject(composedPage, finalState.plan);
        }
        
        // Get list of successfully generated sections
        const generatedSections = finalState.sections.filter(s => s.isGenerated);
        const failedSections = finalState.sections.filter(s => !s.isGenerated);
        
        // Create success message
        let successMessage = `✅ Page generated successfully!\n`;
        successMessage += `Sections created: ${generatedSections.map(s => s.name).join(', ')}.\n`;
        
        if (failedSections.length > 0) {
          successMessage += `\n⚠️ Some sections failed to generate: ${failedSections.map(s => s.name).join(', ')}.\n`;
          successMessage += `You can try regenerating these sections individually.`;
        }
        
        const assistantMessage: Message = {
          id: (Date.now() + 1).toString(),
          type: 'assistant',
          content: successMessage,
          timestamp: new Date(),
          generatedFiles: composedPage,
          pagePlan: finalState.plan, // Use the current plan from final state
        };

        addMessage(assistantMessage);
        setLoading(false);
      } else {
        // Edit existing page
        const editResult = await editSectionByPrompt(content);
        
        // Wait for edit to complete
        const waitForEditCompletion = () => {
          return new Promise<void>((resolve) => {
            const checkEditCompletion = () => {
              const state = useAppStore.getState();
              if (!state.isEditing && !state.sections.some(s => s.isGenerating)) {
                resolve();
              } else {
                setTimeout(checkEditCompletion, 500);
              }
            };
            checkEditCompletion();
          });
        };

        await waitForEditCompletion();
        
        // Handle edit completion - get fresh state after edit
        const finalState = useAppStore.getState();
        const composedPage = await getComposedPage();
        
        // Update project in database with both files and plan
        if (currentProject) {
          await updateProject(composedPage, finalState.plan);
          console.log('Project updated in database after edit completion');
        }
        
        // Get the sections that were updated (those that were in the edit plan)
        const updatedSections = finalState.sections
          .filter(section => section.isInEditPlan)
          .map(section => ({
            id: section.id,
            name: section.name
          }));
        
        let editSuccessMessage = `✅ Changes applied successfully!\n`;
        editSuccessMessage += `Updated the "${editResult.sectionName}" section based on your request: "${editResult.changeDescription}".\n`;
        editSuccessMessage += `The changes are now visible in the preview.`;
        
        const assistantMessage: Message = {
          id: (Date.now() + 1).toString(),
          type: 'assistant',
          content: editSuccessMessage,
          timestamp: new Date(),
          generatedFiles: composedPage,
          editResult: {
            ...editResult,
            updatedSections: updatedSections
          },
        };

        addMessage(assistantMessage);
        setLoading(false);
      }
      
    } catch (error) {
      const errorMessage: Message = {
        id: (Date.now() + 1).toString(),
        type: 'assistant',
        content: error instanceof Error ? error.message : 'An error occurred while processing your request.',
        timestamp: new Date(),
      };

      addMessage(errorMessage);
      setLoading(false);
      setError(error instanceof Error ? error.message : 'An error occurred');
    }
  }, [
    isAuthenticated,
    createProject,
    updateProject,
    currentProject,
    addMessage,
    setLoading,
    setError,
    setShowAuthModal,
    navigate,
    generatePage,
    editSectionByPrompt,
    getComposedPage,
    hasGeneratedPage,
    pageState,
    sections
  ]);


  const startGenerationWithPrompt = useCallback(async (prompt: string) => {
    // Prevent duplicate calls by checking if we're already loading
    const currentState = useAppStore.getState();
    if (currentState.isLoading || currentState.isPlanning || currentState.isGenerating) {
      console.log('Generation already in progress, skipping duplicate call');
      return;
    }

    // Add the user message only once here for new projects
    const userMessage: Message = {
      id: Date.now().toString(),
      type: 'user',
      content: prompt,
      timestamp: new Date(),
    };

    addMessage(userMessage);
    setLoading(true, 'loading-' + Date.now().toString());

    try {
      await generatePage(prompt);
      
      // Save plan immediately after planning phase completes
      const waitForPlanningCompletion = () => {
        return new Promise<void>((resolve) => {
          const checkPlanningCompletion = () => {
            const state = useAppStore.getState();
            if (!state.isPlanning && state.plan) {
              // Plan is ready, save it immediately
              if (currentProject && state.plan) {
                updateProject({ html: '', css: '', js: '' }, state.plan)
                  .then(() => {
                    console.log('Plan saved to database after planning phase');
                    resolve();
                  })
                  .catch((error) => {
                    console.warn('Failed to save plan after planning:', error);
                    resolve(); // Continue even if plan save fails
                  });
              } else {
                resolve();
              }
            } else {
              setTimeout(checkPlanningCompletion, 100);
            }
          };
          checkPlanningCompletion();
        });
      };

      await waitForPlanningCompletion();
      
      // Wait for generation to complete
      const waitForCompletion = () => {
        return new Promise<void>((resolve) => {
          const checkCompletion = () => {
            const state = useAppStore.getState();
            if (!state.isPlanning && !state.isGenerating) {
              resolve();
            } else {
              setTimeout(checkCompletion, 500);
            }
          };
          checkCompletion();
        });
      };

      await waitForCompletion();
      
      // Handle generation completion
      const composedPage = await getComposedPage();
      
      // Get the current state after generation completion
      const finalState = useAppStore.getState();
      
      // Update project in database with both files and plan
      if (currentProject) {
        await updateProject(composedPage, finalState.plan);
      }
      
      // Get list of successfully generated sections
      const generatedSections = finalState.sections.filter(s => s.isGenerated);
      const failedSections = finalState.sections.filter(s => !s.isGenerated);
      
      // Create success message
      let successMessage = `✅ Page generated successfully!\n`;
      successMessage += `Sections created: ${generatedSections.map(s => s.name).join(', ')}.\n`;
      
      if (failedSections.length > 0) {
        successMessage += `\n⚠️ Some sections failed to generate: ${failedSections.map(s => s.name).join(', ')}.\n`;
        successMessage += `You can try regenerating these sections individually.`;
      }
      
      const assistantMessage: Message = {
        id: (Date.now() + 1).toString(),
        type: 'assistant',
        content: successMessage,
        timestamp: new Date(),
        generatedFiles: composedPage,
        pagePlan: finalState.plan, // Use the current plan from final state
      };

      addMessage(assistantMessage);
      setLoading(false);
    } catch (error) {
      const errorMessage: Message = {
        id: (Date.now() + 1).toString(),
        type: 'assistant',
        content: error instanceof Error ? error.message : 'An error occurred while processing your request.',
        timestamp: new Date(),
      };

      addMessage(errorMessage);
      setLoading(false);
      setError(error instanceof Error ? error.message : 'An error occurred');
    }
  }, [addMessage, setLoading, setError, generatePage, getComposedPage, updateProject, currentProject, pageState, sections]);

  return {
    sendMessage,
    startGenerationWithPrompt,
    pageState,
    currentLoadingMessageId,
    getComposedPage
  };
}