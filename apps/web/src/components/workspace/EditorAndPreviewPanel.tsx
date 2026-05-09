import React, { useCallback, useMemo } from 'react';
import { FileExplorer } from '@/components/workspace/FileExplorer';
import { PreviewPanel } from '@/components/workspace/PreviewPanel';
import { CodeEditor } from '@/components/workspace/CodeEditor';
import { useAppStore } from '@/store';
import { SiteMap } from '@/types';
import { FileText, Palette, Code } from 'lucide-react';

interface EditorAndPreviewPanelProps {
  siteMap: SiteMap;
  onPopOut?: () => void;
  onDownload?: () => void;
  onDeploy?: () => void;
  onFullscreen?: () => void;
}

const FILE_ICONS = {
  'global-css': Palette,
  'global-js': Code,
  html: FileText,
} as const;

const FILE_COLORS = {
  'global-css': 'text-blue-400',
  'global-js': 'text-yellow-400',
  html: 'text-orange-400',
} as const;

export function EditorAndPreviewPanel({
  siteMap,
  onPopOut,
  onDownload,
  onDeploy,
  onFullscreen,
}: EditorAndPreviewPanelProps) {
  const { selectedFile, viewMode, setSelectedFile, siteFiles } = useAppStore();

  const handleFileSelect = useCallback(
    (fileType: string, pageId?: string) => {
      setSelectedFile(fileType, pageId);
    },
    [setSelectedFile]
  );

  const handleCodeUpdate = useCallback(
    (newCode: string) => {
      if (!selectedFile) return;

      // For now, we'll handle updates through the store
      // In a full implementation, you'd want to update specific sections or page content
      console.log('Code update for site:', selectedFile, newCode);
    },
    [selectedFile]
  );

  const editorContent = useMemo(() => {
    if (!selectedFile || !siteFiles) return '';

    if (selectedFile.type === 'global-css') {
      return siteFiles.globalStyles || '';
    } else if (selectedFile.type === 'global-js') {
      return siteFiles.globalScripts || '';
    } else if (selectedFile.pageId && selectedFile.type === 'html') {
      const pageFiles = siteFiles.pages[selectedFile.pageId];
      return pageFiles?.html || '';
    }
    return '';
  }, [selectedFile, siteFiles]);

  const editorLanguage = useMemo(() => {
    if (!selectedFile) return 'text';

    if (selectedFile.type === 'global-css' || selectedFile.type === 'css') return 'css';
    if (selectedFile.type === 'global-js' || selectedFile.type === 'js') return 'javascript';
    if (selectedFile.type === 'html') return 'html';
    return 'text';
  }, [selectedFile]);

  const fileName = useMemo(() => {
    if (!selectedFile) return 'untitled';

    if (selectedFile.type === 'global-css') return 'style.css';
    if (selectedFile.type === 'global-js') return 'script.js';

    if (selectedFile.pageId) {
      const page = siteMap.pages.find((p) => p.id === selectedFile.pageId);
      if (page) {
        const baseName = page.url === '/' ? 'index' : page.url.replace('/', '');
        if (selectedFile.type === 'html') return `${baseName}.html`;
      }
    }

    return 'untitled';
  }, [selectedFile, siteMap]);

  const getFileIcon = () => {
    if (!selectedFile) return FileText;

    if (selectedFile.type === 'global-css') return FILE_ICONS['global-css'];
    if (selectedFile.type === 'global-js') return FILE_ICONS['global-js'];
    if (selectedFile.type === 'html') return FILE_ICONS['html'];

    return FileText;
  };

  const getFileColor = () => {
    if (!selectedFile) return 'text-gray-400';

    if (selectedFile.type === 'global-css') return FILE_COLORS['global-css'];
    if (selectedFile.type === 'global-js') return FILE_COLORS['global-js'];
    if (selectedFile.type === 'html') return FILE_COLORS['html'];

    return 'text-gray-400';
  };

  // Render based on view mode
  if (viewMode === 'preview') {
    // Preview Mode - Only show the preview, no file explorer
    return (
      <div className="h-full">
        <PreviewPanel
          siteMap={siteMap}
          onPopOut={onPopOut}
          onDownload={onDownload}
          onDeploy={onDeploy}
          onFullscreen={onFullscreen}
        />
      </div>
    );
  }

  // Code Mode - Show file explorer and code editor side by side
  return (
    <div className="h-full flex bg-[#0e0e0e]">
      {/* File Explorer */}
      <FileExplorer siteMap={siteMap} onFileSelect={handleFileSelect} selectedFile={selectedFile} />

      {/* Code Editor Area */}
      <div className="flex-1 flex flex-col bg-[#0e0e0e]">
        {/* File Tab */}
        {selectedFile && (
          <div className="bg-[#1a1a1a] border-b border-[#2d2d30] flex">
            <div className="flex items-center gap-2 px-4 py-2 bg-[#0e0e0e] border-t-2 border-t-[#007acc] text-[13px] font-mono text-[#cccccc]">
              {React.createElement(getFileIcon(), {
                className: `w-4 h-4 ${getFileColor()}`,
              })}
              <span>{fileName}</span>
              <span className="w-2 h-2 rounded-full bg-[#f14c4c] ml-1"></span>
            </div>
          </div>
        )}

        {/* Code Editor */}
        <div className="flex-1 bg-[#0e0e0e]">
          {selectedFile ? (
            <CodeEditor
              language={editorLanguage}
              value={editorContent}
              onChange={handleCodeUpdate}
            />
          ) : (
            <div className="h-full flex items-center justify-center text-[#858585] font-mono">
              <div className="text-center">
                <div className="text-4xl mb-4 opacity-50">📁</div>
                <p className="text-[13px]">Select a file to start editing</p>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
