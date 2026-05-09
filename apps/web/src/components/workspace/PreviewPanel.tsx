import React, { useState, useMemo, useCallback, useRef, useEffect } from 'react';
import { SiteMap } from '@/types';
import { ExternalLink, Download, Globe, Maximize2, Minimize2, RotateCcw } from 'lucide-react';
import { StaticSiteService } from '@/services/core/generation';
import { useAppStore } from '@/store';

interface PreviewPanelProps {
  siteMap: SiteMap;
  onDownload?: () => void;
  onDeploy?: () => void;
  onFullscreen?: () => void;
}

export function PreviewPanel({ siteMap, onDownload, onDeploy, onFullscreen }: PreviewPanelProps) {
  const [currentUrl, setCurrentUrl] = useState('/');
  const [inputValue, setInputValue] = useState('/');
  const iframeRef = useRef<HTMLIFrameElement>(null);
  const lastManualUrlRef = useRef('/');

  // Get site files and progress state from store
  const siteFiles = useAppStore((state) => state.siteFiles);
  const isGeneratingSite = useAppStore((state) => state.isGeneratingSite);
  const isEditing = useAppStore((state) => state.isEditing);
  const siteProgress = useAppStore((state) => state.siteProgress);
  const isFullscreen = useAppStore((state) => state.isFullscreen);

  // Check if any operations are in progress
  const isOperationInProgress = isGeneratingSite || isEditing || siteProgress.stage !== 'complete';

  // Find current page based on URL
  const currentPage = useMemo(() => {
    return siteMap.pages.find((p) => p.url === currentUrl) || siteMap.pages[0];
  }, [siteMap.pages, currentUrl]);

  // Generate the iframe source URL for the local server
  const iframeSrc = useMemo(() => {
    const baseUrl = 'http://localhost:5001';
    return `${baseUrl}${currentUrl}`;
  }, [currentUrl]);

  // Handle URL input changes
  const handleUrlChange = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    setInputValue(e.target.value);
  }, []);

  // Handle Enter key press
  const handleUrlKeyPress = useCallback(
    (e: React.KeyboardEvent<HTMLInputElement>) => {
      if (e.key === 'Enter') {
        const inputUrl = e.currentTarget.value;

        // Validate if the URL exists in our site map
        const pageExists = siteMap.pages.some((p) => p.url === inputUrl);

        if (pageExists) {
          lastManualUrlRef.current = inputUrl; // Track manual navigation
          setCurrentUrl(inputUrl);
          setInputValue(inputUrl);
        } else {
          // If URL doesn't exist, revert to current URL
          setInputValue(currentUrl);

          // Show available routes in console for developer feedback
          console.log(
            'Available routes:',
            siteMap.pages.map((p) => p.url)
          );
        }
      }
    },
    [currentUrl, siteMap.pages]
  );

  // Handle refresh button click
  const handleRefresh = useCallback(() => {
    if (iframeRef.current) {
      // Force iframe to reload by setting the src again
      iframeRef.current.src = iframeSrc;
    }
  }, [iframeSrc]);

  // Sync files to local server when site data changes
  useEffect(() => {
    if (siteFiles && siteMap) {
      try {
        const payload = StaticSiteService.generateSitePayload(siteMap, siteFiles);
        StaticSiteService.sendToPreviewServer(payload).then((result) => {
          if (result.success) {
            console.log('Site synced to preview server');
            // Refresh iframe after successful sync
            if (iframeRef.current) {
              iframeRef.current.src = iframeSrc;
            }
          } else {
            console.warn('Failed to sync site to preview server:', result.error);
          }
        });
      } catch (error) {
        console.warn('Background sync failed:', error);
      }
    }
  }, [siteFiles, siteMap, iframeSrc]);

  // Handle download
  const handleDownload = useCallback(() => {
    if (onDownload) {
      onDownload();
    } else {
      // Fallback download - just trigger the passed download function
      console.log('Download triggered for current page:', currentPage?.title);
    }
  }, [onDownload, currentPage]);

  // Handle deploy
  const handleDeploy = useCallback(() => {
    if (onDeploy) {
      onDeploy();
    }
  }, [onDeploy]);

  // Handle fullscreen toggle
  const handleFullscreen = useCallback(() => {
    if (onFullscreen) {
      onFullscreen();
    }
  }, [onFullscreen]);

  // Handle navigation messages from iframe (server-injected script)
  useEffect(() => {
    const handleMessage = (event: MessageEvent) => {
      if (event.data.type === 'navigate' && event.data.url) {
        const newUrl = event.data.url;
        console.log('Navigation detected:', newUrl);
        // Only update UI state, don't change currentUrl to avoid triggering effects
        setInputValue(newUrl);
      }
    };

    window.addEventListener('message', handleMessage);
    return () => window.removeEventListener('message', handleMessage);
  }, []);

  // Update iframe src only when URL changes from manual input
  useEffect(() => {
    if (iframeRef.current && currentUrl === lastManualUrlRef.current) {
      iframeRef.current.src = iframeSrc;
    }
  }, [iframeSrc, currentUrl]);

  // Sync input value with current URL for manual updates only
  useEffect(() => {
    setInputValue(currentUrl);
  }, [currentUrl]);

  return (
    <div className="h-full flex flex-col">
      {/* Minimal Browser-like Address Bar */}
      <div className="bg-onyx-bg-secondary border-b border-onyx-border p-3">
        <div className="flex items-center gap-3">
          {/* Refresh button */}
          <button
            onClick={handleRefresh}
            className="p-1.5 text-onyx-text-disabled hover:text-onyx-text-secondary transition-colors rounded hover:bg-onyx-bg-primary"
            title="Refresh"
          >
            <RotateCcw className="w-4 h-4" />
          </button>

          {/* URL Input Field with Online Status Badge - takes most space */}
          <div className="flex-1 relative">
            {/* Online Status Badge with Pulsing Dot */}
            <div className="absolute left-2 top-1/2 transform -translate-y-1/2 z-10 flex items-center gap-1.5 bg-green-500 text-white px-2.5 py-1 rounded-full text-xs font-semibold shadow-sm">
              {/* Pulsing Dot */}
              <div className="relative">
                <div className="w-1.5 h-1.5 bg-white rounded-full"></div>
                <div className="absolute inset-0 w-1.5 h-1.5 bg-white rounded-full animate-ping opacity-75"></div>
              </div>
              <span>5001</span>
            </div>

            <input
              type="text"
              value={inputValue}
              onChange={handleUrlChange}
              onKeyPress={handleUrlKeyPress}
              placeholder="/"
              className="w-full pl-20 pr-4 py-2 bg-white border border-gray-300 rounded-full text-sm text-gray-700 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500 font-mono shadow-sm"
            />
          </div>

          {/* Tool buttons aligned to the right - Disabled during operations */}
          <div className="flex items-center gap-1">
            {/* Open in new tab - Simple anchor tag */}
            <a
              href={isOperationInProgress ? undefined : 'http://localhost:5001/'}
              target="_blank"
              rel="noopener noreferrer"
              className={`p-1.5 transition-colors rounded inline-flex items-center justify-center ${
                isOperationInProgress
                  ? 'text-gray-400 cursor-not-allowed'
                  : 'text-onyx-text-secondary hover:text-onyx-text-primary hover:bg-onyx-bg-primary'
              }`}
              title="Open in new tab"
              onClick={isOperationInProgress ? (e) => e.preventDefault() : undefined}
            >
              <ExternalLink className="w-4 h-4" />
            </a>

            {/* Download */}
            <button
              onClick={isOperationInProgress ? undefined : handleDownload}
              disabled={isOperationInProgress}
              className={`p-1.5 rounded transition-colors ${
                isOperationInProgress
                  ? 'text-gray-400 cursor-not-allowed'
                  : 'text-onyx-text-secondary hover:text-onyx-text-primary hover:bg-onyx-bg-primary'
              }`}
              title="Download Project"
            >
              <Download className="w-4 h-4" />
            </button>

            {/* Deploy */}
            <button
              onClick={isOperationInProgress ? undefined : handleDeploy}
              disabled={isOperationInProgress}
              className={`p-1.5 rounded transition-colors ${
                isOperationInProgress
                  ? 'text-gray-400 cursor-not-allowed'
                  : 'text-onyx-text-secondary hover:text-onyx-text-primary hover:bg-onyx-bg-primary'
              }`}
              title="Deploy"
            >
              <Globe className="w-4 h-4" />
            </button>

            {/* Fullscreen */}
            <button
              onClick={isOperationInProgress ? undefined : handleFullscreen}
              disabled={isOperationInProgress}
              className={`p-1.5 rounded transition-colors ${
                isOperationInProgress
                  ? 'text-gray-400 cursor-not-allowed'
                  : 'text-onyx-text-secondary hover:text-onyx-text-primary hover:bg-onyx-bg-primary'
              }`}
              title={isFullscreen ? 'Exit Fullscreen' : 'Enter fullscreen'}
            >
              {isFullscreen ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
            </button>
          </div>
        </div>
      </div>

      {/* Preview Frame */}
      <div className="flex-1 bg-white">
        <iframe
          ref={iframeRef}
          src={iframeSrc}
          className="w-full h-full border-0"
          title={`Preview of ${currentPage?.title || 'Page'}`}
          sandbox="allow-scripts allow-same-origin allow-forms allow-popups"
        />
      </div>
    </div>
  );
}
