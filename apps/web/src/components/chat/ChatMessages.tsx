import React, { memo } from 'react';
import { Bot } from 'lucide-react';
import { MessageBubble } from '@/components/chat/MessageBubble';
import { SiteGenerationProgress } from '@/components/progress/SiteGenerationProgress';
import { EditProgress } from '@/components/progress/EditProgress';
import type { Message, MultiPageGenerationProgress } from '@/types';

interface EditProgressShape {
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
}

interface ChatMessagesProps {
  messages: Message[];
  isLoading: boolean;
  currentLoadingMessageId: string | null;
  siteProgress?: MultiPageGenerationProgress;
  editProgress?: EditProgressShape;
  isEditing?: boolean;
  hasMessages: boolean;
  messagesEndRef: React.RefObject<HTMLDivElement>;
}

const BouncingDots = ({ label }: { label: string }) => (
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
    <span className="ml-2 text-onyx-text-secondary text-sm">{label}</span>
  </div>
);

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
  // Pick the right in-flight UI based on which kind of turn is running:
  //  - editing → EditProgress (per-section status)
  //  - generating (anything before 'complete') → SiteGenerationProgress
  //  - otherwise → bouncing dots
  const showEditProgress = isLoading && isEditing && !!editProgress;
  const showSiteProgress =
    isLoading &&
    !showEditProgress &&
    !!siteProgress &&
    siteProgress.phase !== 'complete' &&
    siteProgress.phase !== 'idle';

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

        {isLoading && (
          <div className="flex justify-start">
            <div className="flex items-start gap-3 w-full max-w-[90%]">
              <div className="w-7 h-7 bg-onyx-text-primary rounded-full flex items-center justify-center flex-shrink-0">
                <Bot className="w-3.5 h-3.5 text-white" />
              </div>
              <div className="flex-1 min-w-0 w-full">
                {showSiteProgress ? (
                  <SiteGenerationProgress progress={siteProgress!} />
                ) : showEditProgress ? (
                  <EditProgress
                    progress={editProgress!}
                    affectedPages={editProgress!.affectedPages}
                  />
                ) : (
                  <div className="bg-onyx-surface p-4 rounded-2xl rounded-tl-md shadow-sm border border-onyx-border">
                    <BouncingDots
                      label={
                        hasMessages
                          ? 'Processing your changes...'
                          : 'Generating your web application...'
                      }
                    />
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        <div ref={messagesEndRef} />
      </div>
    </div>
  );
});
