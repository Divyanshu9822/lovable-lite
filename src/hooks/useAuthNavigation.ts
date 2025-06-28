import { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAppStore } from '../store';

/**
 * Hook to handle authentication-based navigation
 * Redirects to home if user is not authenticated
 */
export function useAuthNavigation() {
  const navigate = useNavigate();
  const { loading: authLoading, isAuthenticated } = useAppStore();

  // Redirect to home if not authenticated
  useEffect(() => {
    if (!authLoading && !isAuthenticated) {
      navigate('/');
    }
  }, [authLoading, isAuthenticated, navigate]);

  return {
    shouldShowLoader: authLoading,
  };
}
