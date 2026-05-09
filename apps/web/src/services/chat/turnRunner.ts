/**
 * Chat-turn orchestration. Takes an explicit store handle so it can be unit
 * tested by passing a stubbed { getState } object — no React, no router.
 *
 * Each turn does: persist user message (if needed) → run generation/edit →
 * snapshot the new site state into a server-side version → persist the
 * assistant message → update local chat state.
 */

import { ProjectService } from '@/services/projects/projectService';
import {
  formatEditSuccess,
  formatErrorMessage,
  formatGenerationSuccess,
  editSuccessMetadata,
  generationSuccessMetadata,
} from '@/services/chat/messageFormatters';
import type { useAppStore } from '@/store';

type AppStore = typeof useAppStore;

async function persistAssistantError(
  store: AppStore,
  projectId: string,
  error: unknown,
  fallback: string
): Promise<void> {
  try {
    const assistant = await ProjectService.appendMessage(
      projectId,
      'assistant',
      formatErrorMessage(error, fallback)
    );
    store.getState().appendMessage(assistant);
  } catch (persistErr) {
    console.error('Failed to persist error message:', persistErr);
  }
}

export async function runInitialGeneration(store: AppStore, prompt: string): Promise<void> {
  const project = store.getState().currentProject;
  if (!project) {
    store.getState().setError('No project loaded');
    return;
  }

  store.getState().setLoading(true, `site-${Date.now()}`);

  try {
    await store.getState().generateSite(prompt);

    const after = store.getState();
    const { siteMap, siteFiles, messages } = after;
    if (!siteMap || !siteFiles) {
      throw new Error('Generation produced no site map or files');
    }

    const userMessage = messages.find((m) => m.role === 'user');
    await after.createVersion(siteFiles, siteMap, {
      label: 'initial generation',
      messageId: userMessage?.id ?? null,
    });

    const assistant = await ProjectService.appendMessage(
      project.id,
      'assistant',
      formatGenerationSuccess(siteMap),
      generationSuccessMetadata(siteMap) as Record<string, unknown>
    );
    store.getState().appendMessage(assistant);

    store.getState().setPhase('complete');
    store.getState().setLoading(false);
  } catch (error) {
    await persistAssistantError(store, project.id, error, 'Generation failed');
    store.getState().setPhase('idle');
    store.getState().setLoading(false);
    store.getState().setError(error instanceof Error ? error.message : 'Generation failed');
  }
}

export async function runEdit(store: AppStore, content: string): Promise<void> {
  const project = store.getState().currentProject;
  if (!project) {
    store.getState().setError('No project loaded');
    return;
  }

  let userMsg;
  try {
    userMsg = await ProjectService.appendMessage(project.id, 'user', content);
    store.getState().appendMessage(userMsg);
  } catch (err) {
    store.getState().setError(err instanceof Error ? err.message : 'Failed to send message');
    return;
  }

  store.getState().setLoading(true, `edit-${Date.now()}`);

  try {
    const editResult = await store.getState().editSiteByPrompt(content);

    const after = store.getState();
    const { siteMap, siteFiles } = after;
    if (!siteMap || !siteFiles) {
      throw new Error('Edit produced no site map or files');
    }

    await after.createVersion(siteFiles, siteMap, {
      label: 'edit',
      messageId: userMsg.id,
    });

    const assistant = await ProjectService.appendMessage(
      project.id,
      'assistant',
      formatEditSuccess(editResult, siteMap),
      editSuccessMetadata(editResult, siteMap) as Record<string, unknown>
    );
    store.getState().appendMessage(assistant);

    store.getState().setLoading(false);
  } catch (error) {
    await persistAssistantError(store, project.id, error, 'Edit failed');
    store.getState().setLoading(false);
    store.getState().setError(error instanceof Error ? error.message : 'Edit failed');
  }
}

/**
 * Home-page submit. Server creates the project + first user message in one tx;
 * we navigate to the project page and let it kick off generation from the
 * persisted prompt.
 */
export async function startProjectFromHomePage(
  store: AppStore,
  navigate: (path: string) => void,
  content: string
): Promise<void> {
  store.getState().setError(null);
  try {
    const { project } = await store.getState().createProject(content);
    navigate(`/project/${project.id}`);
  } catch (error) {
    store.getState().setError(error instanceof Error ? error.message : 'An error occurred');
    throw error;
  }
}
