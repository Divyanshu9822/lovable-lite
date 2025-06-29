import React from 'react';
import { Loader2, CheckCircle, Clock, Edit3 } from 'lucide-react';

interface EditProgressProps {
  progress: {
    current: number;
    total: number;
    currentSection?: string;
  };
  siteName?: string;
}

export function EditProgress({ progress, siteName }: EditProgressProps) {
  const getStageTitle = () => {
    if (progress.total === 0) {
      return 'Planning your edits...';
    }
    return `Applying changes (${progress.current}/${progress.total})`;
  };

  const getStageDescription = () => {
    if (progress.total === 0) {
      return 'Analyzing your request and identifying sections to update';
    }
    if (progress.currentSection) {
      return `Currently updating: ${progress.currentSection}`;
    }
    return `Updating sections across ${siteName || 'your site'}`;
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

        {/* Progress Bar - Only show if we have sections to edit */}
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