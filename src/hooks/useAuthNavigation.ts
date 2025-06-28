import { useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAppStore } from '../store';

interface UseAuthNavigationOptions {
  redirectTo?: string;
  redirectOnUnauthenticated?: boolean;
}

/**
 * Hook to handle authentication-based navigation and auth checks
 * Provides utilities for authentication state management and navigation
 */
export function useAuthNavigation(options: UseAuthNavigationOptions = {}) {
  const navigate = useNavigate();
  const { 
    loading: authLoading, 
    isAuthenticated, 
    setShowAuthModal 
  } = useAppStore();

  const {
    redirectTo = '/',
    redirectOnUnauthenticated = true
  } = options;

  // Redirect to specified route if not authenticated
  useEffect(() => {
    if (redirectOnUnauthenticated && !authLoading && !isAuthenticated) {
      navigate(redirectTo);
    }
  }, [authLoading, isAuthenticated, navigate, redirectTo, redirectOnUnauthenticated]);

  // Helper function to check authentication and show modal if needed
  const requireAuth = useCallback((callback?: () => void) => {
    if (!isAuthenticated) {
      setShowAuthModal(true);
      return false;
    }
    callback?.();
    return true;
  }, [isAuthenticated, setShowAuthModal]);

  // Helper function to handle auth-required actions
  const withAuth = useCallback((action: () => void | Promise<void>) => {
    return () => {
      if (requireAuth()) {
        action();
      }
    };
  }, [requireAuth]);

  return {
    // State
    isAuthenticated,
    authLoading,
    shouldShowLoader: authLoading,
    
    // Actions
    requireAuth,
    withAuth,
    showAuthModal: () => setShowAuthModal(true),
  };
}
