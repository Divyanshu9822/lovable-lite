import React from 'react';
import { User, Bot } from 'lucide-react';
import { Message, PageState } from '../types';
import { GenerationProgress } from './GenerationProgress';

interface MessageBubbleProps {
  message: Message;
  pageState?: PageState;
  onRegenerateSection?: (sectionId: string) => void;
}

export function MessageBubble({ message, pageState }: MessageBubbleProps) {

  if (message.type === 'user') {
    return (
      <div className="flex justify-end mb-4">
        <div className="flex items-start gap-3 max-w-[85%]">
          <div className="bg-onyx-primary text-white p-3 rounded-2xl rounded-tr-md shadow-sm">
            <p className="text-sm whitespace-pre-wrap">{message.content}</p>
          </div>
          <div className="w-7 h-7 bg-onyx-primary rounded-full flex items-center justify-center flex-shrink-0">
            <User className="w-3.5 h-3.5 text-white" />
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="flex justify-start mb-6">
      <div className="flex items-start gap-3 max-w-full w-full">
        <div className="w-7 h-7 bg-onyx-text-primary rounded-full flex items-center justify-center flex-shrink-0">
          <Bot className="w-3.5 h-3.5 text-white" />
        </div>
        <div className="flex-1 min-w-0">
          {/* Show generation progress only for the current loading message */}
          {pageState && (pageState.isPlanning || pageState.isGenerating || pageState.isEditing) ? (
            <GenerationProgress pageState={pageState} />
          ) : message.content && !message.generatedFiles && (message.content.includes('Planning your page') || message.content.includes('Plan created') || message.content.includes('Generating sections')) ? (
            <div className="bg-onyx-surface p-4 rounded-2xl rounded-tl-md shadow-sm border border-onyx-border">
              <div className="flex items-center gap-2">
                <div className="w-2 h-2 bg-onyx-accent rounded-full animate-pulse"></div>
                <span className="text-sm text-onyx-text-secondary">{message.content}</span>
              </div>
            </div>
          ) : message.content && !message.generatedFiles ? (
            <div className="bg-onyx-surface p-4 rounded-2xl rounded-tl-md shadow-sm border border-onyx-border">
              <p className="text-sm text-onyx-text-secondary whitespace-pre-wrap">{message.content}</p>
            </div>
          ) : message.generatedFiles ? (
            <div className="bg-onyx-surface p-4 rounded-2xl rounded-tl-md shadow-sm border border-onyx-border">
              <div className="space-y-3">
                <div className="flex items-center gap-2 mb-3">
                  <div className="w-2 h-2 bg-onyx-accent rounded-full"></div>
                  <span className="text-sm font-medium text-onyx-text-primary">
                  {message.editResult ? `Updated relevant section(s) successfully` : 'Generated Landing successfully'}
                  </span>
                </div>
                
                {/* Page Plan Summary - Show for initial generation */}
                {message.pagePlan && !message.editResult && (
                  <div className="bg-onyx-bg-primary border border-onyx-border rounded-lg p-3 mb-3">
                    <h4 className="text-sm font-medium text-onyx-text-primary mb-2">Page Structure</h4>
                    <div className="grid grid-cols-2 gap-2">
                      {message.pagePlan.sections.map((section, index) => (
                        <div key={section.id} className="flex items-center gap-2 text-xs">
                          <span className="w-4 h-4 bg-onyx-accent/20 rounded text-onyx-accent text-center leading-4 font-medium">
                            {index + 1}
                          </span>
                          <span className="text-onyx-text-secondary">{section.name}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Edit Result Summary - Show updated sections */}
                {message.editResult && message.editResult.updatedSections && (
                  <div className="bg-onyx-bg-primary border border-onyx-border rounded-lg p-3 mb-3">
                    <h4 className="text-sm font-medium text-onyx-text-primary mb-2">Updated Sections</h4>
                    <div className="grid grid-cols-2 gap-2">
                      {message.editResult.updatedSections.map((section: { id: string; name: string }, index: number) => (
                        <div key={section.id} className="flex items-center gap-2 text-xs">
                          <span className="w-4 h-4 bg-onyx-accent/20 rounded text-onyx-accent text-center leading-4 font-medium">
                            {index + 1}
                          </span>
                          <span className="text-onyx-text-secondary">{section.name}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                <div className="mt-3 p-3 bg-onyx-accent/10 border border-onyx-accent/30 rounded-lg">
                  <p className="text-xs text-onyx-text-primary">
                    {message.editResult
                      ? '✨ Your changes have been applied! You can continue making edits by describing what you\'d like to change.'
                      : '🎉 Your landing page is ready! Each section was generated individually for maximum customization. Switch to the preview or code view to see and edit your files.'
                    }
                  </p>
                </div>
              </div>
            </div>
          ) : (
            <div className="bg-onyx-surface p-4 rounded-2xl rounded-tl-md shadow-sm border border-onyx-border">
              <p className="text-sm text-onyx-text-secondary">{message.content}</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
