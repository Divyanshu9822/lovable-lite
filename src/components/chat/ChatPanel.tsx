import React, { memo } from 'react';
import { ChatMessages } from '@/components/chat/ChatMessages';
import { ChatInput } from '@/components/chat/ChatInput';
import { useChatPanel } from '@/hooks/useChatPanel';
import { Message, MultiPageGenerationProgress } from '@/types';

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
  onRegenerateSection,
}: ChatPanelProps) {
  const { messagesEndRef } = useChatPanel(messages);

  return (
    <div
      className={`${
        isCodeEditorCollapsed ? 'w-0' : 'w-2/5'
      } overflow-hidden transition-all duration-300 ease-in-out absolute left-0 top-0 bottom-0 z-10 bg-onyx-surface border-r border-onyx-border`}
    >
      <div className="flex flex-col h-full">
        <ChatMessages
          messages={messages}
          isLoading={isLoading}
          currentLoadingMessageId={currentLoadingMessageId}
          siteProgress={siteProgress}
          editProgress={editProgress}
          isEditing={isEditing}
          hasMessages={hasMessages}
          onRegenerateSection={onRegenerateSection}
          messagesEndRef={messagesEndRef}
        />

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
