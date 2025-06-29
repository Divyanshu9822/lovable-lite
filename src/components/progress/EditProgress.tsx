import React, { useState, useEffect } from 'react';
import { Loader2, CheckCircle, Clock, Edit3, ChevronDown, ChevronRight } from 'lucide-react';

interface EditProgressProps {
  progress: {
    current: number;
    total: number;
    currentSection?: string;
  };
  siteName?: string;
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

export function EditProgress({ progress, siteName, affectedPages = [] }: EditProgressProps) {
  const [expandedPages, setExpandedPages] = useState<Set<string>>(new Set());

  // Auto-expand pages that have sections being edited
  useEffect(() => {
    if (affectedPages.length > 0) {
      const pagesWithActiveEdits = affectedPages
        .filter(page => page.sections.some(section => section.status === 'editing'))
        .map(page => page.id);
      
      if (pagesWithActiveEdits.length > 0) {
        setExpandedPages(prev => new Set([...prev, ...pagesWithActiveEdits]));
      }
    }
  }, [affectedPages]);

  const getStageTitle = () => {
    if (progress.total === 0) {
      return 'Planning your edits...';
    }
    return `Applying changes across the site. See which pages are being edited 👇`;
  };

  const getStageDescription = () => {
    if (progress.total === 0) {
      return 'Analyzing your request and identifying sections to update';
    }
    return `Updating ${progress.total} section(s) across ${affectedPages.length} page(s)`;
  };

  const togglePageExpansion = (pageId: string) => {
    setExpandedPages(prev => {
      const newSet = new Set(prev);
      if (newSet.has(pageId)) {
        newSet.delete(pageId);
      } else {
        newSet.add(pageId);
      }
      return newSet;
    });
  };

  const progressPercentage = progress.total > 0 ? (progress.current / progress.total) * 100 : 0;

  return (
    <div className="bg-onyx-surface p-4 rounded-2xl rounded-tl-md shadow-sm border border-onyx-border w-full">
      <div className="space-y-4">
        {/* Current Stage */}
        <div className="flex items-center gap-3">
          <Edit3 className="w-5 h-5 text-onyx-primary animate-pulse" />
          <div>
            <p className="text-sm font-medium text-onyx-text-primary">
              {getStageTitle()}
            </p>
            <p className="text-xs text-onyx-text-secondary">
              {getStageDescription()}
            </p>
          </div>
        </div>

        {/* Overall Progress Bar - Only show if we have sections to edit */}
        {progress.total > 0 && (
          <div className="space-y-2">
            <div className="flex justify-between text-xs">
              <span className="text-onyx-text-secondary">
                Progress: {progress.current}/{progress.total} sections
              </span>
              <span className="text-onyx-text-secondary">
                {Math.round(progressPercentage)}%
              </span>
            </div>
            <div className="w-full bg-onyx-bg-secondary rounded-full h-2">
              <div
                className="bg-onyx-primary h-2 rounded-full transition-all duration-300"
                style={{ width: `${progressPercentage}%` }}
              />
            </div>
          </div>
        )}

        {/* Pages Accordion - Only show when we have affected pages */}
        {affectedPages.length > 0 && progress.total > 0 && (
          <div className="space-y-2">
            {affectedPages.map((page) => {
              const isExpanded = expandedPages.has(page.id);
              const completedSections = page.sections.filter(s => s.status === 'completed').length;
              const totalSections = page.sections.length;
              const hasActiveSections = page.sections.some(s => s.status === 'editing');
              const allCompleted = completedSections === totalSections;

              return (
                <div key={page.id} className="border border-onyx-border rounded-lg overflow-hidden">
                  <button
                    onClick={() => togglePageExpansion(page.id)}
                    className="w-full flex items-center justify-between p-3 bg-onyx-bg-primary hover:bg-onyx-bg-secondary transition-colors"
                  >
                    <div className="flex items-center gap-3">
                      {allCompleted ? (
                        <CheckCircle className="w-4 h-4 text-onyx-accent" />
                      ) : hasActiveSections ? (
                        <Loader2 className="w-4 h-4 animate-spin text-onyx-primary" />
                      ) : (
                        <Clock className="w-4 h-4 text-onyx-text-disabled" />
                      )}
                      <div className="text-left">
                        <span className={`text-sm font-medium block ${
                          allCompleted ? 'text-onyx-text-primary' :
                          hasActiveSections ? 'text-onyx-primary' : 'text-onyx-text-disabled'
                        }`}>
                          {page.title} {hasActiveSections && '(Editing)'}
                        </span>
                        <span className="text-xs text-onyx-text-secondary">
                          {completedSections}/{totalSections} sections updated
                        </span>
                      </div>
                    </div>
                    {isExpanded ? (
                      <ChevronDown className="w-4 h-4 text-onyx-text-secondary" />
                    ) : (
                      <ChevronRight className="w-4 h-4 text-onyx-text-secondary" />
                    )}
                  </button>
                  
                  {isExpanded && (
                    <div className="px-3 pb-3 bg-onyx-surface">
                      <div className="space-y-1 pt-2">
                        {page.sections.map((section) => (
                          <div key={section.id} className="flex items-center gap-2 text-xs py-1">
                            {section.status === 'completed' ? (
                              <CheckCircle className="w-3 h-3 text-onyx-accent" />
                            ) : section.status === 'editing' ? (
                              <Loader2 className="w-3 h-3 animate-spin text-onyx-primary" />
                            ) : (
                              <Clock className="w-3 h-3 text-onyx-text-disabled" />
                            )}
                            <span className={`${
                              section.status === 'completed' ? 'text-onyx-text-primary' :
                              section.status === 'editing' ? 'text-onyx-primary font-medium' : 'text-onyx-text-disabled'
                            }`}>
                              {section.name}
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}

        {/* Stage Timeline */}
        <div className="flex items-center justify-between pt-2 border-t border-onyx-border">
          {['planning', 'editing', 'complete'].map((stage, index) => {
            let isCompleted = false;
            let isCurrent = false;
            
            if (progress.total === 0) {
              // Planning stage
              isCurrent = stage === 'planning';
            } else if (progress.current < progress.total) {
              // Editing stage
              isCompleted = stage === 'planning';
              isCurrent = stage === 'editing';
            } else {
              // Complete stage
              isCompleted = index < 2;
              isCurrent = stage === 'complete';
            }
            
            return (
              <div key={stage} className="flex items-center">
                <div className={`w-3 h-3 rounded-full ${
                  isCompleted ? 'bg-onyx-accent' : 
                  isCurrent ? 'bg-onyx-primary' : 'bg-onyx-text-disabled'
                }`} />
                {index < 2 && (
                  <div className={`w-8 h-0.5 ${
                    isCompleted ? 'bg-onyx-accent' : 'bg-onyx-text-disabled'
                  }`} />
                )}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}