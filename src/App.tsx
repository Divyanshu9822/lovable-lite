import React, { useEffect, useRef } from 'react';
import { BrowserRouter as Router, Routes, Route, useLocation, useNavigate } from 'react-router-dom';
import { useAppStore } from './store';
import { useAuthNavigation } from './hooks/useAuthNavigation';
import { Header } from './components/common/Header';
import { Sidebar } from './components/common/Sidebar';
import { SidebarTrigger } from './components/common/SidebarTrigger';
import { AuthModal } from './components/common/AuthModal';
import { LandingPage } from './pages/LandingPage';
import { ProjectPage } from './pages/ProjectPage';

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
          <>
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
          </>
        } />
        <Route path="/project/:projectId" element={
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
    const cleanup = initializeAuth();
    return cleanup;
  }, [initializeAuth]);

  return (
    <Router>
      <AppContent />
    </Router>
  );
}

export default App;
