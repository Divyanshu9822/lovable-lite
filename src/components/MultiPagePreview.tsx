import React, { useState, useMemo } from 'react';
import { SiteMap } from '../types/multipage';
import { useAppStore } from '../store';

interface MultiPagePreviewProps {
  siteMap: SiteMap;
}

export function MultiPagePreview({ siteMap }: MultiPagePreviewProps) {
  const { currentPageId, setCurrentPage } = useAppStore();
  const [previewPage, setPreviewPage] = useState(currentPageId || siteMap.pages[0]?.id);

  const currentPage = useMemo(() => {
    return siteMap.pages.find(p => p.id === previewPage) || siteMap.pages[0];
  }, [siteMap.pages, previewPage]);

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
        // Global scripts
        ${siteMap.globalScripts || ''}
        
        // Page-specific scripts
        ${currentPage.sections.map(s => s.js || '').join('\n')}
    </script>
</body>
</html>`;

    return html;
  }, [currentPage, siteMap]);

  const handlePageChange = (pageId: string) => {
    setPreviewPage(pageId);
    setCurrentPage(pageId);
  };

  return (
    <div className="h-full flex flex-col">
      {/* Page Selector */}
      <div className="bg-onyx-bg-secondary border-b border-onyx-border p-3">
        <div className="flex items-center gap-2">
          <span className="text-sm font-medium text-onyx-text-primary">Preview:</span>
          <select
            value={previewPage}
            onChange={(e) => handlePageChange(e.target.value)}
            className="px-3 py-1 bg-onyx-surface border border-onyx-border rounded text-sm text-onyx-text-primary focus:outline-none focus:ring-2 focus:ring-onyx-highlight"
          >
            {siteMap.pages.map(page => (
              <option key={page.id} value={page.id}>
                {page.title} ({page.url})
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Preview Frame */}
      <div className="flex-1 bg-onyx-bg-primary">
        <iframe
          srcDoc={previewContent}
          className="w-full h-full border-0"
          title={`Preview of ${currentPage?.title || 'Page'}`}
          sandbox="allow-scripts allow-same-origin"
        />
      </div>
    </div>
  );
}