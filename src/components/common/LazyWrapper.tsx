import React, { Suspense } from 'react';

interface LazyWrapperProps {
  children: React.ReactNode;
  fallback?: React.ReactNode;
  enableLazyLoading?: boolean; // Toggle option for lazy loading
}

const DefaultFallback = () => (
  <div className="h-screen flex items-center justify-center bg-onyx-bg-primary">
    <div className="text-center">
      <div className="w-12 h-12 border-4 border-onyx-primary border-t-transparent rounded-full animate-spin mx-auto mb-4"></div>
      <p className="text-onyx-text-secondary">Loading...</p>
    </div>
  </div>
);

export const LazyWrapper: React.FC<LazyWrapperProps> = ({ 
  children, 
  fallback = <DefaultFallback />,
  enableLazyLoading = true // Default to enabled
}) => {
  // If lazy loading is disabled, render children directly
  if (!enableLazyLoading) {
    return <>{children}</>;
  }

  // Otherwise, use Suspense for lazy loading
  return (
    <Suspense fallback={fallback}>
      {children}
    </Suspense>
  );
};
