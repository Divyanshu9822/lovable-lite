import { useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAppStore } from '@/store';
import { useAuthNavigation } from '@/hooks/useAuthNavigation';
import { Message, SiteMap } from '@/types';
import { validateSiteMap } from '@/services/infrastructure/validation';

/**
 * Create success message for site generation
 */
function createSiteGenerationSuccessMessage(siteMap: SiteMap): Message {
  validateSiteMap(siteMap);

  const successMessage = `✅ Site generated successfully!\n\nCreated ${siteMap.pages.length} pages for your ${siteMap.siteName}. You can now preview each page and edit the content using the file explorer.`;

  return {
    id: (Date.now() + 1).toString(),
    type: 'assistant',
    content: successMessage,
    timestamp: new Date(),
    siteMap: siteMap,
  };
}

/**
 * Create success message for site edit
 */
function createSiteEditSuccessMessage(
  editResult: { affectedPages: string[]; changeDescription: string },
  siteMap: SiteMap
): Message {
  validateSiteMap(siteMap);

  const affectedPageNames = editResult.affectedPages.map((pageId) => {
    const page = siteMap.pages.find((p) => p.id === pageId);
    return page?.title || pageId;
  });

  let editSuccessMessage = `✅ Site updated successfully!\n\n`;
  editSuccessMessage += `Applied changes across ${editResult.affectedPages.length} page(s): ${affectedPageNames.join(', ')}.\n\n`;
  editSuccessMessage += `Changes made: ${editResult.changeDescription}`;

  return {
    id: (Date.now() + 1).toString(),
    type: 'assistant',
    content: editSuccessMessage,
    timestamp: new Date(),
    siteMap: siteMap,
    editResult: {
      updatedSections: getUpdatedSectionsFromPages(editResult.affectedPages, siteMap),
    },
  };
}

/**
 * Extract updated sections information from affected pages
 */
function getUpdatedSectionsFromPages(
  affectedPageIds: string[],
  siteMap: SiteMap
): Array<{ id: string; name: string }> {
  const updatedSections: Array<{ id: string; name: string }> = [];

  affectedPageIds.forEach((pageId) => {
    const page = siteMap.pages.find((p) => p.id === pageId);
    if (page && page.sections) {
      page.sections.forEach((section) => {
        if (section.isGenerated) {
          updatedSections.push({
            id: section.id,
            name: section.name,
          });
        }
      });
    }
  });

  return updatedSections;
}

/**
 * Create error message
 */
function createErrorMessage(error: Error): Message {
  return {
    id: (Date.now() + 1).toString(),
    type: 'assistant',
    content: `❌ Error: ${error.message}`,
    timestamp: new Date(),
  };
}

/**
 * Hook that manages chat flow functionality including message sending and generation workflows.
 * Handles site generation flows with proper authentication checks.
 * @returns Object containing chat flow functions and state
 */
export function useChatFlow() {
  const navigate = useNavigate();
  const { requireAuth } = useAuthNavigation({
    redirectOnUnauthenticated: false,
  });

  const {
    // Project
    createProjectWithStorage,

    // Chat
    addMessage,
    updateMessage,
    setLoading,
    setError,
    currentLoadingMessageId,

    // Site
    generateSite,
    hasGeneratedSite,
    isEditing,
    editProgress,
  } = useAppStore();

  /**
   * Starts site generation with storage integration
   */
  const startSiteGeneration = useCallback(
    async (prompt: string) => {
      if (!requireAuth()) {
        return;
      }

      const existingUserMessage = useAppStore
        .getState()
        .messages.find((msg) => msg.type === 'user' && msg.content === prompt);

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
        // Generate the site (this will automatically save to storage if currentProject exists)
        await generateSite(prompt);

        // Get the final site map from state
        const finalState = useAppStore.getState();
        const finalSiteMap = finalState.siteMap;
        const finalSiteFiles = finalState.siteFiles;

        // Always replace temporary project with storage project
        if (finalSiteMap && finalSiteFiles) {
          try {
            if (finalState.currentProject && !finalState.currentProject.storage_folder) {
              // Replace temporary project with storage project
              const oldProjectId = finalState.currentProject.id;
              await createProjectWithStorage(prompt, finalSiteFiles, finalSiteMap);
              // Delete the temporary project
              await finalState.deleteProject(oldProjectId);
              console.log('Project created and saved to storage successfully');
            } else if (finalState.currentProject?.storage_folder) {
              // Update existing storage project
              await finalState.updateProjectFiles(finalSiteFiles, finalSiteMap);
              console.log('Project files updated in storage');
            } else {
              // Fallback: create new storage project
              await createProjectWithStorage(prompt, finalSiteFiles, finalSiteMap);
              console.log('Project created and saved to storage successfully');
            }
          } catch (storageError) {
            console.error('Error saving project to storage:', storageError);
            // Continue with success message even if storage fails
          }
        }

        // Create success message with site map
        const successMessage = createSiteGenerationSuccessMessage(finalSiteMap!);

        // Update the processing message with the success content
        const { updateMessage } = useAppStore.getState();
        updateMessage(processingMessageId, {
          content: successMessage.content,
          siteMap: successMessage.siteMap,
          timestamp: new Date(),
        });

        setLoading(false);
      } catch (error) {
        const errorMessage = createErrorMessage(
          error instanceof Error
            ? error
            : new Error('An error occurred while generating your site.')
        );

        const { updateMessage } = useAppStore.getState();
        updateMessage(processingMessageId, {
          content: errorMessage.content,
          timestamp: new Date(),
        });

        setLoading(false);
        setError(error instanceof Error ? error.message : 'An error occurred');
      }
    },
    [requireAuth, addMessage, setLoading, setError, generateSite, createProjectWithStorage]
  );

  /**
   * Handles site editing with proper messaging flow
   */
  const handleSiteEdit = useCallback(
    async (content: string) => {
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
        // Start the edit process (this will automatically save to storage)
        const store = useAppStore.getState();
        const editResult = await store.editSiteByPrompt(content);

        // Create success message with edit details
        const successMessage = createSiteEditSuccessMessage(editResult, store.siteMap!);

        // Update the edit message with success content
        updateMessage(editMessageId, {
          content: successMessage.content,
          siteMap: successMessage.siteMap,
          editResult: successMessage.editResult,
          timestamp: new Date(),
        });

        setLoading(false);
      } catch (error) {
        const errorMessage = createErrorMessage(
          error instanceof Error
            ? error
            : new Error('An error occurred while processing your edits.')
        );

        updateMessage(editMessageId, {
          content: errorMessage.content,
          timestamp: new Date(),
        });

        setLoading(false);
        setError(error instanceof Error ? error.message : 'An error occurred');
      }
    },
    [requireAuth, addMessage, updateMessage, setLoading, setError]
  );

  /**
   * Sends a message and processes it through the appropriate flow (site generation or edit).
   * Handles project creation for home page interactions and routing.
   * @param content - The message content to send and process
   */
  const sendMessage = useCallback(
    async (content: string) => {
      if (!requireAuth()) {
        return;
      }

      const isOnHomePage = window.location.pathname === '/';

      if (isOnHomePage) {
        // For home page, navigate to a new project page and let the generation happen there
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
          // Create a minimal project first to get an ID for navigation
          // Use a temporary project that will be replaced with storage project during generation
          const tempProject = await useAppStore.getState().createProject(content);
          navigate(`/project/${tempProject.id}`);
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
    },
    [
      requireAuth,
      startSiteGeneration,
      handleSiteEdit,
      addMessage,
      setLoading,
      setError,
      navigate,
      hasGeneratedSite,
    ]
  );

  /**
   * Starts the generation process with a given prompt for new projects.
   * Always uses site generation flow.
   * @param prompt - The initial prompt to start generation with
   */
  const startGenerationWithPrompt = useCallback(
    async (prompt: string) => {
      const currentState = useAppStore.getState();
      if (currentState.isLoading || currentState.isGeneratingSite) {
        console.log('Generation already in progress, skipping duplicate call');
        return;
      }

      // Always use site generation
      await startSiteGeneration(prompt);
    },
    [startSiteGeneration]
  );

  return {
    sendMessage,
    startGenerationWithPrompt,
    currentLoadingMessageId,

    // Site specific
    hasGeneratedSite: hasGeneratedSite(),

    // Edit specific
    isEditing,
    editProgress,
  };
}
