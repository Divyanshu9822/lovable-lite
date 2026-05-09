import { useRef, lazy } from 'react';
import { BrowserRouter as Router, Routes, Route, useLocation, useNavigate } from 'react-router-dom';
import { useAppStore } from '@/store';
import { Header, Sidebar, SidebarTrigger } from '@/components/layout';
import {
  LazyWrapper,
  PerformanceTrackerWrapper,
  EnhancedPerformanceTracker,
} from '@/components/common';
import {
  ENABLE_LAZY_LOADING,
  ENABLE_PERFORMANCE_TRACKING,
  ENABLE_MEMORY_LOGGING,
  LOG_TO_FILE,
} from '@/config/constants';

const LandingPage = lazy(() =>
  EnhancedPerformanceTracker.measureAsync('LandingPage-load', () =>
    import('@/pages/LandingPage').then((module) => ({ default: module.LandingPage }))
  )
);

const ProjectPage = lazy(() =>
  EnhancedPerformanceTracker.measureAsync('ProjectPage-load', () =>
    import('@/pages/ProjectPage').then((module) => ({ default: module.ProjectPage }))
  )
);

function AppContent() {
  const location = useLocation();
  const navigate = useNavigate();
  const sidebarTimeoutRef = useRef<NodeJS.Timeout | null>(null);

  const {
    sidebarVisible,
    setSidebarVisible,
    clearProject,
    clearChat,
    resetProgress,
    clearFiles,
    resetSiteState,
  } = useAppStore();

  const isWorkspaceView = location.pathname.startsWith('/project/');
  const currentProjectId = isWorkspaceView ? location.pathname.split('/')[2] : undefined;

  const handleNewChat = () => {
    const { setCreatingProject } = useAppStore.getState();
    clearChat();
    clearProject();
    resetProgress();
    clearFiles();
    resetSiteState();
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
      clearChat();
      clearProject();
      resetProgress();
      clearFiles();
      resetSiteState();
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

  return (
    <>
      <SidebarTrigger onToggle={setSidebarVisible} isVisible={sidebarVisible} />

      <Sidebar
        isVisible={sidebarVisible}
        onNewChat={handleNewChat}
        onSelectProject={handleSelectProject}
        currentProjectId={currentProjectId}
        onMouseEnter={handleSidebarMouseEnter}
        onMouseLeave={handleSidebarMouseLeave}
      />

      {sidebarVisible && (
        <div
          className="fixed inset-0 bg-black bg-opacity-20 z-40"
          onClick={() => setSidebarVisible(false)}
        />
      )}

      <Routes>
        <Route
          path="/"
          element={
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
                <Header onLogoClick={handleNewChat} showBorder={false} />
              </div>
              <LandingPage />
            </LazyWrapper>
          }
        />
        <Route
          path="/project/:projectId"
          element={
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
              <ProjectPage header={<Header onLogoClick={handleNewChat} showBorder={true} />} />
            </LazyWrapper>
          }
        />
      </Routes>
    </>
  );
}

function App() {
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
