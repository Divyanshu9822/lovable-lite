import React, { useRef, useEffect, memo } from 'react';
import { MessageBubble } from './MessageBubble';
import { ChatInput } from './ChatInput';
import { Message, MultiPageGenerationProgress } from '../../types';

interface ChatPanelProps {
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
  isCodeEditorCollapsed: boolean;
  hasMessages: boolean;
  onSendMessage: (message: string) => void;
  onAuthRequired: () => void;
  onRegenerateSection: (sectionId: string) => void;
}

export const ChatPanel = memo(function ChatPanel({
  messages,
  isLoading,
  currentLoadingMessageId,
  siteProgress,
  editProgress,
  isEditing = false,
  isCodeEditorCollapsed,
  hasMessages,
  onSendMessage,
  onAuthRequired,
  onRegenerateSection
}: ChatPanelProps) {
  const messagesEndRef = useRef<HTMLDivElement>(null);

  // Auto-scroll to bottom when messages change
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  return (
    <div
      className={`${isCodeEditorCollapsed ? 'w-0' : 'w-2/5'
        } overflow-hidden transition-all duration-300 ease-in-out absolute left-0 top-0 bottom-0 z-10 bg-onyx-surface border-r border-onyx-border`}
    >
      <div className="flex flex-col h-full">
        {/* Scrollable chat area */}
        <div className="flex-1 overflow-y-auto">
          <div className="p-6 space-y-6 bg-onyx-bg-primary">
            {messages.map((message) => {
              const shouldShowSiteProgress = 
                message.id === currentLoadingMessageId && siteProgress;
              const shouldShowEditProgress = 
                message.id === currentLoadingMessageId && isEditing && editProgress;

              return (
                <MessageBubble
                  key={message.id}
                  message={message}
                  siteProgress={shouldShowSiteProgress ? siteProgress : undefined}
                  editProgress={shouldShowEditProgress ? editProgress : undefined}
                  isEditing={shouldShowEditProgress}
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
            {currentLoadingMessageId &&
              !messages.some((m) => m.id === currentLoadingMessageId) && (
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
                      isEditing={isEditing}
                    />
                  </div>
                </div>
              )}

            <div ref={messagesEndRef} />
          </div>
        </div>

        {/* Bottom Chat Input */}
        <div className="flex-shrink-0 border-t border-onyx-border bg-onyx-bg-primary">
          <ChatInput
            onSendMessage={onSendMessage}
            isLoading={isLoading}
            hasGeneratedPage={hasMessages}
            onAuthRequired={onAuthRequired}
          />
        </div>
      </div>
    </div>
  );
});