import React, { useEffect, memo, useCallback } from 'react';
import { FileEditor } from './FileEditor';
import { LivePreview } from './LivePreview';
import { MultiPageEditor } from './MultiPageEditor';
import { useAppStore } from '../store';
import { GeneratedFiles } from '../types';
import { Eye, Code, Download, ExternalLink, Globe, Loader2, Maximize2, PanelLeftClose, PanelLeft } from 'lucide-react';
import { buildZip } from '../utils/buildZip';
import { prepareFilesForExport, prepareFilesForPreview } from '../utils/previewUtils';
import { createMultiPageZipStructure } from '../utils/multiPageUtils';
import { EnhancedPerformanceTracker } from './common/PerformanceTracker';

interface EditorAndPreviewPanelProps {
  generatedFiles?: GeneratedFiles;
  isCodeEditorCollapsed?: boolean;
  onToggleCodeEditor?: () => void;
  onDeploy?: () => void;
  isDeploying?: boolean;
}

export const EditorAndPreviewPanel = memo(function EditorAndPreviewPanel({
  generatedFiles,
  isCodeEditorCollapsed = false,
  onToggleCodeEditor,
  onDeploy,
  isDeploying = false
}: EditorAndPreviewPanelProps) {
  const { 
    files, 
    activeFile, 
    viewMode, 
    isFullscreen, 
    updateFileContent, 
    setActiveFile, 
    loadGeneratedFiles,
    setViewMode,
    setFullscreen,
    
    // Multi-page state
    siteMap,
    multiPageFiles,
    isMultiPageProject
  } = useAppStore();

  useEffect(() => {
    if (generatedFiles && !isMultiPageProject()) {
      loadGeneratedFiles(generatedFiles);
    }
  }, [generatedFiles, loadGeneratedFiles, isMultiPageProject]);

  const handleDownloadFiles = useCallback(async () => {
    try {
      await EnhancedPerformanceTracker.measureAsync('file-download', async () => {
        if (isMultiPageProject() && multiPageFiles) {
          // Handle multi-page download
          const zipStructure = createMultiPageZipStructure(multiPageFiles);
          
          // Create a simple ZIP with all files
          const zipFiles = {
            html: Object.values(multiPageFiles.pages)[0]?.html || '', // Use first page as main
            css: multiPageFiles.globalStyles,
            js: multiPageFiles.globalScripts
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
        } else if (generatedFiles) {
          // Handle single-page download
          const cleanFiles = prepareFilesForExport(generatedFiles);
          
          const zipBlob = await buildZip({
            html: cleanFiles.html,
            css: cleanFiles.css,
            js: cleanFiles.js
          });
          
          const url = URL.createObjectURL(zipBlob);
          const a = document.createElement('a');
          a.href = url;
          a.download = 'onyx-landing-page.zip';
          document.body.appendChild(a);
          a.click();
          document.body.removeChild(a);
          URL.revokeObjectURL(url);
        }
      });
    } catch (error) {
      console.error('Error creating zip file:', error);
    }
  }, [generatedFiles, isMultiPageProject, multiPageFiles, siteMap]);

  const handlePopOutPreview = useCallback(() => {
    if (isMultiPageProject() && multiPageFiles) {
      // For multi-page, open the home page with proper styling
      const homePage = Object.values(multiPageFiles.pages)[0];
      if (homePage) {
        EnhancedPerformanceTracker.measureSync('multipage-preview-popout', () => {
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
        ${multiPageFiles.globalStyles || ''}
    </style>
</head>
<body>
    ${homePage.html}
    <script>
        // Global scripts
        ${multiPageFiles.globalScripts || ''}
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
    } else if (generatedFiles) {
      // Existing single-page logic
      EnhancedPerformanceTracker.measureSync('preview-popout', () => {
        const htmlFile = files.find(f => f.name === 'index.html');
        const cssFile = files.find(f => f.name === 'style.css');
        const jsFile = files.find(f => f.name === 'script.js');

        if (htmlFile) {
          const cleanFiles = prepareFilesForPreview({
            html: htmlFile.content,
            css: cssFile?.content || '',
            js: jsFile?.content || ''
          });
          
          let htmlContent = cleanFiles.html;
          
          htmlContent = htmlContent.replace(/<link[^>]*rel=["']stylesheet["'][^>]*>/gi, '');
          htmlContent = htmlContent.replace(/<link[^>]*href=["']style\.css["'][^>]*>/gi, '');
          htmlContent = htmlContent.replace(/<script[^>]*src=["']script\.js["'][^>]*><\/script>/gi, '');
          
          if (cleanFiles.css && cleanFiles.css.trim()) {
            const cssTag = `<style>${cleanFiles.css}</style>`;
            if (htmlContent.includes('</head>')) {
              htmlContent = htmlContent.replace('</head>', `  ${cssTag}\n</head>`);
            } else if (htmlContent.includes('<head>')) {
              htmlContent = htmlContent.replace('<head>', `<head>\n  ${cssTag}`);
            } else {
              htmlContent = htmlContent.replace('<html>', `<html>\n<head>\n  ${cssTag}\n</head>`);
            }
          }
          
          if (cleanFiles.js && cleanFiles.js.trim()) {
            const jsTag = `<script>${cleanFiles.js}</script>`;
            if (htmlContent.includes('</body>')) {
              htmlContent = htmlContent.replace('</body>', `  ${jsTag}\n</body>`);
            } else {
              htmlContent = htmlContent + `\n${jsTag}`;
            }
          }

          const newWindow = window.open('', '_blank', 'width=1200,height=800,scrollbars=yes,resizable=yes');
          if (newWindow) {
            newWindow.document.open();
            newWindow.document.write(htmlContent);
            newWindow.document.close();
            newWindow.document.title = 'Generated Website Preview';
          }
        }
      });
    }
  }, [generatedFiles, files, isMultiPageProject, multiPageFiles, siteMap]);

  const handleDeployToNetlify = useCallback(() => {
    if (onDeploy) {
      onDeploy();
    }
  }, [onDeploy]);

  // Memoized view mode handlers
  const handlePreviewMode = useCallback(() => setViewMode('preview'), [setViewMode]);
  const handleCodeMode = useCallback(() => setViewMode('code'), [setViewMode]);
  const handleFullscreenToggle = useCallback(() => setFullscreen(!isFullscreen), [isFullscreen, setFullscreen]);

  // Show multi-page editor if this is a multi-page project
  if (isMultiPageProject() && siteMap) {
    return (
      <div className={`h-full flex flex-col ${isFullscreen ? 'fixed inset-0 z-50 bg-onyx-bg-primary' : ''}`}>
        {/* Header with controls */}
        <div className="bg-onyx-surface border-b border-onyx-border px-4 py-2 flex items-center justify-between flex-shrink-0">
          <div className="flex items-center gap-4">
            {/* Website name - commented out as requested */}
            {/* <span className="text-sm font-medium text-onyx-text-primary">
              {siteMap.siteName} - Multi-Page Site
            </span> */}
            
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

            {/* Editor Toggle */}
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
          </div>
          
          <div className="flex items-center gap-1">
            {/* Open in new tab */}
            <button
              onClick={handlePopOutPreview}
              className="p-1.5 text-onyx-text-secondary hover:text-onyx-text-primary hover:bg-onyx-bg-secondary rounded transition-colors"
              title="Open in new tab"
            >
              <ExternalLink className="w-4 h-4" />
            </button>

            {/* Download */}
            <button
              onClick={handleDownloadFiles}
              className="p-1.5 text-onyx-text-secondary hover:text-onyx-text-primary hover:bg-onyx-bg-secondary rounded transition-colors"
              title="Download"
            >
              <Download className="w-4 h-4" />
            </button>

            {/* Deploy */}
            <button
              onClick={handleDeployToNetlify}
              disabled={isDeploying}
              className="flex items-center gap-1.5 px-3 py-1.5 bg-onyx-bg-secondary text-onyx-text-primary rounded text-xs font-medium hover:bg-onyx-border transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
              title="Deploy to Netlify"
            >
              {isDeploying ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Globe className="w-3.5 h-3.5" />
              )}
              {isDeploying ? 'Deploying...' : 'Deploy'}
            </button>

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

        {/* Content Area - conditionally render based on view mode */}
        <div className="flex-1 min-h-0 overflow-hidden">
          {viewMode === 'preview' ? (
            /* Preview Mode - Only show the preview */
            <MultiPageEditor siteMap={siteMap} />
          ) : (
            /* Code Mode - Show file explorer and code editor */
            <MultiPageEditor siteMap={siteMap} />
          )}
        </div>
      </div>
    );
  }

  // Original single-page editor
  return (
    <div className={`h-full flex flex-col ${isFullscreen ? 'fixed inset-0 z-50 bg-onyx-bg-primary' : ''}`}>
      {/* Header with controls */}
      <div className="bg-onyx-surface border-b border-onyx-border px-4 py-2 flex items-center justify-between flex-shrink-0">
        <div className="flex items-center gap-4">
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

          {/* Editor Toggle */}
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
        </div>
        
        <div className="flex items-center gap-1">
          {/* Open in new tab */}
          <button
            onClick={handlePopOutPreview}
            className="p-1.5 text-onyx-text-secondary hover:text-onyx-text-primary hover:bg-onyx-bg-secondary rounded transition-colors"
            title="Open in new tab"
          >
            <ExternalLink className="w-4 h-4" />
          </button>

          {/* Download */}
          <button
            onClick={handleDownloadFiles}
            className="p-1.5 text-onyx-text-secondary hover:text-onyx-text-primary hover:bg-onyx-bg-secondary rounded transition-colors"
            title="Download"
          >
            <Download className="w-4 h-4" />
          </button>

          {/* Deploy */}
          <button
            onClick={handleDeployToNetlify}
            disabled={isDeploying}
            className="flex items-center gap-1.5 px-3 py-1.5 bg-onyx-bg-secondary text-onyx-text-primary rounded text-xs font-medium hover:bg-onyx-border transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
            title="Deploy to Netlify"
          >
            {isDeploying ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Globe className="w-3.5 h-3.5" />
            )}
            {isDeploying ? 'Deploying...' : 'Deploy'}
          </button>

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
        {viewMode === 'preview' ? (
          <div className="h-full overflow-hidden">
            <LivePreview files={files} />
          </div>
        ) : (
          <div className="h-full overflow-hidden">
            <FileEditor
              files={files}
              activeFile={activeFile}
              onFileChange={updateFileContent}
              onActiveFileChange={setActiveFile}
            />
          </div>
        )}
      </div>
    </div>
  );
});