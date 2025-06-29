import React from 'react';
import { Loader2, CheckCircle, Clock } from 'lucide-react';

interface ProgressStep {
  id: string;
  name: string;
  isCompleted: boolean;
  isActive: boolean;
}

interface ProgressIndicatorProps {
  title: string;
  description?: string;
  progress?: {
    current: number;
    total: number;
  };
  steps?: ProgressStep[];
  showProgressBar?: boolean;
  className?: string;
}

export function ProgressIndicator({
  title,
  description,
  progress,
  steps,
  showProgressBar = true,
  className = ''
}: ProgressIndicatorProps) {
  const progressPercentage = progress ? (progress.current / progress.total) * 100 : 0;

  return (
    <div className={`bg-onyx-surface p-4 rounded-2xl rounded-tl-md shadow-sm border border-onyx-border w-full ${className}`}>
      <div className="space-y-3">
        {/* Header */}
        <div className="flex items-center gap-3">
          <Loader2 className="w-5 h-5 animate-spin text-onyx-primary" />
          <div>
            <p className="text-sm font-medium text-onyx-text-primary">
              {title}
            </p>
            {description && (
              <p className="text-xs text-onyx-text-secondary">
                {description}
              </p>
            )}
          </div>
        </div>

        {/* Progress Bar */}
        {showProgressBar && progress && progress.total > 0 && (
          <div className="space-y-2">
            <div className="flex justify-between text-xs">
              <span className="text-onyx-text-secondary">
                Progress: {progress.current}/{progress.total}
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

        {/* Steps List */}
        {steps && steps.length > 0 && (
          <div className="space-y-1">
            {steps.map((step) => (
              <div key={step.id} className="flex items-center gap-2 text-xs">
                {step.isCompleted ? (
                  <CheckCircle className="w-3 h-3 text-onyx-accent" />
                ) : step.isActive ? (
                  <Loader2 className="w-3 h-3 animate-spin text-onyx-primary" />
                ) : (
                  <Clock className="w-3 h-3 text-onyx-text-disabled" />
                )}
                <span className={`${
                  step.isCompleted
                    ? 'text-onyx-text-primary'
                    : step.isActive
                      ? 'text-onyx-primary font-medium'
                      : 'text-onyx-text-disabled'
                }`}>
                  {step.name}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
