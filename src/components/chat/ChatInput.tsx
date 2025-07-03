import React, { useState, useCallback, memo, useMemo } from 'react';
import { Send, Loader2 } from 'lucide-react';
import { useAuthNavigation } from '../../hooks/useAuthNavigation';

interface ChatInputProps {
  onSendMessage: (message: string) => void;
  isLoading: boolean;
  hasGeneratedPage?: boolean;
  onAuthRequired?: () => void;
}

export const ChatInput = memo(function ChatInput({
  onSendMessage,
  isLoading,
  hasGeneratedPage = false,
  onAuthRequired,
}: ChatInputProps) {
  const [message, setMessage] = useState('');
  const { requireAuth } = useAuthNavigation({
    redirectOnUnauthenticated: false, // Handle auth manually in this component
  });

  const handleSubmit = useCallback(
    (e: React.FormEvent) => {
      e.preventDefault();
      if (message.trim() && !isLoading) {
        // Check if user is authenticated before proceeding
        if (!requireAuth(() => {})) {
          onAuthRequired?.();
          return;
        }

        onSendMessage(message.trim());
        setMessage('');
      }
    },
    [message, isLoading, requireAuth, onAuthRequired, onSendMessage]
  );

  const handleKeyDown = useCallback(
    (e: React.KeyboardEvent) => {
      if (e.key === 'Enter' && !e.shiftKey) {
        e.preventDefault();
        handleSubmit(e);
      }
    },
    [handleSubmit]
  );

  const handleChange = useCallback((e: React.ChangeEvent<HTMLTextAreaElement>) => {
    setMessage(e.target.value);
  }, []);

  const placeholder = useMemo(() => {
    return hasGeneratedPage
      ? "Describe the changes you'd like to make..."
      : 'Describe the landing page you want to create...';
  }, [hasGeneratedPage]);

  const hasMessage = useMemo(() => message.trim().length > 0, [message]);

  return (
    <div className="p-6">
      <form onSubmit={handleSubmit}>
        <div className="relative">
          <textarea
            value={message}
            onChange={handleChange}
            placeholder={placeholder}
            className="w-full p-4 pr-16 min-h-40 border border-onyx-border rounded-xl resize-none focus:outline-none focus:ring-2 focus:ring-onyx-highlight focus:border-onyx-highlight transition-all text-sm bg-onyx-surface text-onyx-text-primary placeholder-onyx-text-disabled"
            disabled={isLoading}
            onKeyDown={handleKeyDown}
          />

          {/* Conditionally render Send button only when there's a message */}
          {hasMessage && (
            <button
              type="submit"
              disabled={isLoading}
              className="absolute bottom-4 right-4 p-3 bg-onyx-primary text-white rounded-xl hover:bg-onyx-primary-hover focus:outline-none focus:ring-2 focus:ring-onyx-highlight focus:ring-offset-2 disabled:opacity-50 disabled:cursor-not-allowed transition-colors flex items-center justify-center"
              aria-label="Send message"
            >
              {isLoading ? (
                <Loader2 className="w-5 h-5 animate-spin" />
              ) : (
                <Send className="w-4 h-4" />
              )}
            </button>
          )}
        </div>
      </form>
    </div>
  );
});
