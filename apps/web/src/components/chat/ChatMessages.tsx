import React, { memo } from 'react';
import { MessageBubble } from '@/components/chat/MessageBubble';
import type { Message, MultiPageGenerationProgress } from '@/types';

interface ChatMessagesProps {
  messages: Message[];
  isLoading: boolean;
  currentLoadingMessageId: string | null;
  siteProgress?: MultiPageGenerationProgress;
  editProgress?: {
    current: number;
    total: number;
    currentSection?: string;
    affectedPages?: Array<{
      id: string;
      title: string;
      sections: Array<{
        id: string;
        name: string;
        status: 'pending' | 'editing' | 'completed';
      }>;
    }>;
  };
  isEditing?: boolean;
  hasMessages: boolean;
  messagesEndRef: React.RefObject<HTMLDivElement>;
}

export const ChatMessages = memo(function ChatMessages({
  messages,
  isLoading,
  currentLoadingMessageId,
  siteProgress,
  editProgress,
  isEditing = false,
  hasMessages,
  messagesEndRef,
}: ChatMessagesProps) {
  return (
    <div className="flex-1 overflow-y-auto">
      <div className="p-6 space-y-6 bg-onyx-bg-primary">
        {messages.map((message) => {
          const isLoadingThisMessage = message.id === currentLoadingMessageId;
          return (
            <MessageBubble
              key={message.id}
              message={message}
              siteProgress={isLoadingThisMessage ? siteProgress : undefined}
              editProgress={isLoadingThisMessage && isEditing ? editProgress : undefined}
              isEditing={isLoadingThisMessage && isEditing && !!editProgress}
            />
          );
        })}

        {/* Generic loading bubble — shown when a turn is in flight but no
            corresponding assistant message has been persisted yet. */}
        {isLoading && (
          <div className="flex justify-start">
            <div className="flex items-start gap-3 max-w-full w-full">
              <div className="bg-onyx-surface p-4 rounded-2xl rounded-tl-md shadow-sm border border-onyx-border">
                <div className="flex items-center gap-2">
                  <div className="w-2 h-2 bg-onyx-text-secondary rounded-full animate-bounce"></div>
                  <div
                    className="w-2 h-2 bg-onyx-text-secondary rounded-full animate-bounce"
                    style={{ animationDelay: '0.1s' }}
                  ></div>
                  <div
                    className="w-2 h-2 bg-onyx-text-secondary rounded-full animate-bounce"
                    style={{ animationDelay: '0.2s' }}
                  ></div>
                  <span className="ml-2 text-onyx-text-secondary text-sm">
                    {hasMessages
                      ? 'Processing your changes...'
                      : 'Generating your web application...'}
                  </span>
                </div>
              </div>
            </div>
          </div>
        )}

        <div ref={messagesEndRef} />
      </div>
    </div>
  );
});
