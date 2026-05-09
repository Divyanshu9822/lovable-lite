/**
 * Chat state — backed by server-persisted messages.
 *
 * The messages array mirrors what's in the DB: each turn creates a real row.
 * Live UI feedback during a generation/edit (the "Planning your site..." bubble)
 * is driven by `isLoading` + `currentLoadingMessageId`, NOT by a transient message.
 */

import { StateCreator } from 'zustand';
import type { Message } from '@onyx/shared';

export interface ChatState {
  messages: Message[];
  isLoading: boolean;
  error: string | null;
  currentLoadingMessageId: string | null;

  // Actions
  loadMessages: (messages: Message[]) => void;
  appendMessage: (message: Message) => void;
  setLoading: (loading: boolean, messageId?: string) => void;
  setError: (error: string | null) => void;
  clearChat: () => void;
  resetChatState: () => void;

  // Selectors
  getLastMessage: () => Message | null;
  getMessageById: (messageId: string) => Message | null;
}

const initialState = {
  messages: [] as Message[],
  isLoading: false,
  error: null as string | null,
  currentLoadingMessageId: null as string | null,
};

export const createChatSlice: StateCreator<ChatState> = (set, get) => ({
  ...initialState,

  loadMessages: (messages) => {
    set({ messages });
  },

  appendMessage: (message) => {
    set((state) => {
      // Server IDs are UUIDs — id-based dedup is enough.
      if (state.messages.some((m) => m.id === message.id)) return state;
      return { messages: [...state.messages, message] };
    });
  },

  setLoading: (loading, messageId) => {
    set({
      isLoading: loading,
      currentLoadingMessageId: loading ? (messageId ?? null) : null,
    });
  },

  setError: (error) => {
    set({ error });
  },

  clearChat: () => {
    set({ ...initialState });
  },

  resetChatState: () => {
    set({ ...initialState });
  },

  getLastMessage: () => {
    const { messages } = get();
    return messages.length > 0 ? messages[messages.length - 1] : null;
  },

  getMessageById: (messageId) => {
    const { messages } = get();
    return messages.find((m) => m.id === messageId) ?? null;
  },
});
