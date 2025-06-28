import React, { useEffect, useRef, lazy } from 'react';
import { BrowserRouter as Router, Routes, Route, useLocation, useNavigate } from 'react-router-dom';
import { useAppStore } from './store';
import { useAuthNavigation } from './hooks/useAuthNavigation';
import { Header } from './components/common/Header';
import { Sidebar } from './components/common/Sidebar';
import { SidebarTrigger } from './components/common/SidebarTrigger';
import { AuthModal } from './components/common/AuthModal';
import { LazyWrapper } from './components/common/LazyWrapper';
import { PerformanceTrackerWrapper, EnhancedPerformanceTracker } from './components/common/PerformanceTracker';

const ENABLE_LAZY_LOADING = false;
const ENABLE_PERFORMANCE_TRACKING = false;
const ENABLE_MEMORY_LOGGING = false;
const LOG_TO_FILE = false;

const LandingPage = lazy(() => 
  EnhancedPerformanceTracker.measureAsync('LandingPage-load', () => 
    import('./pages/LandingPage').then(module => ({ default: module.LandingPage }))
  )
);

const ProjectPage = lazy(() => 
  EnhancedPerformanceTracker.measureAsync('ProjectPage-load', () => 
    import('./pages/ProjectPage').then(module => ({ default: module.ProjectPage }))
  )
);

/**
 * Main application content component that handles routing, authentication, and sidebar management.
 * Manages the core application state including navigation, project selection, and user interactions.
 * @returns JSX element containing the main application layout with routing and sidebar functionality
 */
function AppContent() {
  const location = useLocation();
  const navigate = useNavigate();
  const sidebarTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  const { isAuthenticated } = useAuthNavigation({ 
    redirectOnUnauthenticated: false
  });
  
  const {
    // UI
    sidebarVisible,
    showAuthModal,
    setSidebarVisible,
    setShowAuthModal,
    
    // Project
    clearProject,
    
    // Chat
    clearChat,
    
    // Generation
    resetGenerationState,
  } = useAppStore();

  const isWorkspaceView = location.pathname.startsWith('/project/');
  const currentProjectId = isWorkspaceView ? location.pathname.split('/')[2] : undefined;

  /**
   * Handles creating a new chat session by clearing all current state and navigating to home.
   * Resets project, chat, and generation state while hiding the sidebar.
   */
  const handleNewChat = () => {
    const { setCreatingProject } = useAppStore.getState();
    clearChat();
    clearProject();
    resetGenerationState();
    setCreatingProject(false);
    navigate('/');
    setSidebarVisible(false);
    if (sidebarTimeoutRef.current) {
      clearTimeout(sidebarTimeoutRef.current);
      sidebarTimeoutRef.current = null;
    }
  };

  /**
   * Handles project selection by clearing current state and navigating to the selected project.
   * @param projectId - The unique identifier of the project to select
   */
  const handleSelectProject = (projectId: string) => {
    if (projectId !== currentProjectId) {
      clearChat();
      clearProject();
      resetGenerationState();
      navigate(`/project/${projectId}`);
    }
    setSidebarVisible(false);
    if (sidebarTimeoutRef.current) {
      clearTimeout(sidebarTimeoutRef.current);
      sidebarTimeoutRef.current = null;
    }
  };

  /**
   * Handles mouse enter event on sidebar by clearing any pending hide timeout.
   * Prevents sidebar from auto-hiding when user hovers over it.
   */
  const handleSidebarMouseEnter = () => {
    if (sidebarTimeoutRef.current) {
      clearTimeout(sidebarTimeoutRef.current);
      sidebarTimeoutRef.current = null;
    }
  };

  /**
   * Handles mouse leave event on sidebar by setting a timeout to auto-hide the sidebar.
   * Provides a 300ms delay before hiding to improve user experience.
   */
  const handleSidebarMouseLeave = () => {
    sidebarTimeoutRef.current = setTimeout(() => {
      setSidebarVisible(false);
      sidebarTimeoutRef.current = null;
    }, 300);
  };

  /**
   * Handles authentication requirement by showing the authentication modal.
   * Called when user attempts actions that require authentication.
   */
  const handleAuthRequired = () => {
    setShowAuthModal(true);
  };

  return (
    <>
      {isAuthenticated && (
        <SidebarTrigger
          onToggle={setSidebarVisible}
          isVisible={sidebarVisible}
        />
      )}

      {isAuthenticated && (
        <Sidebar
          isVisible={sidebarVisible}
          onNewChat={handleNewChat}
          onSelectProject={handleSelectProject}
          currentProjectId={currentProjectId}
          onMouseEnter={handleSidebarMouseEnter}
          onMouseLeave={handleSidebarMouseLeave}
        />
      )}

      {isAuthenticated && sidebarVisible && (
        <div
          className="fixed inset-0 bg-black bg-opacity-20 z-40"
          onClick={() => setSidebarVisible(false)}
        />
      )}

      <Routes>
        <Route path="/" element={
          <LazyWrapper 
            enableLazyLoading={ENABLE_LAZY_LOADING}
            fallback={
              <div className="h-screen flex items-center justify-center bg-onyx-bg-primary">
                <div className="text-center">
                  <div className="w-12 h-12 border-4 border-onyx-primary border-t-transparent rounded-full animate-spin mx-auto mb-4"></div>
                  <p className="text-onyx-text-secondary">Loading Landing Page...</p>
                </div>
              </div>
            }
          >
            <div className="absolute top-0 left-0 right-0 z-30">
              <Header
                showAuth={!isAuthenticated || !sidebarVisible}
                onSignInClick={() => setShowAuthModal(true)}
                onLogoClick={handleNewChat}
                showBorder={false}
              />
            </div>
            <LandingPage onAuthRequired={handleAuthRequired} />
          </LazyWrapper>
        } />
        <Route path="/project/:projectId" element={
          <LazyWrapper 
            enableLazyLoading={ENABLE_LAZY_LOADING}
            fallback={
              <div className="h-screen flex items-center justify-center bg-onyx-bg-primary">
                <div className="text-center">
                  <div className="w-12 h-12 border-4 border-onyx-primary border-t-transparent rounded-full animate-spin mx-auto mb-4"></div>
                  <p className="text-onyx-text-secondary">Loading Project Page...</p>
                </div>
              </div>
            }
          >
            <ProjectPage
              onAuthRequired={handleAuthRequired}
              header={
                <Header
                  showAuth={!isAuthenticated || !sidebarVisible}
                  onSignInClick={() => setShowAuthModal(true)}
                  onLogoClick={handleNewChat}
                  showBorder={true}
                />
              }
            />
          </LazyWrapper>
        } />
      </Routes>

      <AuthModal
        isOpen={showAuthModal}
        onClose={() => setShowAuthModal(false)}
      />
    </>
  );
}

/**
 * Root application component that initializes authentication and provides performance tracking.
 * Sets up the router and performance monitoring for the entire application.
 * @returns JSX element containing the complete application with routing and performance tracking
 */
function App() {
  const { initializeAuth } = useAppStore();

  useEffect(() => {
    EnhancedPerformanceTracker.startMeasure('app-initialization');
    const cleanup = initializeAuth();
    EnhancedPerformanceTracker.endMeasure('app-initialization');
    
    return cleanup;
  }, [initializeAuth]);

  return (
    <PerformanceTrackerWrapper
      enableTracking={ENABLE_PERFORMANCE_TRACKING}
      enableMemoryLogging={ENABLE_MEMORY_LOGGING}
      logToFile={LOG_TO_FILE}
      memoryLogInterval={30000}
    >
      <Router>
        <AppContent />
      </Router>
    </PerformanceTrackerWrapper>
  );
}

export default App;
