import { StateCreator } from 'zustand';
import { Message, PagePlan, GeneratedFiles } from '../../types';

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
  loadProjectIntoChat: (prompt: string, files: GeneratedFiles, pagePlan?: PagePlan) => void;
}

export const createChatSlice: StateCreator<ChatState> = (set) => ({
  messages: [],
  isLoading: false,
  error: null,
  currentLoadingMessageId: null,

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
    set({
      messages: [],
      isLoading: false,
      error: null,
      currentLoadingMessageId: null,
    });
  },

  loadProjectIntoChat: (prompt: string, files: GeneratedFiles, pagePlan?: PagePlan) => {
    // Only show messages if there are actual files (not empty project)
    if (files.html || files.css || files.js) {
      const userMessage: Message = {
        id: `user-${Date.now()}`,
        type: 'user',
        content: prompt,
        timestamp: new Date(),
      };

      const assistantMessage: Message = {
        id: `assistant-${Date.now()}`,
        type: 'assistant',
        content:
          '✅ Project loaded successfully! You can continue editing or make changes to your landing page.',
        timestamp: new Date(),
        generatedFiles: files,
        pagePlan: pagePlan,
      };

      set({
        messages: [userMessage, assistantMessage],
        isLoading: false,
        error: null,
        currentLoadingMessageId: null,
      });
    } else {
      set({
        messages: [],
        isLoading: false,
        error: null,
        currentLoadingMessageId: null,
      });
    }
  },
});
