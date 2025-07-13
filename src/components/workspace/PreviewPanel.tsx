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

  // Generate preview content for the current page with proper navigation
  const previewContent = useMemo(() => {
    if (!currentPage || !currentPage.sections) return '';

    // Collect all CSS from all pages for complete styling
    const allPageStyles = siteMap.pages
      .flatMap((page) => page.sections?.map((s) => s.css || '') || [])
      .join('\n');

    // Collect all JS from all pages for complete functionality
    const allPageScripts = siteMap.pages
      .flatMap((page) => page.sections?.map((s) => s.js || '') || [])
      .join('\n');

    const html = `<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>${currentPage.title} - ${siteMap.siteName}</title>
    <style>
        /* Global Styles */
        * {
            margin: 0;
            padding: 0;
            box-sizing: border-box;
        }

        body {
            font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif;
            line-height: 1.6;
            color: #333;
        }

        /* Shared Navbar Styles */
        ${siteMap.sharedNavbar?.css || ''}

        /* Shared Footer Styles */
        ${siteMap.sharedFooter?.css || ''}

        /* Site-wide styles */
        ${siteMap.globalStyles || ''}

        /* All page styles for complete styling */
        ${allPageStyles}
    </style>
</head>
<body>
    <!-- SHARED NAVBAR -->
    ${siteMap.sharedNavbar?.html || ''}
    
    <!-- PAGE CONTENT -->
    ${currentPage.sections?.map((s) => s.html).join('\n') || ''}
    
    <!-- SHARED FOOTER -->
    ${siteMap.sharedFooter?.html || ''}
    
    <script>
        // Handle navigation clicks for proper routing within preview
        document.addEventListener('click', function(e) {
            if (e.target.tagName === 'A' && e.target.href) {
                e.preventDefault();
                const url = new URL(e.target.href);
                let pathname = url.pathname;
                
                // Convert file-based URLs to route-based URLs
                if (pathname.endsWith('.html')) {
                    if (pathname === '/index.html') {
                        pathname = '/';
                    } else {
                        pathname = '/' + pathname.replace('.html', '');
                    }
                }
                
                // Check if this is a valid page in our site
                const validPages = ${JSON.stringify(siteMap.pages.map((p) => p.url))};
                if (validPages.includes(pathname)) {
                    // Post message to parent window to update URL
                    window.parent.postMessage({
                        type: 'navigate',
                        url: pathname
                    }, '*');
                } else {
                    // For external links, open in new tab
                    window.open(e.target.href, '_blank');
                }
            }
        });
        
        // Shared Navbar Scripts
        ${siteMap.sharedNavbar?.js || ''}
        
        // Shared Footer Scripts
        ${siteMap.sharedFooter?.js || ''}
        
        // Global scripts
        ${siteMap.globalScripts || ''}
        
        // All page scripts for complete functionality
        ${allPageScripts}
    </script>
</body>
</html>`;

    return html;
  }, [currentPage, siteMap]);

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
      const iframe = iframeRef.current;
      const doc = iframe.contentDocument || iframe.contentWindow?.document;

      if (doc) {
        doc.open();
        doc.write(previewContent);
        doc.close();
      }
    }
  }, [previewContent]);

  // Sync files when page loads (via auto-sync)
  useEffect(() => {
    if (siteFiles && siteMap) {
      try {
        const payload = StaticSiteService.generateSitePayload(siteMap, siteFiles);
        StaticSiteService.sendToPreviewServer(payload);
      } catch (error) {
        console.warn('Background sync failed:', error);
      }
    }
  }, [siteFiles, siteMap]);

  // Handle download
  const handleDownload = useCallback(() => {
    if (onDownload) {
      onDownload();
    } else {
      // Create a simple ZIP-like structure for download
      const zipContent = `data:text/html;charset=utf-8,${encodeURIComponent(previewContent)}`;
      const link = document.createElement('a');
      link.href = zipContent;
      link.download = `${currentPage?.title?.toLowerCase().replace(/\s+/g, '-') || 'page'}.html`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
    }
  }, [onDownload, previewContent, currentPage]);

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

  // Handle navigation messages from iframe
  useEffect(() => {
    const handleMessage = (event: MessageEvent) => {
      if (event.data.type === 'navigate') {
        const newUrl = event.data.url;
        setCurrentUrl(newUrl);
        setInputValue(newUrl);
      }
    };

    window.addEventListener('message', handleMessage);
    return () => window.removeEventListener('message', handleMessage);
  }, []);

  // Update iframe content when URL changes
  useEffect(() => {
    if (iframeRef.current && previewContent) {
      const iframe = iframeRef.current;
      const doc = iframe.contentDocument || iframe.contentWindow?.document;

      if (doc) {
        doc.open();
        doc.write(previewContent);
        doc.close();
      }
    }
  }, [previewContent]);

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

          {/* URL Input Field - takes most space */}
          <div className="flex-1">
            <input
              type="text"
              value={inputValue}
              onChange={handleUrlChange}
              onKeyPress={handleUrlKeyPress}
              placeholder="localhost:5173"
              className="w-full px-4 py-2 bg-white border border-gray-300 rounded-full text-sm text-gray-700 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500 font-mono shadow-sm"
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
          className="w-full h-full border-0"
          title={`Preview of ${currentPage?.title || 'Page'}`}
          sandbox="allow-scripts allow-same-origin"
        />
      </div>
    </div>
  );
}
