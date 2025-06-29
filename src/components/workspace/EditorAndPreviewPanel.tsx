import React, { memo, useCallback } from 'react';
import { EditorPanel } from './EditorPanel';
import { useAppStore } from '../../store';
import { Eye, Code, Maximize2, PanelLeftClose, PanelLeft } from 'lucide-react';
import { buildZip } from '../../utils/buildZip';
import { EnhancedPerformanceTracker } from '../common/PerformanceTracker';

interface EditorAndPreviewPanelProps {
  isCodeEditorCollapsed?: boolean;
  onToggleCodeEditor?: () => void;
  onDeploy?: () => void;
}

export const EditorAndPreviewPanel = memo(function EditorAndPreviewPanel({
  isCodeEditorCollapsed = false,
  onToggleCodeEditor,
  onDeploy
}: EditorAndPreviewPanelProps) {
  const { 
    viewMode, 
    isFullscreen, 
    setViewMode,
    setFullscreen,
    siteMap,
    siteFiles
  } = useAppStore();

  const handleDownloadFiles = useCallback(async () => {
    try {
      await EnhancedPerformanceTracker.measureAsync('file-download', async () => {
        if (siteFiles) {
          // Handle site download
          const zipFiles = {
            html: Object.values(siteFiles.pages)[0]?.html || '', // Use first page as main
            css: siteFiles.globalStyles,
            js: siteFiles.globalScripts
          };
          
          const zipBlob = await buildZip(zipFiles);
          
          const url = URL.createObjectURL(zipBlob);
          const a = document.createElement('a');
          a.href = url;
          a.download = `${siteMap?.siteName?.toLowerCase().replace(/\s+/g, '-') || 'onyx-website'}.zip`;
          document.body.appendChild(a);
          a.click();
          document.body.removeChild(a);
          URL.revokeObjectURL(url);
        }
      });
    } catch (error) {
      console.error('Error creating zip file:', error);
    }
  }, [siteFiles, siteMap]);

  const handlePopOutPreview = useCallback(() => {
    if (siteFiles) {
      // For sites, open the home page with proper styling
      const homePage = Object.values(siteFiles.pages)[0];
      if (homePage) {
        EnhancedPerformanceTracker.measureSync('site-preview-popout', () => {
          const htmlContent = `<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>${siteMap?.siteName || 'Generated Website'}</title>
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
        ${siteFiles.globalStyles || ''}
    </style>
</head>
<body>
    ${homePage.html}
    <script>
        // Global scripts
        ${siteFiles.globalScripts || ''}
    </script>
</body>
</html>`;

          const newWindow = window.open('', '_blank', 'width=1200,height=800,scrollbars=yes,resizable=yes');
          if (newWindow) {
            newWindow.document.open();
            newWindow.document.write(htmlContent);
            newWindow.document.close();
            newWindow.document.title = siteMap?.siteName || 'Generated Website';
          }
        });
      }
    }
  }, [siteFiles, siteMap]);

  const handleDeployToNetlify = useCallback(() => {
    if (onDeploy) {
      onDeploy();
    }
  }, [onDeploy]);

  // Memoized view mode handlers
  const handlePreviewMode = useCallback(() => setViewMode('preview'), [setViewMode]);
  const handleCodeMode = useCallback(() => setViewMode('code'), [setViewMode]);
  const handleFullscreenToggle = useCallback(() => setFullscreen(!isFullscreen), [isFullscreen, setFullscreen]);

  // Only show if we have a site map (multi-page project)
  if (!siteMap) {
    return (
      <div className="h-full flex items-center justify-center">
        <div className="text-center text-onyx-text-secondary">
          <div className="w-16 h-16 bg-onyx-bg-primary rounded-xl mx-auto mb-4 flex items-center justify-center border border-onyx-border">
            <span className="text-2xl">⚡</span>
          </div>
          <p className="text-lg font-medium mb-2 text-onyx-text-primary">Ready to generate</p>
          <p className="text-sm">Your code and preview will appear here</p>
        </div>
      </div>
    );
  }

  return (
    <div className={`h-full flex flex-col ${isFullscreen ? 'fixed inset-0 z-50 bg-onyx-bg-primary' : ''}`}>
      {/* Header with controls */}
      <div className="bg-onyx-surface border-b border-onyx-border px-4 py-2 flex items-center justify-between flex-shrink-0">
        <div className="flex items-center gap-4">
          {/* Editor Toggle - moved to left */}
          {onToggleCodeEditor && !isFullscreen && (
            <button
              onClick={onToggleCodeEditor}
              className="p-1.5 text-onyx-text-secondary hover:text-onyx-text-primary hover:bg-onyx-bg-secondary rounded transition-colors"
              title={isCodeEditorCollapsed ? "Show code editor" : "Hide code editor"}
            >
              {isCodeEditorCollapsed ? (
                <PanelLeft className="w-4 h-4" />
              ) : (
                <PanelLeftClose className="w-4 h-4" />
              )}
            </button>
          )}
          
          {/* View Mode Toggle */}
          <div className="flex items-center bg-onyx-bg-secondary rounded-md p-0.5">
            <button
              onClick={handlePreviewMode}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded text-xs font-medium transition-all ${
                viewMode === 'preview'
                  ? 'bg-onyx-surface text-onyx-text-primary shadow-sm'
                  : 'text-onyx-text-secondary hover:text-onyx-text-primary'
              }`}
            >
              <Eye className="w-3.5 h-3.5" />
              Preview
            </button>
            <button
              onClick={handleCodeMode}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded text-xs font-medium transition-all ${
                viewMode === 'code'
                  ? 'bg-onyx-surface text-onyx-text-primary shadow-sm'
                  : 'text-onyx-text-secondary hover:text-onyx-text-primary'
              }`}
            >
              <Code className="w-3.5 h-3.5" />
              Code
            </button>
          </div>
        </div>
        
        <div className="flex items-center gap-1">
          {/* Fullscreen Toggle */}
          <button
            onClick={handleFullscreenToggle}
            className="p-1.5 text-onyx-text-secondary hover:text-onyx-text-primary hover:bg-onyx-bg-secondary rounded transition-colors"
            title={isFullscreen ? "Exit fullscreen" : "Enter fullscreen"}
          >
            <Maximize2 className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Content Area */}
      <div className="flex-1 min-h-0 overflow-hidden">
        <EditorPanel 
          siteMap={siteMap} 
          onPopOut={handlePopOutPreview}
          onDownload={handleDownloadFiles}
          onDeploy={handleDeployToNetlify}
          onFullscreen={handleFullscreenToggle}
        />
      </div>
    </div>
  );
});
