import { useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAppStore } from '@/store';
import { ProjectService } from '@/services/projects/projectService';
import { validateSiteMap } from '@/services/infrastructure/validation';
import type { MultiPageFiles } from '@/types';
import type { Message, SiteMap } from '@onyx/shared';

function siteGenerationSuccessText(siteMap: SiteMap): string {
  validateSiteMap(siteMap);
  return `✅ Site generated successfully!\n\nCreated ${siteMap.pages.length} pages for your ${siteMap.siteName}. You can now preview each page and edit the content using the file explorer.`;
}

function siteEditSuccessText(
  editResult: { affectedPages: string[]; changeDescription: string },
  siteMap: SiteMap
): string {
  validateSiteMap(siteMap);
  const affectedPageNames = editResult.affectedPages.map((pageId) => {
    const page = siteMap.pages.find((p) => p.id === pageId);
    return page?.title || pageId;
  });
  return (
    `✅ Site updated successfully!\n\n` +
    `Applied changes across ${editResult.affectedPages.length} page(s): ${affectedPageNames.join(', ')}.\n\n` +
    `Changes made: ${editResult.changeDescription}`
  );
}

function getUpdatedSectionsFromPages(
  affectedPageIds: string[],
  siteMap: SiteMap
): Array<{ id: string; name: string }> {
  const updatedSections: Array<{ id: string; name: string }> = [];
  for (const pageId of affectedPageIds) {
    const page = siteMap.pages.find((p) => p.id === pageId);
    if (!page?.sections) continue;
    for (const section of page.sections) {
      if (section.isGenerated) {
        updatedSections.push({ id: section.id, name: section.name });
      }
    }
  }
  return updatedSections;
}

/**
 * Manages chat → generation → version persistence flow.
 * Each turn results in: (user message persisted) + LLM run + (version + assistant message persisted).
 * Live UI feedback uses isLoading; no transient placeholder messages.
 */
export function useChatFlow() {
  const navigate = useNavigate();

  const {
    appendMessage: appendMessageToChat,
    setLoading,
    setError,
    currentLoadingMessageId,
    generateSite,
    hasGeneratedSite,
    isEditing,
    editProgress,
  } = useAppStore();

  const startSiteGeneration = useCallback(
    async (prompt: string) => {
      const state = useAppStore.getState();
      const project = state.currentProject;
      if (!project) {
        setError('No project loaded');
        return;
      }

      // The server already persisted the user message during POST /api/projects.
      // Mark loading so the UI shows the in-flight bubble.
      setLoading(true, 'site-' + Date.now().toString());

      try {
        await generateSite(prompt);

        const after = useAppStore.getState();
        const finalSiteMap = after.siteMap;
        const finalSiteFiles = after.siteFiles;
        if (!finalSiteMap || !finalSiteFiles) {
          throw new Error('Generation produced no site map or files');
        }

        const userMessage = after.messages.find((m) => m.role === 'user');

        // Persist as a new version. Server writes files atomically and swaps head.
        await after.createVersion(finalSiteFiles, finalSiteMap, {
          label: 'initial generation',
          messageId: userMessage?.id ?? null,
        });

        // Persist the assistant success message.
        const assistant = await ProjectService.appendMessage(
          project.id,
          'assistant',
          siteGenerationSuccessText(finalSiteMap),
          { siteMap: finalSiteMap }
        );
        appendMessageToChat(assistant satisfies Message);

        setLoading(false);
      } catch (error) {
        const errText = error instanceof Error ? error.message : 'Generation failed';
        try {
          const assistant = await ProjectService.appendMessage(
            project.id,
            'assistant',
            `❌ Error: ${errText}`
          );
          appendMessageToChat(assistant satisfies Message);
        } catch (persistErr) {
          console.error('Failed to persist error message:', persistErr);
        }
        setLoading(false);
        setError(errText);
      }
    },
    [appendMessageToChat, setLoading, setError, generateSite]
  );

  const handleSiteEdit = useCallback(
    async (content: string) => {
      const state = useAppStore.getState();
      const project = state.currentProject;
      if (!project) {
        setError('No project loaded');
        return;
      }

      // Persist user message first.
      let userMsg: Message;
      try {
        userMsg = await ProjectService.appendMessage(project.id, 'user', content);
        appendMessageToChat(userMsg);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Failed to send message');
        return;
      }

      setLoading(true, 'edit-' + Date.now().toString());

      try {
        const editResult = await state.editSiteByPrompt(content);
        const after = useAppStore.getState();
        const finalSiteMap = after.siteMap;
        const finalSiteFiles = after.siteFiles;
        if (!finalSiteMap || !finalSiteFiles) {
          throw new Error('Edit produced no site map or files');
        }

        // New version, parented at the previous head.
        await after.createVersion(finalSiteFiles as MultiPageFiles, finalSiteMap, {
          label: 'edit',
          messageId: userMsg.id,
        });

        const assistant = await ProjectService.appendMessage(
          project.id,
          'assistant',
          siteEditSuccessText(editResult, finalSiteMap),
          {
            siteMap: finalSiteMap,
            editResult: {
              updatedSections: getUpdatedSectionsFromPages(editResult.affectedPages, finalSiteMap),
            },
          }
        );
        appendMessageToChat(assistant);

        setLoading(false);
      } catch (error) {
        const errText = error instanceof Error ? error.message : 'Edit failed';
        try {
          const assistant = await ProjectService.appendMessage(
            project.id,
            'assistant',
            `❌ Error: ${errText}`
          );
          appendMessageToChat(assistant);
        } catch (persistErr) {
          console.error('Failed to persist error message:', persistErr);
        }
        setLoading(false);
        setError(errText);
      }
    },
    [appendMessageToChat, setLoading, setError]
  );

  /**
   * Handles a chat input submission. On the home page: creates a new project
   * (server persists the first user message), navigates to /project/:id and
   * lets the project page kick off generation. On a project page: routes to
   * the appropriate flow (initial generation vs. edit).
   */
  const sendMessage = useCallback(
    async (content: string) => {
      const isOnHomePage = window.location.pathname === '/';

      if (isOnHomePage) {
        setError(null);
        try {
          const { project } = await useAppStore.getState().createProject(content);
          navigate(`/project/${project.id}`);
          return;
        } catch (error) {
          setError(error instanceof Error ? error.message : 'An error occurred');
          throw error;
        }
      }

      if (!hasGeneratedSite()) {
        await startSiteGeneration(content);
        return;
      }
      await handleSiteEdit(content);
    },
    [startSiteGeneration, handleSiteEdit, setError, navigate, hasGeneratedSite]
  );

  /**
   * Triggers initial generation using a prompt that's already been persisted
   * server-side. Caller is responsible for the prompt being the first user
   * message of the current project.
   */
  const startGenerationWithPrompt = useCallback(
    async (prompt: string) => {
      const state = useAppStore.getState();
      if (state.isLoading || state.isGeneratingSite) {
        console.log('Generation already in progress, skipping duplicate call');
        return;
      }
      await startSiteGeneration(prompt);
    },
    [startSiteGeneration]
  );

  return {
    sendMessage,
    startGenerationWithPrompt,
    currentLoadingMessageId,
    hasGeneratedSite: hasGeneratedSite(),
    isEditing,
    editProgress,
  };
}
