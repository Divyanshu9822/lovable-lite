import React, { useState, useMemo, useCallback, useRef, useEffect } from 'react';
import { SiteMap } from '../types';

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
          {/* Refresh button (visual only) */}
          <button className="p-1 text-onyx-text-disabled hover:text-onyx-text-secondary transition-colors">
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
            </svg>
          </button>
          
          {/* URL Input Field */}
          <div className="flex-1">
            <input
              type="text"
              value={inputValue}
              onChange={handleUrlChange}
              onKeyPress={handleUrlKeyPress}
              placeholder="localhost:5173"
              className="w-full px-4 py-2 bg-white border border-gray-300 rounded-lg text-sm text-gray-700 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500 font-mono shadow-sm"
            />
          </div>
          
          {/* Security indicator (visual only) */}
          <div className="flex items-center gap-1 text-onyx-text-disabled">
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
            </svg>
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