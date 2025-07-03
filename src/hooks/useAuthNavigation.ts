import { useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAppStore } from '../store';

interface UseAuthNavigationOptions {
  redirectTo?: string;
  redirectOnUnauthenticated?: boolean;
}

/**
 * Hook to handle authentication-based navigation and auth checks.
 * Provides utilities for authentication state management and navigation.
 * @param options - Configuration options for authentication navigation behavior
 * @returns Object containing authentication state and helper functions
 */
export function useAuthNavigation(options: UseAuthNavigationOptions = {}) {
  const navigate = useNavigate();
  const { loading: authLoading, isAuthenticated, setShowAuthModal } = useAppStore();

  const { redirectTo = '/', redirectOnUnauthenticated = true } = options;

  useEffect(() => {
    if (redirectOnUnauthenticated && !authLoading && !isAuthenticated) {
      navigate(redirectTo);
    }
  }, [authLoading, isAuthenticated, navigate, redirectTo, redirectOnUnauthenticated]);

  /**
   * Checks if user is authenticated and shows auth modal if not.
   * @param callback - Optional callback to execute if user is authenticated
   * @returns True if authenticated, false otherwise
   */
  const requireAuth = useCallback(
    (callback?: () => void) => {
      if (!isAuthenticated) {
        setShowAuthModal(true);
        return false;
      }
      callback?.();
      return true;
    },
    [isAuthenticated, setShowAuthModal]
  );

  /**
   * Wraps an action to require authentication before execution.
   * @param action - The action to execute if user is authenticated
   * @returns Function that checks auth before executing the action
   */
  const withAuth = useCallback(
    (action: () => void | Promise<void>) => {
      return () => {
        if (requireAuth()) {
          action();
        }
      };
    },
    [requireAuth]
  );

  return {
    isAuthenticated,
    authLoading,
    shouldShowLoader: authLoading,

    requireAuth,
    withAuth,
    showAuthModal: () => setShowAuthModal(true),
  };
}
