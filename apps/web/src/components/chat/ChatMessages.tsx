import React, { memo } from 'react';
import { MessageBubble } from '@/components/chat/MessageBubble';
import { Message, MultiPageGenerationProgress } from '@/types';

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
  onRegenerateSection: (sectionId: string) => void;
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
  onRegenerateSection,
  messagesEndRef,
}: ChatMessagesProps) {
  return (
    <div className="flex-1 overflow-y-auto">
      <div className="p-6 space-y-6 bg-onyx-bg-primary">
        {messages.map((message) => {
          const shouldShowSiteProgress = message.id === currentLoadingMessageId && siteProgress;
          const shouldShowEditProgress =
            message.id === currentLoadingMessageId && isEditing && editProgress;

          return (
            <MessageBubble
              key={message.id}
              message={message}
              siteProgress={shouldShowSiteProgress ? siteProgress : undefined}
              editProgress={shouldShowEditProgress ? editProgress : undefined}
              isEditing={!!shouldShowEditProgress}
              onRegenerateSection={onRegenerateSection}
            />
          );
        })}

        {/* Loading indicator */}
        {isLoading && !currentLoadingMessageId && (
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

        {/* Placeholder loading message */}
        {currentLoadingMessageId && !messages.some((m) => m.id === currentLoadingMessageId) && (
          <div className="flex justify-start">
            <div className="flex items-start gap-3 max-w-full w-full">
              <MessageBubble
                message={{
                  id: currentLoadingMessageId,
                  type: 'assistant',
                  content: '',
                  timestamp: new Date(),
                }}
                siteProgress={siteProgress}
                editProgress={editProgress}
                isEditing={!!editProgress}
              />
            </div>
          </div>
        )}

        <div ref={messagesEndRef} />
      </div>
    </div>
  );
});
