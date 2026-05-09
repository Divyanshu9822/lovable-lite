import { memo, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAppStore } from '@/store';
import { ChatInput } from '@/components/chat';
import { EnhancedPerformanceTracker } from '@/components/common';
import biglogo from '@/assets/biglogo.png';
import bg from '@/assets/bg.png';

export const LandingPage = memo(function LandingPage() {
  const navigate = useNavigate();

  const { createProject, clearChat, clearProject, isCreatingProject, setCreatingProject } =
    useAppStore();

  const handleSendMessage = useCallback(
    async (content: string) => {
      setCreatingProject(true);
      try {
        clearChat();
        clearProject();

        const project = await EnhancedPerformanceTracker.measureAsync('project-creation', () =>
          createProject(content)
        );
        navigate(`/project/${project.id}`);
      } catch (error) {
        console.error('Failed to create project:', error);
        setCreatingProject(false);
      }
    },
    [setCreatingProject, clearChat, clearProject, createProject, navigate]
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
          <div className="w-full max-w-md h-52 overflow-hidden">
            <img
              src={biglogo}
              alt="Big Logo"
              className="w-full h-full object-cover"
              draggable="false"
            />
          </div>

          <div className="w-full max-w-2xl">
            <ChatInput
              onSendMessage={handleSendMessage}
              isLoading={isCreatingProject}
              hasGeneratedPage={false}
            />
          </div>
        </div>
      </main>

      {isCreatingProject && (
        <div className="absolute inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50">
          <div className="text-center bg-onyx-bg-primary/90 backdrop-blur-sm rounded-lg p-8 border border-onyx-border shadow-2xl">
            <div className="w-12 h-12 border-4 border-onyx-primary border-t-transparent rounded-full animate-spin mx-auto mb-4"></div>
            <p className="text-onyx-text-secondary">Creating your project...</p>
          </div>
        </div>
      )}
    </div>
  );
});
