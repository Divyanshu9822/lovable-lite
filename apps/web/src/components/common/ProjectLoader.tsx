import React from 'react';

interface ProjectLoaderProps {
  isLoadingProject: boolean;
  projectLoadError: string | null;
  authLoading: boolean;
}

export function ProjectLoader({
  isLoadingProject,
  projectLoadError,
  authLoading,
}: ProjectLoaderProps) {
  // Show loading state while checking authentication or loading project
  if (authLoading || isLoadingProject) {
    return (
      <div className="h-screen flex items-center justify-center bg-onyx-bg-primary">
        <div className="text-center">
          <div className="w-12 h-12 border-4 border-onyx-primary border-t-transparent rounded-full animate-spin mx-auto mb-4"></div>
          <p className="text-onyx-text-secondary">
            {isLoadingProject ? 'Preparing your workspace...' : 'Loading...'}
          </p>
        </div>
      </div>
    );
  }

  // Show error state if project failed to load
  if (projectLoadError) {
    return (
      <div className="h-screen flex items-center justify-center bg-onyx-bg-primary">
        <div className="text-center">
          <div className="w-16 h-16 bg-red-100 rounded-xl mx-auto mb-4 flex items-center justify-center border border-red-200">
            <span className="text-2xl text-red-600">⚠️</span>
          </div>
          <p className="text-lg font-medium mb-2 text-onyx-text-primary">Project Not Found</p>
          <p className="text-sm text-onyx-text-secondary mb-4">{projectLoadError}</p>
          <p className="text-xs text-onyx-text-secondary">Redirecting to home page...</p>
        </div>
      </div>
    );
  }

  // Return null when not loading and no error (project loaded successfully)
  return null;
}
