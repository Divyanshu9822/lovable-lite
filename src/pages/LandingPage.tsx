import React, { memo, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAppStore } from '../store';
import { useAuthNavigation } from '../hooks/useAuthNavigation';
import { ChatInput } from '../components/chat';
import { EnhancedPerformanceTracker } from '../components/common';
import biglogo from '../assets/biglogo.png';
import bg from '../assets/bg.png';

interface LandingPageProps {
  onAuthRequired: () => void;
}

export const LandingPage = memo(function LandingPage({ onAuthRequired }: LandingPageProps) {
  const navigate = useNavigate();
  const { requireAuth, authLoading } = useAuthNavigation({
    redirectOnUnauthenticated: false, // Don't redirect on landing page
  });

  const {
    // Project
    createProject,

    // Chat
    clearChat,
    clearProject,
  } = useAppStore();

  const { isCreatingProject, setCreatingProject } = useAppStore();

  const handleSendMessage = useCallback(
    async (content: string) => {
      if (!requireAuth(() => {})) {
        onAuthRequired();
        return;
      }

      setCreatingProject(true);
      try {
        // Clear any existing state
        clearChat();
        clearProject();

        // Create new project and navigate to it with performance tracking
        const project = await EnhancedPerformanceTracker.measureAsync('project-creation', () =>
          createProject(content)
        );
        navigate(`/project/${project.id}`);
      } catch (error) {
        console.error('Failed to create project:', error);
        setCreatingProject(false);
      }
    },
    [
      requireAuth,
      onAuthRequired,
      setCreatingProject,
      clearChat,
      clearProject,
      createProject,
      navigate,
    ]
  );

  return (
    <div
      className="h-screen flex flex-col overflow-hidden relative"
      style={{
        backgroundImage: `url(${bg})`,
        backgroundSize: 'cover',
        backgroundPosition: 'bottom center',
      }}
    >
      <main className="flex-1 min-h-0 overflow-hidden">
        <div className="flex h-full w-full flex-col items-center justify-start px-4">
          {/* Logo */}
          <div className="w-full max-w-md h-52 overflow-hidden">
            <img
              src={biglogo}
              alt="Big Logo"
              className="w-full h-full object-cover"
              draggable="false"
            />
          </div>

          {/* Chat input box */}
          <div className="w-full max-w-2xl">
            <ChatInput
              onSendMessage={handleSendMessage}
              isLoading={isCreatingProject}
              hasGeneratedPage={false}
              onAuthRequired={onAuthRequired}
            />
          </div>
        </div>
      </main>

      {/* Loading overlay - only show during auth loading or project creation */}
      {(authLoading || isCreatingProject) && (
        <div className="absolute inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50">
          <div className="text-center bg-onyx-bg-primary/90 backdrop-blur-sm rounded-lg p-8 border border-onyx-border shadow-2xl">
            <div className="w-12 h-12 border-4 border-onyx-primary border-t-transparent rounded-full animate-spin mx-auto mb-4"></div>
            <p className="text-onyx-text-secondary">
              {isCreatingProject ? 'Creating your project...' : 'Loading...'}
            </p>
          </div>
        </div>
      )}
    </div>
  );
});
