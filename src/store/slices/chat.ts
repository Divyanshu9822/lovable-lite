/**
 * Chat state management
 * Handles chat messages, input, and status for the AI conversation interface
 */

import { StateCreator } from 'zustand';
import { Message } from '../../types';

export interface ChatState {
  messages: Message[];
  isLoading: boolean;
  error: string | null;
  currentLoadingMessageId: string | null;

  // Actions
  addMessage: (message: Message) => void;
  updateMessage: (messageId: string, updates: Partial<Message>) => void;
  setLoading: (loading: boolean, messageId?: string) => void;
  setError: (error: string | null) => void;
  clearChat: () => void;

  // Utility actions
  getLastMessage: () => Message | null;
  getMessageById: (messageId: string) => Message | null;
  removeMessage: (messageId: string) => void;
  resetChatState: () => void;
}

const initialState = {
  messages: [],
  isLoading: false,
  error: null,
  currentLoadingMessageId: null,
};

export const createChatSlice: StateCreator<ChatState> = (set, get) => ({
  ...initialState,

  addMessage: (message: Message) => {
    set((state) => {
      // Check for duplicate messages to prevent adding the same message twice
      const isDuplicate = state.messages.some(
        (existingMsg) =>
          existingMsg.id === message.id ||
          (existingMsg.type === message.type &&
            existingMsg.content === message.content &&
            Math.abs(existingMsg.timestamp.getTime() - message.timestamp.getTime()) < 1000)
      );

      if (isDuplicate) {
        console.log('Duplicate message detected, skipping:', message.content.substring(0, 50));
        return state;
      }

      return {
        messages: [...state.messages, message],
      };
    });
  },

  updateMessage: (messageId: string, updates: Partial<Message>) => {
    set((state) => ({
      messages: state.messages.map((msg) => (msg.id === messageId ? { ...msg, ...updates } : msg)),
    }));
  },

  setLoading: (loading: boolean, messageId?: string) => {
    set({
      isLoading: loading,
      currentLoadingMessageId: loading ? messageId || null : null,
    });
  },

  setError: (error: string | null) => {
    set({ error });
  },

  clearChat: () => {
    set({ ...initialState });
  },

  getLastMessage: () => {
    const { messages } = get();
    return messages.length > 0 ? messages[messages.length - 1] : null;
  },

  getMessageById: (messageId: string) => {
    const { messages } = get();
    return messages.find((msg) => msg.id === messageId) || null;
  },

  removeMessage: (messageId: string) => {
    set((state) => ({
      messages: state.messages.filter((msg) => msg.id !== messageId),
    }));
  },

  resetChatState: () => {
    set({ ...initialState });
  },
});
