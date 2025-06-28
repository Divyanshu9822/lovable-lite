import React, { useState, useMemo, useCallback, useRef, useEffect } from 'react';
import { SiteMap } from '../types';
import { ExternalLink, Download, Globe, Maximize2, RotateCcw } from 'lucide-react';

interface MultiPagePreviewProps {
  siteMap: SiteMap;
}

export function MultiPagePreview({ siteMap }: MultiPagePreviewProps) {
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

    // Create navigation links for all pages
    const navigationLinks = siteMap.pages.map(page => {
      const isActive = page.url === currentUrl;
      return `<a href="${page.url}" ${isActive ? 'class="active-nav"' : ''}>${page.title}</a>`;
    }).join(' | ');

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

        /* Navigation styles for preview */
        .preview-nav {
            position: fixed;
            top: 0;
            left: 0;
            right: 0;
            background: rgba(255, 255, 255, 0.95);
            backdrop-filter: blur(10px);
            padding: 10px 20px;
            border-bottom: 1px solid #e0e0e0;
            z-index: 1000;
            font-size: 14px;
        }
        
        .preview-nav a {
            color: #666;
            text-decoration: none;
            margin: 0 10px;
            padding: 5px 10px;
            border-radius: 4px;
            transition: all 0.2s;
        }
        
        .preview-nav a:hover {
            background: #f0f0f0;
            color: #333;
        }
        
        .preview-nav a.active-nav {
            background: #007acc;
            color: white;
        }
        
        /* Add top margin to body content to account for fixed nav */
        body > *:first-child {
            margin-top: 50px;
        }

        /* Site-wide styles */
        ${siteMap.globalStyles || ''}

        /* Page-specific styles */
        ${currentPage.sections.map(s => s.css || '').join('\n')}
    </style>
</head>
<body>
    <nav class="preview-nav">
        ${navigationLinks}
    </nav>
    
    ${currentPage.sections.map(s => s.html).join('\n')}
    
    <script>
        // Handle navigation clicks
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
    const newWindow = window.open('', '_blank', 'width=1200,height=800,scrollbars=yes,resizable=yes');
    if (newWindow) {
      newWindow.document.open();
      newWindow.document.write(previewContent);
      newWindow.document.close();
      newWindow.document.title = `${currentPage?.title} - ${siteMap.siteName}`;
    }
  }, [previewContent, currentPage, siteMap]);

  // Handle download
  const handleDownload = useCallback(() => {
    // Create a simple ZIP-like structure for download
    const zipContent = `data:text/html;charset=utf-8,${encodeURIComponent(previewContent)}`;
    const link = document.createElement('a');
    link.href = zipContent;
    link.download = `${currentPage?.title?.toLowerCase().replace(/\s+/g, '-') || 'page'}.html`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  }, [previewContent, currentPage]);

  // Handle deploy (placeholder)
  const handleDeploy = useCallback(() => {
    console.log('Deploy functionality would be implemented here');
  }, []);

  // Handle fullscreen toggle (placeholder)
  const handleFullscreen = useCallback(() => {
    console.log('Fullscreen functionality would be implemented here');
  }, []);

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
              title="Deploy"
            >
              <Globe className="w-4 h-4" />
            </button>

            {/* Fullscreen */}
            <button
              onClick={handleFullscreen}
              className="p-1.5 text-onyx-text-secondary hover:text-onyx-text-primary hover:bg-onyx-bg-primary rounded transition-colors"
              title="Fullscreen"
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