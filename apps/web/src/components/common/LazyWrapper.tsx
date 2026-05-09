import { Suspense, type ReactNode } from 'react';

interface LazyWrapperProps {
  children: ReactNode;
  fallback?: ReactNode;
}

const DefaultFallback = () => (
  <div className="h-screen flex items-center justify-center bg-onyx-bg-primary">
    <div className="text-center">
      <div className="w-12 h-12 border-4 border-onyx-primary border-t-transparent rounded-full animate-spin mx-auto mb-4"></div>
      <p className="text-onyx-text-secondary">Loading...</p>
    </div>
  </div>
);

/** Convenience wrapper around <Suspense> with a default loading fallback. */
export const LazyWrapper = ({ children, fallback = <DefaultFallback /> }: LazyWrapperProps) => (
  <Suspense fallback={fallback}>{children}</Suspense>
);
