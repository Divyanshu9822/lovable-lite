import React, { memo } from 'react';
import { User, Bot } from 'lucide-react';
import { Message, MultiPageGenerationProgress as ProgressType } from '../../types';
import { SiteGenerationProgress } from '../progress/SiteGenerationProgress';
import { EditProgress } from '../progress/EditProgress';

interface MessageBubbleProps {
  message: Message;
  siteProgress?: ProgressType;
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
  onRegenerateSection?: (sectionId: string) => void;
}

// Memoized user message component
const UserMessage = memo(({ content }: { content: string }) => (
  <div className="flex justify-end mb-4">
    <div className="flex items-start gap-3 max-w-[85%]">
      <div className="bg-onyx-primary text-white p-3 rounded-2xl rounded-tr-md shadow-sm max-w-full">
        <p className="text-sm whitespace-pre-wrap break-words">{content}</p>
      </div>
      <div className="w-7 h-7 bg-onyx-primary rounded-full flex items-center justify-center flex-shrink-0">
        <User className="w-3.5 h-3.5 text-white" />
      </div>
    </div>
  </div>
));

UserMessage.displayName = 'UserMessage';

// Memoized page plan component
const PagePlanSummary = memo(({ pagePlan }: { pagePlan: { sections: Array<{ id: string; name: string }> } }) => (
  <div className="bg-onyx-bg-primary border border-onyx-border rounded-lg p-3 mb-3">
    <h4 className="text-sm font-medium text-onyx-text-primary mb-2">Page Structure</h4>
    <div className="grid grid-cols-2 gap-2">
      {pagePlan.sections.map((section, index) => (
        <div key={section.id} className="flex items-center gap-2 text-xs">
          <span className="w-4 h-4 bg-onyx-accent/20 rounded text-onyx-accent text-center leading-4 font-medium">
            {index + 1}
          </span>
          <span className="text-onyx-text-secondary">{section.name}</span>
        </div>
      ))}
    </div>
  </div>
));

PagePlanSummary.displayName = 'PagePlanSummary';

// Memoized site map summary component
const SiteMapSummary = memo(({ siteMap }: { siteMap: import('../../types').SiteMap }) => (
  <div className="bg-onyx-bg-primary border border-onyx-border rounded-lg p-3 mb-3">
    <h4 className="text-sm font-medium text-onyx-text-primary mb-2">Site Structure</h4>
    <div className="space-y-2">
      <div className="text-xs text-onyx-text-secondary">
        <strong>{siteMap.siteName}</strong> - {siteMap.pages.length} pages
      </div>
      <div className="grid grid-cols-1 gap-1">
        {siteMap.pages.map((page, index) => (
          <div key={page.id} className="flex items-center gap-2 text-xs">
            <span className="w-4 h-4 bg-onyx-accent/20 rounded text-onyx-accent text-center leading-4 font-medium">
              {index + 1}
            </span>
            <span className="text-onyx-text-secondary">{page.title} ({page.url})</span>
          </div>
        ))}
      </div>
    </div>
  </div>
));

SiteMapSummary.displayName = 'SiteMapSummary';

// Memoized edit result component
const EditResultSummary = memo(({ editResult }: { editResult: { updatedSections?: Array<{ id: string; name: string }> } }) => {
  if (!editResult.updatedSections) return null;
  
  return (
    <div className="bg-onyx-bg-primary border border-onyx-border rounded-lg p-3 mb-3">
      <h4 className="text-sm font-medium text-onyx-text-primary mb-2">Updated Sections</h4>
      <div className="grid grid-cols-2 gap-2">
        {editResult.updatedSections.map((section, index) => (
          <div key={section.id} className="flex items-center gap-2 text-xs">
            <span className="w-4 h-4 bg-onyx-accent/20 rounded text-onyx-accent text-center leading-4 font-medium">
              {index + 1}
            </span>
            <span className="text-onyx-text-secondary">{section.name}</span>
          </div>
        ))}
      </div>
    </div>
  );
});

EditResultSummary.displayName = 'EditResultSummary';

export const MessageBubble = memo(function MessageBubble({ 
  message, 
  siteProgress,
  editProgress,
  isEditing = false
}: MessageBubbleProps) {

  if (message.type === 'user') {
    return <UserMessage content={message.content} />;
  }

  return (
    <div className="flex justify-start mb-6">
      <div className="flex items-start gap-3 w-full max-w-[90%]">
        <div className="w-7 h-7 bg-onyx-text-primary rounded-full flex items-center justify-center flex-shrink-0">
          <Bot className="w-3.5 h-3.5 text-white" />
        </div>
        <div className="flex-1 min-w-0 w-full">
          {/* Show site generation progress for current loading message */}
          {siteProgress && (siteProgress.stage !== 'complete') ? (
            <SiteGenerationProgress 
              progress={siteProgress} 
              siteName={message.siteMap?.siteName}
            />
          ) : isEditing && editProgress ? (
            <EditProgress 
              progress={editProgress}
              siteName={message.siteMap?.siteName}
              affectedPages={editProgress.affectedPages}
            />
          ) : message.editResult ? (
            // Show edit result message - prioritize this over siteMap
            <div className="bg-onyx-surface p-4 rounded-2xl rounded-tl-md shadow-sm border border-onyx-border">
              <div className="space-y-3">
                <div className="flex items-center gap-2 mb-3">
                  <div className="w-2 h-2 bg-onyx-accent rounded-full"></div>
                  <span className="text-sm font-medium text-onyx-text-primary">
                    Edits applied successfully
                    {/* {message.editResult.updatedSections && message.editResult.updatedSections.length > 0 && (
                      <span className="text-onyx-text-secondary ml-1">
                        ({message.editResult.updatedSections.length} section{message.editResult.updatedSections.length !== 1 ? 's' : ''} updated)
                      </span>
                    )} */}
                  </span>
                </div>
                
                {/* Edit Result Summary - Commented out to simplify the message */}
                {/* <EditResultSummary editResult={message.editResult} /> */}

                <div className="mt-3 p-3 bg-onyx-accent/10 border border-onyx-accent/30 rounded-lg">
                  <p className="text-xs text-onyx-text-primary">
                    ✨ Your changes have been applied! You can continue making edits by describing what you'd like to change.
                  </p>
                </div>
              </div>
            </div>
          ) : (message.generatedFiles || message.siteMap) && !message.editResult ? (
            <div className="bg-onyx-surface p-4 rounded-2xl rounded-tl-md shadow-sm border border-onyx-border">
              <div className="space-y-3">
                <div className="flex items-center gap-2 mb-3">
                  <div className="w-2 h-2 bg-onyx-accent rounded-full"></div>
                  <span className="text-sm font-medium text-onyx-text-primary">
                    {message.siteMap 
                      ? `Generated ${message.siteMap.pages.length}-page site successfully`
                      : 'Generated Landing successfully'
                    }
                  </span>
                </div>
                
                {/* Site Map Summary - Show for site generation */}
                {message.siteMap && (
                  <SiteMapSummary siteMap={message.siteMap} />
                )}
                
                {/* Page Plan Summary - Show for single-page generation */}
                {message.pagePlan && !message.siteMap && (
                  <PagePlanSummary pagePlan={message.pagePlan} />
                )}

                <div className="mt-3 p-3 bg-onyx-accent/10 border border-onyx-accent/30 rounded-lg">
                  <p className="text-xs text-onyx-text-primary">
                    {message.siteMap
                      ? '🎉 Your site is ready! Use the file explorer to navigate between pages and edit content. Switch to preview mode to see your site in action.'
                      : '🎉 Your landing page is ready! Each section was generated individually for maximum customization. Switch to the preview or code view to see and edit your files.'
                    }
                  </p>
                </div>
              </div>
            </div>
          ) : (
            <div className="bg-onyx-surface p-4 rounded-2xl rounded-tl-md shadow-sm border border-onyx-border">
              <p className="text-sm text-onyx-text-secondary whitespace-pre-wrap">{message.content}</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
});
