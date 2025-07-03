import React, { useState, useEffect } from 'react';
import {
  Loader2,
  CheckCircle,
  Clock,
  Globe,
  FileText,
  Code,
  ChevronDown,
  ChevronRight,
} from 'lucide-react';
import { MultiPageGenerationProgress as ProgressType } from '../../types';
import { useAppStore } from '../../store';

interface SiteGenerationProgressProps {
  progress: ProgressType;
  siteName?: string;
}

export function SiteGenerationProgress({ progress, siteName }: SiteGenerationProgressProps) {
  const [expandedPages, setExpandedPages] = useState<Set<string>>(new Set());
  const { siteMap } = useAppStore();

  // Auto-expand the currently processing page
  useEffect(() => {
    if (progress.stage === 'sections' && siteMap && siteMap.pages.length > 0) {
      // Find the current page being processed
      const currentPageIndex = progress.completedPages.length;
      if (currentPageIndex < siteMap.pages.length) {
        const currentPageId = siteMap.pages[currentPageIndex].id;
        setExpandedPages((prev) => new Set([...prev, currentPageId]));
      }
    }
  }, [progress.stage, progress.completedPages.length, siteMap]);

  const getStageIcon = (stage: string, isActive: boolean) => {
    const iconClass = `w-5 h-5 ${isActive ? 'text-onyx-primary animate-spin' : 'text-onyx-text-disabled'}`;

    switch (stage) {
      case 'planning':
        return isActive ? (
          <Loader2 className={iconClass} />
        ) : (
          <Globe className="w-5 h-5 text-onyx-accent" />
        );
      case 'pages':
        return isActive ? (
          <Loader2 className={iconClass} />
        ) : (
          <FileText className="w-5 h-5 text-onyx-accent" />
        );
      case 'sections':
        return isActive ? (
          <Loader2 className={iconClass} />
        ) : (
          <Code className="w-5 h-5 text-onyx-accent" />
        );
      case 'complete':
        return <CheckCircle className="w-5 h-5 text-onyx-accent" />;
      default:
        return <Clock className={iconClass} />;
    }
  };

  const getStageTitle = (stage: string) => {
    switch (stage) {
      case 'planning':
        return 'Planning site structure...';
      case 'pages':
        return 'Creating page layouts...';
      case 'sections':
        return 'Generating sections for each page. See progress below 👇';
      case 'complete':
        return 'Site generation complete!';
      default:
        return 'Processing...';
    }
  };

  const getStageDescription = (stage: string) => {
    switch (stage) {
      case 'planning':
        return 'Analyzing requirements and determining site architecture';
      case 'pages':
        return 'Setting up page structure and navigation';
      case 'sections':
        return 'Building individual sections with content and styling';
      case 'complete':
        return `${siteName || 'Your site'} is ready for preview and editing`;
      default:
        return 'Please wait...';
    }
  };

  const togglePageExpansion = (pageId: string) => {
    setExpandedPages((prev) => {
      const newSet = new Set(prev);
      if (newSet.has(pageId)) {
        newSet.delete(pageId);
      } else {
        newSet.add(pageId);
      }
      return newSet;
    });
  };

  // If no site map available, don't render the accordion
  if (!siteMap || siteMap.pages.length === 0) {
    return (
      <div className="bg-onyx-surface p-4 rounded-2xl rounded-tl-md shadow-sm border border-onyx-border w-full">
        <div className="space-y-4">
          <div className="flex items-center gap-3">
            {getStageIcon(progress.stage, true)}
            <div>
              <p className="text-sm font-medium text-onyx-text-primary">
                {getStageTitle(progress.stage)}
              </p>
              <p className="text-xs text-onyx-text-secondary">
                {getStageDescription(progress.stage)}
              </p>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="bg-onyx-surface p-4 rounded-2xl rounded-tl-md shadow-sm border border-onyx-border w-full">
      <div className="space-y-4">
        {/* Current Stage */}
        <div className="flex items-center gap-3">
          {getStageIcon(progress.stage, true)}
          <div>
            <p className="text-sm font-medium text-onyx-text-primary">
              {getStageTitle(progress.stage)}
            </p>
            <p className="text-xs text-onyx-text-secondary">
              {getStageDescription(progress.stage)}
            </p>
          </div>
        </div>

        {/* Overall Progress */}
        {progress.stage === 'sections' && siteMap.pages.length > 0 && (
          <div className="space-y-2">
            <div className="flex justify-between text-xs">
              <span className="text-onyx-text-secondary">
                Pages: {progress.completedPages.length}/{siteMap.pages.length}
              </span>
              <span className="text-onyx-text-secondary">
                {Math.round((progress.completedPages.length / siteMap.pages.length) * 100)}%
              </span>
            </div>
            <div className="w-full bg-onyx-bg-secondary rounded-full h-2">
              <div
                className="bg-onyx-primary h-2 rounded-full transition-all duration-300"
                style={{
                  width: `${(progress.completedPages.length / siteMap.pages.length) * 100}%`,
                }}
              />
            </div>
          </div>
        )}

        {/* Pages Accordion - Only show during sections stage */}
        {progress.stage === 'sections' && siteMap.pages.length > 0 && (
          <div className="space-y-2">
            {siteMap.pages.map((page, index) => {
              const isCompleted = progress.completedPages.includes(page.id);
              const isCurrent = index === progress.completedPages.length && !isCompleted;
              const isExpanded = expandedPages.has(page.id);
              const sections = page.sections || [];

              return (
                <div key={page.id} className="border border-onyx-border rounded-lg overflow-hidden">
                  <button
                    onClick={() => togglePageExpansion(page.id)}
                    className="w-full flex items-center justify-between p-3 bg-onyx-bg-primary hover:bg-onyx-bg-secondary transition-colors"
                  >
                    <div className="flex items-center gap-3">
                      {isCompleted ? (
                        <CheckCircle className="w-4 h-4 text-onyx-accent" />
                      ) : isCurrent ? (
                        <Loader2 className="w-4 h-4 animate-spin text-onyx-primary" />
                      ) : (
                        <Clock className="w-4 h-4 text-onyx-text-disabled" />
                      )}
                      <span
                        className={`text-sm font-medium ${
                          isCompleted
                            ? 'text-onyx-text-primary'
                            : isCurrent
                              ? 'text-onyx-primary'
                              : 'text-onyx-text-disabled'
                        }`}
                      >
                        {page.title} {isCurrent && '(Current)'}
                      </span>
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
                        {sections.map((section) => {
                          // Determine section status based on actual section state
                          const sectionCompleted = section.isGenerated;
                          const sectionCurrent = section.isGenerating;

                          return (
                            <div key={section.id} className="flex items-center gap-2 text-xs py-1">
                              {sectionCompleted ? (
                                <CheckCircle className="w-3 h-3 text-onyx-accent" />
                              ) : sectionCurrent ? (
                                <Loader2 className="w-3 h-3 animate-spin text-onyx-primary" />
                              ) : (
                                <Clock className="w-3 h-3 text-onyx-text-disabled" />
                              )}
                              <span
                                className={`${
                                  sectionCompleted
                                    ? 'text-onyx-text-primary'
                                    : sectionCurrent
                                      ? 'text-onyx-primary font-medium'
                                      : 'text-onyx-text-disabled'
                                }`}
                              >
                                {section.name}
                              </span>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
