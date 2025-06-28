import React from 'react';
import { Loader2, CheckCircle, Clock, Globe, FileText, Code } from 'lucide-react';
import { MultiPageGenerationProgress as ProgressType } from '../types/multipage';

interface MultiPageGenerationProgressProps {
  progress: ProgressType;
  siteName?: string;
}

export function MultiPageGenerationProgress({ progress, siteName }: MultiPageGenerationProgressProps) {
  const getStageIcon = (stage: string, isActive: boolean) => {
    const iconClass = `w-5 h-5 ${isActive ? 'text-onyx-primary animate-spin' : 'text-onyx-text-disabled'}`;
    
    switch (stage) {
      case 'planning':
        return isActive ? <Loader2 className={iconClass} /> : <Globe className="w-5 h-5 text-onyx-accent" />;
      case 'pages':
        return isActive ? <Loader2 className={iconClass} /> : <FileText className="w-5 h-5 text-onyx-accent" />;
      case 'sections':
        return isActive ? <Loader2 className={iconClass} /> : <Code className="w-5 h-5 text-onyx-accent" />;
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
        return 'Generating page content...';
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
        return progress.currentPage ? `Working on ${progress.currentPage} page` : 'Generating page sections';
      case 'complete':
        return `${siteName || 'Your site'} is ready for preview and editing`;
      default:
        return 'Please wait...';
    }
  };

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

        {/* Progress Indicators */}
        {progress.stage === 'sections' && progress.totalPages > 0 && (
          <div className="space-y-3">
            {/* Overall Progress */}
            <div className="space-y-2">
              <div className="flex justify-between text-xs">
                <span className="text-onyx-text-secondary">
                  Pages: {progress.completedPages.length}/{progress.totalPages}
                </span>
                <span className="text-onyx-text-secondary">
                  {Math.round((progress.completedPages.length / progress.totalPages) * 100)}%
                </span>
              </div>
              <div className="w-full bg-onyx-bg-secondary rounded-full h-2">
                <div
                  className="bg-onyx-primary h-2 rounded-full transition-all duration-300"
                  style={{
                    width: `${(progress.completedPages.length / progress.totalPages) * 100}%`
                  }}
                />
              </div>
            </div>

            {/* Current Page Progress */}
            {progress.currentPageProgress.total > 0 && (
              <div className="space-y-2">
                <div className="flex justify-between text-xs">
                  <span className="text-onyx-text-secondary">
                    Current page sections: {progress.currentPageProgress.current}/{progress.currentPageProgress.total}
                  </span>
                </div>
                <div className="w-full bg-onyx-bg-secondary rounded-full h-1.5">
                  <div
                    className="bg-onyx-accent h-1.5 rounded-full transition-all duration-300"
                    style={{
                      width: `${(progress.currentPageProgress.current / progress.currentPageProgress.total) * 100}%`
                    }}
                  />
                </div>
              </div>
            )}
          </div>
        )}

        {/* Stage Timeline */}
        <div className="flex items-center justify-between pt-2 border-t border-onyx-border">
          {['planning', 'pages', 'sections', 'complete'].map((stage, index) => {
            const isCompleted = ['planning', 'pages', 'sections', 'complete'].indexOf(progress.stage) > index;
            const isCurrent = progress.stage === stage;
            
            return (
              <div key={stage} className="flex items-center">
                <div className={`w-3 h-3 rounded-full ${
                  isCompleted ? 'bg-onyx-accent' : 
                  isCurrent ? 'bg-onyx-primary' : 'bg-onyx-text-disabled'
                }`} />
                {index < 3 && (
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