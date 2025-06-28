import React, { useState, useMemo, useCallback, useRef, useEffect } from 'react';
import { SiteMap } from '../types';

interface MultiPagePreviewProps {
  siteMap: SiteMap;
}

export function MultiPagePreview({ siteMap }: MultiPagePreviewProps) {
  const [currentUrl, setCurrentUrl] = useState('/');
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
    const newUrl = e.target.value;
    setCurrentUrl(newUrl);
  }, []);

  // Handle Enter key press
  const handleUrlKeyPress = useCallback((e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      const inputUrl = e.currentTarget.value;
      
      // Validate if the URL exists in our site map
      const pageExists = siteMap.pages.some(p => p.url === inputUrl);
      
      if (pageExists) {
        setCurrentUrl(inputUrl);
      } else {
        // If URL doesn't exist, revert to current URL
        e.currentTarget.value = currentUrl;
        
        // Show available routes in console for developer feedback
        console.log('Available routes:', siteMap.pages.map(p => p.url));
      }
    }
  }, [currentUrl, siteMap.pages]);

  // Handle navigation messages from iframe
  useEffect(() => {
    const handleMessage = (event: MessageEvent) => {
      if (event.data.type === 'navigate') {
        const newUrl = event.data.url;
        setCurrentUrl(newUrl);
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
      {/* URL Input Bar */}
      <div className="bg-onyx-bg-secondary border-b border-onyx-border p-3">
        <div className="flex items-center gap-3">
          <span className="text-sm font-medium text-onyx-text-primary">URL:</span>
          <div className="flex-1 relative">
            <input
              type="text"
              value={currentUrl}
              onChange={handleUrlChange}
              onKeyPress={handleUrlKeyPress}
              placeholder="Enter route (e.g., /, /about, /contact)"
              className="w-full px-3 py-2 bg-onyx-surface border border-onyx-border rounded text-sm text-onyx-text-primary focus:outline-none focus:ring-2 focus:ring-onyx-highlight font-mono"
            />
            <div className="absolute right-2 top-1/2 transform -translate-y-1/2 text-xs text-onyx-text-disabled">
              Press Enter
            </div>
          </div>
          <div className="text-xs text-onyx-text-secondary">
            {currentPage?.title || 'Page not found'}
          </div>
        </div>
        
        {/* Quick navigation buttons */}
        <div className="flex items-center gap-2 mt-2">
          <span className="text-xs text-onyx-text-secondary">Quick nav:</span>
          {siteMap.pages.map(page => (
            <button
              key={page.id}
              onClick={() => setCurrentUrl(page.url)}
              className={`px-2 py-1 text-xs rounded transition-colors ${
                currentUrl === page.url
                  ? 'bg-onyx-primary text-white'
                  : 'bg-onyx-surface text-onyx-text-secondary hover:text-onyx-text-primary hover:bg-onyx-bg-secondary'
              }`}
            >
              {page.url === '/' ? 'Home' : page.url.replace('/', '')}
            </button>
          ))}
        </div>
      </div>

      {/* Preview Frame */}
      <div className="flex-1 bg-onyx-bg-primary">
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