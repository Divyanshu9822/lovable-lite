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

// Configuration for performance optimizations
const ENABLE_LAZY_LOADING = false; // Toggle lazy loading
const ENABLE_PERFORMANCE_TRACKING = false; // Toggle performance tracking
const ENABLE_MEMORY_LOGGING = false; // Toggle memory logging
const LOG_TO_FILE = false; // Toggle file logging (set to true to enable file downloads)

// Lazy load pages for better initial load performance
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

function AppContent() {
  const location = useLocation();
  const navigate = useNavigate();
  const sidebarTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  const { isAuthenticated } = useAuthNavigation({ 
    redirectOnUnauthenticated: false // Handle auth manually in App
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

  const handleSelectProject = (projectId: string) => {
    if (projectId !== currentProjectId) {
      // Clear current state before navigating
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

  const handleSidebarMouseEnter = () => {
    if (sidebarTimeoutRef.current) {
      clearTimeout(sidebarTimeoutRef.current);
      sidebarTimeoutRef.current = null;
    }
  };

  const handleSidebarMouseLeave = () => {
    sidebarTimeoutRef.current = setTimeout(() => {
      setSidebarVisible(false);
      sidebarTimeoutRef.current = null;
    }, 300);
  };

  const handleAuthRequired = () => {
    setShowAuthModal(true);
  };

  return (
    <>
      {/* Sidebar Trigger - Only show when authenticated */}
      {isAuthenticated && (
        <SidebarTrigger
          onToggle={setSidebarVisible}
          isVisible={sidebarVisible}
        />
      )}

      {/* Sidebar - Only show when authenticated */}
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

      {/* Sidebar Overlay - Only show when authenticated and sidebar is visible */}
      {isAuthenticated && sidebarVisible && (
        <div
          className="fixed inset-0 bg-black bg-opacity-20 z-40"
          onClick={() => setSidebarVisible(false)}
        />
      )}

      {/* Main Content */}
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
            {/* Header - positioned absolutely for landing view */}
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

      {/* Global Auth Modal */}
      <AuthModal
        isOpen={showAuthModal}
        onClose={() => setShowAuthModal(false)}
      />
    </>
  );
}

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
      memoryLogInterval={30000} // 30 seconds
    >
      <Router>
        <AppContent />
      </Router>
    </PerformanceTrackerWrapper>
  );
}

export default App;
