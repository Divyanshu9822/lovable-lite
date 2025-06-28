import React, { useState, useMemo, useCallback, useRef, useEffect } from 'react';
import { SiteMap } from '../types';
import { ExternalLink, Download, Globe, Maximize2, RotateCcw } from 'lucide-react';

interface MultiPagePreviewProps {
  siteMap: SiteMap;
  onPopOut?: () => void;
  onDownload?: () => void;
  onDeploy?: () => void;
  onFullscreen?: () => void;
}

export function MultiPagePreview({ 
  siteMap, 
  onPopOut, 
  onDownload, 
  onDeploy, 
  onFullscreen 
}: MultiPagePreviewProps) {
  const [currentUrl, setCurrentUrl] = useState('/');
  const [inputValue, setInputValue] = useState('/');
  const iframeRef = useRef<HTMLIFrameElement>(null);

  // Find current page based on URL
  const currentPage = useMemo(() => {
    return siteMap.pages.find(p => p.url === currentUrl) || siteMap.pages[0];
  }, [siteMap.pages, currentUrl]);

  // Generate preview content for the current page
  const previewContent = useMemo(() => {
    if (!currentPage || !currentPage.sections) return '';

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

        /* Site-wide styles */
        ${siteMap.globalStyles || ''}

        /* Page-specific styles */
        ${currentPage.sections.map(s => s.css || '').join('\n')}
    </style>
</head>
<body>
    ${currentPage.sections.map(s => s.html).join('\n')}
    
    <script>
        // Handle navigation clicks for file-based routing
        document.addEventListener('click', function(e) {
            if (e.target.tagName === 'A' && e.target.href) {
                e.preventDefault();
                const url = new URL(e.target.href);
                const pathname = url.pathname;
                
                // Post message to parent window to update URL
                window.parent.postMessage({
                    type: 'navigate',
                    url: pathname
                }, '*');
            }
        });
        
        // Global scripts
        ${siteMap.globalScripts || ''}
        
        // Page-specific scripts
        ${currentPage.sections.map(s => s.js || '').join('\n')}
    </script>
</body>
</html>`;

    return html;
  }, [currentPage, siteMap, currentUrl]);

  // Handle URL input changes
  const handleUrlChange = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    setInputValue(e.target.value);
  }, []);

  // Handle Enter key press
  const handleUrlKeyPress = useCallback((e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      const inputUrl = e.currentTarget.value;
      
      // Validate if the URL exists in our site map
      const pageExists = siteMap.pages.some(p => p.url === inputUrl);
      
      if (pageExists) {
        setCurrentUrl(inputUrl);
        setInputValue(inputUrl);
      } else {
        // If URL doesn't exist, revert to current URL
        setInputValue(currentUrl);
        
        // Show available routes in console for developer feedback
        console.log('Available routes:', siteMap.pages.map(p => p.url));
      }
    }
  }, [currentUrl, siteMap.pages]);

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

  // Handle pop-out preview
  const handlePopOut = useCallback(() => {
    if (onPopOut) {
      onPopOut();
    } else {
      const newWindow = window.open('', '_blank', 'width=1200,height=800,scrollbars=yes,resizable=yes');
      if (newWindow) {
        newWindow.document.open();
        newWindow.document.write(previewContent);
        newWindow.document.close();
        newWindow.document.title = `${currentPage?.title} - ${siteMap.siteName}`;
      }
    }
  }, [onPopOut, previewContent, currentPage, siteMap]);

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
          
          {/* Tool buttons aligned to the right */}
          <div className="flex items-center gap-1">
            {/* Open in new tab */}
            <button
              onClick={handlePopOut}
              className="p-1.5 text-onyx-text-secondary hover:text-onyx-text-primary hover:bg-onyx-bg-primary rounded transition-colors"
              title="Open in new tab"
            >
              <ExternalLink className="w-4 h-4" />
            </button>

            {/* Download */}
            <button
              onClick={handleDownload}
              className="p-1.5 text-onyx-text-secondary hover:text-onyx-text-primary hover:bg-onyx-bg-primary rounded transition-colors"
              title="Download"
            >
              <Download className="w-4 h-4" />
            </button>

            {/* Deploy */}
            <button
              onClick={handleDeploy}
              className="p-1.5 text-onyx-text-secondary hover:text-onyx-text-primary hover:bg-onyx-bg-primary rounded transition-colors"
              title="Deploy to Netlify"
            >
              <Globe className="w-4 h-4" />
            </button>

            {/* Fullscreen */}
            <button
              onClick={handleFullscreen}
              className="p-1.5 text-onyx-text-secondary hover:text-onyx-text-primary hover:bg-onyx-bg-primary rounded transition-colors"
              title="Enter fullscreen"
            >
              <Maximize2 className="w-4 h-4" />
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