import { useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAppStore } from '@/store';
import {
  runEdit,
  runInitialGeneration,
  startProjectFromHomePage,
} from '@/services/chat/turnRunner';

/**
 * Thin React wrapper around the chat-turn runners. Subscribes to the slices
 * needed for live UI feedback and dispatches turns through the runner so the
 * actual orchestration stays React-free and unit-testable.
 */
export function useChatFlow() {
  const navigate = useNavigate();

  const isLoading = useAppStore((s) => s.isLoading);
  const isGeneratingSite = useAppStore((s) => s.isGeneratingSite);
  const hasGeneratedSite = useAppStore((s) => s.hasGeneratedSite());
  const isEditing = useAppStore((s) => s.isEditing);
  const editProgress = useAppStore((s) => s.editProgress);
  const currentLoadingMessageId = useAppStore((s) => s.currentLoadingMessageId);

  const sendMessage = useCallback(
    async (content: string) => {
      const isOnHomePage = window.location.pathname === '/';
      if (isOnHomePage) {
        await startProjectFromHomePage(useAppStore, navigate, content);
        return;
      }
      if (!hasGeneratedSite) {
        await runInitialGeneration(useAppStore, content);
        return;
      }
      await runEdit(useAppStore, content);
    },
    [navigate, hasGeneratedSite]
  );

  const startGenerationWithPrompt = useCallback(
    async (prompt: string) => {
      if (isLoading || isGeneratingSite) return;
      await runInitialGeneration(useAppStore, prompt);
    },
    [isLoading, isGeneratingSite]
  );

  return {
    sendMessage,
    startGenerationWithPrompt,
    currentLoadingMessageId,
    hasGeneratedSite,
    isEditing,
    editProgress,
  };
}
